// Tilt: keep a ball on a round plate seen from above. Random nudges get stronger over time.
// Falling off ends the game. Score is seconds survived x 100.
// Control, in order: head roll + head up/down (camera), phone tilt, arrow keys (W/A/S/D for Player 1 in head to head).
// Head to head: two plates, one per face; play continues until both balls fall, so the last one standing scores highest.
import { tokens, bag, loop, keys, text, clamp, quick } from "../kit.js";

const CALIBRATE = 1.5; // seconds of holding still to learn the neutral head height
let b = null, stopLoop = null;

export default {
  id: "tilt",
  name: "Tilt",
  sensors: ["camera", "tilt"],
  versus: "split",
  hint: "Keep the ball on the plate. Tilt your head to roll it sideways, nod up or down to roll it forward and back. Arrow keys work too.",

  start(canvas, ctx, onDone, api = {}) {
    const W = canvas.width, H = canvas.height, C = tokens();
    const versus = api.mode === "versus";
    b = bag();
    const k = keys(b, ["arrowleft", "arrowright", "arrowup", "arrowdown", "a", "d", "w", "s"]);
    const R = versus ? 220 : 280;
    const mk = (cx, colour, label, keyset) => ({ cx, cy: H / 2 + 30, colour, label, keyset, x: 0, y: 0, vx: 0, vy: 0, alive: true, time: 0, samples: [], calibY: null, nudgeIn: 1.5, flash: 0, fx: 0, fy: 0, ix: 0, iy: 0 });
    const players = versus
      ? [mk(W / 4, C.pink, "1P", ["a", "d", "w", "s"]), mk((3 * W) / 4, C.cyan, "2P", ["arrowleft", "arrowright", "arrowup", "arrowdown"])]
      : [mk(W / 2, C.yellow, "", ["arrowleft", "arrowright", "arrowup", "arrowdown", "a", "d", "w", "s"])];
    let over = false, endIn = 0;

    const faceFor = (i) => (versus ? (i ? api.faces?.().p2 : api.faces?.().p1) : api.face?.());

    // Head roll and nod, then phone tilt, then keys. Each gives -1..1 on both axes.
    function input(p, i) {
      const f = faceFor(i);
      if (f && p.calibY != null) return [clamp(f.roll * 1.8, -1, 1), clamp((f.y - p.calibY) * 9, -1, 1)];
      if (!versus && api.tilt?.active()) return [api.tilt.x(), api.tilt.y()];
      const [l, r, u, d] = p.keyset.length === 4 ? p.keyset : ["arrowleft", "arrowright", "arrowup", "arrowdown"];
      const solo = p.keyset.length > 4;
      return [
        (k.held(r) || (solo && k.held("d")) ? 1 : 0) - (k.held(l) || (solo && k.held("a")) ? 1 : 0),
        (k.held(d) || (solo && k.held("s")) ? 1 : 0) - (k.held(u) || (solo && k.held("w")) ? 1 : 0),
      ];
    }

    const report = () => api.setScore?.(versus ? { p1: score(players[0]), p2: score(players[1]) } : score(players[0]));
    const score = (p) => Math.floor(p.time * 100);

    stopLoop = loop((dt, t) => {
      const calibrating = t < CALIBRATE;
      players.forEach((p, i) => {
        if (calibrating) {
          const f = faceFor(i);
          if (f) p.samples.push(f.y);
          return;
        }
        if (p.calibY == null) p.calibY = p.samples.length ? p.samples.sort((a, c) => a - c)[p.samples.length >> 1] : 0.5;
        if (!p.alive) return;
        [p.ix, p.iy] = input(p, i);
        p.time += dt;
        const ramp = quick() ? 4 : 1;
        // Nudges come every 1 to 2.2 seconds and grow with time survived.
        p.nudgeIn -= dt;
        if (p.nudgeIn <= 0) {
          p.nudgeIn = 1 + Math.random() * 1.2;
          const a = Math.random() * Math.PI * 2, force = 110 + p.time * 16 * ramp;
          p.vx += Math.cos(a) * force;
          p.vy += Math.sin(a) * force;
          p.fx = Math.cos(a); p.fy = Math.sin(a); p.flash = 0.35;
        }
        p.flash = Math.max(0, p.flash - dt);
        p.vx += p.ix * 640 * dt;
        p.vy += p.iy * 640 * dt;
        const drag = Math.max(0, 1 - 0.9 * dt);
        p.vx *= drag; p.vy *= drag;
        p.x += p.vx * dt; p.y += p.vy * dt;
        if (Math.hypot(p.x, p.y) > R) { p.alive = false; }
      });
      if (!calibrating) report();

      if (!over && players.every((p) => !p.alive)) { over = true; endIn = 0.8; }
      if (!over && versus && t > 150) { over = true; endIn = 0.1; } // ponytail: hard cap so two experts cannot stall the arcade
      if (over && (endIn -= dt) <= 0) {
        onDone(versus ? { p1: score(players[0]), p2: score(players[1]) } : score(players[0]));
        return false;
      }

      // Draw
      ctx.fillStyle = C.deep;
      ctx.fillRect(0, 0, W, H);
      if (versus) { ctx.fillStyle = C.line; ctx.fillRect(W / 2 - 3, 0, 6, H); }
      players.forEach((p) => {
        // Plate, shaded towards the way it is tipping
        const g = ctx.createRadialGradient(p.cx - p.ix * R * 0.4, p.cy - p.iy * R * 0.4, R * 0.1, p.cx, p.cy, R);
        g.addColorStop(0, C.panel);
        g.addColorStop(1, C.ink);
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(p.cx, p.cy, R, 0, Math.PI * 2); ctx.fill();
        ctx.save();
        ctx.clip();
        ctx.strokeStyle = C.line; ctx.lineWidth = 2;
        for (let gx = -R; gx <= R; gx += 40) {
          ctx.beginPath(); ctx.moveTo(p.cx + gx, p.cy - R); ctx.lineTo(p.cx + gx, p.cy + R); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(p.cx - R, p.cy + gx); ctx.lineTo(p.cx + R, p.cy + gx); ctx.stroke();
        }
        ctx.restore();
        ctx.strokeStyle = C.orange; ctx.lineWidth = 8;
        ctx.beginPath(); ctx.arc(p.cx, p.cy, R, 0, Math.PI * 2); ctx.stroke();

        // Ball (shrinks once it falls)
        const bx = p.cx + p.x, by = p.cy + p.y, r = p.alive ? 22 : 12;
        ctx.fillStyle = "rgba(0,0,0,0.45)";
        ctx.beginPath(); ctx.ellipse(bx + 8, by + 10, r, r * 0.8, 0, 0, Math.PI * 2); ctx.fill();
        const bg = ctx.createRadialGradient(bx - 7, by - 7, 2, bx, by, r);
        bg.addColorStop(0, C.text);
        bg.addColorStop(1, p.colour);
        ctx.fillStyle = bg;
        ctx.beginPath(); ctx.arc(bx, by, r, 0, Math.PI * 2); ctx.fill();
        if (p.flash > 0) { // which way the nudge pushed
          ctx.strokeStyle = C.red; ctx.lineWidth = 6;
          ctx.beginPath(); ctx.moveTo(bx - p.fx * 60, by - p.fy * 60); ctx.lineTo(bx - p.fx * 28, by - p.fy * 28); ctx.stroke();
        }

        const top = p.cy - R - 24;
        if (p.label) text(ctx, p.label, p.cx - R, top, { size: 32, color: p.colour });
        text(ctx, `${p.time.toFixed(1)}s`, p.cx + (versus ? R : 0), top, { size: 32, color: C.yellow, align: versus ? "right" : "center" });
        if (t < CALIBRATE) text(ctx, faceFor(players.indexOf(p)) ? "Hold still" : "Get ready", p.cx, p.cy - 60, { size: 40, color: C.text, align: "center" });
        else if (!p.alive) text(ctx, "Out!", p.cx, p.cy + 10, { size: 64, color: C.red, align: "center" });
      });
    });
  },

  stop() {
    stopLoop?.();
    b?.stop();
    stopLoop = b = null;
  },
};
