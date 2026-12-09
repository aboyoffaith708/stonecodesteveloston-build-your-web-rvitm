// Smallest checks that fail if the shell's core logic breaks. Run: npm test
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { checkGame } from "../src/contract.js";
import { record, bestScore } from "../src/scores.js";
import { faceFits, GUIDE } from "../src/sensors/face.js";

// Every game file passes the contract.
for (const f of readdirSync(new URL("../src/games/", import.meta.url)).filter((f) => f.endsWith(".js"))) {
  const mod = await import(`../src/games/${f}`);
  assert.deepEqual(checkGame(mod.default ?? mod), [], `${f} breaks the game contract`);
}
assert.ok(checkGame({ id: "x", name: "X", hint: "h", sensors: ["nose"], start() {}, stop() {} }).length, "bad sensor name must fail");

// Session best only goes up.
assert.equal(bestScore("t"), null);
assert.equal(record("t", 10), true);
assert.equal(record("t", 5), false);
assert.equal(bestScore("t"), 10);
assert.equal(record("t", 12), true);

// Face check: inside the guide passes, too close or too far fails.
assert.equal(faceFits({ x: 0.4, y: 0.25, w: 0.2, h: 0.4 }), true);
assert.equal(faceFits({ x: 0.3, y: 0.05, w: 0.4, h: 0.9 }), false, "too close");
assert.equal(faceFits({ x: 0.48, y: 0.4, w: 0.05, h: 0.1 }), false, "too far");
assert.equal(faceFits(null), false);
assert.ok(GUIDE.w > 0);

console.log("All checks passed.");
