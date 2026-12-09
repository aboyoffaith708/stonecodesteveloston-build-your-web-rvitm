# Sensor Rush

Building a web app by Tanya, Sumeru and Moksh.

A browser arcade of four games you play with your face, your voice and a tilt of the phone. The keyboard works in every game. Nothing is stored and nothing leaves your device.

**Play it live: [sensor-rush.netlify.app](https://sensor-rush.netlify.app)**

## Problem statement (PS1)

_PS1 text to be added._

## The games

Every game has a Solo mode and a Versus mode. Versus is either **head to head** (two players in front of one webcam, split screen, both at once) or **pass and play** (Player 1 plays, then Player 2 tries to beat the score). Versus can be a single round or best of 3.

| Game | How to play | Sensors | Keyboard and touch | Versus |
|---|---|---|---|---|
| **Pew Pew** | 45-second shooter. Move your head left and right to steer the ship, and say "pew" to fire. Consecutive hits build a combo; a miss resets it. Game over if an invader reaches you or time runs out. | Camera (aim), mic (fire), phone tilt (aim) | Arrow keys to move, Space or tap to fire | Pass and play |
| **Chomp** | Grid maze with two chasers. Point your finger up, down, left or right to aim, then open and close your mouth to move one cell and eat. No hand in view? Aim with your head. Grab every pickup in 60 seconds; clearing the maze earns a bonus. Getting caught ends the game. | Camera (finger aims, mouth chomps), phone tilt (direction) | Arrow keys to aim, Space to chomp; on a phone, tilt to aim and tap to chomp | Pass and play |
| **Jump Run** | Endless runner. Stand still to set your height, then raise your head to jump low blocks and dip it to duck high bars. Both lines show on the camera preview. Score is distance; one hit ends the run. | Camera | Up and down arrows; on a phone, tap to jump and swipe down to duck | Head to head: same course, last one running wins |
| **Tilt** | Keep a ball on a round plate while nudges get stronger. Tilt your head to roll it sideways and nod to roll it forward and back. Score is seconds survived x 100. | Camera, phone tilt | Arrow keys | Head to head: two plates, last ball standing wins |

**Coin Drop**, on the Test bench, is a keyboard test game for trying every mode. Add `?quick` to the address for short rounds.

Before a camera game, a "step back until your head fits the box" check makes sure the camera can see you. If a sensor is missing or blocked, the game explains why and starts in keyboard mode instead of stopping.

High scores go on a top 10 board per game, labelled "This session", with arcade-style 3-letter initials. The lobby shows each game's current leader. **Reset session** clears the board.

## What each sensor is used for

- **Camera:** finds where your face is (position, head tilt, mouth open) so you can aim, jump, duck and chomp, and which way your finger points in Chomp. It runs MediaPipe Face Landmarker and Hand Landmarker inside your browser at low resolution.
- **Mic:** hears how loud you are, never what you say. A sudden jump in loudness fires a shot in Pew Pew. The sensitivity slider sets how big a jump counts.
- **Tilt:** on a phone, reads how you hold it so you can steer.

The browser asks for each sensor only after you press a button. The sensor bar at the top always shows ON, OFF or DENIED for each one. Turning a sensor off, or leaving a game that turned it on, stops it straight away.

## Privacy

**Nothing is stored. Nothing is uploaded. Scores reset when you reload or close the tab.**

- Camera frames, sound and motion readings are processed in the browser for the current moment and then discarded. They are never saved, logged or sent anywhere.
- No localStorage, sessionStorage, IndexedDB or cookies. Scores and initials live in memory only.
- The only network requests are for the site's own files (pages, artwork, the MediaPipe runtime and face model, all served by this site) and Google Fonts.
- The lobby's "Stored" meter shows the real number of bytes this site keeps in your browser: always 0.

## Tech stack

- [Vite](https://vite.dev) with vanilla JavaScript, no framework, static site, no backend
- [MediaPipe Tasks Vision](https://ai.google.dev/edge/mediapipe/solutions/vision/face_landmarker) Face Landmarker with blendshapes for head and mouth tracking, and Hand Landmarker for finger pointing, run locally
- Web Audio API (AnalyserNode) for mic loudness; DeviceOrientationEvent for phone tilt
- 2D canvas for the games; [Three.js](https://threejs.org) for the lobby background only
- Hosted on Netlify at [sensor-rush.netlify.app](https://sensor-rush.netlify.app) (`netlify.toml`)

## Run it

```
npm install
npm run dev     # local server
npm run build   # static site in dist/
npm test        # logic checks
```

Project rules are in `CLAUDE.md`; the design system is at `/styleguide`.

Cabinet artwork was AI-generated during the event.
