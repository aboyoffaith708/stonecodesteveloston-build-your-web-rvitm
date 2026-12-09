# Sensor Rush

A browser arcade of 5 sensor-controlled games. Vite + vanilla JS. Static site, no backend, no React.

## Rules

- **Privacy: nothing is stored.** No localStorage, sessionStorage, IndexedDB, cookies, or network calls carrying user data. Camera frames, audio and motion readings are processed in the browser for the current moment and discarded. Never log them. Scores and initials live in memory only (`src/scores.js`) and reset when the page reloads.
- **Laptop first.** Design for a 1280px+ landscape screen with webcam and mic as the primary inputs. Still usable on a 400px phone, where tilt and touch take over. Keyboard works everywhere.
- **Game contract.** Every game is one file in `src/games/` exporting
  `{ id, name, sensors: ["camera"|"mic"|"tilt"], hint, start(canvas, ctx, onDone), stop() }`.
  `onDone(score)` ends the game. `stop()` must stop every media track and remove every listener it added.
- **Rendering.** Games draw on a 2D canvas. Three.js is used only for the lobby background (`src/lobby-bg.js`).
- **Commits.** Small commits with messages that say what changed.

## Design system

- Tokens in `src/styles/tokens.css`, components in `src/styles/components.css`. Use tokens; no raw hex or off-grid pixel values elsewhere.
- Sensor colours: pink = camera, cyan = mic, amber = tilt. Lime is the primary action. Red is danger only.
- Set `--accent` on a component, or use `.accent-camera` / `.accent-mic` / `.accent-tilt` / `.accent-danger`, to colour its border and shadow. Write shadows as `box-shadow: var(--shadow-offset) var(--accent)` (see the note in tokens.css).
- Shadows are hard 4px offsets, no blur. Radius is 4 or 12, nothing else.
- Lime focus ring always visible on keyboard focus. Text contrast at WCAG AA. Respect `prefers-reduced-motion` (the 3D lobby renders one still frame).
- CRT scanlines go on the game canvas only: wrap the canvas in `.screen`.
- `/styleguide` shows every token and component. Update it when you add or change one.
- Product facts live in `PRODUCT.md`; the lobby's design direction lives in `.impeccable/surfaces/index-html.md`.

## Commands

- `npm run dev` local server, `npm run build` production build into `dist/`.
- Deploys on Vercel (`vercel.json`), static output.
