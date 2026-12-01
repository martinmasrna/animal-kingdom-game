# Gladiator: second version

## What this is

`game/prototypes/gladiator/` holds a playable toy: a lobby of eight (seven bots), each fighter builds a deck of moves between fights, and the fights play themselves. The designer played the first version and found that much of it made no sense. This brief replaces its content. Rework the existing code in place; keep what the brief does not mention (the lobby, pairing, scouting, the fight screen with its timeline, the after-fight bars, speed control, saved state, the build into `index.html` and `artifact.html`, the headless page check).

He plays it to get the feel of three things:

1. **Is spending gold each round a real choice?** Moves at three prices, copies to chase, four stats, one piece of gear, rerolls, and gold that is kept.
2. **Do moves answer each other?** Each defence is good against one kind of attack and weak against another, so what the other fighters play should change what he buys.
3. **Can he read the fight and the shop?** After a fight he knows what his build did; in the shop he understands merging without opening the rules.

The moves, gear and rules below were agreed with him. **Build them as written; do not redesign them.** Where a number is marked "you decide", decide it, and list it in your final report. Change anything else only when the game is broken without the change, and list that too. Never recreate a specific existing game; genre mechanics are free.

One principle runs through the design and settles any case the brief leaves open: **the deck plays itself, so the player never chooses the moment a move lands.** Nothing may depend on a move landing inside a short window. Effects last until used up, last for the rest of the fight, or act on the fighter's own next move.

## What goes

Tiers that open by stage and the stage display; the armoury and its 27 pieces; the weapon number and percent-of-weapon moves; Parry; poison that lasts the whole fight; copies merging into one card on the second copy; Health that rises every round; the old move list.

## Moves

Thirteen moves, all in the shop at all times.

| Kind | Price | Move | Time | What it does |
|---|---|---|---|---|
| Attack | 2 | Jabs | 1.2 s | 3 hits of 4 |
| Attack | 2 | Rising Strike | 1.0 s | Hit 6, and 3 more each time it lands in this fight |
| Attack | 4 | Sting | 1.0 s | Poison 3 for 5 seconds |
| Attack | 6 | Haymaker | 3.0 s | Hit 60 |
| Defence | 2 | Block | 0.8 s | Shield 12 |
| Defence | 2 | Brace | 0.8 s | The next 8 hits against you each do 3 less damage |
| Defence | 4 | Roll | 0.8 s | The next hit you take deals 50% damage |
| Defence | 4 | Second Wind | 1.2 s | Heal 15 and clear your poison |
| Defence | 6 | Iron Skin | 1.5 s | +15 Armour for the rest of the fight |
| Utility | 2 | Wind Up | 0.8 s | Your next attack is doubled |
| Utility | 4 | Quick Feet | 0.4 s | Your next move takes half its time |
| Utility | 6 | Momentum | 1.5 s | Your moves are 10% faster for the rest of the fight |
| Utility | 6 | Battle Cry | 1.5 s | +2 Strength for the rest of the fight |

Starting moves, free, never in the shop, sold for nothing: **Punch** (1.0 s, Hit 5), **Kick** (1.6 s, Hit 9), **Guard** (0.8 s, Shield 5).

- **Poison N for 5 seconds:** the enemy loses N Health a second for 5 seconds. Doses add up while they last. Armour, Shield, Brace and Roll do nothing to it.
- **Shield N** soaks up the next N damage from hits and stays until it is used up. Shields add up.
- **Brace** stays until its hits are used up; a second Brace adds 8 more hits.
- **Roll** stays until a hit comes. A second Roll while one is up adds a second charge.
- **Wind Up** doubles the next move that hits or poisons (every hit of it, or its poison number). It waits through other moves. Two Wind Ups do not stack.
- **Momentum** is +10 Speed for the rest of the fight, each time it lands.
- **Heal** cannot go above full Health.
- **Rank:** rank 2 doubles the move's number, rank 3 doubles it again (Jabs hits of 8 then 16; Rising Strike 12 and 6 more; Sting poison 6; Shield 24; Brace 6 less; Heal 30; Armour +30; Momentum 20%; Battle Cry +4). Roll, Wind Up and Quick Feet have no number: their time halves at each rank.

## Stats

A fighter has Health, Strength, Speed and Armour. They are bought for gold, a step at a time, any number of times.

- **Strength** is flat: +1 on every hit per point (each hit of a several-hit move).
- **Speed:** a move takes its time × 100 / (100 + Speed).
- **Armour:** a hit does damage × 100 / (100 + Armour).
- **Health** is fixed for the game: it does not rise by itself.
- You decide: the starting Health, the price of a step and what a step gives (starting point: 4 gold for +25 Health, +1 Strength, +10 Speed or +10 Armour). Set them so that a first-round fight between starting decks ends in under about 30 seconds without the bleed, and a late fight between strong decks lasts at least about 12 seconds.

Order inside a hit, unless something breaks: the move's hit, plus Strength, doubled by Wind Up, times the attacker's gear percent; then on the defender Roll, Armour, Brace, and what is left comes off Shield before Health.

## Gear

One slot, one piece, 10 gold each, one quality. Buying another sells the old one for half.

| Piece | What it does |
|---|---|
| Opener | You deal 30% more damage for the first 10 seconds |
| Last Stand | Below half Health, hits against you do 30% less damage |
| Endurance | After 20 seconds, you deal 30% more damage |

The percent applies to hits and to poison dealt in that time.

## Deck, bench and copies

- The deck has six slots. It starts with Punch, Kick and Guard in the first three; the other three are empty. An empty slot is skipped in the fight.
- A move leaves the deck only when another move takes its slot. A replaced starting move is gone; a replaced bought move goes to the bench. Moves are sold from the bench.
- The bench holds five.
- **Copies are separate cards.** Each sits in a deck slot or on the bench, and two of the same move can both be fielded. When a fighter holds three copies of the same move at the same rank, they merge at once into one card of the next rank, in the slot of the first of them. Three rank-2 cards merge into rank 3.
- A move sells for half the gold paid for all the copies in it.
- The order of the deck is free to change during the shop.

## Gold and the shop

- 10 gold at the start of every shop, plus 2 if you won your last fight. Gold is kept. No cap, no interest.
- Five offers, drawn from all thirteen moves at all times. Prices 2, 4, 6.
- A reroll costs 2 gold.
- **Lock:** one control that holds the current offers for the next round.
- Each player has his own bag of copies (you decide the size; starting point 12 of each move). A copy he holds is out of his bag, so a move he collects gets harder to find. Offers he does not buy go back, and so do copies he sells.

## Bots

Seven bots that differ in what they build (many hits with Strength, the big hit with Wind Up and Quick Feet, poison, long fights with the scaling moves, an open one that reads the lobby) and in what they answer (Brace against small hits, Roll against big ones, Second Wind against poison). Update `sanity.mjs` to positions this version makes obvious: Wind Up and Quick Feet directly before the Haymaker; a cheap hit before the Haymaker against a deck with Roll; no Roll against a deck with no big hit; no Brace against a deck of big hits; no Second Wind for its poison clearing against a lobby with no poison; takes the third copy that completes a merge; does not buy Strength for a deck with no hits.

## Checks

Keep them light: at most a quarter of your time. They are for finding what is broken, not for balancing.

- The engine does what the rules say: a small set of hand-computed fights in `crosscheck.mjs`.
- Fights end; their length through a lobby; the share ended by the bleed.
- No move, stat or piece of gear is always bought or never bought by the open bot.

## The page

- Fix kept from the first version: poison is drawn on the bar of the fighter who is poisoned.
- **Merging must be readable without the rules.** Copies are visibly separate cards; two of a kind are visibly a pair (and an offer that would complete a triple is marked); the merge is shown when it happens.
- The fighter panel shows the four stats with a way to buy each step, and the one gear slot with its three pieces.
- Shield, Brace hits left, Roll charges and poison are shown on the fighter during the fight as counts on icons, not as words.
- No text that names or counts what is visible. Text on a move or a piece of gear is fine and must be readable at the size shown; keep every card text to what fits without touching anything else on the card.
- Works at 1512×800 without scrolling and upright on a phone (390×844). State survives a reload; saved lobbies of the first version are discarded.
- Play it through with `check.mjs` at both sizes, save screenshots of the shop, a fight and the after-fight view to `shots/`, and look at them.

## Files

`src/data.js` holds every move, stat step, piece of gear and number in one place. Rewrite `RULES.md` to this version. Remove files that no longer apply.

## Rules for you

- Read and write only inside `game/prototypes/gladiator/`. No git commands. Do not start other agents.
- Do not write a report file; your final message is the report.
- Slow runs go in the background under `caffeinate -i -m -s`. Headless browser: puppeteer-core with Chrome for Testing under `~/.cache/puppeteer`, never the installed Google Chrome. `python` is not on PATH.
- Aim for about half an hour.
- Final message, short: what was built; every number you decided and every rule you added or changed, with the reason; what the checks found; what is broken or doubtful.
