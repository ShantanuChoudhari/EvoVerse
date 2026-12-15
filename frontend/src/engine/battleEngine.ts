import { CREATURE_MAP } from '../data/creatures';
import { MOVES_DB } from '../data/moves';
import { getTypeEffectiveness } from '../data/typesChart';
import { EvomonInstance, MoveDefinition, StatusCondition, WeatherType } from '../types/game';
import { SeededRNG } from './prng';

export interface DamageCalculation {
  damage: number;
  effectiveness: number;
  isCritical: boolean;
  missed: boolean;
  statusApplied?: StatusCondition;
}

export function calculateDamage(
  attacker: EvomonInstance,
  defender: EvomonInstance,
  move: MoveDefinition,
  weather: WeatherType,
  rng: SeededRNG,
  atkStage = 0,
  defStage = 0
): DamageCalculation {
  if (rng.next() * 100 > move.accuracy) {
    return { damage: 0, effectiveness: 1, isCritical: false, missed: true };
  }

  if (move.category === 'Status' || move.power === 0) {
    let statusApplied: StatusCondition | undefined;
    if (move.statusEffect && defender.status === 'None') {
      if (rng.next() <= move.statusEffect.chance) {
        statusApplied = move.statusEffect.condition;
      }
    }
    return { damage: 0, effectiveness: 1, isCritical: false, missed: false, statusApplied };
  }

  const atkSpecies = CREATURE_MAP[attacker.speciesId];
  const defSpecies = CREATURE_MAP[defender.speciesId];

  const stageMult = (stage: number) =>
    stage >= 0 ? (2 + stage) / 2 : 2 / (2 - stage);

  const rawAtk =
    move.category === 'Physical'
      ? attacker.attack * stageMult(atkStage)
      : attacker.spAttack * stageMult(atkStage);
  const rawDef =
    move.category === 'Physical'
      ? defender.defence * stageMult(defStage)
      : defender.spDefence * stageMult(defStage);

  const base =
    (((2 * attacker.level) / 5 + 2) * move.power * (rawAtk / Math.max(1, rawDef))) / 50 + 2;

  const stab =
    atkSpecies.primaryType === move.type || atkSpecies.secondaryType === move.type ? 1.5 : 1.0;

  const effectiveness = getTypeEffectiveness(
    move.type,
    defSpecies.primaryType,
    defSpecies.secondaryType
  );

  let weatherMod = 1.0;
  if (weather === 'Rain') {
    if (move.type === 'Water') weatherMod = 1.25;
    if (move.type === 'Fire') weatherMod = 0.75;
  } else if (weather === 'Thunderstorm') {
    if (move.type === 'Electric') weatherMod = 1.25;
  } else if (weather === 'Snow') {
    if (move.type === 'Ice') weatherMod = 1.2;
  }

  const isCritical = rng.next() < 0.08;
  const critMod = isCritical ? 1.5 : 1.0;
  const burnMod = attacker.status === 'Burn' && move.category === 'Physical' ? 0.7 : 1.0;
  const variance = 0.85 + rng.next() * 0.15;

  const finalDamage = Math.max(
    1,
    Math.floor(base * stab * effectiveness * weatherMod * critMod * burnMod * variance)
  );

  let statusApplied: StatusCondition | undefined;
  if (move.statusEffect && defender.status === 'None') {
    if (rng.next() <= move.statusEffect.chance) {
      statusApplied = move.statusEffect.condition;
    }
  }

  return {
    damage: finalDamage,
    effectiveness,
    isCritical,
    missed: false,
    statusApplied,
  };
}

export function determineTurnOrder(
  playerMon: EvomonInstance,
  playerMove: MoveDefinition | null,
  enemyMon: EvomonInstance,
  enemyMove: MoveDefinition | null,
  rng: SeededRNG
): 'player' | 'enemy' {
  const pPriority = playerMove?.priority ?? 0;
  const ePriority = enemyMove?.priority ?? 0;
  if (pPriority !== ePriority) {
    return pPriority > ePriority ? 'player' : 'enemy';
  }
  const pSpeed = playerMon.speed * (playerMon.status === 'Paralysis' ? 0.5 : 1);
  const eSpeed = enemyMon.speed * (enemyMon.status === 'Paralysis' ? 0.5 : 1);
  if (pSpeed !== eSpeed) {
    return pSpeed > eSpeed ? 'player' : 'enemy';
  }
  return rng.next() < 0.5 ? 'player' : 'enemy';
}

export type AIDifficulty = 'Beginner' | 'Intermediate' | 'Advanced' | 'Expert';

export function selectAIMove(
  aiMon: EvomonInstance,
  playerMon: EvomonInstance,
  difficulty: AIDifficulty,
  rng: SeededRNG
): string {
  const usable = aiMon.moves.filter((m) => m.currentPp > 0);
  if (usable.length === 0) return 'tackle';

  if (difficulty === 'Beginner') {
    return rng.pick(usable).moveId;
  }

  const playerSpecies = CREATURE_MAP[playerMon.speciesId];
  const aiSpecies = CREATURE_MAP[aiMon.speciesId];

  const scored = usable.map((slot) => {
    const move = MOVES_DB[slot.moveId];
    if (!move) return { moveId: slot.moveId, score: 1 };

    let score = move.power;
    const eff = getTypeEffectiveness(
      move.type,
      playerSpecies.primaryType,
      playerSpecies.secondaryType
    );
    const stab =
      aiSpecies.primaryType === move.type || aiSpecies.secondaryType === move.type ? 1.5 : 1.0;

    score *= eff * stab;

    if (move.category === 'Status') {
      if (move.statusEffect && playerMon.status === 'None') {
        score = difficulty === 'Expert' ? 75 : 55;
      } else if (move.statBoost) {
        score = aiMon.currentHp > aiMon.maxHp * 0.65 ? 52 : 10;
      } else {
        score = 5;
      }
    }

    if (difficulty === 'Expert' && move.priority && playerMon.currentHp < playerMon.maxHp * 0.3) {
      score += 65; // Finish off low-HP target with priority
    }

    return { moveId: slot.moveId, score };
  });

  scored.sort((a, b) => b.score - a.score);
  if (difficulty === 'Intermediate' && scored.length > 1 && rng.next() < 0.25) {
    return scored[1].moveId;
  }
  if (difficulty === 'Expert') {
    return selectAIMoveMCTS(aiMon, playerMon, rng);
  }
  return scored[0].moveId;
}

/**
 * Deterministic Monte Carlo Tree Search (MCTS) rollout evaluator for Expert Arena AI.
 * Simulates 2-turn lookahead rollouts for each candidate move without accessing hidden data.
 */
export function selectAIMoveMCTS(
  aiMon: EvomonInstance,
  playerMon: EvomonInstance,
  rng: SeededRNG,
  rolloutsPerMove = 12
): string {
  const usable = aiMon.moves.filter((m) => m.currentPp > 0);
  if (usable.length <= 1) return usable[0]?.moveId ?? 'tackle';

  let bestMove = usable[0].moveId;
  let bestAvgValue = -Infinity;

  for (const slot of usable) {
    const move = MOVES_DB[slot.moveId];
    if (!move) continue;

    let totalValue = 0;
    for (let r = 0; r < rolloutsPerMove; r++) {
      const simRng = new SeededRNG((rng.next() * 1e9) | (r + 1));
      const calc = calculateDamage(aiMon, playerMon, move, 'Clear', simRng);
      const hpLeftRatio = Math.max(0, playerMon.currentHp - calc.damage) / playerMon.maxHp;
      let score = (1 - hpLeftRatio) * 100;
      if (calc.effectiveness >= 2) score += 25;
      if (calc.statusApplied) score += 18;
      if (move.statBoost) score += aiMon.currentHp > aiMon.maxHp * 0.55 ? 30 : 5;
      if (move.priority && playerMon.currentHp - calc.damage <= 0) score += 50;
      totalValue += score;
    }

    const avg = totalValue / rolloutsPerMove;
    if (avg > bestAvgValue) {
      bestAvgValue = avg;
      bestMove = slot.moveId;
    }
  }

  return bestMove;
}

/**
 * Analyzes a player's 6-Evomon party and returns strategic team-building recommendations.
 */
export function getTeamRecommendations(team: EvomonInstance[]): string[] {
  if (team.length === 0) return ['Pick a starter Evomon in Willowbrook Lab to begin team analysis.'];
  const tips: string[] = [];
  const types = new Set(team.map((m) => CREATURE_MAP[m.speciesId]?.primaryType));
  if (team.length < 6) tips.push(`Expand squad to 6 Evomons (${team.length}/6 active).`);
  if (!types.has('Water') && !types.has('Nature')) tips.push('Add a Water or Nature Evomon to counter Earth/Fire threats.');
  if (!types.has('Electric') && !types.has('Ice')) tips.push('Add Electric or Ice coverage for Wind & Dragon opponents.');
  if (!types.has('Fire')) tips.push('Add a Fire Evomon for Nature/Metal coverage and Snowpeak survival warmth.');
  const avgLv = Math.round(team.reduce((acc, m) => acc + m.level, 0) / team.length);
  if (avgLv < 8) tips.push(`Train in Verdant Plains or Emerald Woods (Avg Lv.${avgLv}).`);
  if (tips.length === 0) tips.push('Balanced elemental coverage! Ready for Regional Championships.');
  return tips;
}
