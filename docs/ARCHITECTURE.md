# EvoVerse Architecture

## Monorepo Layout
- `frontend/`: React + TypeScript + Vite + Phaser 3 + Zustand + Tailwind.
  - `src/game/`: Phaser scenes (`BootScene`, `OverworldScene`, `InteriorScene`, `BattleScene`), procedural pixel chunk & map builder, animation controller, audio synth, particle effects.
  - `src/engine/`: Pure deterministic TypeScript engines (BattleEngine, CaptureEngine, EvolutionEngine, SurvivalEngine, CivilizationEngine, EconomyEngine, AutonomousNPCEngine, QuestEngine) shared across UI, Phaser, and tests.
  - `src/data/`: 30 Evomon species, moves, type chart, items, recipes, quests, world regions, NPCs.
  - `src/stores/`: Zustand game state + IndexedDB persistence + Backend API sync.
  - `src/components/`: Retro pixel-styled UI screens (Title, Character Creator, HUD, Dialogue, Battle Overlay, Team, Catalogue, Inventory, Map, Quests, Crafting, Settlement, Tycoon, Leaderboard, Settings, Save/Load).
- `backend/`: Python FastAPI modular monolith.
  - `app/api/`: REST + WebSocket routes (`/auth`, `/saves`, `/world`, `/battles`, `/economy`, `/settlement`, `/multiplayer`).
  - `app/models/` & `app/schemas/`: SQLAlchemy ORM + Pydantic v2 models.
  - `app/services/` & `app/agents/`: Authoritative validation, MCTS/Utility battle AI, Economy & World event agents, Offline simulation.
- `scripts/generate_assets.py`: Generates all crisp pixel-art sprite sheets, tilesets, buildings, and effects.
