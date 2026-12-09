// The game contract from CLAUDE.md. Returns a list of problems; empty means the game is valid.
const SENSOR_NAMES = ["camera", "mic", "tilt"];

export function checkGame(g) {
  const problems = [];
  if (!g || typeof g !== "object") return ["does not export a game object"];
  for (const key of ["id", "name", "hint"]) if (typeof g[key] !== "string" || !g[key]) problems.push(`${key} must be a non-empty string`);
  if (!Array.isArray(g.sensors) || g.sensors.some((s) => !SENSOR_NAMES.includes(s))) problems.push(`sensors must be an array of ${SENSOR_NAMES.join(", ")}`);
  for (const key of ["start", "stop"]) if (typeof g[key] !== "function") problems.push(`${key} must be a function`);
  return problems;
}
