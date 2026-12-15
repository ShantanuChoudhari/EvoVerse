# Changelog

## [0.3.0] - 2026-12-15
### Added & Upgraded (Master Animation & Visual Design Pass)
- Upgraded character sprite sheets (`192x192`, 6×6 frames of 32×32) supporting Idle/Blink, Walk, Run, Interact, Gather/Mine, Capture Throw, Swim, Fish, Celebrate, Hurt/Faint/Sit/Sleep across 4 directions.
- Upgraded all 30 Evomon sprite sheets (`384x96`, 8×2 frames of 48×48) with both **Front-facing** and **Back-facing** sprites plus Idle/Blink, Walk, Anticipate, Attack, Hit, and Faint frames.
- Added night-glowing window variants (`*_night.png`) for all buildings, rotating windmill rotors, chimney smoke, streetlights, fireflies, harvested resource stumps, crops, and scaffolding tiles.
- Added structured JSON manifest (`frontend/public/assets/manifest.json`).
- Created modular Phaser systems: `AnimationRegistry.ts`, `FollowerController.ts`, and `WeatherAndLighting.ts` (7-stage Day-Night cycle, fog, fireflies, pooled rain/snow/leaves, thunderstorm flashes).
- Upgraded `OverworldScene.ts` with ~480×270 integer pixel zoom, wandering NPCs, settlement Evomon workers, and resource gather burst animations.
- Upgraded `BattleArenaModal.tsx` with entry transitions, front+back animated battle sprites, 9-step battle animation queue, Normal/Fast/Instant speeds, and cinematic Capture Orb sequence.
- Added `EvolutionSequenceModal.tsx` (skippable elemental evolution transformation with Reduced Flashing option), RPG letter-by-letter dialogue typewriter, and Camera Shake / Reduced Flashing settings.

## [0.2.0] - 2026-12-15
### Added
- Full 7-pillar gameplay implementation, FastAPI backend, Docker Compose, Vitest & Pytest suites.

## [0.1.0] - 2026-12-15
### Added
- Phase 0 planning & architecture documents.
