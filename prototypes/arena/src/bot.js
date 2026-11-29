// Arena bots: what they build towards (styles), how they order a deck (search over orders against
// what they know of the opponent), and how they shop and field (fieldDeck, shopTurn).
import { CARDS, SOLD, fight, makeRng, DECK_MIN, DECK_MAX, BENCH, STATS, statPrice, REROLL, HEALTH,
  alive, opponentOf, cardOf, deckCards, benchCards, canBuy, buy, sell, canSell, reroll, canReroll, buyStat, canBuyStat, setDeck, deckOk, priceOf, tierWeights } from './engine.js';

// ------------------------------------------------------------------ fighter from a player
export const fighterOf = (stats, deck) => ({ deck, hp: HEALTH + (stats.hp || 0), spd: stats.spd || 0, str: stats.str || 0, arm: stats.arm || 0 });

// value of a fight for side 0: win 1, loss -1, draw 0, plus a little for the Health margin
export function fightValue(r) { return (r.winner === 0 ? 1 : r.winner === 1 ? -1 : 0) + 0.004 * (r.hp[0] - r.hp[1]); }

export function permute(arr, rng) { const a = arr.slice(); rng.shuffle(a); return a; }
// distinct orders of his deck to test against (orders of a multiset; duplicates removed)
export function sampleOrders(deck, n, rng) {
  const out = [], seen = new Set();
  for (let k = 0; k < n * 4 && out.length < n; k++) {
    const o = permute(deck, rng), key = o.map(c => c.id + (c.star ? '*' : '')).join(',');
    if (!seen.has(key)) { seen.add(key); out.push(o); }
  }
  return out;
}

// mean value of my order against each of his orders
export function scoreOrder(order, me, hisOrders, him) {
  let v = 0; const F = { ...me, deck: order };
  for (const o of hisOrders) v += fightValue(fight(F, { ...him, deck: o }));
  return v / hisOrders.length;
}

// hill climbing over "move one card to another place", from the given start and some random starts
export function searchOrder(deck, me, hisOrders, him, rng, { starts = 3, start = null, maxPasses = 6 } = {}) {
  if (deck.length <= 1) return { order: deck.slice(), v: scoreOrder(deck, me, hisOrders, him) };
  let best = null, bestV = -Infinity;
  const tried = new Map();
  const key = (o) => o.map(c => c.id + (c.star ? '*' : '')).join(',');
  const val = (o) => { const k = key(o); if (tried.has(k)) return tried.get(k); const v = scoreOrder(o, me, hisOrders, him); tried.set(k, v); return v; };
  const firsts = [];
  if (start) firsts.push(start.slice());
  firsts.push(heuristicOrder(deck));
  while (firsts.length < starts + 1) firsts.push(permute(deck, rng));
  for (const f of firsts) {
    let cur = f, curV = val(cur);
    for (let pass = 0; pass < maxPasses; pass++) {
      let improved = false;
      for (let i = 0; i < cur.length; i++) for (let j = 0; j < cur.length; j++) {
        if (i === j) continue;
        const o = cur.slice(); const [c] = o.splice(i, 1); o.splice(j, 0, c);
        const v = val(o);
        if (v > curV + 1e-9) { cur = o; curV = v; improved = true; }
      }
      if (!improved) break;
    }
    if (curV > bestV) { best = cur; bestV = curV; }
  }
  return { order: best, v: bestV };
}

// a sensible order without search: enablers before what they enable, openers first, finishers last
export function heuristicOrder(deck) {
  const rank = { AMBUSH: 0, MOMENTUM: 1, SKIN: 2, TRIP: 3, BRACE: 4, WINDUP: 6, QUICK: 6, BLOCK: 5, PARRY: 5, SPIKED: 5, COUNTER: 7, FINISHER: 99 };
  const big = deck.filter(c => ['HEAVY', 'HAYMAKER', 'WHIRL', 'FLURRY', 'BARRAGE'].includes(c.id));
  const rest = deck.filter(c => !big.includes(c));
  rest.sort((a, b) => (rank[a.id] ?? 50) - (rank[b.id] ?? 50));
  const out = [];
  // put each Wind Up / Quick Feet right before a big card
  const ups = rest.filter(c => c.id === 'WINDUP' || c.id === 'QUICK'), others = rest.filter(c => !ups.includes(c));
  const fin = others.filter(c => c.id === 'FINISHER'), mid = others.filter(c => c.id !== 'FINISHER');
  for (const c of mid) out.push(c);
  for (const b of big) { const u = ups.shift(); if (u) out.push(u); out.push(b); }
  for (const u of ups) out.push(u);
  for (const c of fin) out.push(c);
  return out;
}

// ------------------------------------------------------------------ styles
// What each bot builds towards: how much it likes each card, which improvements, deck size.
export const STYLES = {
  heavy: { name: 'Slugger', like: { HEAVY: 5, HAYMAKER: 6, WINDUP: 4, BLOCK: 2, PARRY: 3, QUICK: 2, CROSS: 2, BREAK: 1 }, stats: { hp: 2, spd: 1 }, size: [5, 7] },
  flurry: { name: 'Flurry', like: { JAB: 3, FLURRY: 5, WHIRL: 6, BARRAGE: 2, WINDUP: 2, RISING: 2, BREAK: 1 }, stats: { str: 3 }, size: [6, 8] },
  guard: { name: 'Wall', like: { BLOCK: 4, PARRY: 4, COUNTER: 5, SPIKED: 5, SKIN: 4, BRACE: 3, WIND2: 2 }, stats: { arm: 2, hp: 2 }, size: [6, 8] },
  trick: { name: 'Trickster', like: { TRIP: 5, STOPHIT: 5, BREAK: 4, QUICK: 2, MOMENTUM: 3, JAB: 2, COUNTER: 1 }, stats: { spd: 2, hp: 1 }, size: [4, 6] },
  tempo: { name: 'Tempo', like: { RISING: 6, MOMENTUM: 5, SKIN: 3, JAB: 3, QUICK: 2, BRACE: 2, TRIP: 2 }, stats: { spd: 2, arm: 1 }, size: [4, 5] },
  big: { name: 'Stacker', like: { AMBUSH: 5, FINISHER: 6, BARRAGE: 5, CROSS: 2, WIND2: 3, WINDUP: 1, BLOCK: 1 }, stats: { hp: 3 }, size: [8, 10] },
  open: { name: 'Reader', like: {}, stats: {}, size: [4, 10] },
  thin: { name: 'Thin', like: {}, stats: {}, size: [3, 3] },     // for the attack only: the thinnest deck of the best cards
};

// ------------------------------------------------------------------ what a bot plays against
// A benchmark field for when nothing is known: styled decks of about the size and quality of the round.
const benchCache = new Map();
export function benchField(round) {
  if (benchCache.has(round)) return benchCache.get(round);
  const rng = makeRng(round * 7919 + 13), out = [];
  const keys = ['heavy', 'flurry', 'guard', 'trick', 'tempo', 'big'];
  const tiers = tierWeights(round);
  for (const k of keys) {
    const st = STYLES[k], size = Math.min(st.size[1], Math.max(DECK_MIN, Math.min(3 + Math.ceil(round / 2), st.size[0] + 1)));
    const ids = Object.keys(st.like).filter(id => tiers[CARDS[id].tier - 1] > 0 || CARDS[id].tier === 1);
    const deck = ['JAB', 'CROSS', 'BLOCK'].slice(0, Math.max(0, 4 - round)).map(id => ({ id, star: false }));
    while (deck.length < size) deck.push({ id: rng.pick(ids.length ? ids : ['JAB']), star: rng() < Math.max(0, round - 4) * 0.04 });
    const stats = { hp: 0, spd: 0, str: 0, arm: 0 }, keysS = Object.keys(st.stats);
    for (let i = 0; i < Math.floor((round - 1) / 2); i++) { const kk = keysS[i % keysS.length]; stats[kk] += kk === 'hp' ? STATS.hp.add : 1; }
    out.push(fighterOf(stats, deck));
  }
  benchCache.set(round, out);
  return out;
}

// targets: [{ f, orders, w }]. scout: 'opp' (his next opponent's last deck, mostly), 'lobby' (everyone's last decks), 'blind' (the benchmark only)
export function makeTargets(L, P, scout, rng, nOrders = 4) {
  const T = [];
  const add = (f, w, n) => { if (f && f.deck.length) T.push({ f, orders: sampleOrders(f.deck, n, rng), w }); };
  const others = alive(L).filter(Q => Q !== P && Q.last).map(Q => Q.last.fighter);
  const opp = opponentOf(L, P.seat);
  const oppF = opp == null ? null : opp >= 0 ? (L.players[opp].last && L.players[opp].last.fighter) : (L.ghostOf != null && L.players[L.ghostOf].last ? L.players[L.ghostOf].last.fighter : null);
  if (scout === 'blind' || !others.length) { for (const f of benchField(L.round)) add(f, 1, 2); }
  else if (scout === 'lobby') { for (const f of rng.shuffle(others.slice()).slice(0, 4)) add(f, 1, 2); }
  else {
    if (oppF) add(oppF, 0.65 * 4, nOrders);
    for (const f of rng.shuffle(others.filter(f => f !== oppF)).slice(0, 3)) add(f, 0.35 * 4 / 3, 2);
    if (!oppF) for (const f of benchField(L.round).slice(0, 3)) add(f, 1, 2);
  }
  const W = T.reduce((a, t) => a + t.w, 0);
  for (const t of T) t.w /= W;
  return T;
}

// value of fielding this order with these stats against the targets, with the style's leaning
export function evalOrder(order, stats, T, style) {
  const me = fighterOf(stats, order);
  let v = 0;
  for (const t of T) { let s = 0; for (const o of t.orders) s += fightValue(fight(me, { ...t.f, deck: o })); v += t.w * s / t.orders.length; }
  return v + leaning(order, style);
}
export function leaning(order, style) {
  const st = STYLES[style]; if (!st || !order.length) return 0;
  let a = 0; for (const c of order) a += (st.like[c.id] || 0) / 6;
  let v = 0.2 * a / order.length;
  if (order.length < st.size[0]) v -= 0.04 * (st.size[0] - order.length);
  if (order.length > st.size[1]) v -= (style === 'thin' ? 1 : st.size[1] <= 6 ? 0.07 : 0.04) * (order.length - st.size[1]);
  return v;
}
// hill climb on an order with a value function: moving one card to another place
export function climb(order, val, maxPasses = 4) {
  let cur = order.slice(), curV = val(cur);
  for (let pass = 0; pass < maxPasses; pass++) {
    let improved = false;
    for (let i = 0; i < cur.length; i++) for (let j = 0; j < cur.length; j++) {
      if (i === j || (cur[i].id === cur[j].id && cur[i].star === cur[j].star)) continue;
      const o = cur.slice(); const [c] = o.splice(i, 1); o.splice(j, 0, c);
      const v = val(o); if (v > curV + 1e-9) { cur = o; curV = v; improved = true; }
    }
    if (!improved) break;
  }
  return { order: cur, v: curV };
}
// the best way to put card c into an order: at any place (if there is room) or in place of any card
function bestWith(order, c, val, cap = DECK_MAX) {
  let best = null, bestV = -Infinity;
  if (order.length < cap) for (let i = 0; i <= order.length; i++) { const o = order.slice(); o.splice(i, 0, c); const v = val(o); if (v > bestV) { best = o; bestV = v; } }
  for (let i = 0; i < order.length; i++) { const o = order.slice(); o[i] = c; const v = val(o); if (v > bestV) { best = o; bestV = v; } }
  return { order: best, v: bestV };
}

// ------------------------------------------------------------------ a bot's whole shop phase
// cfg: { style, scout: 'opp' | 'lobby' | 'blind', effort: 1 | 2, maxRerolls }
export function botTurn(L, seat, cfg, rngSeed = 1) {
  const P = L.players[seat], rng = makeRng(rngSeed ^ (L.round * 1013 + seat * 7));
  const style = cfg.style || P.style, effort = cfg.effort || 1;
  // orderOnly: scouting is used for the order only; buying and fielding read the lobby
  const T = makeTargets(L, P, cfg.orderOnly ? 'lobby' : cfg.scout || 'opp', rng, effort > 1 ? 6 : 4);
  const val = (order, stats = P.stats) => evalOrder(order, stats, T, style);
  const inst = (u) => cardOf(P, u);
  // maxSize / minSize: forced deck sizes, for the attack only
  const cap = cfg.maxSize || DECK_MAX, floor = cfg.minSize || DECK_MIN;
  const bw = (o, c) => bestWith(o, c, val, cap);
  // start from the current deck, ordered
  let order = deckCards(P);
  let cur = climb(order, val, 2);
  const log = [];
  for (let step = 0; step < 16 && P.gold > 0; step++) {
    if (cfg.force && canBuyStat(L, P, cfg.force)) { buyStat(L, P, cfg.force); log.push('stat ' + cfg.force); cur = { order: cur.order, v: val(cur.order) }; continue; }
    const opts = [];
    const ownedSame = (id) => P.owned.filter(c => c.id === id && !c.star).length;
    // cards in the shop
    P.shop.forEach((id, i) => {
      if (!id || P.gold < priceOf(id)) return;
      const room = canBuy(L, P, i);
      const worstBench = benchCards(P).sort((a, b) => priceOf(a.id) - priceOf(b.id))[0];
      if (!room && !(worstBench && P.gold + (worstBench.star ? 3 : 1) >= priceOf(id))) return;
      let res, bonus = 0;
      if (ownedSame(id) >= 2) {
        // completes a merge: the merged card takes the place of a copy in the deck, or is placed fresh
        const star = { id, star: true }, o = cur.order.filter(c => !(c.id === id && !c.star));
        res = cur.order.some(c => c.id === id && !c.star) ? (() => { const k = cur.order.findIndex(c => c.id === id && !c.star); const oo = cur.order.slice(0, k).filter(c => !(c.id === id && !c.star)); oo.push(star); for (const c of cur.order.slice(k + 1)) if (!(c.id === id && !c.star)) oo.push(c); return { order: oo, v: val(oo) }; })() : bw(o, star);
        const alt = bw(o, star); if (alt.v > res.v) res = alt;
        bonus = 0.02;
      } else {
        if (P.owned.length >= cap + BENCH) return;
        res = bw(cur.order, { id, star: false });
        if (ownedSame(id) === 1) bonus = 0.02 + 0.012 * CARDS[id].tier;   // a pair: a merge later
      }
      if (!room) bonus = -0.03;     // selling to make room only for a clear gain
      opts.push({ t: 'buy', i, id, sellFirst: !room ? worstBench.uid : null, gain: res.v - cur.v + bonus, res, price: priceOf(id) });
    });
    // improvements
    for (const k of Object.keys(STATS)) if (canBuyStat(L, P, k)) {
      const st = { ...P.stats, [k]: P.stats[k] + STATS[k].add };
      opts.push({ t: 'stat', k, gain: val(cur.order, st) - cur.v, price: statPrice(k, P.bought[k]) });
    }
    opts.sort((a, b) => (b.gain - 0.012 * b.price) - (a.gain - 0.012 * a.price));
    const top = opts[0];
    const maxR = cfg.maxRerolls ?? 2;
    if (top && top.gain > 0.01) {
      apply(top);
    } else if (canReroll(L, P) && P.gold >= REROLL + 1 && P.rerolls < maxR) {
      reroll(L, P); log.push('reroll');
    } else {
      // gold left over is lost: anything that does not hurt beats nothing, but never a card for the bench
      const ok = opts.filter(o => o.gain > -0.004 && (o.t === 'stat' || (o.sellFirst == null && o.res.order.length && inDeckAfter(o))));
      if (ok.length) apply(ok[0]); else break;
    }
    function inDeckAfter(o) { return o.res.order.some(c => c.id === o.id && !c.star) || P.owned.filter(c => c.id === o.id && !c.star).length >= 2; }
    function apply(o) {
      if (o.t === 'buy') {
        if (o.sellFirst != null) { sell(L, P, o.sellFirst); log.push('sell'); }
        buy(L, P, o.i); log.push('buy ' + o.id);
      } else { buyStat(L, P, o.k); log.push('stat ' + o.k); }
      // re-read the deck from the owned cards in the chosen order
      cur = settle(o.t === 'buy' ? o.res.order : cur.order);
    }
  }
  // fielding: try every bench card in every place and every deck card out; keep what helps
  function settle(order) {
    // map the abstract order onto owned uids
    const free = P.owned.slice(), uids = [];
    for (const c of order) { const k = free.findIndex(x => x.id === c.id && x.star === c.star); if (k >= 0) { uids.push(free[k].uid); free.splice(k, 1); } }
    let ord = uids.map(inst);
    while (ord.length > cap) ord.pop();
    while (ord.length < floor && free.length) ord.push(free.shift());
    while (ord.length < DECK_MIN && free.length) ord.push(free.shift());
    if (!deckOk(P, ord.map(c => c.uid))) {
      // the bench would overflow: field more
      const bench = P.owned.filter(c => !ord.includes(c));
      while (P.owned.length - ord.length > BENCH && bench.length) ord.push(bench.shift());
    }
    setDeck(L, P, ord.map(c => c.uid));
    return { order: ord.map(c => ({ id: c.id, star: c.star, uid: c.uid })), v: val(ord) };
  }
  let improved = true;
  cur = settle(cur.order);
  for (let pass = 0; pass < 3 && improved; pass++) {
    improved = false;
    for (const b of benchCards(P)) {
      const r = bestWith(cur.order, { id: b.id, star: b.star, uid: b.uid }, val, cap);
      if (r.v > cur.v + 0.005) { cur = settle(r.order); improved = true; }
    }
    if (cur.order.length > Math.max(DECK_MIN, floor)) for (let i = 0; i < cur.order.length; i++) {
      const o = cur.order.slice(); o.splice(i, 1);
      if (P.owned.length - o.length > BENCH) continue;
      const v = val(o); if (v > cur.v + 0.005) { cur = settle(o); improved = true; break; }
    }
  }
  // the final order: a fuller search against what he knows
  const T2 = effort > 1 || cfg.orderOnly ? makeTargets(L, P, cfg.scout || 'opp', rng, effort > 1 ? 10 : 4) : T;
  const val2 = (o) => evalOrder(o, P.stats, T2, style);
  let fin = climb(cur.order, val2, effort > 1 ? 6 : 3);
  if (effort > 1) for (let k = 0; k < 2; k++) { const r = climb(permute(cur.order, rng), val2, 6); if (r.v > fin.v) fin = r; }
  setDeck(L, P, fin.order.map(c => c.uid));
  return log;
}
