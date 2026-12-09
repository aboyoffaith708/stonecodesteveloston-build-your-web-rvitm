import "./styles/tokens.css";
import "./styles/components.css";
import "./styles/lobby.css";
import { icon, stick, burst, storedBytes } from "./ui.js";
import { topScores } from "./scores.js";

const SLOTS = 5;
const ORD = ["1st", "2nd", "3rd", "4th", "5th", "6th", "7th", "8th"];
const games = Object.values(import.meta.glob("./games/*.js", { eager: true })).map((m) => m.default ?? m);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

const cabinet = (g) => `
  <article class="cabinet accent-${g.sensors[0]}" data-sensor="${g.sensors[0]}">
    <h3 class="cabinet__marquee">${esc(g.name)}</h3>
    <div class="cabinet__screen">${icon(g.sensors[0])}</div>
    <div class="cabinet__deck">
      <div class="cabinet__controls" aria-hidden="true">${stick()}<span class="knobs"><span class="knob"></span><span class="knob" style="--accent: var(--cyan)"></span></span></div>
      <div class="cabinet__pills">${g.sensors.map((s) => `<span class="pill" data-sensor="${s}" data-state="off">${s}</span>`).join("")}</div>
      <p class="cabinet__hint">${esc(g.hint)}</p>
      <button class="btn btn--primary btn--block" data-game="${g.id}">Play</button>
    </div>
  </article>`;

const EMPTY_ACCENT = ["pink", "cyan", "orange", "violet", "yellow"];
const empty = (n) => `
  <article class="cabinet cabinet--empty" style="--accent: var(--${EMPTY_ACCENT[(n - 1) % 5]})">
    <h3 class="cabinet__marquee">Slot ${n}</h3>
    <div class="cabinet__screen">${icon("empty")}</div>
    <div class="cabinet__deck">
      <div class="cabinet__controls" aria-hidden="true">${stick()}<span class="knobs"><span class="knob"></span><span class="knob" style="--accent: var(--cyan)"></span></span></div>
      <p class="cabinet__hint">No game in this machine yet.</p>
      <button class="btn btn--primary btn--block" disabled>Soon</button>
    </div>
  </article>`;

document.querySelector("#cabinets").innerHTML =
  games.map(cabinet).join("") + Array.from({ length: Math.max(0, SLOTS - games.length) }, (_, i) => empty(games.length + i + 1)).join("");
// ponytail: Play buttons get wired when the first game and the game runner land.

function renderBoard() {
  const rows = topScores(8);
  document.querySelector("#board").innerHTML = rows.length
    ? `<table class="board"><tbody>${rows
        .map((r, i) => `<tr><td>${ORD[i]}</td><td>${esc(r.initials)}</td><td>${esc(r.game)}</td><td>${r.score}</td></tr>`)
        .join("")}</tbody></table>`
    : `<p class="insert-coin"><span>Insert coin</span><small>No scores yet tonight. Yours stay here until someone reloads the page.</small></p>`;
}
renderBoard();
for (const b of document.querySelectorAll(".burst")) b.innerHTML = burst();

document.querySelector("#stored").textContent = storedBytes();

// Three.js loads after the lobby is on screen.
import("./lobby-bg.js").then(({ startLobbyBg }) => {
  const bg = startLobbyBg(document.querySelector(".lobby-bg"));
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
