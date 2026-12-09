// Small shared helpers for game files: colours from the design tokens, a frame loop,
// keys, listeners that clean themselves up, and text in the arcade fonts.

// Design token colours, read once from CSS.
export function tokens() {
  const css = getComputedStyle(document.documentElement);
  const c = (n) => css.getPropertyValue(`--${n}`).trim();
  return Object.fromEntries(["ink", "deep", "panel", "line", "text", "muted", "yellow", "pink", "cyan", "orange", "red", "green", "blue", "violet"].map((n) => [n, c(n)]));
}

// Collects listeners and timers so stop() can remove every one of them.
export function bag() {
  const offs = [];
  return {
    on(target, type, fn, opts) { target.addEventListener(type, fn, opts); offs.push(() => target.removeEventListener(type, fn, opts)); },
    add(off) { offs.push(off); },
    stop() { offs.splice(0).forEach((f) => f()); },
  };
}

// Calls fn(dt seconds, t seconds) every frame until it returns false or stop() is called.
export function loop(fn) {
  let raf = 0, last = performance.now(), t = 0, alive = true;
  const frame = (now) => {
    if (!alive) return;
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    t += dt;
    if (fn(dt, t) === false) return;
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);
  return () => { alive = false; cancelAnimationFrame(raf); };
}

// Which keys are held right now, plus one-shot presses.
export function keys(b, watched) {
  const held = new Set(), hits = new Set();
  const want = new Set(watched.map((k) => k.toLowerCase()));
  b.on(window, "keydown", (e) => {
    const k = e.key.toLowerCase();
    if (!want.has(k)) return;
    e.preventDefault();
    if (!held.has(k)) hits.add(k);
    held.add(k);
  });
  b.on(window, "keyup", (e) => held.delete(e.key.toLowerCase()));
  return {
    held: (...ks) => ks.some((k) => held.has(k)),
    pressed: (...ks) => ks.some((k) => hits.delete(k)), // true once per press
  };
}

export function text(ctx, str, x, y, { size = 32, color = "#fff", align = "left", font = "display", baseline = "alphabetic" } = {}) {
  const family = font === "marquee" ? "Bungee, Silkscreen, sans-serif" : font === "body" ? "'Space Grotesk', sans-serif" : "Silkscreen, monospace";
  ctx.font = `${font === "display" ? "700 " : ""}${size}px ${family}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = baseline;
  ctx.fillText(str, x, y);
}

// Draws the live camera mirrored into a rectangle (the frame is drawn, never kept).
export function drawCamera(ctx, video, x, y, w, h) {
  if (!video?.videoWidth) return false;
  ctx.save();
  ctx.translate(x + w, y);
  ctx.scale(-1, 1);
  ctx.drawImage(video, 0, 0, w, h);
  ctx.restore();
  return true;
}

// Repeatable random numbers, so both players in head to head get the same sequence.
export function seeded(seed) {
  let s = seed >>> 0 || 1;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

// Add ?quick to the URL for short rounds while testing.
export const quick = () => typeof location !== "undefined" && new URLSearchParams(location.search).has("quick");

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
