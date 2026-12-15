import { BiomeType, SettlementBuilding } from '../types/game';
import { InteriorId } from '../stores/gameStore';
import { SeededRNG } from '../engine/prng';

export interface BuildingPlacement {
  id: string;
  textureKey: string;
  x: number; // tile x (top-left)
  y: number; // tile y (top-left)
  wTiles: number;
  hTiles: number;
  doorTileX: number;
  doorTileY: number;
  enterInterior?: InteriorId;
  label: string;
}

export interface PropPlacement {
  textureKey: string;
  tileX: number;
  tileY: number;
  solid: boolean;
}

export interface InteractablePlacement {
  id: string;
  kind: 'npc' | 'resource' | 'chest' | 'sign' | 'heal_pad' | 'starter_table' | 'shop_counter' | 'exit_mat' | 'gym_leader';
  tileX: number;
  tileY: number;
  spriteKey?: string;
  label: string;
  resourceItem?: string;
  npcId?: string;
  dialogue?: string[];
  gymBadgeId?: string;
}

export interface PortalZone {
  tileX: number;
  tileY: number;
  w: number;
  h: number;
  targetRegion: BiomeType;
  spawnTileX: number;
  spawnTileY: number;
  label: string;
}

export interface MapLayout {
  width: number;
  height: number;
  ground: number[][];
  solidMask: boolean[][];
  waterMask: boolean[][];
  encounterMask: boolean[][];
  buildings: BuildingPlacement[];
  props: PropPlacement[];
  interactables: InteractablePlacement[];
  portals: PortalZone[];
}

// Tile IDs matching scripts/generate_assets.py overworld_tiles.png
export const TILES = {
  GRASS_A: 0,
  GRASS_B: 1,
  TALL_GRASS_0: 2,
  TALL_GRASS_1: 3,
  FLOWERS_0: 4,
  FLOWERS_1: 5,
  DIRT: 6,
  COBBLE: 7,
  SAND: 8,
  WATER_0: 9,
  WATER_1: 10,
  WATER_2: 11,
  BRIDGE_H: 12,
  BRIDGE_V: 13,
  FARM_SOIL: 14,
  VOLCANIC: 15,
  SNOW: 16,
  FOREST_FLOOR: 17,
  RUINS_STONE: 18,
  SWAMP: 19,
  CAVE: 20,
  CLIFF: 21,
  FENCE: 22,
  SIGN: 23,
  BOULDER: 24,
  CRYSTAL: 25,
  HERB_BUSH: 26,
  BERRY_BUSH: 27,
  CAMPFIRE_0: 28,
  CAMPFIRE_1: 29,
  CHEST_CLOSED: 30,
  CHEST_OPEN: 31,
  WOOD_FLOOR: 32,
  LAB_FLOOR: 33,
  INT_WALL: 34,
  HEAL_PAD: 35,
  EXIT_MAT: 36,
  PLOT_STAKE: 37,
  PEDESTAL: 38,
  COUNTER: 39,
  WATERFALL_0: 40,
  WATERFALL_1: 41,
  HARVESTED: 42,
  STREETLIGHT: 43,
  CROP_SPROUT: 44,
  CROP_RIPE: 45,
  LAVA_0: 46,
  LAVA_1: 47,
  SCAFFOLD: 48,
};

function createGrid<T>(w: number, h: number, val: T): T[][] {
  return Array.from({ length: h }, () => Array.from({ length: w }, () => val));
}

export function generateRegionMap(
  region: BiomeType,
  settlementBuildings: SettlementBuilding[] = []
): MapLayout {
  const w = 40;
  const h = 30;
  const rng = new SeededRNG(region.split('').reduce((a, c) => a + c.charCodeAt(0) * 31, 1337));

  const baseTile =
    region === 'Forest'
      ? TILES.FOREST_FLOOR
      : region === 'Volcano'
      ? TILES.VOLCANIC
      : region === 'Snowpeak'
      ? TILES.SNOW
      : region === 'Ruins'
      ? TILES.RUINS_STONE
      : region === 'Cave'
      ? TILES.CAVE
      : region === 'Coast' || region === 'SurvivalIsland'
      ? TILES.GRASS_A
      : TILES.GRASS_A;

  const ground = createGrid(w, h, baseTile);
  const solidMask = createGrid(w, h, false);
  const waterMask = createGrid(w, h, false);
  const encounterMask = createGrid(w, h, false);
  const buildings: BuildingPlacement[] = [];
  const props: PropPlacement[] = [];
  const interactables: InteractablePlacement[] = [];
  const portals: PortalZone[] = [];

  // Scatter subtle base ground variation & flowers
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (baseTile === TILES.GRASS_A) {
        const r = rng.next();
        if (r < 0.25) ground[y][x] = TILES.GRASS_B;
        else if (r < 0.31) ground[y][x] = TILES.FLOWERS_0;
      }
      if (x === 0 || y === 0 || x === w - 1 || y === h - 1) {
        solidMask[y][x] = true;
      }
    }
  }

  // Border trees / cliffs
  const treeTex =
    region === 'Snowpeak'
      ? 'pine_tree'
      : region === 'Coast' || region === 'SurvivalIsland'
      ? 'palm_tree'
      : 'oak_tree';

  for (let x = 1; x < w - 1; x += 2) {
    if (x < 17 || x > 22) {
      props.push({ textureKey: treeTex, tileX: x, tileY: 1, solid: true });
      solidMask[1][x] = true;
      solidMask[1][x + 1] = true;
    }
    if (x < 17 || x > 22) {
      props.push({ textureKey: treeTex, tileX: x, tileY: h - 2, solid: true });
      solidMask[h - 2][x] = true;
    }
  }
  for (let y = 2; y < h - 2; y += 2) {
    if (y < 13 || y > 16) {
      props.push({ textureKey: treeTex, tileX: 1, tileY: y, solid: true });
      props.push({ textureKey: treeTex, tileX: w - 2, tileY: y, solid: true });
      solidMask[y][1] = true;
      solidMask[y][w - 2] = true;
    }
  }

  if (region === 'Village') {
    // Willowbrook Village — handcrafted cozy layout!
    // Central cobblestone plaza & dirt paths
    for (let x = 8; x <= 32; x++) {
      ground[15][x] = TILES.DIRT;
      ground[16][x] = TILES.DIRT;
    }
    for (let y = 3; y <= 24; y++) {
      ground[y][19] = TILES.DIRT;
      ground[y][20] = TILES.DIRT;
    }
    for (let y = 13; y <= 18; y++) {
      for (let x = 16; x <= 23; x++) {
        ground[y][x] = TILES.COBBLE;
      }
    }
    // Village streetlights for warm evening/night ambiance
    ground[12][15] = TILES.STREETLIGHT;
    ground[12][24] = TILES.STREETLIGHT;
    ground[19][15] = TILES.STREETLIGHT;
    ground[19][24] = TILES.STREETLIGHT;

    // Scenic river along south edge with wooden bridge
    for (let y = 22; y <= 24; y++) {
      for (let x = 3; x < w - 3; x++) {
        if (x === 19 || x === 20) {
          ground[y][x] = TILES.BRIDGE_V;
        } else {
          ground[y][x] = TILES.WATER_0;
          waterMask[y][x] = true;
        }
      }
    }

    // Tall grass patch in NE corner of village for immediate starter testing
    for (let y = 5; y <= 10; y++) {
      for (let x = 28; x <= 35; x++) {
        ground[y][x] = TILES.TALL_GRASS_0;
        encounterMask[y][x] = true;
      }
    }

    // 4 Enterable Pixel-Art Buildings
    buildings.push(
      {
        id: 'village_lab',
        textureKey: 'lab',
        x: 10,
        y: 6,
        wTiles: 6,
        hTiles: 4,
        doorTileX: 13,
        doorTileY: 10,
        enterInterior: 'lab',
        label: "Alder's Lab",
      },
      {
        id: 'village_cottage',
        textureKey: 'cottage',
        x: 6,
        y: 17,
        wTiles: 4,
        hTiles: 4,
        doorTileX: 8,
        doorTileY: 21,
        enterInterior: 'cottage',
        label: 'Your Cottage',
      },
      {
        id: 'village_clinic',
        textureKey: 'clinic',
        x: 22,
        y: 6,
        wTiles: 5,
        hTiles: 4,
        doorTileX: 24,
        doorTileY: 10,
        enterInterior: 'clinic',
        label: 'Evomon Clinic',
      },
      {
        id: 'village_mart',
        textureKey: 'mart',
        x: 25,
        y: 17,
        wTiles: 4,
        hTiles: 4,
        doorTileX: 27,
        doorTileY: 21,
        enterInterior: 'mart',
        label: 'Supply Mart',
      }
    );

    // Interactive signs, resources, and NPCs
    interactables.push(
      {
        id: 'sign_willowbrook',
        kind: 'sign',
        tileX: 17,
        tileY: 13,
        label: 'Willowbrook Sign',
        dialogue: [
          'Willowbrook Village — North: Verdant Plains | East: Suncrest Harbor | West: Emerald Woods | South: Survival Atoll Ferry.',
        ],
      },
      {
        id: 'sign_grass',
        kind: 'sign',
        tileX: 27,
        tileY: 11,
        label: 'Trainer Tip',
        dialogue: [
          'Tall grass northeast of town shelters wild Evomons! Get your starter from Prof. Alder in the Lab first.',
        ],
      },
      {
        id: 'res_village_berry',
        kind: 'resource',
        tileX: 11,
        tileY: 18,
        label: 'Sweet Berry Bush',
        resourceItem: 'berry_treat',
      },
      {
        id: 'res_village_herb',
        kind: 'resource',
        tileX: 33,
        tileY: 18,
        label: 'Wild Herb Patch',
        resourceItem: 'herb',
      },
      {
        id: 'chest_village',
        kind: 'chest',
        tileX: 34,
        tileY: 26,
        label: 'Supply Chest',
        resourceItem: 'great_orb',
      },
      {
        id: 'npc_villager_rowan',
        kind: 'npc',
        tileX: 18,
        tileY: 16,
        spriteKey: 'npc_villager',
        label: 'Mayor Rowan',
        dialogue: [
          'Welcome! Once you bond with your Evomon, check out Horizon Haven north of here to build your own settlement!',
        ],
      },
      {
        id: 'npc_rival_kai_village',
        kind: 'npc',
        tileX: 21,
        tileY: 13,
        spriteKey: 'npc_rival_kai',
        label: 'Rival Kai',
        npcId: 'npc_kai',
        dialogue: [
          "Hey! Professor Alder told me you're starting today too. Let's see whose Evomon team grows stronger!",
        ],
      }
    );

    // Region Portals
    portals.push(
      { tileX: 18, tileY: 0, w: 4, h: 2, targetRegion: 'Grasslands', spawnTileX: 19, spawnTileY: 26, label: 'Verdant Plains' },
      { tileX: 0, tileY: 14, w: 2, h: 3, targetRegion: 'Forest', spawnTileX: 36, spawnTileY: 15, label: 'Emerald Woods' },
      { tileX: 38, tileY: 14, w: 2, h: 3, targetRegion: 'Coast', spawnTileX: 3, spawnTileY: 15, label: 'Suncrest Harbor' },
      { tileX: 18, tileY: 28, w: 4, h: 2, targetRegion: 'SurvivalIsland', spawnTileX: 19, spawnTileY: 3, label: 'Castaway Atoll' }
    );
  } else if (region === 'Settlement') {
    // Horizon Haven — Explorable Player Civilization!
    for (let y = 13; y <= 17; y++) {
      for (let x = 4; x < w - 4; x++) ground[y][x] = TILES.DIRT;
    }
    for (let y = 4; y < h - 4; y++) {
      ground[y][19] = TILES.COBBLE;
      ground[y][20] = TILES.COBBLE;
    }

    // Render settlement plots or constructed buildings!
    const plotCoords = [
      { x: 10, y: 7 },
      { x: 16, y: 7 },
      { x: 24, y: 7 },
      { x: 30, y: 7 },
      { x: 10, y: 19 },
      { x: 24, y: 19 },
    ];
    plotCoords.forEach((p, idx) => {
      const b = settlementBuildings[idx];
      if (b) {
        const tex =
          b.type === 'Farm'
            ? 'farm_barn'
            : b.type === 'Clinic'
            ? 'clinic'
            : b.type === 'PowerMill'
            ? 'power_mill'
            : b.type === 'Market'
            ? 'market_stall'
            : b.type === 'Arena' || b.type === 'Dojo'
            ? 'gym'
            : 'settlement_hall';
        buildings.push({
          id: b.id,
          textureKey: tex,
          x: p.x,
          y: p.y,
          wTiles: 4,
          hTiles: 4,
          doorTileX: p.x + 2,
          doorTileY: p.y + 4,
          label: b.name,
        });
      } else {
        ground[p.y + 2][p.x + 2] = TILES.PLOT_STAKE;
      }
    });

    interactables.push({
      id: 'sign_settlement',
      kind: 'sign',
      tileX: 18,
      tileY: 14,
      label: 'Horizon Haven Sign',
      dialogue: ['Press B or open Settlement from the HUD to construct buildings and assign Evomon workers!'],
    });
    portals.push({
      tileX: 18,
      tileY: 28,
      w: 4,
      h: 2,
      targetRegion: 'Grasslands',
      spawnTileX: 19,
      spawnTileY: 3,
      label: 'Verdant Plains',
    });
  } else {
    // Rich Procedural Region Generator for Grasslands, Forest, Coast, Volcano, Snowpeak, Ruins, SurvivalIsland
    for (let x = 3; x < w - 3; x++) {
      ground[15][x] = region === 'Coast' || region === 'SurvivalIsland' ? TILES.SAND : TILES.DIRT;
    }
    for (let y = 3; y < h - 3; y++) {
      ground[y][19] = region === 'Ruins' ? TILES.RUINS_STONE : TILES.DIRT;
    }

    // Tall grass / wild encounter patches
    for (let patch = 0; patch < 4; patch++) {
      const px0 = rng.range(5, w - 12);
      const py0 = rng.range(5, h - 10);
      for (let yy = py0; yy < py0 + 4; yy++) {
        for (let xx = px0; xx < px0 + 6; xx++) {
          if (xx !== 19 && yy !== 15) {
            ground[yy][xx] = TILES.TALL_GRASS_0;
            encounterMask[yy][xx] = true;
          }
        }
      }
    }

    // Coast / SurvivalIsland ocean edge
    if (region === 'Coast' || region === 'SurvivalIsland') {
      for (let y = h - 7; y < h - 2; y++) {
        for (let x = 2; x < w - 2; x++) {
          ground[y][x] = TILES.WATER_0;
          waterMask[y][x] = true;
        }
      }
      for (let x = 2; x < w - 2; x++) {
        ground[h - 8][x] = TILES.SAND;
      }
    }

    // Gym Buildings in Grasslands, Coast, Volcano!
    if (region === 'Grasslands' || region === 'Coast' || region === 'Volcano') {
      buildings.push({
        id: `gym_${region}`,
        textureKey: 'gym',
        x: 16,
        y: 6,
        wTiles: 6,
        hTiles: 4,
        doorTileX: 19,
        doorTileY: 10,
        enterInterior: 'gym',
        label:
          region === 'Grasslands'
            ? 'Zephyr Gym'
            : region === 'Coast'
            ? 'Tidal Gym'
            : 'Ember Gym',
      });
    }

    // Resource nodes & chests
    const resMap: Record<BiomeType, string> = {
      Village: 'berry_treat',
      Grasslands: 'herb',
      Forest: 'wood',
      Coast: 'spring_flask',
      Volcano: 'stone',
      Snowpeak: 'crystal',
      Ruins: 'crystal',
      Cave: 'crystal',
      SurvivalIsland: 'wood',
      Settlement: 'wood',
    };
    for (let i = 0; i < 4; i++) {
      const rx = rng.range(5, w - 6);
      const ry = rng.range(5, h - 9);
      if (rx !== 19 && ry !== 15) {
        interactables.push({
          id: `res_${region}_${i}`,
          kind: 'resource',
          tileX: rx,
          tileY: ry,
          label: 'Resource Node',
          resourceItem: i === 3 ? 'stone' : resMap[region],
        });
      }
    }

    // Add campfire & Island Mystery Boss on Survival Island!
    if (region === 'SurvivalIsland' || region === 'Snowpeak') {
      ground[14][18] = TILES.CAMPFIRE_0;
      interactables.push({
        id: `campfire_${region}`,
        kind: 'heal_pad',
        tileX: 18,
        tileY: 14,
        label: 'Campfire',
      });
    }
    if (region === 'SurvivalIsland') {
      interactables.push({
        id: 'island_mystery_boss',
        kind: 'gym_leader',
        tileX: 25,
        tileY: 10,
        spriteKey: 'npc_gym_leader',
        label: 'Atoll Guardian & Toxigon',
        gymBadgeId: 'Island Mystery Solved',
        dialogue: [
          'The ancient obelisk on Castaway Atoll hums with Genesis energy! Defeat the island guardian to uncover the truth!',
        ],
      });
    }

    // Boss Aetherion encounter in Astral Ruins!
    if (region === 'Ruins') {
      interactables.push({
        id: 'boss_aetherion',
        kind: 'gym_leader',
        tileX: 19,
        tileY: 8,
        spriteKey: 'npc_gym_leader',
        label: 'Director Vance & Aetherion',
        gymBadgeId: 'Aetherian Champion',
        dialogue: ['You traced the Genesis Shards to Astral Ruins! Face the power of Cosmic evolution!'],
      });
    }

    // Portals linking back and forward
    portals.push(
      { tileX: 18, tileY: 28, w: 4, h: 2, targetRegion: 'Village', spawnTileX: 19, spawnTileY: 3, label: 'Willowbrook Village' },
      { tileX: 18, tileY: 0, w: 4, h: 2, targetRegion: region === 'Grasslands' ? 'Settlement' : 'Volcano', spawnTileX: 19, spawnTileY: 26, label: region === 'Grasslands' ? 'Horizon Haven' : 'Ember Ridge' },
      { tileX: 0, tileY: 14, w: 2, h: 3, targetRegion: 'Forest', spawnTileX: 36, spawnTileY: 15, label: 'Emerald Woods' },
      { tileX: 38, tileY: 14, w: 2, h: 3, targetRegion: 'Ruins', spawnTileX: 3, spawnTileY: 15, label: 'Astral Ruins' }
    );
  }

  // Mark buildings as solid except door tile
  for (const b of buildings) {
    for (let by = b.y; by < b.y + b.hTiles; by++) {
      for (let bx = b.x; bx < b.x + b.wTiles; bx++) {
        if (by >= 0 && by < h && bx >= 0 && bx < w) {
          solidMask[by][bx] = true;
        }
      }
    }
    if (b.doorTileY >= 0 && b.doorTileY < h && b.doorTileX >= 0 && b.doorTileX < w) {
      solidMask[b.doorTileY][b.doorTileX] = false;
    }
  }

  return {
    width: w,
    height: h,
    ground,
    solidMask,
    waterMask,
    encounterMask,
    buildings,
    props,
    interactables,
    portals,
  };
}

export function generateInteriorMap(interior: Exclude<InteriorId, 'none'>, region: BiomeType): MapLayout {
  const w = 16;
  const h = 12;
  const floorTile = interior === 'lab' || interior === 'clinic' ? TILES.LAB_FLOOR : TILES.WOOD_FLOOR;
  const ground = createGrid(w, h, floorTile);
  const solidMask = createGrid(w, h, false);
  const waterMask = createGrid(w, h, false);
  const encounterMask = createGrid(w, h, false);
  const interactables: InteractablePlacement[] = [];

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (y <= 1 || y === h - 1 || x === 0 || x === w - 1) {
        ground[y][x] = TILES.INT_WALL;
        solidMask[y][x] = true;
      }
    }
  }

  // Exit carpet mat at bottom center
  ground[h - 2][7] = TILES.EXIT_MAT;
  ground[h - 2][8] = TILES.EXIT_MAT;
  interactables.push({
    id: 'exit_interior',
    kind: 'exit_mat',
    tileX: 7,
    tileY: h - 2,
    label: 'Exit Door',
  });
  interactables.push({
    id: 'exit_interior_2',
    kind: 'exit_mat',
    tileX: 8,
    tileY: h - 2,
    label: 'Exit Door',
  });

  if (interior === 'lab') {
    ground[4][6] = TILES.PEDESTAL;
    ground[4][8] = TILES.PEDESTAL;
    ground[4][10] = TILES.PEDESTAL;
    solidMask[4][6] = true;
    solidMask[4][8] = true;
    solidMask[4][10] = true;
    interactables.push(
      {
        id: 'prof_alder',
        kind: 'starter_table',
        tileX: 8,
        tileY: 3,
        spriteKey: 'npc_professor',
        label: 'Professor Alder',
      },
      {
        id: 'starter_pedestal_mid',
        kind: 'starter_table',
        tileX: 8,
        tileY: 4,
        label: 'Starter Selection Console',
      }
    );
  } else if (interior === 'clinic') {
    ground[3][7] = TILES.HEAL_PAD;
    ground[3][8] = TILES.HEAL_PAD;
    interactables.push(
      {
        id: 'nurse_dawn',
        kind: 'heal_pad',
        tileX: 7,
        tileY: 4,
        spriteKey: 'npc_nurse',
        label: 'Nurse Dawn (Heal Team)',
      },
      {
        id: 'heal_pad_tile',
        kind: 'heal_pad',
        tileX: 8,
        tileY: 3,
        label: 'Healing Pad',
      }
    );
  } else if (interior === 'mart') {
    for (let x = 5; x <= 10; x++) {
      ground[4][x] = TILES.COUNTER;
      solidMask[4][x] = true;
    }
    interactables.push({
      id: 'merchant_counter',
      kind: 'shop_counter',
      tileX: 7,
      tileY: 5,
      spriteKey: 'npc_merchant',
      label: 'Supply Mart Counter',
    });
    interactables.push({
      id: 'mart_customer_1',
      kind: 'npc',
      tileX: 11,
      tileY: 7,
      spriteKey: 'npc_villager',
      label: 'Shopper Elena',
      dialogue: ['Supply Mart prices respond to storms and regional tournaments—stock up wisely!'],
    });
  } else if (interior === 'cottage') {
    ground[3][3] = TILES.HEAL_PAD;
    interactables.push({
      id: 'cottage_bed',
      kind: 'heal_pad',
      tileX: 3,
      tileY: 3,
      label: 'Cozy Bed (Rest & Heal)',
    });
  } else if (interior === 'gym') {
    const gymMap: Partial<Record<BiomeType, { leader: string; badge: string }>> = {
      Grasslands: { leader: 'Gym Leader Aria', badge: 'Zephyr Crest' },
      Coast: { leader: 'Captain Maris', badge: 'Tidal Crest' },
      Volcano: { leader: 'Forgemaster Ignis', badge: 'Ember Crest' },
    };
    const info = gymMap[region] ?? { leader: 'Gym Leader Aria', badge: 'Zephyr Crest' };
    interactables.push({
      id: `gym_leader_${region}`,
      kind: 'gym_leader',
      tileX: 8,
      tileY: 3,
      spriteKey: 'npc_gym_leader',
      label: info.leader,
      gymBadgeId: info.badge,
      dialogue: [`Welcome challenger! Let's test your bond for the ${info.badge}!`],
    });
  }

  return {
    width: w,
    height: h,
    ground,
    solidMask,
    waterMask,
    encounterMask,
    buildings: [],
    props: [],
    interactables,
    portals: [],
  };
}
