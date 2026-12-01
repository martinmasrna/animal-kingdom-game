# Gladiator

Eight fighters, one lobby: you and seven bots. Each round you see who you fight next, buy moves and gear, set your deck, then all four pairs fight at once. Losers lose lobby life; at 0 you are out. Last one standing wins.

### The fight

- Both start at full Health. Each plays the first move of his deck of six: it charges for its time, then lands; then the next; the deck loops in its order. Nothing is random.
- Stats come from gear only: Strength, Speed, Armour, Health bonus %. The same stat from two pieces adds up.
- Time: a move takes its time × 100 / (100 + Speed).
- A hit does (weapon number × the move's % + per-hit bonus) × (100 + Strength) / 100; the defender takes that × 100 / (100 + his Armour). Several hits: each one, all when it lands.
- Poison N: the enemy loses N Health every second until the fight ends. Poison adds up. Armour, Parry and Strength do nothing to it.
- Parry stops the next single hit you take. It is up until your next move lands.
- Wind Up doubles your next move that hits or poisons (every hit and the per-hit bonus, or the poison). It waits through Parry and Quick Feet. Two Wind Ups in a row do not stack.
- Quick Feet: your next move takes half its time.
- Moves landing at once: Parry, Wind Up, Quick Feet first, then hits and poison.
- Health in round r: (200 + 150 × (r − 1)) × (100 + Health bonus) / 100.
- From 40 s both bleed 1% of full Health, then 2%, 3%... every second. If both fall at once, more Health left wins.

### The round

- Gold each round: 10 (rounds 1–4), 14 (5–8), 18 (9 on), +2 if you won your last fight. Gold is kept.
- The shop shows 5 moves, new each round. Reroll: 1 gold. Rounds 1–4 offer tier 1; 5–8 tiers 1 and 2 (55/45); 9 on tiers 1, 2, 3 (30/40/30).
- Your offers come from your own bag: 6 copies of each move. Moves you own are out of it; offers you pass on and moves you sell go back.
- Copies of a move merge: 2 copies rank 2 (×1.5), 4 copies rank 3 (×2). Rank multiplies the whole hit (per-hit bonus included) or the poison; Parry, Wind Up and Quick Feet are faster instead (time ÷ 1.5, ÷ 2). A fifth copy cannot be bought.
- A move sells for half the gold paid for all its copies. Punch cannot be bought or sold.
- The deck has 6 slots, always full; it starts as six Punches. A bought move replaces a move in the deck (a replaced Punch is gone, a bought one goes to the bench) or goes to the bench (3 places). A sold deck move leaves a Punch. Reorder freely.
- Gear: weapon, breastplate, ring, one each. Quality I costs 10, II 25, III 50. Buying a piece for a filled slot sells the old one for half its price. Any piece can be sold alone for the same.
- Scouting: open any fighter for his last fielded moves (not their order), gear, stats, life and results.
- With an odd number left, one fighter fights the last fallen fighter's last build; losing to it costs life, beating it gives nothing.

### Lobby life

- Everyone starts with 40. The loser loses 3, plus the round ÷ 1.5 rounded up, plus up to 10 by the share of Health the winner kept. A draw costs both the first two parts.

### Moves

| Move | Tier | Gold | Time | Does |
|---|---|---|---|---|
| Punch | 0 | free | 1.0 | Hits for 60% |
| Heavy Swing | 1 | 2 | 2.0 | Hits for 220% |
| Jabs | 1 | 2 | 1.2 | 3 hits of 40% |
| Sting | 1 | 2 | 1.0 | Poison 2 |
| Parry | 1 | 2 | 0.6 | Stops the next hit |
| Wind Up | 1 | 2 | 0.8 | Next hit or poison ×2 |
| Haymaker | 2 | 4 | 3.0 | Hits for 450% |
| Flurry | 2 | 4 | 1.5 | 5 hits of 40% |
| Venom | 2 | 4 | 1.2 | Poison 4 |
| Quick Feet | 2 | 4 | 0.4 | Next move half time |
| Executioner | 3 | 6 | 4.0 | Hits for 800% |
| Whirlwind | 3 | 6 | 2.0 | 8 hits of 45% |
| Blight | 3 | 6 | 1.5 | Poison 8 |

### Gear

| Piece | I (10) | II (25) | III (50) |
|---|---|---|---|
| Heavy weapon | 20 | 30 | 45 |
| Light blades | 12, +5 per hit | 18, +8 | 27, +12 |
| Dagger | 10, Speed 30 | 12, Speed 60 | 15, Speed 100 |
| Plate | Armour 40 | 70 | 100 |
| Padded | Health +25% | +45% | +65% |
| Ring of Strength | Strength 30 | 50 | 70 |
| Ring of Speed | Speed 20 | 35 | 50 |
| Ring of Armour | Armour 30 | 50 | 70 |
| Ring of Health | Health +20% | +35% | +50% |

Bare hands are a weapon of 10.
