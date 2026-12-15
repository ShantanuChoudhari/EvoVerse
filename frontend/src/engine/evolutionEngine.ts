import { CREATURE_MAP } from '../data/creatures';
import { MOVES_DB } from '../data/moves';
import { BiomeType, EvomonInstance, EvolutionRule } from '../types/game';
import { computeStats, createEvomonInstance } from './creatureFactory';
import { SeededRNG } from './prng';

export function getTrainingFocus(mon: EvomonInstance): 'Attack' | 'Defence' | 'Speed' | 'Balanced' {
  const { attack, defence, speed } = mon.trainingPoints;
  if (attack > defence + 6 && attack > speed + 6) return 'Attack';
  if (defence > attack + 6 && defence > speed + 6) return 'Defence';
  if (speed > attack + 6 && speed > defence + 6) return 'Speed';
  return 'Balanced';
}

export function getEligibleEvolutions(
  mon: EvomonInstance,
  currentBiome: BiomeType,
  ownedItems: string[] = []
): EvolutionRule[] {
  const species = CREATURE_MAP[mon.speciesId];
  if (!species || species.evolutions.length === 0) return [];

  const focus = getTrainingFocus(mon);

  return species.evolutions.filter((rule) => {
    if (mon.level < rule.minLevel) return false;
    if (rule.requiredMinFriendship && mon.friendship < rule.requiredMinFriendship) return false;
    if (rule.requiredTrainingFocus && focus !== rule.requiredTrainingFocus) return false;
    if (rule.requiredBiome) {
      const exp = mon.biomeExposure[rule.requiredBiome] ?? 0;
      if (currentBiome !== rule.requiredBiome && exp < 2) return false;
    }
    if (rule.requiredMutationItem && !ownedItems.includes(rule.requiredMutationItem)) {
      return false;
    }
    return true;
  });
}

export function evolveEvomon(mon: EvomonInstance, targetSpeciesId: string): EvomonInstance {
  const target = CREATURE_MAP[targetSpeciesId];
  if (!target) throw new Error(`Invalid evolution target: ${targetSpeciesId}`);

  const stats = computeStats(targetSpeciesId, mon.level, mon.genetics, mon.trainingPoints);
  const existingIds = new Set(mon.moves.map((m) => m.moveId));
  const nextMoves = [...mon.moves];

  for (const learn of target.learnset) {
    if (learn.level <= mon.level && !existingIds.has(learn.moveId)) {
      const moveDef = MOVES_DB[learn.moveId];
      if (moveDef) {
        if (nextMoves.length >= 4) nextMoves.shift();
        nextMoves.push({ moveId: moveDef.id, currentPp: moveDef.maxPp, maxPp: moveDef.maxPp });
        existingIds.add(learn.moveId);
      }
    }
  }

  return {
    ...mon,
    speciesId: targetSpeciesId,
    maxHp: stats.maxHp,
    currentHp: stats.maxHp,
    attack: stats.attack,
    defence: stats.defence,
    spAttack: stats.spAttack,
    spDefence: stats.spDefence,
    speed: stats.speed,
    moves: nextMoves,
    evolutionHistory: [...mon.evolutionHistory, targetSpeciesId],
  };
}

export function breedEvomons(
  parentA: EvomonInstance,
  parentB: EvomonInstance,
  seed: number
): EvomonInstance {
  const rng = new SeededRNG(seed);
  const baseSpecies = parentA.evolutionHistory[0] ?? parentA.speciesId;
  const pickIv = (a: number, b: number) =>
    Math.min(31, Math.max(1, (rng.next() < 0.5 ? a : b) + rng.range(-2, 3)));

  return createEvomonInstance(baseSpecies, 1, parentA.caughtRegion as BiomeType, seed, {
    hpIv: pickIv(parentA.genetics.hpIv, parentB.genetics.hpIv),
    atkIv: pickIv(parentA.genetics.atkIv, parentB.genetics.atkIv),
    defIv: pickIv(parentA.genetics.defIv, parentB.genetics.defIv),
    spAtkIv: pickIv(parentA.genetics.spAtkIv, parentB.genetics.spAtkIv),
    spDefIv: pickIv(parentA.genetics.spDefIv, parentB.genetics.spDefIv),
    spdIv: pickIv(parentA.genetics.spdIv, parentB.genetics.spdIv),
    shiny: parentA.genetics.shiny || parentB.genetics.shiny ? rng.next() < 0.12 : rng.next() < 0.04,
    mutationTag: rng.next() < 0.15 ? 'HybridSpark' : undefined,
  });
}

/**
 * Procedural genetic & experiential creature biography generator.
 * Reflects battle history, nutrition, fighting style, genetics, and biome exposure.
 */
export function generateCreatureBio(mon: EvomonInstance): string {
  const sp = CREATURE_MAP[mon.speciesId];
  const focus = getTrainingFocus(mon);
  const wins = mon.battleHistory?.wins ?? 0;
  const nutrition = mon.nutritionScore ?? 65;
  const topBiome =
    Object.entries(mon.biomeExposure).sort((a, b) => (b[1] ?? 0) - (a[1] ?? 0))[0]?.[0] ??
    mon.caughtRegion;
  const ivTotal =
    mon.genetics.hpIv +
    mon.genetics.atkIv +
    mon.genetics.defIv +
    mon.genetics.spAtkIv +
    mon.genetics.spDefIv +
    mon.genetics.spdIv;
  const grade = ivTotal >= 145 ? 'Prodigy' : ivTotal >= 105 ? 'Vigorous' : 'Steady';

  return `${sp.name} (${mon.personality}, ${grade} genetics, ${focus} fighting style). Raised in ${topBiome} with ${wins} arena wins and ${nutrition}% nutrition vitality.`;
}
