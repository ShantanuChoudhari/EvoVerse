# EvoVerse: The Living Universe — Development Plan

## 1. Overview
EvoVerse is a browser-based, 2D top-down 16/32-bit retro pixel-art monster-catching RPG that unites seven interconnected systems into a single living world:
1. Infinite Open-World RPG (procedural + authored tilemaps, chunk loading, day-night, weather)
2. Competitive Battle Arena (deterministic turn-based engine, type matrix, status effects, MCTS/Utility AI)
3. Civilization Building (explorable pixel-art player settlements, creature job assignments, infrastructure)
4. Survival Island (wilderness survival stats, resource gathering, crafting, creature survival skills)
5. Dynamic AI Evolution (branching evolution graph, genetic traits, personality, environment & training triggers)
6. Trainer Tycoon (player-owned businesses, supply & demand economy, world-event price shifts)
7. Autonomous Living Universe (GOAP/utility/behavior-tree NPCs with persistent memory, schedules, offline elapsed simulation)

## 2. Tech Stack & Architecture
- **Frontend**: React 19 + TypeScript + Vite + Phaser 3 (Arcade Physics, Tilemaps, Sprite Atlases) + Zustand + Tailwind CSS + Web Audio API + IndexedDB.
- **Backend**: Python 3.13 + FastAPI + SQLAlchemy 2.0 + Alembic + Pydantic v2 + WebSockets + PostgreSQL/SQLite fallback + Redis/In-memory fallback.
- **Asset Pipeline**: Deterministic procedural pixel-art PNG sprite sheet & tileset generator (`scripts/generate_assets.py` using Pillow) producing crisp 16x16 / 32x32 / 48x48 pixel-art atlases with zero blurry scaling (`pixelArt: true`, nearest-neighbor).
- **AI & Simulation**: Deterministic rule/utility/MCTS/GOAP engine playable 100% offline/without paid LLM APIs; optional LLM narrative adapter via environment variables.

## 3. Phased Execution Plan
- **Phase 0**: Architecture, GDD, Visual Style Guide, Asset Manifest, Task Tracker.
- **Phase 1**: Playable game foundation — Animated title screen, character creation/customization, crisp pixel-art starting village (Willowbrook), 4-directional animated player & NPCs, collision, dialogue boxes, building entry/exit (Lab, Home, Clinic, Mart), Web Audio chiptune synth & SFX, local IndexedDB/backend save/load.
- **Phase 2**: Starter selection (Pyrokit, Aquafin, Sproutling), 30 original Evomons with pixel-art sprites & animations, wild tall-grass encounters, interactive capture system (battle + befriending/feeding), deterministic turn-based battle engine with animated elemental attacks, XP, leveling, healing clinic.
- **Phase 3**: Open-world RPG expansion — Multiple interconnected biomes & chunks (Willowbrook Village, Emerald Forest, Suncrest Coast, Ember Ridge, Survival Island, Settlement Plot), 3 Gyms, Quest Journal, Shops, Day-Night cycle, Dynamic Weather (Rain, Snow, Storm, Leaves), Fast Travel.
- **Phase 4**: Autonomous NPCs — 5+ rival/trainer NPCs with schedules, goals, teams, memory of player interactions, independent world actions, and bounded offline progression simulation.
- **Phase 5**: Dynamic Evolution — Branching evolution trees, genetic IVs/traits, personality & friendship effects, environmental/training triggers, breeding & mutation lab.
- **Phase 6**: Survival Island — Hunger/thirst/stamina/temperature in wilderness zones, wood/stone/herb/crystal gathering, crafting workbench, campfires, shelters, creature survival abilities.
- **Phase 7**: Civilization Building — Explorable player settlement plot, visible building construction (Camp -> Village -> Town -> City), assigning Evomons to farms/mines/power/clinics with rest cycles.
- **Phase 8**: Economy & Tycoon — Player-owned Shop/Clinic/Training Center, supply/demand dynamic pricing affected by weather & events, NPC customers, revenue/expenses ledger.
- **Phase 9**: Multiplayer & Competitive — Server-authoritative WebSocket match & trade APIs, ELO rankings, leaderboards, battle replays.
- **Phase 10**: Integration, automated unit/integration tests, browser E2E verification, Docker Compose & documentation polish.
