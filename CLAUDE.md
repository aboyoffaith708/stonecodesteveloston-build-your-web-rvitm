# Sensor Rush

A browser arcade of 4 sensor-controlled games. Vite + vanilla JS. Static site, no backend, no React.

## Rules

- **Privacy: nothing is stored.** No localStorage, sessionStorage, IndexedDB, cookies, or network calls carrying user data. Camera frames, audio and motion readings are processed in the browser for the current moment and discarded. Never log them. Scores and initials live in memory only (`src/scores.js`, top 10 per game, labelled "This session") and reset on reload or with the lobby's Reset session button.
- **Laptop first.** Design for a 1280px+ landscape screen with webcam and mic as the primary inputs. Still usable on a 400px phone, where tilt and touch take over. Keyboard works everywhere.
- **Game contract.** Every game is one file in `src/games/` exporting
  `{ id, name, sensors: ["camera"|"mic"|"tilt"], hint, start(canvas, ctx, onDone), stop() }`.
  `onDone(score)` ends the game. `stop()` must cancel its loop and remove every listener it added; the runner calls it on quit and after `onDone`.
  The runner also passes a 4th argument, `api = { mode, player, fallback, sensors, face, faces, setScore }`:
  - `mode` is `"solo"` or `"versus"`. In `"versus"` (head to head) the game splits the screen left and right, each player's face steers their own side, both play at once, and the game must call `onDone({ p1, p2 })` and `setScore({ p1, p2 })`. Without a camera, Player 1 uses A/D (and W/S if needed) and Player 2 the arrow keys.
  - `player` is 1 or 2 during pass and play (each turn is a normal solo run).
  - `fallback` is a Set of sensors not available this round (play with the keyboard for those). `sensors` is `src/sensors/manager.js` (`isOn`, `video`, `micLevel()`, `tilt()`).
  - `face()` gives the biggest face, `faces()` gives `{ p1, p2 }` (Player 1 is always the left face). Each face is `{ x, y, roll, jaw, box }`: head position 0..1 mirrored, roll -1..1, jawOpen 0..1 (see `src/sensors/face.js`). `video` is the live camera element for previews. `hand()` gives `{ dir, x, y }` for the pointing index finger (`dir` is up/down/left/right, or null when curled), or null with no hand; the hand model loads the first time a game calls it (`src/sensors/hand.js`).
  - `mic` is `{ level(), onSpike(cb), threshold(), active() }` (`src/sensors/mic.js`; spikes have a 150 ms cooldown and follow the sensitivity slider). `tilt` is `{ x(), y(), active() }` (`src/sensors/tilt.js`, phones only, smoothed with a deadzone).
  - Shared helpers for game files (loop, keys, listeners, token colours, text) are in `src/kit.js`.
  - `setScore(n)` updates the HUD.
- **Versus.** A game declares `versus: "split"` (head to head) or `"pass"` (pass and play); the lineup in `src/registry.js` sets it for the four cabinets. Rules (single round or best of 3, draws) live in `src/match.js`, robot host lines in `src/host.js`.
- **Registry.** `src/registry.js` loads every valid file in `src/games/` (checked by `src/contract.js`). The four lobby cabinets are the `LINEUP` there (Pew Pew, Chomp, Jump Run, Tilt); a game file whose `id` matches a slot fills it. Other games, like the `coin-drop` test game, show on the Test bench. Coin Drop offers both versus kinds so every flow can be tried; add `?quick` to the URL for 5-second rounds.
- **Sensors.** Only `src/sensors/` touches getUserMedia and device orientation; `manager.js` owns on/off state and permission. Leaving a game switches off every sensor that game turned on. Permission is only requested from a click (sensor bar, camera preview, or Play). Camera games get a face check first (`src/sensors/face.js`, MediaPipe running in the browser from files this site serves). A missing or denied sensor never blocks a game: the runner explains it and starts in fallback mode.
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

- `npm run dev` local server, `npm run build` production build into `dist/` (both copy the MediaPipe runtime into `public/mediapipe/` first; it is gitignored), `npm test` runs `test/check.mjs`.
- Live at https://sensor-rush.netlify.app. Redeploy: `npm run build && netlify deploy --prod --dir dist --site 1b2877bd-1628-48f2-9542-c7f4947f92dc`. `vercel.json` is kept in case the team uses Vercel.
