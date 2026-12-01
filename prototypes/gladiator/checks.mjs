// node checks.mjs [lobbies per run=40]: runs sim.mjs in parallel (lobby, forced purchases, saving twins)
// and writes checks.json and a readable summary to checks.txt
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
const N = +process.argv[2] || 40;
const runs = [['lobby', N * 2, 1]];
for (const p of ['HEAVYW', 'BLADES', 'DAGGER', 'PLATE', 'PADDED', 'RSTR', 'RSPD', 'RARM', 'RHP']) runs.push([`force:only:${p}`, N, 2]);
runs.push(['force:prio:gear', N, 3], ['force:prio:moves', N, 3], ['force:none', N, 3]);
for (const s of ['big', 'many', 'poison', 'open']) runs.push([`twin:${s}`, N, 4]);
const dir = new URL('./', import.meta.url).pathname;
const res = {};
let next = 0;
const one = () => new Promise((done) => {
  if (next >= runs.length) return done();
  const [mode, n, seed] = runs[next++];
  const ch = spawn('node', ['sim.mjs', mode, String(n), String(seed)], { cwd: dir });
  let s = ''; ch.stdout.on('data', d => (s += d)); ch.stderr.on('data', d => process.stderr.write(d));
  ch.on('close', () => { try { res[mode] = JSON.parse(s); } catch (e) { res[mode] = { error: s.slice(0, 300) }; } process.stderr.write(mode + ' done\n'); one().then(done); });
});
await Promise.all(Array.from({ length: Math.max(1, cpus().length - 2) }, one));
writeFileSync(dir + 'checks.json', JSON.stringify(res));
const mean = (a) => (a && a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN);
const q = (a, p) => { const s = a.slice().sort((x, y) => x - y); return s[Math.floor(p * (s.length - 1))]; };
const share = (a, v) => (a.filter(x => x === v).length / a.length * 100).toFixed(0) + '%';
const L = [];
const lo = res.lobby;
L.push(`LOBBY (${lo.lobbies} lobbies)`);
L.push(`fight length: median ${q(lo.fights, 0.5)} s, 10% ${q(lo.fights, 0.1)}, 90% ${q(lo.fights, 0.9)}; ended in the bleed ${(lo.bleed / lo.fights.length * 100).toFixed(1)}%`);
L.push(`lobby length: mean ${mean(lo.rounds).toFixed(1)} rounds, 10% ${q(lo.rounds, 0.1)}, 90% ${q(lo.rounds, 0.9)}; first fighter out after ${mean(lo.firstOut).toFixed(1)}`);
const tab = (m, title) => { L.push(title); for (const [k, v] of Object.entries(m).sort((a, b) => mean(a[1]) - mean(b[1]))) L.push(`  ${k.padEnd(12)} n=${String(v.length).padStart(4)} place ${mean(v).toFixed(2)}  first ${share(v, 1)}  last ${share(v, 8)}`); };
tab(lo.places, 'places by bot style:'); tab(lo.line, 'places by line (most of the fielded deck at the end):'); tab(lo.weapon, 'places by weapon worn at the end:');
L.push('FORCED (seat 0 is a Reader; 4.5 is average)');
for (const [k, v] of Object.entries(res)) if (k.startsWith('force:')) L.push(`  ${k.padEnd(20)} place ${mean(v.seat0).toFixed(2)}  first ${share(v.seat0, 1)}  last ${share(v.seat0, 8)}`);
L.push('SAVING (seat 0 spends early, seat 1 its twin saves for quality II/III)');
for (const [k, v] of Object.entries(res)) if (k.startsWith('twin:')) { const w = v.seat0.filter((p, i) => p < v.seat1[i]).length; L.push(`  ${k.padEnd(12)} spender ${mean(v.seat0).toFixed(2)}  saver ${mean(v.seat1).toFixed(2)}  spender ahead in ${(w / v.seat0.length * 100).toFixed(0)}%`); }
writeFileSync(dir + 'checks.txt', L.join('\n') + '\n');
console.log(L.join('\n'));
