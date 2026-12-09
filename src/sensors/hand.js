// Hand tracking with MediaPipe HandLandmarker, running inside the browser. Used for pointing.
// The model is served by this site (public/models). Each frame is read, turned into a direction and dropped:
// nothing is stored, logged or sent.

let trackerPromise = null;

export function loadHandTracker() {
  trackerPromise ??= (async () => {
    const { FilesetResolver, HandLandmarker } = await import("@mediapipe/tasks-vision");
    const files = await FilesetResolver.forVisionTasks("/mediapipe");
    return HandLandmarker.createFromOptions(files, {
      baseOptions: { modelAssetPath: "/models/hand_landmarker.task", delegate: "CPU" },
      runningMode: "VIDEO",
      numHands: 1,
      minHandDetectionConfidence: 0.5,
    });
  })();
  trackerPromise.catch(() => { trackerPromise = null; });
  return trackerPromise;
}

const WRIST = 0, INDEX_BASE = 5, INDEX_TIP = 8;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

// Which way the index finger points, from its 21 landmarks. Mirrored like a selfie, so pointing to your
// right reads as "right". Null when the finger is curled (not clearly pointing).
export function pointing(points) {
  const base = points[INDEX_BASE], tip = points[INDEX_TIP], wrist = points[WRIST];
  if (dist(tip, base) < dist(base, wrist) * 0.55) return null; // ponytail: 0.55 = how straight the finger must be
  const dx = -(tip.x - base.x), dy = tip.y - base.y;
  return {
    dir: Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : dy > 0 ? "down" : "up",
    x: 1 - tip.x,
    y: tip.y,
    base: { x: 1 - base.x, y: base.y },
  };
}

let lastTs = 0;
// The first hand in view as { dir, x, y } (dir null if the finger is curled), or null if no hand.
export function trackHand(tracker, video) {
  if (!video.videoWidth) return null;
  const ts = Math.max(performance.now(), lastTs + 1);
  lastTs = ts;
  const pts = tracker.detectForVideo(video, ts).landmarks[0];
  if (!pts) return null;
  return pointing(pts) ?? { dir: null, x: 1 - pts[INDEX_TIP].x, y: pts[INDEX_TIP].y, base: { x: 1 - pts[INDEX_BASE].x, y: pts[INDEX_BASE].y } };
}
