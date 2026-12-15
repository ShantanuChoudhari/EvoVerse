import { AutonomousNPC, BiomeType, WeatherType } from '../types/game';
import { SeededRNG } from './prng';

const GOALS_BY_ROLE: Record<string, string[]> = {
  Rival: [
    'Explore tall grass for stronger Evomons',
    'Train for the Regional Championship',
    'Challenge a Gym Leader',
    'Restock Tonics at the Market',
  ],
  Merchant: ['Restock regional caravan goods', 'Track supply shortages'],
  Researcher: ['Survey evolution anomalies', 'Catalog wild habitats'],
  Villager: ['Tend village gardens', 'Visit the local market'],
  GymLeader: ['Prepare Arena strategies', 'Mentor local trainers'],
};

const BIOMES: BiomeType[] = ['Village', 'Grasslands', 'Forest', 'Coast', 'Volcano', 'Ruins'];

/**
 * Utility-driven autonomous NPC tick + bounded offline progression.
 * Ensures NPCs grow, travel, and remember events without CPU spikes.
 */
export function stepAutonomousNPCs(
  npcs: AutonomousNPC[],
  weather: WeatherType,
  elapsedTicks: number,
  seed: number
): { npcs: AutonomousNPC[]; worldLog: string[] } {
  const rng = new SeededRNG(seed);
  // Bounded cap: max 24 offline steps so inactive players never return to runaway scaling
  const steps = Math.max(1, Math.min(24, elapsedTicks));
  const worldLog: string[] = [];

  const updated = npcs.map((npc) => {
    let next = { ...npc, team: npc.team.map((t) => ({ ...t })), memories: [...npc.memories] };

    for (let s = 0; s < steps; s++) {
      if (rng.next() < 0.35) {
        const goalPool = GOALS_BY_ROLE[next.role] ?? GOALS_BY_ROLE.Rival;
        next.goal = rng.pick(goalPool);
      }

      if (next.role === 'Rival') {
        if (rng.next() < 0.28) {
          next.currentRegion = weather === 'Thunderstorm' ? 'Village' : rng.pick(BIOMES);
        }
        // Gradual training progression capped reasonably
        if (rng.next() < 0.22 && next.team.length > 0) {
          const idx = rng.range(0, next.team.length - 1);
          if (next.team[idx].level < 28) {
            next.team[idx].level += 1;
            next.reputation += 2;
            if (s === steps - 1) {
              worldLog.push(`${next.name} trained in ${next.currentRegion} and grew stronger!`);
            }
          }
        }
        next.gold = Math.min(9999, next.gold + rng.range(5, 25));
      }
    }
    return next;
  });

  return { npcs: updated, worldLog: worldLog.slice(0, 4) };
}
