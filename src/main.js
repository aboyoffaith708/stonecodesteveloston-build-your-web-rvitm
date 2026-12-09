import "./styles/tokens.css";
import "./styles/components.css";
import "./styles/lobby.css";
import { icon, storedBytes } from "./ui.js";
import { topScores } from "./scores.js";

const SLOTS = 5;
const games = Object.values(import.meta.glob("./games/*.js", { eager: true })).map((m) => m.default ?? m);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

const cabinet = (g) => `
  <article class="cabinet accent-${g.sensors[0]}" data-sensor="${g.sensors[0]}">
    <h3 class="cabinet__marquee">${esc(g.name)}</h3>
    <div class="cabinet__screen">${icon(g.sensors[0])}</div>
    <div class="cabinet__body">
      <div class="cabinet__pills">${g.sensors.map((s) => `<span class="pill" data-sensor="${s}" data-state="off">${s}</span>`).join("")}</div>
      <p class="cabinet__hint">${esc(g.hint)}</p>
      <button class="btn btn--primary btn--block" data-game="${g.id}">Play</button>
    </div>
  </article>`;

const empty = (n) => `
  <article class="cabinet cabinet--empty">
    <h3 class="cabinet__marquee">Slot ${n}</h3>
    <div class="cabinet__screen">${icon("empty")}</div>
    <div class="cabinet__body">
      <p class="cabinet__hint">No game in this machine yet.</p>
      <button class="btn btn--primary btn--block" disabled>Soon</button>
    </div>
  </article>`;

document.querySelector("#cabinets").innerHTML =
  games.map(cabinet).join("") + Array.from({ length: Math.max(0, SLOTS - games.length) }, (_, i) => empty(games.length + i + 1)).join("");
// ponytail: Play buttons get wired when the first game and the game runner land.

function renderBoard() {
  const rows = topScores();
  document.querySelector("#board").innerHTML = rows.length
    ? `<table class="board"><thead><tr><th class="label">#</th><th class="label">Player</th><th class="label">Game</th><th class="label">Score</th></tr></thead><tbody>${rows
        .map((r, i) => `<tr><td>${i + 1}</td><td>${esc(r.initials)}</td><td>${esc(r.game)}</td><td class="score score--sm">${r.score}</td></tr>`)
        .join("")}</tbody></table>`
    : `<p class="muted">No scores yet tonight. Play a machine and yours goes here until someone reloads the page.</p>`;
}
renderBoard();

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
