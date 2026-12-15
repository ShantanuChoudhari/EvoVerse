/**
 * Procedural Retro Web Audio Synthesizer for EvoVerse.
 * Generates 16-bit style looping melodies and crisp game SFX
 * with zero copyrighted audio assets and independent volume sliders.
 */
export type MusicTrack = 'title' | 'village' | 'forest' | 'coast' | 'battle' | 'boss' | 'victory';

const TRACK_NOTES: Record<MusicTrack, { tempo: number; notes: number[]; wave: OscillatorType }> = {
  title: {
    tempo: 260,
    wave: 'triangle',
    notes: [261.63, 329.63, 392.0, 523.25, 493.88, 392.0, 329.63, 293.66],
  },
  village: {
    tempo: 320,
    wave: 'triangle',
    notes: [329.63, 392.0, 440.0, 392.0, 329.63, 293.66, 261.63, 293.66],
  },
  forest: {
    tempo: 360,
    wave: 'sine',
    notes: [293.66, 349.23, 440.0, 523.25, 440.0, 349.23, 329.63, 261.63],
  },
  coast: {
    tempo: 300,
    wave: 'triangle',
    notes: [392.0, 493.88, 587.33, 523.25, 440.0, 392.0, 329.63, 392.0],
  },
  battle: {
    tempo: 150,
    wave: 'square',
    notes: [220.0, 261.63, 329.63, 293.66, 349.23, 329.63, 261.63, 246.94],
  },
  boss: {
    tempo: 130,
    wave: 'sawtooth',
    notes: [196.0, 233.08, 293.66, 261.63, 311.13, 293.66, 233.08, 185.0],
  },
  victory: {
    tempo: 180,
    wave: 'triangle',
    notes: [392.0, 493.88, 587.33, 783.99, 659.25, 783.99],
  },
};

class RetroAudioEngine {
  private ctx: AudioContext | null = null;
  private musicVol = 0.25;
  private sfxVol = 0.45;
  private ambienceVol = 0.2;
  private muted = false;
  private currentTrack: MusicTrack | null = null;
  private timer: number | null = null;
  private stepIdx = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setVolumes(music: number, sfx: number, ambience: number, muted: boolean) {
    this.musicVol = music;
    this.sfxVol = sfx;
    this.ambienceVol = ambience;
    this.muted = muted;
  }

  getVolumes() {
    return {
      music: this.musicVol,
      sfx: this.sfxVol,
      ambience: this.ambienceVol,
      muted: this.muted,
    };
  }

  playMusic(track: MusicTrack) {
    if (typeof window === 'undefined') return;
    if (this.currentTrack === track && this.timer !== null) return;
    this.currentTrack = track;
    this.stepIdx = 0;
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
    const spec = TRACK_NOTES[track];
    this.timer = window.setInterval(() => {
      if (this.muted || this.musicVol <= 0.01) return;
      const ctx = this.ensureContext();
      if (!ctx || ctx.state !== 'running') return;
      const freq = spec.notes[this.stepIdx % spec.notes.length];
      this.stepIdx++;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = spec.wave;
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      const vol = this.musicVol * 0.12;
      gain.gain.setValueAtTime(vol, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + spec.tempo / 1000);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + spec.tempo / 1000);
    }, spec.tempo);
  }

  playSfx(
    kind: 'blip' | 'select' | 'step' | 'hit' | 'capture' | 'catch_ok' | 'heal' | 'levelup' | 'craft'
  ) {
    if (this.muted || this.sfxVol <= 0.01) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const playTone = (freq: number, endFreq: number, dur: number, type: OscillatorType = 'square', delay = 0) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now + delay);
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + delay + dur);
      gain.gain.setValueAtTime(this.sfxVol * 0.16, now + delay);
      gain.gain.exponentialRampToValueAtTime(0.001, now + delay + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + delay);
      osc.stop(now + delay + dur);
    };

    switch (kind) {
      case 'blip':
        playTone(620, 740, 0.05, 'square');
        break;
      case 'select':
        playTone(520, 880, 0.09, 'triangle');
        break;
      case 'step':
        playTone(140, 90, 0.04, 'triangle');
        break;
      case 'hit':
        playTone(220, 70, 0.14, 'sawtooth');
        break;
      case 'capture':
        playTone(440, 620, 0.14, 'sine');
        break;
      case 'catch_ok':
        playTone(523, 523, 0.1, 'triangle', 0);
        playTone(659, 659, 0.1, 'triangle', 0.1);
        playTone(784, 1046, 0.24, 'triangle', 0.2);
        break;
      case 'heal':
        playTone(523, 659, 0.12, 'sine', 0);
        playTone(659, 784, 0.12, 'sine', 0.12);
        playTone(784, 1046, 0.2, 'sine', 0.24);
        break;
      case 'levelup':
        playTone(440, 554, 0.1, 'square', 0);
        playTone(554, 659, 0.1, 'square', 0.1);
        playTone(659, 880, 0.25, 'square', 0.2);
        break;
      case 'craft':
        playTone(320, 480, 0.08, 'triangle', 0);
        playTone(480, 640, 0.12, 'triangle', 0.09);
        break;
    }
  }
}

export const audioEngine = new RetroAudioEngine();
