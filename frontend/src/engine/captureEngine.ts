import { CREATURE_MAP } from '../data/creatures';
import { ITEMS_DB } from '../data/items';
import { EvomonInstance, WeatherType } from '../types/game';
import { SeededRNG } from './prng';

export interface CaptureInputs {
  target: EvomonInstance;
  orbId: string;
  trainerLevel: number;
  weather: WeatherType;
  befriendCount: number;
  seed: number;
}

export interface CaptureResult {
  probability: number;
  shakes: number;
  caught: boolean;
  reason: string;
}

export function calculateCaptureProbability(inputs: Omit<CaptureInputs, 'seed'>): number {
  const { target, orbId, trainerLevel, weather, befriendCount } = inputs;
  const species = CREATURE_MAP[target.speciesId];
  const orb = ITEMS_DB[orbId];
  const orbBonus = orb?.captureBonus ?? 1.0;

  // Lower HP dramatically raises capture odds
  const hpFactor = (3 * target.maxHp - 2 * target.currentHp) / (3 * target.maxHp);
  const difficultyFactor = (105 - species.captureDifficulty) / 100;

  let statusMult = 1.0;
  if (target.status === 'Sleep' || target.status === 'Freeze') statusMult = 1.75;
  else if (target.status !== 'None') statusMult = 1.35;

  let personalityMult = 1.0;
  if (target.personality === 'Curious' || target.personality === 'Playful') personalityMult = 1.12;
  else if (target.personality === 'Aggressive') personalityMult = 0.9;

  let weatherMult = 1.0;
  if (weather === 'Rain' && species.primaryType === 'Water') weatherMult = 1.15;
  if (weather === 'Thunderstorm' && species.primaryType === 'Electric') weatherMult = 1.15;

  const trainerBonus = 1 + Math.min(0.4, trainerLevel * 0.02);
  const befriendBonus = 1 + Math.min(0.85, befriendCount * 0.35);

  const raw =
    hpFactor *
    difficultyFactor *
    orbBonus *
    statusMult *
    personalityMult *
    weatherMult *
    trainerBonus *
    befriendBonus *
    0.72;

  return Math.max(0.05, Math.min(0.98, raw));
}

export function attemptCapture(inputs: CaptureInputs): CaptureResult {
  const rng = new SeededRNG(inputs.seed);
  const probability = calculateCaptureProbability(inputs);
  const roll = rng.next();
  const caught = roll <= probability;

  let shakes = 3;
  if (!caught) {
    const ratio = (roll - probability) / Math.max(0.01, 1 - probability);
    shakes = ratio < 0.33 ? 2 : ratio < 0.66 ? 1 : 0;
  }

  return {
    probability: Math.round(probability * 100),
    shakes,
    caught,
    reason: caught
      ? `Success! Captured at ${Math.round(probability * 100)}% resonance.`
      : `Broke free after ${shakes} shake(s)! (${Math.round(probability * 100)}% odds)`,
  };
}
