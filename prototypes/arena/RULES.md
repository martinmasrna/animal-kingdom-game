# Arena

Eight fighters, one lobby: you and seven bots. Each round: shop, set your deck, then everyone fights someone at once. Losers lose lobby life; at 0 you are out. Last one standing wins.

### The fight

- Both fighters start at full Health (100 plus bought Health). Both decks play themselves on one clock.
- You play your top card; when it is done the next one starts; after the last card the deck starts over in the same order.
- A card is shown when it starts, charges for its time (the clock on the card), then lands. Cards landing at the same moment land together: guards, heals and boosts first, then hits.
- Speed takes 8% off every card's time per point. Strength adds to every hit. Armor takes that much off every hit you take (down to 0).
- **Guard N**: until your next card lands, the first hit you take loses N. **Stop the next hit**: the same, for the whole hit. A hit from a card with many hits is each one hit.
- From 40 seconds on, both fighters bleed: 1, then 2, then 3... every second. When one falls, the other wins; if both fall at once, more Health left wins.
- No luck in a fight: the same two decks in the same orders always fight the same way. His cards show face down until he first plays them.

### The round

- Gold each round: 3, 4, 5... up to 10. Gold left at the end of the shop is lost.
- The shop offers 5 cards from one pool shared by the lobby. Each card has 9 copies (cheap), 7 (middle) or 5 (dear); what other fighters hold or are offered is not in your shop. Tier 2 cards show up from round 3, tier 3 from round 5.
- Reroll the offers: 1 gold. Sell a card: 1 gold (a merged card 3).
- Three copies of a card merge into one stronger copy (gold border, star).
- Improvements, forever: Health +10 (3 gold, then 4, 5...), Speed +1, Strength +1, Armor +1 (4 gold, then 6, 8...).
- Your deck is 3 to 10 cards in the order you set; up to 5 more wait on the bench. Fielding and benching is free.
- Before you shop you know your next opponent (red ring, crossed swords). Open any fighter to see the cards he fielded last round (not their order), his improvements, his life and his last results.
- With an odd number left, one fighter fights the last fallen fighter's deck; losing to it costs life, beating it gives nothing.

### Lobby life

- Everyone starts with 40. The loser of a fight loses 1, plus half the round number (rounded up), plus up to 8 more by how much Health the winner kept (8 for an untouched winner). A draw costs both the first two parts.
- Fighters out in the same round are placed by their life.

### Cards

| Card | Time | Gold | Text | Merged |
|---|---|---|---|---|
| Jab | 0.6 | 1 | Hit 3. | Hit 5 |
| Cross | 1.0 | 1 | Hit 6. | Hit 10 |
| Block | 0.6 | 1 | Guard 8. | Guard 14 |
| Wind Up | 0.8 | 1 | Your next card hits double. | triple |
| Brace | 0.8 | 1 | For 4s, every hit you take loses 2. | 3 for 5s |
| Flurry | 1.6 | 1 | Hit 3, 4 times. | Hit 4 |
| Ambush | 1.0 | 1 | Hit 12 the first time, then 2. | 20, then 3 |
| Rising Strike | 1.0 | 1 | Hit 2, +3 each time it lands. | 3, +4 |
| Heavy Swing | 2.4 | 2 | Hit 15. | Hit 25 |
| Counter | 0.8 | 2 | Hit 5. Hit 16 if you stopped a hit in the last 3s. | 8 / 26 |
| Parry | 0.5 | 2 | Stop the next hit. | and hit back 6 |
| Trip | 1.0 | 2 | First time: his next card is a Stumble (1s, does nothing). Then hit 3. | 1.5s, hit 5 |
| Stop Hit | 0.8 | 2 | Hit 3. Cancel his card if it has 1s or more to go. | 5, 0.6s |
| Guard Break | 1.2 | 2 | Hit 7 through guard, +10 if he had one. | 11, +15 |
| Barrage | 1.2 | 2 | Hit 2 once for every card in your deck. | Hit 3 |
| Second Wind | 1.2 | 2 | Heal 8. | Heal 14 |
| Quick Feet | 0.4 | 2 | Your next card takes half its time. | a third |
| Haymaker | 3.2 | 3 | Hit 26. | Hit 42 |
| Finisher | 1.2 | 3 | Hit 2 for every card before it in your deck. | 3 |
| Whirlwind | 2.0 | 3 | Hit 3, 6 times. | Hit 4 |
| Iron Skin | 1.0 | 3 | Rest of the fight: every hit you take loses 1 more. | 2 |
| Momentum | 0.6 | 3 | Rest of the fight: your cards are 10% faster. | 15% |
| Spiked Guard | 0.6 | 3 | Guard 6. If it takes a hit, hit back 8. | 10 / 14 |

A cancelled card does nothing and the deck moves on; it has not landed, so a first-time card keeps its first time. Trip's Stumble goes into his deck right after the card he is playing and stays there for the rest of the fight. A Stumble cannot be cancelled. Wind Up and Quick Feet act on the card that starts right after them, even a Stumble. Barrage counts the cards you fielded; Finisher counts its place in the order you set.
