// Lobby background: a floor of pixel blocks that breathes in the three sensor colours.
// Three.js lives here only. Returns { focus(sensor|null), stop() }, or null when WebGL is unavailable.
import { WebGLRenderer, Scene, PerspectiveCamera, BoxGeometry, MeshBasicMaterial, InstancedMesh, Object3D, Color, Fog } from "three";

const COLS = 44, ROWS = 26;

export function startLobbyBg(canvas) {
  let renderer;
  try {
    renderer = new WebGLRenderer({ canvas, antialias: false, alpha: true, powerPreference: "low-power" });
  } catch {
    return null; // ponytail: plain ink background is the fallback, nothing else needed
  }
  const css = getComputedStyle(document.documentElement);
  const tok = (n) => new Color(css.getPropertyValue(`--${n}`).trim());

  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.setClearColor(0x000000, 0); // sunset sky is CSS behind the canvas
  const scene = new Scene();
  scene.fog = new Fog(new Color("#2A0F5C"), 12, 34);
  const camera = new PerspectiveCamera(50, 1, 0.1, 60);
  camera.position.set(0, 12, 16);
  camera.lookAt(0, 0, -2);

  const mesh = new InstancedMesh(new BoxGeometry(0.72, 1, 0.72), new MeshBasicMaterial(), COLS * ROWS);
  const sensors = ["camera", "mic", "tilt"];
  const palette = { camera: tok("pink"), mic: tok("cyan"), tilt: tok("orange") };
  const dim = tok("panel");
  const kind = []; // sensor name per block, or null for a plain floor block
  for (let i = 0; i < COLS * ROWS; i++) {
    // Deterministic scatter: about 1 block in 7 carries a sensor colour.
    const h = Math.sin(i * 12.9898) * 43758.5453;
    const r = h - Math.floor(h);
    const k = r < 0.15 ? sensors[Math.floor(r * 20) % 3] : null;
    kind.push(k);
    mesh.setColorAt(i, k ? palette[k] : dim);
  }
  scene.add(mesh);

  const dummy = new Object3D();
  const boost = { camera: 0, mic: 0, tilt: 0 };
  let paused = false, focused = null, raf = 0, last = performance.now(), t = 0;

  function frame(now) {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    t += dt;
    for (const s of sensors) boost[s] += ((focused === s ? 1 : 0) - boost[s]) * Math.min(dt * 6, 1);
    let i = 0;
    for (let z = 0; z < ROWS; z++) {
      for (let x = 0; x < COLS; x++, i++) {
        const wave = Math.sin(x * 0.32 + t * 0.9) * Math.cos(z * 0.28 + t * 0.6);
        const k = kind[i];
        const lift = k ? 0.6 + boost[k] * 2.6 : 0;
        const y = 0.2 + Math.max(0, wave) * (0.5 + lift);
        dummy.position.set(x - COLS / 2, y / 2, z - ROWS + 10);
        dummy.scale.set(1, y, 1);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
    renderer.render(scene, camera);
    if (!still && !paused) raf = requestAnimationFrame(frame);
  }

  function resize() {
    const w = innerWidth, h = innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    if (still) frame(last);
  }

  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  let still = motion.matches;
  const onVisibility = () => {
    cancelAnimationFrame(raf);
    if (!document.hidden && !still && !paused) { last = performance.now(); raf = requestAnimationFrame(frame); }
  };
  const onMotion = () => { still = motion.matches; onVisibility(); };

  addEventListener("resize", resize);
  document.addEventListener("visibilitychange", onVisibility);
  motion.addEventListener("change", onMotion);
  resize();
  t = 2; // start mid-wave so the still frame has shape
  frame(performance.now());

  return {
    // Stops drawing while a game runs, so the game gets the frame budget.
    pause(p) {
      paused = p;
      if (p) cancelAnimationFrame(raf);
      else onVisibility();
    },
    focus(sensor) {
      focused = sensor;
      if (still) { for (const s of sensors) boost[s] = s === sensor ? 1 : 0; frame(last); }
    },
    stop() {
      cancelAnimationFrame(raf);
      removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", onVisibility);
      motion.removeEventListener("change", onMotion);
      mesh.geometry.dispose();
      mesh.material.dispose();
      renderer.dispose();
    },
  };
}
