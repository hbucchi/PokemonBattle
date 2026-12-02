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

// Grounded tactical pacing baseline: slow & deliberate at low levels, Mewtwo Lv.100 reaches peak speed!
const BASELINE_MOVE_SPEED = 82;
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
 * - Very light Pokémon (<= 5 kg)   -> 1.08× speed
 * - Very heavy Pokémon (>= 150 kg) -> 0.84× speed
 */
export function getWeightSpeedFactor(weightKg: number): number {
  const minW = Math.log(5);
  const maxW = Math.log(150);
  const w = Math.log(Math.max(1, weightKg));
  const t = Math.max(0, Math.min(1, (w - minW) / (maxW - minW)));
  return 1.08 - t * 0.24;
}

/**
 * Stretched experience curve: requires significantly more XP per level so leveling up feels earned!
 *   Lv 1 -> 0, Lv 5 -> 350, Lv 10 -> 3107, Lv 20 -> 27598
 */
export function xpRequiredForLevel(level: number): number {
  if (level <= 1) return 0;
  return Math.round(2.2 * Math.pow(level, 3.15));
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

// Evolution stage lookup for Gen 1 (Stage 0 = basic, Stage 1 = 1st evo, Stage 2 = final 3-stage evo)
const STAGE_1_EVOS = new Set([
  2, 5, 8, 11, 14, 17, 20, 22, 24, 26, 28, 30, 33, 36, 38, 40, 42, 44, 47, 49, 51, 53, 55, 57, 59,
  61, 64, 67, 70, 73, 75, 78, 80, 82, 85, 87, 89, 91, 93, 97, 99, 101, 103, 105, 110, 112, 117, 119,
  121, 130, 134, 135, 136, 139, 141, 148,
]);
const STAGE_2_EVOS = new Set([3, 6, 9, 12, 15, 18, 31, 34, 45, 62, 65, 68, 71, 76, 94, 149]);

export function getEvolutionStageMultiplier(dexNumber: number): number {
  if (STAGE_2_EVOS.has(dexNumber)) return 1.24;
  if (STAGE_1_EVOS.has(dexNumber)) return 1.12;
  return 1.0;
}

/**
 * Gently distinguishes stronger species without creating extreme same-level 1-shot ratios.
 */
function amplifyBaseStat(base: number): number {
  return Math.max(15, Math.round(base * Math.pow(base / 65, 0.25)));
}

/**
 * Balanced Lv.1 -> Lv.100 progression:
 * - Low levels (Lv.1–15) move slowly and do short hops; Mewtwo Lv.100 reaches peak speed & jump!
 * - Combat stats scale cleanly with level so same-level neutral fights take 6–12 hits,
 *   while large level differences allow 1–2 hit knockouts.
 */
export function computeBattleStats(dexNumber: number, level: number, weightKg = 20): ComputedStats {
  const b = getBaseStats(dexNumber);
  const lv = Math.max(1, Math.min(100, level));
  const evoMult = getEvolutionStageMultiplier(dexNumber);
  const lvProgress = (lv - 1) / 99; // 0.0 at Lv.1 -> 1.0 at Lv.100

  const effHp = amplifyBaseStat(b.hp) * evoMult;
  const effAtk = amplifyBaseStat(b.attack) * evoMult;
  const effDef = amplifyBaseStat(b.defense) * evoMult;
  const effSpA = amplifyBaseStat(b.spAttack) * evoMult;
  const effSpD = amplifyBaseStat(b.spDefense) * evoMult;
  const effSpd = amplifyBaseStat(b.speed) * evoMult;

  // 3× HP scale, proportional linear level growth
  const maxHp = Math.round((Math.floor((2 * effHp * lv) / 100) + lv + 14) * 3);
  const attack = Math.floor((2 * effAtk * lv) / 100) + Math.round(lv * 0.45) + 6;
  const defense = Math.floor((2 * effDef * lv) / 100) + Math.round(lv * 0.45) + 6;
  const spAttack = Math.floor((2 * effSpA * lv) / 100) + Math.round(lv * 0.45) + 6;
  const spDefense = Math.floor((2 * effSpD * lv) / 100) + Math.round(lv * 0.45) + 6;
  const speed = Math.floor((2 * effSpd * lv) / 100) + Math.round(lv * 0.45) + 6;

  // Max Energy (Special) & Max Stamina (Physical/Jump)
  const maxMp = Math.floor((2 * b.spAttack * lv) / 100) + lv * 3 + 60;
  const maxStamina = Math.floor((2 * b.attack * lv) / 100) + lv * 3 + 60;

  // Level-dependent Accuracy (1..100) & angular deviation: (4.6 - ln(lv))^2 degrees
  const baseSpread = Math.max(0, 4.6 - Math.log(lv));
  const maxDeviationDeg = baseSpread * baseSpread;
  const accuracy = Math.max(1, Math.min(100, Math.round(1 + ((4.6 - baseSpread) / 4.6) * 99)));

  // Speed mapped across full Lv.1..100 range:
  // Charmander Lv.5 ≈ 56 px/s, Lv.10 ≈ 69 px/s, Charmeleon Lv.28 ≈ 115 px/s, Mewtwo Lv.100 ≈ 315 px/s!
  const t = Math.max(0, Math.min(1, (b.speed - MIN_BASE_SPEED) / (MAX_BASE_SPEED - MIN_BASE_SPEED)));
  const speedMult = 0.62 + t * 1.08;
  const weightFactor = getWeightSpeedFactor(weightKg);
  const lvSpeedMult = 0.50 + 2.38 * Math.pow(lvProgress, 0.88);
  const moveSpeed = Math.round(BASELINE_MOVE_SPEED * speedMult * weightFactor * lvSpeedMult);

  // Jump height & airtime mapped across full Lv.1..100 range:
  // Lv.5 does a tiny hop (peak z ≈ 18px, 0.36s), Lv.28 medium hop (peak z ≈ 34px, 0.54s),
  // Mewtwo Lv.100 leaps high (peak z ≈ 125px, 1.18s)!
  const jumpScale = 0.82 + t * 0.30;
  const jumpWeight = Math.max(0.92, Math.min(1.04, weightFactor));
  const jumpVelocity = Math.round(
    (182 + 230 * Math.pow(lvProgress, 0.88)) * jumpScale * jumpWeight,
  );
  const jumpGravity = Math.round((1060 - 380 * Math.pow(lvProgress, 0.82)) * (0.94 + t * 0.12));

  const critChance = 0.04 + t * 0.08 + Math.min(0.06, lv * 0.0008);
  // Cooldown recovery scales smoothly from Lv.1 to Lv.100
  const cooldownRecoveryRate = Number((0.65 + t * 0.45 + Math.pow(lvProgress, 0.85) * 0.85).toFixed(2));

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
 * Balanced real-time battle damage formula:
 * - Same-level, neutral-type, roughly equal Pokémon take 6–12 hits to KO (regardless of level!).
 * - Type advantage & stronger species shift this meaningfully without causing random same-level 1-shots.
 * - Large level gaps (e.g. Lv.25 vs Lv.10) scale up to 1–2 hit knockouts.
 */
export function calculateDamage(params: {
  level: number;
  defenderLevel?: number;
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
    defenderLevel = level,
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
  const statRatio = Math.pow(off / Math.max(1, def), 0.72);

  // Move power factor: power 40 -> 0.94, power 65 -> 1.14, power 95 -> 1.34, power 120 -> 1.49
  const powerFactor = 0.45 + Math.pow(Math.max(15, power) / 60, 0.68) * 0.65;

  // Level-difference factor: 1.0x at equal levels; climbs sharply only on big level gaps
  const lvRatio = (Math.max(1, level) + 4) / (Math.max(1, defenderLevel) + 4);
  const lvFactor =
    lvRatio >= 1
      ? Math.pow(lvRatio, 1.35)
      : Math.max(0.25, Math.pow(lvRatio, 1.15));

  // Balanced type effectiveness (2.0x -> 1.60x, 4.0x -> 2.20x, 0.5x -> 0.55x)
  const effTypeMult =
    typeMultiplier > 1
      ? 1 + (typeMultiplier - 1) * 0.6
      : Math.max(0.35, typeMultiplier * 1.1);

  const stabMult = stab > 1 ? 1.15 : 1.0;
  const critMult = isCrit ? 1.35 : 1.0;
  const variance = 0.9 + Math.random() * 0.14;

  const baseDamage = defender.maxHp * 0.105 * powerFactor * statRatio * lvFactor;
  return Math.max(1, Math.round(baseDamage * stabMult * effTypeMult * critMult * extraMultiplier * variance));
}
