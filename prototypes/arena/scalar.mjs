// node scalar.mjs [fighters=160] [seed=7]
// How much of a fight's result does one strength number per deck explain?
import { CARDS, fight, makeRng, HEALTH } from './src/engine.js';
import { STYLES, heuristicOrder } from './src/bot.js';
import { genFighter } from './sim.mjs';

const N = +process.argv[2] || 160, rng = makeRng(+process.argv[3] || 7);
const styles = Object.keys(STYLES).filter(k => k !== 'thin');
const F = [];
for (let i = 0; i < N; i++) {
  const g = genFighter(styles[i % styles.length], rng);
  const deck = heuristicOrder(g.deck);
  const cost = deck.reduce((s, c) => s + CARDS[c.id].tier * (c.star ? 3 : 1), 0) + 3 * (g.stats.hp / 10 + g.stats.spd + g.stats.str + g.stats.arm);
  F.push({ style: g.style, f: { ...g.f, deck }, cost });
}
// 1. the naive number: damage per second into a passive dummy, and time for the starter deck to kill you
const dummy = { deck: [{ id: 'QUICK' }], hp: 100000, spd: 0, str: 0, arm: 0 };
const starter = { deck: ['JAB', 'JAB', 'CROSS', 'BLOCK', 'HEAVY', 'FLURRY'].map(id => ({ id })), hp: 100000, spd: 0, str: 2, arm: 0 };
for (const x of F) {
  x.dps = 1 / fight({ ...x.f, hp: 100000 }, { ...dummy, hp: 130 }).t;   // how fast it kills a passive 130 Health
  x.tough = fight({ ...x.f }, starter).t;                                 // how long it lasts against a fixed attacker
  x.naive = x.dps * x.tough;
}
// 2. everyone fights everyone
const W = Array.from({ length: N }, () => new Float64Array(N));
for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) {
  const r = fight(F[i].f, F[j].f);
  W[i][j] = r.winner === 0 ? 1 : r.winner === 1 ? 0 : 0.5; W[j][i] = 1 - W[i][j];
}
// 3. the best possible single number: fitted to these very results
const s = new Float64Array(N);
for (let it = 0; it < 400; it++) for (let i = 0; i < N; i++) {
  let g = 0; for (let j = 0; j < N; j++) if (j !== i) g += W[i][j] - 1 / (1 + Math.exp(s[j] - s[i]));
  s[i] += 0.05 * g - 0.0005 * s[i];
}
F.forEach((x, i) => { x.fit = s[i]; });
const acc = (key, keep) => { let ok = 0, n = 0; for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) { if (W[i][j] === 0.5 || !keep(i, j)) continue; n++; if ((F[i][key] > F[j][key]) === (W[i][j] === 1)) ok++; } return [Math.round(1000 * ok / n) / 10, n]; };
const all = () => true, sameCost = (i, j) => Math.abs(F[i].cost - F[j].cost) <= 2;
let cyc = 0, tri = 0;
for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) for (let k = j + 1; k < N; k++) {
  if (W[i][j] === 0.5 || W[j][k] === 0.5 || W[i][k] === 0.5) continue;
  tri++; if ((W[i][j] === 1 && W[j][k] === 1 && W[k][i] === 1) || (W[j][i] === 1 && W[k][j] === 1 && W[i][k] === 1)) cyc++;
}
// style against style
const st = {}; for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) if (i !== j) { const k = F[i].style + ' > ' + F[j].style; (st[k] ||= []).push(W[i][j]); }
const sm = Object.fromEntries(Object.entries(st).map(([k, v]) => [k, Math.round(100 * v.reduce((a, b) => a + b, 0) / v.length)]));
console.log(JSON.stringify({ fighters: N, 'predicted by damage per second alone': acc('dps', all), 'by dps x time alive': acc('naive', all), 'by gold cost': acc('cost', all), 'by the best-fitted single number': acc('fit', all),
  'same cost (within 2 gold): dps': acc('dps', sameCost), 'same cost: dps x time alive': acc('naive', sameCost), 'same cost: best-fitted number': acc('fit', sameCost),
  'triples that form a cycle %': Math.round(1000 * cyc / tri) / 10, 'a random tournament would give': 25, styles: sm }, null, 1));
