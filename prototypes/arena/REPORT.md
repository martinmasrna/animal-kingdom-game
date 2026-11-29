# Arena: report

`index.html` is the game (`artifact.html` is the same page for publishing). `RULES.md` holds the rules and cards, and the same text opens from the rules button. `sim.mjs` produces the numbers below (`report.json`). `sanity.mjs` holds the bot positions. `check.mjs` plays lobbies through the page and saves screenshots to `shots/`.

Every card, number and rule here was written by the building agent to make the premise playable. None of it is decided.

## What the loop is

Each round you see who you fight next and the cards he fielded last round, but not their order. Then you:

- buy cards and permanent improvements from a shop drawn from one pool the whole lobby shares;
- choose which of your cards to field (3 to 10) and in what order;
- watch your deck fight his on one clock.

Watching the strongest bots, good play comes down to three things:

- **Answer his deck:** Iron Skin or Brace against many small hits, Parry against a few big ones, Guard Break against guards, Stop Hit against slow cards.
- **Keep pairs so they merge:** three copies of a card become one much stronger copy.
- **Order your own deck:** Wind Up or Quick Feet right before the slow hit, a guard before a slow card so it covers the windup, Finisher late.

## The three questions

**1. Is a fight engaging to watch?** Only play answers this. What the numbers say:

- A fight lasts a median of 19 fight-seconds in real lobbies (90% under 32). At normal speed that is about 27 s on screen, 17 to 45 s for most fights.
- About 4% end in the bleed, the damage that grows after 40 s. Almost none are draws.
- The eventual loser is ahead at half time in 23% of fights, and the lead changes about 2.7 times per fight.

**2. Is ordering against his visible cards a real decision?** Of 240 realistic late-game deck pairs, 146 are contested (some order wins, some loses). In those:

| Your order | Wins |
|---|---|
| Best on average over his possible orders | 72% |
| A typical (random) order | 50% |
| A bad order | 30% |
| Best order if you knew his exact order | 85% |

- Ordering matters, there is no single right answer, and some luck remains. A quarter of fights change winner between the best order and a typical one.
- The right order depends on the opponent: the best order against him wins 86%, the best order against someone else 73%, a random order 50%.
- In real lobby fights a random order of the same cards changes the winner 33% of the time.

**3. Do the other seven change what you should buy and field?** Over 600 bot lobbies, placements out of 8 (lower is better, 4.5 is average):

| Bot | Its identical twin | Places |
|---|---|---|
| Reads its next opponent's last deck | Reads nothing | 3.94 against 5.06 |
| Reads its next opponent | Reads the lobby as a whole, not the opponent | 4.21 against 4.80 |
| Uses the opponent for buying, fielding and order | Uses the opponent for order only | 4.07 against 4.93 |

## Rules and cards changed after attacking them

- **Health 50 to 100, bleed from 36 s to 40 s, Health improvement +8 to +10.** Fights lasted 5 to 12 s, too short to watch a deck come round.
- **Lobby life loss.** It used the winner's raw remaining Health, so Health upgrades inflated it. It uses that Health as a share of his full Health, worth 0 to 8 points.
- **Trip.** It was the most fielded card with the best average place, and still was after its times were changed. It puts one Stumble into his deck the first time it lands and hits 3 afterwards. It can't stack, and the single dead card hurts a small deck far more than a large one. It fell from the top to the middle (4.40).
- **Flurry 4 hits of 2 to 4 of 3, Whirlwind 6 of 2 to 6 of 3.** They had the worst average places.
- **Counter 4/14 to 5/16, Guard Break 6 +8 to 7 +10.** They lagged after the Trip change.
- **Barrage 1 to 2 per card at 1.2 s, Finisher time 1.0 to 1.2 s, Rising Strike growth +2 to +3.** These are the deck-size cards. Wide decks were clearly worse; Finisher at 3 per card then stood out at the top, so it stays at 2 per card.
- **Normal playback is slowed (1 fight second is 1.4 s on screen).** Stronger cards made fights shorter.
- **Bots.** They do not sell a card to buy one that ends up on the bench, or spend leftover gold on bench cards. The small-deck styles lean harder towards small decks.

## Checked and not broken

- **No purchase is always right.** Bots forced to buy one improvement first every round place 5.35 (Speed), 8.0 (Health), 5.65 (Strength) and 5.75 (Armor). The thinnest 3-card deck places 4.15.
- **No card stands out.** Average places run from 3.81 (Stop Hit, rarely fielded) to 5.10 (Flurry).
- **No runaway.** Fighters who won their first three fights average 3.43 and win 17.5% of lobbies; those who lost all three average 5.83 and win 10.6%.
- **Lobby length.** 12 to 17 rounds, 14 on average.
- **Bots on obvious positions.** All 10 set positions in `sanity.mjs` pass for every bot style.
- **The page.** Played through 3 full lobbies at 1512×800 and 1 at phone size with no script errors, overflow, clipping or overlap. The late rounds were reached through a test hook that keeps the player alive and fills his deck and bench.

## Doubtful

- **Deck size swings with card balance.** Forced thin decks (5 or fewer) beat forced wide ones (9 or more) by half a place, 4.26 against 4.74; earlier versions of the cards gave the reverse. The bots field 9 to 10 cards whatever their style, so the lobby under-shows thin decks and a person who plays thin has an edge.
- **Bot quality.** Styled bots lean on their style and the unbiased one is not clearly the best (average place 4.6). A player who fields thin, scouts and orders well may find the lobby soft.
- **Ordering a deck you have never seen fight.** There is no way to test an order before fighting. Whether a person can feel the gain from ordering, and not only measure it, is for play to judge.
