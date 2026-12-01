// node crosscheck.mjs: the engine against the brief's hand-computed kill times (dummy: 1850 Health, no gear, six Punches)
import { fight, gearStats } from './src/engine.js';
const dummy = { deck: Array(6).fill({ id: 'PUNCH', rank: 1 }), hp: 1850, ...gearStats({}) };
const D = (s) => s.split(' ').map(id => ({ id, rank: 2 }));
const decks = {
  big: D('WINDUP QUICK EXEC PARRY HAYMAKER HEAVY'),
  many: D('WINDUP WHIRL QUICK FLURRY JABS PARRY'),
  poison: D('WINDUP BLIGHT QUICK VENOM STING PARRY'),
};
const W = { heavy: { weapon: { id: 'HEAVYW', q: 3 } }, blades: { weapon: { id: 'BLADES', q: 3 } }, dagger: { weapon: { id: 'DAGGER', q: 3 } } };
const cases = [['big', 'heavy', 11.0], ['big', 'blades', 14.4], ['many', 'blades', 12.9], ['many', 'heavy', 12.9], ['poison', 'dagger', 15.7], ['poison', 'heavy', 22.2], ['poison', 'blades', 22.2]];
let bad = 0;
for (const [d, w, want] of cases) {
  const me = { deck: decks[d], hp: 1e9, ...gearStats(W[w]) };
  const r = fight(me, dummy);
  const ok = Math.abs(r.t - want) <= 0.5; if (!ok) bad++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${d.padEnd(6)} ${w.padEnd(6)} ${r.t.toFixed(2)} s (brief ${want})`);
}
console.log(bad ? bad + ' off by more than half a second' : 'all within half a second');
process.exitCode = bad ? 1 : 0;
