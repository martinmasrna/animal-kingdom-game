# Gladiator

Eight fighters, one lobby: you and seven bots. Each round you see who you fight next, spend gold on moves, stats and gear, set your deck, then all four pairs fight at once. Losers lose lobby life; at 0 you are out. Last one standing wins.

### The fight

- Each fighter plays the moves of his deck of six in order, looping; an empty slot plays Idle: 1 second of nothing. A move charges for its time, then lands. Nothing is random; you never choose the moment a move lands.
- Time: a move takes its time × 100 / (100 + Speed).
- A hit: the move's hit, plus Strength, doubled by Wind Up, times your gear percent. On the defender: Roll halves it, then Armour (× 100 / (100 + Armour)), then Last Stand, then Brace takes its part off; what is left comes off Shield, then Health.
- Poison N for 5 seconds: the enemy loses N Health a second for 5 seconds. Doses add up while they last. Armour, Shield, Brace and Roll do nothing to it.
- Shield soaks up the next damage from hits and stays until used up. Shields add up.
- Brace: the next 8 hits against you each do less. It stays until its hits are used; a second Brace adds 8 more hits.
- Roll: the next hit you take deals 50%. It stays until a hit comes; a second Roll adds a charge.
- Wind Up doubles your next move that hits or poisons (every hit of it, or its poison). It waits through other moves. Two do not stack.
- Quick Feet: your next move takes half its time.
- Moves landing at once: what they do to their own fighter first, then hits and poison.
- Heal cannot go above full Health.
- From 40 s both bleed 1% of full Health, then 2%, 3%... every second. If both fall at once, more Health left wins.

### Stats

- Health is 100 in round 1 and rises by 30 every round for everyone; the other stats start at 0. A step gives +30 Health, +1 Strength, +3 Speed or +6 Armour. The first step of a stat costs 5 gold and each further step of that stat costs 1 more.

### Gear

- One slot. Each piece costs 10; buying another sells the one you wear for 5.
- **Opener:** you deal 30% more damage for the first 10 seconds. **Last Stand:** below half Health, hits against you do 30% less. **Endurance:** after 15 seconds you deal 30% more damage. The percent applies to hits and to poison dealt in that time.

### Deck, bench and copies

- The deck has six slots: Punch, Kick and Guard, then three empty. The bench holds five.
- A move leaves the deck only when another takes its slot: a replaced starting move is gone, a replaced bought move goes to the bench. Moves are sold from the bench, for half the gold paid for all the copies in them. Starting moves sell for nothing.
- Copies are separate cards. Three copies of a move at the same rank merge at once into one card of the next rank, in the slot of the first of them. Three rank 2 make rank 3.
- Rank 2 doubles the move's number, rank 3 doubles it again. Roll, Wind Up and Quick Feet have no number: their time halves at each rank.
- The order of the deck is free.

### Gold and the shop

- 3 gold in round 1 and 1 more each round, up to 10. +1 if you won your last fight. Gold is kept, and every 5 gold you hold when the round starts pays 1 more, up to 3.
- Five offers from all thirteen moves. Reroll: 1 gold. The lock holds the offers you have for the next round.
- Your offers come from your own bag: 12 copies of each move. Copies you hold are out of it; offers you pass on and moves you sell go back.
- Scouting: open any fighter for his last fielded moves (not their order), stats, gear, life and results.
- With an odd number left, one fighter fights the last fallen fighter's last build; losing to it costs life, beating it gives nothing.

### Lobby life

- Everyone starts with 40. The loser loses the round number, plus up to 5 by the share of Health the winner kept. A draw costs both the round number.

### Moves

| Move | Gold | Time | Does |
|---|---|---|---|
| Punch | start | 1.0 | Hit 5 |
| Kick | start | 1.6 | Hit 9 |
| Guard | start | 0.8 | Shield 5 |
| Jabs | 2 | 1.2 | 3 hits of 5 |
| Rising Strike | 2 | 1.0 | Hit 6, and 3 more each time it lands in this fight |
| Sting | 4 | 1.0 | Poison 4 for 5 seconds |
| Haymaker | 6 | 3.0 | Hit 45 |
| Block | 2 | 0.8 | Shield 12 |
| Brace | 2 | 0.8 | The next 8 hits against you each do 3 less |
| Roll | 4 | 0.8 | The next hit you take deals 50% |
| Second Wind | 4 | 1.2 | Heal 15 and clear your poison |
| Iron Skin | 6 | 1.5 | +25 Armour for the rest of the fight |
| Wind Up | 2 | 1.0 | Your next attack is doubled |
| Quick Feet | 4 | 0.6 | Your next move takes half its time |
| Momentum | 6 | 1.5 | Your moves are 10% faster for the rest of the fight |
| Battle Cry | 6 | 1.5 | +3 Strength for the rest of the fight |
