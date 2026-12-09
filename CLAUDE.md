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

Look: an arcade poster at night (references: illustrated cabinet poster, pixel character-select screen, LED high-score board). `/styleguide` is the source of truth for how it looks.

- Tokens in `src/styles/tokens.css`, components in `src/styles/components.css`, lobby layout in `src/styles/lobby.css`. Use tokens; no raw hex outside tokens.css except pure `#000` for outlines and shadows.
- Colours: night purple `--ink` room, `--panel` / `--deep` surfaces, `--yellow` is the primary action. Sense colours everywhere: `--pink` camera, `--cyan` mic, `--orange` tilt. `--red` danger only. `--green`, `--blue`, `--violet` only in score rows and lettering edges.
- Type: Bungee (`--font-marquee`) for titles and marquees, Silkscreen (`--font-display`) for scores, HUD, buttons, labels, Space Grotesk (`--font-body`) for reading.
- Lettering: `.chrome`, `.neon`, `.extrude` on titles only, one per screen, never body text.
- Set the accent with `.accent-camera` / `.accent-mic` / `.accent-tilt` / `.accent-danger` or inline `--accent`. Do not set a default `--accent` inside a component rule: it overrides the accent classes.
- Black 2px outlines and hard black offset shadows (`var(--shadow-offset) #000`), no blur. Radius 4 or 12; full circles only for arcade parts (knobs, joystick ball, slider thumb, status dots).
- Arcade parts and icons come from `src/ui.js` (`icon`, `stick`, `burst`). No emoji or Unicode glyphs as icons.
- Yellow focus ring always visible. Text at WCAG AA. Respect `prefers-reduced-motion` (3D lobby renders one still frame, starbursts stop).
- CRT scanlines only on the game canvas: wrap it in `.screen`. LED dots (`.led`) sit behind text, never over it.
- `/styleguide` shows every token and component. Update it when you add or change one.
- Product facts live in `PRODUCT.md`; the lobby's design direction lives in `.impeccable/surfaces/index-html.md`.

## Commands

- `npm run dev` local server, `npm run build` production build into `dist/`.
- Deploys on Vercel (`vercel.json`), static output.
