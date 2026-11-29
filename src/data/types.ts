export type PokemonType =
  | 'normal'
  | 'fire'
  | 'water'
  | 'grass'
  | 'electric'
  | 'flying'
  | 'bug'
  | 'rock'
  | 'ground'
  | 'poison';

export const TYPE_COLORS: Record<PokemonType, string> = {
  normal: '#A8A77A',
  fire: '#EE8130',
  water: '#6390F0',
  grass: '#7AC74C',
  electric: '#F7D02C',
  flying: '#A98FF3',
  bug: '#A6B91A',
  rock: '#B6A136',
  ground: '#E2BF65',
  poison: '#A33EA1',
};

const EFFECTIVENESS: Partial<Record<PokemonType, Partial<Record<PokemonType, number>>>> = {
  normal: { rock: 0.5 },
  fire: { fire: 0.5, water: 0.5, grass: 2, bug: 2, rock: 0.5 },
  water: { fire: 2, water: 0.5, grass: 0.5, ground: 2, rock: 2 },
  grass: { fire: 0.5, water: 2, grass: 0.5, flying: 0.5, bug: 0.5, ground: 2, rock: 2, poison: 0.5 },
  electric: { water: 2, grass: 0.5, electric: 0.5, flying: 2, ground: 0 },
  flying: { grass: 2, electric: 0.5, bug: 2, rock: 0.5 },
  bug: { fire: 0.5, grass: 2, poison: 0.5, flying: 0.5 },
  rock: { fire: 2, flying: 2, bug: 2, ground: 0.5 },
  ground: { fire: 2, grass: 0.5, electric: 2, flying: 0, bug: 0.5, rock: 2, poison: 2 },
  poison: { grass: 2, ground: 0.5, rock: 0.5, poison: 0.5 },
};

export function getTypeMultiplier(attackType: PokemonType, defenderTypes: PokemonType[]): number {
  let mult = 1;
  for (const defType of defenderTypes) {
    const mod = EFFECTIVENESS[attackType]?.[defType];
    if (mod !== undefined) {
      mult *= mod;
    }
  }
  return mult;
}
