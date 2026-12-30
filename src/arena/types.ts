import { MoveDef, MovePattern } from '../data/moves';
import { PokemonSpecies } from '../data/pokemon';
import { ComputedStats } from '../data/stats';

export type GameMode = 'quick' | 'gauntlet';
export type BattleFormat = '1v1' | '3v3';
export type ArenaId = 'meadow' | 'forest' | 'gym' | 'lakeside';
export type NinjaArtKind = 'clone' | 'illusion' | 'trap';

export interface ArenaObstacle {
  id: number;
  kind: 'tree' | 'bush' | 'lake' | 'block' | 'fence';
  spriteId: string;
  x: number;
  y: number;
  rx: number;
  ry: number;
  blocksMovement: boolean;
  blocksProjectiles: boolean;
}

export interface ArenaDef {
  id: ArenaId;
  name: string;
  subtitle: string;
  theme: 'grass' | 'forest' | 'gym' | 'lakeside';
  floorSprite: string;
  radius: number;
  outerColors: [string, string, string];
  fallbackFloorColor: string;
  rimOuterColor: string;
  rimInnerColor: string;
  lineColor: string;
  accentColor: string;
  buildObstacles: (cx: number, cy: number, radius: number) => ArenaObstacle[];
}

import { AiPersonalityId } from './aiPersonalities';

export interface TeamMemberState {
  species: PokemonSpecies;
  stats: ComputedStats;
  hp: number;
  maxHp: number;
  mp: number;
  maxMp: number;
  cooldowns: [number, number, number, number];
  fainted: boolean;
  aiPersonality: AiPersonalityId;
}

import { FighterAnimState } from '../sprites/pmdSprites';

export interface Fighter {
  side: 'player' | 'enemy';
  team: TeamMemberState[];
  activeIndex: number;
  selectedSpecialSlot: number; // 1..3
  x: number;
  y: number;
  z: number;
  vz: number;
  vx: number;
  vy: number;
  kbVx: number;
  kbVy: number;
  facingX: number;
  facingY: number;
  animTime: number;
  animState: FighterAnimState;
  animStateTime: number;
  hurtTimer: number;
  isMoving: boolean;
  isChargingEnergy: boolean;
  specialChargeTimer: number;
  specialChargeSlot: number | null;
  specialChargeRequired: number;
  specialAutoChannel: boolean;
  specialFullBurstDone: boolean;
  hitFlashTimer: number;
  invulnTimer: number;
  castTimer: number;
  castDuration: number;
  castMove: MoveDef | null;
  castDirX: number;
  castDirY: number;
  castFired: boolean;
  castChargeMult: number;
  dashTimer: number;
  dashDirX: number;
  dashDirY: number;
  dashCharges: number;
  maxDashCharges: number;
  dashRechargeTimer: number;
  dashRechargeSec: number;
  canTeleportDash: boolean;
  powerScale: number;
  ninjaArt: NinjaArtKind;
  ninjaArtCooldown: number;
  confusedTimer: number;
  snaredTimer: number;
  switchCooldown: number;
  superGauge: number; // 0..100
  awakenedTimer: number; // #17 Synergy Burst
  fatigueTimer: number;
  witchParryTimer: number; // #13 Witch Time stance
  witchSlowTimer: number; // #13 Victim slow-mo
  mirrorCoatTimer: number; // #14 Full Counter barrier
  primedElement: PokemonSpecies['types'][number] | null; // #19 Elemental Reaction
  primedTimer: number;
  desperationActive: boolean; // #20 <30% HP Blaze/Torrent/Overgrow
  superPoseTimer: number;
  afterimages: Array<{
    x: number;
    y: number;
    alpha: number;
    facingX: number;
    facingY: number;
    animState?: FighterAnimState;
    animStateTime?: number;
  }>;
}

export type AttackTier = 1 | 2 | 3 | 4;

export interface ActiveAttack {
  id: number;
  owner: 'player' | 'enemy';
  move: MoveDef;
  tier: AttackTier;
  pattern?: MovePattern;
  x: number;
  y: number;
  originX: number;
  originY: number;
  vx: number;
  vy: number;
  dirX: number;
  dirY: number;
  baseDirX?: number;
  baseDirY?: number;
  radius: number;
  length: number;
  elapsed: number;
  duration: number;
  chargeMult?: number;
  powerScale?: number;
  skyFallDelay?: number;
  phaseTimer?: number;
  helixSign?: number;
  spiralAngle?: number;
  spiralRadius?: number;
  isDecoy?: boolean;
  hasHit: boolean;
  hitTickTimer: number;
  trail?: Array<{ x: number; y: number }>;
  attackerAttack: number;
  attackerSpAttack: number;
  attackerTypes: PokemonSpecies['types'];
  critChance: number;
}

export interface ShadowClone {
  id: number;
  owner: 'player' | 'enemy';
  species: PokemonSpecies;
  x: number;
  y: number;
  facingX: number;
  facingY: number;
  orbitAngle: number;
  life: number;
  maxLife: number;
  shootTimer: number;
  hp: number;
  isIllusion: boolean;
}

export interface ArenaTrap {
  id: number;
  owner: 'player' | 'enemy';
  x: number;
  y: number;
  radius: number;
  color: string;
  coreColor: string;
  moveType: PokemonSpecies['types'][number];
  power: number;
  armTimer: number;
  life: number;
  maxLife: number;
  attackerStats: ComputedStats;
  attackerTypes: PokemonSpecies['types'];
}

export interface WarpEffect {
  x: number;
  y: number;
  elapsed: number;
  duration: number;
}

export type ParticleKind = 'orb' | 'spark' | 'ring' | 'smoke' | 'shard';

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  gravity?: number;
  kind?: ParticleKind;
  additive?: boolean;
  rotation?: number;
  vRot?: number;
  endSize?: number;
}

export type GroundDecalKind = 'scorch' | 'frost' | 'crater' | 'electric' | 'water' | 'spore';

export interface GroundDecal {
  x: number;
  y: number;
  radius: number;
  kind: GroundDecalKind;
  color: string;
  life: number;
  maxLife: number;
  seed: number;
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  scale: number;
  life: number;
  maxLife: number;
}

export interface MatchConfig {
  mode: GameMode;
  format: BattleFormat;
  arenaId: ArenaId;
  playerTeamIds: string[];
  enemyTeamIds: string[];
  gauntletRound: number;
  gauntletStreak: number;
}

export interface MatchResult {
  winner: 'player' | 'enemy';
  durationSec: number;
  damageDealt: number;
  damageTaken: number;
  kosScored: number;
  playerSurvivors: number;
  config: MatchConfig;
}

export interface HudSnapshot {
  player: {
    name: string;
    speciesId: string;
    types: PokemonSpecies['types'];
    hp: number;
    maxHp: number;
    mp: number;
    maxMp: number;
    dashCharges: number;
    maxDashCharges: number;
    dashRechargeRatio: number;
    canTeleportDash: boolean;
    powerTierLabel: string;
    isChargingEnergy: boolean;
    specialChargeRatio: number;
    specialChargeSec: number;
    specialChargeRequiredSec: number;
    specialChargeReady: boolean;
    selectedSpecialSlot: number;
    ninjaArt: NinjaArtKind;
    ninjaArtCooldown: number;
    ninjaArtMaxCooldown: number;
    confused: boolean;
    snared: boolean;
    switchCooldown: number;
    superGauge: number;
    signatureSuperName: string;
    signatureSuperShort: string;
    signatureSuperColor: string;
    awakened: boolean;
    desperation: boolean;
    canTripleFinish: boolean;
    activeIndex: number;
    team: Array<{
      speciesId: string;
      name: string;
      hp: number;
      maxHp: number;
      fainted: boolean;
    }>;
    moves: Array<{
      id: string;
      name: string;
      type: string;
      mpCost: number;
      cooldown: number;
      maxCooldown: number;
      chargeSec: number;
      tier: AttackTier;
      canAfford: boolean;
      pattern: MovePattern;
    }>;
  };
  enemy: {
    name: string;
    speciesId: string;
    types: PokemonSpecies['types'];
    hp: number;
    maxHp: number;
    mp: number;
    maxMp: number;
    activeIndex: number;
    confused: boolean;
    snared: boolean;
    aiPersonalityLabel: string;
    aiPersonalityColor: string;
    team: Array<{
      speciesId: string;
      name: string;
      hp: number;
      maxHp: number;
      fainted: boolean;
    }>;
  };
  arenaName: string;
  elapsedSec: number;
  paused: boolean;
  countdown: number;
  mode: GameMode;
  format: BattleFormat;
  gauntletRound: number;
  gauntletStreak: number;
}
