import { BiomeType, Quest, WeatherType } from '../types/game';

export type UniverseEvent =
  | { type: 'CreatureCaptured'; speciesId: string; region: BiomeType }
  | { type: 'BattleCompleted'; mode: string; won: boolean }
  | { type: 'CreatureEvolved'; speciesId: string }
  | { type: 'RegionDiscovered'; region: BiomeType }
  | { type: 'ResourceCollected'; itemId: string }
  | { type: 'BuildingConstructed'; buildingType: string }
  | { type: 'WeatherChanged'; weather: WeatherType; region: BiomeType }
  | { type: 'TournamentCompleted'; champion: string }
  | { type: 'MarketPriceUpdated'; eventBanner: string }
  | { type: 'QuestCompleted'; questId: string };

export interface AgentReaction {
  agentName:
    | 'WorldAgent'
    | 'TrainerAgent'
    | 'BattleAgent'
    | 'EvolutionAgent'
    | 'EconomyAgent'
    | 'CivilizationAgent'
    | 'SurvivalAgent'
    | 'QuestAgent'
    | 'StoryAgent'
    | 'RivalAgent';
  logMessage?: string;
  dynamicQuest?: Quest;
}

/**
 * Deterministic Multi-Agent Event Bus.
 * Coordinates logical domain agents without making paid LLM calls.
 */
export function dispatchUniverseEvent(
  event: UniverseEvent,
  existingQuestIds: string[]
): AgentReaction[] {
  const reactions: AgentReaction[] = [];

  switch (event.type) {
    case 'WeatherChanged': {
      reactions.push({
        agentName: 'WorldAgent',
        logMessage: `WorldAgent: Weather shifted to ${event.weather} across ${event.region}.`,
      });
      if (
        (event.weather === 'Thunderstorm' || event.weather === 'Rain') &&
        !existingQuestIds.includes('dyn_storm_relief')
      ) {
        reactions.push({
          agentName: 'QuestAgent',
          logMessage: 'QuestAgent: Storm Relief mission posted in Willowbrook!',
          dynamicQuest: {
            id: 'dyn_storm_relief',
            title: 'Dynamic: Storm Harvest Relief',
            category: 'Dynamic',
            giver: 'Mayor Rowan',
            description:
              'Heavy storms disrupted local berries. Gather 2 Sweet Berries or Wild Herbs to stabilize supplies.',
            objectives: [
              {
                id: 'obj_dyn_gather',
                description: 'Gather resources in the wild',
                target: 2,
                current: 0,
                completed: false,
              },
            ],
            rewardGold: 260,
            rewardXp: 90,
            status: 'Active',
          },
        });
      }
      break;
    }
    case 'BuildingConstructed': {
      reactions.push({
        agentName: 'CivilizationAgent',
        logMessage: `CivilizationAgent: ${event.buildingType} added to Horizon Haven infrastructure.`,
      });
      reactions.push({
        agentName: 'EconomyAgent',
        logMessage: 'EconomyAgent: Construction raised regional timber & stone demand.',
      });
      break;
    }
    case 'CreatureCaptured': {
      reactions.push({
        agentName: 'EvolutionAgent',
        logMessage: `EvolutionAgent: Registered genetic profile for ${event.speciesId}.`,
      });
      break;
    }
    case 'CreatureEvolved': {
      reactions.push({
        agentName: 'StoryAgent',
        logMessage: `StoryAgent: Researchers noted a natural evolution into ${event.speciesId}!`,
      });
      break;
    }
    case 'BattleCompleted': {
      reactions.push({
        agentName: 'RivalAgent',
        logMessage: `RivalAgent: Recorded ${event.mode} outcome (${event.won ? 'Victory' : 'Recovery'}).`,
      });
      break;
    }
    case 'ResourceCollected': {
      reactions.push({
        agentName: 'SurvivalAgent',
        logMessage: `SurvivalAgent: Harvested ${event.itemId}; field crafting options updated.`,
      });
      break;
    }
    case 'RegionDiscovered': {
      reactions.push({
        agentName: 'TrainerAgent',
        logMessage: `TrainerAgent: Fast travel route unlocked for ${event.region}.`,
      });
      break;
    }
    case 'TournamentCompleted': {
      reactions.push({
        agentName: 'BattleAgent',
        logMessage: `BattleAgent: Championship concluded — Champion: ${event.champion}!`,
      });
      break;
    }
    default:
      break;
  }

  return reactions;
}
