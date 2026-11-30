import { GEN1_ALL_MOVES } from './gen1MovesCatalog';
import { PokemonType } from './types';

export type MoveArchetype = 'melee' | 'dash' | 'projectile' | 'beam' | 'cone' | 'aoe' | 'teleport';
export type MoveCategory = 'physical' | 'special';
export type MoveSizeTier = 'small' | 'medium' | 'large' | 'huge';
export type MoveVfxStyle =
  | 'claw'
  | 'fist'
  | 'fang'
  | 'fire'
  | 'fire_blast'
  | 'water'
  | 'ice'
  | 'electric'
  | 'thunder_sky'
  | 'grass'
  | 'rock'
  | 'psychic'
  | 'ghost'
  | 'poison'
  | 'wind'
  | 'hyper'
  | 'explosion';

export interface MoveDef {
  id: string;
  name: string;
  type: PokemonType;
  category: MoveCategory;
  archetype: MoveArchetype;
  sizeTier: MoveSizeTier;
  vfxStyle: MoveVfxStyle;
  power: number;
  mpCost: number;
  cooldown: number;
  castTime: number;
  range: number;
  speed: number;
  radius: number;
  duration: number;
  knockback: number;
  coneAngle?: number; // half-angle in radians for 'cone' moves
  color: string;
  coreColor: string;
  sfxId: string;
  description: string;
}

const EXTRA_MOVES: Record<string, MoveDef> = {
  water_pulse: {
    id: 'water_pulse',
    name: 'Water Pulse',
    type: 'water',
    category: 'special',
    archetype: 'aoe',
    sizeTier: 'medium',
    vfxStyle: 'water',
    power: 65,
    mpCost: 26,
    cooldown: 1.8,
    castTime: 0.14,
    range: 0,
    speed: 0,
    radius: 86,
    duration: 0.36,
    knockback: 220,
    color: '#60a5fa',
    coreColor: '#eff6ff',
    sfxId: 'aoe_burst',
    description: 'Sends a pulsing wave of water outward.',
  },
  shock_wave: {
    id: 'shock_wave',
    name: 'Shock Wave',
    type: 'electric',
    category: 'special',
    archetype: 'aoe',
    sizeTier: 'medium',
    vfxStyle: 'electric',
    power: 68,
    mpCost: 18,
    cooldown: 1.9,
    castTime: 0.14,
    range: 0,
    speed: 0,
    radius: 88,
    duration: 0.34,
    knockback: 210,
    color: '#fde047',
    coreColor: '#ffffff',
    sfxId: 'electric_cast',
    description: 'Discharges an electric ring around the user.',
  },
  bug_bite: {
    id: 'bug_bite',
    name: 'Bug Bite',
    type: 'bug',
    category: 'physical',
    archetype: 'dash',
    sizeTier: 'medium',
    vfxStyle: 'fang',
    power: 55,
    mpCost: 10,
    cooldown: 0.85,
    castTime: 0.06,
    range: 145,
    speed: 480,
    radius: 24,
    duration: 0.22,
    knockback: 150,
    color: '#a3e635',
    coreColor: '#ecfccb',
    sfxId: 'dash_tackle',
    description: 'Lunges forward with sharp mandibles.',
  },
  sludge_bomb: {
    id: 'sludge_bomb',
    name: 'Sludge Bomb',
    type: 'poison',
    category: 'special',
    archetype: 'aoe',
    sizeTier: 'large',
    vfxStyle: 'poison',
    power: 85,
    mpCost: 24,
    cooldown: 2.2,
    castTime: 0.16,
    range: 0,
    speed: 0,
    radius: 106,
    duration: 0.38,
    knockback: 220,
    color: '#9333ea',
    coreColor: '#e9d5ff',
    sfxId: 'aoe_burst',
    description: 'Detonates a toxic burst of sludge.',
  },
  sand_slash: {
    id: 'sand_slash',
    name: 'Sand Slash',
    type: 'ground',
    category: 'physical',
    archetype: 'melee',
    sizeTier: 'medium',
    vfxStyle: 'claw',
    power: 66,
    mpCost: 14,
    cooldown: 0.75,
    castTime: 0.06,
    range: 64,
    speed: 0,
    radius: 30,
    duration: 0.2,
    knockback: 170,
    color: '#eab308',
    coreColor: '#fef9c3',
    sfxId: 'melee_slash',
    description: 'Slashes rapidly with hardened claws.',
  },
  moonblast: {
    id: 'moonblast',
    name: 'Moonblast',
    type: 'fairy',
    category: 'special',
    archetype: 'projectile',
    sizeTier: 'large',
    vfxStyle: 'psychic',
    power: 88,
    mpCost: 22,
    cooldown: 1.4,
    castTime: 0.14,
    range: 380,
    speed: 380,
    radius: 19,
    duration: 1.0,
    knockback: 185,
    color: '#f472b6',
    coreColor: '#fdf2f8',
    sfxId: 'water_cast',
    description: 'Fires a large luminous orb of lunar energy.',
  },
  dazzling_gleam: {
    id: 'dazzling_gleam',
    name: 'Dazzling Gleam',
    type: 'fairy',
    category: 'special',
    archetype: 'aoe',
    sizeTier: 'large',
    vfxStyle: 'psychic',
    power: 80,
    mpCost: 22,
    cooldown: 2.1,
    castTime: 0.14,
    range: 0,
    speed: 0,
    radius: 104,
    duration: 0.36,
    knockback: 210,
    color: '#f9a8d4',
    coreColor: '#ffffff',
    sfxId: 'aoe_burst',
    description: 'Emits a wide dazzling flash of fairy light.',
  },
  cross_chop: {
    id: 'cross_chop',
    name: 'Cross Chop',
    type: 'fighting',
    category: 'physical',
    archetype: 'dash',
    sizeTier: 'large',
    vfxStyle: 'fist',
    power: 92,
    mpCost: 22,
    cooldown: 1.4,
    castTime: 0.08,
    range: 175,
    speed: 560,
    radius: 30,
    duration: 0.24,
    knockback: 250,
    color: '#dc2626',
    coreColor: '#fee2e2',
    sfxId: 'dash_tackle',
    description: 'Explosive dashing double-chop strike.',
  },
  shadow_ball: {
    id: 'shadow_ball',
    name: 'Shadow Ball',
    type: 'ghost',
    category: 'special',
    archetype: 'projectile',
    sizeTier: 'large',
    vfxStyle: 'ghost',
    power: 84,
    mpCost: 22,
    cooldown: 1.25,
    castTime: 0.12,
    range: 380,
    speed: 390,
    radius: 19,
    duration: 1.0,
    knockback: 185,
    color: '#7e22ce',
    coreColor: '#e9d5ff',
    sfxId: 'aoe_burst',
    description: 'Hurls a shadowy orb of ghostly energy.',
  },
  teleport: {
    id: 'teleport',
    name: 'Teleport',
    type: 'psychic',
    category: 'special',
    archetype: 'teleport',
    sizeTier: 'large',
    vfxStyle: 'psychic',
    power: 92,
    mpCost: 28,
    cooldown: 2.2,
    castTime: 0.08,
    range: 360,
    speed: 0,
    radius: 82,
    duration: 0.34,
    knockback: 220,
    color: '#c084fc',
    coreColor: '#f5d0fe',
    sfxId: 'switch_pokemon',
    description: 'Boss Warp: vanishes in psychic light, reappears beside the foe, and strikes!',
  },
};

export const MOVES: Record<string, MoveDef> = {
  ...GEN1_ALL_MOVES,
  ...EXTRA_MOVES,
};
