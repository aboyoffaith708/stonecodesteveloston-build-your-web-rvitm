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
// Biggest face in the video as a box in 0..1 units, already mirrored to match a selfie view. Null if none.
export function findFace(detector, video) {
  if (!video.videoWidth) return null;
  const ts = Math.max(performance.now(), lastTs + 1); // the model needs strictly increasing timestamps
  lastTs = ts;
  const faces = detector.detectForVideo(video, ts).detections;
  if (!faces.length) return null;
  const b = faces.map((f) => f.boundingBox).sort((p, q) => q.width * q.height - p.width * p.height)[0];
  const w = video.videoWidth, h = video.videoHeight;
  return { x: 1 - (b.originX + b.width) / w, y: b.originY / h, w: b.width / w, h: b.height / h };
}

// The guide box players must fit their head into, in the same 0..1 units.
export const GUIDE = { x: 0.34, y: 0.1, w: 0.32, h: 0.8 };

// True when the face sits fully inside the guide and is not so small it could be someone across the room.
export function faceFits(face, g = GUIDE) {
  return !!face && face.x >= g.x && face.y >= g.y && face.x + face.w <= g.x + g.w && face.y + face.h <= g.y + g.h && face.h >= 0.18;
}
