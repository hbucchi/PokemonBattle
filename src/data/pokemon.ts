import { PokemonType } from './types';

export interface PokemonPalette {
  body: string;
  accent: string;
  belly: string;
  eye: string;
  outline: string;
  shape: 'biped' | 'quadruped' | 'bird' | 'rock' | 'serpent';
  tailFlame?: boolean;
  ears?: 'pointed' | 'long' | 'none';
  shell?: boolean;
  bulb?: boolean;
}

export interface PokemonSpecies {
  id: string;
  dexNumber: number;
  name: string;
  types: PokemonType[];
  maxHp: number;
  maxMp: number;
  mpRegen: number; // MP per second
  attack: number;
  defense: number;
  moveSpeed: number; // pixels/sec
  radius: number;
  moves: [string, string, string, string];
  palette: PokemonPalette;
}

export const POKEMON_SPECIES: Record<string, PokemonSpecies> = {
  charmander: {
    id: 'charmander',
    dexNumber: 4,
    name: 'Charmander',
    types: ['fire'],
    maxHp: 145,
    maxMp: 100,
    mpRegen: 8,
    attack: 58,
    defense: 44,
    moveSpeed: 182,
    radius: 16,
    moves: ['tackle', 'ember', 'fire_spin', 'flamethrower'],
    palette: {
      body: '#f97316',
      accent: '#ef4444',
      belly: '#fde68a',
      eye: '#0f172a',
      outline: '#7c2d12',
      shape: 'biped',
      tailFlame: true,
    },
  },
  squirtle: {
    id: 'squirtle',
    dexNumber: 7,
    name: 'Squirtle',
    types: ['water'],
    maxHp: 160,
    maxMp: 100,
    mpRegen: 8.5,
    attack: 52,
    defense: 60,
    moveSpeed: 170,
    radius: 16,
    moves: ['tackle', 'water_gun', 'water_pulse', 'bubble_beam'],
    palette: {
      body: '#60a5fa',
      accent: '#92400e',
      belly: '#fef3c7',
      eye: '#0f172a',
      outline: '#1e3a8a',
      shape: 'biped',
      shell: true,
    },
  },
  bulbasaur: {
    id: 'bulbasaur',
    dexNumber: 1,
    name: 'Bulbasaur',
    types: ['grass', 'poison'],
    maxHp: 165,
    maxMp: 105,
    mpRegen: 9,
    attack: 54,
    defense: 54,
    moveSpeed: 168,
    radius: 17,
    moves: ['vine_whip', 'razor_leaf', 'tackle', 'solar_beam'],
    palette: {
      body: '#4ade80',
      accent: '#15803d',
      belly: '#bbf7d0',
      eye: '#dc2626',
      outline: '#14532d',
      shape: 'quadruped',
      bulb: true,
    },
  },
  pikachu: {
    id: 'pikachu',
    dexNumber: 25,
    name: 'Pikachu',
    types: ['electric'],
    maxHp: 132,
    maxMp: 110,
    mpRegen: 10,
    attack: 60,
    defense: 40,
    moveSpeed: 205,
    radius: 15,
    moves: ['quick_attack', 'thunder_shock', 'shock_wave', 'thunderbolt'],
    palette: {
      body: '#facc15',
      accent: '#ef4444',
      belly: '#fef08a',
      eye: '#0f172a',
      outline: '#854d0e',
      shape: 'biped',
      ears: 'long',
    },
  },
  pidgey: {
    id: 'pidgey',
    dexNumber: 16,
    name: 'Pidgey',
    types: ['normal', 'flying'],
    maxHp: 120,
    maxMp: 85,
    mpRegen: 8,
    attack: 46,
    defense: 40,
    moveSpeed: 190,
    radius: 15,
    moves: ['quick_attack', 'gust', 'tackle', 'gust'],
    palette: {
      body: '#d6b287',
      accent: '#92400e',
      belly: '#fef3c7',
      eye: '#0f172a',
      outline: '#451a03',
      shape: 'bird',
    },
  },
  rattata: {
    id: 'rattata',
    dexNumber: 19,
    name: 'Rattata',
    types: ['normal'],
    maxHp: 115,
    maxMp: 80,
    mpRegen: 8,
    attack: 52,
    defense: 36,
    moveSpeed: 198,
    radius: 14,
    moves: ['quick_attack', 'tackle', 'quick_attack', 'tackle'],
    palette: {
      body: '#a855f7',
      accent: '#6b21a8',
      belly: '#f3e8ff',
      eye: '#dc2626',
      outline: '#3b0764',
      shape: 'quadruped',
      ears: 'pointed',
    },
  },
  geodude: {
    id: 'geodude',
    dexNumber: 74,
    name: 'Geodude',
    types: ['rock', 'ground'],
    maxHp: 160,
    maxMp: 90,
    mpRegen: 7,
    attack: 62,
    defense: 72,
    moveSpeed: 145,
    radius: 17,
    moves: ['tackle', 'rock_throw', 'earthquake', 'rock_throw'],
    palette: {
      body: '#a8a29e',
      accent: '#78716c',
      belly: '#d6d3d1',
      eye: '#0f172a',
      outline: '#292524',
      shape: 'rock',
    },
  },
  onix: {
    id: 'onix',
    dexNumber: 95,
    name: 'Onix',
    types: ['rock', 'ground'],
    maxHp: 230,
    maxMp: 110,
    mpRegen: 8,
    attack: 66,
    defense: 82,
    moveSpeed: 152,
    radius: 22,
    moves: ['tackle', 'rock_throw', 'earthquake', 'rock_throw'],
    palette: {
      body: '#94a3b8',
      accent: '#475569',
      belly: '#cbd5e1',
      eye: '#0f172a',
      outline: '#1e293b',
      shape: 'serpent',
    },
  },
};
