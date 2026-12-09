// Tonight's scores. Memory only: never written to any storage, gone on reload.
const scores = [];

export function addScore(game, initials, score) {
  scores.push({ game, initials: initials.slice(0, 3).toUpperCase() || "???", score });
  scores.sort((a, b) => b.score - a.score);
}

export const topScores = (n = 5) => scores.slice(0, n);
