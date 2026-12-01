// Gladiator: the rules. The fight (exact, no randomness) and the lobby (gold, own bag of moves,
// shop, copies that merge in threes, stats, gear, deck and bench, pairings, lobby life). Numbers live in data.js.
import { MOVES, SOLD, STARTERS, RANK_MUL, MERGE, MAX_RANK, POISON_SECS, BRACE_HITS, ROLL_MUL, WINDUP_MUL, QUICK_MUL,
  HEALTH_START, HEALTH_ROUND, STEP_PRICE, STEP_PRICE_UP, STEP, GEAR, GEAR_PRICE, GEAR_SELL, GEAR_PCT, OPENER_SECS, ENDURANCE_SECS,
  BLEED_START, BLEED_STEP, GOLD_START, GOLD_UP, GOLD_CAP, INTEREST_PER, INTEREST_CAP, WIN_GOLD, SELL, SHOP_SIZE, REROLL, BAG_COPIES, DECK_SIZE, BENCH,
  SEATS, LOBBY_LIFE, LIFE_LOSS } from './data.js';

export const interestOf = (gold) => Math.min(INTEREST_CAP, Math.floor(gold / INTEREST_PER));
export const incomeOf = (round, wonLast, gold) => Math.min(GOLD_CAP, GOLD_START + GOLD_UP * (round - 1)) + (wonLast ? WIN_GOLD : 0) + interestOf(gold);
export const copiesIn = (rank) => MERGE ** (rank - 1);       // bought copies one card of this rank holds

// ------------------------------------------------------------------ stats
// steps: { hp, str, spd, arm } steps bought. Returns the stats.
export const noSteps = () => ({ hp: 0, str: 0, spd: 0, arm: 0 });
let ROUND = 1;                                   // the round the lobby is in: Health rises with it
export const setRound = (r) => { ROUND = Math.max(1, r || 1); };
export function statsOf(steps) {
  const s = steps || noSteps();
  return { hp: HEALTH_START + HEALTH_ROUND * (ROUND - 1) + STEP.hp * s.hp, str: STEP.str * s.str, spd: STEP.spd * s.spd, arm: STEP.arm * s.arm };
}
// a fighter for the fight: deck [{id, rank} | null], stats from steps, gear id or null
export function fighterOf(deck, steps, gear) {
  return { deck: deck.map(c => (c ? { id: c.id, rank: c.rank || 1 } : { id: 'IDLE', rank: 1 })), ...statsOf(steps), gear: gear || null };
}

// ------------------------------------------------------------------ one move, as numbers
export const num = (id, key, rank) => (MOVES[id][key] || 0) * RANK_MUL[rank || 1];
export function moveTime(id, rank, spd) {
  const m = MOVES[id];
  const t = m.halves ? m.time / RANK_MUL[rank || 1] : m.time;
  return t * 100 / (100 + (spd || 0));
}
// one hit before the defender: the move's hit (Rising Strike: plus its growth for each earlier landing) plus Strength
export const hitBase = (id, rank, str, landed = 0) => num(id, 'hit', rank) + num(id, 'grow', rank) * landed + (str || 0);
export const afterArmour = (d, arm) => d * 100 / (100 + (arm || 0));
const gearMul = (gear, t) => 1 + ((gear === 'OPENER' && t < OPENER_SECS - 1e-9) || (gear === 'ENDURANCE' && t >= ENDURANCE_SECS - 1e-9) ? GEAR_PCT / 100 : 0);

// ------------------------------------------------------------------ the fight
// Both decks loop on one clock; an empty slot plays Idle. Poison drains continuously. From BLEED_START both
// bleed a growing share of full Health every second. Returns
// { winner: 0 | 1 | -1, hp, max, t, sd, stats: per side, log? }. Every log event carries both
// fighters' state (st), so a replay can draw any moment from the last event.
const EPS = 1e-9;
function side(f) {
  return {
    f, hp: f.hp, max: f.hp, idx: -1, start: 0, end: Infinity, curHalf: false,
    shield: 0, brace: [], roll: 0, dbl: false, half: false, str: 0, spd: 0, arm: 0, doses: [], lands: f.deck.map(() => 0),
    st: { dmg: f.deck.map(() => 0), poison: 0, bleed: 0, shield: 0, brace: 0, roll: 0, heal: 0, cured: 0 },
  };
}
const nextSlot = (S, from) => { const n = S.f.deck.length; for (let k = 1; k <= n; k++) { const i = (from + k) % n; if (S.f.deck[i]) return i; } return -1; };
function startMove(S, t) {
  const i = nextSlot(S, S.idx);
  if (i < 0) { S.end = Infinity; return; }
  const c = S.f.deck[i];
  S.idx = i; S.curHalf = S.half; S.half = false;
  S.start = t; S.end = t + moveTime(c.id, c.rank, S.f.spd + S.spd) * (S.curHalf ? QUICK_MUL : 1);
}
const braceLeft = (S) => S.brace.reduce((a, b) => a + b.hits, 0);
const doseRate = (S, t) => S.doses.reduce((a, d) => a + (d.until > t + EPS ? d.rate : 0), 0);
function state(S, O, t) {
  return { hp: S.hp, shield: S.shield, brace: braceLeft(S), roll: S.roll, poison: doseRate(S, t) * gearMul(O.f.gear, t), dbl: S.dbl, half: S.half,
    str: S.f.str + S.str, spd: S.f.spd + S.spd, arm: S.f.arm + S.arm, idx: S.idx, start: S.start, end: S.end, curHalf: S.curHalf };
}
export function fight(fa, fb, wantLog = false) {
  const F = [side(fa), side(fb)];
  const log = wantLog ? [] : null;
  let t = 0, bleed = 0, nextBleed = BLEED_START, sd = false;
  const push = (e) => { if (log) { e.t = t; e.st = [state(F[0], F[1], t), state(F[1], F[0], t)]; log.push(e); } };
  startMove(F[0], 0); startMove(F[1], 0);
  push({ e: 'begin' });
  for (let guard = 0; guard < 200000; guard++) {
    // the next event: a landing, the bleed, a dose running out, a piece of gear turning on or off
    let tn = Math.min(F[0].end, F[1].end, nextBleed);
    for (const S of F) for (const d of S.doses) if (d.until > t + EPS) tn = Math.min(tn, d.until);
    for (const b of [OPENER_SECS, ENDURANCE_SECS]) if (b > t + EPS) tn = Math.min(tn, b);
    // poison drains until then; a fighter may fall to it before
    const rate = [0, 1].map(s => doseRate(F[s], t) * gearMul(F[1 - s].f.gear, t));
    let tDie = Infinity;
    for (let s = 0; s < 2; s++) if (rate[s] > 0 && F[s].hp > 0) tDie = Math.min(tDie, t + F[s].hp / rate[s]);
    const dies = tDie < tn - EPS;
    if (dies) tn = tDie;
    const dt = tn - t;
    for (let s = 0; s < 2; s++) if (rate[s] > 0) { F[s].hp -= rate[s] * dt; F[1 - s].st.poison += rate[s] * dt; }
    t = tn;
    for (const S of F) S.doses = S.doses.filter(d => d.until > t + EPS);
    if (dies) { for (const S of F) if (S.hp < 1e-6) S.hp = Math.min(0, S.hp); push({ e: 'tick' }); break; }
    const land = [Math.abs(F[0].end - t) < EPS, Math.abs(F[1].end - t) < EPS];
    if (!land[0] && !land[1] && Math.abs(t - nextBleed) > EPS) { push({ e: 'tick' }); continue; }
    // 1. what a landing move does to its own fighter
    for (let s = 0; s < 2; s++) if (land[s]) {
      const S = F[s], c = S.f.deck[S.idx], m = MOVES[c.id], r = c.rank;
      S.lands[S.idx]++;
      push({ e: 'land', side: s, i: S.idx });
      if (m.shield) { S.shield += num(c.id, 'shield', r); push({ e: 'shield', side: s, n: num(c.id, 'shield', r) }); }
      if (m.brace) { S.brace.push({ amt: num(c.id, 'brace', r), hits: BRACE_HITS }); push({ e: 'brace', side: s }); }
      if (m.roll) { S.roll++; push({ e: 'roll', side: s }); }
      if (m.heal) {
        const h = Math.min(num(c.id, 'heal', r), S.max - S.hp); S.hp += Math.max(0, h); S.st.heal += Math.max(0, h);
        const cured = S.doses.length > 0; if (cured) S.st.cured++;
        S.doses = [];
        push({ e: 'heal', side: s, n: Math.max(0, h), cured });
      }
      if (m.armour) { S.arm += num(c.id, 'armour', r); push({ e: 'buff', side: s, k: 'arm' }); }
      if (m.spd) { S.spd += num(c.id, 'spd', r); push({ e: 'buff', side: s, k: 'spd' }); }
      if (m.str) { S.str += num(c.id, 'str', r); push({ e: 'buff', side: s, k: 'str' }); }
      if (m.windup) { S.dbl = true; push({ e: 'windup', side: s }); }
      if (m.quick) { S.half = true; push({ e: 'quick', side: s }); }
    }
    // 2. hits and poison
    for (let s = 0; s < 2; s++) if (land[s]) {
      const S = F[s], D = F[1 - s], c = S.f.deck[S.idx], m = MOVES[c.id], r = c.rank;
      if (m.hit) {
        const dbl = S.dbl; S.dbl = false;
        const each = hitBase(c.id, r, S.f.str + S.str, S.lands[S.idx] - 1) * (dbl ? WINDUP_MUL : 1) * gearMul(S.f.gear, t);
        let toHp = 0, soaked = 0, rolled = 0, braced = 0;
        for (let k = 0; k < m.hits; k++) {
          let d = each;
          if (D.roll > 0) { D.roll--; rolled++; D.st.roll += d * (1 - ROLL_MUL); d *= ROLL_MUL; }
          d = afterArmour(d, D.f.arm + D.arm);
          if (D.f.gear === 'LASTSTAND' && D.hp < D.max / 2) d *= 1 - GEAR_PCT / 100;
          if (D.brace.length) { const b = D.brace[0]; const cut = Math.min(d, b.amt); d -= cut; D.st.brace += cut; braced++; if (--b.hits <= 0) D.brace.shift(); }
          const sh = Math.min(D.shield, d); D.shield -= sh; d -= sh; soaked += sh; D.st.shield += sh;
          D.hp -= d; toHp += d;
        }
        S.st.dmg[S.idx] += toHp;
        push({ e: 'hit', side: 1 - s, from: s, i: S.idx, n: toHp, soaked, k: m.hits, rolled, braced, dbl });
      } else if (m.poison) {
        const dbl = S.dbl; S.dbl = false;
        const p = num(c.id, 'poison', r) * (dbl ? WINDUP_MUL : 1);
        D.doses.push({ rate: p, until: t + POISON_SECS });
        push({ e: 'poison', side: 1 - s, from: s, i: S.idx, n: p, dbl });
      }
    }
    // 3. the next moves start
    for (let s = 0; s < 2; s++) if (land[s]) startMove(F[s], t);
    // 4. the bleed
    if (Math.abs(t - nextBleed) < EPS) {
      sd = true; bleed += BLEED_STEP; nextBleed += 1;
      for (const S of F) { const n = bleed * S.max; S.hp -= n; S.st.bleed += n; }
      push({ e: 'bleed', share: bleed });
    } else push({ e: 'next' });
    if (F[0].hp <= EPS || F[1].hp <= EPS) break;
  }
  const hp = [F[0].hp, F[1].hp];
  const winner = hp[0] > 0 && hp[1] <= 0 ? 0 : hp[1] > 0 && hp[0] <= 0 ? 1 : hp[0] > hp[1] ? 0 : hp[1] > hp[0] ? 1 : -1;
  if (log) push({ e: 'end', winner });
  return { winner, hp, max: [F[0].max, F[1].max], t, sd, stats: [F[0].st, F[1].st], log };
}

// ------------------------------------------------------------------ randomness (lobby only)
export function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  const r = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  r.int = (n) => Math.floor(r() * n);
  r.pick = (arr) => arr[Math.floor(r() * arr.length)];
  r.shuffle = (arr) => { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; };
  return r;
}
function lrng(L) {
  const r = () => { L.rs = (L.rs + 0x6D2B79F5) | 0; let a = L.rs, t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  r.int = (n) => Math.floor(r() * n);
  r.shuffle = (arr) => { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; };
  return r;
}

// ------------------------------------------------------------------ the lobby
// The lobby is one plain object (saved as JSON). A player owns cards { uid, id, rank, paid };
// his deck is six slots, each a uid or 0 for empty; his bench is up to five uids.
export const priceOf = (id) => MOVES[id].price;
export function newLobby(seed, styles, humanSeat = 0) {
  const L = { v: 4, seed, rs: (seed * 2654435761) | 0 || 1, round: 0, uid: 1, players: [], pairs: [], ghostOf: null, last: [], over: false, outOrder: [] };
  for (let i = 0; i < SEATS; i++) {
    const P = { seat: i, human: i === humanSeat, style: styles[i], life: LOBBY_LIFE, gold: 0, cards: [], deck: Array(DECK_SIZE).fill(0), bench: [],
      steps: noSteps(), gear: null, bag: {}, shop: [], locked: false, rerolls: 0, last: null, results: [], out: false, place: 0, wonLast: false, income: 0, merged: [] };
    STARTERS.forEach((id, k) => { const c = { uid: L.uid++, id, rank: 1, paid: 0 }; P.cards.push(c); P.deck[k] = c.uid; });
    for (const id of SOLD) P.bag[id] = BAG_COPIES;
    L.players.push(P);
  }
  startRound(L);
  return L;
}
export const alive = (L) => L.players.filter(p => !p.out);
export const cardOf = (P, uid) => P.cards.find(c => c.uid === uid);
// the deck as cards { id, rank, uid } or null for an empty slot
export const deckCards = (P) => P.deck.map(u => (u ? cardOf(P, u) : null));
export const benchCards = (P) => P.bench.map(u => cardOf(P, u));
export const fighterOfPlayer = (P) => fighterOf(deckCards(P), P.steps, P.gear);
// cards of this move at this rank the player holds, deck first in slot order, then the bench
export function heldOf(P, id, rank) {
  const out = [];
  P.deck.forEach(u => { const c = u && cardOf(P, u); if (c && c.id === id && c.rank === rank) out.push(c); });
  P.bench.forEach(u => { const c = cardOf(P, u); if (c.id === id && c.rank === rank) out.push(c); });
  return out;
}
export const completesMerge = (P, id) => MOVES[id].price > 0 && heldOf(P, id, 1).length === MERGE - 1;

function drawShop(L, P) {
  const rng = lrng(L);
  P.shop = [];
  for (let k = 0; k < SHOP_SIZE; k++) {
    const tot = SOLD.reduce((a, id) => a + P.bag[id], 0);
    if (!tot) { P.shop.push(null); continue; }
    let y = rng() * tot, pick = SOLD[SOLD.length - 1];
    for (const id of SOLD) { y -= P.bag[id]; if (y < 0) { pick = id; break; } }
    P.bag[pick]--; P.shop.push(pick);
  }
}
function returnShop(P) { for (const id of P.shop) if (id) P.bag[id]++; P.shop = []; }

export function startRound(L) {
  L.round++; setRound(L.round);
  const rng = lrng(L), A = alive(L);
  for (const P of A) {
    P.income = incomeOf(L.round, P.wonLast, P.gold); P.gold += P.income; P.rerolls = 0; P.merged = [];
    if (P.locked && P.shop.length) P.locked = false;     // the lock held these offers for this round
    else { returnShop(P); drawShop(L, P); }
  }
  // pairings: avoid last round's opponent; an odd one out fights the last fallen fighter
  let best = null, bestBad = 1e9;
  for (let k = 0; k < 30; k++) {
    const ids = rng.shuffle(A.map(p => p.seat));
    const pairs = []; let bad = 0;
    for (let i = 0; i + 1 < ids.length; i += 2) { pairs.push([ids[i], ids[i + 1]]); const lr = L.players[ids[i]].results.at(-1); if (lr && lr.opp === ids[i + 1]) bad++; }
    if (ids.length % 2) { const odd = ids[ids.length - 1]; const lr = L.players[odd].results.at(-1); if (lr && lr.ghost) bad += 2; pairs.push([odd, -1]); }
    if (bad < bestBad) { best = pairs; bestBad = bad; if (!bad) break; }
  }
  L.pairs = best;
  L.ghostOf = A.length % 2 ? L.outOrder.at(-1) : null;
  L.phase = 'shop';
}
export const opponentOf = (L, seat) => { for (const [a, b] of L.pairs) { if (a === seat) return b; if (b === seat) return a; } return null; };

// ---- merging: three cards of one move at one rank become one card of the next rank, in the slot of the first
function mergeAll(P) {
  for (let again = true; again;) {
    again = false;
    for (const id of SOLD) for (let r = 1; r < MAX_RANK; r++) {
      const h = heldOf(P, id, r).concat(P.cards.filter(c => c.id === id && c.rank === r && !P.deck.includes(c.uid) && !P.bench.includes(c.uid)));
      if (h.length < MERGE) continue;
      const [keep, ...gone] = h.slice(0, MERGE);
      for (const g of gone) {
        P.deck = P.deck.map(u => (u === g.uid ? 0 : u)); P.bench = P.bench.filter(u => u !== g.uid);
        P.cards = P.cards.filter(c => c !== g); keep.paid += g.paid;
      }
      keep.rank = r + 1;
      P.merged.push(keep.uid);
      again = true;
    }
  }
}
// ---- moves: buy, place, sell
// where a bought move goes with no place given: a merge needs no room; else the first empty deck slot, else the bench
function autoPlace(P, id) {
  if (completesMerge(P, id)) return { zone: 'merge' };
  const k = P.deck.indexOf(0); if (k >= 0) return { zone: 'deck', at: k };
  if (P.bench.length < BENCH) return { zone: 'bench' };
  return null;
}
const isStarter = (P, uid) => { const c = uid && cardOf(P, uid); return !!c && MOVES[c.id].price === 0; };
export function canPlace(P, id, to) {
  if (completesMerge(P, id)) return true;
  if (!to) return !!autoPlace(P, id);
  if (to.zone === 'bench') return P.bench.length < BENCH;
  if (to.zone === 'deck') { const u = P.deck[to.at]; return !u || isStarter(P, u) || P.bench.length < BENCH; }
  return false;
}
export function canBuy(L, P, i, to) { const id = P.shop[i]; return !!id && P.gold >= priceOf(id) && canPlace(P, id, to); }
// to: { zone: 'deck', at } | { zone: 'bench' } | undefined. Returns the card bought (or the card it merged into).
export function buy(L, P, i, to) {
  if (!canBuy(L, P, i, to)) return null;
  const id = P.shop[i], price = priceOf(id);
  P.shop[i] = null; P.gold -= price;
  const c = { uid: L.uid++, id, rank: 1, paid: price };
  P.cards.push(c);
  const place = completesMerge(P, id) || !to ? autoPlace(P, id) || { zone: 'merge' } : to;
  if (place.zone === 'deck') {
    const old = P.deck[place.at];
    if (old && isStarter(P, old)) P.cards = P.cards.filter(x => x.uid !== old);
    else if (old) P.bench.push(old);
    P.deck[place.at] = c.uid;
  } else if (place.zone === 'bench') P.bench.push(c.uid);
  const before = P.cards.length;
  mergeAll(P);
  if (P.cards.length < before) { const m = cardOf(P, P.merged.at(-1)); return m; }
  return c;
}
export const sellValue = (c) => (!MOVES[c.id].price ? 0 : SELL === 'half' ? Math.floor(c.paid / 2) : SELL * copiesIn(c.rank));
export function sellMove(L, P, uid) {
  const k = P.bench.indexOf(uid); if (k < 0) return false;          // moves are sold from the bench
  const c = cardOf(P, uid);
  P.gold += sellValue(c); if (MOVES[c.id].price) P.bag[c.id] += copiesIn(c.rank);
  P.cards = P.cards.filter(x => x !== c); P.bench.splice(k, 1);
  return true;
}
// rearranging. A move leaves the deck only when another takes its slot: a starting move it pushes out is
// gone, a bought one goes to the bench in the place the other came from.
export function moveTo(P, from, to) {
  if (from.zone === 'deck' && to.zone === 'deck') {
    if (from.at === to.at) return false;
    if (to.insert) { const d = P.deck.slice(); const [a] = d.splice(from.at, 1); d.splice(Math.min(to.at, d.length), 0, a); P.deck = d; }
    else { const a = P.deck[from.at]; P.deck[from.at] = P.deck[to.at]; P.deck[to.at] = a; }
    return true;
  }
  const benchToDeck = (bi, di) => {
    const a = P.bench[bi], b = P.deck[di]; if (a == null) return false;
    P.deck[di] = a;
    if (b && !isStarter(P, b)) P.bench[bi] = b;
    else { P.bench.splice(bi, 1); if (b) P.cards = P.cards.filter(c => c.uid !== b); }
    return true;
  };
  if (from.zone === 'bench' && to.zone === 'deck') return benchToDeck(from.at, to.at);
  if (from.zone === 'deck' && to.zone === 'bench') return to.at < P.bench.length ? benchToDeck(to.at, from.at) : false;
  if (from.zone === 'bench' && to.zone === 'bench') {
    if (from.at >= P.bench.length) return false;
    const b = P.bench.slice(); const [a] = b.splice(from.at, 1); b.splice(Math.min(to.at, b.length), 0, a); P.bench = b; return true;
  }
  return false;
}
export function canReroll(L, P) { return P.gold >= REROLL; }
export function reroll(L, P) { if (!canReroll(L, P)) return false; P.gold -= REROLL; P.rerolls++; returnShop(P); drawShop(L, P); return true; }
export function toggleLock(P) { P.locked = !P.locked; return true; }

// ---- stats and gear
export const stepPrice = (P, k) => STEP_PRICE + STEP_PRICE_UP * (P.steps[k] || 0);
export const canStep = (P, k) => P.gold >= stepPrice(P, k);
export function buyStep(P, k) { if (!(k in STEP) || !canStep(P, k)) return false; P.gold -= stepPrice(P, k); P.steps[k]++; return true; }
export const gearCost = (P, id) => GEAR_PRICE - (P.gear ? GEAR_SELL : 0);
export const canBuyGear = (P, id) => P.gear !== id && P.gold >= gearCost(P, id);
export function buyGear(P, id) { if (!canBuyGear(P, id)) return false; P.gold -= gearCost(P, id); P.gear = id; return true; }

// ---- the round
export function lifeLoss(round, winnerHp, winnerMax) {
  return LIFE_LOSS.base + Math.ceil(round / LIFE_LOSS.roundDiv) + Math.ceil(LIFE_LOSS.share * Math.max(0, winnerHp) / winnerMax);
}
export const lastOf = (P, round) => ({ round, deck: deckCards(P).map(c => (c ? { id: c.id, rank: c.rank } : null)), steps: { ...P.steps }, gear: P.gear });
export const fighterOfLast = (last) => fighterOf(last.deck, last.steps, last.gear);
const blank = () => fighterOf(STARTERS.map(id => ({ id, rank: 1 })).concat([null, null, null]), noSteps(), null);
// every pair fights; losers lose lobby life; the dead are placed. Returns this round's results.
export function resolveRound(L) {
  setRound(L.round);
  for (const P of alive(L)) if (!P.locked) returnShop(P);
  const res = [];
  const ghost = L.ghostOf != null ? L.players[L.ghostOf] : null;
  for (const [a, b] of L.pairs) {
    const A = L.players[a], B = b >= 0 ? L.players[b] : null;
    const fa = fighterOfPlayer(A), fb = B ? fighterOfPlayer(B) : ghost && ghost.last ? fighterOfLast(ghost.last) : blank();
    const r = fight(fa, fb);
    const row = { a, b, ghost: b < 0 ? L.ghostOf : null, winner: r.winner, hp: r.hp, max: r.max, t: r.t, sd: r.sd, loss: [0, 0], fa, fb };
    for (const s of [0, 1]) {
      const P = s === 0 ? A : B; if (!P) continue;
      if (r.winner === s) continue;
      row.loss[s] = r.winner === -1 ? LIFE_LOSS.base + Math.ceil(L.round / LIFE_LOSS.roundDiv) : lifeLoss(L.round, r.hp[1 - s], r.max[1 - s]);
      P.life -= row.loss[s];
    }
    A.results.push({ round: L.round, opp: b, ghost: b < 0, won: r.winner === 0 ? 1 : r.winner === -1 ? 0.5 : 0, loss: row.loss[0] });
    A.wonLast = r.winner === 0;
    if (B) { B.results.push({ round: L.round, opp: a, won: r.winner === 1 ? 1 : r.winner === -1 ? 0.5 : 0, loss: row.loss[1] }); B.wonLast = r.winner === 1; }
    res.push(row);
  }
  for (const P of alive(L)) P.last = lastOf(P, L.round);
  const dead = alive(L).filter(P => P.life <= 0).sort((x, y) => x.life - y.life || x.seat - y.seat);
  let place = alive(L).length;
  for (const P of dead) { P.out = true; P.place = place--; L.outOrder.push(P.seat); if (P.locked) { P.locked = false; returnShop(P); } }
  const left = alive(L);
  if (left.length <= 1) { L.over = true; if (left[0]) left[0].place = 1; }
  L.last = res; L.phase = 'results';
  return res;
}
