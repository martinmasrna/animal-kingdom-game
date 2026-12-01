// Gladiator: every move, every piece of gear and every number of the economy, in one place.
// Changing a number is a one-line edit here.

// ------------------------------------------------------------------ moves
// kind: hit (red), poison (green), guard (blue: Parry), trick (violet: Wind Up, Quick Feet).
// pct: percent of the weapon number per hit; hits: hits per use; poison: Health per second added.
const mkMove = (name, tier, time, kind, more = {}) => ({ name, tier, time, kind, hits: 0, pct: 0, poison: 0, ...more });
export const MOVES = {
  PUNCH: mkMove('Punch', 0, 1.0, 'hit', { pct: 60, hits: 1 }),
  HEAVY: mkMove('Heavy Swing', 1, 2.0, 'hit', { pct: 220, hits: 1 }),
  JABS: mkMove('Jabs', 1, 1.2, 'hit', { pct: 40, hits: 3 }),
  STING: mkMove('Sting', 1, 1.0, 'poison', { poison: 2 }),
  PARRY: mkMove('Parry', 1, 0.6, 'guard'),
  WINDUP: mkMove('Wind Up', 1, 0.8, 'trick'),
  HAYMAKER: mkMove('Haymaker', 2, 3.0, 'hit', { pct: 450, hits: 1 }),
  FLURRY: mkMove('Flurry', 2, 1.5, 'hit', { pct: 40, hits: 5 }),
  VENOM: mkMove('Venom', 2, 1.2, 'poison', { poison: 4 }),
  QUICK: mkMove('Quick Feet', 2, 0.4, 'trick'),
  EXEC: mkMove('Executioner', 3, 4.0, 'hit', { pct: 800, hits: 1 }),
  WHIRL: mkMove('Whirlwind', 3, 2.0, 'hit', { pct: 45, hits: 8 }),
  BLIGHT: mkMove('Blight', 3, 1.5, 'poison', { poison: 8 }),
};
for (const [id, m] of Object.entries(MOVES)) m.id = id;
export const SOLD = Object.keys(MOVES).filter(id => MOVES[id].tier > 0);
export const TIER_PRICE = { 1: 2, 2: 4, 3: 6 };
// rank from the copies held: 1 copy rank 1, 2 or 3 copies rank 2, 4 copies rank 3
export const RANK_COPIES = [0, 1, 2, 4];
export const MAX_COPIES = 4;
export const RANK_MUL = [0, 1, 1.5, 2];      // the number of a hit or poison move
export const RANK_DIV = [0, 1, 1.5, 2];      // the time of Parry, Wind Up, Quick Feet is divided by this
export const WINDUP_MUL = 2;
export const QUICK_MUL = 0.5;

// ------------------------------------------------------------------ gear
export const SLOTS = ['weapon', 'chest', 'ring'];
export const GEAR_PRICE = [0, 10, 25, 50];     // by quality I, II, III
export const BARE = { wn: 10, ph: 0 };         // bare hands
// q[1..3]: what each quality gives. wn: weapon number, ph: per-hit bonus, str, spd, arm, hpb (Health %).
const mkGear = (name, slot, q) => ({ name, slot, q: [null, ...q] });
export const GEAR = {
  HEAVYW: mkGear('Heavy weapon', 'weapon', [{ wn: 20 }, { wn: 30 }, { wn: 45 }]),
  BLADES: mkGear('Light blades', 'weapon', [{ wn: 12, ph: 5 }, { wn: 18, ph: 8 }, { wn: 27, ph: 12 }]),
  DAGGER: mkGear('Dagger', 'weapon', [{ wn: 10, spd: 30 }, { wn: 12, spd: 60 }, { wn: 15, spd: 100 }]),
  PLATE: mkGear('Plate', 'chest', [{ arm: 40 }, { arm: 70 }, { arm: 100 }]),
  PADDED: mkGear('Padded', 'chest', [{ hpb: 25 }, { hpb: 45 }, { hpb: 65 }]),
  RSTR: mkGear('Ring of Strength', 'ring', [{ str: 30 }, { str: 50 }, { str: 70 }]),
  RSPD: mkGear('Ring of Speed', 'ring', [{ spd: 20 }, { spd: 35 }, { spd: 50 }]),
  RARM: mkGear('Ring of Armour', 'ring', [{ arm: 30 }, { arm: 50 }, { arm: 70 }]),
  RHP: mkGear('Ring of Health', 'ring', [{ hpb: 20 }, { hpb: 35 }, { hpb: 50 }]),
};
for (const [id, g] of Object.entries(GEAR)) g.id = id;
export const sellGearValue = (q) => Math.floor(GEAR_PRICE[q] / 2);

// ------------------------------------------------------------------ the fight
export const HEALTH_BASE = 200, HEALTH_STEP = 150;           // Health in round r: (200 + 150 (r - 1)) x (100 + bonus) / 100
export const BLEED_START = 40;                               // from this second both fighters bleed
export const BLEED_STEP = 0.01;                              // share of full Health: 1%, then 2%, 3%... every second

// ------------------------------------------------------------------ the round and the shop
export const STAGES = [1, 5, 9];                             // first round of stages 1, 2, 3
export const GOLD = [0, 10, 14, 18];                         // gold at the start of each shop, by stage
export const WIN_GOLD = 2;                                   // plus this if you won your last fight
export const SHOP_SIZE = 5, REROLL = 1;
export const BAG_COPIES = 6;                                 // copies of each move in a player's own bag
export const TIER_WEIGHTS = [null, [1, 0, 0], [0.55, 0.45, 0], [0.3, 0.4, 0.3]];   // offers by tier, by stage
export const DECK_SIZE = 6, BENCH = 3;

// ------------------------------------------------------------------ the lobby
export const SEATS = 8;
export const LOBBY_LIFE = 40;
// lobby life the loser loses: base + the round / roundDiv (rounded up) + up to share x (winner's Health left / his full Health)
export const LIFE_LOSS = { base: 3, roundDiv: 1.5, share: 10 };
