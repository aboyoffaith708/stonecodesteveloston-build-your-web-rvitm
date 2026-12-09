// Face finder for the "step back" check and for camera games.
// Runs MediaPipe's face model inside the browser. The model and its runtime are served from this site
// (public/models, public/mediapipe); frames never leave the device and nothing is kept.

let detectorPromise = null;

export function loadFaceDetector() {
  detectorPromise ??= (async () => {
    const { FilesetResolver, FaceDetector } = await import("@mediapipe/tasks-vision");
    const files = await FilesetResolver.forVisionTasks("/mediapipe");
    return FaceDetector.createFromOptions(files, {
      baseOptions: { modelAssetPath: "/models/blaze_face_short_range.tflite", delegate: "CPU" },
      runningMode: "VIDEO",
      minDetectionConfidence: 0.6,
    });
  })();
  detectorPromise.catch(() => { detectorPromise = null; }); // allow a retry later
  return detectorPromise;
}

let lastTs = 0;
const area = (f) => f.w * f.h;
// Every face in the video as boxes in 0..1 units, already mirrored to match a selfie view, biggest first.
export function findFaces(detector, video) {
  if (!video.videoWidth) return [];
  const ts = Math.max(performance.now(), lastTs + 1); // the model needs strictly increasing timestamps
  lastTs = ts;
  const w = video.videoWidth, h = video.videoHeight;
  return detector.detectForVideo(video, ts).detections
    .map(({ boundingBox: b }) => ({ x: 1 - (b.originX + b.width) / w, y: b.originY / h, w: b.width / w, h: b.height / h }))
    .sort((p, q) => area(q) - area(p));
}

// Head to head: the biggest face on the left half is Player 1, on the right half Player 2.
export function splitFaces(faces) {
  const centre = (f) => f.x + f.w / 2;
  return { p1: faces.find((f) => centre(f) < 0.5) ?? null, p2: faces.find((f) => centre(f) >= 0.5) ?? null };
}

// The guide box players must fit their head into, in the same 0..1 units.
export const GUIDE = { x: 0.34, y: 0.1, w: 0.32, h: 0.8 };

// Head to head: one box per player, left and right.
export const GUIDES2 = [
  { x: 0.06, y: 0.1, w: 0.36, h: 0.8 },
  { x: 0.58, y: 0.1, w: 0.36, h: 0.8 },
];

// True when the face sits fully inside the guide and is not so small it could be someone across the room.
export function faceFits(face, g = GUIDE, minH = 0.18) {
  return !!face && face.x >= g.x && face.y >= g.y && face.x + face.w <= g.x + g.w && face.y + face.h <= g.y + g.h && face.h >= minH;
}
