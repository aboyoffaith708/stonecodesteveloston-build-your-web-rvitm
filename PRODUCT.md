# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Vite + vanilla JS, static site, no backend, no React. Three.js only for the lobby background; games draw on a 2D canvas. Deployed on Vercel.

## Users

Friends at a laptop, at home or in a room together. One person plays at a time while the others watch and wait their turn. Phones are a secondary case, where tilt and touch take over from webcam and mic.

## Product Purpose

A browser arcade of 5 short games controlled by camera, mic and tilt, with the keyboard always working as a fallback. Success: a group passes the laptop around for a round of games and nobody has to think about where their face or voice went.

## Positioning

Privacy-first fun. Nothing is stored: no localStorage, sessionStorage, IndexedDB, cookies, or network calls with user data. Sensor readings are used for the current moment and discarded. Scores and initials live in memory and vanish on reload. The arcade says this out loud rather than hiding it in a policy.

## Capabilities and Constraints

- Every game is one file in `src/games/` with `{ id, name, sensors, hint, start(canvas, ctx, onDone), stop() }`.
- Laptop first (1280px+ landscape), still usable at 400px.
- Keyboard works everywhere.
- The 5 games are not designed yet; the lobby must handle fewer than 5 gracefully.

## Brand Commitments

Visual direction set by the user on 2026-12-09 from three references: an illustrated arcade cabinet poster (chrome lettering, sunset glass, starbursts, joystick deck), a pixel character-select screen (1P vs 2P, pink and cyan lettering), and an LED Space Invaders high-score board (rainbow rank rows). This replaces the first brief's lime-on-ink palette. Kept from the first brief: Silkscreen and Space Grotesk, the 12/14/16/20/28/40/64 scale, 4px grid, radius 4 and 12, hard offset shadows, sense colour roles (pink camera, cyan mic, tilt in a warm colour), CRT scanlines on the canvas only.

## Evidence on Hand

None yet: no game names, screenshots or player quotes. Do not invent them.

## Product Principles

1. Say what happens to the player's data, in plain words, where they can see it.
2. The game is the show: the people watching should be able to follow it from across the room.
3. Every sensor has a keyboard twin.
4. Losing your scores on reload is a feature, not a bug.

## Accessibility & Inclusion

WCAG AA contrast, visible lime focus ring, full keyboard play, prefers-reduced-motion respected (including the 3D lobby).
