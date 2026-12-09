// Game runner. Three modes:
//   solo  : intro -> face check (camera games) -> play -> initials if it made the board -> result
//   split : head to head, two faces on one camera, both play at once; the game gets api.mode "versus"
//           and must call onDone({ p1, p2 })
//   pass  : pass and play, Player 1 plays, handover screen with the score to beat, Player 2 plays
// Versus can be a single round or best of 3, then a winner screen with the robot host.
import * as sensors from "./sensors/manager.js";
import { loadFaceTracker, track, splitFaces, faceFits, GUIDE, GUIDES2 } from "./sensors/face.js";
import { loadHandTracker, trackHand } from "./sensors/hand.js";
import * as mic from "./sensors/mic.js";
import * as tilt from "./sensors/tilt.js";
import * as board from "./scores.js";
import { roundWinner, matchState } from "./match.js";
import { taunt } from "./host.js";
import { askInitials } from "./initials.js";
import { icon } from "./ui.js";

const NOTE_MS = 2500; // reading time for the face-finder-failed message
const FIT_FRAMES = 12; // about 0.2s with every face held inside its box
const W = 1280, H = 720; // 16:9 game canvas
const ORD = ["1st", "2nd", "3rd", "4th", "5th", "6th", "7th", "8th", "9th", "10th"];
const SPLIT_HINT = "Player 1 on the left, Player 2 on the right. Your face steers your side. No camera? Player 1 uses A and D, Player 2 the arrow keys.";

const NAME = { camera: "camera", mic: "mic", tilt: "tilt" };
const FALLBACK = {
  missing: (s) => `No ${NAME[s]} on this device, so this round uses the keyboard${s === "tilt" ? " or touch" : ""} instead.`,
  denied: (s) => `The ${NAME[s]} is blocked, so this round uses the keyboard instead. You can allow it in your browser's site settings.`,
  off: (s) => `The ${NAME[s]} is off, so this round uses the keyboard instead.`,
};
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const pad = (n) => String(Math.max(0, Math.floor(n))).padStart(6, "0");
const int = (n) => Math.max(0, Math.floor(Number(n) || 0));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const playerName = (p) => `Player ${p}`;
const biggest = (faces) => faces.reduce((a, f) => (!a || f.box.w * f.box.h > a.box.w * a.box.h ? f : a), null);
const P2_STYLE = ' style="color: var(--cyan)"';

// Top 10 for a game, highest first, marking one row.
export function boardTable(id, mark = -1) {
  const rows = board.top(id);
  if (!rows.length) return `<p class="insert-coin"><span>Insert coin</span><small>No scores yet this session.</small></p>`;
  return `<table class="board"><tbody>${rows
    .map((r, i) => `<tr${i === mark ? ' aria-current="true"' : ""}><td>${ORD[i]}</td><td>${esc(r.initials)}</td><td>${r.score}</td></tr>`)
    .join("")}</tbody></table>`;
}

export function createRunner(root, { onExit, onScores }) {
  let run = 0;          // bumps on every play or quit, so stale async steps stop
  let current = null;   // the game object while it runs
  let tick = 0, raf = 0;
  let tracker = null;   // face tracker, once loaded
  const enabledHere = new Set(); // sensors a Play click turned on; switched off again when leaving the game
  const live = (id) => id === run;
  const onKey = (e) => { if (e.key === "Escape") quit(); };

  function stopCurrent() {
    clearInterval(tick);
    cancelAnimationFrame(raf);
    removeEventListener("keydown", onKey);
    current?.stop();
    current = null;
    mic.clearSpikes(); // no game keeps listening after it ends
  }

  // Back to the lobby: stop the game and every sensor this game switched on.
  function quit() {
    run++;
    stopCurrent();
    for (const s of enabledHere) sensors.disable(s);
    enabledHere.clear();
    onExit();
  }

  // Call from a click: the sensor permission prompts need that user gesture.
  async function play(game, { mode = "solo", bestOf = 1 } = {}) {
    const id = ++run;
    stopCurrent();
    const needs = mode === "split" ? ["camera"] : game.sensors;
    const asks = needs.map((s) => {
      if (sensors.getState(s) !== "off") return null;
      enabledHere.add(s);
      return sensors.enable(s);
    });
    const kicker = mode === "split" ? "Head to head" : mode === "pass" ? `Pass and play · ${playerName(1)}` : "";
    const fallback = await intro(id, { game, kicker, hint: mode === "split" ? SPLIT_HINT : game.hint, needs, asks });
    if (!live(id)) return;
    if (mode === "solo") return solo(id, game, fallback);
    return versus(id, game, { mode, bestOf, fallback, needs });
  }

  /* ---------- Screens ---------- */

  // Name and hint for 2 seconds; explains any sensor that will fall back. Resolves with the fallback set.
  // Game name, how to play and any sensor notes. Stays up until the player presses Start (or Enter / Space).
  async function intro(id, { game, kicker, hint, needs, asks = [] }) {
    root.innerHTML = `
      <div class="led runner__card" aria-live="polite">
        ${kicker ? `<p class="label">${esc(kicker)}</p>` : ""}
        <h2><span class="chrome">${esc(game.name)}</span></h2>
        <p class="runner__hint">${esc(hint)}</p>
        <div class="cabinet__pills runner__pills">${pills(needs)}</div>
        <p class="label" id="runner-status">${asks.some(Boolean) ? "Waiting for sensor permission" : ""}</p>
        <div class="modal__actions runner__actions">
          <button class="btn btn--primary" id="start" disabled>Start</button>
          <button class="btn btn--ghost" id="lobby">Lobby</button>
        </div>
      </div>`;
    root.querySelector("#lobby").onclick = quit;
    await Promise.all(asks);
    if (!live(id)) return new Set();
    const fallback = new Set(needs.filter((s) => !sensors.isOn(s)));
    // A sensor this device simply does not have (tilt on a laptop) needs no note when another one is working.
    const notes = [...fallback].filter((s) => !(sensors.getState(s) === "missing" && needs.some((n) => sensors.isOn(n))));
    root.querySelector(".runner__pills").innerHTML = pills(needs);
    root.querySelector("#runner-status").outerHTML = notes.length
      ? `<div class="runner__notes">${notes.map((s) => `<p>${(FALLBACK[sensors.getState(s)] ?? FALLBACK.off)(s)}</p>`).join("")}</div>`
      : "";
    const start = root.querySelector("#start");
    start.disabled = false;
    start.focus();
    await new Promise((r) => (start.onclick = r));
    return fallback;
  }

  const pills = (needs) => needs
    .map((s) => `<span class="pill" data-sensor="${s}" data-state="${sensors.getState(s) === "denied" ? "denied" : sensors.isOn(s) ? "on" : "off"}">${s}</span>`)
    .join("");

  // "Step back until your head fits the box". players = 1 or 2. Resolves true when it passes, false if skipped or unavailable.
  async function faceCheck(id, players = 1) {
    const guides = players === 2 ? GUIDES2 : [GUIDE];
    root.innerHTML = `
      <div class="runner__stage">
        <div class="runner__head">
          <h2><span class="chrome">${players === 2 ? "Step back, both of you" : "Step back"}</span></h2>
          <p>${players === 2 ? "Player 1 on the left, Player 2 on the right. Step back until each head fits its box." : "Step back until your head fits the box."}</p>
        </div>
        <div class="screen"><canvas width="${W}" height="${H}" aria-label="Mirrored camera view with ${players === 2 ? "two boxes" : "a box"} to fit ${players === 2 ? "your heads" : "your head"} into"></canvas></div>
        <div class="runner__bar">
          <p class="label" id="fit-status" aria-live="polite">Loading the face finder</p>
          <button class="btn btn--ghost" id="fit-skip">Skip, play without camera</button>
        </div>
      </div>`;
    const canvas = root.querySelector("canvas"), ctx = canvas.getContext("2d");
    const status = root.querySelector("#fit-status");
    const css = getComputedStyle(document.documentElement);
    const col = (n) => css.getPropertyValue(`--${n}`).trim();
    let skip;
    const skipped = new Promise((r) => (skip = r));
    root.querySelector("#fit-skip").onclick = () => skip(false);

    try {
      tracker = await Promise.race([loadFaceTracker(), skipped.then(() => null)]);
    } catch {
      status.textContent = "The face finder could not load, so this round uses the keyboard.";
      await wait(NOTE_MS);
      return false;
    }
    if (!tracker || !live(id)) return false;

    const video = sensors.video;
    let streak = 0;
    const passed = new Promise((resolve) => {
      const frame = () => {
        if (!live(id) || !sensors.isOn("camera")) return resolve(false);
        // Fit the video inside the 16:9 canvas without stretching it, mirrored like a selfie.
        const vw = video.videoWidth || 16, vh = video.videoHeight || 9;
        const s = Math.min(W / vw, H / vh), dw = vw * s, dh = vh * s, dx = (W - dw) / 2, dy = (H - dh) / 2;
        ctx.fillStyle = col("deep");
        ctx.fillRect(0, 0, W, H);
        ctx.save();
        ctx.translate(W, 0);
        ctx.scale(-1, 1);
        ctx.drawImage(video, W - dx - dw, dy, dw, dh);
        ctx.restore();

        const all = track(tracker, video);
        const faces = players === 2 ? Object.values(splitFaces(all)) : [biggest(all)];
        const fits = faces.map((f, i) => faceFits(f, guides[i], players === 2 ? 0.12 : 0.18));
        streak = fits.every(Boolean) ? streak + 1 : 0;
        const tip = (f, ok, g) => (!f ? "step in" : ok ? "hold still" : f.box.h > g.h * 0.9 || f.box.w > g.w ? "step back a little" : "move into the box");
        status.textContent = players === 2
          ? faces.map((f, i) => `${playerName(i + 1)}: ${tip(f, fits[i], guides[i])}`).join(" · ")
          : !faces[0] ? "Looking for your face" : tip(faces[0], fits[0], guides[0]).replace(/^./, (c) => c.toUpperCase());

        guides.forEach((g, i) => {
          ctx.lineWidth = 8;
          ctx.setLineDash(fits[i] ? [] : [28, 18]);
          ctx.strokeStyle = fits[i] ? col("yellow") : col("text");
          ctx.strokeRect(dx + g.x * dw, dy + g.y * dh, g.w * dw, g.h * dh);
          if (players === 2) {
            ctx.setLineDash([]);
            ctx.fillStyle = i ? col("cyan") : col("pink");
            ctx.font = "700 40px Silkscreen, monospace";
            ctx.fillText(`${i + 1}P`, dx + g.x * dw + 16, dy + g.y * dh + 52);
          }
        });
        ctx.setLineDash([]);

        if (streak >= FIT_FRAMES) {
          status.textContent = "Perfect";
          return resolve(true);
        }
        raf = requestAnimationFrame(frame);
      };
      raf = requestAnimationFrame(frame);
    });
    const ok = await Promise.race([passed, skipped]);
    cancelAnimationFrame(raf);
    if (ok) await wait(400);
    return ok;
  }

  // One play of the game. Resolves with what the game passed to onDone. Never resolves if the player quits.
  function runOnce(id, game, { mode, player = 1, fallback, label }) {
    const split = mode === "versus";
    root.innerHTML = `
      <div class="runner__stage">
        <div class="hud">
          ${split
            ? `<div class="hud__side"><span class="hud__player">1P</span><span class="score" id="hud-s1" aria-label="Player 1 score">000000</span></div>
               <div class="runner__mid"><span class="label">${esc(label)}</span><span class="score score--sm" id="hud-time" aria-label="Time">0:00</span></div>
               <div class="hud__side"><span class="score" id="hud-s2" aria-label="Player 2 score">000000</span><span class="hud__player"${P2_STYLE}>2P</span><button class="btn btn--danger" id="hud-quit">Quit</button></div>`
            : `<div class="hud__side"><span class="hud__player"${player === 2 ? P2_STYLE : ""}>${player}P</span><span class="label">${esc(label)}</span></div>
               <span class="score" id="hud-s1" aria-label="Score">000000</span>
               <div class="hud__side"><span class="score score--sm" id="hud-time" aria-label="Time">0:00</span><button class="btn btn--danger" id="hud-quit">Quit</button></div>`}
        </div>
        <div class="screen"><canvas width="${W}" height="${H}" tabindex="0" aria-label="${esc(game.name)} game"></canvas></div>
      </div>`;
    const canvas = root.querySelector("canvas");
    const s1 = root.querySelector("#hud-s1"), s2 = root.querySelector("#hud-s2"), timeEl = root.querySelector("#hud-time");
    root.querySelector("#hud-quit").onclick = quit;
    addEventListener("keydown", onKey);
    canvas.focus();

    const t0 = performance.now();
    tick = setInterval(() => {
      const s = Math.floor((performance.now() - t0) / 1000);
      timeEl.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
    }, 250);

    // Faces are found at most once per animation frame, however often the game asks.
    let cache = { t: -1, faces: [] };
    const facesNow = () => {
      const now = performance.now();
      if (now - cache.t > 15) cache = { t: now, faces: tracker && sensors.isOn("camera") && !fallback.has("camera") ? track(tracker, sensors.video) : [] };
      return cache.faces;
    };

    // Hands load the first time a game asks for one (only Chomp does), and are read at most ~20 times a second.
    let hands = null, handCache = { t: -1, hand: null };
    const handNow = () => {
      if (!sensors.isOn("camera") || fallback.has("camera")) return null;
      if (!hands) { hands = loadHandTracker().then((h) => (hands = h)).catch(() => null); return null; }
      if (hands instanceof Promise) return null;
      const now = performance.now();
      if (now - handCache.t > 50) handCache = { t: now, hand: trackHand(hands, sensors.video) };
      return handCache.hand;
    };

    return new Promise((resolve) => {
      let finished = false;
      current = game;
      const onDone = (result) => {
        if (finished || !live(id)) return;
        finished = true;
        stopCurrent();
        resolve(result);
      };
      game.start(canvas, canvas.getContext("2d"), onDone, {
        mode: split ? "versus" : "solo",
        player,
        fallback,
        sensors,
        face: () => biggest(facesNow()),
        faces: () => splitFaces(facesNow()),
        hand: handNow,
        video: sensors.video,
        mic: { level: () => (sensors.isOn("mic") ? mic.level() : 0), onSpike: mic.onSpike, threshold: mic.threshold, active: () => sensors.isOn("mic") },
        tilt: { x: () => (tilt.isRunning() ? tilt.x() : 0), y: () => (tilt.isRunning() ? tilt.y() : 0), active: () => tilt.isRunning() && tilt.hasReading() },
        setScore: (n) => {
          if (typeof n === "object") { s1.textContent = pad(n.p1); s2.textContent = pad(n.p2); }
          else s1.textContent = pad(n);
        },
      });
    });
  }

  // Asks every qualifying player for initials, adds them, returns the board row to highlight.
  async function saveScores(id, game, entries) {
    let mark = -1;
    for (const { who, score } of entries) {
      if (!board.qualifies(game.id, score)) continue;
      const ini = await askInitials(root, { heading: "New high score", who, score });
      if (!live(id)) return mark;
      mark = board.add(game.id, ini, score);
    }
    onScores?.();
    return mark;
  }

  /* ---------- Modes ---------- */

  async function solo(id, game, fallback) {
    if (game.sensors.includes("camera") && sensors.isOn("camera") && !(await faceCheck(id, 1))) fallback.add("camera");
    if (!live(id)) return;
    const score = int(await runOnce(id, game, { mode: "solo", fallback, label: game.name + (fallback.size ? " · keyboard mode" : "") }));
    if (!live(id)) return;
    const mark = await saveScores(id, game, [{ who: "Your score", score }]);
    if (!live(id)) return;
    root.innerHTML = `
      <div class="led runner__card">
        <h2><span class="chrome">Game over</span></h2>
        <p class="label">${esc(game.name)} score</p>
        <span class="score score--big">${score}</span>
        <p class="runner__hint">${mark === 0 ? "Top of the board this session!" : mark > 0 ? `Number ${mark + 1} this session.` : board.leader(game.id) ? `Score to beat: ${board.leader(game.id).score} by ${esc(board.leader(game.id).initials)}` : "Score above zero to get on the board."}</p>
        <section class="runner__board" aria-label="This session leaderboard"><h3 class="board-title">This session</h3>${boardTable(game.id, mark)}</section>
        <div class="modal__actions runner__actions">
          <button class="btn btn--primary" id="again">Play again</button>
          <button class="btn btn--ghost" id="lobby">Lobby</button>
        </div>
      </div>`;
    root.querySelector("#again").onclick = () => play(game, { mode: "solo" });
    root.querySelector("#lobby").onclick = quit;
    root.querySelector("#again").focus();
  }

  async function versus(id, game, { mode, bestOf, fallback, needs }) {
    const wins = { 1: 0, 2: 0 };
    const best = { 1: 0, 2: 0 };
    let round = 0, last = { p1: 0, p2: 0 }, state;
    const roundLabel = () => (bestOf === 1 ? "Versus" : round > bestOf ? `Round ${round} · tiebreak` : `Round ${round} of ${bestOf}`);

    do {
      round++;
      if (mode === "split") {
        if (round === 1 && sensors.isOn("camera") && !(await faceCheck(id, 2))) fallback.add("camera");
        if (!live(id)) return;
        const r = await runOnce(id, game, { mode: "versus", fallback, label: roundLabel() + (fallback.has("camera") ? " · keyboard" : "") });
        last = { p1: int(r?.p1), p2: int(r?.p2) };
      } else {
        const scores = [];
        for (const p of [1, 2]) {
          if (p === 2 || round > 1) {
            await intro(id, { game, kicker: `${roundLabel()} · ${playerName(p)}`, hint: game.hint, needs });
            if (!live(id)) return;
          }
          const fb = new Set(fallback);
          if (needs.includes("camera") && sensors.isOn("camera") && !(await faceCheck(id, 1))) fb.add("camera");
          if (!live(id)) return;
          scores.push(int(await runOnce(id, game, { mode: "solo", player: p, fallback: fb, label: `${roundLabel()} · ${game.name}` })));
          if (!live(id)) return;
          if (p === 1) await handover(id, scores[0]);
          if (!live(id)) return;
        }
        last = { p1: scores[0], p2: scores[1] };
      }
      if (!live(id)) return;
      const w = roundWinner(last);
      if (w) wins[w]++;
      best[1] = Math.max(best[1], last.p1);
      best[2] = Math.max(best[2], last.p2);
      state = matchState(wins, round, bestOf);
      if (!state.over) await roundScreen(id, { round, w, wins, last });
      if (!live(id)) return;
    } while (!state.over);

    const mark = await saveScores(id, game, [
      { who: `${playerName(1)} score`, score: best[1] },
      { who: `${playerName(2)} score`, score: best[2] },
    ]);
    if (!live(id)) return;
    winner(id, game, { mode, bestOf, state, wins, last, mark });
  }

  function handover(id, score) {
    root.innerHTML = `
      <div class="led runner__card">
        <h2><span class="chrome">Pass it on</span></h2>
        <p class="label">${playerName(1)} scored</p>
        <span class="score score--big">${score}</span>
        <p class="runner__hint">${playerName(2)}, the score to beat is ${score}.</p>
        <p class="muted">Hand over the keyboard, or swap places in front of the camera.</p>
        <div class="modal__actions runner__actions"><button class="btn btn--primary" id="ready">${playerName(2)} ready</button></div>
      </div>`;
    root.querySelector("#ready").focus();
    return new Promise((r) => (root.querySelector("#ready").onclick = r));
  }

  function roundScreen(id, { round, w, wins, last }) {
    root.innerHTML = `
      <div class="led runner__card">
        <p class="label">Round ${round}</p>
        <h2><span class="chrome">${w ? `${playerName(w)} takes it` : "Drawn round"}</span></h2>
        <p class="runner__hint">${playerName(1)} ${last.p1} · ${last.p2} ${playerName(2)}</p>
        <p class="runner__tally"><span class="hud__player">1P</span><span class="score">${wins[1]}</span><span class="label">rounds</span><span class="score">${wins[2]}</span><span class="hud__player"${P2_STYLE}>2P</span></p>
        <div class="modal__actions runner__actions">
          <button class="btn btn--primary" id="next">Next round</button>
          <button class="btn btn--ghost" id="lobby">Lobby</button>
        </div>
      </div>`;
    root.querySelector("#lobby").onclick = quit;
    root.querySelector("#next").focus();
    return new Promise((r) => (root.querySelector("#next").onclick = r));
  }

  function winner(id, game, { mode, bestOf, state, wins, last, mark }) {
    const w = state.winner;
    const margin = Math.abs(last.p1 - last.p2);
    const line = taunt(w ? playerName(w) : 0, w ? playerName(3 - w) : 0, margin, Math.max(last.p1, last.p2));
    root.innerHTML = `
      <div class="led runner__card">
        <p class="label">${mode === "split" ? "Head to head" : "Pass and play"}${bestOf === 3 ? " · best of 3" : ""}</p>
        <h2><span class="chrome">${w ? `${playerName(w)} wins!` : "It's a draw"}</span></h2>
        <p class="runner__tally"><span class="hud__player">1P</span><span class="score score--big">${bestOf === 3 ? wins[1] : last.p1}</span><span class="label">${bestOf === 3 ? "rounds" : "vs"}</span><span class="score score--big">${bestOf === 3 ? wins[2] : last.p2}</span><span class="hud__player"${P2_STYLE}>2P</span></p>
        ${bestOf === 3 ? `<p class="muted">Last round: ${last.p1} · ${last.p2}</p>` : ""}
        <figure class="host"><span class="host__bot accent-mic" aria-hidden="true">${icon("robot")}</span><blockquote>${esc(line)}</blockquote><figcaption class="sr-only">The robot host</figcaption></figure>
        <section class="runner__board" aria-label="This session leaderboard"><h3 class="board-title">This session</h3>${boardTable(game.id, mark)}</section>
        <div class="modal__actions runner__actions">
          <button class="btn btn--primary" id="again">Rematch</button>
          <button class="btn btn--ghost" id="lobby">Lobby</button>
        </div>
      </div>`;
    root.querySelector("#again").onclick = () => play(game, { mode, bestOf });
    root.querySelector("#lobby").onclick = quit;
    root.querySelector("#again").focus();
  }

  return { play, quit };
}
