// Gladiator bots: what they build towards (style: a lean on moves, stats and gear), how they read the
// lobby (every purchase is judged by fights against what the others fielded last round), and how they
// order a deck (an obvious order, then hill climbing over orders).
import { MOVES, GEAR, DECK_SIZE, BENCH, REROLL, STEP_PRICE, STAT_KEYS, MERGE } from './data.js';
import { fight, makeRng, fighterOf, fighterOfLast, alive, opponentOf, cardOf, deckCards, benchCards, canBuy, buy, sellMove, reroll, canReroll, interestOf,
  buyGear, canBuyGear, gearCost, buyStep, canStep, stepPrice, setRound, priceOf, num, moveTime, statsOf, heldOf, completesMerge, noSteps } from './engine.js';

// ------------------------------------------------------------------ styles
// like: how much the style wants each move, stat step or piece of gear (0..6)
export const STYLES = {
  many: { name: 'Many hits', like: { JABS: 6, BATTLECRY: 4, WINDUP: 2, str: 5, BRACE: 2 } },
  big: { name: 'The big hit', like: { HAYMAKER: 6, WINDUP: 5, QUICK: 5, ROLL: 2, str: 1 } },
  poison: { name: 'Poison', like: { STING: 6, WINDUP: 3, SECONDWIND: 3, spd: 3 } },
  long: { name: 'Long fights', like: { RISING: 6, MOMENTUM: 5, BATTLECRY: 4, IRONSKIN: 4, ENDURANCE: 5, hp: 3 } },
  wall: { name: 'Answers', like: { BLOCK: 3, BRACE: 4, ROLL: 4, SECONDWIND: 4, IRONSKIN: 3, RISING: 3, LASTSTAND: 4, hp: 3, arm: 3 } },
  rush: { name: 'Fast start', like: { OPENER: 6, JABS: 4, RISING: 3, STING: 3, QUICK: 3, spd: 4 } },
  open: { name: 'Reader', like: {} },
};
export const BOT_STYLES = ['many', 'big', 'poison', 'long', 'wall', 'rush', 'open'];

// ------------------------------------------------------------------ fights as values
// win 1, loss -1, draw 0, plus the Health margin as shares of full Health
export function fightValue(r) { return (r.winner === 0 ? 1 : r.winner === 1 ? -1 : 0) + 0.3 * (Math.max(0, r.hp[0]) / r.max[0] - Math.max(0, r.hp[1]) / r.max[1]); }
const filled = (d) => d.filter(Boolean);
export function sampleOrders(deck, n, rng) {
  const out = [], seen = new Set();
  for (let k = 0; k < n * 4 && out.length < n; k++) {
    const o = rng.shuffle(deck.slice()), key = o.map(c => (c ? c.id + c.rank : '-')).join(',');
    if (!seen.has(key)) { seen.add(key); out.push(o); }
  }
  return out;
}
// how much one use of an attack is worth (for orders, not for the fight)
export function strength(c, str = 0) {
  const m = MOVES[c.id];
  if (m.hit) return m.hits * (num(c.id, 'hit', c.rank) + num(c.id, 'grow', c.rank) * 2 + str);
  if (m.poison) return num(c.id, 'poison', c.rank) * 5;
  return 0;
}
const payload = (c) => c && (MOVES[c.id].hit || MOVES[c.id].poison);
// an obvious order: each Wind Up then Quick Feet directly before the strongest payloads, a cheap hit
// before the biggest, defence spread between; empty slots last
export function heuristicOrder(deck, str = 0) {
  const cards = filled(deck), empty = deck.length - cards.length;
  const pays = cards.filter(payload).sort((a, b) => strength(b, str) - strength(a, str));
  const ups = cards.filter(c => c.id === 'WINDUP'), qs = cards.filter(c => c.id === 'QUICK');
  const rest = cards.filter(c => !payload(c) && c.id !== 'WINDUP' && c.id !== 'QUICK');
  const groups = pays.map(c => ({ c, pre: [] }));
  if (!groups.length) groups.push({ c: null, pre: [] });
  ups.forEach((u, k) => groups[k % groups.length].pre.push(u));
  qs.forEach((q, k) => groups[k % groups.length].pre.push(q));
  // the cheapest payload goes right before the strongest (it strips a Roll)
  const order = [];
  const first = groups[0], others = groups.slice(1);
  const cheap = others.length ? others.pop() : null;
  const r = rest.slice();
  for (const g of others) { order.push(...g.pre); if (g.c) order.push(g.c); if (r.length) order.push(r.shift()); }
  order.push(...r);
  if (cheap) { order.push(...cheap.pre); order.push(cheap.c); }
  order.push(...first.pre); if (first.c) order.push(first.c);
  return order.concat(Array(empty).fill(null));
}
// the obvious placements, as a small bonus so the search keeps them when fights do not care
export function orderSense(order, str) {
  const n = order.length, pays = order.filter(payload);
  if (!pays.length) return 0;
  const best = Math.max(...pays.map(c => strength(c, str)));
  let v = 0;
  const after = (i) => { for (let k = 1; k < n; k++) { const d = order[(i + k) % n]; if (d) return d; } return null; };
  for (let i = 0; i < n; i++) {
    const c = order[i]; if (!c) continue;
    if (c.id === 'WINDUP') { for (let k = 1; k < n; k++) { const d = order[(i + k) % n]; if (payload(d)) { if (strength(d, str) >= best - 1e-9) v += 1; break; } } }
    if (c.id === 'QUICK') { const d = after(i); if (d && payload(d) && strength(d, str) >= best - 1e-9) v += 1; }
  }
  return 0.015 * v;
}

// ------------------------------------------------------------------ what a bot plays against
// targets: [{ f, orders, w }] from the next opponent's last fight and the rest of the lobby
const S = (id, rank = 1) => ({ id, rank });
function benchField() {
  return [
    fighterOf([S('PUNCH'), S('KICK'), S('GUARD'), S('JABS'), S('JABS'), null], noSteps(), null),
    fighterOf([S('PUNCH'), S('KICK'), S('GUARD'), S('RISING'), S('BLOCK'), S('WINDUP')], noSteps(), null),
    fighterOf([S('PUNCH'), S('KICK'), S('GUARD'), S('STING'), null, null], { hp: 1, str: 0, spd: 0, arm: 0 }, null),
  ];
}
export function makeTargets(L, P, rng, nOrders = 3) {
  const T = [];
  const add = (f, w, n) => { if (f && filled(f.deck).length) T.push({ f, orders: sampleOrders(f.deck, n, rng), w }); };
  const lastF = (Q) => (Q && Q.last ? fighterOfLast(Q.last) : null);
  const others = alive(L).filter(Q => Q !== P && Q.last);
  const opp = opponentOf(L, P.seat);
  const oppQ = opp == null ? null : opp >= 0 ? L.players[opp] : L.ghostOf != null ? L.players[L.ghostOf] : null;
  const oppF = lastF(oppQ);
  if (oppF) add(oppF, 0.5, nOrders);
  const rest = rng.shuffle(others.filter(Q => Q !== oppQ)).slice(0, 4);
  for (const Q of rest) add(lastF(Q), 0.5 / Math.max(1, rest.length), 2);
  if (!oppF && !rest.length) for (const f of benchField()) add(f, 1, 2);
  const W = T.reduce((a, t) => a + t.w, 0);
  for (const t of T) t.w /= W;
  return T;
}
// a style leans on the moves it builds with; answers (Brace, Roll, Second Wind), stat steps and gear are
// only ever bought for what they do in fights, the style's like making a gain it already shows larger
export const ANSWERS = new Set(['BRACE', 'ROLL', 'SECONDWIND']);
export function leaning(order, style) {
  const st = STYLES[style]; if (!st) return 0;
  let a = 0; for (const c of filled(order)) if (!ANSWERS.has(c.id)) a += (st.like[c.id] || 0) / 6;
  return 0.6 * a / DECK_SIZE;
}
const boost = (style, key, gain) => (gain > 0 ? gain * (1 + 0.6 * (((STYLES[style] || {}).like || {})[key] || 0) / 6) : gain);
export function evalBuild(order, steps, gear, T, style) {
  const me = fighterOf(order, steps, gear);
  let v = 0;
  for (const t of T) { let s = 0; for (const o of t.orders) s += fightValue(fight(me, { ...t.f, deck: o })); v += t.w * s / t.orders.length; }
  return v + leaning(order, style) + orderSense(order, statsOf(steps).str);
}
// hill climb on an order: move one card to another place
export function climb(order, val, maxPasses = 4) {
  let cur = order.slice(), curV = val(cur);
  for (let pass = 0; pass < maxPasses; pass++) {
    let improved = false;
    for (let i = 0; i < cur.length; i++) for (let j = 0; j < cur.length; j++) {
      if (i === j || (!cur[i] && !cur[j]) || (cur[i] && cur[j] && cur[i].id === cur[j].id && cur[i].rank === cur[j].rank)) continue;
      const o = cur.slice(); const [c] = o.splice(i, 1); o.splice(j, 0, c);
      const v = val(o); if (v > curV + 1e-9) { cur = o; curV = v; improved = true; }
    }
    if (!improved) break;
  }
  return { order: cur, v: curV };
}

// ------------------------------------------------------------------ a bot's whole shop phase
// cfg: { style, effort, never: [what it may not buy], only: [the only things it may buy besides moves] }
export function botTurn(L, seat, cfg = {}, rngSeed = 1) {
  setRound(L.round);
  const P = L.players[seat], rng = makeRng(rngSeed ^ (L.round * 1013 + seat * 7));
  const style = cfg.style || P.style, effort = cfg.effort || 1;
  const T = makeTargets(L, P, rng, effort > 1 ? 4 : 3);
  const val = (order, steps = P.steps, gear = P.gear) => evalBuild(order, steps, gear, T, style);
  const plain = () => deckCards(P).map(c => (c ? { id: c.id, rank: c.rank, uid: c.uid } : null));
  const never = new Set(cfg.never || []);
  const log = [];
  let cur = { order: plain() }; cur.v = val(cur.order);
  const refresh = () => { cur = { order: plain() }; cur.v = val(cur.order); };

  // a bought move: into each deck slot or onto the bench; a third copy merges wherever it is
  const placeOpts = (id, i) => {
    if (completesMerge(P, id)) {
      const held = heldOf(P, id, 1), first = held[0];
      const o = cur.order.map(c => (c && c.uid === first.uid ? { ...c, rank: 2 } : c && held.some(h => h.uid === c.uid) ? null : c));
      return [{ t: 'buy', i, id, to: undefined, order: o, gain: val(o) - cur.v + 0.5, price: priceOf(id), merge: true }];
    }
    const out = [];
    const pair = heldOf(P, id, 1).length === MERGE - 2 ? 0.02 : 0;      // a second copy: a pair to complete
    for (let k = 0; k < DECK_SIZE; k++) {
      const old = cur.order[k];
      const room = !old || MOVES[old.id].price === 0 || P.bench.length < BENCH;
      if (!room) continue;
      const o = cur.order.slice(); o[k] = { id, rank: 1, uid: -1 };
      out.push({ t: 'buy', i, id, to: { zone: 'deck', at: k }, order: o, gain: (ANSWERS.has(id) ? boost(style, id, val(o) - cur.v) : val(o) - cur.v) + pair, price: priceOf(id) });
    }
    if (P.bench.length < BENCH - 1) out.push({ t: 'buy', i, id, to: { zone: 'bench' }, order: cur.order, gain: pair * 1.5, price: priceOf(id) });
    return out;
  };
  for (let step = 0; step < 24; step++) {
    const opts = [];
    P.shop.forEach((id, i) => { if (id && !never.has(id) && canBuy(L, P, i)) for (const o of placeOpts(id, i)) if (canBuy(L, P, i, o.to)) opts.push(o); });
    for (const k of STAT_KEYS) if (canStep(P, k) && !never.has(k) && (!cfg.only || cfg.only.includes(k))) {
      const s2 = { ...P.steps, [k]: P.steps[k] + 1 };
      opts.push({ t: 'step', k, gain: boost(style, k, val(cur.order, s2) - cur.v), price: stepPrice(P, k) });
    }
    for (const g of Object.keys(GEAR)) if (canBuyGear(P, g) && !never.has(g) && (!cfg.only || cfg.only.includes(g))) opts.push({ t: 'gear', id: g, gain: boost(style, g, val(cur.order, P.steps, g) - cur.v), price: gearCost(P, g) });
    const reserve = cfg.reserve != null && P.life >= 12 ? cfg.reserve : 0;                        // gold it will not go below (a set policy, for economy runs)
    const lost = (price) => (cfg.spend || cfg.reserve != null ? 0 : interestOf(P.gold) - interestOf(P.gold - price));   // interest given up next round
    const score = (o) => o.gain - 0.006 * (o.price + 2 * lost(o.price));
    opts.sort((a, b) => score(b) - score(a));
    const top = opts.find(o => (o.merge || P.gold - o.price >= reserve) && o.gain > (o.t === 'buy' && ANSWERS.has(o.id) && !o.merge ? 0.08 : 0.01) + 0.012 * lost(o.price));
    if (top) { apply(top); continue; }
    // nothing worth it: reroll a few times while gold is left over
    if (canReroll(L, P) && P.gold >= REROLL + 2 && P.gold - REROLL >= reserve && !lost(REROLL) && P.rerolls < 2 + (effort > 1 ? 2 : 0) + (P.cards.some(c => heldOf(P, c.id, c.rank).length === MERGE - 1) ? 3 : 0)) { reroll(L, P); log.push('reroll'); continue; }
    break;
  }
  function apply(o) {
    if (o.t === 'gear') { buyGear(P, o.id); log.push('gear ' + o.id); }
    else if (o.t === 'step') { buyStep(P, o.k); log.push('step ' + o.k); }
    else { buy(L, P, o.i, o.to); log.push('buy ' + o.id); }
    refresh();
  }
  // fielding: bench cards into deck slots where they help
  for (let pass = 0; pass < 2; pass++) for (const b of benchCards(P)) {
    let best = null, bestV = cur.v + 0.003;
    for (let k = 0; k < DECK_SIZE; k++) {
      const old = cur.order[k]; const o = cur.order.slice(); o[k] = { id: b.id, rank: b.rank, uid: b.uid };
      if (old && old.uid === b.uid) continue;
      const v = val(o); if (v > bestV) { best = k; bestV = v; }
    }
    if (best != null) { const bi = P.bench.indexOf(b.uid); const old = P.deck[best]; P.deck[best] = b.uid;
      if (old && MOVES[cardOf(P, old).id].price) P.bench[bi] = old; else { P.bench.splice(bi, 1); if (old) P.cards = P.cards.filter(c => c.uid !== old); }
      refresh(); }
  }
  // a crowded bench: sell what is not half of a pair
  while (P.bench.length >= BENCH - 1) {
    const lone = benchCards(P).filter(c => heldOf(P, c.id, c.rank).length < MERGE - 1).sort((a, b) => a.paid - b.paid)[0];
    if (!lone) break;
    sellMove(L, P, lone.uid); log.push('sell');
  }
  // the final order: from the current one and from the obvious one
  const str = statsOf(P.steps).str;
  let fin = climb(cur.order, val, effort > 1 ? 5 : 3);
  const h = climb(heuristicOrder(cur.order, str), val, effort > 1 ? 5 : 3);
  if (h.v > fin.v) fin = h;
  P.deck = fin.order.map(c => (c ? c.uid : 0));
  return log;
}
