// The robot host's one-liners for the winner screen. {W} winner, {L} loser, {M} winning margin.
const WIN = [
  "{W} wins. {L}, I have met toasters with faster reflexes.",
  "Beep boop. {W} takes it. {L}, please insert more skill.",
  "{W} is victorious. {L}, my sensors detect mild disappointment.",
  "Error 404: {L}'s comeback not found. {W} wins.",
  "{W} wins by {M}. {L}, even my screensaver moves faster.",
  "Calculating... {W} wins. {L}, have you tried turning yourself off and on again?",
];
const CLOSE = [
  "{W} wins by just {M}. {L}, so close my circuits sparked.",
  "Photo finish! {W} edges it by {M}. Rematch, {L}?",
  "{M} points in it. {W} wins, and {L} is already plotting revenge.",
];
const DRAW = [
  "A draw. You are both equally... adequate.",
  "Tie game. My processors refuse to pick a favourite.",
  "Dead even. I will need a firmware update to cope.",
];

export function taunt(winner, loser, margin, best = 0, rand = Math.random) {
  const pick = (list) => list[Math.floor(rand() * list.length)];
  if (!winner) return pick(DRAW);
  const close = margin <= Math.max(20, best * 0.1);
  return pick(close ? CLOSE : WIN).replaceAll("{W}", winner).replaceAll("{L}", loser).replaceAll("{M}", String(margin));
}
