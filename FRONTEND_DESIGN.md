# EvoVerse — Frontend Architecture

## 1. Separation of Concerns
- **Phaser 3 (`frontend/src/game/`)**: Owns 60 FPS world rendering, tilemaps, sprite animations, physics/collisions, A* NPC patrol, weather particles, day-night lighting, and follower pathing.
- **Pure Deterministic Engines (`frontend/src/engine/`)**: Framework-agnostic TypeScript modules (`prng.ts`, `battleEngine.ts`, `captureEngine.ts`, `evolutionEngine.ts`, `economyEngine.ts`, `autonomousNpcEngine.ts`, `pathfinding.ts`, `multiAgentBus.ts`) shared across Phaser, React UI, and Vitest.
- **Typed Event Bridge (`frontend/src/events/gameEvents.ts`)**: Decouples high-frequency Phaser frame updates from React UI state.
- **React + Zustand (`frontend/src/components/`, `frontend/src/stores/`)**: Retro RPG HUD (top-left trainer stats, top-right live Mini-Map/location/time/weather, bottom-left active quest & party, bottom-right dock & touch controls) and modal screens (Battle Arena, Evolution Sequence, EvoDex, World Map, Quests, Crafting, Horizon Haven Settlement, Trainer Tycoon, Multiplayer/Tournament Lobby, Leaderboard, Settings, Save/Load).
