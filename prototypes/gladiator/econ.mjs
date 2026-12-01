// ECON='{...}' node econ.mjs <lobbies> [seed]: what the economy does in bot lobbies. Each seat keeps a set reserve of gold
// (0, 5 or 10) so that saving and spending are compared; prints the measures the economy is judged by.
import { newLobby, alive, startRound, resolveRound, makeRng } from './src/engine.js';
import { botTurn, BOT_STYLES } from './src/bot.js';
const N = +(process.argv[2] || 30), seed0 = +(process.argv[3] || 1), RES = [0, 5, 10];
const by = {}; const full = [], merge = [], held = {}, buys = {}, rolls = {}; let r3 = 0, seats = 0, r2 = 0; const rounds = [];
for (let k = 0; k < N; k++) {
  const seed = seed0 * 100000 + k + 1, rng = makeRng(seed), styles = rng.shuffle(['open', ...BOT_STYLES]);
  const res = styles.map(() => RES[Math.floor(rng() * 3) % 3]);
  const L = newLobby(seed, styles, -1); const fullAt = [], mergeAt = [];
  while (!L.over && L.round < 40) {
    for (const P of alive(L)) {
      const log = botTurn(L, P.seat, { effort: 1, reserve: res[P.seat] }, L.seed + P.seat * 31 + L.round);
      (held[L.round] ||= []).push(P.gold); (buys[L.round] ||= []).push(log.filter(e => e.startsWith('buy')).length); (rolls[L.round] ||= []).push(log.filter(e => e === 'reroll').length);
      if (!fullAt[P.seat] && P.deck.every(u => u)) fullAt[P.seat] = L.round;
      if (!mergeAt[P.seat] && P.cards.some(c => c.rank > 1)) mergeAt[P.seat] = L.round;
    }
    resolveRound(L); if (L.over) break; startRound(L);
  }
  rounds.push(L.round);
  for (const P of L.players) { (by[res[P.seat]] ||= []).push(P.place); seats++; full.push(fullAt[P.seat] || 99); merge.push(mergeAt[P.seat] || 99);
    if (P.cards.some(c => c.rank === 3)) r3++; if (P.cards.some(c => c.rank >= 2)) r2++; }
}
const avg = (a) => a.reduce((x, y) => x + y, 0) / a.length, q = (a, p) => a.slice().sort((x, y) => x - y)[Math.floor(p * (a.length - 1))];
const row = (o) => [1, 2, 3, 4, 6, 8, 10, 12].map(r => (o[r] ? avg(o[r]).toFixed(1) : '-')).join(' ');
console.log(`${process.env.ECON || '{}'}
  place by reserve: ${RES.map(r => `${r}: ${avg(by[r]).toFixed(2)}`).join('  ')}   lobby ${q(rounds, 0.5)} rounds
  deck full: median round ${q(full, 0.5)} (25% ${q(full, 0.25)}, 75% ${q(full, 0.75)})   first merge: median round ${q(merge, 0.5)} (25% ${q(merge, 0.25)}, 75% ${q(merge, 0.75)})
  ever a rank 2: ${(r2 / seats * 100).toFixed(0)}%   a rank 3: ${(r3 / seats * 100).toFixed(0)}%
  rounds        1 2 3 4 6 8 10 12
  gold kept:    ${row(held)}
  moves bought: ${row(buys)}
  rerolls:      ${row(rolls)}`);
