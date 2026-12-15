# EvoVerse Visual Style Guide

## Palette & Rendering Rules
- **Resolution & Scaling**: Native 16x16 world tiles, 32x32 characters, 48x48 creature battle/overworld sprites. Phaser rendered with `pixelArt: true`, `antialias: false`, `roundPixels: true`.
- **Aesthetic Reference**: Classic GBA/DS handheld monster RPGs (rich greens `#48a848`/`#308038`, warm cream dialogue boxes `#f8f4e4` with crisp `#282c3c` double pixel borders, vibrant clear silhouettes, 1-pixel dark outlines `#1a1c2c`).
- **Prohibitions**: No emoji creatures, no untextured flat rectangles, no glassmorphism/SaaS cards inside gameplay HUD, no blurry interpolation.
- **Typography**: Retro pixel font (`Press Start 2P` / `VT323` with crisp monospace fallback) for titles, dialogue, and battle HUDs.
