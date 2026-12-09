// Game registry: every file in src/games/ that passes the contract becomes playable.
import { checkGame } from "./contract.js";

// The five cabinets in the lobby, in order. Art is the cabinet screen image in public/art/.
// versus: "split" = head to head on one camera, "pass" = pass and play. Sensors here are the plan until a game file exists; the file then wins.
// ponytail: sensor choices per game are a first guess, change them here when the games are designed.
const LINEUP = [
  { id: "pew-pew", versus: "pass", name: "Pew Pew", sensors: ["camera", "mic"], art: "/art/pewpew.webp" },
  { id: "chomp", versus: "pass", name: "Chomp", sensors: ["camera"], art: "/art/chomp.webp" },
  { id: "jump-run", versus: "split", name: "Jump Run", sensors: ["mic"], art: "/art/jumprun.webp" },
  { id: "duck", versus: "split", name: "Duck", sensors: ["camera"], art: "/art/duck.webp" },
  { id: "tilt", versus: "split", name: "Tilt", sensors: ["tilt"], art: "/art/tilt.webp" },
];

const loaded = new Map();
for (const [path, mod] of Object.entries(import.meta.glob("./games/*.js", { eager: true }))) {
  const game = mod.default ?? mod;
  const problems = checkGame(game);
  if (problems.length) console.warn(`Skipping ${path}: ${problems.join("; ")}`);
  else loaded.set(game.id, game);
}

// Each lineup entry carries its game when the file exists, or null while it is still "Soon".
export const lineup = LINEUP.map((slot) => {
  const game = loaded.get(slot.id) ?? null;
  return { ...slot, ...(game && { name: game.name, sensors: game.sensors, versus: game.versus ?? slot.versus }), game };
});

// Games outside the lineup, such as the keyboard test game.
export const extras = [...loaded.values()].filter((g) => !LINEUP.some((s) => s.id === g.id));
