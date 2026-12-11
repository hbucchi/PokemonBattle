import { GEN1_ALL_MOVES } from './gen1MovesCatalog';
import { PokemonType } from './types';

export type MoveArchetype = 'melee' | 'dash' | 'projectile' | 'beam' | 'cone' | 'aoe' | 'teleport';
export type MovePattern =
  | 'cross4'
  | 'cone_horiz'
  | 'homing_30'
  | 'sky_drop'
  | 'single_blast'
  | 'twin_helix'
  | 'nova_ring'
  | 'guided_barrage'
  | 'area_eruption'
  | 'spiral_vortex';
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

/**
 * Level thresholds for moves (Slot 0 basic physical/starter move is always Lv.1
 * so every Pokémon has at least 1 move available; stronger moves unlock as the
 * Pokémon levels up!).
 */
const MOVE_UNLOCK_LEVELS: Record<string, number> = {
  // Lv.5 early / starter moves (including Abra's Teleport!)
  teleport: 5,
  poison_sting: 5,
  lick: 5,
  peck: 5,
  // Lv.6–9 first elemental / secondary attacks
  thundershock: 6,
  gust: 6,
  confusion: 6,
  bug_bite: 6,
  bubble: 6,
  ember: 7,
  water_gun: 7,
  vine_whip: 7,
  low_kick: 7,
  absorb: 7,
  rock_throw: 8,
  quick_attack: 8,
  acid: 8,
  karate_chop: 8,
  smog: 8,
  wrap: 9,
  bind: 9,
  fury_attack: 10,
  double_kick: 10,
  // Mid-tier moves (Lv.12–24)
  water_pulse: 12,
  sonic_boom: 12,
  bite: 14,
  hyper_fang: 14,
  pin_missile: 15,
  shock_wave: 16,
  sand_slash: 16,
  wing_attack: 16,
  headbutt: 16,
  swift: 16,
  dragon_rage: 16,
  night_shade: 16,
  clamp: 16,
  mega_drain: 18,
  psybeam: 18,
  bubblebeam: 18,
  bubble_beam: 18,
  razor_leaf: 18,
  aurora_beam: 18,
  dig: 20,
  fire_spin: 22,
  super_fang: 22,
  take_down: 22,
  body_slam: 24,
  slash: 24,
  sludge_bomb: 24,
  fire_punch: 24,
  ice_punch: 24,
  thunder_punch: 24,
  // High-tier moves (Lv.26–32)
  shadow_ball: 26,
  thunderbolt: 26,
  rock_slide: 26,
  drill_peck: 26,
  tri_attack: 26,
  dazzling_gleam: 26,
  waterfall: 26,
  crabhammer: 28,
  skull_bash: 28,
  petal_dance: 28,
  double_edge: 28,
  ice_beam: 28,
  surf: 28,
  moonblast: 28,
  cross_chop: 28,
  psychic: 30,
  flamethrower: 31,
  // Ultimate / Huge moves (Lv.34–42)
  self_destruct: 34,
  earthquake: 36,
  fire_blast: 38,
  hydro_pump: 38,
  solar_beam: 38,
  thunder: 38,
  blizzard: 38,
  guillotine: 38,
  horn_drill: 38,
  explosion: 40,
  sky_attack: 40,
  fissure: 40,
  hyper_beam: 42,
};

export function getMoveUnlockLevel(moveId: string, slotIndex: number): number {
  // Slot 0 (Physical) and Slot 1 (Ranged Special) are always unlocked from Lv.1!
  if (slotIndex === 0 || slotIndex === 1) return 1;
  if (MOVE_UNLOCK_LEVELS[moveId] !== undefined) {
    return MOVE_UNLOCK_LEVELS[moveId];
  }
  const move = MOVES[moveId];
  if (!move) return 1;
  if (move.sizeTier === 'huge' || move.power >= 105) return 38;
  if (move.sizeTier === 'large' || move.power >= 80) return 26;
  if (move.power >= 60) return 18;
  if (move.archetype === 'beam' || move.archetype === 'cone' || move.archetype === 'aoe') return 16;
  if (move.power >= 45) return 12;
  return 8;
}

export function isMoveUnlocked(moveId: string, slotIndex: number, level: number): boolean {
  return level >= getMoveUnlockLevel(moveId, slotIndex);
}

const UNIVERSAL_NORMAL_MOVES = [
  'tackle',
  'scratch',
  'quick_attack',
  'headbutt',
  'swift',
  'take_down',
  'body_slam',
  'slash',
  'double_edge',
  'hyper_beam',
];

export interface LearnableMoveEntry {
  moveId: string;
  move: MoveDef;
  unlockLevel: number;
}

/**
 * Returns all moves a Pokémon species can learn as it levels up:
 * - Its 4 signature moves (slot 0 always unlocked at Lv.1)
 * - All catalog moves matching any of its types (excluding boss-only Teleport unless native)
 * - Core universal Normal-type moves
 * Sorted by unlock level ascending.
 */
export function getLearnableMovesForSpecies(
  speciesMoves: readonly string[],
  speciesTypes: readonly PokemonType[],
): LearnableMoveEntry[] {
  const bestLevel = new Map<string, number>();

  const register = (moveId: string, unlockLv: number) => {
    if (!MOVES[moveId]) return;
    const prev = bestLevel.get(moveId);
    if (prev === undefined || unlockLv < prev) {
      bestLevel.set(moveId, unlockLv);
    }
  };

  // 1. Signature moves
  speciesMoves.forEach((id, idx) => {
    register(id, getMoveUnlockLevel(id, idx));
  });

  // 2. All moves matching the species' types
  const nativeHasTeleport = speciesMoves.includes('teleport');
  const typeSet = new Set<PokemonType>(speciesTypes);
  for (const [id, def] of Object.entries(MOVES)) {
    if (id === 'teleport' && !nativeHasTeleport) continue;
    if (typeSet.has(def.type)) {
      register(id, getMoveUnlockLevel(id, 1));
    }
  }

  // 3. Universal Normal moves
  for (const id of UNIVERSAL_NORMAL_MOVES) {
    register(id, getMoveUnlockLevel(id, 1));
  }

  const entries: LearnableMoveEntry[] = [];
  for (const [moveId, unlockLevel] of bestLevel.entries()) {
    const move = MOVES[moveId];
    if (move) entries.push({ moveId, move, unlockLevel });
  }

  entries.sort((a, b) => a.unlockLevel - b.unlockLevel || a.move.name.localeCompare(b.move.name));
  return entries;
}

export function getUnlockedMovesForSpecies(
  speciesMoves: readonly string[],
  speciesTypes: readonly PokemonType[],
  level: number,
): LearnableMoveEntry[] {
  return getLearnableMovesForSpecies(speciesMoves, speciesTypes).filter((e) => level >= e.unlockLevel);
}

export function getNewlyUnlockedMoves(
  speciesMoves: readonly string[],
  speciesTypes: readonly PokemonType[],
  oldLevel: number,
  newLevel: number,
): LearnableMoveEntry[] {
  if (newLevel <= oldLevel) return [];
  return getLearnableMovesForSpecies(speciesMoves, speciesTypes).filter(
    (e) => e.unlockLevel > oldLevel && e.unlockLevel <= newLevel,
  );
}

// Simple single directional blasts for starting & early-game ranged moves (power <= 50)
const SINGLE_BLAST_MOVES = new Set([
  'ember',
  'water_gun',
  'bubble',
  'gust',
  'absorb',
  'thundershock',
  'thunder_shock',
  'confusion',
  'poison_sting',
  'acid',
  'smog',
  'sonic_boom',
  'night_shade',
  'psywave',
]);

// Mid-tier moves: crisp twin-helix & expanding cross/cone patterns
const TWIN_HELIX_MOVES = new Set([
  'psybeam',
  'aurora_beam',
  'bubblebeam',
  'bubble_beam',
  'razor_leaf',
  'twineedle',
  'water_pulse',
  'sludge',
]);

const NOVA_RING_MOVES = new Set([
  'shock_wave',
  'dazzling_gleam',
  'petal_dance',
  'explosion',
  'selfdestruct',
]);

const CROSS4_MOVES = new Set([
  'whirlpool',
  'pin_missile',
]);

const CONE_HORIZ_MOVES = new Set([
  'tri_attack',
  'razor_wind',
  'sand_attack',
  'flamethrower',
]);

// High-tier guided homing blasts (single & multi-missile guided barrages!)
const HOMING_30_MOVES = new Set([
  'mega_drain',
  'magical_leaf',
  'ice_beam',
  'dragon_rage',
]);

const GUIDED_BARRAGE_MOVES = new Set([
  'shadow_ball',
  'moonblast',
  'swift',
  'psychic',
  'hyper_beam',
  'solar_beam',
]);

// High-tier area-damage multi-zone ground eruptions!
const AREA_ERUPTION_MOVES = new Set([
  'earthquake',
  'fire_blast',
  'sludge_bomb',
  'surf',
  'blizzard',
  'fissure',
]);

// High-tier swirling spiral vortex barrages!
const SPIRAL_VORTEX_MOVES = new Set([
  'fire_spin',
  'hydro_pump',
  'thunderbolt',
  'hurricane',
  'dragon_breath',
]);

const SKY_DROP_MOVES = new Set([
  'rock_slide',
  'rock_throw',
  'thunder',
  'sky_attack',
]);

export function getMoveSpecialPattern(move: MoveDef): MovePattern | null {
  if (SINGLE_BLAST_MOVES.has(move.id)) return 'single_blast';
  if (GUIDED_BARRAGE_MOVES.has(move.id)) return 'guided_barrage';
  if (AREA_ERUPTION_MOVES.has(move.id)) return 'area_eruption';
  if (SPIRAL_VORTEX_MOVES.has(move.id)) return 'spiral_vortex';
  if (TWIN_HELIX_MOVES.has(move.id)) return 'twin_helix';
  if (NOVA_RING_MOVES.has(move.id)) return 'nova_ring';
  if (CROSS4_MOVES.has(move.id)) return 'cross4';
  if (CONE_HORIZ_MOVES.has(move.id)) return 'cone_horiz';
  if (HOMING_30_MOVES.has(move.id)) return 'homing_30';
  if (SKY_DROP_MOVES.has(move.id)) return 'sky_drop';
  if (move.archetype === 'projectile' || move.archetype === 'beam' || move.archetype === 'cone') {
    if (move.power <= 50) return 'single_blast';
    if (move.power >= 95) return 'guided_barrage';
    if (move.power >= 80) return 'spiral_vortex';
    return 'homing_30';
  }
  return null;
}
