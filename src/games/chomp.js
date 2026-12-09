// Chomp: an 11 x 11 grid maze full of pickups, with 2 chasers that path toward you.
// You only move when you chomp: each open-then-close of your mouth advances one cell.
// Point your index finger up, down, left or right to pick the direction (shown on your player).
// No hand in view: aim with your head instead. Fallback: arrow keys to aim, space to chomp. On a phone: tilt to aim, tap to chomp.
// 60 seconds. 10 per pickup, a bonus for clearing the maze. Getting caught ends the game.
import { tokens, bag, loop, keys, text, quick } from "../kit.js";

// Original layout. # wall, . pickup, P start, A and B chaser starts.
export const MAZE = [
  "###########",
  "#A...#...B#",
  "#.#.##.#..#",
  "#.#....#.##",
  "#...##....#",
  "##.#...#.##",
  "#..#.#.#..#",
  "#.##.#...##",
  "#....#.#..#",
  "#.#..P..#.#",
  "###########",
];
const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const OPEN = 0.42, CLOSED = 0.22, AIM = 0.035, CALIBRATE = 1.5;
let b = null, stopLoop = null;

// Next step from (x, y) toward target along open cells, by breadth-first search.
export function stepToward(walls, x, y, tx, ty) {
  const key = (a, c) => c * 11 + a;
  const prev = new Map([[key(x, y), null]]);
  const queue = [[x, y]];
  while (queue.length) {
    const [cx, cy] = queue.shift();
    if (cx === tx && cy === ty) {
      let cur = key(cx, cy), back = prev.get(cur);
      while (back != null && back !== key(x, y)) { cur = back; back = prev.get(cur); }
      return [cur % 11, Math.floor(cur / 11)];
    }
    for (const [dx, dy] of Object.values(DIRS)) {
      const nx = cx + dx, ny = cy + dy;
      if (!walls[ny]?.[nx] && !prev.has(key(nx, ny))) { prev.set(key(nx, ny), key(cx, cy)); queue.push([nx, ny]); }
    }
  }
  return [x, y];
}

export default {
  id: "chomp",
  name: "Chomp",
  sensors: ["camera", "tilt"],
  versus: "pass",
  hint: "Point your finger up, down, left or right to aim, then open and close your mouth to move one step and eat. Grab every dot, dodge the two chasers. No camera? Arrows to aim, Space to chomp.",

  start(canvas, ctx, onDone, api = {}) {
    const W = canvas.width, H = canvas.height, C = tokens();
    const LENGTH = quick() ? 20 : 60;
    b = bag();
    const k = keys(b, ["arrowup", "arrowdown", "arrowleft", "arrowright", " "]);
    let tapped = false;
    b.on(canvas, "pointerdown", () => { tapped = true; });

    const walls = MAZE.map((r) => [...r].map((c) => c === "#"));
    const dots = new Set();
    let px = 0, py = 0;
    const chasers = [];
    MAZE.forEach((r, y) => [...r].forEach((c, x) => {
      if (c === ".") dots.add(`${x},${y}`);
      if (c === "P") { px = x; py = y; }
      if (c === "A" || c === "B") chasers.push({ x, y, colour: c === "A" ? C.cyan : C.orange });
    }));
    const total = dots.size;

    let dir = "up", aimBy = "keys", score = 0, armed = false, jawShown = 0, chaseIn = 1.2, over = false, endIn = 0, endText = "";
    const calib = { xs: [], ys: [], x: null, y: null };

    const chomp = () => {
      const [dx, dy] = DIRS[dir];
      if (!walls[py + dy]?.[px + dx]) { px += dx; py += dy; }
      if (dots.delete(`${px},${py}`)) { score += 10; api.setScore?.(score); }
    };

    stopLoop = loop((dt, t) => {
      const f = api.face?.();
      const calibrating = t < CALIBRATE && f;
      if (calibrating) { calib.xs.push(f.x); calib.ys.push(f.y); }
      else if (calib.x == null && calib.xs.length) {
        const mid = (a) => a.sort((p, q) => p - q)[a.length >> 1];
        calib.x = mid(calib.xs); calib.y = mid(calib.ys);
      }

      if (!over && !calibrating) {
        // Aim: pointing finger, then head offset from centre, then phone tilt, then arrow keys
        const hand = api.hand?.();
        if (hand?.dir) { dir = hand.dir; aimBy = "finger"; }
        else if (hand) aimBy = "finger"; // hand in view but finger curled: keep the last direction
        else if (f && calib.x != null) {
          aimBy = "head";
          const dx = f.x - calib.x, dy = f.y - calib.y;
          if (Math.max(Math.abs(dx), Math.abs(dy)) > AIM) dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : dy > 0 ? "down" : "up";
        } else if (api.tilt?.active()) {
          aimBy = "tilt";
          const tx = api.tilt.x(), ty = api.tilt.y();
          if (Math.max(Math.abs(tx), Math.abs(ty)) > 0.25) dir = Math.abs(tx) > Math.abs(ty) ? (tx > 0 ? "right" : "left") : ty > 0 ? "down" : "up";
        }
        for (const d of ["up", "down", "left", "right"]) if (k.pressed(`arrow${d}`)) { dir = d; aimBy = "keys"; }

        // Chomp: mouth open past OPEN, then closed below CLOSED, is one step. Space or tap also chomp.
        jawShown = f ? f.jaw : Math.max(0, jawShown - dt * 4);
        if (f && f.jaw > OPEN) armed = true;
        if (f && armed && f.jaw < CLOSED) { armed = false; chomp(); }
        if (k.pressed(" ") || tapped) { jawShown = 1; chomp(); }
        tapped = false;

        // Chasers step on a timer that shortens over time. The second aims two cells ahead of you.
        chaseIn -= dt;
        if (chaseIn <= 0) {
          chaseIn = Math.max(0.32, 0.62 - t * 0.005);
          chasers.forEach((c, i) => {
            let tx = px, ty = py;
            if (i === 1) {
              const [dx, dy] = DIRS[dir];
              if (!walls[py + dy * 2]?.[px + dx * 2] && walls[py + dy * 2]) { tx = px + dx * 2; ty = py + dy * 2; }
            }
            [c.x, c.y] = stepToward(walls, c.x, c.y, tx, ty);
          });
        }
        if (chasers.some((c) => c.x === px && c.y === py)) { over = true; endIn = 1; endText = "Caught!"; }
        else if (!dots.size) { score += 500 + Math.ceil(LENGTH - t) * 10; api.setScore?.(score); over = true; endIn = 1.2; endText = "Maze cleared!"; }
        else if (t >= LENGTH) { over = true; endIn = 0.8; endText = "Time!"; }
      }
      if (over && (endIn -= dt) <= 0) { onDone(score); return false; }

      // Draw
      const cell = 58, ox = (W - cell * 11) / 2, oy = (H - cell * 11) / 2;
      ctx.fillStyle = C.deep;
      ctx.fillRect(0, 0, W, H);
      walls.forEach((r, y) => r.forEach((w, x) => {
        if (!w) return;
        ctx.fillStyle = C.violet; ctx.fillRect(ox + x * cell, oy + y * cell, cell, cell);
        ctx.strokeStyle = C.ink; ctx.lineWidth = 2; ctx.strokeRect(ox + x * cell + 1, oy + y * cell + 1, cell - 2, cell - 2);
      }));
      ctx.fillStyle = C.yellow;
      for (const d of dots) { const [x, y] = d.split(",").map(Number); ctx.fillRect(ox + x * cell + cell / 2 - 5, oy + y * cell + cell / 2 - 5, 10, 10); }
      // Chasers: diamonds with two eyes
      for (const c of chasers) {
        const cx = ox + c.x * cell + cell / 2, cy = oy + c.y * cell + cell / 2;
        ctx.fillStyle = c.colour;
        ctx.beginPath(); ctx.moveTo(cx, cy - 22); ctx.lineTo(cx + 22, cy); ctx.lineTo(cx, cy + 22); ctx.lineTo(cx - 22, cy); ctx.closePath(); ctx.fill();
        ctx.fillStyle = C.ink; ctx.fillRect(cx - 9, cy - 5, 6, 6); ctx.fillRect(cx + 3, cy - 5, 6, 6);
      }
      // Player: a square with a jaw that opens with yours, and an arrow for the direction
      const cx = ox + px * cell + cell / 2, cy = oy + py * cell + cell / 2, gap = 2 + jawShown * 14;
      ctx.fillStyle = C.pink;
      ctx.fillRect(cx - 20, cy - 20 - gap / 2, 40, 18);
      ctx.fillRect(cx - 20, cy + 2 + gap / 2 - 4, 40, 18);
      ctx.fillStyle = C.text;
      for (let i = 0; i < 4; i++) { ctx.fillRect(cx - 18 + i * 10, cy - 2 - gap / 2, 6, 4); ctx.fillRect(cx - 13 + i * 10, cy + gap / 2 - 2, 6, 4); }
      const [ax, ay] = DIRS[dir];
      ctx.fillStyle = C.yellow;
      ctx.beginPath();
      ctx.moveTo(cx + ax * 40, cy + ay * 40);
      ctx.lineTo(cx + ax * 26 - ay * 10, cy + ay * 26 + ax * 10);
      ctx.lineTo(cx + ax * 26 + ay * 10, cy + ay * 26 - ax * 10);
      ctx.closePath(); ctx.fill();

      // Side panel: time, dots left, chomp meter
      text(ctx, String(Math.max(0, Math.ceil(LENGTH - t))), 60, 80, { size: 48, color: C.text });
      text(ctx, `${total - dots.size}/${total}`, 60, 130, { size: 24, color: C.yellow });
      text(ctx, "CHOMP", W - 220, 80, { size: 22, color: f ? C.pink : C.muted });
      ctx.fillStyle = C.ink; ctx.fillRect(W - 220, 96, 160, 18);
      ctx.fillStyle = C.pink; ctx.fillRect(W - 220, 96, 160 * Math.min(1, jawShown), 18);
      ctx.fillStyle = C.yellow; ctx.fillRect(W - 220 + 160 * OPEN, 90, 3, 30);
      if (!f) text(ctx, "Space or tap", W - 220, 150, { size: 18, color: C.muted, font: "body" });
      text(ctx, "AIM", W - 220, 210, { size: 22, color: C.muted });
      text(ctx, { finger: "Finger", head: "Head", tilt: "Tilt", keys: "Arrow keys" }[aimBy], W - 220, 244, { size: 22, color: aimBy === "finger" ? C.cyan : C.text, font: "body" });
      if (api.video?.videoWidth && aimBy !== "finger" && f) text(ctx, "Point a finger to aim", W - 220, 274, { size: 16, color: C.muted, font: "body" });
      if (calibrating) text(ctx, "Look straight ahead", W / 2, oy - 14, { size: 28, color: C.text, align: "center" });
      if (over) text(ctx, endText, W / 2, H / 2, { size: 64, color: endText === "Caught!" ? C.red : C.green, align: "center" });
    });
  },

  stop() {
    stopLoop?.();
    b?.stop();
    stopLoop = b = null;
  },
};
