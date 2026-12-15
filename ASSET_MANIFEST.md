# EvoVerse Asset Manifest

All visual assets are original 16-bit/32-bit-inspired pixel art generated deterministically via `scripts/generate_assets.py` (Pillow) with crisp nearest-neighbor rendering and consistent GBA/DS-era proportions.

## 1. Tilesets (`frontend/public/assets/tilesets/`)
- `overworld_tiles.png` (16x16 grid, 16 columns):
  - Grass variants, tall encounter grass (2 animation frames), flowers (2 frames), dirt paths, cobble roads, sand, shallow/deep water (3 animation frames), waterfalls, cliff edges, bridges, trees (oak, pine, palm, haunted), rocks, ore nodes, herb bushes, volcanic ash, snow tiles, ruin tiles, farmland, settlement plots.
- `interior_tiles.png` (16x16 grid):
  - Wood floors, lab tiles, clinic tiles, mart tiles, rugs, healing machine, PC terminal, bookshelves, beds, counters, tables, potted plants, exit mats.
- `buildings_sheet.png` (48x48 & 64x64 pixel-art structures):
  - Player Cottage, Research Lab, Evomon Clinic, Supply Mart, Gym Building, Settlement Hall, Farm Barn, Power Mill, Training Dojo, Market Stall, Campfire, Tent.

## 2. Character Sprite Sheets (`frontend/public/assets/sprites/`)
Each sheet uses 32x32 pixel cells: 4 directions (Down, Up, Left, Right) x 4 animation frames (Idle, Walk1, Walk2, Run/Action) plus overlays for Swim/Fish/Capture throw.
- `player_default.png` (customizable palette variants: `player_azure.png`, `player_crimson.png`, `player_emerald.png`, `player_amber.png`)
- `npc_professor.png` (Professor Alder)
- `npc_rival_kai.png`, `npc_rival_lyra.png`, `npc_rival_thorne.png`, `npc_rival_mira.png`, `npc_rival_zephyr.png`
- `npc_nurse.png`, `npc_merchant.png`, `npc_villager.png`, `npc_gym_leader.png`

## 3. Evomon Creature Sprites (`frontend/public/assets/creatures/`)
30 original Evomons, each with a dedicated 48x48 4-frame sprite sheet (`<id>_sheet.png`: Idle1, Idle2, Attack, Faint/Hurt) + crisp 48x48 portrait icon (`<id>.png`):
1. `001_pyrokit` (Fire) -> `002_blazelyn` (Fire/Fighting-style -> Fire/Earth) / `003_volcanox` (Fire/Electric)
2. `004_aquafin` (Water) -> `005_tidalisk` (Water) / `006_glaciopod` (Water/Ice)
3. `007_sproutling` (Nature) -> `008_floravine` (Nature) / `009_thornwarden` (Nature/Earth)
4. `010_sparkyote` (Electric) -> `011_voltjaw` (Electric/Wind)
5. `012_pebblor` (Earth) -> `013_granitusk` (Earth/Metal)
6. `014_zephyrix` (Wind) -> `015_galehawk` (Wind/Light)
7. `016_shadeloom` (Shadow) -> `017_umbraphant` (Shadow/Psychic)
8. `018_lumifly` (Light) -> `019_solarmoth` (Light/Cosmic)
9. `020_frostcub` (Ice) -> `021_cryobear` (Ice/Metal)
10. `022_venomaw` (Poison) -> `023_toxigon` (Poison/Dragon)
11. `024_cogling` (Metal) -> `025_ferroguard` (Metal)
12. `026_mindlet` (Psychic) -> `027_astralux` (Psychic/Cosmic)
13. `028_wisplight` (Spirit)
14. `029_drakeling` (Dragon)
15. `030_aetherion` (Cosmic/Dragon - Legendary)

## 4. Battle & Environmental Effects (`frontend/public/assets/effects/`)
- `effects_sheet.png`: Fireball, Water Splash, Lightning Bolt, Leaf Blade, Ice Shard, Rock Smash, Shadow Pulse, Light Beam, Capture Orb (throw/shake/lock), Heal Sparkle, Smoke/Dust.

## 5. Audio (`Web Audio API Procedural Retro Synthesizer`)
- Synthesized 16-bit multi-channel chiptune tracks (Title, Village, Forest, Coast, Cave, Battle, Boss, Victory, Evolution) + crisp SFX (step, menu blip, select, capture shake/catch, hit, heal, level up, craft, build) with independent Music/SFX/Ambience volume sliders.
