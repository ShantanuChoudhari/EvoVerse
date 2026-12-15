import { ITEMS_DB } from '../data/items';
import { WeatherType } from '../types/game';

export type WorldEventType =
  | 'None'
  | 'RegionalTournament'
  | 'CropShortage'
  | 'CrystalBoom'
  | 'SettlementExpansion';

export interface MarketState {
  multipliers: Record<string, number>;
  activeEvent: WorldEventType;
  eventBanner: string;
}

export function computeDynamicPrice(
  itemId: string,
  market: MarketState,
  weather: WeatherType,
  isSelling = false
): number {
  const item = ITEMS_DB[itemId];
  if (!item) return 50;

  let mult = market.multipliers[itemId] ?? 1.0;

  // Weather impact on supply/demand
  if (weather === 'Thunderstorm' && (item.category === 'Food' || itemId === 'herb')) {
    mult *= 1.25; // Storms disrupt harvests
  }
  if (weather === 'Rain' && itemId === 'spring_flask') {
    mult *= 0.8;
  }

  // World event impact
  if (market.activeEvent === 'RegionalTournament' && item.category === 'Healing') {
    mult *= 1.35;
  }
  if (market.activeEvent === 'CropShortage' && item.category === 'Food') {
    mult *= 1.45;
  }
  if (market.activeEvent === 'SettlementExpansion' && (itemId === 'wood' || itemId === 'stone')) {
    mult *= 1.4;
  }
  if (market.activeEvent === 'CrystalBoom' && itemId === 'crystal') {
    mult *= 0.72;
  }

  // Anti-inflation & anti-exploit clamp (0.6x .. 1.8x)
  const clamped = Math.max(0.6, Math.min(1.8, mult));
  const buyPrice = Math.max(5, Math.round(item.basePrice * clamped));
  return isSelling ? Math.max(2, Math.floor(buyPrice * 0.6)) : buyPrice;
}
