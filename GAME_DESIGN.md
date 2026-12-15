# EvoVerse: The Living Universe — Game Design Document

## 1. Vision & Seven Interconnected Pillars
EvoVerse unites seven gameplay systems into one persistent retro RPG world:
1. **Infinite Open World**: 9 regions (`Willowbrook Village`, `Verdant Plains`, `Emerald Woods`, `Suncrest Harbor`, `Ember Ridge`, `Frostpeak Summit`, `Astral Ruins`, `Castaway Atoll`, `Horizon Haven`) with seeded procedural variation, portals, and fast travel.
2. **Competitive Battle Arena**: Deterministic seeded turn-based 16-type combat, physical/special split, priority moves, 7 status conditions (`Burn`, `Poison`, `Paralysis`, `Sleep`, `Freeze`, `Confusion`, `Exhaustion`), Utility/Expert AI, ELO rankings, and Regional Tournaments.
3. **Civilization Building**: Explorable `Horizon Haven` settlement progressing from `Camp -> Village -> Town -> City -> Regional Capital`, with visible pixel-art construction and Evomon job assignments (`Farming`, `Mining`, `Power`, `Clinic`, `Foraging`, `Security`).
4. **Survival Island**: Wilderness vitals (`Hunger`, `Thirst`, `Stamina`, `Temperature`) active in `Castaway Atoll` and `Frostpeak Summit`, resource gathering, crafting recipes, and Evomon-assisted survival skills.
5. **Dynamic AI Evolution**: Branching evolutions driven by level, biome exposure, training focus (`Attack`, `Defence`, `Speed`), friendship, genetic IVs, personality, and `Genesis Shards`, plus genetic breeding.
6. **Trainer Tycoon**: Player-owned businesses (`Shop`, `Clinic`, `TrainingCenter`, `FarmCo`) operating within a supply/demand economy reactive to storms, tournaments, shortages, and booms (anti-inflation price clamp `0.6x–1.8x`).
7. **Autonomous Living Universe**: 5 autonomous rival trainers with schedules, goals, relationships, persistent interaction memories, and bounded offline elapsed-time simulation.

## 2. Damage & Capture Formulas
- **Damage**: `max(1, floor((((2 * Lv / 5 + 2) * Power * (Atk / Def)) / 50 + 2) * STAB * TypeEff * Weather * Crit * Burn * RNG(0.85..1.0)))`
- **Capture**: Scales with missing HP, species capture difficulty, orb multiplier (`Evo`, `Great`, `Apex`), status condition (`Sleep`/`Freeze` 1.75x), personality, weather, trainer level, and Sweet Berry befriending.
