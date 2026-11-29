# Arena: a deckbuilder autobattler in a lobby of eight, playable against bots

## What this is for

A designer is deciding whether to build a game on this premise: an autobattler in the style of a live eight-player lobby (the genre of Teamfight Tactics and Hearthstone Battlegrounds), where what you buy between fights is not units but cards for a deck, and the fight is your deck playing itself against the opponent's deck. He will play this prototype in the morning, for an hour or more, to feel whether the premise holds. Reasoning cannot tell him; only a playable thing can.

The premise stands on three questions, and the prototype exists to let him feel the answers. Everything you build serves them:

1. **Is a fight between two decks that play themselves engaging to watch?**
2. **Is ordering your deck against an opponent whose cards you can see (but whose order you cannot) a real decision?** Not a coin flip, and not something with one obvious answer.
3. **Does what the other seven players build change what you should buy and field?** If not, the lobby is eight people playing alone.

This is one prototype, not forty: it should be complete and polished enough that rough edges never get between him and those three questions. Never recreate a specific existing game (its cards, names, characters, look); genre mechanics are free to use.

## The game

Use this as the design. Where it says "you decide", decide, then attack your decision as described under "Attack it before you build on it".

**The frame.** You are a fighter in an arena, one of eight in a lobby; the other seven are bots. Each has lobby life. A round is: shop, then set your deck, then every pair fights at once, then the losers lose lobby life. At 0 you are out. Last one standing wins; your result is your placement.

**The fight.** Each fighter has Health for the fight (back to full each round) and a deck in an order he set. The two decks play themselves at the same time on one shared clock. A fighter plays his top card, it goes to the bottom, he plays the next, and so on: the deck cycles in the same order for the whole fight.

- Every card has a **time**: how long it takes. A card is shown when it starts, charges for its time, then lands. So a heavy blow is seen coming, and whether the other fighter's block lands first is visible on screen. A fighter's Speed shortens all his times.
- The time is the card's cost inside the fight; its gold price is its cost in the shop. Cards must differ on both.
- A fight must end. After a set time both fighters start taking damage that grows until one falls (you decide the numbers). Both falling at once is a draw, or decided by who had more health; you decide.
- No randomness inside a fight: given the two ordered decks and the two fighters' stats, the outcome is fixed. The suspense comes from not knowing his order, and from the first cycle revealing it. From the second cycle on, both sides know what is coming, and the screen should let a watcher anticipate it.

**Cards.** About 20 to 30 different cards in three price tiers; you design them. They are attacks, blocks and tricks a fighter does, with plain functional names ("Jab", "Heavy Swing", "Parry"); no creatures, no lore, no invented world. The pool must contain, at least:

- cards whose worth depends on **their place in your own order** (a card that strengthens the next card; a card that is stronger after a block; an opener that only works in the first cycle; a card that grows each time the deck comes round);
- cards whose worth depends on **the opponent's deck** (something good against many small hits and bad against few big ones, and the reverse; a card that puts a dead card into the opponent's deck, which hurts a small deck far more than a large one; something that punishes slow cards; something that punishes blocks);
- cards that reward a **small deck** (it comes round more often) and cards that reward a **large one**.

**Deck.** A fighter owns cards and chooses which of them are in his deck this round, and in what order; the rest sit on a bench. You decide the minimum and maximum deck size and the bench size. Fielding and benching is free and is how a player adapts to the next opponent without buying anything.

**Shop.** Each round every fighter gets gold (you decide the curve). The shop shows a handful of offers drawn from **one pool shared by the whole lobby, with a limited number of copies of each card**: what the others hold is gone from your shop. Reroll for gold. Sell a card for gold. Three copies of a card merge into one stronger copy. Besides cards, the shop sells a few permanent improvements to the fighter himself (more Health, more Speed, more Strength that adds to each hit, or others you find useful); these must not be an always-right purchase.

**Scouting.** Before the shop opens you know who you fight this round. For every fighter in the lobby you can open what he fielded last round (his cards, not their order), his stats, his lobby life and his recent results.

**The margin.** The loser loses lobby life by how badly he lost (for example from the winner's remaining Health), plus a part that grows with the round number. You decide the formula.

**Not in this prototype:** hero choices with passives or powers, a turn timer in the shop, sound, accounts, anything online. One fighter type for everyone.

## Attack it before you build on it

Before the page exists, the rules run headless and you try to break them. Change the rules or cards as often as needed here; write down what you found and what you changed. Look in particular for:

- **A purchase that is always right** (Speed, a single card, the thinnest possible deck of the best card). If one build beats a lobby of varied builds almost every time, the pool is broken.
- **Ordering that doesn't matter.** For many pairs of realistic late-game decks, compare the best order against a typical order and a bad one. If the winner almost never flips, question 2 is dead as built: add or change cards until order matters, or report that you could not make it matter.
- **Ordering that is a blind guess.** If the best order against his deck depends entirely on his hidden order, with no order that is good against most of his orders, the decision is a coin flip. Measure it: for a deck pair, how much better is "the order that is best on average over his possible orders" than a random order, and how much is left to luck after that.
- **Scouting that doesn't matter.** Run a lobby bot that reads its next opponent's last deck and adapts what it fields and buys, against the identical bot that ignores it. If adapting gains nothing in average placement, question 3 is dead as built; fix the pool or report it.
- **Fights that don't end, or always end by the timeout damage.**
- **A runaway:** whoever wins the first rounds always wins the lobby.

These numbers are evidence about whether the loop works, never targets to tune towards for their own sake.

## The bots

Seven lobby bots that shop, field, order and scout. They must differ from each other in what they build towards, so the lobby gives the player something to read, and they must play well enough that beating the lobby takes thought: the best of them should order its deck by searching over orders against what it knows of its opponent, and should adapt to the opponent it faces.

Before any bot is called good or put on the page, it passes set positions a person never gets wrong, kept in `sanity.mjs`: it puts a strengthening card before the card it strengthens and not last-before-nothing; it takes the third copy that completes a merge when it can afford it; it does not leave gold unspent for nothing when a clearly useful buy is offered; it does not field a card that is worthless against this opponent when a better one sits on its bench; it does not buy what it cannot field. Add the ones this game makes obvious.

## The page

A real game screen, not a form. The designer reads visuals instantly and rejects labels that restate what the picture shows.

- **No text that names or counts what is visible.** No "Your deck", "Shop", "Round 3", "Opponent", "Gold: 5" as words; gold is coins with a number, life is a bar or pips with a number, a disabled button is grey. Card text on the card itself is fine and must be readable at the size it is shown. No tooltips that explain the interface, no hints, no "placeholder" notes.
- **Shop and deck screen:** the offers; your deck as a row you reorder by dragging (and by tapping on a phone); your bench; your fighter's stats; the lobby as eight small portraits with life, yours marked, your next opponent marked; opening a portrait shows what that fighter fielded last round. One button starts the fight.
- **Fight screen:** the two fighters facing each other with Health; each fighter's current card large, visibly charging for its time and then landing with a clear hit, block or miss; each fighter's deck as a visible row or wheel so that the cycle and what comes next can be followed (his cards face down until first played, then known). Damage numbers float; nothing flickers or loops while idle. Speed control: normal, fast, skip to result. A fight at normal speed should take roughly 20 to 45 seconds.
- **After the fights:** the round's results for all four pairs at a glance, life lost, who is out; then the next shop.
- **End:** your placement, and a new-lobby button.
- A rules panel opens from one small button and holds the complete rules on one screen.
- Works at 1512×800 on a desktop (the main target) and upright on a phone. The whole screen fits without scrolling on the desktop.
- State survives a reload (the lobby in progress is saved locally).

Look at `game/prototypes/hs/vanilla/` for the visual level expected of these toys and exceed it: this one gets the time the others didn't. Plain shapes and good typography; no generated art, no emoji as art.

Drive the finished page yourself in a headless browser (puppeteer-core with Chrome for Testing under `~/.cache/puppeteer`; never the installed Google Chrome) and play at least three full lobbies through the UI to the end at 1512×800 and one at phone size, fixing what breaks. Save screenshots of the shop screen, a fight in progress, the results and the end to `shots/` at both sizes, and look at them: overlapping, clipped or unreadable elements are bugs.

## Files

Everything in `game/prototypes/arena/`, structured like `game/prototypes/hs/vanilla/` (`src/engine.js`, `src/bot.js`, `src/ui.js`, `src/page.html`, `src/style.css`; `build.mjs` writing one self-contained `index.html` and an `artifact.html` for publishing; `sanity.mjs`). `game/prototypes/night/43-auto-deck-battle/` is an earlier, much smaller toy on a related idea; read it if useful, do not extend it. Plus:

- `RULES.md`: the complete rules and the card list, short.
- `sim.mjs` and `report.json`: the measurements from "Attack it before you build on it".
- `REPORT.md`, written last, short, in plain words with no coined terms: what the loop turned out to be (what a player decides each round and what good play comes down to, from watching the best bot); what the measurements say about each of the three questions; every rule or card you changed after attacking it and why; what is still broken or doubtful; what you would want the designer to look at first.

## Order of work

So that a run cut short still leaves something usable, finish each stage before the next:

1. Fight engine, card pool, headless attack on the fight (order matters, no blind guess, fights end).
2. A page for the fight alone: two preset decks, order yours, watch. Built and screenshotted.
3. Lobby, shop, shared pool, bots, sanity positions, headless attack on the lobby (always-right purchase, scouting, runaway).
4. The full page. Play it through. Screenshots.
5. Polish, RULES.md, REPORT.md.

## Rules for you

- Do not read the Animal Kingdom docs, memory folder or the rest of the repo: only the two prototype folders named above.
- Write only inside `game/prototypes/arena/`. No git commands. If a tool refuses a write, do not route around it; note it in REPORT.md.
- Run anything slow (simulations, browser runs) in the background and keep working.
- Do not start other agents.
- Your final message is a short report: what was built, the answers the measurements give to the three questions, what is doubtful. It is read by the session that started you, not by the designer.
