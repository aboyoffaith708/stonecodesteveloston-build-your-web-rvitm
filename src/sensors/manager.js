// Sensor manager: camera, mic, tilt. Owns on/off state and permission; mic.js and tilt.js do the reading.
// Privacy: readings are used for the current frame and thrown away. Nothing here stores, logs or sends them.
// States: "off" (available, not running), "on", "denied" (user or browser blocked it), "missing" (no such sensor).
import * as mic from "./mic.js";
import * as tiltSensor from "./tilt.js";

export const SENSORS = ["camera", "mic", "tilt"];
const state = { camera: "off", mic: "off", tilt: "off" };
const listeners = new Set();
let camStream = null;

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

// Tilt is for phones only. A touch device that gates it behind a permission (iPhone) counts as having it;
// otherwise listen briefly for a real reading.
function hasTilt() {
  if (!("DeviceOrientationEvent" in window) || !(navigator.maxTouchPoints > 0)) return Promise.resolve(false);
  if (typeof DeviceOrientationEvent.requestPermission === "function") return Promise.resolve(true);
  return new Promise((resolve) => {
    const done = (ok) => { removeEventListener("deviceorientation", probe); clearTimeout(timer); resolve(ok); };
    const probe = (e) => { if (e.beta != null) done(true); };
    const timer = setTimeout(() => done(false), 600); // ponytail: 600ms is the knob if slow phones report late
    addEventListener("deviceorientation", probe);
  });
}

// Call from a click handler: browsers only show permission prompts after a user gesture.
export async function enable(name) {
  if (state[name] === "on" || state[name] === "missing") return state[name];
  try {
    if (name === "camera") {
      // Low resolution: plenty for face tracking, cheap to process.
      camStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 320 }, height: { ideal: 240 } } });
      video.srcObject = camStream;
      await video.play().catch(() => {});
    } else if (name === "mic") {
      await mic.start();
    } else if (name === "tilt") {
      await tiltSensor.start();
    }
    set(name, "on");
  } catch (err) {
    set(name, err.name === "NotFoundError" || err.name === "OverconstrainedError" ? "missing" : "denied");
  }
  return state[name];
}

// Turning a sensor off stops its tracks and listeners, so the browser's camera or mic light goes out.
export function disable(name) {
  if (name === "camera" && camStream) {
    camStream.getTracks().forEach((t) => t.stop());
    camStream = null;
    video.srcObject = null;
  } else if (name === "mic") {
    mic.stop();
  } else if (name === "tilt") {
    tiltSensor.stop();
  }
  if (state[name] === "on") set(name, "off");
}

export const toggle = (name) => (state[name] === "on" ? disable(name) : enable(name));

// True only while the stream or listener is actually live: used by the final checks.
export const isLive = (name) =>
  name === "camera" ? !!camStream?.getTracks().some((t) => t.readyState === "live") : name === "mic" ? mic.isRunning() : tiltSensor.isRunning();

export const micLevel = () => (mic.isRunning() ? mic.level() : null);
export const setMicSensitivity = (v) => mic.setSensitivity(v);
export const tilt = () => (tiltSensor.isRunning() ? { x: tiltSensor.x(), y: tiltSensor.y() } : null);
