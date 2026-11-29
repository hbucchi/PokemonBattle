import { MoveDef } from '../data/moves';
import { PokemonSpecies } from '../data/pokemon';

export interface PartyMember {
  species: PokemonSpecies;
  hp: number;
  mp: number;
  level: number;
  cooldowns: Record<string, number>;
}

export interface Fighter {
  member: PartyMember;
  isEnemy: boolean;
  x: number;
  y: number;
  z: number; // vertical jump height above ground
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

export function createPartyMember(species: PokemonSpecies, level = 12): PartyMember {
  const scale = 1 + (level - 10) * 0.04;
  return {
    species,
    hp: Math.round(species.maxHp * scale),
    mp: species.maxMp,
    level,
    cooldowns: {},
  };
}
