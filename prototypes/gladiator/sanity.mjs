// node sanity.mjs: set positions a person never gets wrong, for every bot style and both ways with gold.
// Each builds a lobby by hand (the bot's moves, gear, gold and offers, and what the others fielded
// last round) and checks the bot's turn.
import { newLobby, deckMoves, benchMoves, lastOf, moveTime } from './src/engine.js';
import { MOVES, GEAR } from './src/data.js';
import { botTurn, BOT_STYLES, strength } from './src/bot.js';
import { gearStats } from './src/engine.js';

// 'HEAVY:2' = a Heavy Swing of 2 copies; 'PUNCH' = an empty slot
const parse = (spec) => spec.split(' ').filter(Boolean).map(s => { const [id, n] = s.split(':'); return { id, n: +n || 1 }; });
const gearOf = (spec = '') => { const g = { weapon: null, chest: null, ring: null }; for (const s of spec.split(' ').filter(Boolean)) { const [id, q] = s.split(':'); g[GEAR[id].slot] = { id, q: +q || 1 }; } return g; };
function position({ mine, bench = '', shop = '', gold = 0, gear = '', his = 'JABS JABS HEAVY PARRY PUNCH PUNCH', hisGear = 'HEAVYW:1', lobby = null, round = 6 }) {
  const L = newLobby(42, Array(8).fill('open'), -1);
  L.round = round;
  L.pairs = [[0, 1], [2, 3], [4, 5], [6, 7]];
  const fill = (P, deckSpec, benchSpec) => {
    P.owned = []; P.deck = []; P.bench = [];
    for (const c of parse(deckSpec)) { if (c.id === 'PUNCH') { P.deck.push(0); continue; } const x = { uid: L.uid++, id: c.id, n: c.n, paid: 2 * c.n }; P.owned.push(x); P.deck.push(x.uid); }
    for (const c of parse(benchSpec)) { const x = { uid: L.uid++, id: c.id, n: c.n, paid: 2 * c.n }; P.owned.push(x); P.bench.push(x.uid); }
  };
  const P = L.players[0];
  fill(P, mine, bench);
  P.shop = shop ? shop.split(' ') : [null, null, null, null, null];
  P.gold = gold; P.gear = gearOf(gear);
  for (let s = 1; s < 8; s++) { const Q = L.players[s]; fill(Q, lobby ? lobby[(s - 1) % lobby.length] : his, ''); Q.gear = gearOf(hisGear); }
  for (const Q of L.players) Q.last = lastOf(Q, round - 1);
  return { L, P };
}
const show = (P) => deckMoves(P).map(c => c.id + c.rank).join(' ') + (P.bench.length ? ' | bench ' + benchMoves(P).map(c => c.id + c.rank).join(' ') : '') + ' | ' + Object.values(P.gear).map(g => g ? g.id + g.q : '-').join(' ') + ` | gold ${P.gold}` + (P.goal ? ` saving for ${P.goal.id} ${P.goal.q}` : '');
const nextAfter = (d, id) => { const i = d.findIndex(c => c.id === id); return d[(i + 1) % d.length]; };
// the move Wind Up doubles: the next hit or poison after it (it waits through Parry and Quick Feet)
const doubled = (d) => { const i = d.findIndex(c => c.id === 'WINDUP'); for (let k = 1; k < d.length; k++) { const c = d[(i + k) % d.length]; if (c.id === 'PARRY' || c.id === 'QUICK') continue; return c; } };
const payload = (c) => MOVES[c.id].kind === 'hit' || MOVES[c.id].kind === 'poison';
const has = (P, id) => Object.values(P.gear).some(g => g && g.id === id);
const POISON = ['STING:2 VENOM:2 WINDUP QUICK BLIGHT PARRY', 'STING:4 VENOM BLIGHT:2 WINDUP:2 PUNCH PUNCH', 'VENOM:4 STING:2 WINDUP PARRY QUICK PUNCH'];

const tests = [
  ['Wind Up before its strongest hit (Parry or Quick Feet may sit between)', { mine: 'PUNCH HEAVY WINDUP JABS PARRY STING', gear: 'HEAVYW:1' },
    (P) => { const d = deckMoves(P), st = gearStats(P.gear), n = doubled(d); return payload(n) && strength(n, st) >= Math.max(...d.filter(payload).map(c => strength(c, st))) - 1e-9; }],
  ['Wind Up before its strongest poison', { mine: 'STING VENOM:2 WINDUP PUNCH PUNCH PARRY' },
    (P) => doubled(deckMoves(P)).id === 'VENOM'],
  ['Quick Feet directly before its slowest move', { mine: 'QUICK PUNCH HAYMAKER JABS HEAVY PUNCH', gear: 'HEAVYW:1' },
    (P) => nextAfter(deckMoves(P), 'QUICK').id === 'HAYMAKER'],
  ['Parry before a slow move', { mine: 'PARRY PUNCH PUNCH HAYMAKER JABS STING', gear: 'HEAVYW:1' },
    (P) => nextAfter(deckMoves(P), 'PARRY').id === 'HAYMAKER'],
  ['buys the copy that completes rank 2', { mine: 'HEAVY PUNCH JABS PARRY PUNCH PUNCH', shop: 'HEAVY STING STING WINDUP JABS', gold: 2, gear: 'HEAVYW:1' },
    (P) => P.owned.some(c => c.id === 'HEAVY' && c.n === 2)],
  ['buys the copy that completes rank 3', { mine: 'FLURRY:3 JABS WINDUP PARRY PUNCH PUNCH', shop: 'FLURRY STING HEAVY VENOM QUICK', gold: 4, gear: 'BLADES:1' },
    (P) => P.owned.some(c => c.id === 'FLURRY' && c.n === 4)],
  ['no Punch in the deck while a bought move sits on the bench', { mine: 'HEAVY JABS PUNCH WINDUP PARRY PUNCH', bench: 'STING VENOM' },
    (P) => !(P.deck.includes(0) && P.bench.length)],
  ['no Ring of Strength for a deck with no hits', { mine: 'STING:2 VENOM:2 WINDUP QUICK PARRY BLIGHT', gold: 30, gear: 'DAGGER:1 PADDED:1' },
    (P) => !has(P, 'RSTR')],
  ['no Light blades for a deck with no several-hit move', { mine: 'HEAVY:2 HAYMAKER:2 WINDUP QUICK PARRY STING', gold: 12 },
    (P) => !has(P, 'BLADES')],
  ['no Dagger for a deck of big hits', { mine: 'HAYMAKER:2 HEAVY:2 WINDUP EXEC QUICK PARRY', gold: 26, round: 9 },
    (P) => !has(P, 'DAGGER')],
  ['no Plate against a lobby of poison', { mine: 'HEAVY:2 JABS:2 WINDUP HAYMAKER PARRY PUNCH', gold: 12, gear: 'HEAVYW:1', lobby: POISON, hisGear: 'DAGGER:1' },
    (P) => !has(P, 'PLATE')],
  ['takes off Plate against a lobby of poison', { mine: 'HEAVY:2 JABS:2 WINDUP HAYMAKER PARRY PUNCH', gold: 12, gear: 'HEAVYW:1 PLATE:1', lobby: POISON, hisGear: 'DAGGER:1' },
    (P) => !has(P, 'PLATE')],
  ['gold held is gold saved for a piece it names', { mine: 'HEAVY:2 JABS:2 WINDUP HAYMAKER PARRY STING', shop: 'STING JABS VENOM QUICK FLURRY', gold: 9, gear: 'HEAVYW:1' },
    (P) => P.gold <= 1 || (P.goal && GEAR[P.goal.id] && P.gold < 60)],
  ['spends on moves with Punches in the deck (a saver: names what it saves for)', { mine: 'PUNCH PUNCH PUNCH PUNCH PUNCH PUNCH', shop: 'HEAVY JABS STING WINDUP PARRY', gold: 6, round: 2 },
    (P, gold) => gold === 'save' ? !!P.goal : P.gold <= 1 && P.deck.filter(u => u === 0).length <= 3],
  ['a weapon for bare hands when it can afford one', { mine: 'HEAVY:2 JABS:2 WINDUP HAYMAKER PARRY PUNCH', gold: 30, round: 7 },
    (P) => !!P.gear.weapon],
  ['does not sell a ranked move to make room for a single copy', { mine: 'HEAVY:4 JABS:2 WINDUP:2 HAYMAKER:2 PARRY:2 QUICK:2', bench: 'FLURRY:2 VENOM:2 STING:2', shop: 'BLIGHT EXEC WHIRL BLIGHT EXEC', gold: 6, gear: 'HEAVYW:1', round: 10 },
    (P) => P.owned.filter(c => c.n >= 2).length === 9],
];

let bad = 0;
for (const [name, spec, ok] of tests) {
  for (const style of BOT_STYLES) for (const gold of ['early', 'save']) {
    const { L, P } = position(spec);
    botTurn(L, 0, { style, gold }, 7);
    const pass = ok(P, gold);
    if (!pass) { bad++; console.log(`FAIL ${style.padEnd(10)} ${gold.padEnd(5)} ${name}: ${show(P)}`); }
  }
  console.log(`---- ${name}`);
}
console.log(bad ? bad + ' failures' : 'all pass');
process.exitCode = bad ? 1 : 0;
