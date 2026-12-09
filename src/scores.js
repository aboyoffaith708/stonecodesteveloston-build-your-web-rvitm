// Session leaderboard: top 10 per game, kept in this object only.
// Never written to localStorage or any other storage; a reload or Reset session empties it.
const MAX = 10;
const boards = {}; // { [gameId]: [{ initials, score }] }, highest first

const clean = (s) => String(s ?? "").toUpperCase().replace(/[^A-Z]/g, "").padEnd(3, "A").slice(0, 3);

export const top = (id, n = MAX) => (boards[id] ?? []).slice(0, n);
export const leader = (id) => boards[id]?.[0] ?? null;

// A score makes the board when it is above zero and beats the 10th place (ties do not bump anyone).
export const qualifies = (id, score) => score > 0 && (top(id).length < MAX || score > top(id).at(-1).score);

// Adds an entry and returns its place (0 is first), or -1 if it did not make the top 10.
export function add(id, initials, score) {
  const list = (boards[id] ??= []);
  const entry = { initials: clean(initials), score };
  list.push(entry);
  list.sort((a, b) => b.score - a.score);
  list.length = Math.min(list.length, MAX);
  return list.indexOf(entry);
}

export function reset() {
  for (const id of Object.keys(boards)) delete boards[id];
}
