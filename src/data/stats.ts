import { BaseStats, GEN1_BASE_STATS } from './gen1BaseStats';

export interface ComputedStats {
  maxHp: number;
  maxMp: number;
  maxStamina: number;
  attack: number;
  defense: number;
  spAttack: number;
  spDefense: number;
  speed: number;
  accuracy: number; // 1 to 100 (scales logarithmically with level)
  maxDeviationDeg: number; // max angle deviation in degrees: (4.6 - ln(lv))^2
  moveSpeed: number; // pixels/sec (slower baseline + 60%-220% Speed + 1.1x-0.8x Weight factor)
  jumpVelocity: number; // vertical launch speed scaled by Speed
  jumpGravity: number; // gravity scaled so fast Pokémon jump snappier
  critChance: number; // 0.04 to 0.16 scaled by Speed
  cooldownRecoveryRate: number; // 0.65x (slowest) to 1.55x (fastest) ability cooldown recovery
}

// Slower tactical GBA pacing baseline
const BASELINE_MOVE_SPEED = 118;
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
 * Weight speed factor:
 * - Very light Pokémon (<= 5 kg)   -> 1.10× speed
 * - Very heavy Pokémon (>= 150 kg) -> 0.80× speed
 */
export function getWeightSpeedFactor(weightKg: number): number {
  const minW = Math.log(5);
  const maxW = Math.log(150);
  const w = Math.log(Math.max(1, weightKg));
  const t = Math.max(0, Math.min(1, (w - minW) / (maxW - minW)));
  return 1.1 - t * 0.3;
}

/**
 * Game Boy Medium-Fast experience curve: total XP needed to reach `level`.
 *   Lv 1 -> 0, Lv 2 -> 8, Lv 5 -> 125, Lv 10 -> 1000, Lv 40 -> 64000
 */
export function xpRequiredForLevel(level: number): number {
  if (level <= 1) return 0;
  return level * level * level;
}

/**
 * Game Boy experience gained from defeating an enemy Pokémon.
 */
export function calcBattleXpReward(enemyDexNumber: number, enemyLevel: number, isRare: boolean): number {
  const b = getBaseStats(enemyDexNumber);
  const baseStatTotal = b.hp + b.attack + b.defense + b.spAttack + b.spDefense + b.speed;
  const baseYield = Math.round(baseStatTotal * 0.36);
  const rareBonus = isRare ? 1.5 : 1.0;
  return Math.max(12, Math.round(((baseYield * enemyLevel) / 5) * rareBonus));
}

// Evolution stage lookup for Gen 1 (Stage 0 = basic, Stage 1 = 1st evo >= +22%, Stage 2 = final 3-stage evo >= +48%)
const STAGE_1_EVOS = new Set([
  2, 5, 8, 11, 14, 17, 20, 22, 24, 26, 28, 30, 33, 36, 38, 40, 42, 44, 47, 49, 51, 53, 55, 57, 59,
  61, 64, 67, 70, 73, 75, 78, 80, 82, 85, 87, 89, 91, 93, 97, 99, 101, 103, 105, 110, 112, 117, 119,
  121, 130, 134, 135, 136, 139, 141, 148,
]);
const STAGE_2_EVOS = new Set([3, 6, 9, 12, 15, 18, 31, 34, 45, 62, 65, 68, 71, 76, 94, 149]);

export function getEvolutionStageMultiplier(dexNumber: number): number {
  if (STAGE_2_EVOS.has(dexNumber)) return 1.48;
  if (STAGE_1_EVOS.has(dexNumber)) return 1.22;
  return 1.0;
}

/**
 * Expands the power scale by ~2× around a medium base stat (65), so the strongest
 * Pokémon (e.g., Dragonite, Mewtwo, Alakazam) feel dramatically stronger than medium ones.
 */
function amplifyBaseStat(base: number): number {
  return Math.max(12, Math.round(base * Math.pow(base / 65, 0.72)));
}

/**
 * Official FireRed/Gen 3 level scaling + 2× expanded power curve + >=20% evolution stage boost
 * + Action RPG Speed/Weight/Energy/Stamina/Accuracy mapping.
 */
export function computeBattleStats(dexNumber: number, level: number, weightKg = 20): ComputedStats {
  const b = getBaseStats(dexNumber);
  const lv = Math.max(1, Math.min(100, level));
  const evoMult = getEvolutionStageMultiplier(dexNumber);

  const effHp = amplifyBaseStat(b.hp) * evoMult;
  const effAtk = amplifyBaseStat(b.attack) * evoMult;
  const effDef = amplifyBaseStat(b.defense) * evoMult;
  const effSpA = amplifyBaseStat(b.spAttack) * evoMult;
  const effSpD = amplifyBaseStat(b.spDefense) * evoMult;
  const effSpd = amplifyBaseStat(b.speed) * evoMult;

  // 3× HP scale for all Pokémon so battles are longer and more tactical!
  const maxHp = (Math.floor((2 * effHp * lv) / 100) + lv + 12) * 3;
  const attack = Math.floor((2 * effAtk * lv) / 100) + 5;
  const defense = Math.floor((2 * effDef * lv) / 100) + 5;
  const spAttack = Math.floor((2 * effSpA * lv) / 100) + 5;
  const spDefense = Math.floor((2 * effSpD * lv) / 100) + 5;
  const speed = Math.floor((2 * effSpd * lv) / 100) + 5;

  // Max Energy (Special) & Max Stamina (Physical/Jump) share the same level scale
  const maxMp = Math.floor((2 * b.spAttack * lv) / 100) + lv * 2 + 65;
  const maxStamina = Math.floor((2 * b.attack * lv) / 100) + lv * 2 + 65;

  // Level-dependent Accuracy (1..100) & angular deviation: (4.6 - ln(lv))^2 degrees
  const baseSpread = Math.max(0, 4.6 - Math.log(lv));
  const maxDeviationDeg = baseSpread * baseSpread;
  const accuracy = Math.max(1, Math.min(100, Math.round(1 + ((4.6 - baseSpread) / 4.6) * 99)));

  // Speed mapped 60%..220% of slower baseline, modified by Weight (1.1x light -> 0.8x heavy)
  const t = Math.max(0, Math.min(1, (b.speed - MIN_BASE_SPEED) / (MAX_BASE_SPEED - MIN_BASE_SPEED)));
  const speedMult = 0.6 + t * (2.2 - 0.6);
  const weightFactor = getWeightSpeedFactor(weightKg);

  const moveSpeed = Math.round(BASELINE_MOVE_SPEED * speedMult * weightFactor);
  const jumpScale = 0.78 + t * 0.45;
  const jumpVelocity = Math.round(300 * jumpScale * Math.min(1.05, weightFactor));
  const jumpGravity = Math.round(880 * (0.85 + t * 0.4));

  const critChance = 0.04 + t * 0.12;
  // Faster Pokémon recover ability cooldowns faster (0.65x slowest -> 1.55x fastest)
  const cooldownRecoveryRate = Number((0.65 + t * 0.9).toFixed(2));

  return {
    maxHp,
    maxMp,
    maxStamina,
    attack,
    defense,
    spAttack,
    spDefense,
    speed,
    accuracy,
    maxDeviationDeg,
    moveSpeed,
    jumpVelocity,
    jumpGravity,
    critChance,
    cooldownRecoveryRate,
  };
}

/**
 * Deviates an aimed 360-degree direction vector by a random angle within
 * ±(4.6 - ln(level))^2 degrees.
 */
export function applyAccuracyDeviation(
  dirX: number,
  dirY: number,
  level: number,
): { x: number; y: number } {
  const baseSpread = Math.max(0, 4.6 - Math.log(Math.max(1, level)));
  const maxDevDeg = baseSpread * baseSpread;
  const offsetDeg = (Math.random() * 2 - 1) * maxDevDeg;
  const baseAngle = Math.atan2(dirY, dirX);
  const finalAngle = baseAngle + (offsetDeg * Math.PI) / 180;
  return { x: Math.cos(finalAngle), y: Math.sin(finalAngle) };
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
  extraMultiplier?: number;
}): number {
  const {
    level,
    power,
    isPhysical,
    attacker,
    defender,
    stab,
    typeMultiplier,
    isCrit,
    extraMultiplier = 1,
  } = params;
  if (typeMultiplier === 0) return 0;

  const off = isPhysical ? attacker.attack : attacker.spAttack;
  const def = isPhysical ? defender.defense : defender.spDefense;
  const base = (((2 * level) / 5 + 2) * power * (off / Math.max(1, def))) / 50 + 2;
  const variance = 0.88 + Math.random() * 0.12;
  const critMult = isCrit ? 1.5 : 1.0;

  return Math.max(1, Math.round(base * stab * typeMultiplier * critMult * extraMultiplier * variance));
}
