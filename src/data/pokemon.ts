import { computePokemonScale } from './scale';
import { PokemonType } from './types';

export interface PokemonPalette {
  body: string;
  accent: string;
  belly: string;
  eye: string;
  outline: string;
  shape: 'biped' | 'quadruped' | 'bird' | 'rock' | 'serpent';
}

export interface PokemonSpecies {
  id: string;
  dexNumber: number;
  name: string;
  types: PokemonType[];
  heightM: number; // Official Pokédex height in meters
  weightKg: number; // Official Pokédex weight in kg
  widthRatio: number; // Visual width relative to height (e.g. 1.15 for wide quadrupeds)
  maxHp: number;
  maxMp: number;
  mpRegen: number; // MP per second
  attack: number;
  defense: number;
  moveSpeed: number; // pixels/sec
  radius: number; // Computed hitbox radius from official height
  moves: [string, string, string, string];
  palette: PokemonPalette;
}

function defineSpecies(
  spec: Omit<PokemonSpecies, 'radius'>,
): PokemonSpecies {
  const metrics = computePokemonScale(spec.heightM, spec.widthRatio);
  return {
    ...spec,
    radius: metrics.hitboxRadius,
  };
}

export const POKEMON_SPECIES: Record<string, PokemonSpecies> = {
  // #001 Bulbasaur (0.7m, 6.9kg)
  bulbasaur: defineSpecies({
    id: 'bulbasaur',
    dexNumber: 1,
    name: 'Bulbasaur',
    types: ['grass', 'poison'],
    heightM: 0.7,
    weightKg: 6.9,
    widthRatio: 1.12,
    maxHp: 155,
    maxMp: 105,
    mpRegen: 9,
    attack: 54,
    defense: 54,
    moveSpeed: 168,
    moves: ['vine_whip', 'razor_leaf', 'tackle', 'solar_beam'],
    palette: { body: '#4ade80', accent: '#15803d', belly: '#bbf7d0', eye: '#dc2626', outline: '#14532d', shape: 'quadruped' },
  }),

  // #002 Ivysaur (1.0m, 13.0kg)
  ivysaur: defineSpecies({
    id: 'ivysaur',
    dexNumber: 2,
    name: 'Ivysaur',
    types: ['grass', 'poison'],
    heightM: 1.0,
    weightKg: 13.0,
    widthRatio: 1.15,
    maxHp: 185,
    maxMp: 115,
    mpRegen: 9.5,
    attack: 66,
    defense: 66,
    moveSpeed: 166,
    moves: ['vine_whip', 'razor_leaf', 'tackle', 'solar_beam'],
    palette: { body: '#2dd4bf', accent: '#ec4899', belly: '#99f6e4', eye: '#dc2626', outline: '#115e59', shape: 'quadruped' },
  }),

  // #003 Venusaur (2.0m, 100.0kg)
  venusaur: defineSpecies({
    id: 'venusaur',
    dexNumber: 3,
    name: 'Venusaur',
    types: ['grass', 'poison'],
    heightM: 2.0,
    weightKg: 100.0,
    widthRatio: 1.24,
    maxHp: 225,
    maxMp: 130,
    mpRegen: 10,
    attack: 82,
    defense: 82,
    moveSpeed: 158,
    moves: ['vine_whip', 'razor_leaf', 'earthquake', 'solar_beam'],
    palette: { body: '#14b8a6', accent: '#f43f5e', belly: '#99f6e4', eye: '#dc2626', outline: '#134e4a', shape: 'quadruped' },
  }),

  // #004 Charmander (0.6m, 8.5kg)
  charmander: defineSpecies({
    id: 'charmander',
    dexNumber: 4,
    name: 'Charmander',
    types: ['fire'],
    heightM: 0.6,
    weightKg: 8.5,
    widthRatio: 1.0,
    maxHp: 145,
    maxMp: 100,
    mpRegen: 8.5,
    attack: 58,
    defense: 44,
    moveSpeed: 184,
    moves: ['tackle', 'ember', 'fire_spin', 'flamethrower'],
    palette: { body: '#f97316', accent: '#ef4444', belly: '#fde68a', eye: '#0f172a', outline: '#7c2d12', shape: 'biped' },
  }),

  // #005 Charmeleon (1.1m, 19.0kg)
  charmeleon: defineSpecies({
    id: 'charmeleon',
    dexNumber: 5,
    name: 'Charmeleon',
    types: ['fire'],
    heightM: 1.1,
    weightKg: 19.0,
    widthRatio: 1.02,
    maxHp: 178,
    maxMp: 112,
    mpRegen: 9,
    attack: 72,
    defense: 58,
    moveSpeed: 192,
    moves: ['scratch', 'ember', 'fire_spin', 'flamethrower'],
    palette: { body: '#dc2626', accent: '#f97316', belly: '#fde68a', eye: '#0f172a', outline: '#7f1d1d', shape: 'biped' },
  }),

  // #006 Charizard (1.7m, 90.5kg)
  charizard: defineSpecies({
    id: 'charizard',
    dexNumber: 6,
    name: 'Charizard',
    types: ['fire', 'flying'],
    heightM: 1.7,
    weightKg: 90.5,
    widthRatio: 1.24,
    maxHp: 215,
    maxMp: 130,
    mpRegen: 10,
    attack: 88,
    defense: 74,
    moveSpeed: 204,
    moves: ['gust', 'ember', 'fire_spin', 'flamethrower'],
    palette: { body: '#ea580c', accent: '#0d9488', belly: '#fde68a', eye: '#0f172a', outline: '#7c2d12', shape: 'biped' },
  }),

  // #007 Squirtle (0.5m, 9.0kg)
  squirtle: defineSpecies({
    id: 'squirtle',
    dexNumber: 7,
    name: 'Squirtle',
    types: ['water'],
    heightM: 0.5,
    weightKg: 9.0,
    widthRatio: 1.0,
    maxHp: 155,
    maxMp: 100,
    mpRegen: 8.5,
    attack: 52,
    defense: 62,
    moveSpeed: 170,
    moves: ['tackle', 'water_gun', 'water_pulse', 'bubble_beam'],
    palette: { body: '#60a5fa', accent: '#92400e', belly: '#fef3c7', eye: '#0f172a', outline: '#1e3a8a', shape: 'biped' },
  }),

  // #008 Wartortle (1.0m, 22.5kg)
  wartortle: defineSpecies({
    id: 'wartortle',
    dexNumber: 8,
    name: 'Wartortle',
    types: ['water'],
    heightM: 1.0,
    weightKg: 22.5,
    widthRatio: 1.04,
    maxHp: 185,
    maxMp: 112,
    mpRegen: 9,
    attack: 65,
    defense: 78,
    moveSpeed: 175,
    moves: ['tackle', 'water_gun', 'water_pulse', 'bubble_beam'],
    palette: { body: '#3b82f6', accent: '#92400e', belly: '#fef3c7', eye: '#0f172a', outline: '#1e3a8a', shape: 'biped' },
  }),

  // #009 Blastoise (1.6m, 85.5kg)
  blastoise: defineSpecies({
    id: 'blastoise',
    dexNumber: 9,
    name: 'Blastoise',
    types: ['water'],
    heightM: 1.6,
    weightKg: 85.5,
    widthRatio: 1.18,
    maxHp: 225,
    maxMp: 128,
    mpRegen: 9.5,
    attack: 82,
    defense: 96,
    moveSpeed: 164,
    moves: ['tackle', 'water_gun', 'water_pulse', 'bubble_beam'],
    palette: { body: '#2563eb', accent: '#78350f', belly: '#fef3c7', eye: '#0f172a', outline: '#172554', shape: 'biped' },
  }),

  // #016 Pidgey (0.3m, 1.8kg)
  pidgey: defineSpecies({
    id: 'pidgey',
    dexNumber: 16,
    name: 'Pidgey',
    types: ['normal', 'flying'],
    heightM: 0.3,
    weightKg: 1.8,
    widthRatio: 1.0,
    maxHp: 115,
    maxMp: 85,
    mpRegen: 8,
    attack: 46,
    defense: 40,
    moveSpeed: 192,
    moves: ['quick_attack', 'gust', 'tackle', 'gust'],
    palette: { body: '#d6b287', accent: '#92400e', belly: '#fef3c7', eye: '#0f172a', outline: '#451a03', shape: 'bird' },
  }),

  // #019 Rattata (0.3m, 3.5kg)
  rattata: defineSpecies({
    id: 'rattata',
    dexNumber: 19,
    name: 'Rattata',
    types: ['normal'],
    heightM: 0.3,
    weightKg: 3.5,
    widthRatio: 1.08,
    maxHp: 110,
    maxMp: 80,
    mpRegen: 8,
    attack: 52,
    defense: 36,
    moveSpeed: 202,
    moves: ['quick_attack', 'tackle', 'quick_attack', 'tackle'],
    palette: { body: '#a855f7', accent: '#6b21a8', belly: '#f3e8ff', eye: '#dc2626', outline: '#3b0764', shape: 'quadruped' },
  }),

  // #025 Pikachu (0.4m, 6.0kg)
  pikachu: defineSpecies({
    id: 'pikachu',
    dexNumber: 25,
    name: 'Pikachu',
    types: ['electric'],
    heightM: 0.4,
    weightKg: 6.0,
    widthRatio: 1.0,
    maxHp: 132,
    maxMp: 110,
    mpRegen: 10,
    attack: 60,
    defense: 40,
    moveSpeed: 208,
    moves: ['quick_attack', 'thunder_shock', 'shock_wave', 'thunderbolt'],
    palette: { body: '#facc15', accent: '#ef4444', belly: '#fef08a', eye: '#0f172a', outline: '#854d0e', shape: 'biped' },
  }),

  // #074 Geodude (0.4m, 20.0kg)
  geodude: defineSpecies({
    id: 'geodude',
    dexNumber: 74,
    name: 'Geodude',
    types: ['rock', 'ground'],
    heightM: 0.4,
    weightKg: 20.0,
    widthRatio: 1.28,
    maxHp: 160,
    maxMp: 90,
    mpRegen: 7,
    attack: 62,
    defense: 76,
    moveSpeed: 145,
    moves: ['tackle', 'rock_throw', 'earthquake', 'rock_throw'],
    palette: { body: '#a8a29e', accent: '#78716c', belly: '#d6d3d1', eye: '#0f172a', outline: '#292524', shape: 'rock' },
  }),

  // #095 Onix (8.8m, 210.0kg)
  onix: defineSpecies({
    id: 'onix',
    dexNumber: 95,
    name: 'Onix',
    types: ['rock', 'ground'],
    heightM: 8.8,
    weightKg: 210.0,
    widthRatio: 1.05,
    maxHp: 245,
    maxMp: 115,
    mpRegen: 8,
    attack: 66,
    defense: 88,
    moveSpeed: 150,
    moves: ['tackle', 'rock_throw', 'earthquake', 'rock_throw'],
    palette: { body: '#94a3b8', accent: '#475569', belly: '#cbd5e1', eye: '#0f172a', outline: '#1e293b', shape: 'serpent' },
  }),
};
