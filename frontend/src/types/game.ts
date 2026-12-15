export type ElementType =
  | 'Fire'
  | 'Water'
  | 'Nature'
  | 'Electric'
  | 'Ice'
  | 'Earth'
  | 'Wind'
  | 'Metal'
  | 'Light'
  | 'Shadow'
  | 'Poison'
  | 'Psychic'
  | 'Dragon'
  | 'Spirit'
  | 'Cosmic'
  | 'Neutral';

export type Rarity = 'Common' | 'Uncommon' | 'Rare' | 'Epic' | 'Legendary' | 'Mythical';

export type Personality =
  | 'Brave'
  | 'Loyal'
  | 'Curious'
  | 'Aggressive'
  | 'Timid'
  | 'Playful'
  | 'Calm'
  | 'Intelligent'
  | 'Protective'
  | 'Lazy';

export type StatusCondition =
  | 'None'
  | 'Burn'
  | 'Poison'
  | 'Paralysis'
  | 'Sleep'
  | 'Freeze'
  | 'Confusion'
  | 'Exhaustion';

export type WeatherType = 'Clear' | 'Rain' | 'Snow' | 'Thunderstorm' | 'Leaves';
export type BiomeType =
  | 'Village'
  | 'Grasslands'
  | 'Forest'
  | 'Coast'
  | 'Volcano'
  | 'Snowpeak'
  | 'Ruins'
  | 'Cave'
  | 'SurvivalIsland'
  | 'Settlement';

export interface MoveDefinition {
  id: string;
  name: string;
  type: ElementType;
  category: 'Physical' | 'Special' | 'Status';
  power: number;
  accuracy: number;
  maxPp: number;
  priority?: number;
  statusEffect?: { condition: StatusCondition; chance: number };
  statBoost?: { stat: 'attack' | 'defence' | 'speed'; stages: number; self: boolean };
  description: string;
}

export interface EvolutionRule {
  targetSpeciesId: string;
  minLevel: number;
  requiredBiome?: BiomeType;
  requiredMinFriendship?: number;
  requiredTrainingFocus?: 'Attack' | 'Defence' | 'Speed' | 'Balanced';
  requiredMutationItem?: string;
  description: string;
}

export interface EvomonSpecies {
  id: string;
  dexNumber: number;
  name: string;
  speciesTitle: string;
  description: string;
  primaryType: ElementType;
  secondaryType?: ElementType;
  rarity: Rarity;
  baseStats: {
    hp: number;
    attack: number;
    defence: number;
    spAttack: number;
    spDefence: number;
    speed: number;
  };
  learnset: { level: number; moveId: string }[];
  evolutions: EvolutionRule[];
  habitats: BiomeType[];
  captureDifficulty: number; // 10 (easy) to 95 (legendary)
  survivalSkill: string;
  jobSkill: 'Farming' | 'Mining' | 'Power' | 'Clinic' | 'Foraging' | 'Security';
  spriteKey: string;
}

export interface CreatureMoveSlot {
  moveId: string;
  currentPp: number;
  maxPp: number;
}

export interface EvomonGenetics {
  hpIv: number;
  atkIv: number;
  defIv: number;
  spAtkIv: number;
  spDefIv: number;
  spdIv: number;
  shiny: boolean;
  mutationTag?: string;
}

export interface EvomonInstance {
  uid: string;
  speciesId: string;
  nickname?: string;
  level: number;
  xp: number;
  nextLevelXp: number;
  maxHp: number;
  currentHp: number;
  attack: number;
  defence: number;
  spAttack: number;
  spDefence: number;
  speed: number;
  stamina: number;
  friendship: number;
  hunger: number;
  personality: Personality;
  status: StatusCondition;
  genetics: EvomonGenetics;
  moves: CreatureMoveSlot[];
  trainingPoints: { attack: number; defence: number; speed: number };
  battleHistory: { wins: number; losses: number; favoriteMoveType?: ElementType };
  nutritionScore: number;
  biomeExposure: Partial<Record<BiomeType, number>>;
  evolutionHistory: string[];
  caughtRegion: string;
  assignedJob?: string;
  workFatigue: number;
}

export interface BattleReplayRecord {
  id: string;
  timestamp: number;
  mode: string;
  opponent: string;
  won: boolean;
  turns: number;
  highlights: string[];
}

export interface ItemDefinition {
  id: string;
  name: string;
  category: 'Capture' | 'Healing' | 'Food' | 'Resource' | 'Tool' | 'Evolution';
  basePrice: number;
  description: string;
  captureBonus?: number;
  healHp?: number;
  cureStatus?: boolean;
  hungerRestore?: number;
  thirstRestore?: number;
  warmthRestore?: number;
}

export interface InventorySlot {
  itemId: string;
  quantity: number;
}

export interface QuestObjective {
  id: string;
  description: string;
  target: number;
  current: number;
  completed: boolean;
}

export interface Quest {
  id: string;
  title: string;
  category: 'Main' | 'Side' | 'Dynamic';
  giver: string;
  description: string;
  objectives: QuestObjective[];
  rewardGold: number;
  rewardXp: number;
  rewardItems?: InventorySlot[];
  status: 'Active' | 'Completed';
}

export interface NPCMemory {
  timestamp: number;
  summary: string;
  sentiment: number; // -10 to +10
}

export interface AutonomousNPC {
  id: string;
  name: string;
  role: 'Rival' | 'GymLeader' | 'Merchant' | 'Researcher' | 'Villager';
  spriteKey: string;
  personality: string;
  homeLocation: string;
  currentRegion: BiomeType;
  x: number;
  y: number;
  goal: string;
  gold: number;
  reputation: number;
  relationship: number;
  team: { speciesId: string; level: number }[];
  memories: NPCMemory[];
  defeatedCount: number;
}

export interface SettlementBuilding {
  id: string;
  type: 'Cottage' | 'Farm' | 'Clinic' | 'PowerMill' | 'Market' | 'Arena' | 'Dojo';
  name: string;
  x: number;
  y: number;
  level: number;
  assignedEvomonUid?: string;
  lastProducedAt: number;
}

export interface PlayerBusiness {
  id: string;
  name: string;
  type: 'Shop' | 'Clinic' | 'TrainingCenter' | 'FarmCo' | 'Gym';
  region: BiomeType;
  level: number;
  hiredTrainers: number;
  staffCostPerTick: number;
  totalRevenue: number;
  totalExpenses: number;
  stock: InventorySlot[];
}

export interface SurvivalStats {
  hunger: number; // 0-100
  thirst: number; // 0-100
  stamina: number; // 0-100
  temperature: number; // 0-100 (50 ideal)
}

export interface Achievement {
  id: string;
  title: string;
  description: string;
  unlocked: boolean;
  unlockedAt?: number;
}

export interface BattleContext {
  mode: 'Wild' | 'Trainer' | 'Rival' | 'Gym' | 'Boss' | 'Arena';
  seed: number;
  enemyName: string;
  enemyNpcId?: string;
  gymBadgeId?: string;
  enemyTeam: EvomonInstance[];
  activeEnemyIndex: number;
  biome: BiomeType;
  weather: WeatherType;
}

export type ActiveModal =
  | null
  | 'team'
  | 'catalogue'
  | 'inventory'
  | 'map'
  | 'quests'
  | 'crafting'
  | 'settlement'
  | 'tycoon'
  | 'shop'
  | 'achievements'
  | 'settings'
  | 'save'
  | 'starter'
  | 'evolution'
  | 'leaderboard'
  | 'multiplayer'
  | 'credits'
  | 'guide';

export type GameScreen = 'title' | 'creator' | 'playing';
