// Coin Drop: a test game so every arcade flow can be played end to end.
// Catch coins, dodge bombs, 30 seconds.
// Solo: arrow keys or A/D; on a phone, touch and drag.
// Versus (head to head): the screen splits in two. Each player's face steers their own basket;
// without a camera, Player 1 uses A/D and Player 2 the arrow keys; touch works on each half.

let raf = 0, cleanup = null;

export default {
  id: "coin-drop",
  name: "Coin Drop",
  sensors: [],
  versus: ["split", "pass"], // test game offers both so each flow can be tried
  hint: "Catch the coins with the arrow keys. Dodge the red bombs. 30 seconds.",

  start(canvas, ctx, onDone, api = {}) {
    // ponytail: add ?quick to the URL for 5-second rounds while testing
    const LENGTH = new URLSearchParams(location.search).has("quick") ? 5 : 30;
    const W = canvas.width, H = canvas.height;
    const versus = api.mode === "versus";
    const css = getComputedStyle(document.documentElement);
    const col = (n) => css.getPropertyValue(`--${n}`).trim();
    const C = { sky: col("deep"), grid: col("pink"), coin: col("yellow"), bomb: col("red"), line: col("line"), p1: col("pink"), p2: col("cyan"), solo: col("cyan") };

    // A lane is one player's strip of the screen.
    const lane = (x0, w, left, right, colour) => ({ x0, w, x: x0 + w / 2, target: null, items: [], score: 0, spawn: 0, left, right, colour });
    const lanes = versus
      ? [lane(0, W / 2, ["a"], ["d"], C.p1), lane(W / 2, W / 2, ["arrowleft"], ["arrowright"], C.p2)]
      : [lane(0, W, ["arrowleft", "a"], ["arrowright", "d"], C.solo)];
    const BASKET = versus ? 120 : 160;

    const keys = new Set();
    const watched = new Set(lanes.flatMap((l) => [...l.left, ...l.right]));
    const down = (e) => { const k = e.key.toLowerCase(); if (watched.has(k)) { keys.add(k); e.preventDefault(); } };
    const up = (e) => keys.delete(e.key.toLowerCase());
    const laneAt = (x) => lanes.find((l) => x >= l.x0 && x < l.x0 + l.w) ?? lanes[0];
    const point = (e) => { const r = canvas.getBoundingClientRect(); const x = ((e.clientX - r.left) / r.width) * W; laneAt(x).target = x; };
    const drag = (e) => { if (e.buttons) point(e); };
    const release = () => lanes.forEach((l) => (l.target = null));
    addEventListener("keydown", down);
    addEventListener("keyup", up);
    canvas.addEventListener("pointerdown", point);
    canvas.addEventListener("pointermove", drag);
    addEventListener("pointerup", release);
    cleanup = () => {
      removeEventListener("keydown", down);
      removeEventListener("keyup", up);
      canvas.removeEventListener("pointerdown", point);
      canvas.removeEventListener("pointermove", drag);
      removeEventListener("pointerup", release);
    };

    let t = 0, last = performance.now(), done = false;
    const report = () => api.setScore?.(versus ? { p1: lanes[0].score, p2: lanes[1].score } : lanes[0].score);

    const frame = (now) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      t += dt;

      // Head to head: a face on a player's side of the camera steers that player's basket.
      const faces = versus ? api.faces?.() : null;
      lanes.forEach((l, i) => {
        const face = faces && (i ? faces.p2 : faces.p1);
        if (face) {
          const centre = face.x; // head position, 0..1 across the mirrored camera
          const local = versus ? (i ? (centre - 0.5) * 2 : centre * 2) : centre;
          l.target = l.x0 + Math.max(0, Math.min(1, local)) * l.w;
        }
        const dir = (l.right.some((k) => keys.has(k)) ? 1 : 0) - (l.left.some((k) => keys.has(k)) ? 1 : 0);
        if (l.target != null && !dir) l.x += Math.sign(l.target - l.x) * Math.min(Math.abs(l.target - l.x), 900 * dt);
        else l.x += dir * 900 * dt;
        l.x = Math.max(l.x0 + BASKET / 2, Math.min(l.x0 + l.w - BASKET / 2, l.x));
        if (!face && dir) l.target = null;

        l.spawn -= dt;
        if (l.spawn <= 0) {
          l.spawn = versus ? 0.6 : 0.45;
          l.items.push({ x: l.x0 + 40 + Math.random() * (l.w - 80), y: -30, v: 260 + t * 8, bomb: Math.random() < 0.22 });
        }
        for (const it of l.items) it.y += it.v * dt;
        l.items = l.items.filter((it) => {
          const caught = it.y > H - 110 && it.y < H - 60 && Math.abs(it.x - l.x) < BASKET / 2 + 10;
          if (caught) { l.score = Math.max(0, l.score + (it.bomb ? -50 : 10)); report(); }
          return !caught && it.y < H + 40;
        });
      });

      ctx.fillStyle = C.sky;
      ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = C.grid;
      ctx.globalAlpha = 0.35;
      ctx.lineWidth = 2;
      for (let gy = H - 60; gy < H; gy += 15) { ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(W, gy); ctx.stroke(); }
      ctx.globalAlpha = 1;
      if (versus) {
        ctx.fillStyle = C.line;
        ctx.fillRect(W / 2 - 3, 0, 6, H);
        ctx.font = "700 36px Silkscreen, monospace";
        ctx.fillStyle = C.p1; ctx.fillText("1P", 24, 52);
        ctx.fillStyle = C.p2; ctx.fillText("2P", W - 80, 52);
      }
      for (const l of lanes) {
        for (const it of l.items) {
          ctx.fillStyle = it.bomb ? C.bomb : C.coin;
          ctx.fillRect(it.x - 18, it.y - 18, 36, 36);
        }
        ctx.fillStyle = l.colour;
        ctx.fillRect(l.x - BASKET / 2, H - 90, BASKET, 24);
      }

      if (t >= LENGTH && !done) {
        done = true;
        onDone(versus ? { p1: lanes[0].score, p2: lanes[1].score } : lanes[0].score);
        return;
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
  },

  stop() {
    cancelAnimationFrame(raf);
    cleanup?.();
    cleanup = null;
  },
};
