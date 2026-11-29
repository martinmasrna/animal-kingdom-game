// node sanity.mjs: set positions a person never gets wrong, for every bot style. Each builds a lobby
// by hand (the bot's cards, gold, shop and his next opponent's last deck) and checks the bot's turn.
import { newLobby, deckCards, benchCards, fighterOfPlayer, CARDS } from './src/engine.js';
import { botTurn, STYLES } from './src/bot.js';

const C = (spec) => spec.split(' ').filter(Boolean).map(s => ({ id: s.replace('*', ''), star: s.endsWith('*') }));
function position({ mine, bench = '', shop = '', gold = 0, his = 'JAB JAB CROSS BLOCK CROSS', hisStats = {}, stats = {}, round = 6 }) {
  const L = newLobby(42, Array(8).fill('open'), -1);
  L.round = round;
  const P = L.players[0], O = L.players[1];
  L.pairs = [[0, 1], [2, 3], [4, 5], [6, 7]];
  P.owned = []; P.deck = [];
  for (const c of C(mine)) { const x = { uid: L.uid++, ...c, pc: 1 }; P.owned.push(x); P.deck.push(x.uid); }
  for (const c of C(bench)) { const x = { uid: L.uid++, ...c, pc: 1 }; P.owned.push(x); }
  P.shop = shop ? shop.split(' ') : [null, null, null, null, null];
  P.gold = gold; Object.assign(P.stats, stats);
  O.owned = []; O.deck = [];
  for (const c of C(his)) { const x = { uid: L.uid++, ...c, pc: 1 }; O.owned.push(x); O.deck.push(x.uid); }
  Object.assign(O.stats, hisStats);
  for (const Q of L.players) Q.last = { round: round - 1, deck: deckCards(Q).map(c => ({ id: c.id, star: c.star })), stats: { ...Q.stats }, fighter: fighterOfPlayer(Q) };
  return { L, P };
}
const show = (P) => deckCards(P).map(c => c.id + (c.star ? '*' : '')).join(' ') + (benchCards(P).length ? ' | bench ' + benchCards(P).map(c => c.id + (c.star ? '*' : '')).join(' ') : '') + ` | gold ${P.gold}`;

const tests = [
  ['Wind Up goes right before the big hit', { mine: 'JAB BLOCK WINDUP JAB HEAVY CROSS' },
    (P) => { const d = deckCards(P), i = d.findIndex(c => c.id === 'WINDUP'); const nx = d[(i + 1) % d.length]; return ['HEAVY', 'CROSS'].includes(nx.id); }],
  ['Wind Up is not followed by a guard or a trick', { mine: 'WINDUP BLOCK BRACE TRIP HAYMAKER JAB', his: 'JAB JAB FLURRY CROSS' },
    (P) => { const d = deckCards(P), i = d.findIndex(c => c.id === 'WINDUP'); return CARDS[d[(i + 1) % d.length].id].kind === 'hit'; }],
  ['takes the third copy that completes a merge', { mine: 'JAB HEAVY CROSS HEAVY BLOCK', shop: 'HEAVY JAB BRACE JAB JAB', gold: 2 },
    (P) => P.owned.some(c => c.id === 'HEAVY' && c.star)],
  ['does not leave gold unspent with a useful buy offered', { mine: 'JAB JAB CROSS BLOCK', shop: 'CROSS HEAVY BRACE CROSS FLURRY', gold: 6, round: 4 },
    (P) => P.gold <= 0],
  ['fields Iron Skin, not Parry, against many small hits', { mine: 'JAB CROSS PARRY CROSS HEAVY', bench: 'SKIN', his: 'FLURRY* WHIRL* JAB* JAB* BARRAGE FLURRY* WHIRL JAB', hisStats: { str: 2 } },
    (P) => deckCards(P).some(c => c.id === 'SKIN')],
  ['fields Parry, not Brace, against few huge hits', { mine: 'JAB CROSS BRACE CROSS JAB', bench: 'PARRY', his: 'WINDUP HAYMAKER* WINDUP HEAVY*' },
    (P) => deckCards(P).some(c => c.id === 'PARRY')],
  ['does not buy what it cannot field', { mine: 'JAB JAB CROSS CROSS BLOCK BLOCK HEAVY HEAVY WINDUP WINDUP', bench: 'JAB CROSS BLOCK BRACE BRACE', shop: 'FLURRY STOPHIT TRIP COUNTER AMBUSH', gold: 3 },
    (P) => benchCards(P).length <= 5 && P.owned.length <= 15 && !P.owned.some(c => ['FLURRY', 'STOPHIT', 'TRIP', 'COUNTER', 'AMBUSH'].includes(c.id) && !P.deck.includes(c.uid) && !deckCards(P).some(d => d.id === c.id))],
  ['puts Quick Feet right before the slowest card', { mine: 'QUICK JAB CROSS BLOCK HAYMAKER JAB' },
    (P) => { const d = deckCards(P), i = d.findIndex(c => c.id === 'QUICK'); return d[(i + 1) % d.length].id === 'HAYMAKER'; }],
  ['puts Finisher at the end of a long deck', { mine: 'FINISHER JAB CROSS BLOCK JAB CROSS JAB CROSS' },
    (P) => deckCards(P).findIndex(c => c.id === 'FINISHER') >= deckCards(P).length - 2],
  ['fields Guard Break against a deck full of guards', { mine: 'JAB JAB CROSS JAB CROSS', bench: 'BREAK', his: 'BLOCK* PARRY BLOCK* SPIKED PARRY CROSS' },
    (P) => deckCards(P).some(c => c.id === 'BREAK')],
];

let bad = 0;
for (const [name, spec, ok] of tests) {
  for (const style of ['open', 'heavy', 'flurry', 'guard', 'trick', 'tempo', 'big']) {
    const { L, P } = position(spec);
    botTurn(L, 0, { style, scout: 'opp', effort: style === 'open' ? 2 : 1 }, 7);
    const pass = ok(P);
    // a style that leans away from a card may skip it; only the unbiased reader must pass every position
    if (!pass && style === 'open') bad++;
    if (!pass || style === 'open') console.log(`${pass ? 'ok  ' : style === 'open' ? 'FAIL' : 'lean'} ${style.padEnd(6)} ${name}: ${show(P)}`);
  }
}
console.log(bad ? bad + ' failures' : 'all pass');
process.exitCode = bad ? 1 : 0;
