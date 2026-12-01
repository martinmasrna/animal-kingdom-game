// node sim.mjs <lobbies> [seed]: bot lobbies (the seven styles plus a second Reader), headless, for finding
// what is broken. Prints one JSON object: every fight's round, length and whether the bleed ended it;
// lobby lengths; places by style; for each Reader, the set of moves, stat steps and gear it bought in its lobby.
import { newLobby, alive, startRound, resolveRound, makeRng } from './src/engine.js';
import { botTurn, BOT_STYLES } from './src/bot.js';

const [nArg = '20', seedArg = '1'] = process.argv.slice(2);
const N = +nArg, seed0 = +seedArg;
const out = { lobbies: N, fights: [], rounds: [], places: {}, reader: [], readerN: [] };
for (let k = 0; k < N; k++) {
  const seed = seed0 * 100000 + k + 1, rng = makeRng(seed);
  const styles = rng.shuffle(['open', ...BOT_STYLES]);
  const L = newLobby(seed, styles, -1);
  const bought = styles.map(() => new Set()), count = styles.map(() => ({}));
  while (!L.over && L.round < 40) {
    for (const P of alive(L)) {
      const log = botTurn(L, P.seat, { effort: P.style === 'open' ? 2 : 1 }, L.seed + P.seat * 31 + L.round);
      for (const e of log) { const [a, b] = e.split(' '); if (b && a !== 'sell') { bought[P.seat].add(b); count[P.seat][b] = (count[P.seat][b] || 0) + 1; } }
    }
    const res = resolveRound(L);
    for (const r of res) out.fights.push([L.round, +r.t.toFixed(2), r.sd ? 1 : 0]);
    if (L.over) break;
    startRound(L);
  }
  out.rounds.push(L.round);
  for (const P of L.players) {
    (out.places[P.style] ||= []).push(P.place);
    if (P.style === 'open') { out.reader.push([...bought[P.seat]]); out.readerN.push(count[P.seat]); }
  }
}
console.log(JSON.stringify(out));
