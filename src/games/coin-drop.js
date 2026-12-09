// Coin Drop: a keyboard test game so the arcade loop can be played end to end.
// Catch coins, dodge bombs, 30 seconds. Arrow keys or A/D; on a phone, touch and drag.

const LENGTH = 30;
let raf = 0, cleanup = null;

export default {
  id: "coin-drop",
  name: "Coin Drop",
  sensors: [],
  hint: "Catch the coins with the arrow keys. Dodge the red bombs. 30 seconds.",

  start(canvas, ctx, onDone, api = {}) {
    const W = canvas.width, H = canvas.height;
    const css = getComputedStyle(document.documentElement);
    const col = (n) => css.getPropertyValue(`--${n}`).trim();
    const C = { sky: col("deep"), grid: col("pink"), coin: col("yellow"), bomb: col("red"), basket: col("cyan"), text: col("text") };

    const keys = new Set();
    let x = W / 2, target = null, items = [], score = 0, t = 0, spawn = 0, last = performance.now(), done = false;
    const down = (e) => { if (["ArrowLeft", "ArrowRight", "a", "d", "A", "D"].includes(e.key)) { keys.add(e.key.toLowerCase()); e.preventDefault(); } };
    const up = (e) => keys.delete(e.key.toLowerCase());
    const point = (e) => { const r = canvas.getBoundingClientRect(); target = ((e.clientX - r.left) / r.width) * W; };
    const drag = (e) => { if (e.buttons) point(e); };
    const release = () => { target = null; };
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

    const frame = (now) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      t += dt;
      const dir = (keys.has("arrowright") || keys.has("d") ? 1 : 0) - (keys.has("arrowleft") || keys.has("a") ? 1 : 0);
      if (target != null) x += Math.sign(target - x) * Math.min(Math.abs(target - x), 900 * dt);
      else x += dir * 900 * dt;
      x = Math.max(80, Math.min(W - 80, x));

      spawn -= dt;
      if (spawn <= 0) {
        spawn = 0.45;
        items.push({ x: 60 + Math.random() * (W - 120), y: -30, v: 260 + t * 8, bomb: Math.random() < 0.22 });
      }
      for (const it of items) it.y += it.v * dt;
      items = items.filter((it) => {
        const caught = it.y > H - 110 && it.y < H - 60 && Math.abs(it.x - x) < 90;
        if (caught) { score = Math.max(0, score + (it.bomb ? -50 : 10)); api.setScore?.(score); }
        return !caught && it.y < H + 40;
      });

      ctx.fillStyle = C.sky;
      ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = C.grid;
      ctx.globalAlpha = 0.35;
      ctx.lineWidth = 2;
      for (let gy = H - 60; gy < H; gy += 15) { ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(W, gy); ctx.stroke(); }
      ctx.globalAlpha = 1;
      for (const it of items) {
        ctx.fillStyle = it.bomb ? C.bomb : C.coin;
        ctx.fillRect(it.x - 18, it.y - 18, 36, 36);
      }
      ctx.fillStyle = C.basket;
      ctx.fillRect(x - 80, H - 90, 160, 24);

      if (t >= LENGTH && !done) { done = true; onDone(score); return; }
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
