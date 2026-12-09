# Sensor Rush

A browser arcade of 5 sensor-controlled games. Vite + vanilla JS. Static site, no backend.

## Rules

- **Privacy:** camera frames, audio and motion readings are never stored, logged or sent anywhere. All processing happens in the browser. Only scores and initials go in localStorage.
- **Game contract:** every game is one file in `src/games/` exporting
  `{ id, name, sensors: ["camera"|"mic"|"tilt"], hint, start(canvas, ctx, onDone), stop() }`.
  `onDone(score)` ends the game. `stop()` must release every sensor stream and listener.
- **Keyboard fallback:** every game also works with the keyboard.
- **Layout:** mobile first at 400px wide, also good on a laptop.
- **Commits:** small commits with messages that say what changed.

## Design system

- Tokens live in `src/styles/tokens.css`, components in `src/styles/components.css`. Use tokens, never raw hex values or pixel sizes outside them.
- Sensor colours: pink = camera, cyan = mic, amber = tilt. Lime is the primary action. Red is danger only.
- Set `--accent` on a component (or use `.accent-camera`, `.accent-mic`, `.accent-tilt`) to colour its shadow and highlights.
- Shadows are hard 4px offsets with no blur. Radius is 4 or 12, nothing else.
- Focus ring is lime and always visible on keyboard focus. Keep text contrast at WCAG AA. Respect `prefers-reduced-motion`.
- The CRT scanline overlay goes on the game canvas only: wrap the canvas in `.screen`.
- `/styleguide` shows every token and component. Update it when you add or change one.

## Commands

- `npm run dev` local server, `npm run build` production build into `dist/`.
- Deploys on Vercel (`vercel.json`), static output.
