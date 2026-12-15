# EvoVerse: The Living Universe — Game Design Document

## 1. High Concept
EvoVerse is a top-down retro pixel-art creature-catching RPG set in the fractured continent of Aetheria. Players begin in Willowbrook Village and forge their own path—exploring procedural and authored regions, capturing and dynamically evolving 30+ elemental Evomons, competing in turn-based Arena battles, surviving harsh islands, building explorable pixel-art settlements, running businesses in a reactive economy, and interacting with autonomous NPC trainers who live parallel lives.

## 2. Interconnected 7-Pillar Loop
- **Explore (Open-World RPG)** -> Discover biomes, weather-specific Evomons, ancient ruins, resource deposits, and unoccupied settlement plots.
- **Catch & Train (Battle Arena)** -> Strategic 16-type turn-based battles with physical/special splits, weather/terrain modifiers, status effects, and deterministic replayable seeds.
- **Evolve (Dynamic AI Evolution)** -> Evomons branch based on level, biome exposure, training focus (Attack/Speed/Defense), friendship, genetics, and personality.
- **Survive (Survival Island)** -> Wilderness islands test hunger, thirst, stamina, and warmth; Evomons actively assist (Fire warms/cooks, Water purifies, Nature forages, Earth mines).
- **Build (Civilization Building)** -> Claim settlement land, construct pixel-art buildings, assign rested Evomons to jobs (Farming, Mining, Clinic, Power) to produce goods.
- **Trade & Grow (Trainer Tycoon)** -> Sell crafted items & farm yields via player businesses; prices respond dynamically to storms, tournaments, and shortages.
- **Coexist (Autonomous Living Universe)** -> Rival and villager NPCs explore, train, shop, remember battle outcomes & favors, and advance via bounded offline simulation.

## 3. Elemental Type System (16 Types)
Types: `Fire`, `Water`, `Nature`, `Electric`, `Ice`, `Earth`, `Wind`, `Metal`, `Light`, `Shadow`, `Poison`, `Psychic`, `Dragon`, `Spirit`, `Cosmic`, `Neutral`.
Each type has documented 2x (Super Effective), 0.5x (Resisted), and 1x (Neutral) matchups.

## 4. Battle Damage Formula
```
Base = (((2 * Level / 5 + 2) * Power * (AtkStat / DefStat)) / 50) + 2
Modifier = STAB * TypeEffectiveness * WeatherMod * CritMod * BurnMod * Random(0.85..1.00)
FinalDamage = max(1, floor(Base * Modifier))
```
All randomness uses a seeded Mulberry32 PRNG so battles are 100% deterministic and reproducible given `(seed, initialState, actions)`.

## 5. Storyline: The Shards of Genesis
The Aetherian Guardians maintained elemental harmony until the **Obsidian Syndicate** began forcing unnatural mutations using Genesis Shards. Across 3 regional Gyms, Ancient Ruins, and the World Championship, the player uncovers why Evomon evolution is destabilizing and confronts Syndicate Director Vance and Legendary Aetherion.
