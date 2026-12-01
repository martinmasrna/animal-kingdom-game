// Gladiator: the rules. The fight (exact, no randomness) and the lobby (gold, own bag of moves,
// shop, ranks, gear, deck and bench, pairings, lobby life). Numbers live in data.js.
import { MOVES, SOLD, TIER_PRICE, RANK_COPIES, MAX_COPIES, RANK_MUL, RANK_DIV, WINDUP_MUL, QUICK_MUL, SLOTS, GEAR, GEAR_PRICE, BARE, sellGearValue,
  HEALTH_BASE, HEALTH_STEP, BLEED_START, BLEED_STEP, STAGES, GOLD, WIN_GOLD, SHOP_SIZE, REROLL, BAG_COPIES, TIER_WEIGHTS, DECK_SIZE, BENCH,
  SEATS, LOBBY_LIFE, LIFE_LOSS } from './data.js';

export const rankOf = (n) => (n >= RANK_COPIES[3] ? 3 : n >= RANK_COPIES[2] ? 2 : 1);
export const stageOf = (round) => (round >= STAGES[2] ? 3 : round >= STAGES[1] ? 2 : 1);
export const healthBase = (round) => HEALTH_BASE + HEALTH_STEP * (Math.max(1, round) - 1);
export const incomeOf = (round, wonLast) => GOLD[stageOf(round)] + (wonLast ? WIN_GOLD : 0);

// ------------------------------------------------------------------ stats from gear
// gear: { weapon: {id, q} | null, chest, ring }. Returns { wn, ph, str, spd, arm, hpb }.
export function gearStats(gear) {
  const s = { wn: BARE.wn, ph: BARE.ph, str: 0, spd: 0, arm: 0, hpb: 0 };
  for (const slot of SLOTS) {
    const g = gear && gear[slot]; if (!g) continue;
    const q = GEAR[g.id].q[g.q];
    for (const k of Object.keys(q)) { if (k === 'wn') s.wn = q.wn; else s[k] += q[k]; }
  }
  return s;
}
// a fighter for the fight: deck [{id, rank}], full Health and stats
export function fighterOf(deck, gear, round) {
  const s = gearStats(gear);
  return { deck: deck.map(c => ({ id: c.id, rank: c.rank || 1 })), hp: healthBase(round) * (100 + s.hpb) / 100, ...s };
}

// ------------------------------------------------------------------ one move, as numbers
export function moveTime(id, rank, spd) {
  const m = MOVES[id];
  const t = m.kind === 'guard' || m.kind === 'trick' ? m.time / RANK_DIV[rank] : m.time;
  return t * 100 / (100 + (spd || 0));
}
// damage of one hit before the defender's Armour (doubled for Wind Up)
export function hitDamage(id, rank, f, doubled = false) {
  const m = MOVES[id];
  return (f.wn * m.pct / 100 + f.ph) * RANK_MUL[rank] * (doubled ? WINDUP_MUL : 1) * (100 + (f.str || 0)) / 100;
}
export const afterArmour = (d, arm) => d * 100 / (100 + (arm || 0));
export const poisonOf = (id, rank, doubled = false) => MOVES[id].poison * RANK_MUL[rank] * (doubled ? WINDUP_MUL : 1);

// ------------------------------------------------------------------ the fight
// Both decks loop on one clock. Time is continuous; poison drains continuously; the bleed takes a
// growing share of full Health every second from BLEED_START. Returns
// { winner: 0 | 1 | -1, hp, max, t, sd, stats: per side { dmg: [per deck slot], poison, bleed, stopped, hitsTaken }, log? }.
const EPS = 1e-9;
function side(f) {
  return {
    f, hp: f.hp, max: f.hp, deck: f.deck, idx: 0, start: 0, end: 0, half: false, dbl: false, curHalf: false,
    parry: null, poison: 0, lands: 0,
    st: { dmg: f.deck.map(() => 0), poison: 0, bleed: 0, stopped: 0, hits: 0 },
  };
}
function startMove(S, s, t, log) {
  const c = S.deck[S.idx];
  S.curHalf = S.half; S.half = false;
  S.start = t; S.end = t + moveTime(c.id, c.rank, S.f.spd) * (S.curHalf ? QUICK_MUL : 1);
  if (log) log.push({ t, e: 'start', side: s, i: S.idx, end: S.end, half: S.curHalf });
}
export function fight(fa, fb, wantLog = false) {
  const F = [side(fa), side(fb)];
  const log = wantLog ? [] : null;
  const snap = () => [F[0].hp, F[1].hp];
  let t = 0, bleed = 0, nextBleed = BLEED_START, sd = false, over = false;
  startMove(F[0], 0, 0, log); startMove(F[1], 1, 0, log);
  for (let guard = 0; guard < 100000 && !over; guard++) {
    let tn = Math.min(F[0].end, F[1].end, nextBleed);
    // poison drains between events; a fighter may fall to it before the next event
    let tDie = Infinity;
    for (let s = 0; s < 2; s++) { const r = F[1 - s].poison; if (r > 0 && F[s].hp > 0) tDie = Math.min(tDie, t + F[s].hp / r); }
    const dies = tDie < tn - EPS;
    if (dies) tn = tDie;
    const dt = tn - t;
    for (let s = 0; s < 2; s++) { const r = F[1 - s].poison; if (r > 0) { F[s].hp -= r * dt; F[1 - s].st.poison += r * dt; } }
    t = tn;
    if (dies) {
      for (const S of F) if (S.hp < 1e-6) S.hp = Math.min(0, S.hp);
      if (log) log.push({ t, e: 'tick', hp: snap() });
      break;
    }
    const land = [Math.abs(F[0].end - t) < EPS, Math.abs(F[1].end - t) < EPS];
    // 1. Parry, Wind Up and Quick Feet of landing moves
    for (let s = 0; s < 2; s++) if (land[s]) {
      const S = F[s], c = S.deck[S.idx];
      S.lands++;
      if (log) log.push({ t, e: 'land', side: s, i: S.idx, hp: snap() });
      if (c.id === 'PARRY') { S.parry = { by: S.lands }; if (log) log.push({ t, e: 'parry', side: s }); }
      else if (c.id === 'WINDUP') { S.dbl = true; if (log) log.push({ t, e: 'windup', side: s }); }
      else if (c.id === 'QUICK') { S.half = true; if (log) log.push({ t, e: 'quick', side: s }); }
    }
    // 2. hits and poison
    for (let s = 0; s < 2; s++) if (land[s]) {
      const S = F[s], D = F[1 - s], c = S.deck[S.idx], m = MOVES[c.id];
      if (m.kind === 'hit') {
        const dbl = S.dbl; S.dbl = false;
        const raw = afterArmour(hitDamage(c.id, c.rank, S.f, dbl), D.f.arm);
        let sum = 0, stopped = 0;
        for (let k = 0; k < m.hits; k++) {
          if (D.parry) { D.parry = null; D.st.stopped++; stopped++; continue; }
          D.hp -= raw; sum += raw; S.st.hits++;
        }
        S.st.dmg[S.idx] += sum;
        if (log) log.push({ t, e: 'hit', side: 1 - s, from: s, i: S.idx, n: sum, each: raw, k: m.hits - stopped, stopped, dbl, hp: snap() });
      } else if (m.kind === 'poison') {
        const dbl = S.dbl; S.dbl = false;
        const p = poisonOf(c.id, c.rank, dbl);
        S.poison += p;
        if (log) log.push({ t, e: 'poison', side: 1 - s, from: s, i: S.idx, n: p, rate: S.poison, dbl, hp: snap() });
      }
    }
    // 3. a Parry from before this landing is gone; the next move starts
    for (let s = 0; s < 2; s++) if (land[s]) {
      const S = F[s];
      if (S.parry && S.parry.by !== S.lands) { S.parry = null; if (log) log.push({ t, e: 'parryoff', side: s }); }
      S.idx = (S.idx + 1) % S.deck.length;
      startMove(S, s, t, log);
    }
    // 4. the bleed
    if (Math.abs(t - nextBleed) < EPS) {
      sd = true; bleed += BLEED_STEP; nextBleed += 1;
      for (const S of F) { const n = bleed * S.max; S.hp -= n; S.st.bleed += n; }
      if (log) log.push({ t, e: 'bleed', share: bleed, hp: snap() });
    }
    if (F[0].hp <= EPS || F[1].hp <= EPS) over = true;
  }
  const hp = snap();
  const winner = hp[0] > 0 && hp[1] <= 0 ? 0 : hp[1] > 0 && hp[0] <= 0 ? 1 : hp[0] > hp[1] ? 0 : hp[1] > hp[0] ? 1 : -1;
  if (log) log.push({ t, e: 'end', winner, hp });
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
// The lobby is one plain object (saved as JSON). A player owns moves { uid, id, n (copies), paid };
// his deck is six slots, each an owned uid or 0 for a Punch; his bench is up to three uids.
export const priceOf = (id) => TIER_PRICE[MOVES[id].tier];
export function newLobby(seed, styles, humanSeat = 0) {
  const L = { v: 2, seed, rs: (seed * 2654435761) | 0 || 1, round: 0, uid: 1, players: [], pairs: [], ghostOf: null, last: [], over: false, outOrder: [] };
  for (let i = 0; i < SEATS; i++) {
    const P = { seat: i, human: i === humanSeat, style: styles[i], life: LOBBY_LIFE, gold: 0, owned: [], deck: Array(DECK_SIZE).fill(0), bench: [],
      gear: { weapon: null, chest: null, ring: null }, bag: {}, shop: [], rerolls: 0, last: null, results: [], out: false, place: 0, wonLast: false, goal: null, income: 0 };
    for (const id of SOLD) P.bag[id] = BAG_COPIES;
    L.players.push(P);
  }
  startRound(L);
  return L;
}
export const alive = (L) => L.players.filter(p => !p.out);
export const moveOf = (P, uid) => P.owned.find(c => c.uid === uid);
// the deck as moves: { id, rank, uid (0 for Punch), n }
export const deckMoves = (P) => P.deck.map(u => { if (!u) return { id: 'PUNCH', rank: 1, uid: 0, n: 1 }; const c = moveOf(P, u); return { id: c.id, rank: rankOf(c.n), uid: u, n: c.n }; });
export const benchMoves = (P) => P.bench.map(u => { const c = moveOf(P, u); return { id: c.id, rank: rankOf(c.n), uid: u, n: c.n }; });
export const statsOf = (P) => gearStats(P.gear);
export const fighterOfPlayer = (P, round) => fighterOf(deckMoves(P), P.gear, round);

function drawShop(L, P) {
  const rng = lrng(L), w = TIER_WEIGHTS[stageOf(L.round)];
  P.shop = [];
  for (let k = 0; k < SHOP_SIZE; k++) {
    const left = [1, 2, 3].map(t => (w[t - 1] > 0 ? SOLD.filter(id => MOVES[id].tier === t).reduce((a, id) => a + P.bag[id], 0) : 0));
    const tw = left.map((n, i) => (n > 0 ? w[i] : 0)), tot = tw.reduce((a, b) => a + b, 0);
    if (!tot) { P.shop.push(null); continue; }
    let x = rng() * tot, tier = 1; for (let i = 0; i < 3; i++) { x -= tw[i]; if (x <= 0) { tier = i + 1; break; } }
    const ids = SOLD.filter(id => MOVES[id].tier === tier && P.bag[id] > 0);
    let y = rng() * ids.reduce((a, id) => a + P.bag[id], 0), pick = ids[ids.length - 1];
    for (const id of ids) { y -= P.bag[id]; if (y < 0) { pick = id; break; } }
    P.bag[pick]--; P.shop.push(pick);
  }
}
function returnShop(P) { for (const id of P.shop) if (id) P.bag[id]++; P.shop = []; }

export function startRound(L) {
  L.round++;
  const rng = lrng(L), A = alive(L);
  for (const P of A) { P.income = incomeOf(L.round, P.wonLast); P.gold += P.income; P.rerolls = 0; returnShop(P); drawShop(L, P); }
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

// ---- moves: buy, place, sell
const ownedOfId = (P, id) => P.owned.find(c => c.id === id);
// where a bought move would go with no place given: merges, else the first Punch, else the bench
function autoPlace(P, id) {
  if (ownedOfId(P, id)) return { merge: true };
  const k = P.deck.indexOf(0); if (k >= 0) return { zone: 'deck', at: k };
  if (P.bench.length < BENCH) return { zone: 'bench' };
  return null;
}
export function canBuy(L, P, i, to) {
  const id = P.shop[i]; if (!id || P.gold < priceOf(id)) return false;
  const own = ownedOfId(P, id);
  if (own) return own.n < MAX_COPIES;
  if (!to) return !!autoPlace(P, id);
  if (to.zone === 'bench') return P.bench.length < BENCH;
  if (to.zone === 'deck') { const u = P.deck[to.at]; return u === 0 || P.bench.length < BENCH; }
  return false;
}
// to: { zone: 'deck', at } | { zone: 'bench' } | undefined. Returns the move bought (or merged into).
export function buy(L, P, i, to) {
  if (!canBuy(L, P, i, to)) return null;
  const id = P.shop[i], price = priceOf(id);
  P.shop[i] = null; P.gold -= price;
  const own = ownedOfId(P, id);
  if (own) { own.n++; own.paid += price; return own; }
  const c = { uid: L.uid++, id, n: 1, paid: price };
  P.owned.push(c);
  const place = to || autoPlace(P, id);
  if (place.zone === 'deck') { const u = P.deck[place.at]; if (u) P.bench.push(u); P.deck[place.at] = c.uid; }
  else P.bench.push(c.uid);
  return c;
}
export const moveSellValue = (c) => Math.floor(c.paid / 2);
export function sellMove(L, P, uid) {
  const c = moveOf(P, uid); if (!c) return false;
  P.gold += moveSellValue(c); P.bag[c.id] += c.n;
  P.owned = P.owned.filter(x => x !== c);
  P.deck = P.deck.map(u => (u === uid ? 0 : u)); P.bench = P.bench.filter(u => u !== uid);
  return true;
}
// rearranging: deck slot or bench place to deck slot or bench place; swaps when the target is filled
export function moveTo(P, from, to) {
  const get = (z) => (z.zone === 'deck' ? P.deck[z.at] : P.bench[z.at]);
  const a = get(from); if (a == null || (from.zone === 'bench' && !a)) return false;
  if (from.zone === 'deck' && to.zone === 'deck') {
    if (to.insert) { const d = P.deck.slice(); d.splice(from.at, 1); d.splice(Math.min(to.at, d.length), 0, a); P.deck = d; }
    else { const b = P.deck[to.at]; P.deck[to.at] = a; P.deck[from.at] = b; }
    return true;
  }
  if (from.zone === 'bench' && to.zone === 'deck') {
    const b = P.deck[to.at]; P.deck[to.at] = a;
    if (b) P.bench[from.at] = b; else P.bench.splice(from.at, 1);
    return true;
  }
  if (from.zone === 'deck' && to.zone === 'bench') {
    const b = P.bench[to.at];
    if (!a) { if (b == null) return false; P.deck[from.at] = b; P.bench.splice(to.at, 1); return true; }   // a Punch is gone
    if (b != null) { P.bench[to.at] = a; P.deck[from.at] = b; return true; }
    if (P.bench.length >= BENCH) return false;
    P.bench.push(a); P.deck[from.at] = 0; return true;
  }
  if (from.zone === 'bench' && to.zone === 'bench') { const b = P.bench.slice(); b.splice(from.at, 1); b.splice(Math.min(to.at, b.length), 0, a); P.bench = b; return true; }
  return false;
}
export function setOrder(P, uids) { if (uids.length !== DECK_SIZE) return false; P.deck = uids.slice(); return true; }
export function canReroll(L, P) { return P.gold >= REROLL; }
export function reroll(L, P) { if (!canReroll(L, P)) return false; P.gold -= REROLL; P.rerolls++; returnShop(P); drawShop(L, P); return true; }

// ---- gear
export const gearPrice = (q) => GEAR_PRICE[q];
export function gearCost(P, id, q) {
  const old = P.gear[GEAR[id].slot];
  return GEAR_PRICE[q] - (old ? sellGearValue(old.q) : 0);
}
export function canBuyGear(P, id, q) {
  const old = P.gear[GEAR[id].slot];
  if (old && old.id === id && old.q === q) return false;
  return P.gold >= gearCost(P, id, q);
}
export function buyGear(P, id, q) {
  if (!canBuyGear(P, id, q)) return false;
  P.gold -= gearCost(P, id, q); P.gear[GEAR[id].slot] = { id, q };
  return true;
}
export function sellGear(P, slot) { const g = P.gear[slot]; if (!g) return false; P.gold += sellGearValue(g.q); P.gear[slot] = null; return true; }

// ---- the round
export function lifeLoss(round, winnerHp, winnerMax) {
  return LIFE_LOSS.base + Math.ceil(round / LIFE_LOSS.roundDiv) + Math.ceil(LIFE_LOSS.share * Math.max(0, winnerHp) / winnerMax);
}
export const lastOf = (P, round) => ({ round, deck: deckMoves(P).map(c => ({ id: c.id, rank: c.rank })), gear: JSON.parse(JSON.stringify(P.gear)) });
export const fighterOfLast = (last, round) => fighterOf(last.deck, last.gear, round);
// every pair fights; losers lose lobby life; the dead are placed. Returns this round's results.
export function resolveRound(L) {
  for (const P of alive(L)) returnShop(P);
  const res = [];
  const ghost = L.ghostOf != null ? L.players[L.ghostOf] : null;
  for (const [a, b] of L.pairs) {
    const A = L.players[a], B = b >= 0 ? L.players[b] : null;
    const fa = fighterOfPlayer(A, L.round), fb = B ? fighterOfPlayer(B, L.round) : ghost && ghost.last ? fighterOfLast(ghost.last, L.round) : fighterOf(Array(DECK_SIZE).fill({ id: 'PUNCH' }), {}, L.round);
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
  for (const P of dead) { P.out = true; P.place = place--; L.outOrder.push(P.seat); }
  const left = alive(L);
  if (left.length <= 1) { L.over = true; if (left[0]) left[0].place = 1; }
  L.last = res; L.phase = 'results';
  return res;
}
