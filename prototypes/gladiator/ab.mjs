// node ab.mjs <lobbies>: eight Readers, four that ignore interest (spend) against four that weigh it. Average place of each.
import { newLobby, alive, startRound, resolveRound, makeRng } from './src/engine.js';
import { botTurn } from './src/bot.js';
const N = +(process.argv[2] || 30); const pl = { spend: [], save: [] }; const gold = { spend: [], save: [] }; let rounds = 0;
for (let k = 0; k < N; k++) {
  const seed = 7700000 + k, rng = makeRng(seed), spend = new Set(rng.shuffle([0, 1, 2, 3, 4, 5, 6, 7]).slice(0, 4));
  const L = newLobby(seed, Array(8).fill('open'), -1);
  while (!L.over && L.round < 40) {
    for (const P of alive(L)) { botTurn(L, P.seat, { effort: 1, spend: spend.has(P.seat) }, L.seed + P.seat * 31 + L.round); gold[spend.has(P.seat) ? 'spend' : 'save'].push(P.gold); }
    resolveRound(L); if (L.over) break; startRound(L);
  }
  rounds += L.round;
  for (const P of L.players) pl[spend.has(P.seat) ? 'spend' : 'save'].push(P.place);
}
const avg = (a) => (a.reduce((x, y) => x + y, 0) / a.length).toFixed(2);
console.log(`lobbies ${N}, rounds ${(rounds / N).toFixed(1)}; place spend ${avg(pl.spend)} save ${avg(pl.save)}; firsts spend ${pl.spend.filter(p => p === 1).length} save ${pl.save.filter(p => p === 1).length}; gold held after shopping spend ${avg(gold.spend)} save ${avg(gold.save)}`);
