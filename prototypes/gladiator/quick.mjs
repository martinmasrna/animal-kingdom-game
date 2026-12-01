// node quick.mjs [seed]: one bot lobby, printed round by round (a look at what the bots do)
import { newLobby, alive, startRound, resolveRound, deckMoves } from './src/engine.js';
import { botTurn, BOT_STYLES } from './src/bot.js';
const L = newLobby(+process.argv[2] || 7, ['open', ...BOT_STYLES], -1);
const t0 = Date.now();
while (!L.over && L.round < 30) {
  const t1 = Date.now();
  for (const P of alive(L)) botTurn(L, P.seat, {}, L.seed + P.seat);
  const res = resolveRound(L);
  console.log(`r${L.round} ${Date.now() - t1}ms alive ${alive(L).length} fights ${res.map(r => r.t.toFixed(1) + (r.sd ? '!' : '')).join(' ')}`);
  if (L.round % 3 === 0 || L.over) for (const P of L.players) console.log('   ', P.seat, P.style.padEnd(10), P.life, 'g' + P.gold, Object.values(P.gear).map(g => g ? g.id + g.q : '-').join(' '), '|', deckMoves(P).map(c => c.id + c.rank).join(' '), '| bench', P.bench.length, P.goal ? 'goal ' + P.goal.id + P.goal.q : '');
  if (!L.over) startRound(L);
}
console.log('total', Date.now() - t0, 'ms, places', L.players.map(P => P.style + ':' + P.place).join(' '));
