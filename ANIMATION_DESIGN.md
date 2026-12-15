# EvoVerse — Animation & Visual Design Specification

## 1. Art Direction & Pixel Specifications
- **Perspective & Aesthetic**: Top-down 2D classic handheld RPG (16-bit/32-bit era), orthographic camera, nearest-neighbor filtering (`pixelArt: true`, `roundPixels: true`).
- **Reference Internal Resolution**: `480 × 270` scaled cleanly to viewport.
- **Asset Dimensions**:
  - Terrain tiles: `16 × 16` (`overworld_tiles.png`)
  - Character sheets: `32 × 32` frames in a `192 × 192` (`6×6`) grid — 4 directions (`Idle`, `Blink`, `Walk`, `Run`) + action rows (`Interact`, `Gather/Mine`, `Throw Orb`, `Swim`, `Fish`, `Celebrate`, `Sit`, `Sleep`).
  - Creature sheets: `48 × 48` frames in a `384 × 96` (`8×2`) grid — Front-facing & Back-facing (`Idle`, `Blink`, `Walk`, `Anticipate`, `Attack`, `Hit`, `Faint`).

## 2. Environmental, Battle, Capture & Evolution Sequences
- **Overworld**: 3-frame animated water, 2-frame swaying tall grass/flowers/campfires, night-glowing building windows (`*_night.png`), rotating windmill rotors, chimney smoke, streetlights, 7-stage Day-Night lighting, fog, fireflies, pooled Rain/Snow/Leaves particles, and obstacle-aware companion follower (`FollowerController`).
- **Battle**: Entry shutter transition, 9-step Battle Animation Queue (`Normal 1x`, `Fast 2x`, `Instant`), elemental projectile bursts, floating damage numbers, controlled camera shake (toggleable).
- **Capture & Evolution**: Orb throw/absorb/shake/lock sequence; elemental evolution transformation backdrop with skippable mode and Reduced Flashing accessibility option.
