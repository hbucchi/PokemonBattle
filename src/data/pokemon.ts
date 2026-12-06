import { GEN1_EXTENDED_SPECIES } from './gen1Extended';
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
    moves: ['vine_whip', 'razor_leaf', 'petal_dance', 'solar_beam'],
    palette: { body: '#14b8a6', accent: '#f43f5e', belly: '#99f6e4', eye: '#dc2626', outline: '#134e4a', shape: 'quadruped' },
  }),
  // #004 Charmander (0.6m, 8.5kg)
  charmander: defineSpecies({
    id: 'charmander', dexNumber: 4, name: 'Charmander', types: ['fire'],
    heightM: 0.6, weightKg: 8.5, widthRatio: 1.0, maxHp: 145, maxMp: 100, mpRegen: 8.5,
    attack: 58, defense: 44, moveSpeed: 184,
    moves: ['scratch', 'ember', 'fire_spin', 'flamethrower'],
    palette: { body: '#f97316', accent: '#ef4444', belly: '#fde68a', eye: '#0f172a', outline: '#7c2d12', shape: 'biped' },
  }),
  // #005 Charmeleon (1.1m, 19.0kg)
  charmeleon: defineSpecies({
    id: 'charmeleon', dexNumber: 5, name: 'Charmeleon', types: ['fire'],
    heightM: 1.1, weightKg: 19.0, widthRatio: 1.02, maxHp: 178, maxMp: 112, mpRegen: 9,
    attack: 72, defense: 58, moveSpeed: 192,
    moves: ['slash', 'ember', 'fire_spin', 'flamethrower'],
    palette: { body: '#dc2626', accent: '#f97316', belly: '#fde68a', eye: '#0f172a', outline: '#7f1d1d', shape: 'biped' },
  }),
  // #006 Charizard (1.7m, 90.5kg)
  charizard: defineSpecies({
    id: 'charizard', dexNumber: 6, name: 'Charizard', types: ['fire', 'flying'],
    heightM: 1.7, weightKg: 90.5, widthRatio: 1.24, maxHp: 215, maxMp: 130, mpRegen: 10,
    attack: 88, defense: 74, moveSpeed: 204,
    moves: ['wing_attack', 'flamethrower', 'fire_blast', 'sky_attack'],
    palette: { body: '#ea580c', accent: '#0d9488', belly: '#fde68a', eye: '#0f172a', outline: '#7c2d12', shape: 'biped' },
  }),
  // #007 Squirtle (0.5m, 9.0kg)
  squirtle: defineSpecies({
    id: 'squirtle', dexNumber: 7, name: 'Squirtle', types: ['water'],
    heightM: 0.5, weightKg: 9.0, widthRatio: 1.0, maxHp: 155, maxMp: 100, mpRegen: 8.5,
    attack: 52, defense: 62, moveSpeed: 170,
    moves: ['tackle', 'bubble', 'water_gun', 'bubble_beam'],
    palette: { body: '#60a5fa', accent: '#92400e', belly: '#fef3c7', eye: '#0f172a', outline: '#1e3a8a', shape: 'biped' },
  }),
  // #008 Wartortle (1.0m, 22.5kg)
  wartortle: defineSpecies({
    id: 'wartortle', dexNumber: 8, name: 'Wartortle', types: ['water'],
    heightM: 1.0, weightKg: 22.5, widthRatio: 1.04, maxHp: 185, maxMp: 112, mpRegen: 9,
    attack: 65, defense: 78, moveSpeed: 175,
    moves: ['bite', 'water_gun', 'water_pulse', 'bubble_beam'],
    palette: { body: '#3b82f6', accent: '#92400e', belly: '#fef3c7', eye: '#0f172a', outline: '#1e3a8a', shape: 'biped' },
  }),
  // #009 Blastoise (1.6m, 85.5kg)
  blastoise: defineSpecies({
    id: 'blastoise', dexNumber: 9, name: 'Blastoise', types: ['water'],
    heightM: 1.6, weightKg: 85.5, widthRatio: 1.18, maxHp: 225, maxMp: 128, mpRegen: 9.5,
    attack: 82, defense: 96, moveSpeed: 164,
    moves: ['skull_bash', 'bubble_beam', 'surf', 'hydro_pump'],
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
  // #031 Nidoqueen (1.3m, 60.0kg)
  nidoqueen: defineSpecies({
    id: 'nidoqueen', dexNumber: 31, name: 'Nidoqueen', types: ['poison', 'ground'],
    heightM: 1.3, weightKg: 60.0, widthRatio: 1.15, maxHp: 224, maxMp: 122, mpRegen: 9.5,
    attack: 88, defense: 90, moveSpeed: 174,
    moves: ['sand_slash', 'poison_sting', 'sludge_bomb', 'earthquake'],
    palette: { body: '#3b82f6', accent: '#1d4ed8', belly: '#fef3c7', eye: '#0f172a', outline: '#172554', shape: 'biped' },
  }),
  // #032 Nidoran♂ (0.5m, 9.0kg)
  'nidoran-m': defineSpecies({
    id: 'nidoran-m', dexNumber: 32, name: 'Nidoran♂', types: ['poison'],
    heightM: 0.5, weightKg: 9.0, widthRatio: 1.06, maxHp: 140, maxMp: 95, mpRegen: 8.5,
    attack: 58, defense: 48, moveSpeed: 178,
    moves: ['tackle', 'poison_sting', 'quick_attack', 'sludge_bomb'],
    palette: { body: '#a855f7', accent: '#7e22ce', belly: '#f3e8ff', eye: '#dc2626', outline: '#3b0764', shape: 'quadruped' },
  }),
  // #033 Nidorino (0.9m, 19.5kg)
  nidorino: defineSpecies({
    id: 'nidorino', dexNumber: 33, name: 'Nidorino', types: ['poison'],
    heightM: 0.9, weightKg: 19.5, widthRatio: 1.12, maxHp: 178, maxMp: 108, mpRegen: 9,
    attack: 74, defense: 62, moveSpeed: 184,
    moves: ['tackle', 'poison_sting', 'hyper_fang', 'sludge_bomb'],
    palette: { body: '#9333ea', accent: '#6b21a8', belly: '#f3e8ff', eye: '#dc2626', outline: '#3b0764', shape: 'quadruped' },
  }),
  // #034 Nidoking (1.4m, 62.0kg)
  nidoking: defineSpecies({
    id: 'nidoking', dexNumber: 34, name: 'Nidoking', types: ['poison', 'ground'],
    heightM: 1.4, weightKg: 62.0, widthRatio: 1.16, maxHp: 218, maxMp: 124, mpRegen: 9.5,
    attack: 96, defense: 80, moveSpeed: 184,
    moves: ['sand_slash', 'poison_sting', 'sludge_bomb', 'earthquake'],
    palette: { body: '#7e22ce', accent: '#581c87', belly: '#e9d5ff', eye: '#0f172a', outline: '#3b0764', shape: 'biped' },
  }),
  // #035 Clefairy (0.6m, 7.5kg)
  clefairy: defineSpecies({
    id: 'clefairy', dexNumber: 35, name: 'Clefairy', types: ['fairy'],
    heightM: 0.6, weightKg: 7.5, widthRatio: 1.04, maxHp: 168, maxMp: 115, mpRegen: 9.5,
    attack: 56, defense: 58, moveSpeed: 164,
    moves: ['tackle', 'moonblast', 'dazzling_gleam', 'confusion'],
    palette: { body: '#f9a8d4', accent: '#ec4899', belly: '#fdf2f8', eye: '#0f172a', outline: '#831843', shape: 'biped' },
  }),
  // #036 Clefable (1.3m, 40.0kg)
  clefable: defineSpecies({
    id: 'clefable', dexNumber: 36, name: 'Clefable', types: ['fairy'],
    heightM: 1.3, weightKg: 40.0, widthRatio: 1.1, maxHp: 218, maxMp: 132, mpRegen: 10,
    attack: 78, defense: 80, moveSpeed: 170,
    moves: ['moonblast', 'dazzling_gleam', 'psybeam', 'flamethrower'],
    palette: { body: '#f472b6', accent: '#db2777', belly: '#fdf2f8', eye: '#0f172a', outline: '#831843', shape: 'biped' },
  }),
  // #037 Vulpix (0.6m, 9.9kg)
  vulpix: defineSpecies({
    id: 'vulpix', dexNumber: 37, name: 'Vulpix', types: ['fire'],
    heightM: 0.6, weightKg: 9.9, widthRatio: 1.12, maxHp: 142, maxMp: 108, mpRegen: 9,
    attack: 56, defense: 50, moveSpeed: 192,
    moves: ['quick_attack', 'ember', 'fire_spin', 'flamethrower'],
    palette: { body: '#ea580c', accent: '#f97316', belly: '#fde68a', eye: '#0f172a', outline: '#7c2d12', shape: 'quadruped' },
  }),
  // #038 Ninetales (1.1m, 19.9kg)
  ninetales: defineSpecies({
    id: 'ninetales', dexNumber: 38, name: 'Ninetales', types: ['fire'],
    heightM: 1.1, weightKg: 19.9, widthRatio: 1.2, maxHp: 192, maxMp: 130, mpRegen: 10.5,
    attack: 82, defense: 78, moveSpeed: 212,
    moves: ['quick_attack', 'ember', 'fire_spin', 'flamethrower'],
    palette: { body: '#fde68a', accent: '#f97316', belly: '#fef9c3', eye: '#dc2626', outline: '#92400e', shape: 'quadruped' },
  }),
  // #039 Jigglypuff (0.5m, 5.5kg)
  jigglypuff: defineSpecies({
    id: 'jigglypuff', dexNumber: 39, name: 'Jigglypuff', types: ['normal', 'fairy'],
    heightM: 0.5, weightKg: 5.5, widthRatio: 1.0, maxHp: 195, maxMp: 105, mpRegen: 9,
    attack: 50, defense: 40, moveSpeed: 156,
    moves: ['tackle', 'moonblast', 'dazzling_gleam', 'quick_attack'],
    palette: { body: '#fbcfe8', accent: '#f472b6', belly: '#fdf2f8', eye: '#14b8a6', outline: '#831843', shape: 'biped' },
  }),
  // #040 Wigglytuff (1.0m, 12.0kg)
  wigglytuff: defineSpecies({
    id: 'wigglytuff', dexNumber: 40, name: 'Wigglytuff', types: ['normal', 'fairy'],
    heightM: 1.0, weightKg: 12.0, widthRatio: 1.04, maxHp: 245, maxMp: 122, mpRegen: 9.5,
    attack: 74, defense: 58, moveSpeed: 164,
    moves: ['tackle', 'moonblast', 'dazzling_gleam', 'hyper_fang'],
    palette: { body: '#f9a8d4', accent: '#ec4899', belly: '#ffffff', eye: '#14b8a6', outline: '#831843', shape: 'biped' },
  }),
  // #041 Zubat (0.8m, 7.5kg)
  zubat: defineSpecies({
    id: 'zubat', dexNumber: 41, name: 'Zubat', types: ['poison', 'flying'],
    heightM: 0.8, weightKg: 7.5, widthRatio: 1.24, maxHp: 132, maxMp: 95, mpRegen: 9,
    attack: 52, defense: 44, moveSpeed: 198,
    moves: ['wing_attack', 'poison_sting', 'gust', 'sludge_bomb'],
    palette: { body: '#6366f1', accent: '#a855f7', belly: '#c7d2fe', eye: '#0f172a', outline: '#312e81', shape: 'bird' },
  }),
  // #042 Golbat (1.6m, 55.0kg)
  golbat: defineSpecies({
    id: 'golbat', dexNumber: 42, name: 'Golbat', types: ['poison', 'flying'],
    heightM: 1.6, weightKg: 55.0, widthRatio: 1.26, maxHp: 192, maxMp: 118, mpRegen: 9.5,
    attack: 82, defense: 72, moveSpeed: 210,
    moves: ['wing_attack', 'poison_sting', 'hyper_fang', 'sludge_bomb'],
    palette: { body: '#4f46e5', accent: '#9333ea', belly: '#c7d2fe', eye: '#0f172a', outline: '#1e1b4b', shape: 'bird' },
  }),
  // #043 Oddish (0.5m, 5.4kg)
  oddish: defineSpecies({
    id: 'oddish', dexNumber: 43, name: 'Oddish', types: ['grass', 'poison'],
    heightM: 0.5, weightKg: 5.4, widthRatio: 0.96, maxHp: 142, maxMp: 102, mpRegen: 9,
    attack: 58, defense: 56, moveSpeed: 158,
    moves: ['razor_leaf', 'poison_sting', 'vine_whip', 'sludge_bomb'],
    palette: { body: '#3b82f6', accent: '#22c55e', belly: '#93c5fd', eye: '#dc2626', outline: '#1e3a8a', shape: 'biped' },
  }),
  // #044 Gloom (0.8m, 8.6kg)
  gloom: defineSpecies({
    id: 'gloom', dexNumber: 44, name: 'Gloom', types: ['grass', 'poison'],
    heightM: 0.8, weightKg: 8.6, widthRatio: 1.05, maxHp: 172, maxMp: 115, mpRegen: 9.5,
    attack: 72, defense: 70, moveSpeed: 156,
    moves: ['razor_leaf', 'sludge_bomb', 'vine_whip', 'solar_beam'],
    palette: { body: '#2563eb', accent: '#b91c1c', belly: '#93c5fd', eye: '#0f172a', outline: '#1e3a8a', shape: 'biped' },
  }),
  // #045 Vileplume (1.2m, 18.6kg)
  vileplume: defineSpecies({
    id: 'vileplume', dexNumber: 45, name: 'Vileplume', types: ['grass', 'poison'],
    heightM: 1.2, weightKg: 18.6, widthRatio: 1.18, maxHp: 205, maxMp: 130, mpRegen: 10,
    attack: 88, defense: 86, moveSpeed: 158,
    moves: ['razor_leaf', 'sludge_bomb', 'vine_whip', 'solar_beam'],
    palette: { body: '#dc2626', accent: '#2563eb', belly: '#fecaca', eye: '#dc2626', outline: '#7f1d1d', shape: 'biped' },
  }),
  // #046 Paras (0.3m, 5.4kg)
  paras: defineSpecies({
    id: 'paras', dexNumber: 46, name: 'Paras', types: ['bug', 'grass'],
    heightM: 0.3, weightKg: 5.4, widthRatio: 1.14, maxHp: 128, maxMp: 90, mpRegen: 8.5,
    attack: 62, defense: 56, moveSpeed: 154,
    moves: ['scratch', 'bug_bite', 'razor_leaf', 'vine_whip'],
    palette: { body: '#f97316', accent: '#ef4444', belly: '#fde68a', eye: '#0f172a', outline: '#7c2d12', shape: 'quadruped' },
  }),
  // #047 Parasect (1.0m, 29.5kg)
  parasect: defineSpecies({
    id: 'parasect', dexNumber: 47, name: 'Parasect', types: ['bug', 'grass'],
    heightM: 1.0, weightKg: 29.5, widthRatio: 1.2, maxHp: 178, maxMp: 108, mpRegen: 9,
    attack: 86, defense: 80, moveSpeed: 156,
    moves: ['sand_slash', 'bug_bite', 'razor_leaf', 'solar_beam'],
    palette: { body: '#ef4444', accent: '#f59e0b', belly: '#fde68a', eye: '#ffffff', outline: '#7f1d1d', shape: 'quadruped' },
  }),
  // #048 Venonat (1.0m, 30.0kg)
  venonat: defineSpecies({
    id: 'venonat', dexNumber: 48, name: 'Venonat', types: ['bug', 'poison'],
    heightM: 1.0, weightKg: 30.0, widthRatio: 1.0, maxHp: 162, maxMp: 104, mpRegen: 9,
    attack: 58, defense: 54, moveSpeed: 168,
    moves: ['bug_bite', 'poison_sting', 'confusion', 'sludge_bomb'],
    palette: { body: '#7e22ce', accent: '#dc2626', belly: '#d8b4fe', eye: '#dc2626', outline: '#3b0764', shape: 'biped' },
  }),
  // #049 Venomoth (1.5m, 12.5kg)
  venomoth: defineSpecies({
    id: 'venomoth', dexNumber: 49, name: 'Venomoth', types: ['bug', 'poison'],
    heightM: 1.5, weightKg: 12.5, widthRatio: 1.24, maxHp: 185, maxMp: 126, mpRegen: 10,
    attack: 82, defense: 68, moveSpeed: 204,
    moves: ['gust', 'poison_sting', 'sludge_bomb', 'psybeam'],
    palette: { body: '#c084fc', accent: '#7e22ce', belly: '#f3e8ff', eye: '#0f172a', outline: '#3b0764', shape: 'bird' },
  }),
  // #050 Diglett (0.2m, 0.8kg)
  diglett: defineSpecies({
    id: 'diglett', dexNumber: 50, name: 'Diglett', types: ['ground'],
    heightM: 0.2, weightKg: 0.8, widthRatio: 1.0, maxHp: 105, maxMp: 90, mpRegen: 9,
    attack: 58, defense: 36, moveSpeed: 214,
    moves: ['scratch', 'sand_slash', 'rock_throw', 'earthquake'],
    palette: { body: '#92400e', accent: '#ec4899', belly: '#d6b287', eye: '#0f172a', outline: '#451a03', shape: 'rock' },
  }),
  // #051 Dugtrio (0.7m, 33.3kg)
  dugtrio: defineSpecies({
    id: 'dugtrio', dexNumber: 51, name: 'Dugtrio', types: ['ground'],
    heightM: 0.7, weightKg: 33.3, widthRatio: 1.24, maxHp: 152, maxMp: 112, mpRegen: 9.5,
    attack: 88, defense: 58, moveSpeed: 226,
    moves: ['sand_slash', 'quick_attack', 'rock_throw', 'earthquake'],
    palette: { body: '#78350f', accent: '#ec4899', belly: '#d6b287', eye: '#0f172a', outline: '#451a03', shape: 'rock' },
  }),
  // #052 Meowth (0.4m, 4.2kg)
  meowth: defineSpecies({
    id: 'meowth', dexNumber: 52, name: 'Meowth', types: ['normal'],
    heightM: 0.4, weightKg: 4.2, widthRatio: 1.0, maxHp: 134, maxMp: 95, mpRegen: 9,
    attack: 54, defense: 44, moveSpeed: 208,
    moves: ['scratch', 'quick_attack', 'hyper_fang', 'tackle'],
    palette: { body: '#fef3c7', accent: '#d97706', belly: '#ffffff', eye: '#0f172a', outline: '#78350f', shape: 'biped' },
  }),
  // #053 Persian (1.0m, 32.0kg)
  persian: defineSpecies({
    id: 'persian', dexNumber: 53, name: 'Persian', types: ['normal'],
    heightM: 1.0, weightKg: 32.0, widthRatio: 1.2, maxHp: 178, maxMp: 112, mpRegen: 9.5,
    attack: 78, defense: 64, moveSpeed: 224,
    moves: ['scratch', 'quick_attack', 'hyper_fang', 'tackle'],
    palette: { body: '#fde68a', accent: '#dc2626', belly: '#fef9c3', eye: '#0f172a', outline: '#78350f', shape: 'quadruped' },
  }),
  // #054 Psyduck (0.8m, 19.6kg)
  psyduck: defineSpecies({
    id: 'psyduck', dexNumber: 54, name: 'Psyduck', types: ['water'],
    heightM: 0.8, weightKg: 19.6, widthRatio: 1.0, maxHp: 158, maxMp: 112, mpRegen: 9.5,
    attack: 62, defense: 54, moveSpeed: 168,
    moves: ['scratch', 'water_gun', 'confusion', 'water_pulse'],
    palette: { body: '#facc15', accent: '#fef3c7', belly: '#fef08a', eye: '#0f172a', outline: '#854d0e', shape: 'biped' },
  }),
  // #055 Golduck (1.7m, 76.6kg)
  golduck: defineSpecies({
    id: 'golduck', dexNumber: 55, name: 'Golduck', types: ['water'],
    heightM: 1.7, weightKg: 76.6, widthRatio: 1.08, maxHp: 204, maxMp: 130, mpRegen: 10,
    attack: 88, defense: 78, moveSpeed: 196,
    moves: ['water_gun', 'psybeam', 'water_pulse', 'bubble_beam'],
    palette: { body: '#2563eb', accent: '#ef4444', belly: '#93c5fd', eye: '#0f172a', outline: '#172554', shape: 'biped' },
  }),
  // #056 Mankey (0.5m, 28.0kg)
  mankey: defineSpecies({
    id: 'mankey', dexNumber: 56, name: 'Mankey', types: ['fighting'],
    heightM: 0.5, weightKg: 28.0, widthRatio: 1.08, maxHp: 140, maxMp: 95, mpRegen: 9,
    attack: 74, defense: 44, moveSpeed: 196,
    moves: ['karate_chop', 'cross_chop', 'quick_attack', 'scratch'],
    palette: { body: '#e7e5e4', accent: '#92400e', belly: '#f5f5f4', eye: '#0f172a', outline: '#451a03', shape: 'biped' },
  }),
  // #057 Primeape (1.0m, 32.0kg)
  primeape: defineSpecies({
    id: 'primeape', dexNumber: 57, name: 'Primeape', types: ['fighting'],
    heightM: 1.0, weightKg: 32.0, widthRatio: 1.12, maxHp: 184, maxMp: 112, mpRegen: 9.5,
    attack: 96, defense: 66, moveSpeed: 212,
    moves: ['karate_chop', 'cross_chop', 'quick_attack', 'earthquake'],
    palette: { body: '#e7e5e4', accent: '#78350f', belly: '#f5f5f4', eye: '#0f172a', outline: '#451a03', shape: 'biped' },
  }),
  // #058 Growlithe (0.7m, 19.0kg)
  growlithe: defineSpecies({
    id: 'growlithe', dexNumber: 58, name: 'Growlithe', types: ['fire'],
    heightM: 0.7, weightKg: 19.0, widthRatio: 1.12, maxHp: 158, maxMp: 105, mpRegen: 9,
    attack: 68, defense: 52, moveSpeed: 190,
    moves: ['tackle', 'ember', 'fire_spin', 'flamethrower'],
    palette: { body: '#f97316', accent: '#1e293b', belly: '#fef3c7', eye: '#0f172a', outline: '#7c2d12', shape: 'quadruped' },
  }),
  // #059 Arcanine (1.9m, 155.0kg)
  arcanine: defineSpecies({
    id: 'arcanine', dexNumber: 59, name: 'Arcanine', types: ['fire'],
    heightM: 1.9, weightKg: 155.0, widthRatio: 1.24, maxHp: 228, maxMp: 132, mpRegen: 10,
    attack: 100, defense: 82, moveSpeed: 218,
    moves: ['quick_attack', 'ember', 'fire_spin', 'flamethrower'],
    palette: { body: '#ea580c', accent: '#1e293b', belly: '#fef3c7', eye: '#0f172a', outline: '#7c2d12', shape: 'quadruped' },
  }),
  // #060 Poliwag (0.6m, 12.4kg)
  poliwag: defineSpecies({
    id: 'poliwag', dexNumber: 60, name: 'Poliwag', types: ['water'],
    heightM: 0.6, weightKg: 12.4, widthRatio: 1.04, maxHp: 138, maxMp: 100, mpRegen: 9,
    attack: 52, defense: 48, moveSpeed: 198,
    moves: ['tackle', 'water_gun', 'water_pulse', 'bubble_beam'],
    palette: { body: '#3b82f6', accent: '#1e3a8a', belly: '#ffffff', eye: '#0f172a', outline: '#172554', shape: 'biped' },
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
  ...GEN1_EXTENDED_SPECIES,
};

import { MOVES } from './moves';

const FALLBACK_RANGED_SPECIAL_BY_TYPE: Record<string, string> = {
  fire: 'ember',
  water: 'water_gun',
  grass: 'absorb',
  electric: 'thundershock',
  ice: 'ice_beam',
  psychic: 'confusion',
  ghost: 'night_shade',
  poison: 'acid',
  dragon: 'dragon_rage',
  fairy: 'moonblast',
  flying: 'gust',
  bug: 'acid',
  rock: 'swift',
  ground: 'swift',
  fighting: 'sonic_boom',
  normal: 'swift',
};

const isRangedSpecial = (id: string): boolean => {
  const mv = MOVES[id];
  return Boolean(
    mv &&
      mv.category === 'special' &&
      mv.archetype !== 'melee' &&
      mv.archetype !== 'dash' &&
      mv.archetype !== 'teleport',
  );
};

// Guarantee ALL 151 Pokémon start with a Physical attack in Slot 0 AND a type-matched Ranged (distance) Special attack in Slot 1!
for (const sp of Object.values(POKEMON_SPECIES)) {
  const m = [...sp.moves] as [string, string, string, string];
  const preferredType =
    sp.types.find((t) => t !== 'normal') ?? sp.types[0] ?? 'normal';
  const fallbackSpec = FALLBACK_RANGED_SPECIAL_BY_TYPE[preferredType] ?? 'swift';
  const validFallback = isRangedSpecial(fallbackSpec) ? fallbackSpec : 'swift';

  // Strip off-type Fire moves from non-Fire / non-Dragon Pokémon
  if (!sp.types.includes('fire') && !sp.types.includes('dragon')) {
    for (let i = 0; i < 4; i++) {
      if (MOVES[m[i]]?.type === 'fire') {
        m[i] = validFallback;
      }
    }
  }

  // 1. Slot 0: Physical attack
  if (MOVES[m[0]]?.category !== 'physical') {
    const pIdx = m.findIndex((id) => MOVES[id]?.category === 'physical');
    if (pIdx > 0) {
      const tmp = m[0];
      m[0] = m[pIdx];
      m[pIdx] = tmp;
    } else {
      m[0] = 'tackle';
    }
  }

  // 2. Slot 1: Type-matched Ranged (distance) Special attack (unlocked from Lv.1!)
  const slot1MatchesType =
    isRangedSpecial(m[1]) &&
    (sp.types.includes(MOVES[m[1]].type) || MOVES[m[1]].type === 'normal');
  if (!slot1MatchesType) {
    // Prefer an existing type-matched ranged special from slots 2-3 (lowest power first)
    const specCandidates = [2, 3]
      .filter(
        (idx) =>
          isRangedSpecial(m[idx]) &&
          (sp.types.includes(MOVES[m[idx]].type) || MOVES[m[idx]].type === 'normal'),
      )
      .sort((a, b) => (MOVES[m[a]]?.power ?? 999) - (MOVES[m[b]]?.power ?? 999));

    if (specCandidates.length > 0 && (MOVES[m[specCandidates[0]]]?.power ?? 999) <= 85) {
      const sIdx = specCandidates[0];
      const tmp = m[1];
      m[1] = m[sIdx];
      m[sIdx] = tmp;
    } else {
      m[1] = validFallback;
    }
  }

  sp.moves = m;
}

export const ALL_SPECIES_SORTED: PokemonSpecies[] = Object.values(POKEMON_SPECIES).sort(
  (a, b) => a.dexNumber - b.dexNumber,
);
