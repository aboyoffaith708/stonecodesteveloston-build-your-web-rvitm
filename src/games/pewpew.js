// Pew Pew: a 45-second shooter. Rows of invaders descend and speed up; the ship sits at the bottom.
// Move: head left/right (camera). Fallback: arrow keys, then phone tilt.
// Fire: every mic spike fires one shot ("pew!"). Fallback: space or tap.
// Score per hit, times a combo that grows with consecutive hits and resets on a miss.
// Game over when an invader reaches the ship's row or time runs out.
import { tokens, bag, loop, keys, text, clamp, quick } from "../kit.js";

// Original sprites, 8 x 6 pixels each.
const SPRITES = [
  ["..XXXX..", ".XXXXXX.", "XX.XX.XX", "XXXXXXXX", ".X.XX.X.", "X......X"],
  ["X..XX..X", ".XXXXXX.", "XXX..XXX", "XXXXXXXX", "..X..X..", ".X....X."],
  ["...XX...", "..XXXX..", ".XX..XX.", "XXXXXXXX", "X.X..X.X", "..X..X.."],
];
const COLS = 9, ROWS = 4, PX = 6; // sprite pixel size: 48 x 36 on screen
let b = null, stopLoop = null;

export default {
  id: "pew-pew",
  name: "Pew Pew",
  sensors: ["camera", "mic", "tilt"],
  versus: "pass",
  hint: "Move with your head. Say pew to fire! No mic? Space or tap fires. Arrow keys move. 45 seconds.",

  start(canvas, ctx, onDone, api = {}) {
    const W = canvas.width, H = canvas.height, C = tokens();
    const LENGTH = quick() ? 12 : 45;
    const SHIP_Y = H - 70;
    b = bag();
    const k = keys(b, ["arrowleft", "arrowright", "a", "d", " "]);
    const rowColour = [C.pink, C.cyan, C.orange, C.violet];

    let shipX = W / 2, shots = [], score = 0, combo = 1, wave = 0, flash = 0, lastShot = 0, over = false, endIn = 0;
    let swarm;
    function newWave() {
      wave++;
      swarm = { x: 120, y: 90, dir: 1, alive: [] };
      for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) swarm.alive.push({ r, c, dead: false });
    }
    newWave();

    function fire() {
      const now = performance.now();
      if (over || now - lastShot < 120 || shots.length >= 6) return;
      lastShot = now;
      shots.push({ x: shipX, y: SHIP_Y - 30 });
      flash = 0.08;
    }
    // Every spike from the mic is one shot. The runner clears this listener when the game ends.
    const offSpike = api.mic?.onSpike?.(() => fire());
    if (offSpike) b.add(offSpike);
    b.on(canvas, "pointerdown", fire);

    const cell = (a) => ({ x: swarm.x + a.c * 84, y: swarm.y + a.r * 56, w: 8 * PX, h: 6 * PX });

    stopLoop = loop((dt, t) => {
      // Move: head, then keys, then phone tilt
      const f = api.face?.();
      if (f) shipX += (clamp((f.x - 0.15) / 0.7, 0, 1) * (W - 120) + 60 - shipX) * Math.min(1, dt * 12);
      else {
        let dir = (k.held("arrowright", "d") ? 1 : 0) - (k.held("arrowleft", "a") ? 1 : 0);
        if (!dir && api.tilt?.active()) dir = api.tilt.x();
        shipX += dir * 720 * dt;
      }
      shipX = clamp(shipX, 50, W - 50);
      if (k.pressed(" ")) fire();

      // Swarm marches sideways, drops at the edges, speeds up over time and as it thins out
      const left = swarm.alive.filter((a) => !a.dead);
      const speed = 70 + t * 5 + (1 - left.length / (ROWS * COLS)) * 160 + wave * 25;
      swarm.x += swarm.dir * speed * dt;
      const xs = left.map((a) => cell(a).x);
      if (Math.max(...xs) + 8 * PX > W - 30 && swarm.dir > 0) { swarm.dir = -1; swarm.y += 26; }
      if (Math.min(...xs) < 30 && swarm.dir < 0) { swarm.dir = 1; swarm.y += 26; }

      // Shots: a hit scores 10 x combo, a shot that leaves the top is a miss and resets the combo
      for (const s of shots) s.y -= 900 * dt;
      shots = shots.filter((s) => {
        for (const a of left) {
          const c = cell(a);
          if (!a.dead && s.x > c.x - 4 && s.x < c.x + c.w + 4 && s.y > c.y && s.y < c.y + c.h) {
            a.dead = true;
            score += 10 * combo;
            combo = Math.min(combo + 1, 8);
            api.setScore?.(score);
            return false;
          }
        }
        if (s.y < 0) { combo = 1; return false; }
        return true;
      });
      if (!swarm.alive.some((a) => !a.dead)) newWave();

      const lowest = Math.max(...swarm.alive.filter((a) => !a.dead).map((a) => cell(a).y + cell(a).h), 0);
      if (!over && (lowest >= SHIP_Y - 30 || t >= LENGTH)) { over = true; endIn = 0.7; }
      if (over && (endIn -= dt) <= 0) { onDone(score); return false; }

      // Draw
      ctx.fillStyle = C.deep;
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = C.line;
      ctx.fillRect(0, SHIP_Y + 34, W, 3);
      for (const a of swarm.alive) {
        if (a.dead) continue;
        const c = cell(a);
        ctx.fillStyle = rowColour[a.r];
        SPRITES[a.r % 3].forEach((row, y) => [...row].forEach((ch, x) => ch === "X" && ctx.fillRect(c.x + x * PX, c.y + y * PX, PX, PX)));
      }
      ctx.fillStyle = C.yellow;
      for (const s of shots) ctx.fillRect(s.x - 3, s.y - 14, 6, 18);
      // Ship
      ctx.fillStyle = C.cyan;
      ctx.beginPath();
      ctx.moveTo(shipX, SHIP_Y - 30); ctx.lineTo(shipX + 40, SHIP_Y + 24); ctx.lineTo(shipX - 40, SHIP_Y + 24); ctx.closePath(); ctx.fill();
      if ((flash -= dt) > 0) { ctx.fillStyle = C.yellow; ctx.fillRect(shipX - 10, SHIP_Y - 46, 20, 16); }

      // In-game HUD: live mic meter with the spike threshold, combo, time left
      const micOn = api.mic?.active();
      text(ctx, "MIC", 24, 40, { size: 22, color: micOn ? C.cyan : C.muted });
      ctx.fillStyle = C.ink; ctx.fillRect(86, 22, 200, 20);
      if (micOn) {
        ctx.fillStyle = C.cyan; ctx.fillRect(86, 22, 200 * api.mic.level(), 20);
        ctx.fillStyle = C.yellow; ctx.fillRect(86 + 200 * clamp(api.mic.threshold(), 0, 1), 18, 3, 28);
      } else text(ctx, "Space or tap to fire", 300, 40, { size: 18, color: C.muted, font: "body" });
      ctx.strokeStyle = C.line; ctx.lineWidth = 2; ctx.strokeRect(86, 22, 200, 20);
      text(ctx, `x${combo}`, W - 24, 44, { size: 32, color: combo > 1 ? C.yellow : C.muted, align: "right" });
      text(ctx, String(Math.max(0, Math.ceil(LENGTH - t))), W / 2, 44, { size: 32, color: C.text, align: "center" });
      if (over) text(ctx, lowest >= SHIP_Y - 30 ? "They landed!" : "Time!", W / 2, H / 2, { size: 64, color: C.red, align: "center" });
    });
  },

  stop() {
    stopLoop?.();
    b?.stop();
    stopLoop = b = null;
  },
};
