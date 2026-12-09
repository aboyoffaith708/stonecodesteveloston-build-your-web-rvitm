// Three-letter initials entry, arcade style. Up/down changes the letter, left/right moves.
// Works with the keyboard (arrows, typing letters, Enter) and touch (the arrow buttons, tap a letter).
import { icon } from "./ui.js";
import { nextLetter } from "./letters.js";

export function askInitials(root, { heading, who, score }) {
  root.innerHTML = `
    <div class="led runner__card">
      <h2><span class="chrome">${heading}</span></h2>
      <p class="label">${who}</p>
      <span class="score score--big">${score}</span>
      <p class="runner__hint" id="ini-help">Enter your initials. Up and down change a letter, left and right move.</p>
      <div class="initials" role="group" aria-describedby="ini-help">
        ${[0, 1, 2].map((i) => `
          <div class="initials__slot">
            <button type="button" class="btn btn--ghost initials__step" data-i="${i}" data-step="1" tabindex="-1" aria-label="Next letter, slot ${i + 1}">${icon("up")}</button>
            <span class="score score--big initials__letter" data-i="${i}" role="spinbutton" tabindex="${i ? -1 : 0}"
              aria-label="Letter ${i + 1} of 3" aria-valuemin="0" aria-valuemax="25" aria-valuenow="0" aria-valuetext="A">A</span>
            <button type="button" class="btn btn--ghost initials__step" data-i="${i}" data-step="-1" tabindex="-1" aria-label="Previous letter, slot ${i + 1}">${icon("down")}</button>
          </div>`).join("")}
      </div>
      <button class="btn btn--primary" id="ini-save">Save to the board</button>
    </div>`;

  const letters = [...root.querySelectorAll(".initials__letter")];
  let at = 0;
  const select = (i) => {
    at = Math.max(0, Math.min(2, i));
    letters.forEach((el, n) => {
      el.tabIndex = n === at ? 0 : -1;
      el.toggleAttribute("data-on", n === at);
    });
    letters[at].focus({ preventScroll: true });
  };
  const set = (i, c) => {
    const el = letters[i];
    el.textContent = c;
    el.setAttribute("aria-valuetext", c);
    el.setAttribute("aria-valuenow", String(c.charCodeAt(0) - 65));
  };
  const step = (i, d) => set(i, nextLetter(letters[i].textContent, d));

  return new Promise((resolve) => {
    const done = () => resolve(letters.map((el) => el.textContent).join(""));
    root.querySelector(".initials").addEventListener("keydown", (e) => {
      const k = e.key;
      if (k === "ArrowUp") step(at, 1);
      else if (k === "ArrowDown") step(at, -1);
      else if (k === "ArrowLeft" || k === "Backspace") select(at - 1);
      else if (k === "ArrowRight") select(at + 1);
      else if (k === "Enter") done();
      else if (/^[a-z]$/i.test(k)) { set(at, k.toUpperCase()); select(at + 1); }
      else return;
      e.preventDefault();
    });
    root.querySelector(".initials").addEventListener("click", (e) => {
      const b = e.target.closest("[data-step]");
      const l = e.target.closest(".initials__letter");
      if (b) { select(+b.dataset.i); step(at, +b.dataset.step); }
      else if (l) select(+l.dataset.i);
    });
    root.querySelector("#ini-save").onclick = done;
    select(0);
  });
}
