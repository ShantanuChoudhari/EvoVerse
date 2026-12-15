import Phaser from 'phaser';
import { CREATURES_DB } from '../../data/creatures';

export const CHARACTER_KEYS = [
  'player_azure',
  'player_crimson',
  'player_emerald',
  'player_amber',
  'npc_professor',
  'npc_rival_kai',
  'npc_rival_lyra',
  'npc_rival_thorne',
  'npc_rival_mira',
  'npc_rival_zephyr',
  'npc_nurse',
  'npc_merchant',
  'npc_villager',
  'npc_gym_leader',
] as const;

export function registerAllGameAnimations(scene: Phaser.Scene): void {
  const dirs = ['down', 'left', 'right', 'up'] as const;

  for (const key of CHARACTER_KEYS) {
    dirs.forEach((d, row) => {
      const base = row * 6;
      const defs: { suffix: string; frames: number[]; frameRate: number; repeat: number }[] = [
        { suffix: `idle_${d}`, frames: [base, base, base, base + 1], frameRate: 3, repeat: -1 },
        { suffix: `walk_${d}`, frames: [base + 2, base, base + 3, base], frameRate: 9, repeat: -1 },
        { suffix: `run_${d}`, frames: [base + 4, base + 2, base + 5, base + 3], frameRate: 14, repeat: -1 },
      ];
      for (const def of defs) {
        const animKey = `${key}_${def.suffix}`;
        if (!scene.anims.exists(animKey)) {
          scene.anims.create({
            key: animKey,
            frames: scene.anims.generateFrameNumbers(key, { frames: def.frames }),
            frameRate: def.frameRate,
            repeat: def.repeat,
          });
        }
      }
    });

    // Action row (Row 4 = frames 24..29)
    const actionDefs: { suffix: string; frames: number[]; frameRate: number; repeat: number }[] = [
      { suffix: 'interact', frames: [24, 0], frameRate: 6, repeat: 0 },
      { suffix: 'gather', frames: [25, 24, 25, 0], frameRate: 10, repeat: 1 },
      { suffix: 'throw', frames: [26, 24], frameRate: 8, repeat: 0 },
      { suffix: 'swim', frames: [27, 27], frameRate: 3, repeat: -1 },
      { suffix: 'fish', frames: [28, 24], frameRate: 4, repeat: 1 },
      { suffix: 'celebrate', frames: [29, 0, 29, 0], frameRate: 8, repeat: 1 },
    ];
    for (const def of actionDefs) {
      const animKey = `${key}_${def.suffix}`;
      if (!scene.anims.exists(animKey)) {
        scene.anims.create({
          key: animKey,
          frames: scene.anims.generateFrameNumbers(key, { frames: def.frames }),
          frameRate: def.frameRate,
          repeat: def.repeat,
        });
      }
    }
  }

  // 30 Original Evomons (8x2 grid = 16 frames per sheet)
  for (const sp of CREATURES_DB) {
    const k = sp.spriteKey;
    const specs = [
      { name: `${k}_idle`, frames: [0, 0, 0, 1], frameRate: 3, repeat: -1 },
      { name: `${k}_walk`, frames: [2, 3], frameRate: 7, repeat: -1 },
      { name: `${k}_attack`, frames: [4, 5, 4], frameRate: 10, repeat: 0 },
      { name: `${k}_hit`, frames: [6, 0], frameRate: 8, repeat: 0 },
    ];
    for (const s of specs) {
      if (!scene.anims.exists(s.name)) {
        scene.anims.create({
          key: s.name,
          frames: scene.anims.generateFrameNumbers(k, { frames: s.frames }),
          frameRate: s.frameRate,
          repeat: s.repeat,
        });
      }
    }
  }
}
