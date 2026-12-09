// Versus rules. A round is won by the higher score; equal scores are a drawn round that counts for nobody.
// Single round: one round decides it. Best of 3: first to 2 round wins, capped at 5 rounds so draws cannot loop forever.

export const roundWinner = ({ p1, p2 }) => (p1 === p2 ? 0 : p1 > p2 ? 1 : 2);

export function matchState(wins, round, bestOf) {
  const need = Math.ceil(bestOf / 2);
  if (wins[1] >= need) return { over: true, winner: 1 };
  if (wins[2] >= need) return { over: true, winner: 2 };
  if (bestOf === 1 || round >= bestOf + 2) return { over: true, winner: wins[1] === wins[2] ? 0 : wins[1] > wins[2] ? 1 : 2 };
  return { over: false, winner: 0 };
}
