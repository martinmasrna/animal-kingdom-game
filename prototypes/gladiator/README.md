# Gladiator

A rules toy for the deckbuilder autobattler: a lobby of eight (you and seven bots), one fighter each, a deck of six moves that plays itself in order, a shop between fights. It exists to be played and reacted to. Nothing in it is decided: every rule, move and number is a placeholder. What is decided about the game is the list in the workspace `AGENTS.md`, and nothing else.

- **Play it:** https://claude.ai/artifact/17jAcv7eLaLAJHM2NiMccg, the published copy of `artifact.html`. To update that page from a new session, publish `artifact.html` with this link as the artifact's `url`.
- **The rules as they play:** [`RULES.md`](RULES.md). Every number lives in `src/data.js`; the fight and the lobby are `src/engine.js`, the bots `src/bot.js`, the page `src/ui.js`.

## Working on it

Every command runs from this folder.

- `node build.mjs` writes `index.html` and `artifact.html` from `src/`.
- `node crosscheck.mjs` checks the fight rules against `src/data.js`; `node sanity.mjs` checks the bot on set positions. Both take a second and both pass.
- `node shoot.mjs look 2 3000` takes screenshots of the shop, the fight and the account into `shots/` (Chrome for Testing through puppeteer-core).
- `node checks.mjs 10 6` plays 60 bot lobbies and writes `checks.txt`: fight lengths, the share of fights the bleed ends, places by bot style, what the strongest bot buys. It takes minutes; run it in the background.
- `ECON='{"PRICE":3,"SELL":1}' node econ.mjs 60` plays bot lobbies with numbers of the economy overridden (the keys are the `E.` names in `src/data.js`) and prints what the economy does: when decks fill, when merges come, gold kept, and how bots that hold 0, 5 or 10 gold in reserve place against each other.

## What bot lobbies show (2026-12-01)

- A lobby lasts 14 rounds at the median. The bleed ends about a fifth of the fights.
- The three empty slots are full by round 4. The first rank 2 comes in round 5 or 6 and about 95% of bots get one. A rank 3 comes in 0 to 2% of builds.
- Bots that keep 5 or 10 gold in reserve finish about one place behind bots that spend everything; with interest switched off the gap doubles. These bots save by a fixed rule, which is cruder than a player.
- One flat price of 3 for every move measures the same as the 2, 4 and 6 prices, and the sell value changes nothing, because the bots rarely sell.
- Bought stats are rarely bought since income dropped to 3 rising to 10.
- By style, the big-hit bot and the strongest bot finish ahead (average places 3.5 and 3.7 of 8); the many-hits and long-fight bots finish behind.

## Open

No answer to any of these is on the table.

1. What gets stronger over a game once the deck's slots are full.
2. How equipment comes into the game without a second shop to read every turn.
3. Prices with few price points and no arithmetic.

Before proposing a rule for any of them, read the two studies written for this (`~/.claude/knowledge/studies/build-and-watch-games/` and `~/.claude/knowledge/studies/duel-combat-and-builds/`), look up how real games answered the same question, and check the memory `shapes-refused-for-the-autobattler`.
