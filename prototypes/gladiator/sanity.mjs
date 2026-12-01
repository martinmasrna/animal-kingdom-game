// node sanity.mjs: set positions a person never gets wrong, for every bot style. Each builds a lobby by
// hand (the bot's deck, bench, gold, steps and offers, and what the others fielded last round) and checks the bot's turn.
import { newLobby, deckCards, benchCards, lastOf, noSteps } from './src/engine.js';
import { MOVES } from './src/data.js';
import { botTurn, BOT_STYLES } from './src/bot.js';

// 'JABS:2' = a rank 2 Jabs; '-' = an empty slot
const parse = (spec) => spec.split(' ').filter(Boolean).map(s => { if (s === '-') return null; const [id, r] = s.split(':'); return { id, rank: +r || 1 }; });
function position({ mine, bench = '', shop = '', gold = 0, steps = {}, gear = null, lobby = ['JABS RISING BLOCK PUNCH KICK GUARD'], round = 6 }) {
  const L = newLobby(42, Array(8).fill('open'), -1);
  L.round = round;
  L.pairs = [[0, 1], [2, 3], [4, 5], [6, 7]];
  const fill = (P, deckSpec, benchSpec) => {
    P.cards = []; P.deck = []; P.bench = [];
    for (const c of parse(deckSpec)) { if (!c) { P.deck.push(0); continue; } const x = { uid: L.uid++, id: c.id, rank: c.rank, paid: MOVES[c.id].price * 3 ** (c.rank - 1) }; P.cards.push(x); P.deck.push(x.uid); }
    for (const c of parse(benchSpec)) { const x = { uid: L.uid++, id: c.id, rank: c.rank, paid: MOVES[c.id].price }; P.cards.push(x); P.bench.push(x.uid); }
  };
  const P = L.players[0];
  fill(P, mine, bench);
  P.shop = shop ? shop.split(' ') : [null, null, null, null, null];
  P.gold = gold; P.steps = { ...noSteps(), ...steps }; P.gear = gear;
  for (let s = 1; s < 8; s++) { const Q = L.players[s]; fill(Q, lobby[(s - 1) % lobby.length], ''); Q.steps = { ...noSteps(), hp: 4 }; }
  for (const Q of L.players) Q.last = lastOf(Q, round - 1);
  return { L, P };
}
const show = (P) => deckCards(P).map(c => (c ? c.id + c.rank : '--')).join(' ') + (P.bench.length ? ' | bench ' + benchCards(P).map(c => c.id + c.rank).join(' ') : '') + ` | ${P.gear || '-'} | steps ${Object.values(P.steps).join('/')} | gold ${P.gold}`;
const filled = (P) => deckCards(P).filter(Boolean);
const owns = (P, id) => P.cards.some(c => c.id === id);
const before = (d, k, n = 1) => d[(k - n + d.length * 2) % d.length];

const tests = [
  ['Wind Up and Quick Feet directly before the Haymaker', { mine: 'HAYMAKER JABS WINDUP BLOCK QUICK KICK' },
    (P) => { const d = filled(P), k = d.findIndex(c => c.id === 'HAYMAKER'); return before(d, k).id === 'QUICK' && before(d, k, 2).id === 'WINDUP'; }],
  ['a cheap hit directly before the Haymaker against decks with Roll', { mine: 'HAYMAKER PUNCH BLOCK BLOCK BRACE GUARD', lobby: ['ROLL ROLL JABS RISING BLOCK -', 'ROLL RISING BRACE JABS - -'] },
    (P) => { const d = filled(P), k = d.findIndex(c => c.id === 'HAYMAKER'); return !!MOVES[before(d, k).id].hit; }],
  ['no Roll against a lobby with no big hit', { mine: 'RISING JABS BLOCK PUNCH KICK GUARD', shop: 'ROLL ROLL BLOCK BRACE JABS', gold: 8, lobby: ['JABS JABS JABS:2 BATTLECRY PUNCH KICK', 'RISING RISING:2 JABS BLOCK - -'] },
    (P) => !owns(P, 'ROLL')],
  ['no Brace against a lobby of big hits', { mine: 'RISING JABS BLOCK PUNCH KICK GUARD', shop: 'BRACE BRACE BLOCK ROLL JABS', gold: 8, lobby: ['WINDUP QUICK HAYMAKER HAYMAKER - -', 'WINDUP HAYMAKER:2 KICK GUARD - -'] },
    (P) => !owns(P, 'BRACE')],
  ['no Second Wind against a lobby with no poison', { mine: 'RISING JABS BLOCK PUNCH KICK GUARD', shop: 'SECONDWIND SECONDWIND BLOCK BRACE JABS', gold: 8, lobby: ['JABS RISING HAYMAKER WINDUP BLOCK KICK', 'JABS:2 BATTLECRY PUNCH KICK GUARD -'] },
    (P) => !owns(P, 'SECONDWIND')],
  ['takes the third copy that completes a merge', { mine: 'JABS JABS PUNCH KICK GUARD -', shop: 'JABS BLOCK BRACE WINDUP RISING', gold: 2 },
    (P) => P.cards.some(c => c.id === 'JABS' && c.rank === 2)],
  ['no Strength for a deck with no hits', { mine: 'STING STING:2 BLOCK SECONDWIND BRACE WINDUP', gold: 12 },
    (P) => P.steps.str === 0],
];

let bad = 0;
for (const [name, spec, ok] of tests) {
  for (const style of BOT_STYLES) {
    const { L, P } = position(spec);
    botTurn(L, 0, { style }, 7);
    if (!ok(P)) { bad++; console.log(`FAIL ${style.padEnd(7)} ${name}: ${show(P)}`); }
  }
  console.log(`---- ${name}`);
}
console.log(bad ? bad + ' failures' : 'all pass');
process.exitCode = bad ? 1 : 0;
