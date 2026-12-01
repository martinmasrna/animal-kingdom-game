// node checks.mjs [lobbies per process=10] [processes=6]: runs sim.mjs in parallel and writes checks.json
// and a readable summary to checks.txt: fight lengths through a lobby, the share ended by the bleed,
// places by style, and what the Reader bought (nothing should be always or never bought).
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { MOVES, GEAR, STAT_KEYS, SOLD } from './src/data.js';
const N = +process.argv[2] || 10, J = +process.argv[3] || 6;
const dir = new URL('./', import.meta.url).pathname;
const one = (seed) => new Promise((done) => {
  const ch = spawn('node', ['sim.mjs', String(N), String(seed)], { cwd: dir });
  let s = ''; ch.stdout.on('data', d => (s += d)); ch.stderr.on('data', d => process.stderr.write(d));
  ch.on('close', () => { try { done(JSON.parse(s)); } catch (e) { done({ error: s.slice(0, 300) }); } });
});
const parts = await Promise.all(Array.from({ length: J }, (_, k) => one(k + 1)));
const all = { fights: [], rounds: [], places: {}, reader: [], readerN: [] };
for (const p of parts) { if (p.error) { console.log('sim error', p.error); continue; } all.fights.push(...p.fights); all.rounds.push(...p.rounds); all.reader.push(...p.reader); all.readerN.push(...p.readerN); for (const [k, v] of Object.entries(p.places)) (all.places[k] ||= []).push(...v); }
writeFileSync(dir + 'checks.json', JSON.stringify(all));
const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN);
const q = (a, p) => { const s = a.slice().sort((x, y) => x - y); return s[Math.floor(p * (s.length - 1))]; };
const L = [];
L.push(`${all.rounds.length} lobbies, ${all.fights.length} fights`);
L.push(`lobby length: median ${q(all.rounds, 0.5)} rounds (10% ${q(all.rounds, 0.1)}, 90% ${q(all.rounds, 0.9)})`);
L.push(`fights ended by the bleed: ${(all.fights.filter(f => f[2]).length / all.fights.length * 100).toFixed(1)}%; longest ${Math.max(...all.fights.map(f => f[1]))} s`);
L.push('fight length by round: median (10%-90%), bleed share');
const maxR = Math.max(...all.fights.map(f => f[0]));
for (let r = 1; r <= maxR; r++) { const f = all.fights.filter(x => x[0] === r); if (f.length < 4) continue; const t = f.map(x => x[1]); L.push(`  round ${String(r).padStart(2)}  n=${String(f.length).padStart(4)}  ${q(t, 0.5).toFixed(1).padStart(5)} s (${q(t, 0.1).toFixed(1)}-${q(t, 0.9).toFixed(1)})  bleed ${(f.filter(x => x[2]).length / f.length * 100).toFixed(0)}%`); }
L.push('places by style (4.5 is average):');
for (const [k, v] of Object.entries(all.places).sort((a, b) => mean(a[1]) - mean(b[1]))) L.push(`  ${k.padEnd(7)} ${mean(v).toFixed(2)}  first ${(v.filter(x => x === 1).length / v.length * 100).toFixed(0)}%`);
L.push(`the Reader: share of its lobbies (${all.reader.length}) in which it bought each thing, and how many it bought per lobby`);
const flag = (x) => (x >= 0.98 ? '  ALWAYS' : x === 0 ? '  NEVER' : '');
const share = (k) => all.reader.filter(s => s.includes(k)).length / all.reader.length;
const per = (k) => '  ' + (all.readerN.reduce((a, c) => a + (c[k] || 0), 0) / all.readerN.length).toFixed(1).padStart(4) + ' each';
for (const id of SOLD) L.push(`  ${MOVES[id].name.padEnd(13)} ${(share(id) * 100).toFixed(0).padStart(3)}%${per(id)}${flag(share(id))}`);
for (const k of STAT_KEYS) L.push(`  step ${k.padEnd(8)} ${(share(k) * 100).toFixed(0).padStart(3)}%${per(k)}${flag(share(k))}`);
for (const g of Object.keys(GEAR)) L.push(`  ${GEAR[g].name.padEnd(13)} ${(share(g) * 100).toFixed(0).padStart(3)}%${per(g)}${flag(share(g))}`);
writeFileSync(dir + 'checks.txt', L.join('\n') + '\n');
console.log(L.join('\n'));
