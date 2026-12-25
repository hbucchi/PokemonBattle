import { MoveDef } from '../data/moves';
import { PokemonSpecies } from '../data/pokemon';
import { ComputedStats } from '../data/stats';

export type GameMode = 'quick' | 'gauntlet';
export type BattleFormat = '1v1' | '3v3';
export type ArenaId = 'meadow' | 'forest' | 'gym' | 'lakeside';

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

export interface TeamMemberState {
  species: PokemonSpecies;
  stats: ComputedStats;
  hp: number;
  maxHp: number;
  mp: number;
  maxMp: number;
  cooldowns: [number, number, number, number];
  fainted: boolean;
}

export interface Fighter {
  side: 'player' | 'enemy';
  team: TeamMemberState[];
  activeIndex: number;
  x: number;
  y: number;
  z: number;
  vz: number;
  vx: number;
  vy: number;
  facingX: number;
  facingY: number;
  animTime: number;
  isMoving: boolean;
  hitFlashTimer: number;
  invulnTimer: number;
  castTimer: number;
  castDuration: number;
  castMove: MoveDef | null;
  castDirX: number;
  castDirY: number;
  castFired: boolean;
  dashTimer: number;
  dashDirX: number;
  dashDirY: number;
  dashCharges: number;
  maxDashCharges: number;
  dashRechargeTimer: number;
  switchCooldown: number;
  afterimages: Array<{ x: number; y: number; alpha: number; facingX: number; facingY: number }>;
}

export interface ActiveAttack {
  id: number;
  owner: 'player' | 'enemy';
  move: MoveDef;
  x: number;
  y: number;
  originX: number;
  originY: number;
  vx: number;
  vy: number;
  dirX: number;
  dirY: number;
  radius: number;
  length: number;
  age: number;
  duration: number;
  hasHit: boolean;
  hitTickTimer: number;
  attackerAttack: number;
  attackerSpAttack: number;
  attackerTypes: PokemonSpecies['types'];
  critChance: number;
}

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
    switchCooldown: number;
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
      canAfford: boolean;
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
