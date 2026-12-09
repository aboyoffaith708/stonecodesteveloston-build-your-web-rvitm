// Sensor manager: camera, mic, tilt.
// Privacy: readings are used for the current frame and thrown away. Nothing here stores, logs or sends them.
// States: "off" (available, not running), "on", "denied" (user or browser blocked it), "missing" (no such sensor).

export const SENSORS = ["camera", "mic", "tilt"];
const state = { camera: "off", mic: "off", tilt: "off" };
const listeners = new Set();

let camStream = null;
let micStream = null, audioCtx = null, analyser = null, micBuf = null;
let tiltReading = null, tiltHandler = null;
let micGain = 1;

export const video = Object.assign(document.createElement("video"), { muted: true, playsInline: true, autoplay: true });

export const getState = (name) => state[name];
export const isOn = (name) => state[name] === "on";
export function onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }
function set(name, value) {
  if (state[name] === value) return;
  state[name] = value;
  for (const fn of listeners) fn(name, value);
}

// Finds out which sensors exist without asking for permission.
export async function detect() {
  const md = navigator.mediaDevices;
  if (md?.enumerateDevices) {
    const kinds = new Set((await md.enumerateDevices()).map((d) => d.kind));
    if (!kinds.has("videoinput")) set("camera", "missing");
    if (!kinds.has("audioinput")) set("mic", "missing");
  } else {
    set("camera", "missing");
    set("mic", "missing");
  }
  // A permission the user already blocked shows as DENIED straight away.
  for (const [name, perm] of [["camera", "camera"], ["mic", "microphone"]]) {
    if (state[name] === "missing") continue;
    try {
      if ((await navigator.permissions.query({ name: perm })).state === "denied") set(name, "denied");
    } catch { /* Firefox and Safari may not support this query; the toggle finds out instead */ }
  }
  set("tilt", (await hasTilt()) ? "off" : "missing");
}

// Listen briefly for a real reading. With none, a touch device that gates tilt behind a permission
// (iPhone, and some Chrome builds) still counts as having it; a laptop does not.
function hasTilt() {
  if (!("DeviceOrientationEvent" in window)) return Promise.resolve(false);
  const gated = typeof DeviceOrientationEvent.requestPermission === "function" && navigator.maxTouchPoints > 0;
  return new Promise((resolve) => {
    const done = (ok) => { removeEventListener("deviceorientation", probe); clearTimeout(timer); resolve(ok); };
    const probe = (e) => { if (e.beta != null) done(true); };
    const timer = setTimeout(() => done(gated), 600); // ponytail: laptops fire nothing or nulls; 600ms is the knob
    addEventListener("deviceorientation", probe);
  });
}

// Call from a click handler: browsers only show permission prompts after a user gesture.
export async function enable(name) {
  if (state[name] === "on" || state[name] === "missing") return state[name];
  try {
    if (name === "camera") {
      camStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 360 } } });
      video.srcObject = camStream;
      await video.play().catch(() => {});
    } else if (name === "mic") {
      micStream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: false } });
      audioCtx = new AudioContext();
      analyser = audioCtx.createAnalyser();
      analyser.fftSize = 1024;
      micBuf = new Float32Array(analyser.fftSize);
      audioCtx.createMediaStreamSource(micStream).connect(analyser);
    } else if (name === "tilt") {
      if (typeof DeviceOrientationEvent.requestPermission === "function") {
        if ((await DeviceOrientationEvent.requestPermission()) !== "granted") throw Object.assign(new Error("denied"), { name: "NotAllowedError" });
      }
      tiltHandler = (e) => { if (e.beta != null) tiltReading = { beta: e.beta, gamma: e.gamma }; };
      addEventListener("deviceorientation", tiltHandler);
    }
    set(name, "on");
  } catch (err) {
    set(name, err.name === "NotFoundError" || err.name === "OverconstrainedError" ? "missing" : "denied");
  }
  return state[name];
}

// Turning a sensor off stops its tracks, so the browser's camera or mic light goes out.
export function disable(name) {
  if (name === "camera" && camStream) {
    camStream.getTracks().forEach((t) => t.stop());
    camStream = null;
    video.srcObject = null;
  } else if (name === "mic" && micStream) {
    micStream.getTracks().forEach((t) => t.stop());
    audioCtx?.close();
    micStream = audioCtx = analyser = micBuf = null;
  } else if (name === "tilt" && tiltHandler) {
    removeEventListener("deviceorientation", tiltHandler);
    tiltHandler = tiltReading = null;
  }
  if (state[name] === "on") set(name, "off");
}

export const toggle = (name) => (state[name] === "on" ? disable(name) : enable(name));

// Mic loudness right now, 0 to 1, after the sensitivity slider. Null when the mic is off.
export function micLevel() {
  if (!analyser) return null;
  analyser.getFloatTimeDomainData(micBuf);
  let sum = 0;
  for (const v of micBuf) sum += v * v;
  return Math.min(1, Math.sqrt(sum / micBuf.length) * 4 * micGain);
}

// Slider value 0 to 100 maps to a gain of 0.25x to 4x; 50 is 1x.
export function setMicSensitivity(v) { micGain = 2 ** ((v - 50) / 25); }

// Tilt right now: x is left/right, y is forward/back, each -1 to 1. Null when tilt is off or has not reported yet.
export function tilt() {
  if (!tiltReading) return null;
  const c = (v) => Math.max(-1, Math.min(1, v / 35));
  return { x: c(tiltReading.gamma), y: c(tiltReading.beta - 30) }; // ponytail: 30 degrees is a comfortable "flat" hold; tune if games feel off
}
