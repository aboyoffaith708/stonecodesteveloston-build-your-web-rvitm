// Phone tilt from DeviceOrientationEvent. Used only on phones (touch devices).
// start() must run from a tap: iOS asks permission then. x() and y() are -1..1, smoothed, with a deadzone.
// Readings are used for the current frame and dropped.

const RANGE = 30;       // degrees of tilt that count as full (1)
const DEADZONE = 0.08;  // ignore tiny wobbles
const SMOOTH = 0.2;     // 0..1, higher follows faster
let raw = null, sx = 0, sy = 0, handler = null, last = 0;

export async function start() {
  if (typeof DeviceOrientationEvent?.requestPermission === "function") {
    if ((await DeviceOrientationEvent.requestPermission()) !== "granted") throw Object.assign(new Error("denied"), { name: "NotAllowedError" });
  }
  handler = (e) => { if (e.beta != null) raw = { beta: e.beta, gamma: e.gamma }; };
  addEventListener("deviceorientation", handler);
}

export function stop() {
  if (handler) removeEventListener("deviceorientation", handler);
  handler = raw = null;
  sx = sy = 0;
}

export const isRunning = () => !!handler;
export const hasReading = () => !!raw;

const shape = (v) => {
  const c = Math.max(-1, Math.min(1, v / RANGE));
  return Math.abs(c) < DEADZONE ? 0 : (c - Math.sign(c) * DEADZONE) / (1 - DEADZONE);
};
// ponytail: holding the phone at 30 degrees counts as flat; that is the comfortable reading angle.
function update() {
  const now = performance.now();
  if (!raw || now - last < 8) return; // once per frame, whichever of x() or y() is asked first
  last = now;
  sx += (shape(raw.gamma) - sx) * SMOOTH;
  sy += (shape(raw.beta - 30) - sy) * SMOOTH;
}
export const x = () => (update(), sx);
export const y = () => (update(), sy);
