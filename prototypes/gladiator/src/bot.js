// Gladiator bots: what they build towards (style), how they treat gold (spend early or save for a
// better piece), how they read the lobby (fights against what the others fielded), and how they
// order a deck (hill climbing over orders, Arena's search).
import { MOVES, GEAR, SLOTS, DECK_SIZE, BENCH, REROLL, GEAR_PRICE, sellGearValue } from './data.js';
import { fight, makeRng, fighterOf, fighterOfLast, alive, opponentOf, moveOf, deckMoves, benchMoves, canBuy, buy, sellMove, reroll, canReroll,
  buyGear, gearCost, canBuyGear, priceOf, rankOf, hitDamage, poisonOf, moveTime, gearStats, incomeOf, stageOf } from './engine.js';

// ------------------------------------------------------------------ styles
// like: how much the style wants each move (0..6). gold: 'early' buys gear as soon as it pays;
// 'save' buys gear of quality II or III only and keeps gold for it.
export const STYLES = {
  big: { name: 'Big hits', like: { HEAVY: 5, HAYMAKER: 6, EXEC: 6, WINDUP: 4, QUICK: 3, PARRY: 2 }, gold: 'early' },
  many: { name: 'Many hits', like: { JABS: 5, FLURRY: 6, WHIRL: 6, WINDUP: 3, QUICK: 2, PARRY: 2 }, gold: 'save' },
  poison: { name: 'Poison', like: { STING: 5, VENOM: 6, BLIGHT: 6, WINDUP: 3, QUICK: 3, PARRY: 3 }, gold: 'early' },
  bigpoison: { name: 'Big hits and poison', like: { HEAVY: 4, HAYMAKER: 5, EXEC: 5, VENOM: 4, BLIGHT: 5, STING: 3, WINDUP: 3, QUICK: 2 }, gold: 'save' },
  manypoison: { name: 'Many hits and poison', like: { JABS: 4, FLURRY: 5, WHIRL: 5, STING: 3, VENOM: 4, BLIGHT: 5, WINDUP: 2, PARRY: 2 }, gold: 'early' },
  bigmany: { name: 'Big and many hits', like: { HEAVY: 4, HAYMAKER: 5, EXEC: 5, FLURRY: 4, WHIRL: 5, WINDUP: 3, QUICK: 2 }, gold: 'save' },
  open: { name: 'Reader', like: {}, gold: 'early' },
};
export const BOT_STYLES = ['big', 'many', 'poison', 'bigpoison', 'manypoison', 'bigmany', 'open'];

// ------------------------------------------------------------------ fights as values
// win 1, loss -1, draw 0, plus the Health margin as shares of full Health
export function fightValue(r) { return (r.winner === 0 ? 1 : r.winner === 1 ? -1 : 0) + 0.3 * (Math.max(0, r.hp[0]) / r.max[0] - Math.max(0, r.hp[1]) / r.max[1]); }
export function permute(arr, rng) { const a = arr.slice(); rng.shuffle(a); return a; }
export function sampleOrders(deck, n, rng) {
  const out = [], seen = new Set();
  for (let k = 0; k < n * 4 && out.length < n; k++) {
    const o = permute(deck, rng), key = o.map(c => c.id + c.rank).join(',');
    if (!seen.has(key)) { seen.add(key); out.push(o); }
  }
  return out;
}
// how much one use of a move is worth with this gear (for orders and ranking, not for the fight)
export function strength(c, st) {
  const m = MOVES[c.id];
  if (m.kind === 'hit') return m.hits * hitDamage(c.id, c.rank, st);
  if (m.kind === 'poison') return poisonOf(c.id, c.rank) * 10;
  return 0;
}
// a sensible order: Wind Up before the strongest payload, Quick Feet before the slowest move,
// Parry before the slowest move left; the rest strongest first
export function heuristicOrder(deck, st) {
  const pay = deck.filter(c => MOVES[c.id].kind === 'hit' || MOVES[c.id].kind === 'poison').map(c => ({ c, pre: [] }));
  const ups = deck.filter(c => c.id === 'WINDUP'), qs = deck.filter(c => c.id === 'QUICK'), ps = deck.filter(c => c.id === 'PARRY');
  const groups = pay.length ? pay : [{ c: null, pre: [] }];
  const byStr = groups.slice().sort((a, b) => (b.c ? strength(b.c, st) : 0) - (a.c ? strength(a.c, st) : 0));
  const tm = (g) => (g.c ? moveTime(g.c.id, g.c.rank, 0) : 0);
  const bySlow = groups.slice().sort((a, b) => tm(b) - tm(a));
  ups.forEach((u, k) => byStr[k % byStr.length].pre.push(u));
  qs.forEach((q, k) => bySlow[k % bySlow.length].pre.push(q));
  for (const p of ps) { const g = bySlow.find(g => !g.pre.some(c => c.id === 'QUICK' || c.id === 'PARRY')) || bySlow[0]; g.pre.unshift(p); }
  const out = [];
  for (const g of byStr) { out.push(...g.pre); if (g.c) out.push(g.c); }
  return out;
}
// the obvious placements, as a small bonus so the search keeps them when fights do not care
export function orderSense(order, st) {
  let v = 0; const n = order.length;
  const pay = order.filter(c => MOVES[c.id].kind === 'hit' || MOVES[c.id].kind === 'poison');
  if (!pay.length) return 0;
  const best = Math.max(...pay.map(c => strength(c, st))), slow = Math.max(...order.map(c => moveTime(c.id, c.rank, 0)));
  for (let i = 0; i < n; i++) {
    const c = order[i];
    if (c.id === 'WINDUP') {  // the next payload after it (through Parry and Quick Feet)
      for (let k = 1; k < n; k++) { const d = order[(i + k) % n]; if (MOVES[d.id].kind === 'hit' || MOVES[d.id].kind === 'poison') { if (strength(d, st) >= best - 1e-9) v += 1; break; } if (d.id === 'WINDUP') break; }
    }
    if (c.id === 'QUICK' && moveTime(order[(i + 1) % n].id, order[(i + 1) % n].rank, 0) >= slow - 1e-9) v += 1;
    if (c.id === 'PARRY') { const d = order[(i + 1) % n]; v += moveTime(d.id, d.rank, 0) / slow; }
  }
  return 0.015 * v;
}

// ------------------------------------------------------------------ what a bot plays against
// targets: [{ f, orders, w }] from the next opponent's last fight and the rest of the lobby
const benchCache = new Map();
function benchField(round) {
  if (benchCache.has(round)) return benchCache.get(round);
  const st = stageOf(round);
  const decks = [
    ['HEAVY', 'HEAVY', 'WINDUP', st > 1 ? 'HAYMAKER' : 'PUNCH', 'PUNCH', 'PUNCH'],
    ['JABS', 'JABS', st > 1 ? 'FLURRY' : 'JABS', 'PUNCH', 'PUNCH', 'PARRY'],
    ['STING', 'STING', st > 1 ? 'VENOM' : 'STING', 'PUNCH', 'PUNCH', 'PUNCH'],
  ];
  const gear = round < 3 ? {} : { weapon: { id: 'HEAVYW', q: round < 7 ? 1 : 2 } };
  const out = decks.map(d => fighterOf(d.map(id => ({ id, rank: round > 6 ? 2 : 1 })), gear, round));
  benchCache.set(round, out);
  return out;
}
export function makeTargets(L, P, rng, nOrders = 3) {
  const T = [];
  const add = (f, w, n) => { if (f && f.deck.length) T.push({ f, orders: sampleOrders(f.deck, n, rng), w }); };
  const lastF = (Q) => (Q && Q.last ? fighterOfLast(Q.last, L.round) : null);
  const others = alive(L).filter(Q => Q !== P && Q.last);
  const opp = opponentOf(L, P.seat);
  const oppQ = opp == null ? null : opp >= 0 ? L.players[opp] : L.ghostOf != null ? L.players[L.ghostOf] : null;
  const oppF = lastF(oppQ);
  if (oppF) add(oppF, 0.6, nOrders);
  const rest = rng.shuffle(others.filter(Q => Q !== oppQ)).slice(0, 3);
  for (const Q of rest) add(lastF(Q), 0.4 / Math.max(1, rest.length), 2);
  if (!oppF && !rest.length) for (const f of benchField(L.round)) add(f, 1, 2);
  const W = T.reduce((a, t) => a + t.w, 0);
  for (const t of T) t.w /= W;
  return T;
}
export function evalDeck(order, gear, T, round, style) {
  const me = fighterOf(order, gear, round);
  let v = 0;
  for (const t of T) { let s = 0; for (const o of t.orders) s += fightValue(fight(me, { ...t.f, deck: o })); v += t.w * s / t.orders.length; }
  return v + leaning(order, style) + orderSense(order, gearStats(gear));
}
export function leaning(order, style) {
  const st = STYLES[style]; if (!st) return 0;
  let a = 0; for (const c of order) a += (st.like[c.id] || 0) / 6;
  return 0.25 * a / order.length;
}
// hill climb on an order: move one move to another place
export function climb(order, val, maxPasses = 4) {
  let cur = order.slice(), curV = val(cur);
  for (let pass = 0; pass < maxPasses; pass++) {
    let improved = false;
    for (let i = 0; i < cur.length; i++) for (let j = 0; j < cur.length; j++) {
      if (i === j || (cur[i].id === cur[j].id && cur[i].rank === cur[j].rank)) continue;
      const o = cur.slice(); const [c] = o.splice(i, 1); o.splice(j, 0, c);
      const v = val(o); if (v > curV + 1e-9) { cur = o; curV = v; improved = true; }
    }
    if (!improved) break;
  }
  return { order: cur, v: curV };
}

// ------------------------------------------------------------------ a bot's whole shop phase
// cfg: { style, gold: 'early' | 'save', effort, prio: 'gear' | 'moves', only: { slot: piece id } }
export function botTurn(L, seat, cfg = {}, rngSeed = 1) {
  const P = L.players[seat], rng = makeRng(rngSeed ^ (L.round * 1013 + seat * 7));
  const style = cfg.style || P.style, goldWay = cfg.gold || (STYLES[style] || STYLES.open).gold;
  const effort = cfg.effort || 1;
  const T = makeTargets(L, P, rng, effort > 1 ? 4 : 3);
  const val = (order, gear = P.gear) => evalDeck(order, gear, T, L.round, style);
  const plain = (d) => d.map(c => ({ id: c.id, rank: c.rank, uid: c.uid }));
  const income = incomeOf(L.round + 1, true) - 1;
  const minQ = goldWay === 'save' ? 2 : 1;
  const log = [];
  let cur = { order: plain(deckMoves(P)) }; cur.v = val(cur.order);

  // all gear options: gain if worn now with the current deck
  const gearOpts = () => {
    const out = [];
    for (const id of Object.keys(GEAR)) for (let q = 1; q <= 3; q++) {
      const slot = GEAR[id].slot, old = P.gear[slot];
      if (old && old.id === id && old.q >= q) continue;
      if (cfg.only && cfg.only[slot] && cfg.only[slot] !== id) continue;     // checks: this slot takes only this piece
      const g = { ...P.gear, [slot]: { id, q } };
      out.push({ t: 'gear', id, q, cost: gearCost(P, id, q), gain: val(cur.order, g) - cur.v });
    }
    return out;
  };
  // the piece it saves for: the best gain for the gold it costs, of the qualities its way allows
  const pickGoal = (opts) => {
    const ok = opts.filter(o => o.q >= minQ && o.gain > 0.02);
    ok.sort((a, b) => (b.gain - 0.006 * b.cost) - (a.gain - 0.006 * a.cost));
    return ok[0] || null;
  };
  // the best way to take a bought move: into each deck slot or onto the bench
  const placeOpts = (id, i) => {
    const own = P.owned.find(c => c.id === id);
    if (own) {
      if (own.n >= 4) return [];
      const n = own.n + 1, rk = rankOf(n), inDeck = cur.order.some(c => c.uid === own.uid);
      const o = cur.order.map(c => (c.uid === own.uid ? { ...c, rank: rk } : c));
      const gain = (inDeck ? val(o) - cur.v : 0) + (rk > rankOf(own.n) ? 0.03 : 0.012);
      return [{ t: 'buy', i, id, to: undefined, order: o, gain, price: priceOf(id), rankUp: rk > rankOf(own.n) }];
    }
    const out = [];
    for (let k = 0; k < DECK_SIZE; k++) {
      const old = cur.order[k];
      const room = !old.uid || P.bench.length < BENCH;
      const o = cur.order.slice(); o[k] = { id, rank: 1, uid: -1 };
      out.push({ t: 'buy', i, id, to: { zone: 'deck', at: k }, sellOld: room ? null : old.uid, order: o, gain: val(o) - cur.v - (room ? 0 : 0.02 + 0.015 * moveOf(P, old.uid).paid), price: priceOf(id) });
    }
    if (P.bench.length < BENCH) out.push({ t: 'buy', i, id, to: { zone: 'bench' }, order: cur.order, gain: 0.004, price: priceOf(id) });
    return out;
  };
  let goal = null, spent = 0;
  const MOVE_BUDGET = 4;
  for (let step = 0; step < 20; step++) {
    const gopts = gearOpts();
    goal = pickGoal(gopts);
    const opts = [];
    // a saver buys quality II or III, or swaps a piece for another of its quality at little cost
    for (const o of gopts) if (o.cost <= P.gold && (o.q >= minQ || o.cost <= 5) && o.gain > 0.01) opts.push({ ...o, price: o.cost });
    P.shop.forEach((id, i) => { if (id && P.gold >= priceOf(id)) for (const o of placeOpts(id, i)) opts.push(o); });
    // checks: a lean towards gear first or moves first
    if (cfg.prio) for (const o of opts) if ((o.t === 'gear') === (cfg.prio === 'gear')) o.gain += 0.1;
    // the gold it may spend on moves: all of it; a saver with a piece in view spends at most
    // MOVE_BUDGET of each round's gold on moves until the piece is bought
    let spare = P.gold;
    if (goldWay === 'save' && goal && goal.cost > P.gold) spare = Math.min(P.gold, Math.max(0, MOVE_BUDGET - spent));
    // a copy that completes a rank comes first
    const score = (o) => o.gain - 0.008 * o.price + (o.rankUp ? 1 : 0);
    opts.sort((a, b) => score(b) - score(a));
    const top = opts.find(o => o.gain > 0.008 && (o.t === 'gear' || o.rankUp || o.price <= spare));
    if (top) { apply(top); continue; }
    // nothing worth it: reroll from spare gold, a few times
    if (canReroll(L, P) && spare >= REROLL + 2 && P.rerolls < 2 + (effort > 1 ? 1 : 0)) { reroll(L, P); spent += REROLL; log.push('reroll'); continue; }
    break;
  }
  function apply(o) {
    if (o.t === 'gear') { buyGear(P, o.id, o.q); log.push(`gear ${o.id} ${o.q}`); }
    else {
      if (o.sellOld) { sellMove(L, P, o.sellOld); log.push('sell'); }
      const c = buy(L, P, o.i, o.to); log.push('buy ' + o.id); spent += o.price;
      if (!c) return;
    }
    cur = { order: plain(deckMoves(P)) }; cur.v = val(cur.order);
  }
  P.goal = goal && goal.cost > P.gold ? { id: goal.id, q: goal.q } : null;
  // fielding: bench moves into deck slots where they help; never a Punch while a bought move waits
  for (let pass = 0; pass < 2; pass++) for (const b of benchMoves(P)) {
    let best = null, bestV = cur.v + 0.003;
    for (let k = 0; k < DECK_SIZE; k++) { const o = cur.order.slice(); o[k] = plain([b])[0]; const v = val(o); if (v > bestV) { best = k; bestV = v; } }
    if (best != null) { swapIn(b.uid, best); }
  }
  for (const b of benchMoves(P)) {
    const k = P.deck.indexOf(0); if (k < 0) break;
    swapIn(b.uid, k);
  }
  function swapIn(uid, k) {
    const old = P.deck[k]; P.deck[k] = uid; P.bench = P.bench.filter(u => u !== uid); if (old) P.bench.push(old);
    cur = { order: plain(deckMoves(P)) }; cur.v = val(cur.order);
  }
  // the final order: from the current one and from the obvious one
  const st = gearStats(P.gear);
  let fin = climb(cur.order, val, effort > 1 ? 5 : 3);
  const h = climb(heuristicOrder(cur.order, st), val, effort > 1 ? 5 : 3);
  if (h.v > fin.v) fin = h;
  P.deck = fin.order.map(c => c.uid);
  return log;
}
