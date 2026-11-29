// node sim.mjs fight [pairs=200] [seed=1]   the attack on the fight
// node sim.mjs lobby [lobbies=60] [seed=1]  the attack on the lobby (see lobby section)
// Writes its numbers into report.json under the mode's key, keeping the other keys.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { CARDS, SOLD, fight, makeRng, HEALTH, TPS } from './src/engine.js';
import { STYLES, fighterOf, sampleOrders, searchOrder, scoreOrder, permute } from './src/bot.js';

const mode = isMainThread ? process.argv[2] || 'fight' : 'worker';
const out = new URL('./report.json', import.meta.url);
const save = (key, val) => { const r = existsSync(out) ? JSON.parse(readFileSync(out, 'utf8')) : {}; r[key] = val; writeFileSync(out, JSON.stringify(r, null, 1)); };
const mean = (a) => a.reduce((x, y) => x + y, 0) / (a.length || 1);
const pct = (x) => Math.round(x * 1000) / 10;

// a realistic late-game deck: a style's cards, some merged, some improvements bought
export function genFighter(styleKey, rng, level = 1) {
  const st = STYLES[styleKey];
  const size = st.size[0] + rng.int(st.size[1] - st.size[0] + 1);
  const like = Object.keys(st.like).length ? st.like : Object.fromEntries(SOLD.map(id => [id, 1]));
  const pool = []; for (const [id, w] of Object.entries(like)) for (let i = 0; i < w; i++) pool.push(id);
  const deck = [], count = {};
  while (deck.length < size) {
    const id = rng() < 0.25 ? rng.pick(SOLD) : rng.pick(pool);
    if ((count[id] || 0) >= 2) continue;
    count[id] = (count[id] || 0) + 1;
    deck.push({ id, star: rng() < 0.2 * level });
  }
  const stats = { hp: 0, spd: 0, str: 0, arm: 0 };
  const sw = Object.keys(st.stats).length ? st.stats : { hp: 1, spd: 1, str: 1, arm: 1 };
  const spool = []; for (const [k, w] of Object.entries(sw)) for (let i = 0; i < w; i++) spool.push(k);
  const pts = rng.int(4 * level + 1);
  for (let i = 0; i < pts; i++) { const k = rng() < 0.25 ? rng.pick(['hp', 'spd', 'str', 'arm']) : rng.pick(spool); stats[k] += k === 'hp' ? 10 : 1; }
  return { style: styleKey, deck, f: fighterOf(stats, deck), stats };
}

function attackFight(nPairs, seed) {
  const rng = makeRng(seed), styles = Object.keys(STYLES);
  const rows = [], ends = { n: 0, sd: 0, draw: 0, t: [] };
  for (let k = 0; k < nPairs; k++) {
    const A = genFighter(rng.pick(styles), rng), B = genFighter(rng.pick(styles), rng);
    const train = sampleOrders(B.deck, 16, rng), test = sampleOrders(B.deck, 24, rng);
    const best = searchOrder(A.deck, A.f, train, B.f, rng, { starts: 3 }).order;
    const res = (o, h) => fight({ ...A.f, deck: o }, { ...B.f, deck: h });
    const win = (r) => (r.winner === 0 ? 1 : r.winner === -1 ? 0.5 : 0);
    // random orders of A
    const rands = sampleOrders(A.deck, 24, rng);
    const randWin = rands.map(o => mean(test.map(h => win(res(o, h)))));
    const bestWin = mean(test.map(h => win(res(best, h))));
    // the worst order: hill-climb downwards by searching against him as if I were him
    const worst = rands[randWin.indexOf(Math.min(...randWin))];
    const worstWin = Math.min(...randWin);
    // the oracle: knowing his exact order, the best answer to it
    const oracle = mean(test.slice(0, 8).map(h => win(res(searchOrder(A.deck, A.f, [h], B.f, rng, { starts: 1, start: best }).order, h))));
    const bestOn8 = mean(test.slice(0, 8).map(h => win(res(best, h))));
    // flips: same opponent order, my best order against a typical one / a bad one
    let flipTyp = 0, flipBad = 0, n = 0;
    for (const h of test) {
      const wb = res(best, h).winner;
      for (const o of rands.slice(0, 6)) { flipTyp += res(o, h).winner !== wb ? 1 : 0; n++; }
      flipBad += res(worst, h).winner !== wb ? 1 : 0;
    }
    // fight lengths and endings (best against his orders); was the loser ahead at half time?
    for (const h of test) {
      const r = res(best, h); ends.n++; if (r.sd) ends.sd++; if (r.winner === -1) ends.draw++; ends.t.push(r.t / TPS);
      if (r.winner >= 0) {
        const lg = fight({ ...A.f, deck: best }, { ...B.f, deck: h }, true).log, half = r.t / 2;
        let hp = [A.f.hp, B.f.hp], swaps = 0, lead = 0, atHalf = null;
        for (const e of lg) {
          if (e.e === 'dmg' || e.e === 'heal') hp[e.side] = e.hp; else if (e.e === 'bleed') hp = e.hp.slice(); else continue;
          if (atHalf === null && e.t >= half) atHalf = Math.sign(hp[0] / A.f.hp - hp[1] / B.f.hp);
          const l = Math.sign(hp[0] / A.f.hp - hp[1] / B.f.hp); if (l && lead && l !== lead) swaps++; if (l) lead = l;
        }
        ends.decided = (ends.decided || 0) + 1;
        if (atHalf === (r.winner === 0 ? -1 : 1)) ends.loserAheadAtHalf = (ends.loserAheadAtHalf || 0) + 1;
        ends.swaps = (ends.swaps || 0) + swaps;
      }
    }
    // does the best order depend on the opponent? my best order against B, used against another deck C
    const Cf = genFighter(rng.pick(styles), rng), trainC = sampleOrders(Cf.deck, 16, rng), testC = sampleOrders(Cf.deck, 16, rng);
    const bestC = searchOrder(A.deck, A.f, trainC, Cf.f, rng, { starts: 3 }).order;
    const winC = (o) => mean(testC.map(h => win(fight({ ...A.f, deck: o }, { ...Cf.f, deck: h }))));
    const transfer = { own: winC(bestC), borrowed: winC(best), rand: mean(rands.slice(0, 8).map(winC)) };
    const contested = Math.max(...randWin, bestWin) > 0 && Math.min(...randWin) < 1;
    rows.push({ a: A.style, b: B.style, sizeA: A.deck.length, sizeB: B.deck.length, bestWin, randWin: mean(randWin), worstWin, oracle, bestOn8, flipTyp: flipTyp / n, flipBad: flipBad / test.length, contested, transfer });
  }
  const C = rows.filter(r => r.contested);
  ends.t.sort((x, y) => x - y);
  const q = (p) => ends.t[Math.floor(p * (ends.t.length - 1))];
  const sum = {
    pairs: rows.length, contested: C.length,
    winBestOrder: pct(mean(C.map(r => r.bestWin))), winRandomOrder: pct(mean(C.map(r => r.randWin))), winWorstOfRandom: pct(mean(C.map(r => r.worstWin))),
    winKnowingHisOrder: pct(mean(C.map(r => r.oracle))), winBestOrderSame8: pct(mean(C.map(r => r.bestOn8))),
    flipBestVsTypical: pct(mean(C.map(r => r.flipTyp))), flipBestVsBad: pct(mean(C.map(r => r.flipBad))),
    pairsWhereBestBeatsTypicalBy25: pct(mean(C.map(r => (r.bestWin - r.randWin >= 0.25 ? 1 : 0)))),
    orderForOtherOpponent: (() => { const T = rows.map(r => r.transfer).filter(x => x.own > x.rand + 0.1); return { pairs: T.length, bestForHim: pct(mean(T.map(x => x.own))), bestForSomeoneElse: pct(mean(T.map(x => x.borrowed))), random: pct(mean(T.map(x => x.rand))) }; })(),
    fightSeconds: { p10: q(0.1), median: q(0.5), p90: q(0.9), max: ends.t[ends.t.length - 1] },
    endedInBleed: pct(ends.sd / ends.n), draws: pct(ends.draw / ends.n),
    loserAheadAtHalfTime: pct((ends.loserAheadAtHalf || 0) / ends.decided), leadChangesPerFight: Math.round((ends.swaps || 0) / ends.decided * 100) / 100,
    bySize: ['small', 'mid', 'large'].map((nm, i) => { const R = C.filter(r => (r.sizeA <= 5 ? 0 : r.sizeA <= 7 ? 1 : 2) === i); return { size: nm, n: R.length, best: pct(mean(R.map(r => r.bestWin))), random: pct(mean(R.map(r => r.randWin))), oracle: pct(mean(R.map(r => r.oracle))) }; }),
  };
  return sum;
}

if (mode === 'fight') {
  const t0 = Date.now();
  const sum = attackFight(+process.argv[3] || 200, +process.argv[4] || 1);
  sum.ms = Date.now() - t0;
  console.log(JSON.stringify(sum, null, 1));
  if (!process.argv[5]) save('fight', sum);
}

// thin decks of one card (and its natural partner) against a field of varied fighters
if (mode === 'thin') {
  const rng = makeRng(+process.argv[3] || 5), styles = Object.keys(STYLES);
  const field = Array.from({ length: 80 }, () => genFighter(rng.pick(styles), rng));
  const rows = [];
  const test = (name, deck, stats = {}) => {
    const me = fighterOf(stats, deck); let w = 0;
    for (const B of field) {
      const train = sampleOrders(B.deck, 6, rng);
      const mine = searchOrder(deck, me, train, B.f, rng, { starts: 1 }).order;
      // he answers my deck too (he knows my cards)
      const his = searchOrder(B.deck, B.f, sampleOrders(deck, 6, rng), me, rng, { starts: 1 }).order;
      const r = fight({ ...me, deck: mine }, { ...B.f, deck: his }); w += r.winner === 0 ? 1 : r.winner === -1 ? 0.5 : 0;
    }
    rows.push([name, pct(w / field.length)]);
  };
  for (const id of SOLD) { test(id + ' x3', [0, 1, 2].map(() => ({ id }))); test(id + '* x3', [0, 1, 2].map(() => ({ id, star: true }))); }
  test('WINDUP*+HAYMAKER* x3', [{ id: 'WINDUP', star: true }, { id: 'HAYMAKER', star: true }, { id: 'HAYMAKER', star: true }, { id: 'WINDUP', star: true }]);
  // a styled deck of the field, as the reference
  for (let i = 0; i < 6; i++) { const A = genFighter(styles[i], rng); test('styled ' + styles[i] + ' ' + A.deck.length, A.deck, A.stats); }
  rows.sort((a, b) => b[1] - a[1]);
  console.log(rows.map(r => r.join(' ')).join('\n'));
  save('thin', rows);
}

// ------------------------------------------------------------------ the lobby
import { newLobby, alive, resolveRound, startRound, deckCards } from './src/engine.js';
import { botTurn } from './src/bot.js';
export function playLobby(seed, cfgs, { maxRounds = 40, onRound } = {}) {
  const L = newLobby(seed, cfgs.map(c => c.style), -1);
  const t0 = performance.now(); let botMs = 0, turns = 0;
  while (!L.over && L.round <= maxRounds) {
    for (const P of alive(L)) { const t = performance.now(); botTurn(L, P.seat, cfgs[P.seat], seed * 31 + P.seat); botMs += performance.now() - t; turns++; }
    const res = resolveRound(L);
    if (onRound) onRound(L, res);
    if (!L.over) startRound(L);
  }
  return { L, ms: performance.now() - t0, msPerTurn: botMs / turns };
}
if (mode === 'one') {
  const styles = ['heavy', 'flurry', 'guard', 'trick', 'tempo', 'big', 'open', 'open'];
  const { L, ms, msPerTurn } = playLobby(+process.argv[3] || 1, styles.map(s => ({ style: s, scout: 'opp' })), {
    onRound: (L, res) => console.log(`r${L.round} ` + res.map(r => `${r.a}v${r.b < 0 ? 'g' : r.b}:${r.winner}(${r.hp.join('/')},${(r.t / 20).toFixed(0)}s)`).join(' ') + ' | life ' + L.players.map(p => p.life).join(' ')),
  });
  for (const P of L.players) console.log(P.seat, P.style, 'place', P.place, 'stats', JSON.stringify(P.stats), deckCards(P).map(c => c.id + (c.star ? '*' : '')).join(' '));
  console.log('ms', Math.round(ms), 'per bot turn', msPerTurn.toFixed(1));
}

// node sim.mjs lobby [lobbies] [workers]: many bot lobbies, in workers; each lobby is one job
const STY = ['heavy', 'flurry', 'guard', 'trick', 'tempo', 'big', 'open', 'open'];
function lobbyJob(job) {
  const { seed, cfgs } = job;
  const rows = [], perRound = [], flips = { n: 0, flip: 0 }, ends = { n: 0, sd: 0, t: [] };
  const frng = makeRng(seed * 977);
  const { L, msPerTurn } = playLobby(seed, cfgs, {
    onRound: (L, res) => {
      for (const r of res) {
        ends.n++; if (r.sd) ends.sd++; ends.t.push(r.t / TPS);
        // does order matter in this real fight? the same cards in random orders, against his real order
        if (L.round >= 5 && r.b >= 0 && flips.n < 400) {
          for (let k = 0; k < 4; k++) { const o = permute(r.fa.deck, frng); const w = fight({ ...r.fa, deck: o }, r.fb).winner; flips.n++; if (w !== r.winner) flips.flip++; }
        }
      }
      perRound.push(L.players.map(P => ({ life: P.life, out: P.out, deck: P.out && P.last && P.last.round < L.round ? null : P.last ? P.last.deck.map(c => c.id + (c.star ? '*' : '')) : null, stats: { ...P.stats }, won: P.results.at(-1)?.won })));
    },
  });
  const d7 = perRound[6] ? perRound[6].map(x => (x.deck ? x.deck.length : null)) : [];
  for (const P of L.players) rows.push({ d7: d7[P.seat] ?? null, seat: P.seat, cfg: cfgs[P.seat], place: P.place, early: P.results.slice(0, 3).reduce((a, r) => a + r.won, 0), stats: P.stats, deck: P.last ? P.last.deck.map(c => c.id + (c.star ? '*' : '')) : [], rounds: P.results.length });
  return { seed, rounds: L.round, rows, flips, ends, msPerTurn, perRound };
}
if (!isMainThread && workerData && workerData.lobby) {
  parentPort.on('message', (job) => parentPort.postMessage(lobbyJob(job)));
}
async function runJobs(jobs, nW) {
  const out = []; let next = 0;
  await Promise.all(Array.from({ length: nW }, () => new Promise((res) => {
    const w = new Worker(new URL(import.meta.url), { workerData: { lobby: true }, argv: ['worker'] });
    const feed = () => { if (next >= jobs.length) { w.terminate(); res(); return; } w.postMessage(jobs[next++]); };
    w.on('message', (m) => { out.push(m); if (out.length % 10 === 0) console.error(`${out.length}/${jobs.length}`); feed(); });
    w.on('error', (e) => { console.error(e); res(); });
    feed();
  })));
  return out;
}
if (mode === 'lobby' && isMainThread) {
  const N = +process.argv[3] || 60, nW = +process.argv[4] || 6, t0 = Date.now();
  const jobs = [];
  // A: every bot scouts its next opponent (the real lobby). B: half scout, half are blind. C: half scout, half read the lobby only.
  // D: forced builds against the real lobby: one seat always buys Speed / Health / Strength / Armor first, or fields the thinnest deck.
  for (let i = 0; i < N; i++) {
    const seed = 1000 + i, rng = makeRng(seed);
    const half = rng.shuffle([0, 1, 2, 3, 4, 5, 6, 7]).slice(0, 4);
    jobs.push({ set: 'A', seed, cfgs: STY.map(s => ({ style: s, scout: 'opp' })) });
    jobs.push({ set: 'B', seed: seed + 5000, cfgs: STY.map((s, k) => ({ style: s, scout: half.includes(k) ? 'opp' : 'blind' })) });
    jobs.push({ set: 'C', seed: seed + 9000, cfgs: STY.map((s, k) => ({ style: s, scout: half.includes(k) ? 'opp' : 'lobby' })) });
    // F: half the lobby fields at most 5 cards, half at least 9 (same styles): is one size simply right?
    jobs.push({ set: 'F', seed: seed + 21000, cfgs: STY.map((s, k) => (half.includes(k) ? { style: s, scout: 'opp', maxSize: 5 } : { style: s, scout: 'opp', minSize: 9 })) });
    // E: half read the opponent for everything, half only for the order (buy and field by the lobby)
    jobs.push({ set: 'E', seed: seed + 17000, cfgs: STY.map((s, k) => ({ style: s, scout: 'opp', orderOnly: !half.includes(k) })) });
    const forced = ['spd', 'hp', 'str', 'arm', 'thin'][i % 5], seat = rng.int(8);
    jobs.push({ set: 'D', forced, seed: seed + 13000, cfgs: STY.map((s, k) => (k === seat ? (forced === 'thin' ? { style: 'thin', scout: 'opp' } : { style: s, scout: 'opp', force: forced }) : { style: s, scout: 'opp' })) });
  }
  const only = process.env.SETS ? process.env.SETS.split(',') : null;
  const res = await runJobs(only ? jobs.filter(j => only.includes(j.set)) : jobs, nW);
  for (const r of res) r.set = jobs.find(j => j.seed === r.seed).set, r.forced = jobs.find(j => j.seed === r.seed).forced;
  const A = res.filter(r => r.set === 'A'), rowsA = A.flatMap(r => r.rows);
  const avg = (rows) => Math.round(mean(rows.map(r => r.place)) * 100) / 100;
  const sum = { lobbies: res.length, ms: Date.now() - t0 };
  if (!A.length) { console.log(JSON.stringify(Object.fromEntries(['B', 'C', 'E', 'D', 'F'].map(k => [k, avgSet(k)])), null, 1)); process.exit(0); }
  function avgSet(k) { const R = res.filter(r => r.set === k).flatMap(r => r.rows); if (!R.length) return null; const g = {}; for (const r of R) { const key = JSON.stringify({ max: r.cfg.maxSize || null, min: r.cfg.minSize || null, scout: r.cfg.scout, orderOnly: !!r.cfg.orderOnly, force: r.cfg.force || null, thin: r.cfg.style === 'thin' }); (g[key] ||= []).push(r.place); } return Object.fromEntries(Object.entries(g).map(([q, p]) => [q, { place: Math.round(mean(p) * 100) / 100, n: p.length }])); }
  sum.rounds = { mean: Math.round(mean(A.map(r => r.rounds)) * 10) / 10, min: Math.min(...A.map(r => r.rounds)), max: Math.max(...A.map(r => r.rounds)) };
  sum.msPerBotTurn = Math.round(mean(res.map(r => r.msPerTurn)));
  // by style
  sum.placeByStyle = Object.fromEntries([...new Set(STY)].map(s => [s, avg(rowsA.filter(r => r.cfg.style === s))]));
  // scouting
  const B = res.filter(r => r.set === 'B').flatMap(r => r.rows), C = res.filter(r => r.set === 'C').flatMap(r => r.rows);
  sum.scouting = {
    opponentReaderVsBlind: { reader: avg(B.filter(r => r.cfg.scout === 'opp')), blind: avg(B.filter(r => r.cfg.scout === 'blind')), n: B.length },
    opponentReaderVsLobbyReader: { reader: avg(C.filter(r => r.cfg.scout === 'opp')), lobbyOnly: avg(C.filter(r => r.cfg.scout === 'lobby')), n: C.length },
    thinVsWide: (() => { const F = res.filter(r => r.set === 'F').flatMap(r => r.rows); return { atMost5: avg(F.filter(r => r.cfg.maxSize)), atLeast9: avg(F.filter(r => r.cfg.minSize)), n: F.length }; })(),
    readForBuyingAndOrderVsOrderOnly: (() => { const E = res.filter(r => r.set === 'E').flatMap(r => r.rows); return { everything: avg(E.filter(r => !r.cfg.orderOnly)), orderOnly: avg(E.filter(r => r.cfg.orderOnly)), n: E.length }; })(),
  };
  // forced builds
  const D = res.filter(r => r.set === 'D');
  sum.forced = Object.fromEntries(['spd', 'hp', 'str', 'arm', 'thin'].map(f => { const rr = D.filter(r => r.forced === f).flatMap(r => r.rows.filter(x => x.cfg.force === f || (f === 'thin' && x.cfg.style === 'thin'))); return [f, { place: avg(rr), n: rr.length }]; }));
  // runaway: place by wins in the first three rounds
  sum.runaway = [0, 0.5, 1, 1.5, 2, 2.5, 3].map(w => { const rr = rowsA.filter(r => r.early === w); return rr.length ? { earlyWins: w, n: rr.length, place: avg(rr), wonLobby: pct(rr.filter(r => r.place === 1).length / rr.length) } : null; }).filter(Boolean);
  // cards: average place of fighters who fielded the card in their last fight, and how often it was fielded
  const cardRows = {};
  for (const r of rowsA) for (const id of new Set(r.deck.map(x => x.replace('*', '')))) (cardRows[id] ||= []).push(r.place);
  sum.cards = Object.entries(cardRows).map(([id, p]) => ({ id, fielded: p.length, place: Math.round(mean(p) * 100) / 100 })).sort((a, b) => a.place - b.place);
  // stats of the top four vs the bottom four
  sum.statsTop4 = Object.fromEntries(['hp', 'spd', 'str', 'arm'].map(k => [k, Math.round(mean(rowsA.filter(r => r.place <= 4).map(r => r.stats[k])) * 10) / 10]));
  sum.statsBottom4 = Object.fromEntries(['hp', 'spd', 'str', 'arm'].map(k => [k, Math.round(mean(rowsA.filter(r => r.place > 4).map(r => r.stats[k])) * 10) / 10]));
  sum.deckSizeByStyle = Object.fromEntries([...new Set(STY)].map(st => [st, Math.round(mean(rowsA.filter(r => r.cfg.style === st).map(r => r.deck.length)) * 10) / 10]));
  sum.placeByDeckSize = [[3, 5], [6, 7], [8, 9], [10, 10]].map(([a, b]) => { const rr = rowsA.filter(r => r.deck.length >= a && r.deck.length <= b); return { size: a + '-' + b, n: rr.length, place: avg(rr) }; });
  sum.placeByDeckSizeAtRound7 = [[3, 5], [6, 7], [8, 9], [10, 10]].map(([a, b]) => { const rr = rowsA.filter(r => r.d7 != null && r.d7 >= a && r.d7 <= b); return { size: a + '-' + b, n: rr.length, place: avg(rr) }; });
  sum.deckSizeTop4 = Math.round(mean(rowsA.filter(r => r.place <= 4).map(r => r.deck.length)) * 10) / 10;
  sum.deckSizeBottom4 = Math.round(mean(rowsA.filter(r => r.place > 4).map(r => r.deck.length)) * 10) / 10;
  // fights in lobbies
  const all = res.reduce((a, r) => ({ n: a.n + r.ends.n, sd: a.sd + r.ends.sd, fn: a.fn + r.flips.n, ff: a.ff + r.flips.flip, t: a.t.concat(r.ends.t) }), { n: 0, sd: 0, fn: 0, ff: 0, t: [] });
  all.t.sort((x, y) => x - y);
  sum.lobbyFights = { n: all.n, endedInBleed: pct(all.sd / all.n), seconds: { p10: all.t[Math.floor(all.t.length * 0.1)], median: all.t[Math.floor(all.t.length / 2)], p90: all.t[Math.floor(all.t.length * 0.9)] }, randomOrderFlipsWinner: pct(all.ff / all.fn) };
  console.log(JSON.stringify(sum, null, 1));
  if (!process.argv[5]) save('lobby', sum);
}
