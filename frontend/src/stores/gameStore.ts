import { create } from 'zustand';
import { CREATURE_MAP } from '../data/creatures';
import { CRAFTING_RECIPES, ITEMS_DB } from '../data/items';
import { INITIAL_AUTONOMOUS_NPCS, INITIAL_QUESTS } from '../data/worldData';
import { stepAutonomousNPCs } from '../engine/autonomousNpcEngine';
import { audioEngine } from '../engine/audioSynth';
import { createEvomonInstance, grantEvomonXp } from '../engine/creatureFactory';
import { computeDynamicPrice, MarketState, WorldEventType } from '../engine/economyEngine';
import { evolveEvomon } from '../engine/evolutionEngine';
import { dispatchUniverseEvent, UniverseEvent } from '../engine/multiAgentBus';
import { loadFromIndexedDB, saveToIndexedDB, syncSaveToBackend } from '../services/saveService';
import {
  Achievement,
  ActiveModal,
  AutonomousNPC,
  BattleContext,
  BattleReplayRecord,
  BiomeType,
  EvomonInstance,
  GameScreen,
  InventorySlot,
  PlayerBusiness,
  Quest,
  SettlementBuilding,
  SurvivalStats,
  WeatherType,
} from '../types/game';

export type InteriorId = 'none' | 'lab' | 'clinic' | 'mart' | 'cottage' | 'gym';

export interface DialogueEntry {
  speaker: string;
  text: string;
  portrait?: string;
}

const INITIAL_ACHIEVEMENTS: Achievement[] = [
  { id: 'ach_first_mon', title: 'First Partner', description: 'Choose your starter Evomon.', unlocked: false },
  { id: 'ach_collector_5', title: 'Budding Researcher', description: 'Register 5 Evomon species.', unlocked: false },
  { id: 'ach_explorer_3', title: 'Master Explorer', description: 'Discover 3 distinct regions.', unlocked: false },
  { id: 'ach_badge_1', title: 'Crest Challenger', description: 'Earn your first Gym Badge.', unlocked: false },
  { id: 'ach_builder', title: 'Civilization Founder', description: 'Construct a building in Horizon Haven.', unlocked: false },
  { id: 'ach_tycoon', title: 'Trainer Tycoon', description: 'Open and operate a business.', unlocked: false },
  { id: 'ach_evolution', title: 'Evolution Researcher', description: 'Evolve an Evomon.', unlocked: false },
  { id: 'ach_survivor', title: 'Wilderness Survivor', description: 'Craft gear on your journey.', unlocked: false },
];

export interface GameState {
  screen: GameScreen;
  authToken: string | null;
  accountUsername: string | null;

  playerName: string;
  avatarKey: 'player_azure' | 'player_crimson' | 'player_emerald' | 'player_amber';
  trainerLevel: number;
  trainerXp: number;
  gold: number;
  elo: number;
  badges: string[];

  region: BiomeType;
  interior: InteriorId;
  playerX: number;
  playerY: number;
  returnExteriorPos: { x: number; y: number } | null;
  discoveredRegions: BiomeType[];

  timeMinutes: number; // 0..1440 (540 = 09:00 AM)
  dayCount: number;
  weather: WeatherType;
  season: 'Spring' | 'Summer' | 'Autumn' | 'Winter';

  team: EvomonInstance[];
  storage: EvomonInstance[];
  seenSpecies: string[];
  caughtSpecies: string[];
  inventory: InventorySlot[];
  quests: Quest[];
  npcs: AutonomousNPC[];
  settlementBuildings: SettlementBuilding[];
  settlementLevel: number;
  settlementPopulation: number;
  settlementFood: number;
  settlementElectricity: number;
  settlementSecurity: number;
  businesses: PlayerBusiness[];
  battleReplays: BattleReplayRecord[];
  market: MarketState;
  survival: SurvivalStats;
  achievements: Achievement[];

  dialogueQueue: DialogueEntry[];
  activeModal: ActiveModal;
  battle: BattleContext | null;
  battleSpeed: 1 | 2 | 3;
  cameraShakeEnabled: boolean;
  reducedFlashing: boolean;
  pendingEvolution: { monUid: string; targetSpeciesId: string } | null;
  notifications: { id: string; text: string }[];
  worldLog: string[];
  lastSavedAt: number;

  // Actions
  setScreen: (screen: GameScreen) => void;
  setAuth: (token: string | null, username: string | null) => void;
  startNewAdventure: (name: string, avatarKey: GameState['avatarKey']) => void;
  setLocation: (region: BiomeType, interior: InteriorId, x: number, y: number, saveReturnPos?: { x: number; y: number }) => void;
  setPlayerPosition: (x: number, y: number) => void;

  pushDialogue: (entries: DialogueEntry[]) => void;
  advanceDialogue: () => void;
  setActiveModal: (modal: ActiveModal) => void;
  notify: (text: string) => void;

  chooseStarter: (speciesId: string) => void;
  addItem: (itemId: string, qty: number) => void;
  consumeItem: (itemId: string, qty: number) => boolean;
  buyItem: (itemId: string, qty?: number) => void;
  sellItem: (itemId: string, qty?: number) => void;
  useHealingItemOnMon: (itemId: string, monUid: string) => void;
  useSurvivalItem: (itemId: string) => void;
  healAllTeam: () => void;

  startBattle: (ctx: BattleContext) => void;
  endBattle: (result: 'win' | 'lose' | 'fled' | 'caught', updatedTeam?: EvomonInstance[], caughtMon?: EvomonInstance) => void;
  updateTeam: (team: EvomonInstance[]) => void;
  swapTeamOrder: (idxA: number, idxB: number) => void;
  evolveMember: (monUid: string, targetSpeciesId: string) => void;
  breedMembers: (uidA: string, uidB: string) => void;

  craftItem: (recipeId: string) => void;
  constructBuilding: (type: SettlementBuilding['type']) => void;
  assignEvomonToBuilding: (buildingId: string, monUid: string | undefined) => void;
  collectSettlementYields: () => void;
  tradeWithNeighbor: (partner: 'Suncrest Port' | 'Ember Forge' | 'Frost Outpost') => void;
  defendSettlementRaid: () => void;

  openBusiness: (type: PlayerBusiness['type'], name: string, region?: BiomeType) => void;
  hireTrainer: (bizId: string) => void;
  organizeTournament: (bizId: string) => void;
  stockBusiness: (bizId: string, itemId: string, qty: number) => void;
  runBusinessCycle: () => void;
  addBattleReplay: (replay: BattleReplayRecord) => void;

  tickWorldSimulation: (minutesDelta?: number) => void;
  recordNpcInteraction: (npcId: string, summary: string, sentiment: number) => void;
  advanceQuestObjective: (objectiveId: string, delta?: number) => void;
  unlockAchievement: (achId: string) => void;
  setBattleSpeed: (speed: 1 | 2 | 3) => void;
  setVisualSettings: (patch: { cameraShakeEnabled?: boolean; reducedFlashing?: boolean }) => void;
  triggerEvolutionSequence: (monUid: string, targetSpeciesId: string) => void;
  finishEvolutionSequence: () => void;
  emitUniverseEvent: (event: UniverseEvent) => void;

  saveGame: (slot?: string) => Promise<void>;
  loadGame: (slot?: string) => Promise<boolean>;
}

const DEFAULT_INVENTORY: InventorySlot[] = [
  { itemId: 'evo_orb', quantity: 6 },
  { itemId: 'potion', quantity: 3 },
  { itemId: 'berry_treat', quantity: 4 },
  { itemId: 'trail_ration', quantity: 2 },
  { itemId: 'spring_flask', quantity: 2 },
  { itemId: 'wood', quantity: 8 },
  { itemId: 'stone', quantity: 5 },
];

export const useGameStore = create<GameState>((set, get) => ({
  screen: 'title',
  authToken: null,
  accountUsername: null,

  playerName: 'Alex',
  avatarKey: 'player_azure',
  trainerLevel: 1,
  trainerXp: 0,
  gold: 500,
  elo: 1000,
  badges: [],

  region: 'Village',
  interior: 'none',
  playerX: 16 * 16,
  playerY: 16 * 14,
  returnExteriorPos: null,
  discoveredRegions: ['Village'],

  timeMinutes: 560, // 9:20 AM
  dayCount: 1,
  weather: 'Clear',
  season: 'Spring',

  team: [],
  storage: [],
  seenSpecies: [],
  caughtSpecies: [],
  inventory: DEFAULT_INVENTORY,
  quests: INITIAL_QUESTS,
  npcs: INITIAL_AUTONOMOUS_NPCS,
  settlementBuildings: [],
  settlementLevel: 1,
  settlementPopulation: 8,
  settlementFood: 25,
  settlementElectricity: 10,
  settlementSecurity: 12,
  businesses: [],
  battleReplays: [],
  market: {
    multipliers: {},
    activeEvent: 'None',
    eventBanner: 'Regional markets are stable.',
  },
  survival: {
    hunger: 92,
    thirst: 92,
    stamina: 100,
    temperature: 50,
  },
  achievements: INITIAL_ACHIEVEMENTS,

  dialogueQueue: [],
  activeModal: null,
  battle: null,
  battleSpeed: 1,
  cameraShakeEnabled: true,
  reducedFlashing: false,
  pendingEvolution: null,
  notifications: [],
  worldLog: ['Welcome to Aetheria! Visit Professor Alder in the Research Lab to begin.'],
  lastSavedAt: Date.now(),

  setScreen: (screen) => set({ screen }),
  setAuth: (authToken, accountUsername) => set({ authToken, accountUsername }),

  startNewAdventure: (name, avatarKey) => {
    set({
      screen: 'playing',
      playerName: name.trim() || 'Alex',
      avatarKey,
      trainerLevel: 1,
      trainerXp: 0,
      gold: 500,
      elo: 1000,
      badges: [],
      region: 'Village',
      interior: 'none',
      playerX: 16 * 18,
      playerY: 16 * 16,
      returnExteriorPos: null,
      discoveredRegions: ['Village'],
      team: [],
      storage: [],
      seenSpecies: [],
      caughtSpecies: [],
      inventory: DEFAULT_INVENTORY.map((s) => ({ ...s })),
      quests: INITIAL_QUESTS.map((q) => ({
        ...q,
        objectives: q.objectives.map((o) => ({ ...o })),
      })),
      npcs: INITIAL_AUTONOMOUS_NPCS.map((n) => ({ ...n })),
      settlementBuildings: [],
      settlementLevel: 1,
      settlementPopulation: 8,
      settlementFood: 25,
      settlementElectricity: 10,
      settlementSecurity: 12,
      businesses: [],
      battleReplays: [],
      survival: { hunger: 95, thirst: 95, stamina: 100, temperature: 50 },
      achievements: INITIAL_ACHIEVEMENTS.map((a) => ({ ...a })),
      activeModal: null,
      battle: null,
      dialogueQueue: [
        {
          speaker: 'Professor Alder',
          text: `Welcome to Willowbrook Village, ${name.trim() || 'Alex'}! Head north into my teal-roofed Research Lab (press E at the door) to choose your first Evomon!`,
        },
      ],
    });
    audioEngine.playMusic('village');
  },

  setLocation: (region, interior, x, y, saveReturnPos) => {
    const state = get();
    const discovered = state.discoveredRegions.includes(region)
      ? state.discoveredRegions
      : [...state.discoveredRegions, region];

    const nextReturn =
      interior !== 'none'
        ? saveReturnPos ?? state.returnExteriorPos
        : null;

    // Record biome exposure on active team for dynamic evolution!
    const nextTeam =
      interior === 'none'
        ? state.team.map((m) => ({
            ...m,
            biomeExposure: {
              ...m.biomeExposure,
              [region]: (m.biomeExposure[region] ?? 0) + 1,
            },
          }))
        : state.team;

    set({
      region,
      interior,
      playerX: x,
      playerY: y,
      returnExteriorPos: nextReturn,
      discoveredRegions: discovered,
      team: nextTeam,
    });

    if (discovered.length >= 3) {
      get().unlockAchievement('ach_explorer_3');
    }
    if (!state.discoveredRegions.includes(region)) {
      get().emitUniverseEvent({ type: 'RegionDiscovered', region });
    }
    if (interior === 'none') {
      if (region === 'Forest') audioEngine.playMusic('forest');
      else if (region === 'Coast' || region === 'SurvivalIsland') audioEngine.playMusic('coast');
      else audioEngine.playMusic('village');
    }
  },

  setPlayerPosition: (x, y) => set({ playerX: x, playerY: y }),

  pushDialogue: (entries) =>
    set((s) => ({ dialogueQueue: [...s.dialogueQueue, ...entries] })),

  advanceDialogue: () => {
    audioEngine.playSfx('blip');
    set((s) => ({ dialogueQueue: s.dialogueQueue.slice(1) }));
  },

  setActiveModal: (activeModal) => {
    audioEngine.playSfx('blip');
    set({ activeModal });
  },

  notify: (text) => {
    const id = `${Date.now()}_${Math.random()}`;
    set((s) => ({
      notifications: [...s.notifications.slice(-3), { id, text }],
      worldLog: [text, ...s.worldLog].slice(0, 30),
    }));
    globalThis.setTimeout(() => {
      set((s) => ({ notifications: s.notifications.filter((n) => n.id !== id) }));
    }, 4200);
  },

  chooseStarter: (speciesId) => {
    const state = get();
    if (state.team.length > 0) {
      get().notify('You have already chosen your starter partner!');
      set({ activeModal: null });
      return;
    }
    const starter = createEvomonInstance(speciesId, 5, 'Village', Date.now());
    const sp = CREATURE_MAP[speciesId];
    set({
      team: [starter],
      seenSpecies: Array.from(new Set([...state.seenSpecies, speciesId])),
      caughtSpecies: Array.from(new Set([...state.caughtSpecies, speciesId])),
      activeModal: null,
      dialogueQueue: [
        {
          speaker: 'Professor Alder',
          text: `Splendid! ${sp.name} has bonded with you! Step into the tall grass east or north of Willowbrook to battle and capture wild Evomons.`,
        },
        {
          speaker: 'Tutorial',
          text: 'Use WASD/Arrows to move, Shift to run, E to interact, P for Party, I for Bag, M for World Map, and Q for Quests!',
        },
      ],
    });
    audioEngine.playSfx('catch_ok');
    get().advanceQuestObjective('obj_choose_starter', 1);
    get().unlockAchievement('ach_first_mon');
    get().notify(`Obtained starter ${sp.name}!`);
  },

  addItem: (itemId, qty) => {
    if (qty <= 0) return;
    set((s) => {
      const idx = s.inventory.findIndex((slot) => slot.itemId === itemId);
      if (idx >= 0) {
        const next = [...s.inventory];
        next[idx] = { ...next[idx], quantity: next[idx].quantity + qty };
        return { inventory: next };
      }
      return { inventory: [...s.inventory, { itemId, quantity: qty }] };
    });
  },

  consumeItem: (itemId, qty) => {
    const state = get();
    const slot = state.inventory.find((i) => i.itemId === itemId);
    if (!slot || slot.quantity < qty) return false;
    set({
      inventory: state.inventory
        .map((i) => (i.itemId === itemId ? { ...i, quantity: i.quantity - qty } : i))
        .filter((i) => i.quantity > 0),
    });
    return true;
  },

  buyItem: (itemId, qty = 1) => {
    const state = get();
    const price = computeDynamicPrice(itemId, state.market, state.weather, false) * qty;
    if (state.gold < price) {
      get().notify('Not enough Gold!');
      return;
    }
    set({ gold: state.gold - price });
    get().addItem(itemId, qty);
    audioEngine.playSfx('select');
    get().notify(`Bought ${qty}x ${ITEMS_DB[itemId]?.name ?? itemId} for ${price}G.`);
  },

  sellItem: (itemId, qty = 1) => {
    const state = get();
    if (!get().consumeItem(itemId, qty)) return;
    const revenue = computeDynamicPrice(itemId, state.market, state.weather, true) * qty;
    set((s) => ({ gold: s.gold + revenue }));
    audioEngine.playSfx('select');
    get().notify(`Sold ${qty}x ${ITEMS_DB[itemId]?.name ?? itemId} for ${revenue}G.`);
  },

  useHealingItemOnMon: (itemId, monUid) => {
    const item = ITEMS_DB[itemId];
    if (!item) return;
    const state = get();
    const mon = state.team.find((m) => m.uid === monUid);
    if (!mon) return;
    if (!get().consumeItem(itemId, 1)) return;

    const updatedTeam = state.team.map((m) => {
      if (m.uid !== monUid) return m;
      return {
        ...m,
        currentHp: item.healHp ? Math.min(m.maxHp, m.currentHp + item.healHp) : m.currentHp,
        status: item.cureStatus ? 'None' : m.status,
        friendship: item.hungerRestore ? Math.min(100, m.friendship + 6) : m.friendship,
        nutritionScore: item.hungerRestore ? Math.min(100, (m.nutritionScore ?? 65) + 8) : m.nutritionScore ?? 65,
      };
    });
    set({ team: updatedTeam });
    audioEngine.playSfx('heal');
    get().notify(`Used ${item.name} on ${CREATURE_MAP[mon.speciesId].name}!`);
  },

  useSurvivalItem: (itemId) => {
    const item = ITEMS_DB[itemId];
    if (!item) return;
    if (!get().consumeItem(itemId, 1)) return;
    set((s) => ({
      survival: {
        hunger: Math.min(100, s.survival.hunger + (item.hungerRestore ?? 0)),
        thirst: Math.min(100, s.survival.thirst + (item.thirstRestore ?? 0)),
        stamina: Math.min(100, s.survival.stamina + (item.warmthRestore ? 25 : 10)),
        temperature: item.warmthRestore
          ? Math.min(60, s.survival.temperature + item.warmthRestore)
          : s.survival.temperature,
      },
    }));
    audioEngine.playSfx('heal');
    get().notify(`Used ${item.name}.`);
  },

  healAllTeam: () => {
    set((s) => ({
      team: s.team.map((m) => ({
        ...m,
        currentHp: m.maxHp,
        status: 'None',
        stamina: 100,
        workFatigue: 0,
        moves: m.moves.map((mv) => ({ ...mv, currentPp: mv.maxPp })),
      })),
    }));
    audioEngine.playSfx('heal');
    get().notify('Your Evomons were fully restored at the Clinic!');
  },

  startBattle: (ctx) => {
    const state = get();
    if (state.team.length === 0) {
      get().notify('Choose a starter Evomon from Professor Alder first!');
      return;
    }
    const hasHealthy = state.team.some((m) => m.currentHp > 0);
    if (!hasHealthy) {
      get().notify('Your team has fainted! Visit the Clinic first.');
      return;
    }
    const seen = new Set(state.seenSpecies);
    ctx.enemyTeam.forEach((e) => seen.add(e.speciesId));
    set({
      battle: ctx,
      seenSpecies: Array.from(seen),
      activeModal: null,
    });
    audioEngine.playMusic(ctx.mode === 'Boss' || ctx.mode === 'Gym' ? 'boss' : 'battle');
  },

  endBattle: (result, updatedTeam, caughtMon) => {
    const state = get();
    const ctx = state.battle;
    let nextTeam = updatedTeam ?? state.team;
    let nextStorage = state.storage;
    let nextCaught = state.caughtSpecies;
    let nextGold = state.gold;
    let nextBadges = state.badges;
    let nextElo = state.elo;
    let nextXp = state.trainerXp;
    let nextLevel = state.trainerLevel;

    if (caughtMon) {
      nextCaught = Array.from(new Set([...nextCaught, caughtMon.speciesId]));
      if (nextTeam.length < 6) {
        nextTeam = [...nextTeam, caughtMon];
      } else {
        nextStorage = [...nextStorage, caughtMon];
      }
      get().advanceQuestObjective('obj_capture_2', 1);
      if (nextCaught.length >= 5) {
        get().unlockAchievement('ach_collector_5');
      }
      get().emitUniverseEvent({
        type: 'CreatureCaptured',
        speciesId: caughtMon.speciesId,
        region: state.region,
      });
    }

    if (result === 'win' && ctx) {
      nextTeam = nextTeam.map((m, i) =>
        i === 0
          ? {
              ...m,
              battleHistory: {
                ...m.battleHistory,
                wins: (m.battleHistory?.wins ?? 0) + 1,
              },
            }
          : m
      );
      get().emitUniverseEvent({ type: 'BattleCompleted', mode: ctx.mode, won: true });
      const goldReward = ctx.mode === 'Gym' ? 450 : ctx.mode === 'Rival' ? 250 : 90;
      nextGold += goldReward;
      nextXp += ctx.mode === 'Gym' ? 120 : 40;
      if (nextXp >= nextLevel * 100) {
        nextXp -= nextLevel * 100;
        nextLevel += 1;
      }
      if (ctx.mode === 'Gym' && ctx.gymBadgeId && !nextBadges.includes(ctx.gymBadgeId)) {
        nextBadges = [...nextBadges, ctx.gymBadgeId];
        get().advanceQuestObjective('obj_gyms', 1);
        get().unlockAchievement('ach_badge_1');
        get().notify(`Earned the ${ctx.gymBadgeId}!`);
      }
      if (ctx.enemyNpcId) {
        nextElo += 18;
        get().recordNpcInteraction(ctx.enemyNpcId, 'Lost a thrilling battle to the player.', 3);
      }
    } else if (result === 'lose') {
      // Safe recovery at village clinic without punishing irreversible loss
      nextTeam = nextTeam.map((m) => ({ ...m, currentHp: Math.max(1, Math.floor(m.maxHp * 0.5)), status: 'None' }));
    }

    set({
      battle: null,
      team: nextTeam,
      storage: nextStorage,
      caughtSpecies: nextCaught,
      gold: nextGold,
      badges: nextBadges,
      elo: nextElo,
      trainerXp: nextXp,
      trainerLevel: nextLevel,
    });

    const reg = state.region;
    audioEngine.playMusic(reg === 'Forest' ? 'forest' : reg === 'Coast' ? 'coast' : 'village');
  },

  updateTeam: (team) => set({ team }),

  swapTeamOrder: (idxA, idxB) => {
    set((s) => {
      if (idxA < 0 || idxB < 0 || idxA >= s.team.length || idxB >= s.team.length) return {};
      const next = [...s.team];
      const tmp = next[idxA];
      next[idxA] = next[idxB];
      next[idxB] = tmp;
      return { team: next };
    });
  },

  evolveMember: (monUid, targetSpeciesId) => {
    const state = get();
    const targetMon = state.team.find((m) => m.uid === monUid);
    if (!targetMon) return;
    const evolved = evolveEvomon(targetMon, targetSpeciesId);
    const sp = CREATURE_MAP[targetSpeciesId];
    set({
      team: state.team.map((m) => (m.uid === monUid ? evolved : m)),
      seenSpecies: Array.from(new Set([...state.seenSpecies, targetSpeciesId])),
      caughtSpecies: Array.from(new Set([...state.caughtSpecies, targetSpeciesId])),
    });
    audioEngine.playSfx('levelup');
    get().unlockAchievement('ach_evolution');
    get().notify(`${CREATURE_MAP[targetMon.speciesId].name} evolved into ${sp.name}!`);
  },

  breedMembers: (uidA, uidB) => {
    // Dynamic breeding implemented cleanly in Evolution / Breeding modal
    import('../engine/evolutionEngine').then(({ breedEvomons }) => {
      const state = get();
      const a = state.team.find((m) => m.uid === uidA);
      const b = state.team.find((m) => m.uid === uidB);
      if (!a || !b || a.uid === b.uid) return;
      const child = breedEvomons(a, b, Date.now());
      const sp = CREATURE_MAP[child.speciesId];
      if (state.team.length < 6) {
        set({ team: [...state.team, child] });
      } else {
        set({ storage: [...state.storage, child] });
      }
      audioEngine.playSfx('catch_ok');
      get().notify(`Bred a new Lv.1 ${sp.name} with inherited genetics!`);
    });
  },

  craftItem: (recipeId) => {
    const recipe = CRAFTING_RECIPES.find((r) => r.id === recipeId);
    if (!recipe) return;
    const state = get();
    for (const ing of recipe.ingredients) {
      const slot = state.inventory.find((i) => i.itemId === ing.itemId);
      if (!slot || slot.quantity < ing.quantity) {
        get().notify('Missing required ingredients!');
        return;
      }
    }
    for (const ing of recipe.ingredients) {
      get().consumeItem(ing.itemId, ing.quantity);
    }
    get().addItem(recipe.outputItemId, recipe.outputQty);
    audioEngine.playSfx('craft');
    get().unlockAchievement('ach_survivor');
    get().notify(`Crafted ${recipe.outputQty}x ${ITEMS_DB[recipe.outputItemId].name}!`);
  },

  constructBuilding: (type) => {
    const costs: Record<SettlementBuilding['type'], { wood: number; stone: number; gold: number; name: string }> = {
      Cottage: { wood: 4, stone: 2, gold: 150, name: 'Settler Cottage' },
      Farm: { wood: 4, stone: 2, gold: 200, name: 'Berry Farm' },
      Clinic: { wood: 3, stone: 4, gold: 300, name: 'Frontier Clinic' },
      PowerMill: { wood: 3, stone: 4, gold: 280, name: 'Wind Power Mill' },
      Market: { wood: 5, stone: 3, gold: 320, name: 'Trading Post' },
      Arena: { wood: 6, stone: 6, gold: 500, name: 'Settlement Arena' },
      Dojo: { wood: 4, stone: 4, gold: 350, name: 'Training Dojo' },
    };
    const cost = costs[type];
    const state = get();
    const wood = state.inventory.find((i) => i.itemId === 'wood')?.quantity ?? 0;
    const stone = state.inventory.find((i) => i.itemId === 'stone')?.quantity ?? 0;
    if (wood < cost.wood || stone < cost.stone || state.gold < cost.gold) {
      get().notify(`Need ${cost.wood} Wood, ${cost.stone} Stone, ${cost.gold}G.`);
      return;
    }
    get().consumeItem('wood', cost.wood);
    get().consumeItem('stone', cost.stone);
    const count = state.settlementBuildings.length;
    const newBuilding: SettlementBuilding = {
      id: `bld_${Date.now()}`,
      type,
      name: cost.name,
      x: 10 + (count % 4) * 6,
      y: 10 + Math.floor(count / 4) * 6,
      level: 1,
      lastProducedAt: Date.now(),
    };
    const nextBuildings = [...state.settlementBuildings, newBuilding];
    const nextTier = Math.min(5, 1 + Math.floor(nextBuildings.length / 2));
    set({
      gold: state.gold - cost.gold,
      settlementBuildings: nextBuildings,
      settlementLevel: nextTier,
      settlementPopulation: state.settlementPopulation + (type === 'Cottage' ? 6 : 2),
      settlementFood: state.settlementFood + (type === 'Farm' ? 18 : 0),
      settlementElectricity: state.settlementElectricity + (type === 'PowerMill' ? 22 : -2),
      settlementSecurity: state.settlementSecurity + (type === 'Arena' || type === 'Dojo' ? 15 : 2),
    });
    audioEngine.playSfx('craft');
    get().advanceQuestObjective('obj_build_1', 1);
    get().unlockAchievement('ach_builder');
    get().emitUniverseEvent({ type: 'BuildingConstructed', buildingType: type });
    get().notify(`Constructed ${cost.name} in Horizon Haven!`);
  },

  assignEvomonToBuilding: (buildingId, monUid) => {
    set((s) => ({
      settlementBuildings: s.settlementBuildings.map((b) =>
        b.id === buildingId ? { ...b, assignedEvomonUid: monUid } : b
      ),
    }));
    get().notify('Updated settlement worker assignment.');
  },

  collectSettlementYields: () => {
    const state = get();
    if (state.settlementBuildings.length === 0) return;
    let totalGold = 0;
    let nextTeam = [...state.team];
    let yieldedItems: string[] = [];

    for (const b of state.settlementBuildings) {
      const workerIdx = b.assignedEvomonUid
        ? nextTeam.findIndex((m) => m.uid === b.assignedEvomonUid)
        : -1;
      const bonus = workerIdx >= 0 && nextTeam[workerIdx].workFatigue < 80 ? 2 : 1;

      if (b.type === 'Farm') {
        get().addItem('berry_treat', 2 * bonus);
        get().addItem('herb', 1 * bonus);
        yieldedItems.push(`${2 * bonus} Berries`);
      } else if (b.type === 'PowerMill') {
        totalGold += 45 * bonus;
        yieldedItems.push(`${45 * bonus}G`);
      } else if (b.type === 'Market') {
        totalGold += 60 * bonus;
      } else if (b.type === 'Dojo' && workerIdx >= 0) {
        const res = grantEvomonXp(nextTeam[workerIdx], 30, 'speed');
        nextTeam[workerIdx] = res.updated;
      }

      if (workerIdx >= 0) {
        nextTeam[workerIdx] = {
          ...nextTeam[workerIdx],
          workFatigue: Math.min(100, nextTeam[workerIdx].workFatigue + 15),
        };
      }
    }

    set({ gold: state.gold + totalGold, team: nextTeam });
    audioEngine.playSfx('select');
    get().notify(
      `Collected settlement output${totalGold > 0 ? `: +${totalGold}G` : ''}${yieldedItems.length ? ` (${yieldedItems.join(', ')})` : ''}!`
    );
  },

  tradeWithNeighbor: (partner) => {
    const state = get();
    if (partner === 'Suncrest Port') {
      if (!get().consumeItem('wood', 2)) {
        get().notify('Need 2x Timber to trade with Suncrest Port!');
        return;
      }
      get().addItem('spring_flask', 2);
      set((s) => ({ gold: s.gold + 90, settlementFood: s.settlementFood + 6 }));
      get().notify('Traded 2 Timber with Suncrest Port (+2 Spring Flasks, +90G, +6 Food)!');
    } else if (partner === 'Ember Forge') {
      if (!get().consumeItem('stone', 2)) {
        get().notify('Need 2x Quarry Stone to trade with Ember Forge!');
        return;
      }
      get().addItem('crystal', 1);
      set((s) => ({ gold: s.gold + 110 }));
      get().notify('Traded 2 Stone with Ember Forge (+1 Aether Crystal, +110G)!');
    } else {
      if (!get().consumeItem('berry_treat', 2)) {
        get().notify('Need 2x Sweet Berries to trade with Frost Outpost!');
        return;
      }
      get().addItem('potion', 2);
      set((s) => ({ gold: s.gold + 85 }));
      get().notify('Traded 2 Berries with Frost Outpost (+2 Vital Tonics, +85G)!');
    }
    audioEngine.playSfx('select');
  },

  defendSettlementRaid: () => {
    const state = get();
    const raiders = [
      createEvomonInstance('016_shadeloom', 7 + state.settlementLevel, 'Settlement', Date.now()),
      createEvomonInstance('012_pebblor', 8 + state.settlementLevel, 'Settlement', Date.now() + 9),
    ];
    if (state.team.length > 0 && state.team.some((m) => m.currentHp > 0)) {
      get().startBattle({
        mode: 'Trainer',
        seed: Date.now(),
        enemyName: 'Rival Syndicate Raiders',
        enemyTeam: raiders,
        activeEnemyIndex: 0,
        biome: 'Settlement',
        weather: state.weather,
      });
    } else {
      set((s) => ({
        settlementSecurity: s.settlementSecurity + 5,
        gold: s.gold + 120,
      }));
      get().notify('Settlement guards repelled rival scouts (+120G bounty)!');
    }
  },

  openBusiness: (type, name, region = 'Village') => {
    const startupCost = type === 'Gym' ? 500 : 350;
    const state = get();
    if (state.gold < startupCost) {
      get().notify(`Need ${startupCost}G to register a ${type}.`);
      return;
    }
    const biz: PlayerBusiness = {
      id: `biz_${Date.now()}`,
      name: name.trim() || `${state.playerName}'s ${type}`,
      type,
      region,
      level: 1,
      hiredTrainers: 1,
      staffCostPerTick: 25,
      totalRevenue: 0,
      totalExpenses: startupCost,
      stock: [{ itemId: 'potion', quantity: 3 }],
    };
    set({
      gold: state.gold - startupCost,
      businesses: [...state.businesses, biz],
    });
    audioEngine.playSfx('select');
    get().unlockAchievement('ach_tycoon');
    get().notify(`Opened ${biz.name} in ${region}!`);
  },

  hireTrainer: (bizId) => {
    const hireCost = 180;
    const state = get();
    if (state.gold < hireCost) {
      get().notify(`Need ${hireCost}G to hire a staff trainer!`);
      return;
    }
    set({
      gold: state.gold - hireCost,
      businesses: state.businesses.map((b) =>
        b.id === bizId
          ? {
              ...b,
              hiredTrainers: b.hiredTrainers + 1,
              staffCostPerTick: b.staffCostPerTick + 15,
              totalExpenses: b.totalExpenses + hireCost,
            }
          : b
      ),
    });
    audioEngine.playSfx('select');
    get().notify('Hired a trained specialist (+revenue capacity)!');
  },

  organizeTournament: (bizId) => {
    const state = get();
    const biz = state.businesses.find((b) => b.id === bizId);
    if (!biz) return;
    const prizePool = 150;
    const ticketRev = 260 + biz.hiredTrainers * 65 + biz.level * 40;
    const net = ticketRev - prizePool;
    set({
      gold: state.gold + net,
      elo: state.elo + 10,
      businesses: state.businesses.map((b) =>
        b.id === bizId
          ? {
              ...b,
              totalRevenue: b.totalRevenue + ticketRev,
              totalExpenses: b.totalExpenses + prizePool,
            }
          : b
      ),
    });
    audioEngine.playSfx('levelup');
    get().emitUniverseEvent({ type: 'TournamentCompleted', champion: state.playerName });
    get().notify(`Hosted Regional Tournament at ${biz.name} (+${net}G net, +10 ELO)!`);
  },

  stockBusiness: (bizId, itemId, qty) => {
    if (!get().consumeItem(itemId, qty)) {
      get().notify('Not enough items in bag!');
      return;
    }
    set((s) => ({
      businesses: s.businesses.map((b) => {
        if (b.id !== bizId) return b;
        const existing = b.stock.find((st) => st.itemId === itemId);
        const nextStock = existing
          ? b.stock.map((st) => (st.itemId === itemId ? { ...st, quantity: st.quantity + qty } : st))
          : [...b.stock, { itemId, quantity: qty }];
        return { ...b, stock: nextStock };
      }),
    }));
    get().notify(`Stocked ${qty}x ${ITEMS_DB[itemId]?.name} for sale.`);
  },

  runBusinessCycle: () => {
    const state = get();
    if (state.businesses.length === 0) return;
    let netGold = 0;
    const nextBusinesses = state.businesses.map((b) => {
      let rev = (65 + b.hiredTrainers * 35) * b.level;
      let nextStock = [...b.stock];
      if (nextStock.length > 0) {
        const first = nextStock[0];
        const dynPrice = computeDynamicPrice(first.itemId, state.market, state.weather, false);
        rev += Math.round(dynPrice * 1.15);
        if (first.quantity <= 1) nextStock.shift();
        else nextStock[0] = { ...first, quantity: first.quantity - 1 };
      }
      const profit = rev - b.staffCostPerTick;
      netGold += profit;
      return {
        ...b,
        stock: nextStock,
        totalRevenue: b.totalRevenue + rev,
        totalExpenses: b.totalExpenses + b.staffCostPerTick,
      };
    });

    set({
      gold: Math.max(0, state.gold + netGold),
      businesses: nextBusinesses,
    });
    audioEngine.playSfx('select');
    get().notify(`Business cycle settled: ${netGold >= 0 ? '+' : ''}${netGold}G net profit.`);
  },

  addBattleReplay: (replay) =>
    set((s) => ({ battleReplays: [replay, ...s.battleReplays].slice(0, 15) })),

  tickWorldSimulation: (minutesDelta = 20) => {
    const state = get();
    let timeMinutes = state.timeMinutes + minutesDelta;
    let dayCount = state.dayCount;
    if (timeMinutes >= 1440) {
      timeMinutes -= 1440;
      dayCount += 1;
    }

    const weathers: WeatherType[] = ['Clear', 'Clear', 'Leaves', 'Rain', 'Thunderstorm', 'Snow'];
    const weatherRoll = Math.floor((timeMinutes + dayCount * 17) / 180) % weathers.length;
    const weather = state.region === 'Snowpeak' ? 'Snow' : weathers[weatherRoll];

    const events: WorldEventType[] = [
      'None',
      'RegionalTournament',
      'CropShortage',
      'CrystalBoom',
      'SettlementExpansion',
    ];
    const activeEvent = events[dayCount % events.length];
    const eventBannerMap: Record<WorldEventType, string> = {
      None: 'Regional markets are balanced.',
      RegionalTournament: 'Tournament Surge: Healing Tonic demand +35%!',
      CropShortage: 'Storm Shortage: Food prices +45%!',
      CrystalBoom: 'Mine Discovery: Aether Crystal prices -28%!',
      SettlementExpansion: 'Building Boom: Timber & Stone demand +40%!',
    };

    const { npcs, worldLog } = stepAutonomousNPCs(
      state.npcs,
      weather,
      1,
      Date.now() + dayCount
    );

    // Survival ticks ONLY in designated wilderness regions
    let survival = { ...state.survival };
    if (state.region === 'SurvivalIsland' || state.region === 'Snowpeak') {
      const hasFireMon = state.team.some((m) => CREATURE_MAP[m.speciesId].primaryType === 'Fire');
      const hasWaterMon = state.team.some((m) => CREATURE_MAP[m.speciesId].primaryType === 'Water');
      survival.hunger = Math.max(0, survival.hunger - 3);
      survival.thirst = Math.max(0, survival.thirst - (hasWaterMon ? 1 : 4));
      if (state.region === 'Snowpeak' && !hasFireMon) {
        survival.temperature = Math.max(15, survival.temperature - 5);
      } else {
        survival.temperature = 50;
      }
    }

    set({
      timeMinutes,
      dayCount,
      weather,
      npcs,
      survival,
      market: {
        ...state.market,
        activeEvent,
        eventBanner: eventBannerMap[activeEvent],
      },
      worldLog: [...worldLog, ...state.worldLog].slice(0, 30),
    });

    if (weather !== state.weather) {
      get().emitUniverseEvent({ type: 'WeatherChanged', weather, region: state.region });
    }
  },

  recordNpcInteraction: (npcId, summary, sentiment) => {
    set((s) => ({
      npcs: s.npcs.map((n) =>
        n.id === npcId
          ? {
              ...n,
              relationship: Math.max(-100, Math.min(100, n.relationship + sentiment * 4)),
              memories: [{ timestamp: Date.now(), summary, sentiment }, ...n.memories].slice(0, 8),
            }
          : n
      ),
    }));
  },

  advanceQuestObjective: (objectiveId, delta = 1) => {
    set((s) => {
      let bonusGold = 0;
      const completedTitles: string[] = [];

      const quests = s.quests.map((q) => {
        if (q.status === 'Completed') return q;
        let changed = false;
        const objectives = q.objectives.map((obj) => {
          if (obj.id !== objectiveId || obj.completed) return obj;
          changed = true;
          const nextCur = Math.min(obj.target, obj.current + delta);
          return { ...obj, current: nextCur, completed: nextCur >= obj.target };
        });
        if (!changed) return q;
        const allDone = objectives.every((o) => o.completed);
        if (allDone) {
          bonusGold += q.rewardGold;
          completedTitles.push(q.title);
          if (q.rewardItems) {
            q.rewardItems.forEach((ri) => get().addItem(ri.itemId, ri.quantity));
          }
        }
        return { ...q, objectives, status: (allDone ? 'Completed' : 'Active') as Quest['status'] };
      });

      if (completedTitles.length > 0) {
        audioEngine.playSfx('levelup');
        globalThis.setTimeout(() => {
          get().notify(`Quest Complete: ${completedTitles[0]} (+${bonusGold}G)!`);
        }, 50);
      }

      return { quests, gold: s.gold + bonusGold };
    });
  },

  unlockAchievement: (achId) => {
    set((s) => {
      const target = s.achievements.find((a) => a.id === achId);
      if (!target || target.unlocked) return {};
      return {
        achievements: s.achievements.map((a) =>
          a.id === achId ? { ...a, unlocked: true, unlockedAt: Date.now() } : a
        ),
      };
    });
  },

  setBattleSpeed: (battleSpeed) => set({ battleSpeed }),
  setVisualSettings: (patch) => set((s) => ({ ...s, ...patch })),
  triggerEvolutionSequence: (monUid, targetSpeciesId) =>
    set({ pendingEvolution: { monUid, targetSpeciesId }, activeModal: null }),
  finishEvolutionSequence: () => {
    const p = get().pendingEvolution;
    if (p) {
      get().evolveMember(p.monUid, p.targetSpeciesId);
      get().emitUniverseEvent({ type: 'CreatureEvolved', speciesId: p.targetSpeciesId });
    }
    set({ pendingEvolution: null });
  },

  emitUniverseEvent: (event) => {
    const state = get();
    const reactions = dispatchUniverseEvent(
      event,
      state.quests.map((q) => q.id)
    );
    if (reactions.length === 0) return;

    const newLogs = reactions.map((r) => r.logMessage).filter(Boolean) as string[];
    const newQuests = reactions.map((r) => r.dynamicQuest).filter(Boolean) as Quest[];
    set((s) => ({
      worldLog: [...newLogs, ...s.worldLog].slice(0, 30),
      quests: newQuests.length > 0 ? [...newQuests, ...s.quests] : s.quests,
    }));
    if (newQuests.length > 0) {
      get().notify(`New Dynamic Quest: ${newQuests[0].title}!`);
    }
  },

  saveGame: async (slot = 'slot1') => {
    const s = get();
    const snapshot = {
      playerName: s.playerName,
      avatarKey: s.avatarKey,
      trainerLevel: s.trainerLevel,
      trainerXp: s.trainerXp,
      gold: s.gold,
      elo: s.elo,
      badges: s.badges,
      region: s.region,
      interior: s.interior,
      playerX: s.playerX,
      playerY: s.playerY,
      discoveredRegions: s.discoveredRegions,
      timeMinutes: s.timeMinutes,
      dayCount: s.dayCount,
      weather: s.weather,
      season: s.season,
      team: s.team,
      storage: s.storage,
      seenSpecies: s.seenSpecies,
      caughtSpecies: s.caughtSpecies,
      inventory: s.inventory,
      quests: s.quests,
      npcs: s.npcs,
      settlementBuildings: s.settlementBuildings,
      settlementLevel: s.settlementLevel,
      businesses: s.businesses,
      survival: s.survival,
      achievements: s.achievements,
      savedAt: Date.now(),
    };
    await saveToIndexedDB(slot, snapshot);
    if (s.authToken) {
      await syncSaveToBackend(slot, snapshot, s.authToken);
    }
    set({ lastSavedAt: Date.now() });
    audioEngine.playSfx('select');
    get().notify(`Game saved to ${slot}!`);
  },

  loadGame: async (slot = 'slot1') => {
    const data = await loadFromIndexedDB<Record<string, unknown>>(slot);
    if (!data) {
      get().notify(`No save found in ${slot}.`);
      return false;
    }
    // Bounded offline progression simulation upon loading!
    const savedAt = typeof data.savedAt === 'number' ? data.savedAt : Date.now();
    const elapsedMins = Math.max(0, Math.floor((Date.now() - savedAt) / 60000));
    const offlineTicks = Math.min(24, Math.floor(elapsedMins / 5));

    set({
      ...(data as Partial<GameState>),
      screen: 'playing',
      activeModal: null,
      battle: null,
    });
    if (offlineTicks > 0) {
      const state = get();
      const sim = stepAutonomousNPCs(state.npcs, state.weather, offlineTicks, Date.now());
      set({ npcs: sim.npcs });
      get().notify(`Welcome back! World simulated ${offlineTicks} offline ticks.`);
    } else {
      get().notify(`Loaded save from ${slot}!`);
    }
    audioEngine.playMusic('village');
    return true;
  },
}));
