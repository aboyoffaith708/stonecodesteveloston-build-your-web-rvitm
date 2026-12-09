import "./styles/tokens.css";
import "./styles/components.css";

const ACCENT = { camera: "accent-camera", mic: "accent-mic", tilt: "accent-tilt" };
const games = Object.values(import.meta.glob("./games/*.js", { eager: true })).map((m) => m.default ?? m);

const grid = document.querySelector("#cabinets");
grid.innerHTML = games.length
  ? games.map((g) => `
      <article class="cabinet ${ACCENT[g.sensors[0]] ?? ""}">
        <h2 class="cabinet__title">${g.name}</h2>
        <div class="cabinet__pills">${g.sensors.map((s) => `<span class="pill" data-sensor="${s}" data-state="off">${s}</span>`).join("")}</div>
        <p class="cabinet__hint">${g.hint}</p>
        <button class="btn btn--primary" data-game="${g.id}">Play</button>
      </article>`).join("")
  : `<p class="muted">No cabinets plugged in yet. Add a game file to src/games/.</p>`;
