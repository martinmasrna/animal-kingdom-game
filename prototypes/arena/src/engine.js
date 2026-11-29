// Arena: an eight-fighter lobby where what you buy is cards for a deck, and the fight is your
// deck playing itself against his. This file holds the rules: the cards, the fight (exact, no
// randomness), and the lobby (shop, shared pool, merges, pairings, lobby life).
// Pure from the outside: functions that change a lobby clone it first.

// ------------------------------------------------------------------ numbers
export const TPS = 20;                 // fight ticks per second
export const HEALTH = 100;              // a fighter's Health at the start of every fight
export const SD_START = 40;            // from this second on, both fighters bleed
export const SD_STEP = 1;              // bleed grows by this much every second: 1, 2, 3...
export const DECK_MIN = 3, DECK_MAX = 10, BENCH = 5;
export const LOBBY_LIFE = 40;
export const SHOP_SIZE = 5, REROLL = 1;
export const COPIES = { 1: 9, 2: 7, 3: 5 };    // copies of each card in the shared pool, by tier
export const STARTER = ['JAB', 'JAB', 'CROSS', 'BLOCK'];
export const SPEED_STEP = 0.08;        // each point of Speed takes 8% off every card's time

// permanent improvements: price of the first, and how much each later one adds to the price
export const STATS = {
  hp: { name: 'Health', price: 3, step: 1, add: 10 },
  spd: { name: 'Speed', price: 4, step: 2, add: 1 },
  str: { name: 'Strength', price: 4, step: 2, add: 1 },
  arm: { name: 'Armor', price: 4, step: 2, add: 1 },
};
export const statPrice = (k, bought) => STATS[k].price + STATS[k].step * (bought || 0);

export const goldFor = (round) => Math.min(10, 2 + round);
// which tiers the shop draws from, by round: weights for tier 1, 2, 3
export function tierWeights(round) {
  if (round <= 2) return [1, 0, 0];
  if (round <= 4) return [0.6, 0.4, 0];
  if (round <= 6) return [0.4, 0.4, 0.2];
  return [0.3, 0.4, 0.3];
}
// lobby life the loser of a fight loses
// (the winner's Health left as a share of his full Health: 0 to 8 points; plus a part that grows with the round)
export function lifeLoss(round, winnerHp, winnerMax) { return 1 + Math.ceil(round / 2) + Math.ceil(8 * Math.max(0, winnerHp) / winnerMax); }

// ------------------------------------------------------------------ cards
// kind: hit (red), guard (blue), trick (green). p: numbers, ps: the merged (three copies) numbers.
const K = (name, tier, time, kind, p, ps, text) => ({ name, tier, time, kind, p, ps, text });
export const CARDS = {
  // tier 1
  JAB: K('Jab', 1, 0.6, 'hit', { d: 3 }, { d: 5 }, p => `Hit ${p.d}.`),
  CROSS: K('Cross', 1, 1.0, 'hit', { d: 6 }, { d: 10 }, p => `Hit ${p.d}.`),
  BLOCK: K('Block', 1, 0.6, 'guard', { g: 8 }, { g: 14 }, p => `Guard ${p.g}.`),
  WINDUP: K('Wind Up', 1, 0.8, 'trick', { m: 2 }, { m: 3 }, p => `Your next card hits ${p.m === 2 ? 'double' : 'triple'}.`),
  BRACE: K('Brace', 1, 0.8, 'guard', { r: 2, s: 4 }, { r: 3, s: 5 }, p => `For ${p.s}s, every hit you take loses ${p.r}.`),
  FLURRY: K('Flurry', 1, 1.6, 'hit', { d: 3, n: 4 }, { d: 4, n: 4 }, p => `Hit ${p.d}, ${p.n} times.`),
  AMBUSH: K('Ambush', 1, 1.0, 'hit', { d: 12, e: 2 }, { d: 20, e: 3 }, p => `Hit ${p.d} the first time, then ${p.e}.`),
  RISING: K('Rising Strike', 1, 1.0, 'hit', { d: 2, g: 3 }, { d: 3, g: 4 }, p => `Hit ${p.d}, +${p.g} each time it lands.`),
  // tier 2
  HEAVY: K('Heavy Swing', 2, 2.4, 'hit', { d: 15 }, { d: 25 }, p => `Hit ${p.d}.`),
  COUNTER: K('Counter', 2, 0.8, 'hit', { d: 5, c: 16 }, { d: 8, c: 26 }, p => `Hit ${p.d}. Hit ${p.c} if you stopped a hit in the last 3s.`),
  PARRY: K('Parry', 2, 0.5, 'guard', {}, { back: 6 }, p => p.back ? `Stop the next hit and hit back ${p.back}.` : `Stop the next hit.`),
  TRIP: K('Trip', 2, 1.0, 'trick', { s: 1.0, d: 3 }, { s: 1.5, d: 5 }, p => `First time: his next card is a Stumble (${p.s}s, does nothing). Then hit ${p.d}.`),
  STOPHIT: K('Stop Hit', 2, 0.8, 'hit', { d: 3, t: 1 }, { d: 5, t: 0.6 }, p => `Hit ${p.d}. Cancel his card if it has ${p.t}s or more to go.`),
  BREAK: K('Guard Break', 2, 1.2, 'hit', { d: 7, b: 10 }, { d: 11, b: 15 }, p => `Hit ${p.d} through guard, +${p.b} if he had one.`),
  BARRAGE: K('Barrage', 2, 1.2, 'hit', { d: 2 }, { d: 3 }, p => `Hit ${p.d} once for every card in your deck.`),
  WIND2: K('Second Wind', 2, 1.2, 'guard', { h: 8 }, { h: 14 }, p => `Heal ${p.h}.`),
  QUICK: K('Quick Feet', 2, 0.4, 'trick', { f: 0.5 }, { f: 0.3 }, p => `Your next card takes ${p.f === 0.5 ? 'half' : 'a third of'} its time.`),
  // tier 3
  HAYMAKER: K('Haymaker', 3, 3.2, 'hit', { d: 26 }, { d: 42 }, p => `Hit ${p.d}.`),
  FINISHER: K('Finisher', 3, 1.2, 'hit', { d: 2 }, { d: 3 }, p => `Hit ${p.d} for every card before it in your deck.`),
  WHIRL: K('Whirlwind', 3, 2.0, 'hit', { d: 3, n: 6 }, { d: 4, n: 6 }, p => `Hit ${p.d}, ${p.n} times.`),
  SKIN: K('Iron Skin', 3, 1.0, 'guard', { r: 1 }, { r: 2 }, p => `Rest of the fight: every hit you take loses ${p.r} more.`),
  MOMENTUM: K('Momentum', 3, 0.6, 'trick', { f: 0.1 }, { f: 0.15 }, p => `Rest of the fight: your cards are ${Math.round(p.f * 100)}% faster.`),
  SPIKED: K('Spiked Guard', 3, 0.6, 'guard', { g: 6, back: 8 }, { g: 10, back: 14 }, p => `Guard ${p.g}. If it takes a hit, hit back ${p.back}.`),
  // not sold: what Trip puts into a deck
  STUMBLE: K('Stumble', 0, 0.8, 'dead', {}, {}, () => 'Does nothing.'),
};
for (const [id, c] of Object.entries(CARDS)) c.id = id;
export const SOLD = Object.keys(CARDS).filter(id => CARDS[id].tier > 0);
export const params = (inst) => (inst.star ? CARDS[inst.id].ps : CARDS[inst.id].p);
export const cardText = (inst) => CARDS[inst.id].text(params(inst));
export const isGuardCard = (id) => id === 'BLOCK' || id === 'PARRY' || id === 'SPIKED';
// Guard N: until your next card lands, the first hit you take loses N.

// ------------------------------------------------------------------ the fight
// A fighter: { deck: [{id, star}], hp, spd, str, arm }. Both decks cycle on one clock; a card is
// shown when it starts, charges for its time, then lands. All cards landing on the same tick
// resolve together: guards, heals and self effects first, then hits. Returns
// { winner: 0 | 1 | -1, hp: [a, b], t: ticks, sd: ended in the bleed, log?: events }.
function side(f) {
  return {
    hp: f.hp, max: f.hp, str: f.str || 0, arm: f.arm || 0, spdMul: Math.pow(1 - SPEED_STEP, f.spd || 0),
    deck: f.deck.map((c, i) => ({ id: c.id, star: !!c.star, pos: i, lands: 0 })), size: f.deck.length,
    idx: 0, start: 0, end: 0, mul: 1, haste: 1,
    nextMul: 1, nextFast: 1, guard: null, braces: [], skin: 0, stoppedAt: -1e9, cycle: 0,
  };
}
function cardTicks(S, inst, fast) {
  const t = (inst.id === 'STUMBLE' ? inst.s : CARDS[inst.id].time) * TPS;
  return Math.max(2, Math.round(t * S.spdMul * S.haste * fast));
}
function startCard(S, side, t, log) {
  const inst = S.deck[S.idx];
  const fast = S.nextFast; S.nextFast = 1;
  S.mul = S.nextMul; S.nextMul = 1;
  S.start = t; S.end = t + cardTicks(S, inst, fast);
  if (log) log.push({ t, e: 'start', side, i: S.idx, id: inst.id, star: inst.star, end: S.end, mul: S.mul });
}
function advance(S) { S.idx++; if (S.idx >= S.deck.length) { S.idx = 0; S.cycle++; } }

export function fight(fa, fb, wantLog = false) {
  const F = [side(fa), side(fb)];
  const log = wantLog ? [] : null;
  const sdT = SD_START * TPS;
  let t = 0, bleed = 0, nextBleed = sdT, sd = false;
  startCard(F[0], 0, 0, log); startCard(F[1], 1, 0, log);
  for (let guardN = 0; guardN < 100000; guardN++) {
    t = Math.min(F[0].end, F[1].end, nextBleed);
    const land = [F[0].end === t, F[1].end === t];
    // 1. expire what has run out
    for (const S of F) if (S.braces.length) S.braces = S.braces.filter(b => b.until > t);
    // 2. self effects of landing cards
    const newGuard = [null, null];
    if (log) for (let s = 0; s < 2; s++) if (land[s]) log.push({ t, e: 'land', side: s, i: F[s].idx, id: F[s].deck[F[s].idx].id });
    for (let s = 0; s < 2; s++) if (land[s]) newGuard[s] = selfEffect(F, s, t, log);
    for (let s = 0; s < 2; s++) if (newGuard[s]) F[s].guard = newGuard[s];
    // 3. hits and tricks of landing cards
    const cancel = [false, false];
    for (let s = 0; s < 2; s++) if (land[s]) hitEffect(F, s, t, log, land, cancel);
    // 4. the card that landed has landed: its guard from before ends now, next card starts
    for (let s = 0; s < 2; s++) {
      const S = F[s];
      if (land[s]) {
        if (!newGuard[s] && S.guard && S.guard.by !== t) { if (log) log.push({ t, e: 'guardoff', side: s }); S.guard = null; }
        S.deck[S.idx].lands++;
        advance(S); startCard(S, s, t, log);
      } else if (cancel[s]) {
        if (log) log.push({ t, e: 'cancel', side: s, i: S.idx });
        advance(S); startCard(S, s, t, log);
      }
    }
    // 5. the bleed
    if (t === nextBleed) {
      sd = true; bleed += SD_STEP; nextBleed += TPS;
      for (let s = 0; s < 2; s++) F[s].hp -= bleed;
      if (log) log.push({ t, e: 'bleed', n: bleed, hp: [F[0].hp, F[1].hp] });
    }
    if (F[0].hp <= 0 || F[1].hp <= 0) break;
  }
  const hp = [F[0].hp, F[1].hp];
  const winner = hp[0] > 0 && hp[1] <= 0 ? 0 : hp[1] > 0 && hp[0] <= 0 ? 1 : hp[0] > hp[1] ? 0 : hp[1] > hp[0] ? 1 : -1;
  if (log) log.push({ t, e: 'end', winner, hp });
  return { winner, hp, t, sd, log, decks: wantLog ? F.map(S => S.deck.map(c => ({ id: c.id, star: c.star, s: c.s }))) : null };
}

function selfEffect(F, s, t, log) {
  const S = F[s], inst = S.deck[S.idx], p = params(inst);
  switch (inst.id) {
    case 'BLOCK': if (log) log.push({ t, e: 'guard', side: s, g: p.g }); return { g: p.g, by: t };
    case 'PARRY': if (log) log.push({ t, e: 'guard', side: s, g: 'all' }); return { g: Infinity, back: p.back || 0, by: t };
    case 'SPIKED': if (log) log.push({ t, e: 'guard', side: s, g: p.g, back: p.back }); return { g: p.g, back: p.back, by: t };
    case 'BRACE': S.braces.push({ r: p.r, until: t + p.s * TPS }); if (log) log.push({ t, e: 'brace', side: s, r: p.r, until: t + p.s * TPS }); return null;
    case 'SKIN': S.skin += p.r; if (log) log.push({ t, e: 'skin', side: s, r: S.skin }); return null;
    case 'WIND2': { const h = Math.min(p.h, S.max - S.hp); S.hp += h; if (log) log.push({ t, e: 'heal', side: s, n: h, hp: S.hp }); return null; }
    case 'MOMENTUM': S.haste *= 1 - p.f; if (log) log.push({ t, e: 'haste', side: s, haste: S.haste }); return null;
    case 'WINDUP': S.nextMul = p.m; if (log) log.push({ t, e: 'windup', side: s, m: p.m }); return null;
    case 'QUICK': S.nextFast = p.f; if (log) log.push({ t, e: 'quick', side: s, f: p.f }); return null;
    case 'STUMBLE': if (log) log.push({ t, e: 'stumble', side: s }); return null;
  }
  return null;
}

// one hit of base damage d from side s; through: ignores guard. Returns what reached his Health.
function hit(F, s, t, log, d, through) {
  const A = F[s], D = F[1 - s];
  let dmg = d * A.mul + A.str, stopped = false, broke = false, absorbed = 0;
  if (D.guard && !through) {
    const g = D.guard;
    absorbed = Math.min(dmg, g.g); dmg -= absorbed; stopped = true;
    D.guard = null; D.stoppedAt = t;
    if (log) log.push({ t, e: 'block', side: 1 - s, n: absorbed, all: g.g === Infinity });
    if (g.back) { A.hp -= g.back; if (log) log.push({ t, e: 'dmg', side: s, n: g.back, hp: A.hp, back: true }); }
  } else if (D.guard && through) { broke = true; D.guard = null; if (log) log.push({ t, e: 'guardbreak', side: 1 - s }); }
  let red = D.arm + D.skin;
  for (const b of D.braces) red += b.r;
  const before = dmg;
  dmg = Math.max(0, dmg - red);
  D.hp -= dmg;
  if (log) log.push({ t, e: 'dmg', side: 1 - s, n: dmg, hp: D.hp, soaked: before - dmg, stopped: stopped && dmg === 0 });
  return { dmg, broke };
}

function hitEffect(F, s, t, log, land, cancel) {
  const S = F[s], O = F[1 - s], inst = S.deck[S.idx], p = params(inst);
  switch (inst.id) {
    case 'JAB': case 'CROSS': case 'HEAVY': case 'HAYMAKER': hit(F, s, t, log, p.d); break;
    case 'FLURRY': case 'WHIRL': for (let k = 0; k < p.n; k++) hit(F, s, t, log, p.d); break;
    case 'AMBUSH': hit(F, s, t, log, inst.lands === 0 ? p.d : p.e); break;
    case 'RISING': hit(F, s, t, log, p.d + p.g * inst.lands); break;
    case 'COUNTER': hit(F, s, t, log, t - S.stoppedAt <= 3 * TPS ? p.c : p.d); break;
    case 'BARRAGE': for (let k = 0; k < S.size; k++) hit(F, s, t, log, p.d); break;
    case 'FINISHER': hit(F, s, t, log, p.d * inst.pos); break;
    case 'BREAK': { const had = !!O.guard; hit(F, s, t, log, p.d + (had ? p.b : 0), true); break; }
    case 'STOPHIT': {
      hit(F, s, t, log, p.d);
      if (!land[1 - s] && !cancel[1 - s] && O.deck[O.idx].id !== 'STUMBLE' && O.end - t >= p.t * TPS) cancel[1 - s] = true;
      break;
    }
    case 'TRIP': {
      if (inst.lands > 0) { hit(F, s, t, log, p.d); break; }
      const st = { id: 'STUMBLE', star: false, pos: -1, lands: 0, s: p.s };
      O.deck.splice(O.idx + 1, 0, st);
      if (log) log.push({ t, e: 'trip', side: 1 - s, at: O.idx + 1, s: p.s });
      break;
    }
  }
}

// ------------------------------------------------------------------ randomness (lobby only)
export function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  const r = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  r.int = (n) => Math.floor(r() * n);
  r.pick = (arr) => arr[Math.floor(r() * arr.length)];
  r.shuffle = (arr) => { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; };
  r.state = () => a; r.set = (v) => { a = v; };
  return r;
}

// ------------------------------------------------------------------ the lobby
// The lobby is one plain object (saved as JSON). Lobby functions change it in place.
// A player owns cards (uid, id, star); his deck is an ordered list of owned uids, the rest is his bench.
export const SEATS = 8;
export const sellValue = (c) => (c.star ? 3 : 1);
export const priceOf = (id) => CARDS[id].tier;
const OWN_MAX = DECK_MAX + BENCH;

function lrng(L) {
  const r = () => { L.rs = (L.rs + 0x6D2B79F5) | 0; let a = L.rs, t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  r.int = (n) => Math.floor(r() * n);
  r.shuffle = (arr) => { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; };
  return r;
}

export function newLobby(seed, styles, humanSeat = 0) {
  const L = { v: 1, seed, rs: (seed * 2654435761) | 0 || 1, round: 0, uid: 1, pool: {}, players: [], pairs: [], ghostOf: null, last: [], over: false, outOrder: [] };
  for (const id of SOLD) L.pool[id] = COPIES[CARDS[id].tier];
  for (let i = 0; i < SEATS; i++) {
    const P = { seat: i, human: i === humanSeat, style: styles[i], life: LOBBY_LIFE, gold: 0, owned: [], deck: [], stats: { hp: 0, spd: 0, str: 0, arm: 0 }, bought: { hp: 0, spd: 0, str: 0, arm: 0 }, shop: [], last: null, results: [], out: false, place: 0, rerolls: 0 };
    for (const id of STARTER) { const c = { uid: L.uid++, id, star: false, pc: 0 }; P.owned.push(c); P.deck.push(c.uid); }
    L.players.push(P);
  }
  startRound(L);
  return L;
}
export const alive = (L) => L.players.filter(p => !p.out);
export const cardOf = (P, uid) => P.owned.find(c => c.uid === uid);
export const deckCards = (P) => P.deck.map(u => cardOf(P, u));
export const benchCards = (P) => P.owned.filter(c => !P.deck.includes(c.uid));

function drawShop(L, P) {
  const rng = lrng(L), w = tierWeights(L.round);
  P.shop = [];
  for (let k = 0; k < SHOP_SIZE; k++) {
    const left = [1, 2, 3].map(t => (w[t - 1] > 0 ? SOLD.filter(id => CARDS[id].tier === t).reduce((a, id) => a + L.pool[id], 0) : 0));
    let tot = 0; const tw = left.map((n, i) => (n > 0 ? w[i] : 0)); tot = tw.reduce((a, b) => a + b, 0);
    if (!tot) { P.shop.push(null); continue; }
    let x = rng() * tot, tier = 1; for (let i = 0; i < 3; i++) { x -= tw[i]; if (x <= 0) { tier = i + 1; break; } }
    const ids = SOLD.filter(id => CARDS[id].tier === tier && L.pool[id] > 0);
    let n = ids.reduce((a, id) => a + L.pool[id], 0), y = rng() * n, pick = ids[ids.length - 1];
    for (const id of ids) { y -= L.pool[id]; if (y < 0) { pick = id; break; } }
    L.pool[pick]--; P.shop.push(pick);
  }
}
function returnShop(L, P) { for (const id of P.shop) if (id) L.pool[id]++; P.shop = []; }

export function startRound(L) {
  L.round++;
  const rng = lrng(L), A = alive(L);
  for (const P of A) { P.gold = goldFor(L.round); P.rerolls = 0; }
  // shops are drawn in a random seat order, from the one shared pool
  for (const P of rng.shuffle(A.slice())) drawShop(L, P);
  // pairings: avoid last round's opponent; an odd one out fights the ghost of the last fighter out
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

// can P hold one more card? (a third copy merges, so it needs no room)
const completesMerge = (P, id) => P.owned.filter(c => c.id === id && !c.star).length >= 2;
export function canBuy(L, P, i) {
  const id = P.shop[i];
  return !!id && P.gold >= priceOf(id) && (P.owned.length < OWN_MAX || completesMerge(P, id));
}
export function buy(L, P, i) {
  if (!canBuy(L, P, i)) return false;
  const id = P.shop[i]; P.shop[i] = null; P.gold -= priceOf(id);
  const c = { uid: L.uid++, id, star: false, pc: 1 };
  P.owned.push(c);
  if (P.deck.length < DECK_MAX) P.deck.push(c.uid);
  mergeIfThree(L, P, id);
  return c;
}
// three plain copies become one merged copy, where the first of them sat
export function mergeIfThree(L, P, id) {
  const same = P.owned.filter(c => c.id === id && !c.star);
  if (same.length < 3) return null;
  const three = same.slice(0, 3);
  const inDeck = three.map(c => P.deck.indexOf(c.uid)).filter(i => i >= 0);
  const star = { uid: L.uid++, id, star: true, pc: three.reduce((a, c) => a + (c.pc ?? 1), 0) };
  const at = inDeck.length ? Math.min(...inDeck) : -1;
  if (at >= 0) P.deck[at] = star.uid;
  P.deck = P.deck.filter(u => !three.some(c => c.uid === u));
  P.owned = P.owned.filter(c => !three.includes(c));
  P.owned.push(star);
  if (at < 0 && P.deck.length < DECK_MAX) P.deck.push(star.uid);
  return star;
}
export function canSell(L, P, uid) { return !!cardOf(P, uid) && !(P.deck.includes(uid) && P.deck.length <= DECK_MIN && benchCards(P).length === 0); }
export function sell(L, P, uid) {
  const c = cardOf(P, uid); if (!c || !canSell(L, P, uid)) return false;
  P.owned = P.owned.filter(x => x !== c); P.deck = P.deck.filter(u => u !== uid);
  P.gold += sellValue(c);
  L.pool[c.id] += c.pc ?? 1;     // starter copies came from outside the pool and do not go into it
  // keep the deck at its minimum from the bench
  while (P.deck.length < DECK_MIN && benchCards(P).length) P.deck.push(benchCards(P)[0].uid);
  return true;
}
export function canReroll(L, P) { return P.gold >= REROLL; }
export function reroll(L, P) { if (!canReroll(L, P)) return false; P.gold -= REROLL; P.rerolls++; returnShop(L, P); drawShop(L, P); return true; }
export function canBuyStat(L, P, k) { return P.gold >= statPrice(k, P.bought[k]); }
export function buyStat(L, P, k) { if (!canBuyStat(L, P, k)) return false; P.gold -= statPrice(k, P.bought[k]); P.bought[k]++; P.stats[k] += STATS[k].add; return true; }
// set the deck: an order of owned uids, DECK_MIN..DECK_MAX, the rest on the bench (at most BENCH)
export function deckOk(P, uids) {
  return uids.length >= DECK_MIN && uids.length <= DECK_MAX && new Set(uids).size === uids.length && uids.every(u => cardOf(P, u)) && P.owned.length - uids.length <= BENCH;
}
export function setDeck(L, P, uids) { if (!deckOk(P, uids)) return false; P.deck = uids.slice(); return true; }

export const fighterOfPlayer = (P) => ({ deck: deckCards(P).map(c => ({ id: c.id, star: c.star })), hp: HEALTH + P.stats.hp, spd: P.stats.spd, str: P.stats.str, arm: P.stats.arm });

// every pair fights; losers lose lobby life; the dead are placed. Returns this round's results.
export function resolveRound(L) {
  for (const P of alive(L)) returnShop(L, P);
  const res = [];
  const ghost = L.ghostOf != null ? L.players[L.ghostOf] : null;
  for (const [a, b] of L.pairs) {
    const A = L.players[a], B = b >= 0 ? L.players[b] : null;
    const fa = fighterOfPlayer(A), fb = B ? fighterOfPlayer(B) : ghost && ghost.last ? { ...ghost.last.fighter } : fighterOfPlayer(A);
    const r = fight(fa, fb);
    const row = { a, b, ghost: b < 0 ? L.ghostOf : null, winner: r.winner, hp: r.hp, t: r.t, sd: r.sd, loss: [0, 0], fa, fb };
    for (const s of [0, 1]) {
      const P = s === 0 ? A : B; if (!P) continue;
      if (r.winner === s) continue;
      row.loss[s] = r.winner === -1 ? 1 + Math.ceil(L.round / 2) : lifeLoss(L.round, r.hp[1 - s], (s === 0 ? fb : fa).hp);
      P.life -= row.loss[s];
    }
    A.results.push({ round: L.round, opp: b, ghost: b < 0, won: r.winner === 0 ? 1 : r.winner === -1 ? 0.5 : 0, loss: row.loss[0] });
    if (B) B.results.push({ round: L.round, opp: a, won: r.winner === 1 ? 1 : r.winner === -1 ? 0.5 : 0, loss: row.loss[1] });
    res.push(row);
  }
  for (const P of alive(L)) P.last = { round: L.round, deck: deckCards(P).map(c => ({ id: c.id, star: c.star })), stats: { ...P.stats }, fighter: fighterOfPlayer(P) };
  // the dead: worse life is a worse place; ties by who had less life before (fewer wins), then seat
  const dead = alive(L).filter(P => P.life <= 0).sort((x, y) => x.life - y.life || x.seat - y.seat);
  let place = alive(L).length;
  for (const P of dead) { P.out = true; P.place = place--; L.outOrder.push(P.seat); }
  const left = alive(L);
  if (left.length <= 1) { L.over = true; if (left[0]) left[0].place = 1; }
  L.last = res; L.phase = 'results';
  return res;
}
