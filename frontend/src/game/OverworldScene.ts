import Phaser from 'phaser';
import { CREATURES_DB, CREATURE_MAP } from '../data/creatures';
import { audioEngine } from '../engine/audioSynth';
import { createEvomonInstance } from '../engine/creatureFactory';
import { SeededRNG } from '../engine/prng';
import { useGameStore } from '../stores/gameStore';
import { BiomeType } from '../types/game';
import {
  generateInteriorMap,
  generateRegionMap,
  InteractablePlacement,
  MapLayout,
  TILES,
} from './mapGenerator';
import { CHARACTER_KEYS, registerAllGameAnimations } from './systems/AnimationRegistry';
import { FollowerController } from './systems/FollowerController';
import { WeatherAndLightingSystem } from './systems/WeatherAndLighting';

export interface VirtualInputState {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
  run: boolean;
  interactPressed: boolean;
}

export const virtualInput: VirtualInputState = {
  up: false,
  down: false,
  left: false,
  right: false,
  run: false,
  interactPressed: false,
};

const TILE_SIZE = 16;

interface WanderingNPC {
  id: string;
  sprite: Phaser.GameObjects.Sprite;
  spriteKey: string;
  homeX: number;
  homeY: number;
  dir: 'down' | 'left' | 'right' | 'up';
  moveTimer: number;
  moving: boolean;
}

export class OverworldScene extends Phaser.Scene {
  private mapLayout!: MapLayout;
  private tileSprites: Phaser.GameObjects.Image[][] = [];
  private buildingSprites: { img: Phaser.GameObjects.Image; baseKey: string }[] = [];
  private windmillRotors: Phaser.GameObjects.Image[] = [];
  private animFrame = 0;
  private animTimer = 0;

  private player!: Phaser.Physics.Arcade.Sprite;
  private follower = new FollowerController();
  private lighting!: WeatherAndLightingSystem;
  private facing: 'down' | 'left' | 'right' | 'up' = 'down';
  private actionLockUntil = 0;

  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private wasd!: Record<'W' | 'A' | 'S' | 'D' | 'E' | 'SPACE' | 'ENTER' | 'SHIFT', Phaser.Input.Keyboard.Key>;
  private wanderingNpcs: WanderingNPC[] = [];
  private settlementWorkers: Phaser.GameObjects.Sprite[] = [];
  private harvestedNodes: Map<string, number> = new Map();
  private promptBadge!: Phaser.GameObjects.Text;

  private loadedRegion: BiomeType | null = null;
  private loadedInterior: string | null = null;
  private loadedBuildingCount = -1;
  private lastNightState: boolean | null = null;
  private simAccum = 0;
  private stepAccum = 0;
  private lastStepTile = '';
  private lastEncounterCheck = 0;

  constructor() {
    super('OverworldScene');
  }

  preload() {
    this.load.spritesheet('overworld_tiles', '/assets/tilesets/overworld_tiles.png', {
      frameWidth: 16,
      frameHeight: 16,
    });

    const buildings = [
      'cottage',
      'lab',
      'clinic',
      'mart',
      'gym',
      'settlement_hall',
      'farm_barn',
      'power_mill',
    ];
    for (const b of buildings) {
      this.load.image(b, `/assets/buildings/${b}.png`);
      this.load.image(`${b}_night`, `/assets/buildings/${b}_night.png`);
    }
    for (const prop of ['market_stall', 'windmill_rotor', 'oak_tree', 'pine_tree', 'palm_tree']) {
      this.load.image(prop, `/assets/buildings/${prop}.png`);
    }

    for (const c of CHARACTER_KEYS) {
      this.load.spritesheet(c, `/assets/sprites/${c}.png`, {
        frameWidth: 32,
        frameHeight: 32,
      });
    }

    for (const sp of CREATURES_DB) {
      this.load.spritesheet(sp.spriteKey, `/assets/creatures/${sp.spriteKey}_sheet.png`, {
        frameWidth: 48,
        frameHeight: 48,
      });
    }
  }

  create() {
    registerAllGameAnimations(this);

    if (this.input.keyboard) {
      this.cursors = this.input.keyboard.createCursorKeys();
      this.wasd = {
        W: this.input.keyboard.addKey('W'),
        A: this.input.keyboard.addKey('A'),
        S: this.input.keyboard.addKey('S'),
        D: this.input.keyboard.addKey('D'),
        E: this.input.keyboard.addKey('E'),
        SPACE: this.input.keyboard.addKey('SPACE'),
        ENTER: this.input.keyboard.addKey('ENTER'),
        SHIFT: this.input.keyboard.addKey('SHIFT'),
      };
    }

    this.lighting = new WeatherAndLightingSystem(this);

    this.promptBadge = this.add
      .text(0, 0, '[E]', {
        fontFamily: '"Press Start 2P", monospace',
        fontSize: '7px',
        backgroundColor: '#1d2233',
        color: '#fde68a',
        padding: { x: 4, y: 2 },
      })
      .setDepth(450)
      .setVisible(false);

    if (!this.textures.exists('dust_chip')) {
      const g = this.make.graphics({ x: 0, y: 0 });
      g.fillStyle(0xffffff, 1);
      g.fillRect(0, 0, 3, 3);
      g.generateTexture('dust_chip', 3, 3);
      g.destroy();
    }

    this.buildCurrentWorld();
    this.scale.on('resize', () => this.applyCrispCameraZoom());

    // Allow clicking directly in the world to interact with nearby NPC/door/resource
    this.input.on('pointerdown', () => {
      const s = useGameStore.getState();
      if (s.dialogueQueue.length > 0 || s.activeModal !== null || s.battle !== null) return;
      const nearby = this.findNearbyInteractable();
      if (nearby) nearby.action();
    });
  }

  private applyCrispCameraZoom() {
    // Target ~480x270 internal pixel-art reference resolution with crisp integer-like scaling
    const zoom = Math.max(2, Math.min(4, Math.round(this.scale.width / 480)));
    this.cameras.main.setZoom(zoom);
    this.cameras.main.roundPixels = true;
  }

  private buildCurrentWorld() {
    const state = useGameStore.getState();
    this.loadedRegion = state.region;
    this.loadedInterior = state.interior;
    this.loadedBuildingCount = state.settlementBuildings.length;
    this.lastNightState = null;
    this.lastStepTile = '';

    this.follower.destroy();
    for (const w of this.wanderingNpcs) w.sprite.destroy();
    for (const s of this.settlementWorkers) s.destroy();
    this.wanderingNpcs = [];
    this.settlementWorkers = [];
    this.buildingSprites = [];
    this.windmillRotors = [];

    this.children.list
      .filter((obj) => obj !== this.promptBadge && !this.lighting.owns(obj))
      .forEach((obj) => obj.destroy());
    this.tileSprites = [];

    this.mapLayout =
      state.interior === 'none'
        ? generateRegionMap(state.region, state.settlementBuildings)
        : generateInteriorMap(state.interior, state.region);

    // Layer 1 & 2: Base Terrain & Animated Tiles
    for (let y = 0; y < this.mapLayout.height; y++) {
      const row: Phaser.GameObjects.Image[] = [];
      for (let x = 0; x < this.mapLayout.width; x++) {
        const frame = this.mapLayout.ground[y][x];
        const tile = this.add
          .image(x * TILE_SIZE + 8, y * TILE_SIZE + 8, 'overworld_tiles', frame)
          .setDepth(1);
        row.push(tile);
      }
      this.tileSprites.push(row);
    }

    // Layer 3 & 4: Depth-Sorted Buildings (+ Labels, Windmill Rotors & Chimney Smoke)
    const isNight = this.lighting.isNightTime(state.timeMinutes);
    for (const b of this.mapLayout.buildings) {
      const texKey = isNight && this.textures.exists(`${b.textureKey}_night`) ? `${b.textureKey}_night` : b.textureKey;
      const img = this.add
        .image(b.x * TILE_SIZE, b.y * TILE_SIZE, texKey)
        .setOrigin(0, 0)
        .setDepth(b.y * TILE_SIZE + b.hTiles * TILE_SIZE - 4);
      this.buildingSprites.push({ img, baseKey: b.textureKey });

      // Crisp pixel building sign directly above roof
      this.add
        .text((b.x + b.wTiles / 2) * TILE_SIZE, b.y * TILE_SIZE - 6, b.label, {
          fontFamily: '"Press Start 2P", monospace',
          fontSize: '5px',
          backgroundColor: '#1d2233cc',
          color: b.enterInterior === 'lab' && state.team.length === 0 ? '#fde047' : '#f8f4e4',
          padding: { x: 2, y: 1 },
        })
        .setOrigin(0.5, 1)
        .setDepth(430);

      if (b.textureKey === 'power_mill') {
        const rotor = this.add
          .image((b.x + 2) * TILE_SIZE, (b.y + 1.5) * TILE_SIZE, 'windmill_rotor')
          .setDepth(b.y * TILE_SIZE + b.hTiles * TILE_SIZE + 2);
        this.windmillRotors.push(rotor);
      }
      if (b.textureKey === 'cottage' || b.textureKey === 'lab') {
        this.add
          .particles((b.x + 1.2) * TILE_SIZE, b.y * TILE_SIZE + 2, 'dust_chip', {
            lifespan: 1600,
            speedY: { min: -14, max: -8 },
            speedX: { min: 2, max: 6 },
            scale: { start: 0.9, end: 1.6 },
            alpha: { start: 0.45, end: 0 },
            frequency: 650,
            tint: 0xe2e8f0,
          })
          .setDepth(420);
      }
    }

    // Settlement Evomon Workers visibly animated beside their assigned buildings!
    if (state.region === 'Settlement' && state.interior === 'none') {
      state.settlementBuildings.forEach((b, idx) => {
        if (!b.assignedEvomonUid) return;
        const mon = state.team.find((m) => m.uid === b.assignedEvomonUid);
        const sp = mon ? CREATURE_MAP[mon.speciesId] : null;
        if (!sp) return;
        const placed = this.mapLayout.buildings[idx];
        const wx = (placed ? placed.x + 4.5 : 14 + idx * 5) * TILE_SIZE;
        const wy = (placed ? placed.y + 3.5 : 14) * TILE_SIZE;
        const worker = this.add
          .sprite(wx, wy, sp.spriteKey, 0)
          .setScale(0.6)
          .setDepth(wy);
        worker.play(`${sp.spriteKey}_walk`);
        this.settlementWorkers.push(worker);
      });
    }

    // Layer 5: Foreground Trees & Props (Player passes behind canopies!)
    for (const p of this.mapLayout.props) {
      this.add
        .image(p.tileX * TILE_SIZE + 8, p.tileY * TILE_SIZE + 12, p.textureKey)
        .setOrigin(0.5, 0.85)
        .setDepth(p.tileY * TILE_SIZE + 10);
    }

    // Layer 6: Interactables & Wandering NPCs
    for (const inter of this.mapLayout.interactables) {
      if (inter.spriteKey) {
        const npcSpr = this.add
          .sprite(inter.tileX * TILE_SIZE + 8, inter.tileY * TILE_SIZE + 8, inter.spriteKey, 0)
          .setOrigin(0.5, 0.78)
          .setDepth(inter.tileY * TILE_SIZE + 8);
        npcSpr.play(`${inter.spriteKey}_idle_down`);
        this.wanderingNpcs.push({
          id: inter.id,
          sprite: npcSpr,
          spriteKey: inter.spriteKey,
          homeX: inter.tileX * TILE_SIZE + 8,
          homeY: inter.tileY * TILE_SIZE + 8,
          dir: 'down',
          moveTimer: 800 + Math.random() * 1400,
          moving: false,
        });
      } else if (inter.kind === 'resource') {
        const isHarvested = this.harvestedNodes.has(inter.id);
        const tileIdx = isHarvested
          ? TILES.HARVESTED
          : inter.resourceItem === 'crystal'
          ? TILES.CRYSTAL
          : inter.resourceItem === 'stone'
          ? TILES.BOULDER
          : inter.resourceItem === 'berry_treat'
          ? TILES.BERRY_BUSH
          : TILES.HERB_BUSH;
        const spr = this.add
          .image(inter.tileX * TILE_SIZE + 8, inter.tileY * TILE_SIZE + 8, 'overworld_tiles', tileIdx)
          .setDepth(5);
        spr.setName(inter.id);
      } else if (inter.kind === 'chest') {
        this.add
          .image(inter.tileX * TILE_SIZE + 8, inter.tileY * TILE_SIZE + 8, 'overworld_tiles', TILES.CHEST_CLOSED)
          .setDepth(5);
      } else if (inter.kind === 'sign') {
        this.add
          .image(inter.tileX * TILE_SIZE + 8, inter.tileY * TILE_SIZE + 8, 'overworld_tiles', TILES.SIGN)
          .setDepth(5);
      }
    }

    // Autonomous Rivals wandering in the active region
    if (state.interior === 'none') {
      for (const npc of state.npcs) {
        if (npc.currentRegion === state.region && npc.id !== 'npc_kai') {
          const sx = Math.min(this.mapLayout.width - 4, Math.max(4, npc.x)) * TILE_SIZE + 8;
          const sy = Math.min(this.mapLayout.height - 4, Math.max(4, npc.y)) * TILE_SIZE + 8;
          const spr = this.add
            .sprite(sx, sy, npc.spriteKey, 0)
            .setOrigin(0.5, 0.78)
            .setDepth(sy);
          spr.play(`${npc.spriteKey}_idle_down`);
          this.wanderingNpcs.push({
            id: npc.id,
            sprite: spr,
            spriteKey: npc.spriteKey,
            homeX: sx,
            homeY: sy,
            dir: 'down',
            moveTimer: 1000 + Math.random() * 1500,
            moving: false,
          });
        }
      }
    }

    // Player Sprite
    const startX = Phaser.Math.Clamp(state.playerX, 24, (this.mapLayout.width - 2) * TILE_SIZE);
    const startY = Phaser.Math.Clamp(state.playerY, 24, (this.mapLayout.height - 2) * TILE_SIZE);
    this.player = this.physics.add
      .sprite(startX, startY, state.avatarKey, 0)
      .setOrigin(0.5, 0.78)
      .setDepth(startY);
    this.player.play(`${state.avatarKey}_idle_down`);

    // Camera
    const worldW = this.mapLayout.width * TILE_SIZE;
    const worldH = this.mapLayout.height * TILE_SIZE;
    this.cameras.main.setBounds(0, 0, worldW, worldH);
    this.applyCrispCameraZoom();
    this.cameras.main.startFollow(this.player, true, 0.14, 0.14);

    // Clear landmarks & tall grass / portal signs
    if (state.interior === 'none') {
      if (state.region === 'Village') {
        this.add
          .text(31.5 * TILE_SIZE, 4.5 * TILE_SIZE, 'WILD EVOMONS (TALL GRASS)', {
            fontFamily: '"Press Start 2P", monospace',
            fontSize: '5px',
            backgroundColor: '#14532dcc',
            color: '#bbf7d0',
            padding: { x: 2, y: 1 },
          })
          .setOrigin(0.5)
          .setDepth(430);
      }
      for (const p of this.mapLayout.portals) {
        this.add
          .text((p.tileX + p.w / 2) * TILE_SIZE, (p.tileY + p.h / 2) * TILE_SIZE, `→ ${p.label}`, {
            fontFamily: '"Press Start 2P", monospace',
            fontSize: '5px',
            backgroundColor: '#1e3a8acc',
            color: '#fef08a',
            padding: { x: 2, y: 1 },
          })
          .setOrigin(0.5)
          .setDepth(430);
      }
    } else {
      if (state.interior === 'lab' && state.team.length === 0) {
        // Auto-prompt starter selection when entering Alder's Lab for the first time!
        state.setActiveModal('starter');
      }
      this.add
        .text(8 * TILE_SIZE, 10.5 * TILE_SIZE, 'EXIT DOOR', {
          fontFamily: '"Press Start 2P", monospace',
          fontSize: '5px',
          backgroundColor: '#7f1d1dcc',
          color: '#fecaca',
          padding: { x: 2, y: 1 },
        })
        .setOrigin(0.5)
        .setDepth(430);
    }
  }

  update(_time: number, delta: number) {
    const state = useGameStore.getState();
    if (state.screen !== 'playing') return;

    if (
      state.region !== this.loadedRegion ||
      state.interior !== this.loadedInterior ||
      (state.region === 'Settlement' && state.settlementBuildings.length !== this.loadedBuildingCount)
    ) {
      this.buildCurrentWorld();
      return;
    }

    // Update Follower & Weather/Day-Night Lighting
    this.follower.sync(
      this,
      state.team[0]?.speciesId,
      state.interior === 'none',
      this.player.x,
      this.player.y
    );
    this.lighting.update(
      this,
      state.timeMinutes,
      state.weather,
      state.region,
      state.interior !== 'none',
      delta
    );

    // Swap building windows at dusk/night
    const isNight = this.lighting.isNightTime(state.timeMinutes);
    if (isNight !== this.lastNightState) {
      this.lastNightState = isNight;
      for (const b of this.buildingSprites) {
        const key = isNight && this.textures.exists(`${b.baseKey}_night`) ? `${b.baseKey}_night` : b.baseKey;
        b.img.setTexture(key);
      }
    }

    // Spin Windmill Rotors
    for (const r of this.windmillRotors) {
      r.rotation += delta * 0.0022;
    }

    // Animate water, tall grass, flowers, campfires every 340ms
    this.animTimer += delta;
    if (this.animTimer >= 340) {
      this.animTimer = 0;
      this.animFrame = (this.animFrame + 1) % 6;
      for (let y = 0; y < this.mapLayout.height; y++) {
        for (let x = 0; x < this.mapLayout.width; x++) {
          const base = this.mapLayout.ground[y][x];
          if (base === TILES.WATER_0) {
            this.tileSprites[y][x].setFrame(TILES.WATER_0 + (this.animFrame % 3));
          } else if (base === TILES.TALL_GRASS_0) {
            this.tileSprites[y][x].setFrame(TILES.TALL_GRASS_0 + (this.animFrame % 2));
          } else if (base === TILES.FLOWERS_0) {
            this.tileSprites[y][x].setFrame(TILES.FLOWERS_0 + (this.animFrame % 2));
          } else if (base === TILES.CAMPFIRE_0) {
            this.tileSprites[y][x].setFrame(TILES.CAMPFIRE_0 + (this.animFrame % 2));
          }
        }
      }
    }

    // Living NPC idle/patrol animation
    this.updateWanderingNPCs(delta);

    // Living World tick every 12s
    this.simAccum += delta;
    if (this.simAccum >= 12000) {
      this.simAccum = 0;
      state.tickWorldSimulation(15);
    }

    // Pause movement while in dialogue, modal, battle, or evolution sequence
    if (
      state.dialogueQueue.length > 0 ||
      state.activeModal !== null ||
      state.battle !== null ||
      state.pendingEvolution !== null
    ) {
      this.follower.update(this.player.x, this.player.y, false, delta);
      this.promptBadge.setVisible(false);
      if (this.wasd?.E && Phaser.Input.Keyboard.JustDown(this.wasd.E) && state.dialogueQueue.length > 0) {
        state.advanceDialogue();
      }
      return;
    }

    if (Date.now() < this.actionLockUntil) return;

    this.handleMovementAndInteractions(delta);
  }

  private updateWanderingNPCs(delta: number) {
    for (const npc of this.wanderingNpcs) {
      // Stationary service NPCs behind counters/tables only breathe/idle
      if (npc.id === 'prof_alder' || npc.id === 'nurse_dawn' || npc.id === 'merchant_counter' || npc.id.startsWith('gym_leader')) {
        continue;
      }
      npc.moveTimer -= delta;
      if (npc.moveTimer <= 0) {
        npc.moving = !npc.moving;
        npc.moveTimer = npc.moving ? 650 : 1800 + Math.random() * 1400;
        if (npc.moving) {
          const dirs: ('down' | 'left' | 'right' | 'up')[] = ['down', 'left', 'right', 'up'];
          npc.dir = dirs[Math.floor(Math.random() * dirs.length)];
          npc.sprite.play(`${npc.spriteKey}_walk_${npc.dir}`, true);
        } else {
          npc.sprite.play(`${npc.spriteKey}_idle_${npc.dir}`, true);
        }
      }
      if (npc.moving) {
        const spd = (delta / 1000) * 18;
        let nx = npc.sprite.x;
        let ny = npc.sprite.y;
        if (npc.dir === 'left') nx -= spd;
        else if (npc.dir === 'right') nx += spd;
        else if (npc.dir === 'up') ny -= spd;
        else ny += spd;

        if (Math.hypot(nx - npc.homeX, ny - npc.homeY) < 22 && this.canWalkTo(nx, ny)) {
          npc.sprite.setPosition(nx, ny);
          npc.sprite.setDepth(ny);
        } else {
          npc.moving = false;
          npc.sprite.play(`${npc.spriteKey}_idle_${npc.dir}`, true);
        }
      }
    }
  }

  private handleMovementAndInteractions(delta: number) {
    const state = useGameStore.getState();
    const dt = delta / 1000;

    let vx = 0;
    let vy = 0;
    if (this.cursors?.left.isDown || this.wasd?.A.isDown || virtualInput.left) vx -= 1;
    if (this.cursors?.right.isDown || this.wasd?.D.isDown || virtualInput.right) vx += 1;
    if (this.cursors?.up.isDown || this.wasd?.W.isDown || virtualInput.up) vy -= 1;
    if (this.cursors?.down.isDown || this.wasd?.S.isDown || virtualInput.down) vy += 1;

    const running = this.wasd?.SHIFT.isDown || virtualInput.run;
    const speed = running ? 116 : 74;
    const isMoving = vx !== 0 || vy !== 0;

    if (isMoving) {
      const len = Math.hypot(vx, vy);
      vx = (vx / len) * speed;
      vy = (vy / len) * speed;

      if (Math.abs(vx) > Math.abs(vy)) {
        this.facing = vx < 0 ? 'left' : 'right';
      } else {
        this.facing = vy < 0 ? 'up' : 'down';
      }

      const nextX = this.player.x + vx * dt;
      const nextY = this.player.y + vy * dt;

      if (this.canWalkTo(nextX, this.player.y)) this.player.x = nextX;
      if (this.canWalkTo(this.player.x, nextY)) this.player.y = nextY;

      const tx = Math.floor(this.player.x / TILE_SIZE);
      const ty = Math.floor(this.player.y / TILE_SIZE);
      const onWater = this.mapLayout.waterMask[ty]?.[tx] ?? false;

      if (onWater) {
        this.player.play(`${state.avatarKey}_swim`, true);
      } else {
        const mode = running ? 'run' : 'walk';
        this.player.play(`${state.avatarKey}_${mode}_${this.facing}`, true);
      }

      this.player.setDepth(this.player.y);
      state.setPlayerPosition(this.player.x, this.player.y);
      this.follower.update(this.player.x, this.player.y, true, delta);

      const tileKey = `${tx},${ty}`;
      if (tileKey !== this.lastStepTile) {
        this.lastStepTile = tileKey;
        this.checkStepTriggers(tx, ty);
      }

      this.stepAccum += delta;
      if (this.stepAccum > (running ? 190 : 280)) {
        this.stepAccum = 0;
        audioEngine.playSfx('step');
      }
    } else {
      this.player.play(`${state.avatarKey}_idle_${this.facing}`, true);
      this.follower.update(this.player.x, this.player.y, false, delta);
    }

    const nearby = this.findNearbyInteractable();
    if (nearby) {
      this.promptBadge
        .setText(`[E] ${nearby.label}`)
        .setPosition(this.player.x - 24, this.player.y - 28)
        .setVisible(true);
    } else {
      this.promptBadge.setVisible(false);
    }

    const ePressed =
      (this.wasd?.E && Phaser.Input.Keyboard.JustDown(this.wasd.E)) ||
      (this.wasd?.SPACE && Phaser.Input.Keyboard.JustDown(this.wasd.SPACE)) ||
      (this.wasd?.ENTER && Phaser.Input.Keyboard.JustDown(this.wasd.ENTER)) ||
      virtualInput.interactPressed;
    if (ePressed) {
      virtualInput.interactPressed = false;
      if (nearby) {
        nearby.action();
      }
    }
  }

  private canWalkTo(pxX: number, pxY: number): boolean {
    const tx = Math.floor(pxX / TILE_SIZE);
    const ty = Math.floor(pxY / TILE_SIZE);
    if (tx < 0 || ty < 0 || tx >= this.mapLayout.width || ty >= this.mapLayout.height) {
      return false;
    }
    if (this.mapLayout.solidMask[ty][tx]) return false;
    if (this.mapLayout.waterMask[ty][tx]) {
      const state = useGameStore.getState();
      return state.team.some((m) => CREATURE_MAP[m.speciesId]?.primaryType === 'Water');
    }
    return true;
  }

  private checkStepTriggers(tx: number, ty: number) {
    const state = useGameStore.getState();

    for (const b of this.mapLayout.buildings) {
      if (b.enterInterior && tx === b.doorTileX && ty === b.doorTileY) {
        audioEngine.playSfx('select');
        state.setLocation(
          state.region,
          b.enterInterior,
          8 * TILE_SIZE,
          9 * TILE_SIZE,
          { x: b.doorTileX * TILE_SIZE + 8, y: (b.doorTileY + 1) * TILE_SIZE + 8 }
        );
        return;
      }
    }

    for (const inter of this.mapLayout.interactables) {
      if (inter.kind === 'exit_mat' && inter.tileX === tx && inter.tileY === ty) {
        audioEngine.playSfx('select');
        const ret = state.returnExteriorPos ?? { x: 13 * TILE_SIZE + 8, y: 12 * TILE_SIZE + 8 };
        state.setLocation(state.region, 'none', ret.x, ret.y);
        return;
      }
    }

    for (const p of this.mapLayout.portals) {
      if (tx >= p.tileX && tx < p.tileX + p.w && ty >= p.tileY && ty < p.tileY + p.h) {
        audioEngine.playSfx('select');
        state.setLocation(p.targetRegion, 'none', p.spawnTileX * TILE_SIZE, p.spawnTileY * TILE_SIZE);
        state.notify(`Entered ${p.label}!`);
        return;
      }
    }

    if (
      state.interior === 'none' &&
      this.mapLayout.encounterMask[ty]?.[tx] &&
      state.team.length > 0 &&
      Date.now() - this.lastEncounterCheck > 1050
    ) {
      this.lastEncounterCheck = Date.now();
      const rustle = this.add.particles(this.player.x, this.player.y, 'dust_chip', {
        speed: { min: 15, max: 35 },
        lifespan: 300,
        quantity: 4,
        tint: 0x4ade80,
      });
      rustle.explode(4);
      this.time.delayedCall(350, () => rustle.destroy());

      if (Math.random() < 0.38) {
        this.triggerWildEncounter(state.region);
      }
    }
  }

  private triggerWildEncounter(region: BiomeType) {
    const state = useGameStore.getState();
    const pool = CREATURES_DB.filter(
      (c) => c.habitats.includes(region) && c.rarity !== 'Legendary'
    );
    const candidates = pool.length > 0 ? pool : CREATURES_DB.slice(0, 6);
    const rng = new SeededRNG(Date.now());
    const species = rng.pick(candidates);
    const baseLv =
      region === 'Village' ? 3 : region === 'Grasslands' ? 5 : region === 'Forest' ? 7 : 10;
    const wildMon = createEvomonInstance(
      species.id,
      rng.range(baseLv, baseLv + 3),
      region,
      Date.now()
    );

    if (state.cameraShakeEnabled) {
      this.cameras.main.flash(220, 255, 255, 255);
    }
    state.startBattle({
      mode: 'Wild',
      seed: Date.now(),
      enemyName: `Wild ${species.name}`,
      enemyTeam: [wildMon],
      activeEnemyIndex: 0,
      biome: region,
      weather: state.weather,
    });
  }

  private findNearbyInteractable(): { label: string; action: () => void } | null {
    const tx = Math.floor(this.player.x / TILE_SIZE);
    const ty = Math.floor(this.player.y / TILE_SIZE);
    const state = useGameStore.getState();

    for (const b of this.mapLayout.buildings) {
      if (b.enterInterior && Math.hypot(tx - b.doorTileX, ty - b.doorTileY) <= 1.6) {
        return {
          label: `Enter ${b.label}`,
          action: () => {
            audioEngine.playSfx('select');
            state.setLocation(
              state.region,
              b.enterInterior!,
              8 * TILE_SIZE,
              9 * TILE_SIZE,
              { x: b.doorTileX * TILE_SIZE + 8, y: (b.doorTileY + 1) * TILE_SIZE + 8 }
            );
          },
        };
      }
    }

    for (const inter of this.mapLayout.interactables) {
      if (Math.hypot(tx - inter.tileX, ty - inter.tileY) <= 1.9) {
        return {
          label: inter.label,
          action: () => this.handleInteractable(inter),
        };
      }
    }

    for (const npc of state.npcs) {
      if (state.interior === 'none' && npc.currentRegion === state.region && npc.id !== 'npc_kai') {
        if (Math.hypot(tx - npc.x, ty - npc.y) <= 2.2) {
          return {
            label: `Talk to ${npc.name}`,
            action: () => this.challengeOrTalkNpc(npc.id),
          };
        }
      }
    }

    return null;
  }

  private handleInteractable(inter: InteractablePlacement) {
    const state = useGameStore.getState();

    if (inter.kind === 'starter_table') {
      if (state.team.length === 0) {
        state.setActiveModal('starter');
      } else {
        state.pushDialogue([
          {
            speaker: 'Professor Alder',
            text: `Your ${CREATURE_MAP[state.team[0].speciesId].name} is looking lively! Keep exploring biomes to unlock new evolutionary branches.`,
          },
        ]);
      }
      return;
    }

    if (inter.kind === 'heal_pad') {
      state.healAllTeam();
      this.player.play(`${state.avatarKey}_celebrate`);
      this.actionLockUntil = Date.now() + 450;
      state.pushDialogue([
        {
          speaker: inter.label,
          text: 'Your Evomons rested peacefully and recovered all HP, PP, and Stamina!',
        },
      ]);
      return;
    }

    if (inter.kind === 'shop_counter') {
      state.setActiveModal('shop');
      return;
    }

    if (inter.kind === 'exit_mat') {
      const ret = state.returnExteriorPos ?? { x: 13 * TILE_SIZE + 8, y: 12 * TILE_SIZE + 8 };
      state.setLocation(state.region, 'none', ret.x, ret.y);
      return;
    }

    if (inter.kind === 'resource' && inter.resourceItem) {
      const last = this.harvestedNodes.get(inter.id);
      if (last && Date.now() - last < 20000) {
        state.notify('Resource node is regrowing—check back shortly!');
        return;
      }
      this.harvestedNodes.set(inter.id, Date.now());
      this.player.play(`${state.avatarKey}_gather`);
      this.actionLockUntil = Date.now() + 450;

      // Visual particle burst & harvested state sprite swap
      const nodeObj = this.children.getByName(inter.id) as Phaser.GameObjects.Image | null;
      nodeObj?.setFrame(TILES.HARVESTED);
      const burst = this.add.particles(inter.tileX * TILE_SIZE + 8, inter.tileY * TILE_SIZE + 8, 'dust_chip', {
        speed: { min: 25, max: 55 },
        lifespan: 420,
        quantity: 10,
        tint: inter.resourceItem === 'crystal' ? 0x38bdf8 : inter.resourceItem === 'stone' ? 0x94a3b8 : 0x4ade80,
      });
      burst.explode(10);
      this.time.delayedCall(500, () => burst.destroy());

      state.addItem(inter.resourceItem, 2);
      state.advanceQuestObjective('obj_dyn_gather', 1);
      state.emitUniverseEvent({ type: 'ResourceCollected', itemId: inter.resourceItem });
      audioEngine.playSfx('craft');
      state.notify(`Gathered 2x ${inter.resourceItem.replace('_', ' ')}!`);
      return;
    }

    if (inter.kind === 'chest' && inter.resourceItem) {
      state.addItem(inter.resourceItem, 2);
      audioEngine.playSfx('catch_ok');
      state.notify(`Opened chest: +2 ${inter.resourceItem}!`);
      return;
    }

    if (inter.kind === 'gym_leader') {
      const teamSpec =
        inter.gymBadgeId === 'Aetherian Champion'
          ? [{ id: '030_aetherion', lv: 16 }]
          : inter.gymBadgeId === 'Island Mystery Solved'
          ? [
              { id: '023_toxigon', lv: 12 },
              { id: '029_drakeling', lv: 13 },
            ]
          : inter.gymBadgeId === 'Ember Crest'
          ? [
              { id: '002_blazelyn', lv: 12 },
              { id: '003_volcanox', lv: 14 },
            ]
          : inter.gymBadgeId === 'Tidal Crest'
          ? [
              { id: '005_tidalisk', lv: 10 },
              { id: '006_glaciopod', lv: 11 },
            ]
          : [
              { id: '015_galehawk', lv: 7 },
              { id: '008_floravine', lv: 8 },
            ];
      const enemyTeam = teamSpec.map((t, i) =>
        createEvomonInstance(t.id, t.lv, state.region, Date.now() + i * 77)
      );
      state.startBattle({
        mode: inter.gymBadgeId === 'Aetherian Champion' ? 'Boss' : 'Gym',
        seed: Date.now(),
        enemyName: inter.label,
        gymBadgeId: inter.gymBadgeId,
        enemyTeam,
        activeEnemyIndex: 0,
        biome: state.region,
        weather: state.weather,
      });
      return;
    }

    if (inter.npcId) {
      this.challengeOrTalkNpc(inter.npcId);
      return;
    }

    if (inter.dialogue) {
      state.pushDialogue(inter.dialogue.map((text) => ({ speaker: inter.label, text })));
    }
  }

  private challengeOrTalkNpc(npcId: string) {
    const state = useGameStore.getState();
    const npc = state.npcs.find((n) => n.id === npcId);
    if (!npc) return;

    const lastMem = npc.memories[0]?.summary ?? 'Ready for a match!';
    if (state.team.length === 0) {
      state.pushDialogue([
        {
          speaker: npc.name,
          text: `Goal: "${npc.goal}". Come challenge me after you get a starter from Professor Alder!`,
        },
      ]);
      return;
    }

    const enemyTeam = npc.team.map((t, idx) =>
      createEvomonInstance(t.speciesId, t.level, state.region, Date.now() + idx * 99)
    );
    state.pushDialogue([
      {
        speaker: npc.name,
        text: `(${npc.personality} | Goal: ${npc.goal}) Memory: "${lastMem}" — Let's battle!`,
      },
    ]);
    state.startBattle({
      mode: 'Rival',
      seed: Date.now(),
      enemyName: npc.name,
      enemyNpcId: npc.id,
      enemyTeam,
      activeEnemyIndex: 0,
      biome: state.region,
      weather: state.weather,
    });
  }
}
