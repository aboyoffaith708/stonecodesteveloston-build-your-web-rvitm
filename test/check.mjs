// Smallest checks that fail if the shell's core logic breaks. Run: npm test
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { checkGame } from "../src/contract.js";
import * as board from "../src/scores.js";
import { roundWinner, matchState } from "../src/match.js";
import { taunt } from "../src/host.js";
import { nextLetter } from "../src/letters.js";
import { faceFits, GUIDE, splitFaces, describe } from "../src/sensors/face.js";

// Every game file passes the contract.
for (const f of readdirSync(new URL("../src/games/", import.meta.url)).filter((f) => f.endsWith(".js"))) {
  const mod = await import(`../src/games/${f}`);
  assert.deepEqual(checkGame(mod.default ?? mod), [], `${f} breaks the game contract`);
}
assert.ok(checkGame({ id: "x", name: "X", hint: "h", sensors: ["nose"], start() {}, stop() {} }).length, "bad sensor name must fail");
assert.ok(checkGame({ id: "x", name: "X", hint: "h", sensors: [], versus: "teams", start() {}, stop() {} }).length, "bad versus kind must fail");

// Leaderboard: top 10, highest first, ties do not bump, reset empties.
assert.equal(board.leader("g"), null);
assert.equal(board.qualifies("g", 0), false, "zero never makes the board");
for (let i = 1; i <= 10; i++) board.add("g", "abc", i * 10);
assert.equal(board.top("g").length, 10);
assert.equal(board.leader("g").score, 100);
assert.equal(board.leader("g").initials, "ABC");
assert.equal(board.qualifies("g", 10), false, "tie with 10th does not qualify");
assert.equal(board.qualifies("g", 11), true);
assert.equal(board.add("g", "zz", 55), 5, "lands in 6th place");
assert.equal(board.top("g").length, 10, "still 10 after adding");
assert.equal(board.top("g").at(-1).score, 20, "old 10th dropped");
assert.equal(board.add("g", "x1y", 5), -1, "too low returns -1");
assert.equal(board.top("g")[5].initials, "ZZA", "initials padded to 3 letters");
board.reset();
assert.equal(board.top("g").length, 0);

// Versus rules.
assert.equal(roundWinner({ p1: 5, p2: 3 }), 1);
assert.equal(roundWinner({ p1: 2, p2: 3 }), 2);
assert.equal(roundWinner({ p1: 3, p2: 3 }), 0);
assert.deepEqual(matchState({ 1: 1, 2: 0 }, 1, 1), { over: true, winner: 1 });
assert.deepEqual(matchState({ 1: 0, 2: 0 }, 1, 1), { over: true, winner: 0 }, "single round draw");
assert.deepEqual(matchState({ 1: 1, 2: 0 }, 1, 3), { over: false, winner: 0 });
assert.deepEqual(matchState({ 1: 1, 2: 1 }, 2, 3), { over: false, winner: 0 });
assert.deepEqual(matchState({ 1: 2, 2: 1 }, 3, 3), { over: true, winner: 1 });
assert.deepEqual(matchState({ 1: 1, 2: 1 }, 5, 3), { over: true, winner: 0 }, "draws stop at 5 rounds");

// Host lines fill in names and never leave placeholders.
const line = taunt("Player 1", "Player 2", 500, 1000, () => 0);
assert.ok(line.includes("Player 1") && !line.includes("{"));
assert.ok(taunt(0, 0, 0).length > 0);

// Initials letters wrap A to Z.
assert.equal(nextLetter("A", 1), "B");
assert.equal(nextLetter("Z", 1), "A");
assert.equal(nextLetter("A", -1), "Z");

// Face check: inside the guide passes, too close or too far fails; two faces split left to right.
const face = (x, y, w, h) => ({ x: x + w / 2, y: y + h / 2, roll: 0, jaw: 0, box: { x, y, w, h } });
assert.equal(faceFits(face(0.4, 0.25, 0.2, 0.4)), true);
assert.equal(faceFits(face(0.3, 0.05, 0.4, 0.9)), false, "too close");
assert.equal(faceFits(face(0.48, 0.4, 0.05, 0.1)), false, "too far");
assert.equal(faceFits(null), false);
assert.ok(GUIDE.w > 0);
const a = face(0.1, 0.2, 0.2, 0.3), b = face(0.6, 0.2, 0.2, 0.3);
assert.equal(splitFaces([a, b]).p1, a, "left face is player 1");
assert.equal(splitFaces([a, b]).p2, b);
assert.equal(splitFaces([b]).p2, b, "a lone face on the right is player 2");
assert.equal(splitFaces([]).p1, null);

// Landmarks to numbers: mirrored x, level eyes give zero roll, tilted eyes give roll, jawOpen read from blendshapes.
const pts = Array.from({ length: 478 }, () => ({ x: 0.5, y: 0.5 }));
pts[1] = { x: 0.3, y: 0.4 }; pts[33] = { x: 0.2, y: 0.35 }; pts[263] = { x: 0.4, y: 0.35 };
const d = describe(pts, { categories: [{ categoryName: "jawOpen", score: 0.7 }] });
assert.ok(Math.abs(d.x - 0.7) < 1e-9, "x is mirrored");
assert.equal(d.roll, 0);
assert.equal(d.jaw, 0.7);
pts[263] = { x: 0.4, y: 0.55 };
assert.ok(describe(pts, null).roll !== 0, "tilted eyes give roll");

// Chomp maze: 11 x 11, closed border, every pickup reachable from the start, chasers step toward the player.
const { MAZE, stepToward } = await import("../src/games/chomp.js");
assert.equal(MAZE.length, 11);
MAZE.forEach((r, y) => {
  assert.equal(r.length, 11, `row ${y} is 11 wide`);
  if (y === 0 || y === 10) assert.equal(r, "###########");
  else assert.ok(r[0] === "#" && r[10] === "#", `row ${y} border closed`);
});
const walls = MAZE.map((r) => [...r].map((c) => c === "#"));
const start = MAZE.flatMap((r, y) => [...r].map((c, x) => (c === "P" ? [x, y] : null))).find(Boolean);
const seen = new Set([start.join()]), queue = [start];
while (queue.length) {
  const [x, y] = queue.shift();
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const n = [x + dx, y + dy];
    if (!walls[n[1]][n[0]] && !seen.has(n.join())) { seen.add(n.join()); queue.push(n); }
  }
}
MAZE.forEach((r, y) => [...r].forEach((c, x) => { if (c !== "#") assert.ok(seen.has(`${x},${y}`), `cell ${x},${y} reachable`); }));
assert.deepEqual(stepToward(walls, 1, 1, 3, 1), [2, 1], "chaser steps along the corridor");
assert.deepEqual(stepToward(walls, 1, 1, 1, 1), [1, 1], "already there stays put");

// Jump Run head switch: jitter does not jump, one raise = one jump, ducking works, neutral follows posture.
const { headSwitch } = await import("../src/games/jumprun.js");
const H = 0.3; // face box height
let sw = headSwitch();
sw.calibrate([0.5, 0.5, 0.5]);
let jumps = 0;
for (let i = 0; i < 120; i++) jumps += sw.update(0.5 + Math.sin(i) * 0.03, H).jump ? 1 : 0; // jitter well inside the lines
assert.equal(jumps, 0, "jitter never jumps");
jumps = 0;
for (let i = 0; i < 30; i++) jumps += sw.update(0.35, H).jump ? 1 : 0; // head raised and held
assert.equal(jumps, 1, "holding the head up jumps once");
for (let i = 0; i < 10; i++) sw.update(0.5, H);
let again = false;
for (let i = 0; i < 10; i++) again ||= sw.update(0.35, H).jump;
assert.ok(again, "back to neutral re-arms the next jump");
for (let i = 0; i < 10; i++) sw.update(0.5, H);
let ducked = false;
for (let i = 0; i < 10; i++) ducked ||= sw.update(0.65, H).duck;
assert.ok(ducked, "head below the lower line ducks");
sw = headSwitch();
sw.calibrate([0.6]); // calibrated while leaning in
jumps = 0;
for (let i = 0; i < 400; i++) jumps += sw.update(0.6 - Math.min(i, 200) * 0.0002, H).jump ? 1 : 0; // slowly sits back up by 0.04
assert.equal(jumps, 0, "slow posture drift does not trigger jumps");
sw = headSwitch();
sw.calibrate([0.5]);
for (let i = 0; i < 10; i++) sw.update(0.5, H);
let glitch = sw.update(0.3, H).jump; // one bad tracker frame
for (let i = 0; i < 10; i++) glitch ||= sw.update(0.5, H).jump;
assert.equal(glitch, false, "a single glitchy frame does not jump");

// Finger pointing: mirrored like a selfie, curled finger gives no direction.
const { pointing } = await import("../src/sensors/hand.js");
const hand = (tip) => { const p = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.7 })); p[0] = { x: 0.5, y: 0.8 }; p[5] = { x: 0.5, y: 0.6 }; p[8] = tip; return p; };
assert.equal(pointing(hand({ x: 0.5, y: 0.4 })).dir, "up");
assert.equal(pointing(hand({ x: 0.5, y: 0.8 })).dir, "down");
assert.equal(pointing(hand({ x: 0.3, y: 0.6 })).dir, "right", "camera-left is the player's right in a mirror");
assert.equal(pointing(hand({ x: 0.7, y: 0.6 })).dir, "left");
assert.equal(pointing(hand({ x: 0.5, y: 0.57 })), null, "curled finger does not point");

console.log("All checks passed.");
