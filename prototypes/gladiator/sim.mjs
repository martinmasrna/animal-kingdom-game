// node sim.mjs <mode> <lobbies> [seed]: bot lobbies, headless, for finding what is broken.
// modes:
//   lobby          all seven styles plus a second Reader; fight lengths, the bleed, lobby length, places by line
//   force:<what>   seat 0 (a Reader) is forced: only:<PIECE> wears only that piece in its slot; prio:gear / prio:moves
//   twin:<style>   seat 0 spends early, seat 1 is its twin that saves for quality II and III
// prints one JSON object
import { newLobby, alive, startRound, resolveRound, deckMoves, makeRng } from './src/engine.js';
import { MOVES, GEAR } from './src/data.js';
import { botTurn, BOT_STYLES } from './src/bot.js';

const [mode = 'lobby', nArg = '20', seedArg = '1'] = process.argv.slice(2);
const N = +nArg, seed0 = +seedArg;
const out = { mode, lobbies: N, fights: [], bleed: 0, rounds: [], places: {}, line: {}, weapon: {}, seat0: [], seat1: [], firstOut: [] };
const add = (m, k, v) => { (m[k] ||= []).push(v); };
// a fighter's line from his fielded deck: what most of his hit and poison slots are
export function lineOf(deck) {
  const n = { big: 0, many: 0, poison: 0 };
  for (const c of deck) { const m = MOVES[c.id]; if (c.id === 'PUNCH') continue; if (m.kind === 'poison') n.poison++; else if (m.kind === 'hit') n[m.hits > 1 ? 'many' : 'big']++; }
  const best = Object.entries(n).sort((a, b) => b[1] - a[1]);
  return best[0][1] === 0 ? 'none' : best[0][1] === best[1][1] ? 'mixed' : best[0][0];
}
for (let k = 0; k < N; k++) {
  const seed = seed0 * 100000 + k + 1, rng = makeRng(seed);
  let styles, cfgs = Array(8).fill(null).map(() => ({}));
  if (mode === 'lobby') styles = rng.shuffle(['open', ...BOT_STYLES]);
  else if (mode.startsWith('force:')) {
    styles = ['open', ...rng.shuffle(BOT_STYLES.slice())];
    const [, what, val] = mode.split(':');
    if (what === 'only') cfgs[0] = { only: { [GEAR[val].slot]: val } };
    if (what === 'prio') cfgs[0] = { prio: val };
  } else if (mode.startsWith('twin:')) {
    const st = mode.split(':')[1];
    styles = [st, st, ...rng.shuffle(BOT_STYLES.filter(s => s !== st)).slice(0, 6)];
    cfgs[0] = { gold: 'early' }; cfgs[1] = { gold: 'save' };
  }
  const L = newLobby(seed, styles, -1);
  while (!L.over && L.round < 40) {
    for (const P of alive(L)) botTurn(L, P.seat, cfgs[P.seat], L.seed + P.seat * 31 + L.round);
    const res = resolveRound(L);
    for (const r of res) { out.fights.push(+r.t.toFixed(2)); if (r.sd) out.bleed++; }
    if (L.over) break;
    startRound(L);
  }
  out.rounds.push(L.round);
  out.firstOut.push(Math.min(...L.players.map(P => P.results.length)));
  for (const P of L.players) {
    add(out.places, P.style, P.place);
    if (P.last) { add(out.line, lineOf(P.last.deck), P.place); add(out.weapon, P.last.gear.weapon ? P.last.gear.weapon.id : 'none', P.place); }
  }
  out.seat0.push(L.players[0].place); out.seat1.push(L.players[1].place);
}
console.log(JSON.stringify(out));
