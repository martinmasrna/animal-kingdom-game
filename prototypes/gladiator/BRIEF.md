# Gladiator: moves, gear and a fight that plays itself

## What this is for

A designer is shaping a deckbuilder autobattler: a lobby of eight, each player builds a fighter between fights, and the fights play themselves. The earlier prototype in `game/prototypes/arena/` tested whether such a fight is worth watching. This one tests the layer above the fight: how a player gets stronger. He will play it for an hour or more to get the feel. Reasoning and simulation cannot tell him; only playing can.

He is the fighter. The fighter has a deck of six fighting moves, three pieces of gear (a weapon, a breastplate, a ring) and four stats. Gear sets the stats, and the stats change what the moves do. The toy exists to let him feel three things, and everything you build serves them:

1. **Is spending gold each round a real choice?** Gold is kept between rounds. Moves are cheap and bought often; gear is dear and saved for. Buy a move now, hold for a weapon, or wait for the next tier?
2. **Does his deck decide which gear he wants?** A deck of big slow hits, a deck of many small hits and a poison deck should shop for different weapons, breastplates and rings.
3. **Can he read the fight?** After watching one, does he know what his build did and what it lacks?

The moves, gear, numbers and rules below were agreed with him as a starting point. **Build them as written; do not redesign them.** Change a number or a rule only when the game is broken without the change (a fight that cannot end, a purchase nobody can ever afford, a build that cannot lose), and list every change in REPORT.md with the reason. Where this brief is silent, decide the simplest thing and list that too. Never recreate a specific existing game (its cards, names, characters, look); genre mechanics are free to use.

## Start from Arena

Read `game/prototypes/arena/RULES.md` and `REPORT.md`, then copy Arena's code into `game/prototypes/gladiator/` and change it: `src/engine.js`, `src/bot.js`, `src/ui.js`, `src/page.html`, `src/style.css`, `build.mjs`, `check.mjs`, `sanity.mjs`, `shoot.mjs`. The fight clock, the lobby of eight, pairing, scouting, lobby life, the fight screen, the speed control, the saved state and the build into one file all carry over. What goes: Arena's cards, the pool shared by the lobby, gold that expires, the improvements, a deck of 3 to 10 cards, three-copy merges.

## The fight

- Both fighters start every fight at full Health. Each plays the first move of his deck: it charges for its time, then lands; then the next move; the deck of six loops in its set order for the whole fight. Both decks run on one clock. Nothing in a fight is random.
- A fighter has four stats, all from gear: **Strength**, **Speed**, **Armour** and a **Health bonus** in percent. With no gear all four are 0. The same stat from two pieces adds up.
- **Time:** a move takes its time × 100 / (100 + Speed).
- **A hit** does (weapon number × the move's percent + the weapon's per-hit bonus) × (100 + Strength) / 100. The defender takes that × 100 / (100 + his Armour). A move with several hits does this once per hit, all when it lands.
- **Poison N:** from then on the enemy loses N Health per second until the fight ends. Poison adds up. Armour, Parry and Strength do nothing to it.
- **Parry** stops the next single hit you take, entirely (one hit of a several-hit move). It is up only until your next move lands, then it is gone, used or not.
- **Wind Up** doubles your next move that hits or poisons: every hit of it, per-hit bonus included, or its poison number. It waits through Parry and Quick Feet.
- **Quick Feet:** your next move, whatever it is, takes half its time.
- Moves landing at the same instant: Parry, Wind Up and Quick Feet first, then hits and poison.
- **Rank** multiplies the whole hit, per-hit bonus included, or the poison number: ×1.5 at rank 2, ×2 at rank 3. Parry, Wind Up and Quick Feet have no number; their time is divided by 1.5 and by 2 instead.
- **Health** in round r is (200 + 150 × (r − 1)) × (100 + Health bonus) / 100. The base is the same for all eight fighters and rises every round by itself.
- From 40 seconds both fighters bleed: a loss that grows every second until one falls. Make it a share of full Health, since Health grows through the game.
- Keep Arena's rule for both falling at once.
- Keep fractions inside the engine; show whole numbers.

## Moves

Percent is of the weapon's number. Names are placeholders; keep them.

| Tier | Price | Move | Time | What it does |
|---|---|---|---|---|
| 0 | free | Punch | 1.0 s | Hits for 60% |
| 1 | 2 | Heavy Swing | 2.0 s | Hits for 220% |
| 1 | 2 | Jabs | 1.2 s | 3 hits of 40% |
| 1 | 2 | Sting | 1.0 s | Poison 2 |
| 1 | 2 | Parry | 0.6 s | Stops the next hit |
| 1 | 2 | Wind Up | 0.8 s | Your next hit or poison is doubled |
| 2 | 4 | Haymaker | 3.0 s | Hits for 450% |
| 2 | 4 | Flurry | 1.5 s | 5 hits of 40% |
| 2 | 4 | Venom | 1.2 s | Poison 4 |
| 2 | 4 | Quick Feet | 0.4 s | Your next move takes half its time |
| 3 | 6 | Executioner | 4.0 s | Hits for 800% |
| 3 | 6 | Whirlwind | 2.0 s | 8 hits of 45% |
| 3 | 6 | Blight | 1.5 s | Poison 8 |

Copies of the same move merge at once into one move with a rank, taking one slot: two copies make rank 2, four copies make rank 3. A third copy is kept inside the move as progress towards rank 3.

## Gear

Three slots, one piece in each: weapon, breastplate, ring. Every piece comes in three qualities. Quality I costs 10 gold, II costs 25, III costs 50.

| Slot | Piece | I | II | III |
|---|---|---|---|---|
| Weapon | Heavy weapon | 20 | 30 | 45 |
| Weapon | Light blades | 12, +5 on every hit | 18, +8 | 27, +12 |
| Weapon | Dagger | 10, Speed 30 | 12, Speed 60 | 15, Speed 100 |
| Breastplate | Plate | Armour 40 | Armour 70 | Armour 100 |
| Breastplate | Padded | Health +25% | Health +45% | Health +65% |
| Ring | Ring of Strength | Strength 30 | 50 | 70 |
| Ring | Ring of Speed | Speed 20 | 35 | 50 |
| Ring | Ring of Armour | Armour 30 | 50 | 70 |
| Ring | Ring of Health | Health +20% | +35% | +50% |

- The first number of a weapon is its weapon number. Bare hands count as a weapon of 10.
- All 27 pieces are for sale all the time, to everyone, in any number. There is no contest for gear in this toy.
- Buying a piece for a filled slot sells the old piece for half its price, rounded down. A piece can also be sold alone for the same.

## The round, gold and the shop

- A round: you see who you fight next; you shop and set your deck; all four pairs fight at once; the losers lose lobby life.
- Three stages: rounds 1 to 4, rounds 5 to 8, round 9 onward.
- Gold arrives at the start of each shop: 10 in stage 1, 14 in stage 2, 18 in stage 3, plus 2 if you won your last fight. Gold is kept between rounds. No cap, no interest.
- The move shop shows five moves, new ones each round for free. A reroll costs 1 gold.
- Stage 1 offers tier 1 only; stage 2 adds tier 2; stage 3 adds tier 3. You decide the mix of tiers in each stage.
- Each player has his own bag holding six copies of each of the twelve moves. His offers are drawn from his bag; other players do not touch it. A copy he owns is out of the bag, so a move he has collected gets harder to find. Offers he does not buy go back, and so do copies he sells.
- A move sells for half the gold paid for all its copies. Punch cannot be bought or sold.

## Deck and bench

- The deck has six slots and is always full. It starts as six Punches.
- A bought move goes to the bench or replaces a move in the deck. A replaced Punch is gone; a replaced bought move goes to the bench. When a deck move is sold, a Punch fills its slot.
- The bench holds three moves.
- The order of the deck is free to change during the shop.

## Lobby, scouting, lobby life

As in Arena: seven bots, the next opponent known before the shop, any fighter's last fielded moves (not their order), gear, stats, lobby life and recent results open from his portrait. Keep Arena's formula for lobby life lost and retune its numbers so a lobby usually ends between rounds 11 and 15. Stage 3 runs until one fighter stands.

## The bots

Seven bots that shop, buy gear, field and order. They differ in what they build towards (big hits, many hits, poison, mixes of two), in how they treat gold (weapon early, or saving for quality II or III), and in how they answer the lobby (breastplate and Parry by what the others play). They must be good enough that beating the lobby takes thought; reuse Arena's search over orders.

Before a bot is called good or put on the page, it passes set positions a person never gets wrong, kept in `sanity.mjs`:

- Wind Up sits directly before its strongest hit or poison move.
- Quick Feet sits directly before its slowest move.
- Parry sits before a slow move, so the guard is up longest.
- It buys the copy that completes a rank when it can afford it.
- It never leaves a Punch in the deck while a bought move sits on its bench.
- It does not buy a Ring of Strength for a deck with no hits, Light blades for a deck with no several-hit move, or a Dagger for a deck of big hits when the Heavy weapon costs the same.
- It does not wear Plate when most of the remaining lobby is poison.
- When it holds gold, it is saving for a piece it can name; it does not sit on gold for nothing.

Add the ones this game makes obvious.

## Check before the page

The rules run headless first. This is to find what is broken, not to balance: the numbers are evidence about whether the loop works, never targets. Spend at most a third of your time here.

- **The engine matches the formulas.** Cross-check: three decks of six, every move at rank 2, against a dummy with 1850 Health, no gear and six Punches. Big hits (Wind Up, Quick Feet, Executioner, Parry, Haymaker, Heavy Swing) should kill it in about 11.0 s with Heavy weapon III and about 14.4 s with Light blades III. Many hits (Wind Up, Whirlwind, Quick Feet, Flurry, Jabs, Parry) in about 12.9 s with Light blades III and with Heavy weapon III alike: the blades do about a fifth more per loop, but the kill lands on the same Whirlwind. Poison (Wind Up, Blight, Quick Feet, Venom, Sting, Parry) in about 15.7 s with Dagger III and 22.2 s with either other weapon. A difference of more than half a second means a rule was read differently; find which.
- **Fights end and can be watched.** Length of fights through a lobby (expected 15 to 30 fight-seconds), and the share that ends in the bleed.
- **No line is dead.** Each of the three lines with its own weapon can win lobbies; none is nearly always last or nearly always first.
- **No purchase is always right or never right:** each weapon, each breastplate, each ring, gear before moves, moves before gear.
- **Saving is sometimes right.** A bot that spends everything every round against its twin that saves for better gear. If one of the two always wins, say so in the report; do not tune it away.

## The page

Arena's page is the starting point. The designer reads visuals instantly and rejects text that restates what the picture shows.

- **He is the fighter.** The shop screen is built around the fighter: his three gear slots and his stats (Health, Armour, Strength, Speed, weapon number) as a character panel, his deck of six as a row he reorders by dragging (and by tapping on a phone), his bench of three, the five offers with the reroll, his gold. It should feel like equipping a character in an RPG, not like filling in a form.
- **The armoury** opens from the gear slots and shows all 27 pieces on one screen, grouped by slot. For each piece he can afford or not, he sees what it would change on his fighter (the stat before and after), not a description.
- **Progress is visible.** He must see which stage it is, which tiers the shop offers and when the next opens, without reading a sentence: in Arena this was hidden and he could not tell how the shop worked. A move shows its rank and its progress to the next rank. His Health rising each round is shown when it happens.
- **The fight screen** is Arena's, plus: poison shown on the Health bar (how much per second, the bar draining), Parry visibly up and visibly dropping, a stopped hit that looks stopped, numbers floating on hits.
- **After a fight** he sees at a glance what his build did: damage by each of his moves and by poison, hits stopped, the same for the opponent. Bars and numbers, no prose. This is question 3.
- **No text that names or counts what is visible.** No "Your deck", "Shop", "Round 3", "Gold: 5", "Opponent". Gold is coins with a number, a disabled button is grey. Text on a move or a piece of gear is fine and must be readable at the size shown. No tooltips that explain the interface, no hints, no "placeholder" notes.
- A rules panel opens from one small button and holds the complete rules on one screen.
- Speed control: normal, fast, skip to result. A fight at normal speed takes roughly 20 to 45 seconds on screen.
- Works at 1512×800 on a desktop without scrolling, and upright on a phone (390×844).
- State survives a reload. Wrap every storage call in try/catch; the page must work when storage is refused.
- `build.mjs` writes one self-contained `index.html` and the same page as `artifact.html` for publishing, as Arena's does: no network requests, no external fonts or scripts.
- Plain shapes and good typography. No generated art, no emoji as art.

Drive the finished page yourself in a headless browser (puppeteer-core with Chrome for Testing under `~/.cache/puppeteer`; never the installed Google Chrome) and play at least two full lobbies through the UI to the end at 1512×800 and one at phone size, fixing what breaks. Save screenshots of the shop screen, the armoury, a fight in progress, the after-fight view and the end to `shots/` at both sizes, and look at them: overlapping, clipped or unreadable elements are bugs.

## Files

Everything in `game/prototypes/gladiator/`, structured like Arena. In addition:

- `src/data.js`: every move, every piece of gear and every number of the economy (gold per stage, prices, bag size, Health per round, rank multipliers, the bleed) in one place, so that changing a number is a one-line edit.
- `RULES.md`: the complete rules, the moves and the gear, short.
- `REPORT.md`, written last, short, in plain words with no coined terms: what a player decides each round and what good play comes down to, from watching the best bot; what the checks say about each of the three questions; every rule or number you changed or added and why; what is broken or doubtful; what the designer should look at first.

## Order of work

So that a run cut short still leaves something usable, finish each stage before the next. The whole job should take about an hour and a half.

1. `data.js`, the fight engine with the new math, the cross-check.
2. Economy, shop, bag, gear, deck and bench, bots, sanity positions, the headless checks.
3. The page. Play it through. Screenshots.
4. RULES.md, REPORT.md.

## Rules for you

- Read only `game/prototypes/arena/` and this folder. Do not read the rest of the repo, its docs or any memory folder.
- Write only inside `game/prototypes/gladiator/`. No git commands. If a tool refuses a write, do not route around it; note it in REPORT.md.
- Run anything slow (simulations, browser runs) in the background and keep working. Start any run that takes more than a couple of minutes under `caffeinate -i -m -s` so the Mac does not nap under it; never `-d`.
- Do not start other agents.
- Your final message is a short report: what was built, what the checks say about the three questions, every number or rule you changed or added, what is doubtful. It is read by the session that started you, not by the designer.
