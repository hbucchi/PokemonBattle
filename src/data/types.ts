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
  | 'poison'
  | 'fighting'
  | 'psychic'
  | 'ghost'
  | 'ice'
  | 'dragon'
  | 'fairy';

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
  fighting: '#C22E28',
  psychic: '#F95587',
  ghost: '#735797',
  ice: '#96D9D6',
  dragon: '#6F35FC',
  fairy: '#D685AD',
};

const EFFECTIVENESS: Partial<Record<PokemonType, Partial<Record<PokemonType, number>>>> = {
  normal: { rock: 0.5, ghost: 0 },
  fire: { fire: 0.5, water: 0.5, grass: 2, ice: 2, bug: 2, rock: 0.5, dragon: 0.5 },
  water: { fire: 2, water: 0.5, grass: 0.5, ground: 2, rock: 2, dragon: 0.5 },
  grass: { fire: 0.5, water: 2, grass: 0.5, flying: 0.5, bug: 0.5, ground: 2, rock: 2, poison: 0.5, dragon: 0.5 },
  electric: { water: 2, grass: 0.5, electric: 0.5, flying: 2, ground: 0, dragon: 0.5 },
  flying: { grass: 2, fighting: 2, electric: 0.5, bug: 2, rock: 0.5 },
  bug: { fire: 0.5, grass: 2, fighting: 0.5, poison: 0.5, flying: 0.5, psychic: 2, ghost: 0.5, fairy: 0.5 },
  rock: { fire: 2, ice: 2, fighting: 0.5, flying: 2, bug: 2, ground: 0.5 },
  ground: { fire: 2, grass: 0.5, electric: 2, flying: 0, bug: 0.5, rock: 2, poison: 2 },
  poison: { grass: 2, fairy: 2, ground: 0.5, rock: 0.5, poison: 0.5, ghost: 0.5 },
  fighting: { normal: 2, ice: 2, rock: 2, poison: 0.5, flying: 0.5, psychic: 0.5, bug: 0.5, fairy: 0.5, ghost: 0 },
  psychic: { fighting: 2, poison: 2, psychic: 0.5 },
  ghost: { normal: 0, psychic: 2, ghost: 2 },
  ice: { fire: 0.5, water: 0.5, grass: 2, ice: 0.5, ground: 2, flying: 2, dragon: 2 },
  dragon: { dragon: 2, fairy: 0 },
  fairy: { fighting: 2, dragon: 2, fire: 0.5, poison: 0.5 },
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
