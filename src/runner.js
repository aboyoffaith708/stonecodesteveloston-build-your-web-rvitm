// Game runner: intro (name + hint) -> sensor fallback notes -> face check for camera games -> play -> result.
import * as sensors from "./sensors/manager.js";
import { loadFaceDetector, findFace, faceFits, GUIDE } from "./sensors/face.js";
import { record, bestScore } from "./scores.js";

const INTRO_MS = 2000;
const NOTE_MS = 2500; // extra reading time when a sensor falls back
const FIT_FRAMES = 12; // about 0.2s of the face held inside the box
const W = 1280, H = 720; // 16:9 game canvas

const NAME = { camera: "camera", mic: "mic", tilt: "tilt" };
const FALLBACK = {
  missing: (s) => `No ${NAME[s]} on this device, so this round uses the keyboard${s === "tilt" ? " or touch" : ""} instead.`,
  denied: (s) => `The ${NAME[s]} is blocked, so this round uses the keyboard instead. You can allow it in your browser's site settings.`,
  off: (s) => `The ${NAME[s]} is off, so this round uses the keyboard instead.`,
};
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const pad = (n) => String(Math.max(0, Math.floor(n))).padStart(6, "0");
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export function createRunner(root, { onExit }) {
  let run = 0;          // bumps on every play or quit, so stale async steps stop
  let current = null;   // the game object while it runs
  let tick = 0, raf = 0;
  const offKeys = () => removeEventListener("keydown", onKey);
  const onKey = (e) => { if (e.key === "Escape") quit(); };

  function stopCurrent() {
    clearInterval(tick);
    cancelAnimationFrame(raf);
    offKeys();
    current?.stop();
    current = null;
  }

  function quit() {
    run++;
    stopCurrent();
    onExit();
  }

  // Call from a click: the sensor permission prompts need that user gesture.
  async function play(game) {
    const id = ++run;
    stopCurrent();
    const asks = game.sensors.map((s) => (sensors.getState(s) === "off" ? sensors.enable(s) : null));

    root.innerHTML = `
      <div class="led runner__card" aria-live="polite">
        <h2><span class="chrome">${esc(game.name)}</span></h2>
        <p class="runner__hint">${esc(game.hint)}</p>
        <div class="cabinet__pills runner__pills">${game.sensors.map((s) => `<span class="pill" data-sensor="${s}" data-state="${sensors.getState(s) === "on" ? "on" : "off"}">${s}</span>`).join("")}</div>
        <p class="label" id="runner-status">Get ready</p>
      </div>`;
    root.querySelector(".runner__card").focus?.();
    await Promise.all([wait(INTRO_MS), ...asks]);
    if (id !== run) return;

    // Anything not on now runs in fallback: explain, then carry on.
    const fallback = new Set(game.sensors.filter((s) => !sensors.isOn(s)));
    if (fallback.size) {
      root.querySelector(".runner__pills").innerHTML = game.sensors
        .map((s) => `<span class="pill" data-sensor="${s}" data-state="${sensors.getState(s) === "denied" ? "denied" : sensors.isOn(s) ? "on" : "off"}">${s}</span>`)
        .join("");
      root.querySelector("#runner-status").outerHTML = `<div class="runner__notes">${[...fallback]
        .map((s) => `<p>${FALLBACK[sensors.getState(s)]?.(s) ?? FALLBACK.off(s)}</p>`)
        .join("")}</div>`;
      await wait(NOTE_MS);
      if (id !== run) return;
    }

    if (game.sensors.includes("camera") && sensors.isOn("camera")) {
      const fits = await faceCheck(id);
      if (id !== run) return;
      if (!fits) fallback.add("camera");
    }

    start(game, fallback, id);
  }

  // "Step back until your head fits the box". Resolves true when it passes, false if skipped or unavailable.
  async function faceCheck(id) {
    root.innerHTML = `
      <div class="runner__stage">
        <div class="runner__head">
          <h2><span class="chrome">Step back</span></h2>
          <p>Step back until your head fits the box.</p>
        </div>
        <div class="screen"><canvas width="${W}" height="${H}" aria-label="Mirrored camera view with a box to fit your head into"></canvas></div>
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

    let detector;
    try {
      detector = await Promise.race([loadFaceDetector(), skipped.then(() => null)]);
    } catch {
      status.textContent = "The face finder could not load, so this round uses the keyboard.";
      await wait(NOTE_MS);
      return false;
    }
    if (!detector || id !== run) return false;

    const video = sensors.video;
    let streak = 0;
    const passed = new Promise((resolve) => {
      const frame = () => {
        if (id !== run || !sensors.isOn("camera")) return resolve(false);
        // Fit the video inside the 16:9 canvas without stretching it.
        const vw = video.videoWidth || 16, vh = video.videoHeight || 9;
        const s = Math.min(W / vw, H / vh), dw = vw * s, dh = vh * s, dx = (W - dw) / 2, dy = (H - dh) / 2;
        ctx.fillStyle = col("deep");
        ctx.fillRect(0, 0, W, H);
        ctx.save();
        ctx.translate(W, 0);
        ctx.scale(-1, 1); // mirror, like a selfie
        ctx.drawImage(video, W - dx - dw, dy, dw, dh);
        ctx.restore();

        const face = findFace(detector, video);
        const fits = faceFits(face);
        streak = fits ? streak + 1 : 0;
        status.textContent = !face ? "Looking for your face" : fits ? "Hold still" : face.h > GUIDE.h * 0.9 || face.w > GUIDE.w ? "Step back a little" : "Move into the box";

        ctx.lineWidth = 8;
        ctx.setLineDash(fits ? [] : [28, 18]);
        ctx.strokeStyle = fits ? col("yellow") : col("text");
        ctx.strokeRect(dx + GUIDE.x * dw, dy + GUIDE.y * dh, GUIDE.w * dw, GUIDE.h * dh);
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

  function start(game, fallback, id) {
    root.innerHTML = `
      <div class="runner__stage">
        <div class="hud">
          <div class="hud__side"><span class="hud__player">1P</span><span class="label">${esc(game.name)}${fallback.size ? " · keyboard mode" : ""}</span></div>
          <span class="score" id="hud-score" aria-label="Score">000000</span>
          <div class="hud__side"><span class="score score--sm" id="hud-time" aria-label="Time">0:00</span><button class="btn btn--danger" id="hud-quit">Quit</button></div>
        </div>
        <div class="screen"><canvas width="${W}" height="${H}" tabindex="0" aria-label="${esc(game.name)} game"></canvas></div>
      </div>`;
    const canvas = root.querySelector("canvas");
    const scoreEl = root.querySelector("#hud-score"), timeEl = root.querySelector("#hud-time");
    root.querySelector("#hud-quit").onclick = quit;
    addEventListener("keydown", onKey);
    canvas.focus();

    const t0 = performance.now();
    tick = setInterval(() => {
      const s = Math.floor((performance.now() - t0) / 1000);
      timeEl.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
    }, 250);

    let finished = false;
    current = game;
    const onDone = (score) => {
      if (finished || id !== run) return;
      finished = true;
      stopCurrent();
      result(game, Math.max(0, Math.floor(score || 0)));
    };
    game.start(canvas, canvas.getContext("2d"), onDone, {
      fallback,
      sensors,
      setScore: (n) => { scoreEl.textContent = pad(n); },
    });
  }

  function result(game, score) {
    const isBest = record(game.id, score);
    root.innerHTML = `
      <div class="led runner__card">
        <h2><span class="chrome">Game over</span></h2>
        <p class="label">${esc(game.name)} score</p>
        <span class="score score--big">${score}</span>
        <p class="runner__hint">${isBest ? "New best this session!" : `Best this session: ${bestScore(game.id)}`}</p>
        <div class="modal__actions runner__actions">
          <button class="btn btn--primary" id="again">Play again</button>
          <button class="btn btn--ghost" id="lobby">Lobby</button>
        </div>
      </div>`;
    root.querySelector("#again").onclick = () => play(game);
    root.querySelector("#lobby").onclick = quit;
    root.querySelector("#again").focus();
  }

  return { play, quit };
}
