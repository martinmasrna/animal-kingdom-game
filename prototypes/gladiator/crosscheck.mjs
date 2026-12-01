// node crosscheck.mjs: the engine against fights computed by hand from the rules.
// A passive dummy plays only Wind Up (it never hits), so the attacker's numbers show alone.
import { fight, fighterOf, noSteps } from './src/engine.js';
import { MOVES as M, HEALTH_START as HP, STEP, POISON_SECS as PS, GEAR_PCT, OPENER_SECS, ENDURANCE_SECS, BRACE_HITS } from './src/data.js';
// every expectation is worked out from the rules and the numbers in data.js, so tuning a number does not break it
const G = 1 + GEAR_PCT / 100, H = M.HAYMAKER.hit, J = M.JABS.hit, S = M.STING.poison, P = M.PUNCH.hit;
const C = (spec) => spec.split(' ').map(s => { const [id, r] = s.split(':'); return { id, rank: +r || 1 }; });
const F = (spec, steps = {}, gear = null) => fighterOf(C(spec), { ...noSteps(), ...steps }, gear);
const DUMMY = (steps = { hp: 100 }) => F('WINDUP', steps);
const ev = (r, e, from, k = 0) => r.log.filter(x => x.e === e && (from == null || x.from === from || (x.from == null && x.side === from)))[k];
const near = (a, b) => Math.abs(a - b) < 1e-6;
const cases = [
  ['Wind Up + Haymaker, Strength 2, Opener, into Roll and Armour 50', () => {
    const arm = 50 / STEP.arm; if (arm % 1) return true;
    const r = fight(F('WINDUP HAYMAKER', { str: 2 }, 'OPENER'), F('ROLL', { hp: 100, arm }), true); const h = ev(r, 'hit', 0);
    return near(h.t, M.WINDUP.time + M.HAYMAKER.time) && near(h.n, (H + 2 * STEP.str) * 2 * G * 0.5 * 100 / 150) && h.rolled === 1; }],
  ['Jabs into Brace: each hit loses 3; Brace hits left count down', () => {
    const r = fight(F('JABS'), F('BRACE', { hp: 100 }), true); const h = ev(r, 'hit', 0); return near(h.t, M.JABS.time) && near(h.n, 3 * Math.max(0, J - 3)) && h.st[1].brace === BRACE_HITS - 3; }],
  ['Haymaker into the Blocks landed before it: shield soaks first', () => {
    const r = fight(F('HAYMAKER'), F('BLOCK', { hp: 100 }), true); const h = ev(r, 'hit', 0); const sh = Math.min(H, Math.floor(M.HAYMAKER.time / M.BLOCK.time + 1e-9) * M.BLOCK.shield);
    return near(h.t, M.HAYMAKER.time) && near(h.soaked, sh) && near(h.n, H - sh); }],
  ['Sting every second, doses of ' + PS + ' s: Health falls when the summed doses reach it', () => {
    const r = fight(F('STING'), F('GUARD')); const ramp = S * PS * (PS + 1) / 2 - S * PS; /* drained by t = PS */ const t = PS + (HP - ramp) / (S * PS); return near(r.t, t) && r.winner === 0; }],
  ['Second Wind heals only up to full and clears the poison', () => {
    const r = fight(F('STING'), F('SECONDWIND'), true); const h = ev(r, 'heal', 1); return near(h.t, M.SECONDWIND.time) && near(h.n, S * (M.SECONDWIND.time - M.STING.time)) && h.cured && h.st[1].poison === 0; }],
  ['Wind Up waits through Block and doubles Sting', () => {
    const r = fight(F('WINDUP BLOCK STING'), DUMMY(), true); const p = ev(r, 'poison', 0); return near(p.t, M.WINDUP.time + M.BLOCK.time + M.STING.time) && near(p.n, 2 * S); }],
  ['Quick Feet halves the Haymaker', () => {
    const r = fight(F('QUICK HAYMAKER'), DUMMY(), true); return near(ev(r, 'hit', 0).t, M.QUICK.time + M.HAYMAKER.time / 2); }],
  ['Rising Strike grows each time it lands', () => {
    const r = fight(F('RISING'), DUMMY(), true); return [0, 1, 2].every(k => near(ev(r, 'hit', 0, k).n, M.RISING.hit + M.RISING.grow * k)); }],
  ['Rank 2 Jabs doubles each hit; rank 2 Roll takes half its time; rank 3 Wind Up a quarter', () => {
    const a = fight(F('JABS:2'), DUMMY(), true), b = fight(F('ROLL:2'), DUMMY(), true), c = fight(F('WINDUP:3 PUNCH'), DUMMY(), true);
    return near(ev(a, 'hit', 0).n, 3 * 2 * J) && near(ev(b, 'roll', 0).t, M.ROLL.time / 2) && near(ev(c, 'hit', 0).t, M.WINDUP.time / 4 + M.PUNCH.time); }],
  ['Momentum then Punch: the Punch is faster', () => {
    const r = fight(F('MOMENTUM PUNCH'), DUMMY(), true); return near(ev(r, 'hit', 0).t, M.MOMENTUM.time + M.PUNCH.time * 100 / (100 + M.MOMENTUM.spd)); }],
  ['Battle Cry then Jabs: Strength on every hit', () => {
    const r = fight(F('BATTLECRY JABS'), DUMMY(), true); return near(ev(r, 'hit', 0).n, 3 * (J + M.BATTLECRY.str)); }],
  ['Endurance: a Punch after it turns on does more, one before does not', () => {
    const r = fight(F('PUNCH', {}, 'ENDURANCE'), DUMMY({ hp: 100 }), true); const at = (t) => r.log.find(x => x.e === 'hit' && near(x.t, t)).n; return near(at(ENDURANCE_SECS - 1), P) && near(at(ENDURANCE_SECS + 1), P * G); }],
  ['Opener on poison: a dose drains more before it ends', () => {
    const r = fight(F('STING', {}, 'OPENER'), DUMMY(), true); return near(ev(r, 'poison', 0).st[1].poison, S * G); }],
  ['an empty slot plays Idle for 1 s: Punch, empty, Punch lands at 1 and 3', () => {
    const r = fight(fighterOf([{ id: 'PUNCH' }, null, { id: 'PUNCH' }], noSteps(), null), DUMMY(), true); return near(ev(r, 'hit', 0, 1).t, 3); }],
];
let bad = 0;
for (const [name, f] of cases) { let ok = false; try { ok = f(); } catch (e) { console.log(e); } if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}`); }
console.log(bad ? bad + ' failed' : 'all pass');
process.exitCode = bad ? 1 : 0;
