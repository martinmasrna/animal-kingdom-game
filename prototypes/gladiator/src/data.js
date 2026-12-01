// Gladiator: every move, stat step, piece of gear and number of the economy, in one place.
// Changing a number is a one-line edit here.

// ------------------------------------------------------------------ moves
// kind: attack, defence, utility (the card's colour; Sting is drawn green for its poison).
// price 0: a starting move (free, never in the shop, sold for nothing).
// The numbers a rank doubles: hit, grow, poison, shield, brace, heal, armour, spd, str.
// Roll, Wind Up and Quick Feet have no number: their time halves at each rank (halves: true).
// E: numbers of the economy overridden for a bot run (node only): ECON='{"PRICE":3}' node econ.mjs
const E = (typeof process !== 'undefined' && process.env && process.env.ECON) ? JSON.parse(process.env.ECON) : {};
const mk = (name, kind, price, time, more = {}) => ({ name, kind, price: price && E.PRICE ? E.PRICE : price, time, ...more });
export const MOVES = {
  PUNCH: mk('Punch', 'attack', 0, 1.0, { hit: 5, hits: 1 }),
  KICK: mk('Kick', 'attack', 0, 1.6, { hit: 9, hits: 1 }),
  GUARD: mk('Guard', 'defence', 0, 0.8, { shield: 5 }),
  IDLE: mk('Idle', 'junk', 0, 1.0, {}),      // what an empty deck slot plays: one second of nothing
  JABS: mk('Jabs', 'attack', 2, 1.2, { hit: 5, hits: 3 }),
  RISING: mk('Rising Strike', 'attack', 2, 1.0, { hit: 6, hits: 1, grow: 3 }),
  STING: mk('Sting', 'attack', 4, 1.0, { poison: 4 }),
  HAYMAKER: mk('Haymaker', 'attack', 6, 3.0, { hit: 45, hits: 1 }),
  BLOCK: mk('Block', 'defence', 2, 0.8, { shield: 12 }),
  BRACE: mk('Brace', 'defence', 2, 0.8, { brace: 3 }),
  ROLL: mk('Roll', 'defence', 4, 0.8, { roll: true, halves: true }),
  SECONDWIND: mk('Second Wind', 'defence', 4, 1.2, { heal: 15, cure: true }),
  IRONSKIN: mk('Iron Skin', 'defence', 6, 1.5, { armour: 25 }),
  WINDUP: mk('Wind Up', 'utility', 2, 1.0, { windup: true, halves: true }),
  QUICK: mk('Quick Feet', 'utility', 4, 0.6, { quick: true, halves: true }),
  MOMENTUM: mk('Momentum', 'utility', 6, 1.5, { spd: 10 }),
  BATTLECRY: mk('Battle Cry', 'utility', 6, 1.5, { str: 3 }),
};
for (const [id, m] of Object.entries(MOVES)) m.id = id;
export const STARTERS = ['PUNCH', 'KICK', 'GUARD'];
export const SOLD = Object.keys(MOVES).filter(id => MOVES[id].price > 0);
export const RANK_MUL = [0, 1, 2, 4];        // each rank doubles the move's number (and halves the time of Roll, Wind Up, Quick Feet)
export const MERGE = 3;                      // three copies of one rank merge into one of the next
export const MAX_RANK = 3;
export const POISON_SECS = 5;                // a dose of poison lasts this long
export const BRACE_HITS = 8;                 // hits one Brace covers
export const ROLL_MUL = 0.5;                 // the hit a Roll meets deals this share
export const WINDUP_MUL = 2;
export const QUICK_MUL = 0.5;

// ------------------------------------------------------------------ stats
// A step costs STEP_PRICE gold and gives the stat this much. Health starts at HEALTH_START.
export const HEALTH_START = 100, HEALTH_ROUND = 30;   // Health in round r: 100 + 30 (r - 1), the same for everyone, plus bought steps
export const STEP_PRICE = E.STEP_PRICE ?? 5, STEP_PRICE_UP = E.STEP_PRICE_UP ?? 1;   // a step costs 5, and 1 more each time that stat is bought
export const STEP = { hp: 30, str: 1, spd: 3, arm: 6 };
export const STAT_KEYS = ['hp', 'str', 'spd', 'arm'];

// ------------------------------------------------------------------ gear: one slot, one piece
export const GEAR_PRICE = 10;
export const GEAR_PCT = 30;
export const OPENER_SECS = 10, ENDURANCE_SECS = 15;
export const GEAR = {
  OPENER: { name: 'Opener' },          // you deal 30% more damage for the first 10 seconds
  LASTSTAND: { name: 'Last Stand' },   // below half Health, hits against you do 30% less damage
  ENDURANCE: { name: 'Endurance' },    // after 20 seconds, you deal 30% more damage
};
for (const [id, g] of Object.entries(GEAR)) g.id = id;
export const GEAR_SELL = Math.floor(GEAR_PRICE / 2);

// ------------------------------------------------------------------ the fight
export const BLEED_START = 40;                               // from this second both fighters bleed
export const BLEED_STEP = 0.01;                              // share of full Health: 1%, then 2%, 3%... every second

// ------------------------------------------------------------------ the round and the shop
export const GOLD_START = E.GOLD_START ?? 3, GOLD_UP = E.GOLD_UP ?? 1, GOLD_CAP = E.GOLD_CAP ?? 10;      // income: 3 in round 1, one more each round, up to 10
export const WIN_GOLD = E.WIN_GOLD ?? 1;                                   // plus this if you won your last fight
export const INTEREST_PER = E.INTEREST_PER ?? 5, INTEREST_CAP = E.INTEREST_CAP ?? 3;             // plus 1 for every 5 gold held, up to 3
export const SHOP_SIZE = 5, REROLL = E.REROLL ?? 1;
export const SELL = E.SELL ?? 'half';                         // gold back per copy sold, or 'half' of what was paid
export const BAG_COPIES = 12;                                // copies of each move in a player's own bag
export const DECK_SIZE = 6, BENCH = 5;

// ------------------------------------------------------------------ the lobby
export const SEATS = 8;
export const LOBBY_LIFE = 40;
// lobby life the loser loses: base + the round / roundDiv (rounded up) + up to share x (winner's Health left / his full Health)
export const LIFE_LOSS = { base: 0, roundDiv: 1, share: 5 };
