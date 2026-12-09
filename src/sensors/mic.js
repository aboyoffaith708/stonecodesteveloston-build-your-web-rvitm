// Microphone: loudness only. Audio is measured sample by sample and dropped; nothing is recorded or kept.
// level() is 0..1. onSpike(cb) fires on a sharp jump in loudness, at most once every 150 ms.
// The spike threshold follows the mic sensitivity slider (setSensitivity, called by the sensor manager).

let stream = null, ctx = null, analyser = null, buf = null, timer = 0;
let sensitivity = 50;
let baseline = 0, lastSpike = 0, current = 0;
const listeners = new Set();
const COOLDOWN = 150;

export async function start() {
  stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: false, autoGainControl: false } });
  ctx = new AudioContext();
  analyser = ctx.createAnalyser();
  analyser.fftSize = 512;
  buf = new Float32Array(analyser.fftSize);
  ctx.createMediaStreamSource(stream).connect(analyser);
  baseline = 0;
  timer = setInterval(sample, 16); // ponytail: ~60 checks a second keeps spikes snappy even when no game is drawing
}

// Ends the tracks and the audio graph.
export function stop() {
  clearInterval(timer);
  stream?.getTracks().forEach((t) => t.stop());
  ctx?.close();
  stream = ctx = analyser = buf = null;
  current = 0;
}

export const isRunning = () => !!analyser;
export const level = () => (analyser ? current : 0);

export function onSpike(cb) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}
export const clearSpikes = () => listeners.clear();

// Slider 0..100. Higher sensitivity = a smaller jump counts as a spike.
export function setSensitivity(v) { sensitivity = +v; }
export const threshold = () => 0.4 - (sensitivity / 100) * 0.34; // 0.40 at 0, 0.06 at 100

// Loudness right now, then spike check against a slow-moving baseline.
function sample() {
  analyser.getFloatTimeDomainData(buf);
  let sum = 0;
  for (const v of buf) sum += v * v;
  current = Math.min(1, Math.sqrt(sum / buf.length) * 5);
  const now = performance.now();
  if (current - baseline > threshold() && now - lastSpike > COOLDOWN) {
    lastSpike = now;
    for (const cb of listeners) cb(current);
  }
  baseline += (current - baseline) * 0.08;
}
