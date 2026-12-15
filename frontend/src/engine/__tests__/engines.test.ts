import { describe, expect, it } from 'vitest';
import { CREATURES_DB } from '../../data/creatures';
import { MOVES_DB } from '../../data/moves';
import { getTypeEffectiveness } from '../../data/typesChart';
import { INITIAL_AUTONOMOUS_NPCS } from '../../data/worldData';
import { useGameStore } from '../../stores/gameStore';
import { stepAutonomousNPCs } from '../autonomousNpcEngine';
import { calculateDamage, determineTurnOrder, getTeamRecommendations, selectAIMove, selectAIMoveMCTS } from '../battleEngine';
import { attemptCapture, calculateCaptureProbability } from '../captureEngine';
import { createEvomonInstance, grantEvomonXp } from '../creatureFactory';
import { computeDynamicPrice } from '../economyEngine';
import { breedEvomons, evolveEvomon, generateCreatureBio, getEligibleEvolutions } from '../evolutionEngine';
import { dispatchUniverseEvent } from '../multiAgentBus';
import { findGridPath } from '../pathfinding';
import { SeededRNG } from '../prng';

describe('EvoVerse Core Deterministic Engines & Store Integration', () => {
  it('contains 30 unique original Evomon species', () => {
    expect(CREATURES_DB.length).toBe(30);
    const ids = new Set(CREATURES_DB.map((c) => c.id));
    expect(ids.size).toBe(30);
  });

  it('computes 16-type effectiveness accurately', () => {
    expect(getTypeEffectiveness('Fire', 'Nature')).toBe(2);
    expect(getTypeEffectiveness('Water', 'Fire')).toBe(2);
    expect(getTypeEffectiveness('Fire', 'Water')).toBe(0.5);
    expect(getTypeEffectiveness('Electric', 'Water', 'Wind')).toBe(4);
  });

  it('calculates deterministic battle damage with identical seeds and applies status', () => {
    const atk = createEvomonInstance('001_pyrokit', 10, 'Village', 1001);
    const def = createEvomonInstance('007_sproutling', 10, 'Village', 1002);
    const move = MOVES_DB.ember_spark;
    const r1 = calculateDamage(atk, def, move, 'Clear', new SeededRNG(999));
    const r2 = calculateDamage(atk, def, move, 'Clear', new SeededRNG(999));
    expect(r1.damage).toBe(r2.damage);
    expect(r1.effectiveness).toBe(2);
    expect(r1.damage).toBeGreaterThan(0);

    const statusRes = calculateDamage(atk, def, MOVES_DB.spore_sleep, 'Clear', new SeededRNG(1));
    expect(statusRes.statusApplied).toBe('Sleep');
  });

  it('respects priority moves in turn order', () => {
    const slow = createEvomonInstance('012_pebblor', 5, 'Coast', 11);
    const fast = createEvomonInstance('010_sparkyote', 15, 'Grasslands', 12);
    const order = determineTurnOrder(
      slow,
      MOVES_DB.quick_dash,
      fast,
      MOVES_DB.spark_bite,
      new SeededRNG(5)
    );
    expect(order).toBe('player');
  });

  it('Expert AI selects super-effective move without cheating', () => {
    const ai = createEvomonInstance('004_aquafin', 10, 'Coast', 77);
    const player = createEvomonInstance('001_pyrokit', 10, 'Village', 78);
    const chosen = selectAIMove(ai, player, 'Expert', new SeededRNG(42));
    expect(['aqua_jet', 'bubble_pulse']).toContain(chosen);
  });

  it('increases capture odds when HP is low or befriended', () => {
    const target = createEvomonInstance('007_sproutling', 5, 'Forest', 300);
    const fullOdds = calculateCaptureProbability({
      target,
      orbId: 'evo_orb',
      trainerLevel: 1,
      weather: 'Clear',
      befriendCount: 0,
    });
    const injured = { ...target, currentHp: 5, status: 'Sleep' as const };
    const lowOdds = calculateCaptureProbability({
      target: injured,
      orbId: 'great_orb',
      trainerLevel: 5,
      weather: 'Clear',
      befriendCount: 2,
    });
    expect(lowOdds).toBeGreaterThan(fullOdds);
    const res = attemptCapture({
      target: injured,
      orbId: 'ultra_orb',
      trainerLevel: 10,
      weather: 'Clear',
      befriendCount: 2,
      seed: 123,
    });
    expect(res.probability).toBeGreaterThan(50);
  });

  it('handles XP progression, branching evolution, and genetic breeding', () => {
    let pyro = createEvomonInstance('001_pyrokit', 5, 'Volcano', 501);
    const xpRes = grantEvomonXp(pyro, 5000, 'speed');
    pyro = xpRes.updated;
    expect(xpRes.leveledUp).toBe(true);
    expect(pyro.level).toBeGreaterThanOrEqual(12);

    const evos = getEligibleEvolutions(pyro, 'Volcano', []);
    expect(evos.some((e) => e.targetSpeciesId === '003_volcanox')).toBe(true);

    const evolved = evolveEvomon(pyro, '003_volcanox');
    expect(evolved.speciesId).toBe('003_volcanox');
    expect(evolved.evolutionHistory).toEqual(['001_pyrokit', '003_volcanox']);

    const aquafin = createEvomonInstance('004_aquafin', 10, 'Coast', 502);
    const child = breedEvomons(evolved, aquafin, 888);
    expect(child.level).toBe(1);
    expect(child.speciesId).toBe('001_pyrokit');
  });

  it('computes dynamic event-driven prices within anti-inflation bounds', () => {
    const base = computeDynamicPrice(
      'potion',
      { multipliers: {}, activeEvent: 'None', eventBanner: '' },
      'Clear'
    );
    const tourney = computeDynamicPrice(
      'potion',
      { multipliers: {}, activeEvent: 'RegionalTournament', eventBanner: '' },
      'Clear'
    );
    expect(tourney).toBeGreaterThan(base);
  });

  it('runs bounded offline simulation for autonomous NPCs', () => {
    const sim = stepAutonomousNPCs(INITIAL_AUTONOMOUS_NPCS, 'Clear', 999, 444);
    expect(sim.npcs.length).toBe(INITIAL_AUTONOMOUS_NPCS.length);
    for (const npc of sim.npcs) {
      expect(npc.team[0].level).toBeLessThanOrEqual(28);
    }
  });

  it('routes A* grid pathfinding around solid obstacles', () => {
    const grid = [
      [false, false, false, false, false],
      [false, true, true, true, false],
      [false, false, false, false, false],
    ];
    const path = findGridPath({ x: 2, y: 0 }, { x: 2, y: 2 }, grid);
    expect(path.length).toBeGreaterThan(4);
    expect(path[0]).toEqual({ x: 2, y: 0 });
    expect(path[path.length - 1]).toEqual({ x: 2, y: 2 });
  });

  it('coordinates Multi-Agent reactions & dynamic quest generation', () => {
    const reactions = dispatchUniverseEvent(
      { type: 'WeatherChanged', weather: 'Thunderstorm', region: 'Village' },
      []
    );
    expect(reactions.some((r) => r.agentName === 'WorldAgent')).toBe(true);
    expect(reactions.some((r) => r.dynamicQuest?.id === 'dyn_storm_relief')).toBe(true);
  });

  it('validates inventory, crafting, quest completion, settlement production, and tycoon transactions', () => {
    const store = useGameStore.getState();
    store.startNewAdventure('Tester', 'player_azure');
    store.chooseStarter('001_pyrokit');
    expect(useGameStore.getState().team.length).toBe(1);
    expect(useGameStore.getState().quests.find((q) => q.id === 'q_starter')?.status).toBe('Completed');

    const startGold = useGameStore.getState().gold;
    store.addItem('herb', 4);
    store.addItem('spring_flask', 2);
    store.craftItem('craft_potion');
    expect(useGameStore.getState().inventory.find((i) => i.itemId === 'potion')?.quantity).toBeGreaterThanOrEqual(5);

    store.constructBuilding('Farm');
    expect(useGameStore.getState().settlementBuildings.length).toBe(1);
    expect(useGameStore.getState().quests.find((q) => q.id === 'q_settlement')?.status).toBe('Completed');
    store.collectSettlementYields();
    expect(useGameStore.getState().gold).toBe(startGold - 200 + 500); // Paid Farm cost + q_settlement reward

    store.openBusiness('Gym', 'Test Gym', 'Coast');
    const bizId = useGameStore.getState().businesses[0].id;
    store.hireTrainer(bizId);
    store.organizeTournament(bizId);
    store.runBusinessCycle();
    expect(useGameStore.getState().businesses[0].hiredTrainers).toBe(2);
    expect(useGameStore.getState().businesses[0].totalRevenue).toBeGreaterThan(250);

    // Neighbor trade
    store.addItem('wood', 2);
    store.tradeWithNeighbor('Suncrest Port');
    expect(useGameStore.getState().settlementFood).toBeGreaterThan(25);
  });

  it('runs MCTS lookahead, team recommendations, and procedural genetic lore', () => {
    const ai = createEvomonInstance('004_aquafin', 10, 'Coast', 77);
    const player = createEvomonInstance('001_pyrokit', 10, 'Village', 78);
    const move = selectAIMoveMCTS(ai, player, new SeededRNG(42));
    expect(['aqua_jet', 'bubble_pulse']).toContain(move);

    const tips = getTeamRecommendations([player]);
    expect(tips.length).toBeGreaterThan(0);

    const bio = generateCreatureBio(player);
    expect(bio).toContain('Pyrokit');
    expect(bio).toContain('nutrition vitality');
  });
});
