import { ItemDefinition } from '../types/game';

export const ITEMS_DB: Record<string, ItemDefinition> = {
  evo_orb: {
    id: 'evo_orb',
    name: 'Evo Orb',
    category: 'Capture',
    basePrice: 120,
    captureBonus: 1.0,
    description: 'Standard capture device for wild Evomons.',
  },
  great_orb: {
    id: 'great_orb',
    name: 'Great Orb',
    category: 'Capture',
    basePrice: 320,
    captureBonus: 1.65,
    description: 'High-resonance orb with improved capture odds.',
  },
  ultra_orb: {
    id: 'ultra_orb',
    name: 'Apex Orb',
    category: 'Capture',
    basePrice: 680,
    captureBonus: 2.35,
    description: 'Precision orb engineered for rare and epic Evomons.',
  },
  potion: {
    id: 'potion',
    name: 'Vital Tonic',
    category: 'Healing',
    basePrice: 100,
    healHp: 35,
    description: 'Restores 35 HP to one Evomon.',
  },
  super_potion: {
    id: 'super_potion',
    name: 'Hyper Tonic',
    category: 'Healing',
    basePrice: 280,
    healHp: 90,
    description: 'Restores 90 HP to one Evomon.',
  },
  panacea_herb: {
    id: 'panacea_herb',
    name: 'Panacea Herb',
    category: 'Healing',
    basePrice: 160,
    cureStatus: true,
    description: 'Cures Burn, Poison, Paralysis, Sleep, Freeze, or Confusion.',
  },
  berry_treat: {
    id: 'berry_treat',
    name: 'Sweet Berry',
    category: 'Food',
    basePrice: 45,
    healHp: 15,
    hungerRestore: 25,
    description: 'Wild Evomons adore these; builds friendship and calms targets.',
  },
  trail_ration: {
    id: 'trail_ration',
    name: 'Trail Ration',
    category: 'Food',
    basePrice: 80,
    hungerRestore: 45,
    description: 'Hearty cooked meal that restores trainer hunger on Survival Island.',
  },
  spring_flask: {
    id: 'spring_flask',
    name: 'Spring Flask',
    category: 'Food',
    basePrice: 60,
    thirstRestore: 50,
    description: 'Pure mountain water for wilderness exploration.',
  },
  wood: {
    id: 'wood',
    name: 'Timber',
    category: 'Resource',
    basePrice: 25,
    description: 'Sturdy wood used for campfires, tools, and settlement buildings.',
  },
  stone: {
    id: 'stone',
    name: 'Quarry Stone',
    category: 'Resource',
    basePrice: 35,
    description: 'Cut stone for foundations, workshops, and walls.',
  },
  herb: {
    id: 'herb',
    name: 'Wild Herb',
    category: 'Resource',
    basePrice: 30,
    description: 'Aromatic forest plant used to craft tonics.',
  },
  crystal: {
    id: 'crystal',
    name: 'Aether Crystal',
    category: 'Resource',
    basePrice: 140,
    description: 'Resonant mineral used for Apex Orbs and power stations.',
  },
  genesis_shard: {
    id: 'genesis_shard',
    name: 'Genesis Shard',
    category: 'Evolution',
    basePrice: 850,
    description: 'Rare evolutionary catalyst that awakens hidden astral branches.',
  },
  campfire_kit: {
    id: 'campfire_kit',
    name: 'Campfire Kit',
    category: 'Tool',
    basePrice: 150,
    warmthRestore: 35,
    description: 'Provides warmth and lets you rest to restore stamina.',
  },
  shelter_kit: {
    id: 'shelter_kit',
    name: 'Field Shelter',
    category: 'Tool',
    basePrice: 280,
    warmthRestore: 50,
    description: 'Portable survival shelter that restores stamina, warmth, and protects from storms.',
  },
};

export interface CraftingRecipe {
  id: string;
  outputItemId: string;
  outputQty: number;
  ingredients: { itemId: string; quantity: number }[];
  requiresCreatureType?: string;
}

export const CRAFTING_RECIPES: CraftingRecipe[] = [
  {
    id: 'craft_potion',
    outputItemId: 'potion',
    outputQty: 2,
    ingredients: [
      { itemId: 'herb', quantity: 2 },
      { itemId: 'spring_flask', quantity: 1 },
    ],
  },
  {
    id: 'craft_evo_orb',
    outputItemId: 'evo_orb',
    outputQty: 2,
    ingredients: [
      { itemId: 'stone', quantity: 2 },
      { itemId: 'crystal', quantity: 1 },
    ],
  },
  {
    id: 'craft_great_orb',
    outputItemId: 'great_orb',
    outputQty: 1,
    ingredients: [
      { itemId: 'evo_orb', quantity: 1 },
      { itemId: 'crystal', quantity: 1 },
      { itemId: 'herb', quantity: 1 },
    ],
  },
  {
    id: 'craft_ration',
    outputItemId: 'trail_ration',
    outputQty: 2,
    ingredients: [
      { itemId: 'berry_treat', quantity: 2 },
      { itemId: 'wood', quantity: 1 },
    ],
  },
  {
    id: 'craft_campfire',
    outputItemId: 'campfire_kit',
    outputQty: 1,
    ingredients: [
      { itemId: 'wood', quantity: 3 },
      { itemId: 'stone', quantity: 2 },
    ],
  },
  {
    id: 'craft_shelter',
    outputItemId: 'shelter_kit',
    outputQty: 1,
    ingredients: [
      { itemId: 'wood', quantity: 5 },
      { itemId: 'stone', quantity: 3 },
      { itemId: 'herb', quantity: 2 },
    ],
  },
];
