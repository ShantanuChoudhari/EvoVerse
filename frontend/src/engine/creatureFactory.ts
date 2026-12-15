import { CREATURE_MAP } from '../data/creatures';
import { MOVES_DB } from '../data/moves';
import {
  BiomeType,
  CreatureMoveSlot,
  EvomonGenetics,
  EvomonInstance,
  Personality,
} from '../types/game';
import { SeededRNG } from './prng';

const PERSONALITIES: Personality[] = [
  'Brave',
  'Loyal',
  'Curious',
  'Aggressive',
  'Timid',
  'Playful',
  'Calm',
  'Intelligent',
  'Protective',
  'Lazy',
];

export function xpForLevel(level: number): number {
  return Math.floor(25 * Math.pow(level, 2.1));
}

export function computeStats(
  speciesId: string,
  level: number,
  genetics: EvomonGenetics,
  training: { attack: number; defence: number; speed: number }
) {
  const sp = CREATURE_MAP[speciesId];
  const calc = (base: number, iv: number, ev: number, isHp = false) => {
    const core = Math.floor(((2 * base + iv + Math.floor(ev / 4)) * level) / 100);
    return isHp ? core + level + 12 : core + 6;
  };
  return {
    maxHp: calc(sp.baseStats.hp, genetics.hpIv, 0, true),
    attack: calc(sp.baseStats.attack, genetics.atkIv, training.attack),
    defence: calc(sp.baseStats.defence, genetics.defIv, training.defence),
    spAttack: calc(sp.baseStats.spAttack, genetics.spAtkIv, training.attack),
    spDefence: calc(sp.baseStats.spDefence, genetics.spDefIv, training.defence),
    speed: calc(sp.baseStats.speed, genetics.spdIv, training.speed),
  };
}

export function createEvomonInstance(
  speciesId: string,
  level: number,
  caughtRegion: BiomeType = 'Village',
  seed: number = Date.now(),
  customGenetics?: Partial<EvomonGenetics>
): EvomonInstance {
  const sp = CREATURE_MAP[speciesId];
  if (!sp) {
    throw new Error(`Unknown Evomon species: ${speciesId}`);
  }
  const rng = new SeededRNG(seed);
  const genetics: EvomonGenetics = {
    hpIv: customGenetics?.hpIv ?? rng.range(4, 31),
    atkIv: customGenetics?.atkIv ?? rng.range(4, 31),
    defIv: customGenetics?.defIv ?? rng.range(4, 31),
    spAtkIv: customGenetics?.spAtkIv ?? rng.range(4, 31),
    spDefIv: customGenetics?.spDefIv ?? rng.range(4, 31),
    spdIv: customGenetics?.spdIv ?? rng.range(4, 31),
    shiny: customGenetics?.shiny ?? rng.next() < 0.03,
    mutationTag: customGenetics?.mutationTag,
  };
  const training = { attack: 0, defence: 0, speed: 0 };
  const stats = computeStats(speciesId, level, genetics, training);

  const availableMoves = sp.learnset
    .filter((entry) => entry.level <= level)
    .slice(-4)
    .map((entry): CreatureMoveSlot => {
      const m = MOVES_DB[entry.moveId];
      return {
        moveId: entry.moveId,
        currentPp: m ? m.maxPp : 20,
        maxPp: m ? m.maxPp : 20,
      };
    });

  return {
    uid: `evo_${speciesId}_${seed}_${rng.range(100, 999)}`,
    speciesId,
    level,
    xp: 0,
    nextLevelXp: xpForLevel(level + 1) - xpForLevel(level),
    maxHp: stats.maxHp,
    currentHp: stats.maxHp,
    attack: stats.attack,
    defence: stats.defence,
    spAttack: stats.spAttack,
    spDefence: stats.spDefence,
    speed: stats.speed,
    stamina: 100,
    friendship: 50,
    hunger: 85,
    personality: rng.pick(PERSONALITIES),
    status: 'None',
    genetics,
    moves: availableMoves,
    trainingPoints: training,
    battleHistory: { wins: 0, losses: 0 },
    nutritionScore: 65,
    biomeExposure: { [caughtRegion]: 1 },
    evolutionHistory: [speciesId],
    caughtRegion,
    workFatigue: 0,
  };
}

export function grantEvomonXp(
  mon: EvomonInstance,
  amount: number,
  focus: 'attack' | 'defence' | 'speed' = 'attack'
): { updated: EvomonInstance; leveledUp: boolean; newMoves: string[] } {
  let updated: EvomonInstance = {
    ...mon,
    xp: mon.xp + amount,
    friendship: Math.min(100, mon.friendship + 2),
    trainingPoints: {
      ...mon.trainingPoints,
      [focus]: mon.trainingPoints[focus] + 4,
    },
  };
  let leveledUp = false;
  const newMoves: string[] = [];

  while (updated.xp >= updated.nextLevelXp && updated.level < 100) {
    updated.xp -= updated.nextLevelXp;
    updated.level += 1;
    leveledUp = true;
    updated.nextLevelXp = Math.max(20, xpForLevel(updated.level + 1) - xpForLevel(updated.level));

    const stats = computeStats(
      updated.speciesId,
      updated.level,
      updated.genetics,
      updated.trainingPoints
    );
    const hpDiff = Math.max(1, stats.maxHp - updated.maxHp);
    updated = {
      ...updated,
      maxHp: stats.maxHp,
      currentHp: Math.min(stats.maxHp, updated.currentHp + hpDiff),
      attack: stats.attack,
      defence: stats.defence,
      spAttack: stats.spAttack,
      spDefence: stats.spDefence,
      speed: stats.speed,
    };

    const sp = CREATURE_MAP[updated.speciesId];
    for (const learned of sp.learnset) {
      if (learned.level === updated.level && !updated.moves.some((m) => m.moveId === learned.moveId)) {
        const moveDef = MOVES_DB[learned.moveId];
        if (moveDef) {
          newMoves.push(moveDef.name);
          const nextMoves = [...updated.moves];
          if (nextMoves.length >= 4) nextMoves.shift();
          nextMoves.push({ moveId: moveDef.id, currentPp: moveDef.maxPp, maxPp: moveDef.maxPp });
          updated.moves = nextMoves;
        }
      }
    }
  }

  return { updated, leveledUp, newMoves };
}
