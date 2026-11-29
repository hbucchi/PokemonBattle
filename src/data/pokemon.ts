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
  widthRatio: number; // Visual width relative to height
  maxHp: number;
  maxMp: number;
  mpRegen: number;
  attack: number;
  defense: number;
  moveSpeed: number;
  radius: number;
  moves: [string, string, string, string];
  palette: PokemonPalette;
}

function defineSpecies(spec: Omit<PokemonSpecies, 'radius'>): PokemonSpecies {
  const metrics = computePokemonScale(spec.heightM, spec.widthRatio);
  return { ...spec, radius: metrics.hitboxRadius };
}

export const POKEMON_SPECIES: Record<string, PokemonSpecies> = {
  // #001 Bulbasaur (0.7m, 6.9kg)
  bulbasaur: defineSpecies({
    id: 'bulbasaur', dexNumber: 1, name: 'Bulbasaur', types: ['grass', 'poison'],
    heightM: 0.7, weightKg: 6.9, widthRatio: 1.12, maxHp: 155, maxMp: 105, mpRegen: 9,
    attack: 54, defense: 54, moveSpeed: 168,
    moves: ['vine_whip', 'razor_leaf', 'tackle', 'solar_beam'],
    palette: { body: '#4ade80', accent: '#15803d', belly: '#bbf7d0', eye: '#dc2626', outline: '#14532d', shape: 'quadruped' },
  }),
  // #002 Ivysaur (1.0m, 13.0kg)
  ivysaur: defineSpecies({
    id: 'ivysaur', dexNumber: 2, name: 'Ivysaur', types: ['grass', 'poison'],
    heightM: 1.0, weightKg: 13.0, widthRatio: 1.15, maxHp: 185, maxMp: 115, mpRegen: 9.5,
    attack: 66, defense: 66, moveSpeed: 166,
    moves: ['vine_whip', 'razor_leaf', 'sludge_bomb', 'solar_beam'],
    palette: { body: '#2dd4bf', accent: '#ec4899', belly: '#99f6e4', eye: '#dc2626', outline: '#115e59', shape: 'quadruped' },
  }),
  // #003 Venusaur (2.0m, 100.0kg)
  venusaur: defineSpecies({
    id: 'venusaur', dexNumber: 3, name: 'Venusaur', types: ['grass', 'poison'],
    heightM: 2.0, weightKg: 100.0, widthRatio: 1.24, maxHp: 225, maxMp: 130, mpRegen: 10,
    attack: 82, defense: 82, moveSpeed: 158,
    moves: ['vine_whip', 'razor_leaf', 'earthquake', 'solar_beam'],
    palette: { body: '#14b8a6', accent: '#f43f5e', belly: '#99f6e4', eye: '#dc2626', outline: '#134e4a', shape: 'quadruped' },
  }),
  // #004 Charmander (0.6m, 8.5kg)
  charmander: defineSpecies({
    id: 'charmander', dexNumber: 4, name: 'Charmander', types: ['fire'],
    heightM: 0.6, weightKg: 8.5, widthRatio: 1.0, maxHp: 145, maxMp: 100, mpRegen: 8.5,
    attack: 58, defense: 44, moveSpeed: 184,
    moves: ['tackle', 'ember', 'fire_spin', 'flamethrower'],
    palette: { body: '#f97316', accent: '#ef4444', belly: '#fde68a', eye: '#0f172a', outline: '#7c2d12', shape: 'biped' },
  }),
  // #005 Charmeleon (1.1m, 19.0kg)
  charmeleon: defineSpecies({
    id: 'charmeleon', dexNumber: 5, name: 'Charmeleon', types: ['fire'],
    heightM: 1.1, weightKg: 19.0, widthRatio: 1.02, maxHp: 178, maxMp: 112, mpRegen: 9,
    attack: 72, defense: 58, moveSpeed: 192,
    moves: ['scratch', 'ember', 'fire_spin', 'flamethrower'],
    palette: { body: '#dc2626', accent: '#f97316', belly: '#fde68a', eye: '#0f172a', outline: '#7f1d1d', shape: 'biped' },
  }),
  // #006 Charizard (1.7m, 90.5kg)
  charizard: defineSpecies({
    id: 'charizard', dexNumber: 6, name: 'Charizard', types: ['fire', 'flying'],
    heightM: 1.7, weightKg: 90.5, widthRatio: 1.24, maxHp: 215, maxMp: 130, mpRegen: 10,
    attack: 88, defense: 74, moveSpeed: 204,
    moves: ['wing_attack', 'ember', 'fire_spin', 'flamethrower'],
    palette: { body: '#ea580c', accent: '#0d9488', belly: '#fde68a', eye: '#0f172a', outline: '#7c2d12', shape: 'biped' },
  }),
  // #007 Squirtle (0.5m, 9.0kg)
  squirtle: defineSpecies({
    id: 'squirtle', dexNumber: 7, name: 'Squirtle', types: ['water'],
    heightM: 0.5, weightKg: 9.0, widthRatio: 1.0, maxHp: 155, maxMp: 100, mpRegen: 8.5,
    attack: 52, defense: 62, moveSpeed: 170,
    moves: ['tackle', 'water_gun', 'water_pulse', 'bubble_beam'],
    palette: { body: '#60a5fa', accent: '#92400e', belly: '#fef3c7', eye: '#0f172a', outline: '#1e3a8a', shape: 'biped' },
  }),
  // #008 Wartortle (1.0m, 22.5kg)
  wartortle: defineSpecies({
    id: 'wartortle', dexNumber: 8, name: 'Wartortle', types: ['water'],
    heightM: 1.0, weightKg: 22.5, widthRatio: 1.04, maxHp: 185, maxMp: 112, mpRegen: 9,
    attack: 65, defense: 78, moveSpeed: 175,
    moves: ['tackle', 'water_gun', 'water_pulse', 'bubble_beam'],
    palette: { body: '#3b82f6', accent: '#92400e', belly: '#fef3c7', eye: '#0f172a', outline: '#1e3a8a', shape: 'biped' },
  }),
  // #009 Blastoise (1.6m, 85.5kg)
  blastoise: defineSpecies({
    id: 'blastoise', dexNumber: 9, name: 'Blastoise', types: ['water'],
    heightM: 1.6, weightKg: 85.5, widthRatio: 1.18, maxHp: 225, maxMp: 128, mpRegen: 9.5,
    attack: 82, defense: 96, moveSpeed: 164,
    moves: ['tackle', 'water_gun', 'water_pulse', 'bubble_beam'],
    palette: { body: '#2563eb', accent: '#78350f', belly: '#fef3c7', eye: '#0f172a', outline: '#172554', shape: 'biped' },
  }),
  // #010 Caterpie (0.3m, 2.9kg)
  caterpie: defineSpecies({
    id: 'caterpie', dexNumber: 10, name: 'Caterpie', types: ['bug'],
    heightM: 0.3, weightKg: 2.9, widthRatio: 1.15, maxHp: 112, maxMp: 80, mpRegen: 8,
    attack: 38, defense: 38, moveSpeed: 162,
    moves: ['tackle', 'bug_bite', 'tackle', 'bug_bite'],
    palette: { body: '#84cc16', accent: '#ef4444', belly: '#fef08a', eye: '#0f172a', outline: '#365314', shape: 'quadruped' },
  }),
  // #011 Metapod (0.7m, 9.9kg)
  metapod: defineSpecies({
    id: 'metapod', dexNumber: 11, name: 'Metapod', types: ['bug'],
    heightM: 0.7, weightKg: 9.9, widthRatio: 0.9, maxHp: 145, maxMp: 85, mpRegen: 7.5,
    attack: 34, defense: 68, moveSpeed: 130,
    moves: ['tackle', 'bug_bite', 'tackle', 'bug_bite'],
    palette: { body: '#65a30d', accent: '#365314', belly: '#bef264', eye: '#0f172a', outline: '#1a2e05', shape: 'rock' },
  }),
  // #012 Butterfree (1.1m, 32.0kg)
  butterfree: defineSpecies({
    id: 'butterfree', dexNumber: 12, name: 'Butterfree', types: ['bug', 'flying'],
    heightM: 1.1, weightKg: 32.0, widthRatio: 1.25, maxHp: 168, maxMp: 120, mpRegen: 10,
    attack: 68, defense: 58, moveSpeed: 192,
    moves: ['gust', 'bug_bite', 'poison_sting', 'solar_beam'],
    palette: { body: '#a855f7', accent: '#f8fafc', belly: '#e9d5ff', eye: '#dc2626', outline: '#3b0764', shape: 'bird' },
  }),
  // #013 Weedle (0.3m, 3.2kg)
  weedle: defineSpecies({
    id: 'weedle', dexNumber: 13, name: 'Weedle', types: ['bug', 'poison'],
    heightM: 0.3, weightKg: 3.2, widthRatio: 1.15, maxHp: 108, maxMp: 82, mpRegen: 8,
    attack: 42, defense: 35, moveSpeed: 168,
    moves: ['poison_sting', 'bug_bite', 'tackle', 'poison_sting'],
    palette: { body: '#d97706', accent: '#facc15', belly: '#fde68a', eye: '#0f172a', outline: '#78350f', shape: 'quadruped' },
  }),
  // #014 Kakuna (0.6m, 10.0kg)
  kakuna: defineSpecies({
    id: 'kakuna', dexNumber: 14, name: 'Kakuna', types: ['bug', 'poison'],
    heightM: 0.6, weightKg: 10.0, widthRatio: 0.88, maxHp: 140, maxMp: 85, mpRegen: 7.5,
    attack: 38, defense: 64, moveSpeed: 132,
    moves: ['poison_sting', 'tackle', 'bug_bite', 'poison_sting'],
    palette: { body: '#eab308', accent: '#a16207', belly: '#fef08a', eye: '#0f172a', outline: '#713f12', shape: 'rock' },
  }),
  // #015 Beedrill (1.0m, 29.5kg)
  beedrill: defineSpecies({
    id: 'beedrill', dexNumber: 15, name: 'Beedrill', types: ['bug', 'poison'],
    heightM: 1.0, weightKg: 29.5, widthRatio: 1.12, maxHp: 172, maxMp: 112, mpRegen: 9.5,
    attack: 82, defense: 52, moveSpeed: 204,
    moves: ['bug_bite', 'poison_sting', 'sludge_bomb', 'quick_attack'],
    palette: { body: '#facc15', accent: '#1e293b', belly: '#fef9c3', eye: '#dc2626', outline: '#713f12', shape: 'bird' },
  }),
  // #016 Pidgey (0.3m, 1.8kg)
  pidgey: defineSpecies({
    id: 'pidgey', dexNumber: 16, name: 'Pidgey', types: ['normal', 'flying'],
    heightM: 0.3, weightKg: 1.8, widthRatio: 1.0, maxHp: 115, maxMp: 85, mpRegen: 8,
    attack: 46, defense: 40, moveSpeed: 192,
    moves: ['quick_attack', 'gust', 'tackle', 'wing_attack'],
    palette: { body: '#d6b287', accent: '#92400e', belly: '#fef3c7', eye: '#0f172a', outline: '#451a03', shape: 'bird' },
  }),
  // #017 Pidgeotto (1.1m, 30.0kg)
  pidgeotto: defineSpecies({
    id: 'pidgeotto', dexNumber: 17, name: 'Pidgeotto', types: ['normal', 'flying'],
    heightM: 1.1, weightKg: 30.0, widthRatio: 1.18, maxHp: 168, maxMp: 105, mpRegen: 9,
    attack: 64, defense: 56, moveSpeed: 202,
    moves: ['quick_attack', 'gust', 'wing_attack', 'tackle'],
    palette: { body: '#c29463', accent: '#ef4444', belly: '#fef3c7', eye: '#0f172a', outline: '#451a03', shape: 'bird' },
  }),
  // #018 Pidgeot (1.5m, 39.5kg)
  pidgeot: defineSpecies({
    id: 'pidgeot', dexNumber: 18, name: 'Pidgeot', types: ['normal', 'flying'],
    heightM: 1.5, weightKg: 39.5, widthRatio: 1.24, maxHp: 204, maxMp: 120, mpRegen: 9.5,
    attack: 80, defense: 72, moveSpeed: 218,
    moves: ['quick_attack', 'gust', 'wing_attack', 'hyper_fang'],
    palette: { body: '#b4824d', accent: '#f59e0b', belly: '#fef3c7', eye: '#0f172a', outline: '#451a03', shape: 'bird' },
  }),
  // #019 Rattata (0.3m, 3.5kg)
  rattata: defineSpecies({
    id: 'rattata', dexNumber: 19, name: 'Rattata', types: ['normal'],
    heightM: 0.3, weightKg: 3.5, widthRatio: 1.08, maxHp: 110, maxMp: 80, mpRegen: 8,
    attack: 52, defense: 36, moveSpeed: 202,
    moves: ['quick_attack', 'tackle', 'hyper_fang', 'scratch'],
    palette: { body: '#a855f7', accent: '#6b21a8', belly: '#f3e8ff', eye: '#dc2626', outline: '#3b0764', shape: 'quadruped' },
  }),
  // #020 Raticate (0.7m, 18.5kg)
  raticate: defineSpecies({
    id: 'raticate', dexNumber: 20, name: 'Raticate', types: ['normal'],
    heightM: 0.7, weightKg: 18.5, widthRatio: 1.1, maxHp: 162, maxMp: 98, mpRegen: 9,
    attack: 78, defense: 58, moveSpeed: 210,
    moves: ['quick_attack', 'hyper_fang', 'tackle', 'scratch'],
    palette: { body: '#b47c48', accent: '#78350f', belly: '#fef3c7', eye: '#0f172a', outline: '#451a03', shape: 'quadruped' },
  }),
  // #021 Spearow (0.3m, 2.0kg)
  spearow: defineSpecies({
    id: 'spearow', dexNumber: 21, name: 'Spearow', types: ['normal', 'flying'],
    heightM: 0.3, weightKg: 2.0, widthRatio: 1.05, maxHp: 118, maxMp: 85, mpRegen: 8.5,
    attack: 56, defense: 36, moveSpeed: 200,
    moves: ['quick_attack', 'gust', 'wing_attack', 'tackle'],
    palette: { body: '#9a5b3b', accent: '#ef4444', belly: '#fde68a', eye: '#0f172a', outline: '#451a03', shape: 'bird' },
  }),
  // #022 Fearow (1.2m, 38.0kg)
  fearow: defineSpecies({
    id: 'fearow', dexNumber: 22, name: 'Fearow', types: ['normal', 'flying'],
    heightM: 1.2, weightKg: 38.0, widthRatio: 1.28, maxHp: 182, maxMp: 110, mpRegen: 9.5,
    attack: 84, defense: 62, moveSpeed: 214,
    moves: ['wing_attack', 'gust', 'quick_attack', 'hyper_fang'],
    palette: { body: '#925432', accent: '#dc2626', belly: '#fef3c7', eye: '#0f172a', outline: '#451a03', shape: 'bird' },
  }),
  // #023 Ekans (2.0m, 6.9kg — coiled serpent)
  ekans: defineSpecies({
    id: 'ekans', dexNumber: 23, name: 'Ekans', types: ['poison'],
    heightM: 1.0, weightKg: 6.9, widthRatio: 1.05, maxHp: 138, maxMp: 95, mpRegen: 8.5,
    attack: 60, defense: 46, moveSpeed: 178,
    moves: ['poison_sting', 'hyper_fang', 'sludge_bomb', 'tackle'],
    palette: { body: '#9333ea', accent: '#facc15', belly: '#fde047', eye: '#facc15', outline: '#3b0764', shape: 'serpent' },
  }),
  // #024 Arbok (3.5m, 65.0kg — coiled giant cobra)
  arbok: defineSpecies({
    id: 'arbok', dexNumber: 24, name: 'Arbok', types: ['poison'],
    heightM: 3.5, weightKg: 65.0, widthRatio: 1.05, maxHp: 188, maxMp: 116, mpRegen: 9,
    attack: 84, defense: 68, moveSpeed: 186,
    moves: ['poison_sting', 'sludge_bomb', 'hyper_fang', 'earthquake'],
    palette: { body: '#7e22ce', accent: '#ef4444', belly: '#fde047', eye: '#facc15', outline: '#3b0764', shape: 'serpent' },
  }),
  // #025 Pikachu (0.4m, 6.0kg)
  pikachu: defineSpecies({
    id: 'pikachu', dexNumber: 25, name: 'Pikachu', types: ['electric'],
    heightM: 0.4, weightKg: 6.0, widthRatio: 1.0, maxHp: 132, maxMp: 110, mpRegen: 10,
    attack: 60, defense: 40, moveSpeed: 208,
    moves: ['quick_attack', 'thunder_shock', 'shock_wave', 'thunderbolt'],
    palette: { body: '#facc15', accent: '#ef4444', belly: '#fef08a', eye: '#0f172a', outline: '#854d0e', shape: 'biped' },
  }),
  // #026 Raichu (0.8m, 30.0kg)
  raichu: defineSpecies({
    id: 'raichu', dexNumber: 26, name: 'Raichu', types: ['electric'],
    heightM: 0.8, weightKg: 30.0, widthRatio: 1.08, maxHp: 178, maxMp: 128, mpRegen: 10.5,
    attack: 86, defense: 62, moveSpeed: 218,
    moves: ['quick_attack', 'thunder_shock', 'shock_wave', 'thunderbolt'],
    palette: { body: '#f59e0b', accent: '#facc15', belly: '#fef3c7', eye: '#0f172a', outline: '#78350f', shape: 'biped' },
  }),
  // #027 Sandshrew (0.6m, 12.0kg)
  sandshrew: defineSpecies({
    id: 'sandshrew', dexNumber: 27, name: 'Sandshrew', types: ['ground'],
    heightM: 0.6, weightKg: 12.0, widthRatio: 1.04, maxHp: 152, maxMp: 95, mpRegen: 8.5,
    attack: 70, defense: 76, moveSpeed: 168,
    moves: ['sand_slash', 'tackle', 'rock_throw', 'earthquake'],
    palette: { body: '#eab308', accent: '#a16207', belly: '#fef9c3', eye: '#0f172a', outline: '#713f12', shape: 'biped' },
  }),
  // #028 Sandslash (1.0m, 29.5kg)
  sandslash: defineSpecies({
    id: 'sandslash', dexNumber: 28, name: 'Sandslash', types: ['ground'],
    heightM: 1.0, weightKg: 29.5, widthRatio: 1.1, maxHp: 192, maxMp: 112, mpRegen: 9,
    attack: 92, defense: 96, moveSpeed: 184,
    moves: ['sand_slash', 'quick_attack', 'rock_throw', 'earthquake'],
    palette: { body: '#ca8a04', accent: '#92400e', belly: '#fef08a', eye: '#0f172a', outline: '#713f12', shape: 'biped' },
  }),
  // #029 Nidoran♀ (0.4m, 7.0kg)
  'nidoran-f': defineSpecies({
    id: 'nidoran-f', dexNumber: 29, name: 'Nidoran♀', types: ['poison'],
    heightM: 0.4, weightKg: 7.0, widthRatio: 1.06, maxHp: 145, maxMp: 95, mpRegen: 8.5,
    attack: 52, defense: 54, moveSpeed: 174,
    moves: ['scratch', 'poison_sting', 'tackle', 'sludge_bomb'],
    palette: { body: '#93c5fd', accent: '#3b82f6', belly: '#eff6ff', eye: '#dc2626', outline: '#1e3a8a', shape: 'quadruped' },
  }),
  // #030 Nidorina (0.8m, 20.0kg)
  nidorina: defineSpecies({
    id: 'nidorina', dexNumber: 30, name: 'Nidorina', types: ['poison'],
    heightM: 0.8, weightKg: 20.0, widthRatio: 1.12, maxHp: 182, maxMp: 108, mpRegen: 9,
    attack: 68, defense: 70, moveSpeed: 178,
    moves: ['scratch', 'poison_sting', 'hyper_fang', 'sludge_bomb'],
    palette: { body: '#60a5fa', accent: '#1d4ed8', belly: '#dbeafe', eye: '#dc2626', outline: '#1e3a8a', shape: 'quadruped' },
  }),
  // #074 Geodude (0.4m, 20.0kg)
  geodude: defineSpecies({
    id: 'geodude', dexNumber: 74, name: 'Geodude', types: ['rock', 'ground'],
    heightM: 0.4, weightKg: 20.0, widthRatio: 1.28, maxHp: 160, maxMp: 90, mpRegen: 7,
    attack: 62, defense: 76, moveSpeed: 145,
    moves: ['tackle', 'rock_throw', 'earthquake', 'rock_throw'],
    palette: { body: '#a8a29e', accent: '#78716c', belly: '#d6d3d1', eye: '#0f172a', outline: '#292524', shape: 'rock' },
  }),
  // #095 Onix (8.8m, 210.0kg)
  onix: defineSpecies({
    id: 'onix', dexNumber: 95, name: 'Onix', types: ['rock', 'ground'],
    heightM: 8.8, weightKg: 210.0, widthRatio: 1.05, maxHp: 245, maxMp: 115, mpRegen: 8,
    attack: 66, defense: 88, moveSpeed: 150,
    moves: ['tackle', 'rock_throw', 'earthquake', 'rock_throw'],
    palette: { body: '#94a3b8', accent: '#475569', belly: '#cbd5e1', eye: '#0f172a', outline: '#1e293b', shape: 'serpent' },
  }),
};

export const ALL_SPECIES_SORTED: PokemonSpecies[] = Object.values(POKEMON_SPECIES).sort(
  (a, b) => a.dexNumber - b.dexNumber,
);
