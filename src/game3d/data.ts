export type PokemonType = 'grass' | 'poison' | 'fire' | 'normal';
export type SpeciesId = 'bulbasaur' | 'charmander';
export type MoveArchetype = 'melee' | 'projectile' | 'dash' | 'aoe' | 'beam' | 'cone';

export interface MoveDef {
  id: string;
  name: string;
  type: PokemonType;
  archetype: MoveArchetype;
  power: number;
  mpCost: number;
  cooldown: number;
  range: number;
  speed: number;
  radius: number;
  duration: number;
  knockback: number;
  color: string;
  coreColor: string;
  icon: string;
  description: string;
}

export interface SpeciesDef {
  id: SpeciesId;
  dexNumber: number;
  name: string;
  types: PokemonType[];
  maxHp: number;
  maxMp: number;
  mpRegen: number;
  attack: number;
  defense: number;
  moveSpeed: number;
  jumpForce: number;
  radius: number;
  height: number;
  accentColor: string;
  avatarEmoji: string;
  moves: [string, string, string, string];
}

export const MOVES: Record<string, MoveDef> = {
  // Basic 0-MP strike (builds MP)
  basic_strike: {
    id: 'basic_strike',
    name: 'Quick Strike',
    type: 'normal',
    archetype: 'melee',
    power: 24,
    mpCost: 0,
    cooldown: 0.42,
    range: 4.4,
    speed: 0,
    radius: 2.3,
    duration: 0.22,
    knockback: 7,
    color: '#ffffff',
    coreColor: '#fef08a',
    icon: '💥',
    description: 'Fast close-range hit (+14 MP on hit)',
  },

  // Bulbasaur moves
  vine_whip: {
    id: 'vine_whip',
    name: 'Vine Whip',
    type: 'grass',
    archetype: 'melee',
    power: 48,
    mpCost: 14,
    cooldown: 1.1,
    range: 7.5,
    speed: 0,
    radius: 2.6,
    duration: 0.28,
    knockback: 11,
    color: '#22c55e',
    coreColor: '#bbf7d0',
    icon: '🌿',
    description: 'Twin extending vines lash forward',
  },
  razor_leaf: {
    id: 'razor_leaf',
    name: 'Razor Leaf',
    type: 'grass',
    archetype: 'projectile',
    power: 42,
    mpCost: 18,
    cooldown: 1.3,
    range: 34,
    speed: 32,
    radius: 1.3,
    duration: 1.3,
    knockback: 8,
    color: '#4ade80',
    coreColor: '#ecfccb',
    icon: '🍃',
    description: 'Volley of 3 spinning razor leaves',
  },
  tackle: {
    id: 'tackle',
    name: 'Power Tackle',
    type: 'normal',
    archetype: 'dash',
    power: 56,
    mpCost: 22,
    cooldown: 2.2,
    range: 14,
    speed: 34,
    radius: 2.4,
    duration: 0.38,
    knockback: 16,
    color: '#f8fafc',
    coreColor: '#fde047',
    icon: '💨',
    description: 'Armored high-speed shoulder charge',
  },
  solar_beam: {
    id: 'solar_beam',
    name: 'Solar Beam',
    type: 'grass',
    archetype: 'beam',
    power: 105,
    mpCost: 48,
    cooldown: 5.5,
    range: 36,
    speed: 0,
    radius: 2.2,
    duration: 0.85,
    knockback: 20,
    color: '#a3e635',
    coreColor: '#fef9c3',
    icon: '☀️',
    description: 'Massive radiant beam of solar energy',
  },

  // Charmander moves
  scratch: {
    id: 'scratch',
    name: 'Flame Claw',
    type: 'normal',
    archetype: 'melee',
    power: 44,
    mpCost: 12,
    cooldown: 0.9,
    range: 5.2,
    speed: 0,
    radius: 2.5,
    duration: 0.24,
    knockback: 10,
    color: '#fb923c',
    coreColor: '#fff7ed',
    icon: '🔥',
    description: 'Fierce glowing claw swipe',
  },
  ember: {
    id: 'ember',
    name: 'Ember',
    type: 'fire',
    archetype: 'projectile',
    power: 46,
    mpCost: 16,
    cooldown: 1.0,
    range: 36,
    speed: 34,
    radius: 1.25,
    duration: 1.35,
    knockback: 9,
    color: '#f97316',
    coreColor: '#fef08a',
    icon: '☄️',
    description: 'Blazing fireball hurled at target',
  },
  fire_spin: {
    id: 'fire_spin',
    name: 'Fire Spin',
    type: 'fire',
    archetype: 'aoe',
    power: 62,
    mpCost: 28,
    cooldown: 3.0,
    range: 0,
    speed: 0,
    radius: 7.5,
    duration: 0.7,
    knockback: 16,
    color: '#ef4444',
    coreColor: '#fde047',
    icon: '🌀',
    description: 'Swirling vortex of flames around self',
  },
  flamethrower: {
    id: 'flamethrower',
    name: 'Flamethrower',
    type: 'fire',
    archetype: 'cone',
    power: 92,
    mpCost: 44,
    cooldown: 4.5,
    range: 19,
    speed: 0,
    radius: 4.2,
    duration: 0.75,
    knockback: 15,
    color: '#f97316',
    coreColor: '#fef9c3',
    icon: '🐉',
    description: 'Roaring jet of intense fire',
  },
};

export const SPECIES: Record<SpeciesId, SpeciesDef> = {
  bulbasaur: {
    id: 'bulbasaur',
    dexNumber: 1,
    name: 'Bulbasaur',
    types: ['grass', 'poison'],
    maxHp: 155,
    maxMp: 105,
    mpRegen: 9.5,
    attack: 54,
    defense: 54,
    moveSpeed: 12.2,
    jumpForce: 13.5,
    radius: 1.35,
    height: 1.8,
    accentColor: '#22c55e',
    avatarEmoji: '🌿',
    moves: ['vine_whip', 'razor_leaf', 'tackle', 'solar_beam'],
  },
  charmander: {
    id: 'charmander',
    dexNumber: 4,
    name: 'Charmander',
    types: ['fire'],
    maxHp: 145,
    maxMp: 100,
    mpRegen: 9.0,
    attack: 58,
    defense: 46,
    moveSpeed: 13.2,
    jumpForce: 14.5,
    radius: 1.25,
    height: 2.1,
    accentColor: '#f97316',
    avatarEmoji: '🔥',
    moves: ['scratch', 'ember', 'fire_spin', 'flamethrower'],
  },
};

// Gen-3 inspired type effectiveness (slightly toned for fun 1v1 arena pacing)
export function getTypeMultiplier(moveType: PokemonType, defenderTypes: PokemonType[]): number {
  let mult = 1;
  for (const dt of defenderTypes) {
    if (moveType === 'fire' && dt === 'grass') mult *= 1.5; // Super effective (1.5x so Charmander doesn't 1-shot Bulbasaur)
    if (moveType === 'grass' && dt === 'fire') mult *= 0.7; // Not very effective
    if (moveType === 'grass' && dt === 'grass') mult *= 0.7;
    if (moveType === 'fire' && dt === 'fire') mult *= 0.7;
  }
  return mult;
}
