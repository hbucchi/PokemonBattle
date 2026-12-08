import { MoveDef, MovePattern } from '../data/moves';
import { PokemonSpecies } from '../data/pokemon';
import { computeBattleStats, ComputedStats, getPokemonStage, PokemonStage, xpRequiredForLevel } from '../data/stats';

export type PokemonGender = 'male' | 'female';

const MALE_ONLY = new Set(['nidoran-m', 'nidorino', 'nidoking', 'hitmonlee', 'hitmonchan', 'tauros']);
const FEMALE_ONLY = new Set(['nidoran-f', 'nidorina', 'nidoqueen', 'chansey', 'kangaskhan', 'jynx']);
const STARTER_MALE_BIAS = new Set([
  'bulbasaur', 'ivysaur', 'venusaur',
  'charmander', 'charmeleon', 'charizard',
  'squirtle', 'wartortle', 'blastoise',
  'eevee', 'vaporeon', 'jolteon', 'flareon',
]);

export function rollPokemonGender(speciesId: string): PokemonGender {
  if (MALE_ONLY.has(speciesId)) return 'male';
  if (FEMALE_ONLY.has(speciesId)) return 'female';
  if (STARTER_MALE_BIAS.has(speciesId)) return Math.random() < 0.875 ? 'male' : 'female';
  return Math.random() < 0.5 ? 'male' : 'female';
}

export interface PartyMember {
  species: PokemonSpecies;
  gender: PokemonGender;
  stage: PokemonStage;
  equippedMoves: [string, string, string, string];
  hp: number;
  mp: number;
  stamina: number;
  flyEnergy: number; // 0..100 for Flying-type Pokémon
  level: number;
  xp: number;
  stats: ComputedStats;
  cooldowns: Record<string, number>;
}

export interface Fighter {
  member: PartyMember;
  isEnemy: boolean;
  x: number;
  y: number;
  z: number; // vertical jump/flight height above ground
  vz: number; // vertical velocity
  vx: number;
  vy: number;
  kbVx: number;
  kbVy: number;
  facingX: number;
  facingY: number;
  animTime: number;
  hitFlashTimer: number;
  invulnTimer: number;
  dashTimer: number;
  dashCooldown: number;
  dashCharges: number;
  dashRegenTimer: number;
  dashDirX: number;
  dashDirY: number;
  isCharging: boolean;
  isFlying: boolean;
  // Boss Teleport warp state (Mewtwo & Mew)
  teleportTimer: number;
  teleportTargetX: number;
  teleportTargetY: number;
  teleportMove: MoveDef | null;
  // Underground Dig ambush state (Onix & Ground-types: 3s underground immune -> 1s cracked floor telegraph -> eruption!)
  digPhase: 'none' | 'underground' | 'telegraph';
  digTimer: number;
  digTargetX: number;
  digTargetY: number;
  digCooldown: number;
  // Active cast windup before a move fires
  castingMove: MoveDef | null;
  castTimer: number;
  castDirX: number;
  castDirY: number;
  // Hold-to-charge Special Attack state (strong moves require minimum hold; getting hit cancels charge & loses spent mana!)
  specialChargeTime: number;
  specialChargePaidEn: number;
  pendingChargeMult: number;
  // Basic melee cooldown
  basicCooldown: number;
  // Enemy AI decision timer
  aiThinkTimer: number;
  aiStrafeDir: number;
}

export interface ActiveAttack {
  id: number;
  move: MoveDef;
  ownerIsEnemy: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  dirX: number;
  dirY: number;
  elapsed: number;
  duration: number;
  distanceTraveled: number;
  hasHit: boolean;
  immuneShown?: boolean;
  isBasicMelee?: boolean;
  chargeMult?: number;
  pattern?: MovePattern;
  initDirX?: number;
  initDirY?: number;
  phaseTimer?: number;
  horizDirX?: number;
  skyFallDelay?: number;
  skyImpacted?: boolean;
  helixPhase?: number;
  helixSign?: number;
  originX?: number;
  originY?: number;
}

export interface PokeballProjectile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  elapsed: number;
  spin: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

export function createPartyMember(
  species: PokemonSpecies,
  level = 5,
  forcedStage?: PokemonStage,
): PartyMember {
  const stage = forcedStage ?? getPokemonStage(level, species.dexNumber);
  const stats = computeBattleStats(species.dexNumber, stage, species.weightKg);
  return {
    species,
    gender: rollPokemonGender(species.id),
    stage,
    equippedMoves: [...species.moves] as [string, string, string, string],
    hp: stats.maxHp,
    mp: stats.maxMp,
    stamina: stats.maxStamina,
    flyEnergy: 100,
    level,
    xp: xpRequiredForLevel(level),
    stats,
    cooldowns: {},
  };
}
