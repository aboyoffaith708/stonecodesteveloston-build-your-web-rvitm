import "./styles/tokens.css";
import "./styles/components.css";
import "./styles/lobby.css";
import "./styles/shell.css";
import { icon, stick, burst, storedBytes, bindSliders, toast } from "./ui.js";
import * as board from "./scores.js";
import { lineup, extras } from "./registry.js";
import * as sensors from "./sensors/manager.js";
import { createRunner } from "./runner.js";

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const ACCENT = { camera: "accent-camera", mic: "accent-mic", tilt: "accent-tilt" };
const PILL_STATE = { on: "on", off: "off", denied: "denied", missing: "off" };
const games = new Map([...lineup.filter((s) => s.game).map((s) => [s.id, s.game]), ...extras.map((g) => [g.id, g])]);
const versusOf = (id) => [lineup.find((s) => s.id === id)?.versus ?? games.get(id)?.versus ?? []].flat();

/* ---------- Sensor bar ---------- */
const LABEL = { camera: "Camera", mic: "Mic", tilt: "Tilt" };
function renderSensorBar() {
  $("#sensor-items").innerHTML = sensors.SENSORS.map((s) => {
    const st = sensors.getState(s);
    const word = { on: "ON", off: "OFF", denied: "DENIED", missing: "OFF" }[st];
    const btn = { on: "Turn off", off: "Turn on", denied: "Blocked", missing: "Not found" }[st];
    const title = st === "denied" ? ` title="Allow the ${s} in your browser's site settings, then reload"` : st === "missing" ? ` title="This device has no ${s}"` : "";
    const off = st === "denied" || st === "missing" ? "disabled" : "";
    return `<div class="sensor-bar__item">
      <button class="pill" data-toggle="${s}" data-sensor="${s}" data-state="${PILL_STATE[st]}" ${off}${title}
        aria-label="${LABEL[s]} ${word}. ${btn}">${LABEL[s]} ${word}</button>
      <button class="btn btn--ghost sensor-bar__btn" data-toggle="${s}" ${off}${title} tabindex="-1" aria-hidden="true">${btn}</button>
    </div>`;
  }).join("");
}
$("#sensor-items").addEventListener("click", (e) => {
  const b = e.target.closest("[data-toggle]");
  if (b) sensors.toggle(b.dataset.toggle);
});
const mic = $("#mic-sens");
mic.addEventListener("input", () => sensors.setMicSensitivity(+mic.value));
bindSliders();

/* ---------- Cabinets ---------- */
// Cabinet screen: the game's artwork when it has one (decorative, so empty alt), else the sense icon on the sunset.
const screen = (art, sensor) => art
  ? `<div class="cabinet__screen cabinet__screen--art"><img src="${art}" alt="" loading="lazy" decoding="async" width="800" height="603" /></div>`
  : `<div class="cabinet__screen">${icon(sensor ?? "empty")}</div>`;
// Current top of the session board: initials and score.
const topText = (id) => {
  const top = board.leader(id);
  return top ? `${esc(top.initials)} ${top.score}` : "No scores yet";
};
function cabinet(slot) {
  const first = slot.sensors[0];
  const playable = !!slot.game;
  return `
  <article class="cabinet ${ACCENT[first] ?? ""}" ${first ? `data-sensor="${first}"` : ""}>
    <h3 class="cabinet__marquee">${esc(slot.name)}</h3>
    ${screen(slot.art, first)}
    <div class="cabinet__deck">
      <div class="cabinet__controls" aria-hidden="true">${stick()}<span class="knobs"><span class="knob"></span><span class="knob" style="--accent: var(--cyan)"></span></span></div>
      <div class="cabinet__pills" aria-label="Uses">${slot.sensors.map((s) => `<span class="pill" data-sensor="${s}" data-state="${PILL_STATE[sensors.getState(s)]}">${s}</span>`).join("")}</div>
      <p class="cabinet__best"><span class="label">This session top</span><span class="score score--sm" data-best="${slot.id}">${topText(slot.id)}</span></p>
      ${playable
        ? `<button class="btn btn--primary btn--block" data-play="${slot.id}">Play</button>`
        : `<button class="btn btn--primary btn--block" disabled>Soon</button>`}
    </div>
  </article>`;
}
$("#cabinets").innerHTML = lineup.map(cabinet).join("");

$("#bench").innerHTML = extras.length
  ? extras.map((g) => `
    <div class="bench__row">
      <div><p class="bench__name">${esc(g.name)}</p><p class="muted">${g.sensors.length ? g.sensors.join(", ") : "Keyboard only"}</p></div>
      <span class="score score--sm" data-best="${g.id}">${topText(g.id)}</span>
      <button class="btn btn--primary" data-play="${g.id}">Play</button>
    </div>`).join("")
  : `<p class="muted">No test games.</p>`;

function refreshBest() {
  for (const el of document.querySelectorAll("[data-best]")) el.innerHTML = topText(el.dataset.best);
}

/* ---------- Camera preview (mirrored) ---------- */
const previewVideo = Object.assign(document.createElement("video"), { muted: true, playsInline: true, autoplay: true });
previewVideo.setAttribute("aria-label", "Your camera, mirrored");
function renderPreview() {
  const st = sensors.getState("camera");
  if (st === "on") {
    previewVideo.srcObject = sensors.video.srcObject;
    $("#preview").replaceChildren(previewVideo);
    previewVideo.play().catch(() => {});
    return;
  }
  previewVideo.srcObject = null;
  const msg = { off: "The camera is off.", denied: "The camera is blocked. Allow it in your browser's site settings to use camera games.", missing: "No camera on this device. Camera games use the keyboard." }[st];
  $("#preview").innerHTML = `<div class="preview__empty accent-camera">${icon("camera")}<p>${msg}</p>${st === "off" ? `<button class="btn btn--primary" data-toggle-cam>Turn on camera</button>` : ""}</div>`;
}
$("#preview").addEventListener("click", (e) => { if (e.target.closest("[data-toggle-cam]")) sensors.enable("camera"); });

/* ---------- Live sensor state everywhere ---------- */
function refreshSensors() {
  renderSensorBar();
  renderPreview();
  for (const pill of document.querySelectorAll(".cabinet__pills .pill")) pill.dataset.state = PILL_STATE[sensors.getState(pill.dataset.sensor)];
}
sensors.onChange(refreshSensors);
refreshSensors();
sensors.detect();

/* ---------- Views ---------- */
let bg = null, lastPlay = null;
const runner = createRunner($("#runner"), {
  onScores: refreshBest,
  onExit() {
    $("#runner").hidden = true;
    $("#lobby").hidden = false;
    refreshBest();
    bg?.pause(false);
    lastPlay?.focus();
  },
});

function startGame(id, options) {
  $("#lobby").hidden = true;
  $("#runner").hidden = false;
  bg?.pause(true);
  scrollTo(0, 0);
  runner.play(games.get(id), options);
}

/* ---------- Mode picker: Solo or Versus, single round or best of 3 ---------- */
const VERSUS_TEXT = {
  split: ["Versus: head to head", "Two players, one camera, split screen. Both play at once."],
  pass: ["Versus: pass and play", "Player 1 plays, then Player 2 tries to beat the score."],
};
const modeDlg = $("#mode-dlg");
let picking = null, bestOf = 1;
function setRounds(n) {
  bestOf = n;
  for (const b of modeDlg.querySelectorAll("[data-rounds]")) {
    const on = +b.dataset.rounds === n;
    b.setAttribute("aria-pressed", String(on));
    b.classList.toggle("btn--primary", on);
    b.classList.toggle("btn--ghost", !on);
  }
}
function openModes(id) {
  picking = id;
  const kinds = versusOf(id);
  $("#mode-name").textContent = games.get(id).name;
  $("#mode-options").innerHTML = [
    `<div class="mode__option"><button type="button" class="btn btn--primary btn--block" data-mode="solo">Solo</button><p class="muted">One player. Get on this session's board.</p></div>`,
    ...kinds.map((k) => `<div class="mode__option"><button type="button" class="btn btn--primary btn--block" data-mode="${k}">${VERSUS_TEXT[k][0]}</button><p class="muted">${VERSUS_TEXT[k][1]}</p></div>`),
  ].join("");
  $("#mode-rounds").hidden = !kinds.length;
  setRounds(1);
  modeDlg.showModal();
  modeDlg.querySelector("[data-mode]").focus();
}
modeDlg.addEventListener("click", (e) => {
  const r = e.target.closest("[data-rounds]");
  if (r) return setRounds(+r.dataset.rounds);
  const m = e.target.closest("[data-mode]");
  if (!m) return;
  modeDlg.close();
  // Still inside the click, so the sensor permission prompts are allowed.
  startGame(picking, { mode: m.dataset.mode, bestOf: m.dataset.mode === "solo" ? 1 : bestOf });
});

document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-play]");
  if (!b) return;
  lastPlay = b;
  openModes(b.dataset.play);
});

/* ---------- Reset session ---------- */
const resetDlg = $("#reset-dlg");
$("#reset-open").onclick = () => resetDlg.showModal();
resetDlg.addEventListener("close", () => {
  if (resetDlg.returnValue !== "reset") return;
  board.reset();
  refreshBest();
  toast("Session reset. Every score and set of initials is gone.");
});

/* ---------- Decoration ---------- */
for (const b of document.querySelectorAll(".burst")) b.innerHTML = burst();
$("#stored").textContent = storedBytes();

// Three.js loads after the lobby is on screen.
import("./lobby-bg.js").then(({ startLobbyBg }) => {
  bg = startLobbyBg(document.querySelector(".lobby-bg"));
  if (!bg) return;
  for (const el of document.querySelectorAll(".cabinet[data-sensor]")) {
    const on = () => bg.focus(el.dataset.sensor);
    const off = () => bg.focus(null);
    el.addEventListener("pointerenter", on);
    el.addEventListener("pointerleave", off);
    el.addEventListener("focusin", on);
    el.addEventListener("focusout", off);
  }
});
