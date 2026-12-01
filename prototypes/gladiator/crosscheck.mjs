// node crosscheck.mjs: the engine against fights computed by hand from the rules.
// A passive dummy plays only Wind Up (it never hits), so the attacker's numbers show alone.
import { fight, fighterOf, noSteps } from './src/engine.js';
const C = (spec) => spec.split(' ').map(s => { const [id, r] = s.split(':'); return { id, rank: +r || 1 }; });
const F = (spec, steps = {}, gear = null) => fighterOf(C(spec), { ...noSteps(), ...steps }, gear);
const DUMMY = (steps = { hp: 100 }) => F('WINDUP', steps);
const ev = (r, e, from, k = 0) => r.log.filter(x => x.e === e && (from == null || x.from === from || (x.from == null && x.side === from)))[k];
const near = (a, b) => Math.abs(a - b) < 1e-6;
const cases = [
  ['starting decks: both fall at 26.4 s, 2 below zero', () => { const s = F('PUNCH KICK GUARD'); const r = fight(s, s); return near(r.t, 26.4) && near(r.hp[0], -2) && r.winner === -1; }],
  ['Wind Up + Haymaker, Strength 2, Opener, into Roll and Armour 50: (60+2)×2×1.3 = 161.2, Roll 80.6, Armour 53.73', () => {
    const r = fight(F('WINDUP HAYMAKER', { str: 2 }, 'OPENER'), F('ROLL', { hp: 100, arm: 5 }), true); const h = ev(r, 'hit', 0); return near(h.t, 3.8) && near(h.n, 161.2 * 0.5 * 100 / 150) && h.rolled === 1; }],
  ['Jabs into Brace: 3 hits of 4, each 3 less = 3; 5 Brace hits left until the next Brace', () => {
    const r = fight(F('JABS'), F('BRACE', { hp: 100 }), true); const h = ev(r, 'hit', 0); return near(h.t, 1.2) && near(h.n, 3) && h.st[1].brace === 5; }],
  ['Haymaker into three Blocks: 36 soaked, 24 to Health', () => {
    const r = fight(F('HAYMAKER'), F('BLOCK', { hp: 100 }), true); const h = ev(r, 'hit', 0); return near(h.t, 3) && near(h.soaked, 36) && near(h.n, 24); }],
  ['Sting every second, 5 s doses: 30 by 5 s, then 15 a second: 75 Health falls at 8.0 s', () => {
    const r = fight(F('STING'), F('GUARD')); return near(r.t, 8) && r.winner === 0; }],
  ['Second Wind heals only up to full (0.6 lost to poison) and clears the poison', () => {
    const r = fight(F('STING'), F('SECONDWIND'), true); const h = ev(r, 'heal', 1); return near(h.t, 1.2) && near(h.n, 0.6) && h.cured && h.st[1].poison === 0; }],
  ['Wind Up waits through Block and doubles Sting: a dose of 6', () => {
    const r = fight(F('WINDUP BLOCK STING'), DUMMY(), true); const p = ev(r, 'poison', 0); return near(p.t, 2.6) && near(p.n, 6); }],
  ['Quick Feet halves the Haymaker: lands at 0.4 + 1.5', () => {
    const r = fight(F('QUICK HAYMAKER'), DUMMY(), true); return near(ev(r, 'hit', 0).t, 1.9); }],
  ['Rising Strike: 6, 9, 12', () => {
    const r = fight(F('RISING'), DUMMY(), true); return [0, 1, 2].every(k => near(ev(r, 'hit', 0, k).n, 6 + 3 * k)); }],
  ['Rank 2 Jabs: 3 hits of 8; rank 2 Roll takes 0.4 s; rank 3 Wind Up 0.2 s', () => {
    const a = fight(F('JABS:2'), DUMMY(), true), b = fight(F('ROLL:2'), DUMMY(), true), c = fight(F('WINDUP:3 PUNCH'), DUMMY(), true);
    return near(ev(a, 'hit', 0).n, 24) && near(ev(b, 'roll', 0).t, 0.4) && near(ev(c, 'hit', 0).t, 1.2); }],
  ['Momentum then Punch: 1.5 + 1.0 × 100/110', () => {
    const r = fight(F('MOMENTUM PUNCH'), DUMMY(), true); return near(ev(r, 'hit', 0).t, 1.5 + 100 / 110); }],
  ['Battle Cry then Jabs: 3 hits of 6', () => {
    const r = fight(F('BATTLECRY JABS'), DUMMY(), true); return near(ev(r, 'hit', 0).n, 18); }],
  ['Iron Skin twice, then Punch into it: 5 × 100/130', () => {
    const r = fight(F('PUNCH:2'), F('IRONSKIN', { hp: 100 }), true); const h = r.log.find(x => x.e === 'hit' && x.t > 3.05); return near(h.n, 10 * 100 / 130); }],
  ['Endurance: the Punch at 21 s does 6.5, the one at 19 s does 5', () => {
    const r = fight(F('PUNCH', {}, 'ENDURANCE'), DUMMY({ hp: 100 }), true); const at = (t) => r.log.find(x => x.e === 'hit' && near(x.t, t)).n; return near(at(19), 5) && near(at(21), 6.5); }],
  ['Opener on poison: a dose of 3 drains 3.9 a second before 10 s', () => {
    const r = fight(F('STING', {}, 'OPENER'), DUMMY(), true); return near(ev(r, 'poison', 0).st[1].poison, 3.9); }],
  ['Last Stand: below half Health a 60 hit does 42', () => {
    const r = fight(F('HAYMAKER'), F('WINDUP', {}, 'LASTSTAND'), true); const a = ev(r, 'hit', 0, 0), b = ev(r, 'hit', 0, 1); return near(a.n, 60) && near(b.n, 42); }],
  ['an empty slot is skipped: Punch, empty, Punch lands at 1 and 2', () => {
    const r = fight(fighterOf([{ id: 'PUNCH' }, null, { id: 'PUNCH' }], noSteps(), null), DUMMY(), true); return near(ev(r, 'hit', 0, 1).t, 2); }],
];
let bad = 0;
for (const [name, f] of cases) { let ok = false; try { ok = f(); } catch (e) { console.log(e); } if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}`); }
console.log(bad ? bad + ' failed' : 'all pass');
process.exitCode = bad ? 1 : 0;
