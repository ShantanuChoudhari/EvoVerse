import { ElementType } from '../types/game';

export const TYPE_COLORS: Record<ElementType, { bg: string; border: string; text: string }> = {
  Fire: { bg: '#e85d35', border: '#9c2d14', text: '#fff' },
  Water: { bg: '#3b8ce2', border: '#1d5699', text: '#fff' },
  Nature: { bg: '#48a84e', border: '#266b2b', text: '#fff' },
  Electric: { bg: '#e8b923', border: '#9a7408', text: '#1f2433' },
  Ice: { bg: '#6bcbe8', border: '#2c829e', text: '#1f2433' },
  Earth: { bg: '#b07e4a', border: '#6b4722', text: '#fff' },
  Wind: { bg: '#6ec4b2', border: '#367d6e', text: '#1f2433' },
  Metal: { bg: '#8a99ad', border: '#4c5766', text: '#fff' },
  Light: { bg: '#f2d96b', border: '#a88c1e', text: '#1f2433' },
  Shadow: { bg: '#6b498c', border: '#3b2452', text: '#fff' },
  Poison: { bg: '#9b4db8', border: '#5e2475', text: '#fff' },
  Psychic: { bg: '#d95b9e', border: '#8a285c', text: '#fff' },
  Dragon: { bg: '#5568d6', border: '#2a378a', text: '#fff' },
  Spirit: { bg: '#59bfa2', border: '#2a7560', text: '#1f2433' },
  Cosmic: { bg: '#5d47b8', border: '#2c1e6b', text: '#fff' },
  Neutral: { bg: '#a3a094', border: '#5e5c54', text: '#1f2433' },
};

const SUPER_EFFECTIVE: Record<ElementType, ElementType[]> = {
  Fire: ['Nature', 'Ice', 'Metal'],
  Water: ['Fire', 'Earth'],
  Nature: ['Water', 'Earth'],
  Electric: ['Water', 'Wind', 'Metal'],
  Ice: ['Nature', 'Wind', 'Earth', 'Dragon'],
  Earth: ['Fire', 'Electric', 'Metal', 'Poison'],
  Wind: ['Nature', 'Spirit'],
  Metal: ['Ice', 'Light', 'Earth'],
  Light: ['Shadow', 'Spirit', 'Poison'],
  Shadow: ['Psychic', 'Light', 'Spirit'],
  Poison: ['Nature', 'Spirit'],
  Psychic: ['Poison', 'Dragon'],
  Dragon: ['Dragon', 'Fire', 'Water'],
  Spirit: ['Psychic', 'Spirit'],
  Cosmic: ['Dragon', 'Cosmic', 'Shadow'],
  Neutral: [],
};

const RESISTED: Record<ElementType, ElementType[]> = {
  Fire: ['Fire', 'Water', 'Earth', 'Dragon'],
  Water: ['Water', 'Nature', 'Dragon'],
  Nature: ['Fire', 'Nature', 'Poison', 'Wind', 'Metal'],
  Electric: ['Nature', 'Electric', 'Earth', 'Dragon'],
  Ice: ['Fire', 'Water', 'Ice', 'Metal'],
  Earth: ['Nature', 'Wind'],
  Wind: ['Electric', 'Metal', 'Earth'],
  Metal: ['Fire', 'Water', 'Electric', 'Metal'],
  Light: ['Light', 'Cosmic'],
  Shadow: ['Shadow', 'Metal'],
  Poison: ['Poison', 'Earth', 'Metal'],
  Psychic: ['Psychic', 'Metal', 'Shadow'],
  Dragon: ['Metal', 'Ice'],
  Spirit: ['Normal' as ElementType, 'Light', 'Shadow'],
  Cosmic: ['Metal', 'Light'],
  Neutral: ['Metal', 'Earth'],
};

export function getTypeEffectiveness(
  moveType: ElementType,
  defenderPrimary: ElementType,
  defenderSecondary?: ElementType
): number {
  let mult = 1;
  for (const defType of [defenderPrimary, defenderSecondary]) {
    if (!defType) continue;
    if (SUPER_EFFECTIVE[moveType]?.includes(defType)) {
      mult *= 2;
    } else if (RESISTED[moveType]?.includes(defType)) {
      mult *= 0.5;
    }
  }
  return mult;
}
