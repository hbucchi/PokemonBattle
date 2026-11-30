import { BaseStats, GEN1_BASE_STATS } from './gen1BaseStats';

export interface ComputedStats {
  maxHp: number;
  maxMp: number;
  attack: number;
  defense: number;
  spAttack: number;
  spDefense: number;
  speed: number;
  moveSpeed: number; // pixels/sec (60% to 220% of baseline)
  jumpVelocity: number; // vertical launch speed scaled by Speed
  jumpGravity: number; // gravity scaled so fast Pokémon jump snappier
  critChance: number; // 0.04 to 0.16 scaled by Speed
}

const BASELINE_MOVE_SPEED = 180;
const MIN_BASE_SPEED = 15; // #079 Slowpoke
const MAX_BASE_SPEED = 150; // #101 Electrode

export function getBaseStats(dexNumber: number): BaseStats {
  return (
    GEN1_BASE_STATS[dexNumber] ?? {
      hp: 60,
      attack: 60,
      defense: 60,
      spAttack: 60,
      spDefense: 60,
      speed: 60,
    }
  );
}

/**
 * Official FireRed/Gen 3 level scaling + Action RPG Speed/MP mapping:
 * - HP / ATK / DEF / SP.ATK / SP.DEF / SPD follow the official FireRed formula.
 * - Max MP scales with SP.ATK + Level (60 + BaseSpAtk * 0.5 + Level).
 * - Speed controls movement & jump speed:
 *     Slowest (Base SPD 15)  ->  60% of baseline (108 px/s)
 *     Fastest (Base SPD 140) -> 220% of baseline (396 px/s)
 * - Speed also scales Critical Hit chance (4% to 16%).
 */
export function computeBattleStats(dexNumber: number, level: number): ComputedStats {
  const b = getBaseStats(dexNumber);
  const lv = Math.max(1, Math.min(100, level));

  const maxHp = Math.floor((2 * b.hp * lv) / 100) + lv + 10;
  const attack = Math.floor((2 * b.attack * lv) / 100) + 5;
  const defense = Math.floor((2 * b.defense * lv) / 100) + 5;
  const spAttack = Math.floor((2 * b.spAttack * lv) / 100) + 5;
  const spDefense = Math.floor((2 * b.spDefense * lv) / 100) + 5;
  const speed = Math.floor((2 * b.speed * lv) / 100) + 5;

  // Max Energy grows with Level + Base Sp.Attack just like HP grows with Level
  const maxMp = Math.floor((2 * b.spAttack * lv) / 100) + lv * 2 + 65;

  // Linear map from 60% (slowest) to 220% (fastest) of current baseline speed
  const t = Math.max(0, Math.min(1, (b.speed - MIN_BASE_SPEED) / (MAX_BASE_SPEED - MIN_BASE_SPEED)));
  const speedMult = 0.6 + t * (2.2 - 0.6);

  const moveSpeed = Math.round(BASELINE_MOVE_SPEED * speedMult);
  // Jump scales cleanly with Speed so fast Pokémon leap snappier & higher
  const jumpScale = 0.78 + t * 0.55;
  const jumpVelocity = Math.round(310 * jumpScale);
  const jumpGravity = Math.round(880 * (0.85 + t * 0.45));

  const critChance = 0.04 + t * 0.12;

  return {
    maxHp,
    maxMp,
    attack,
    defense,
    spAttack,
    spDefense,
    speed,
    moveSpeed,
    jumpVelocity,
    jumpGravity,
    critChance,
  };
}

/**
 * Official Gen 3 / FireRed damage formula adapted for Physical (ATK vs DEF)
 * and Super/Special (SP.ATK vs SP.DEF) moves.
 */
export function calculateDamage(params: {
  level: number;
  power: number;
  isPhysical: boolean;
  attacker: ComputedStats;
  defender: ComputedStats;
  stab: number;
  typeMultiplier: number;
  isCrit: boolean;
}): number {
  const { level, power, isPhysical, attacker, defender, stab, typeMultiplier, isCrit } = params;
  if (typeMultiplier === 0) return 0;

  const off = isPhysical ? attacker.attack : attacker.spAttack;
  const def = isPhysical ? defender.defense : defender.spDefense;
  const base = (((2 * level) / 5 + 2) * power * (off / Math.max(1, def))) / 50 + 2;
  const variance = 0.88 + Math.random() * 0.12;
  const critMult = isCrit ? 1.5 : 1.0;

  return Math.max(1, Math.round(base * stab * typeMultiplier * critMult * variance));
}
