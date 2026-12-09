// Face tracking with MediaPipe FaceLandmarker (with blendshapes), running inside the browser.
// The model and runtime are served by this site (public/models, public/mediapipe). Each frame is read,
// turned into a few numbers and dropped: nothing is stored, logged or sent.
//
// track(video) gives, for up to 2 faces, sorted left to right (so Player 1 is always the left face):
//   x, y   head position, 0..1, mirrored like a selfie (x = 0 is the player's left)
//   roll   head tilt, -1 (left ear down) .. 1 (right ear down)
//   jaw    jawOpen blendshape, 0 (closed) .. 1 (wide open)
//   box    { x, y, w, h } around the face, 0..1, mirrored

let trackerPromise = null;

export function loadFaceTracker() {
  trackerPromise ??= (async () => {
    const { FilesetResolver, FaceLandmarker } = await import("@mediapipe/tasks-vision");
    const files = await FilesetResolver.forVisionTasks("/mediapipe");
    return FaceLandmarker.createFromOptions(files, {
      baseOptions: { modelAssetPath: "/models/face_landmarker.task", delegate: "CPU" },
      runningMode: "VIDEO",
      numFaces: 2,
      outputFaceBlendshapes: true,
      minFaceDetectionConfidence: 0.5,
    });
  })();
  trackerPromise.catch(() => { trackerPromise = null; }); // allow a retry later
  return trackerPromise;
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const EYE_L = 33, EYE_R = 263, NOSE = 1; // landmark indices: outer eye corners, nose tip

// Turns one face's landmarks and blendshapes into the few numbers games use.
export function describe(points, shapes) {
  let x0 = 1, y0 = 1, x1 = 0, y1 = 0;
  for (const p of points) {
    if (p.x < x0) x0 = p.x;
    if (p.x > x1) x1 = p.x;
    if (p.y < y0) y0 = p.y;
    if (p.y > y1) y1 = p.y;
  }
  const a = points[EYE_L], b = points[EYE_R];
  // Mirrored view: flip x, so the angle flips sign too. 45 degrees of roll reads as 1.
  const angle = Math.atan2(b.y - a.y, b.x - a.x);
  const roll = clamp(-angle / (Math.PI / 4), -1, 1);
  const jaw = shapes?.categories?.find((c) => c.categoryName === "jawOpen")?.score ?? 0;
  return {
    x: 1 - points[NOSE].x,
    y: points[NOSE].y,
    roll: (Math.abs(roll) > 0.98 ? Math.sign(roll) : roll) || 0, // || 0 turns -0 into 0
    jaw,
    box: { x: 1 - x1, y: y0, w: x1 - x0, h: y1 - y0 },
  };
}

let lastTs = 0;
export function track(tracker, video) {
  if (!video.videoWidth) return [];
  const ts = Math.max(performance.now(), lastTs + 1); // the model needs strictly increasing timestamps
  lastTs = ts;
  const r = tracker.detectForVideo(video, ts);
  return r.faceLandmarks.map((pts, i) => describe(pts, r.faceBlendshapes?.[i])).sort((p, q) => p.x - q.x);
}

// Head to head: with two faces, left is Player 1. With one, it belongs to whichever half it is in.
export function splitFaces(faces) {
  if (faces.length >= 2) return { p1: faces[0], p2: faces[1] };
  const f = faces[0] ?? null;
  return { p1: f && f.x < 0.5 ? f : null, p2: f && f.x >= 0.5 ? f : null };
}

// Ends the camera tracks (loaded lazily so the pure helpers here stay testable outside a browser).
export async function stop() {
  (await import("./manager.js")).disable("camera");
}

// The guide box players fit their head into, in the same 0..1 units.
export const GUIDE = { x: 0.34, y: 0.1, w: 0.32, h: 0.8 };
export const GUIDES2 = [
  { x: 0.06, y: 0.1, w: 0.36, h: 0.8 },
  { x: 0.58, y: 0.1, w: 0.36, h: 0.8 },
];

// True when the face box sits fully inside the guide and is not so small it could be someone across the room.
export function faceFits(face, g = GUIDE, minH = 0.18) {
  const b = face?.box;
  return !!b && b.x >= g.x && b.y >= g.y && b.x + b.w <= g.x + g.w && b.y + b.h <= g.y + g.h && b.h >= minH;
}
