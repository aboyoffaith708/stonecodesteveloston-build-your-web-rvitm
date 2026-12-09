// Duck: 5 rounds. Stand still for 2 seconds so the game learns your standing head height (kept for this game only).
// A laser charges for a random 1 to 4 seconds, then fires at head height. Get your head below the line.
// Score is reaction time: 1000 minus your milliseconds, at least 100 for a clean duck.
// Ducking before it fires is a false start (minus 250). Not ducking within a second gets you zapped (0).
// Fallback: down arrow or tap. Head to head: both at once on the same laser, fastest duck wins the round.
import { tokens, bag, loop, keys, text, seeded, quick } from "../kit.js";

const CALIBRATE = 2, ROUNDS = 5, DUCK = 0.08, WINDOW = 1000, FALSE_START = 250;
let b = null, stopLoop = null;

export default {
  id: "duck",
  name: "Duck",
  sensors: ["camera"],
  versus: "split",
  hint: "Stand still, then duck under the laser the moment it fires. Ducking early is a false start. No camera? Press the down arrow or tap.",

  start(canvas, ctx, onDone, api = {}) {
    const W = canvas.width, H = canvas.height, C = tokens();
    const versus = api.mode === "versus";
    const rounds = quick() ? 3 : ROUNDS;
    const rng = seeded(Date.now());
    b = bag();
    const k = keys(b, ["arrowdown", "s"]);
    const LINE = H * 0.42;
    const mk = (x0, w, colour, label, key) => ({ x0, w, colour, label, key, samples: [], calibY: null, down: false, tapDown: 0, total: 0, rt: null, note: "", ducked: false });
    const players = versus
      ? [mk(0, W / 2, C.pink, "1P", "s"), mk(W / 2, W / 2, C.cyan, "2P", "arrowdown")]
      : [mk(0, W, C.yellow, "", "arrowdown")];

    // Tap anywhere (or on your half in head to head) to duck for a moment.
    b.on(canvas, "pointerdown", (e) => {
      const r = canvas.getBoundingClientRect();
      const x = ((e.clientX - r.left) / r.width) * W;
      (players.find((p) => x >= p.x0 && x < p.x0 + p.w) ?? players[0]).tapDown = 0.5;
    });

    const faceFor = (i) => (versus ? (i ? api.faces?.().p2 : api.faces?.().p1) : api.face?.());
    // How far below standing height the head is, 0 when standing. Keys and taps count as a full duck.
    function drop(p, i, dt) {
      p.tapDown = Math.max(0, p.tapDown - dt);
      if (k.held(p.key) || (!versus && k.held("s")) || p.tapDown > 0) return 0.2;
      const f = faceFor(i);
      return f && p.calibY != null ? f.y - p.calibY : 0;
    }

    let phase = "calibrate", phaseT = 0, round = 0, chargeFor = 0, firedAt = 0, banner = "";
    const report = () => api.setScore?.(versus ? { p1: Math.max(0, players[0].total), p2: Math.max(0, players[1].total) } : Math.max(0, players[0].total));
    const go = (next) => { phase = next; phaseT = 0; };

    stopLoop = loop((dt) => {
      phaseT += dt;
      players.forEach((p, i) => { p.drop = drop(p, i, dt); p.down = p.drop > DUCK; });

      if (phase === "calibrate") {
        players.forEach((p, i) => { const f = faceFor(i); if (f) p.samples.push(f.y); });
        if (phaseT >= CALIBRATE) {
          players.forEach((p) => { p.calibY = p.samples.length ? p.samples.sort((a, c) => a - c)[p.samples.length >> 1] : null; });
          go("wait");
        }
      } else if (phase === "wait") {
        // Everyone stands up before the next charge.
        if (phaseT > 0.8 && players.every((p) => !p.down)) {
          round++;
          players.forEach((p) => { p.rt = null; p.note = ""; p.ducked = false; });
          chargeFor = 1 + rng() * 3;
          banner = "";
          go("charge");
        }
      } else if (phase === "charge") {
        players.forEach((p) => {
          if (p.down && !p.ducked) { p.ducked = true; p.note = "False start"; p.total -= FALSE_START; report(); }
        });
        if (phaseT >= chargeFor) { firedAt = performance.now(); go("fire"); }
      } else if (phase === "fire") {
        const ms = performance.now() - firedAt;
        players.forEach((p) => {
          if (p.ducked) return;
          if (p.down) { p.ducked = true; p.rt = Math.round(ms); p.total += Math.max(100, WINDOW - p.rt); p.note = `${p.rt} ms`; report(); }
        });
        if (ms >= WINDOW || players.every((p) => p.ducked)) {
          players.forEach((p) => { if (!p.ducked) { p.ducked = true; p.note = "Zapped"; } });
          if (versus) {
            const [a, c] = players;
            banner = a.rt != null && (c.rt == null || a.rt < c.rt) ? "1P was faster" : c.rt != null && (a.rt == null || c.rt < a.rt) ? "2P was faster" : "No winner this round";
          }
          go("result");
        }
      } else if (phase === "result" && phaseT >= 1.4) {
        if (round >= rounds) {
          const s = players.map((p) => Math.max(0, p.total));
          onDone(versus ? { p1: s[0], p2: s[1] } : s[0]);
          return false;
        }
        go("wait");
      }

      // Draw
      ctx.fillStyle = C.deep;
      ctx.fillRect(0, 0, W, H);
      if (versus) { ctx.fillStyle = C.line; ctx.fillRect(W / 2 - 3, 0, 6, H); }
      players.forEach((p) => {
        const cx = p.x0 + p.w / 2;
        // Player: a head that follows yours, on a simple body
        const headY = LINE + 10 + Math.max(-0.05, Math.min(0.35, p.drop)) * H * 1.6;
        ctx.fillStyle = C.line;
        ctx.fillRect(cx - 30, headY + 40, 60, H - headY - 80);
        ctx.fillStyle = p.colour;
        ctx.beginPath(); ctx.arc(cx, headY, 38, 0, Math.PI * 2); ctx.fill();
        // Emitter on the left of each player's area, glowing as it charges
        const ex = p.x0 + 40;
        const charge = phase === "charge" ? Math.min(1, phaseT / chargeFor) : phase === "fire" ? 1 : 0;
        ctx.fillStyle = C.panel; ctx.fillRect(ex - 24, LINE - 30, 48, 60);
        ctx.fillStyle = C.red; ctx.globalAlpha = 0.25 + charge * 0.75;
        ctx.beginPath(); ctx.arc(ex, LINE, 10 + charge * 14, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
        if (phase === "charge") { // aim line
          ctx.strokeStyle = C.red; ctx.setLineDash([12, 14]); ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(ex, LINE); ctx.lineTo(p.x0 + p.w, LINE); ctx.stroke(); ctx.setLineDash([]);
        }
        if (phase === "fire" || (phase === "result" && phaseT < 0.25)) { ctx.fillStyle = C.red; ctx.fillRect(ex, LINE - 9, p.w - 40, 18); }
        const labelY = versus ? 104 : 56; // below the shared round counter in head to head
        if (p.label) text(ctx, p.label, p.x0 + 24, labelY, { size: 32, color: p.colour });
        text(ctx, String(Math.max(0, p.total)), p.x0 + p.w - 24, labelY, { size: 32, color: C.yellow, align: "right" });
        if (p.note) text(ctx, p.note, cx, H - 40, { size: 36, color: p.note === "Zapped" || p.note === "False start" ? C.red : C.green, align: "center" });
      });
      const status = phase === "calibrate" ? "Stand still" : phase === "wait" ? (players.some((p) => p.down) ? "Stand up" : "Get ready") : phase === "charge" ? "Charging..." : phase === "fire" ? "DUCK!" : banner;
      text(ctx, status, W / 2, versus ? 176 : 120, { size: 44, color: phase === "fire" ? C.red : C.text, align: "center" });
      text(ctx, `Round ${Math.max(1, round)} of ${rounds}`, W / 2, 56, { size: 24, color: C.muted, align: "center" });
    });
  },

  stop() {
    stopLoop?.();
    b?.stop();
    stopLoop = b = null;
  },
};
