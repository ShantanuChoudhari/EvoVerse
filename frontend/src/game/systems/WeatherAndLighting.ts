import Phaser from 'phaser';
import { BiomeType, WeatherType } from '../../types/game';

export class WeatherAndLightingSystem {
  private overlay: Phaser.GameObjects.Rectangle;
  private fogOverlay: Phaser.GameObjects.Rectangle;
  private weatherEmitter?: Phaser.GameObjects.Particles.ParticleEmitter;
  private fireflyEmitter?: Phaser.GameObjects.Particles.ParticleEmitter;
  private activeWeather = '';
  private activeRegion = '';
  private lightningCooldown = 0;

  constructor(scene: Phaser.Scene) {
    this.overlay = scene.add
      .rectangle(0, 0, 2400, 2400, 0x0d1530, 0)
      .setDepth(500)
      .setScrollFactor(0);

    this.fogOverlay = scene.add
      .rectangle(0, 0, 2400, 2400, 0xbcd4dc, 0)
      .setDepth(495)
      .setScrollFactor(0);

    if (!scene.textures.exists('weather_drop')) {
      const g = scene.make.graphics({ x: 0, y: 0 });
      g.fillStyle(0xffffff, 1);
      g.fillRect(0, 0, 2, 4);
      g.generateTexture('weather_drop', 2, 4);
      g.destroy();
    }
    if (!scene.textures.exists('firefly_dot')) {
      const g = scene.make.graphics({ x: 0, y: 0 });
      g.fillStyle(0xfef08a, 1);
      g.fillRect(0, 0, 2, 2);
      g.generateTexture('firefly_dot', 2, 2);
      g.destroy();
    }
  }

  getTimePhase(minutes: number): 'Dawn' | 'Morning' | 'Afternoon' | 'Evening' | 'Sunset' | 'Night' | 'Midnight' {
    const h = minutes / 60;
    if (h >= 5 && h < 7) return 'Dawn';
    if (h >= 7 && h < 12) return 'Morning';
    if (h >= 12 && h < 17) return 'Afternoon';
    if (h >= 17 && h < 19) return 'Evening';
    if (h >= 19 && h < 20.5) return 'Sunset';
    if (h >= 20.5 && h < 23.5) return 'Night';
    return 'Midnight';
  }

  isNightTime(minutes: number): boolean {
    const h = minutes / 60;
    return h >= 19 || h < 5.5;
  }

  update(
    scene: Phaser.Scene,
    timeMinutes: number,
    weather: WeatherType,
    region: BiomeType,
    isInterior: boolean,
    delta: number
  ): void {
    if (isInterior) {
      this.overlay.setFillStyle(0x000000, 0);
      this.fogOverlay.setFillStyle(0x000000, 0);
      this.clearParticles();
      return;
    }

    const phase = this.getTimePhase(timeMinutes);
    const lighting: Record<typeof phase, { color: number; alpha: number }> = {
      Dawn: { color: 0xf4a261, alpha: 0.1 },
      Morning: { color: 0xfff8e7, alpha: 0.0 },
      Afternoon: { color: 0xffffff, alpha: 0.0 },
      Evening: { color: 0xd97706, alpha: 0.12 },
      Sunset: { color: 0x9a3412, alpha: 0.18 },
      Night: { color: 0x0f172a, alpha: 0.28 },
      Midnight: { color: 0x090d1e, alpha: 0.34 },
    };
    const tone = lighting[phase];
    this.overlay.setFillStyle(tone.color, tone.alpha);

    // Fog in Forest & Ruins
    const fogAlpha = region === 'Forest' || region === 'Ruins' ? 0.08 : 0;
    this.fogOverlay.setFillStyle(0xcbe2ea, fogAlpha);

    // Thunderstorm occasional subtle lightning flash
    if (weather === 'Thunderstorm') {
      this.lightningCooldown -= delta;
      if (this.lightningCooldown <= 0) {
        this.lightningCooldown = 6000 + Math.random() * 8000;
        this.overlay.setFillStyle(0xe0f2fe, 0.35);
      }
    }

    // Fireflies at Night in Village/Forest/Grasslands
    const wantsFireflies = this.isNightTime(timeMinutes) && (region === 'Village' || region === 'Forest' || region === 'Grasslands');
    if (wantsFireflies && !this.fireflyEmitter) {
      this.fireflyEmitter = scene.add.particles(0, 0, 'firefly_dot', {
        x: { min: 0, max: 640 },
        y: { min: 40, max: 360 },
        lifespan: 3200,
        speedX: { min: -12, max: 12 },
        speedY: { min: -10, max: 10 },
        alpha: { start: 0.9, end: 0 },
        quantity: 1,
        frequency: 450,
      });
      this.fireflyEmitter.setScrollFactor(0).setDepth(488);
    } else if (!wantsFireflies && this.fireflyEmitter) {
      this.fireflyEmitter.destroy();
      this.fireflyEmitter = undefined;
    }

    if (weather !== this.activeWeather || region !== this.activeRegion) {
      this.setupWeatherParticles(scene, weather, region);
    }
  }

  private setupWeatherParticles(scene: Phaser.Scene, weather: WeatherType, region: BiomeType): void {
    this.activeWeather = weather;
    this.activeRegion = region;
    this.weatherEmitter?.destroy();
    this.weatherEmitter = undefined;

    if (weather === 'Rain' || weather === 'Thunderstorm') {
      this.weatherEmitter = scene.add.particles(0, 0, 'weather_drop', {
        x: { min: 0, max: 640 },
        y: -10,
        lifespan: 850,
        speedY: { min: 155, max: 220 },
        speedX: { min: -28, max: -12 },
        quantity: weather === 'Thunderstorm' ? 4 : 2,
        tint: 0x9bd4ff,
      });
      this.weatherEmitter.setScrollFactor(0).setDepth(490);
    } else if (weather === 'Snow') {
      this.weatherEmitter = scene.add.particles(0, 0, 'weather_drop', {
        x: { min: 0, max: 640 },
        y: -10,
        lifespan: 2400,
        speedY: { min: 25, max: 52 },
        speedX: { min: -16, max: 16 },
        quantity: 2,
        tint: 0xf4f9ff,
      });
      this.weatherEmitter.setScrollFactor(0).setDepth(490);
    } else if (weather === 'Leaves' || region === 'Forest') {
      this.weatherEmitter = scene.add.particles(0, 0, 'weather_drop', {
        x: { min: 0, max: 640 },
        y: -10,
        lifespan: 2600,
        speedY: { min: 18, max: 38 },
        speedX: { min: -22, max: 22 },
        quantity: 1,
        frequency: 260,
        tint: 0x74d468,
      });
      this.weatherEmitter.setScrollFactor(0).setDepth(490);
    }
  }

  private clearParticles(): void {
    this.weatherEmitter?.destroy();
    this.weatherEmitter = undefined;
    this.fireflyEmitter?.destroy();
    this.fireflyEmitter = undefined;
    this.activeWeather = '';
  }

  owns(obj: Phaser.GameObjects.GameObject): boolean {
    return (
      obj === this.overlay ||
      obj === this.fogOverlay ||
      obj === this.weatherEmitter ||
      obj === this.fireflyEmitter
    );
  }

  destroy(): void {
    this.clearParticles();
    this.overlay.destroy();
    this.fogOverlay.destroy();
  }
}
