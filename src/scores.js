// Best score per game for this session. Memory only: never written to any storage, gone when the tab closes.
const best = new Map();

export const bestScore = (id) => best.get(id) ?? null;

export function record(id, score) {
  const isBest = !best.has(id) || score > best.get(id);
  if (isBest) best.set(id, score);
  return isBest;
}
