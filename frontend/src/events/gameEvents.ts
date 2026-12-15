import { BiomeType } from '../types/game';

export type GameEventMap = {
  regionTransition: { region: BiomeType; label: string };
  resourceBurst: { tileX: number; tileY: number; itemId: string };
  constructionStarted: { buildingName: string };
  worldBanner: { text: string };
};

type Listener<T> = (payload: T) => void;

class TypedEventBridge {
  private listeners: { [K in keyof GameEventMap]?: Listener<GameEventMap[K]>[] } = {};

  on<K extends keyof GameEventMap>(event: K, fn: Listener<GameEventMap[K]>): () => void {
    const arr = (this.listeners[event] ?? []) as Listener<GameEventMap[K]>[];
    arr.push(fn);
    this.listeners[event] = arr as never;
    return () => {
      this.listeners[event] = ((this.listeners[event] ?? []) as Listener<GameEventMap[K]>[]).filter(
        (x) => x !== fn
      ) as never;
    };
  }

  emit<K extends keyof GameEventMap>(event: K, payload: GameEventMap[K]): void {
    const arr = (this.listeners[event] ?? []) as Listener<GameEventMap[K]>[];
    for (const fn of arr) fn(payload);
  }
}

export const gameEvents = new TypedEventBridge();
