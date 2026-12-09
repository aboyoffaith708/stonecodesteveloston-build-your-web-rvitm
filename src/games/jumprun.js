// Jump Run: an endless runner. Low blocks to jump over, high bars to duck under. Speed rises over time.
// Stand still at the start so the game learns your neutral head height (kept for this game only).
// Head above the upper line = jump, head below the lower line = duck. Both lines show on the camera preview.
// Fallback: up and down arrows (Player 1 uses W/S in head to head). On a phone: tap to jump, swipe down to duck.
// Score is distance. One hit ends the run. Head to head: two lanes, the same obstacles, last one running wins.
import { tokens, bag, loop, keys, text, seeded, drawCamera } from "../kit.js";

const CALIBRATE = 1.5;

// Head as a jump/duck switch. Pure, so it can be tested with recorded head movements.
// - y is smoothed, and must stay above the jump line for 2 frames, so tracker jitter cannot jump you.
// - One jump per raise: the head must drop back near neutral before the next jump can fire.
// - Lines scale with face size (box height), so sitting closer or further away feels the same.
// - Neutral follows slow posture drift (leaning back after pressing Start) while the head is between the lines.
export function headSwitch() {
  let base = null, smooth = null, upFrames = 0, armed = true;
  return {
    calibrate(samples) {
      if (samples.length) base = [...samples].sort((a, c) => a - c)[samples.length >> 1];
    },
    get ready() { return base != null; },
    update(y, h) {
      if (base == null) base = y; // no calibration samples: start from wherever the head is now
      smooth = smooth == null ? y : smooth + (y - smooth) * 0.5;
      const up = Math.max(0.035, h * 0.28), down = Math.max(0.04, h * 0.32); // ponytail: tune 0.28 / 0.32 if jumps feel too hard or too easy
      const dy = smooth - base;
      const isUp = dy < -up, isDown = dy > down;
      upFrames = isUp ? upFrames + 1 : 0;
      const jump = armed && upFrames >= 2;
      if (jump) armed = false;
      if (dy > -up * 0.5) armed = true;
      if (!isUp && !isDown) base += (smooth - base) * 0.01;
      return { jump, duck: isDown, upLine: base - up, downLine: base + down, y: smooth };
    },
  };
}
let b = null, stopLoop = null;

export default {
  id: "jump-run",
  name: "Jump Run",
  sensors: ["camera"],
  versus: "split",
  hint: "Stand still to set your height. Raise your head to jump the low blocks, dip it to duck the high bars. No camera? Up and down arrows, or tap and swipe down.",

  start(canvas, ctx, onDone, api = {}) {
    const W = canvas.width, H = canvas.height, C = tokens();
    const versus = api.mode === "versus";
    b = bag();
    const k = keys(b, ["arrowup", "arrowdown", "w", "s", " "]);
    const GROUND = H - 110;

    // One shared obstacle list, so both lanes face exactly the same course.
    const rng = seeded(Date.now());
    const course = [];
    const obstacleAt = (i) => {
      while (course.length <= i) {
        const prev = course.at(-1)?.pos ?? 700;
        course.push({ pos: prev + 420 + rng() * 480, kind: rng() < 0.55 ? "low" : "high" });
      }
      return course[i];
    };

    const mk = (x0, w, colour, label, up, down) => ({ x0, w, colour, label, up, down, y: 0, vy: 0, ducking: 0, dist: 0, alive: true, samples: [], head: headSwitch(), lines: null, jumpBuffer: 0, flash: 0, touchY: null, swiped: false, tapDuck: 0 });
    const lanes = versus
      ? [mk(0, W / 2, C.pink, "1P", "w", "s"), mk(W / 2, W / 2, C.cyan, "2P", "arrowup", "arrowdown")]
      : [mk(0, W, C.yellow, "", "arrowup", "arrowdown")];
    const laneAt = (x) => lanes.find((l) => x >= l.x0 && x < l.x0 + l.w) ?? lanes[0];

    // Touch: a tap jumps, a downward swipe ducks.
    const pos = (e) => { const r = canvas.getBoundingClientRect(); return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H }; };
    b.on(canvas, "pointerdown", (e) => { const p = pos(e), l = laneAt(p.x); l.touchY = p.y; l.swiped = false; });
    b.on(canvas, "pointermove", (e) => { const p = pos(e), l = laneAt(p.x); if (l.touchY != null && p.y - l.touchY > 40) { l.swiped = true; l.tapDuck = 0.7; } });
    b.on(canvas, "pointerup", (e) => { const l = laneAt(pos(e).x); if (l.touchY != null && !l.swiped) l.tapJump = true; l.touchY = null; });

    const faceFor = (i) => (versus ? (i ? api.faces?.().p2 : api.faces?.().p1) : api.face?.());
    const score = (l) => Math.floor(l.dist / 10);
    const report = () => api.setScore?.(versus ? { p1: score(lanes[0]), p2: score(lanes[1]) } : score(lanes[0]));
    let over = false, endIn = 0;

    stopLoop = loop((dt, t) => {
      const calibrating = t < CALIBRATE;
      const speed = Math.min(1150, 430 + Math.max(0, t - CALIBRATE) * 16);

      lanes.forEach((l, i) => {
        const f = faceFor(i);
        if (calibrating) { if (f) l.samples.push(f.y); return; }
        if (!l.head.ready) l.head.calibrate(l.samples);
        if (!l.alive) return;
        const soloKeys = !versus && (l === lanes[0]);
        const head = f ? l.head.update(f.y, f.box.h) : null;
        l.lines = head;
        if (head?.jump) l.flash = 0.25;
        l.flash = Math.max(0, l.flash - dt);
        const headDown = !!head?.duck;
        // A jump asked for just before landing still happens on landing.
        if (head?.jump || k.pressed(l.up) || (soloKeys && k.pressed("w", " ")) || l.tapJump) l.jumpBuffer = 0.2;
        l.jumpBuffer = Math.max(0, l.jumpBuffer - dt);
        const wantJump = l.jumpBuffer > 0;
        l.tapJump = false;
        l.tapDuck = Math.max(0, l.tapDuck - dt);
        l.ducking = headDown || k.held(l.down) || (soloKeys && k.held("s")) || l.tapDuck > 0;
        if (wantJump && l.y === 0) { l.vy = -1150; l.jumpBuffer = 0; }
        l.vy += 3200 * dt;
        l.y = Math.min(0, l.y + l.vy * dt);
        if (l.y === 0) l.vy = 0;
        l.dist += speed * dt;

        // Collision with the next obstacles near the runner
        const px = 120, pw = 44, ph = l.ducking && l.y === 0 ? 40 : 84;
        const top = GROUND + l.y - ph, bottom = GROUND + l.y;
        for (let n = 0; ; n++) {
          const o = obstacleAt(n), ox = px + (o.pos - l.dist);
          if (ox > px + 200) break;
          if (ox + 50 < px) continue;
          const [oTop, oBottom] = o.kind === "low" ? [GROUND - 52, GROUND] : [GROUND - 170, GROUND - 52];
          if (ox < px + pw && ox + 50 > px && top < oBottom && bottom > oTop) l.alive = false;
        }
      });
      if (!calibrating) report();
      if (!over && lanes.every((l) => !l.alive)) { over = true; endIn = 0.7; }
      if (over && (endIn -= dt) <= 0) {
        onDone(versus ? { p1: score(lanes[0]), p2: score(lanes[1]) } : score(lanes[0]));
        return false;
      }

      // Draw
      ctx.fillStyle = C.deep;
      ctx.fillRect(0, 0, W, H);
      lanes.forEach((l) => {
        ctx.save();
        ctx.beginPath(); ctx.rect(l.x0, 0, l.w, H); ctx.clip();
        ctx.fillStyle = C.ink; ctx.fillRect(l.x0, GROUND, l.w, H - GROUND);
        ctx.strokeStyle = C.pink; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(l.x0, GROUND); ctx.lineTo(l.x0 + l.w, GROUND); ctx.stroke();
        ctx.globalAlpha = 0.4; ctx.lineWidth = 2;
        for (let gx = -(l.dist % 60); gx < l.w; gx += 60) { ctx.beginPath(); ctx.moveTo(l.x0 + gx, GROUND); ctx.lineTo(l.x0 + gx - 40, H); ctx.stroke(); }
        ctx.globalAlpha = 1;
        for (let n = 0; ; n++) {
          const o = obstacleAt(n), ox = l.x0 + 120 + (o.pos - l.dist);
          if (ox > l.x0 + l.w) break;
          if (ox + 50 < l.x0) continue;
          ctx.fillStyle = o.kind === "low" ? C.orange : C.violet;
          if (o.kind === "low") ctx.fillRect(ox, GROUND - 52, 50, 52);
          else { ctx.fillRect(ox, GROUND - 170, 50, 118); ctx.fillStyle = C.line; ctx.fillRect(ox + 20, 0, 10, GROUND - 170); }
        }
        const ph = l.ducking && l.y === 0 ? 40 : 84;
        ctx.fillStyle = l.alive ? l.colour : C.red;
        ctx.fillRect(l.x0 + 120, GROUND + l.y - ph, 44, ph);
        if (l.label) text(ctx, l.label, l.x0 + 24, 52, { size: 32, color: l.colour });
        text(ctx, `${score(l)} m`, l.x0 + (versus ? l.w - 24 : 24 + (l.label ? 80 : 0)), 52, { size: 32, color: C.yellow, align: versus ? "right" : "left" });
        if (!l.alive) text(ctx, "Crash!", l.x0 + l.w / 2, H / 2 - 40, { size: 56, color: C.red, align: "center" });
        ctx.restore();
      });
      if (versus) { ctx.fillStyle = C.line; ctx.fillRect(W / 2 - 3, 0, 6, H); }
      if (calibrating) text(ctx, "Stand still", W / 2, H / 2 - 80, { size: 48, color: C.text, align: "center" });

      // Camera preview with each player's jump and duck lines
      const pw = versus ? 240 : 200, ph = pw * 0.75, px = versus ? W / 2 - pw / 2 : W - pw - 20, py = 76;
      if (api.video && drawCamera(ctx, api.video, px, py, pw, ph)) {
        ctx.strokeStyle = C.line; ctx.lineWidth = 3; ctx.strokeRect(px, py, pw, ph);
        lanes.forEach((l, i) => {
          const ln = l.lines;
          if (!ln) return;
          const x0 = versus ? px + i * (pw / 2) : px, w = versus ? pw / 2 : pw;
          ctx.fillStyle = C.cyan; ctx.fillRect(x0, py + ln.upLine * ph, w, 3);
          ctx.fillStyle = C.orange; ctx.fillRect(x0, py + ln.downLine * ph, w, 3);
          const f = faceFor(i);
          // The dot is the smoothed head height the game actually uses; cyan for a moment when a jump fires.
          if (f) { ctx.fillStyle = l.flash > 0 ? C.cyan : l.colour; ctx.beginPath(); ctx.arc(px + f.x * pw, py + ln.y * ph, 7, 0, Math.PI * 2); ctx.fill(); }
        });
        text(ctx, "Jump", px + 6, py + 18, { size: 14, color: C.cyan });
        text(ctx, "Duck", px + 6, py + ph - 8, { size: 14, color: C.orange });
      }
    });
  },

  stop() {
    stopLoop?.();
    b?.stop();
    stopLoop = b = null;
  },
};
