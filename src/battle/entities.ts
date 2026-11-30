import { MoveDef } from '../data/moves';
import { PokemonSpecies } from '../data/pokemon';
import { computeBattleStats, ComputedStats, xpRequiredForLevel } from '../data/stats';

export interface PartyMember {
  species: PokemonSpecies;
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
  facingX: number;
  facingY: number;
  animTime: number;
  hitFlashTimer: number;
  invulnTimer: number;
  dashTimer: number;
  dashCooldown: number;
  dashDirX: number;
  dashDirY: number;
  isCharging: boolean;
  isFlying: boolean;
  // Boss Teleport warp state (Mewtwo & Mew)
  teleportTimer: number;
  teleportTargetX: number;
  teleportTargetY: number;
  teleportMove: MoveDef | null;
  // Active cast windup before a move fires
  castingMove: MoveDef | null;
  castTimer: number;
  castDirX: number;
  castDirY: number;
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

export function createPartyMember(species: PokemonSpecies, level = 5): PartyMember {
  const stats = computeBattleStats(species.dexNumber, level, species.weightKg);
  return {
    species,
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
