# EvoVerse: The Living Universe

A browser-based, retro 16-bit/32-bit pixel-art open-world monster-catching RPG built with **Phaser 3**, **React**, **TypeScript**, **Zustand**, **Tailwind CSS**, and **Python FastAPI**.

## Seven Interconnected Systems
1. **Open-World RPG**: 9 explorable regions (`Willowbrook Village`, `Verdant Plains`, `Emerald Woods`, `Suncrest Harbor`, `Ember Ridge`, `Frostpeak Summit`, `Astral Ruins`, `Castaway Atoll`, `Horizon Haven`), day-night lighting, animated tiles, and dynamic weather.
2. **Competitive Battle Arena**: 16-type effectiveness matrix, deterministic seeded turn-based engine, status effects, Utility/Expert AI, 1x/2x battle speed.
3. **Dynamic AI Evolution**: Branching evolutions triggered by level, biome exposure, training focus, friendship, and Genesis Shards, plus genetic IV breeding.
4. **Survival Island**: Hunger, thirst, stamina, and warmth in wilderness biomes, field crafting, and Evomon-assisted survival skills.
5. **Civilization Building**: Construct buildings in `Horizon Haven`, assign Evomon workers, and collect production yields.
6. **Trainer Tycoon & Economy**: Open businesses, stock goods, and trade in a dynamic supply/demand market reacting to storms and tournaments.
7. **Autonomous Living Universe**: 5 rival trainers with schedules, goals, memories, and bounded offline elapsed-time simulation.

## Quick Start (Docker)
```bash
docker compose up --build
```

## Non-Docker Local Development
### 1. Frontend
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5175`.

### 2. Backend (Optional for guest play; required for cloud saves & multiplayer)
```bash
cd backend
pip install -r requirements.txt
uvicorn app.main:app --reload
```

### 3. Regenerate Pixel-Art Assets
```bash
python scripts/generate_assets.py
```

## Controls
- **Move**: `WASD` or Arrow Keys (Hold `Shift` to run)
- **Interact / Advance Dialogue**: `E` (or `Space` / Click dialogue)
- **Shortcuts**: `P` Party • `I` Bag • `M` World Map • `Q` Quests • `Esc` Close Menus
