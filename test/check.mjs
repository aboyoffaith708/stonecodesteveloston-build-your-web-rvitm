// Smallest checks that fail if the shell's core logic breaks. Run: npm test
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { checkGame } from "../src/contract.js";
import * as board from "../src/scores.js";
import { roundWinner, matchState } from "../src/match.js";
import { taunt } from "../src/host.js";
import { nextLetter } from "../src/letters.js";
import { faceFits, GUIDE, splitFaces } from "../src/sensors/face.js";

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

// Face check: inside the guide passes, too close or too far fails; two faces split by side.
assert.equal(faceFits({ x: 0.4, y: 0.25, w: 0.2, h: 0.4 }), true);
assert.equal(faceFits({ x: 0.3, y: 0.05, w: 0.4, h: 0.9 }), false, "too close");
assert.equal(faceFits({ x: 0.48, y: 0.4, w: 0.05, h: 0.1 }), false, "too far");
assert.equal(faceFits(null), false);
assert.ok(GUIDE.w > 0);
const sides = splitFaces([{ x: 0.6, y: 0.2, w: 0.2, h: 0.3 }, { x: 0.1, y: 0.2, w: 0.2, h: 0.3 }]);
assert.equal(sides.p1.x, 0.1, "left face is player 1");
assert.equal(sides.p2.x, 0.6, "right face is player 2");
assert.equal(splitFaces([]).p1, null);

console.log("All checks passed.");
