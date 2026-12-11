import { BaseStats, GEN1_BASE_STATS } from './gen1BaseStats';

/**
 * Level-scaled energy charge rate (Lv.1: 16 EN/sec -> Lv.50+: 30 EN/sec).
 */
export function getLevelChargeMpPerSec(level: number): number {
  const lv = Math.max(1, Math.min(100, level));
  const t = Math.min(1, (lv - 1) / 49);
  return Math.round(16 + t * 14);
}

export interface ComputedStats {
  level: number;
  maxHp: number;
  maxMp: number;
  maxStamina: number;
  attack: number;
  defense: number;
  spAttack: number;
  spDefense: number;
  speed: number;
  accuracy: number; // 78 at Lv.1 -> 99 at Lv.50+
  maxDeviationDeg: number; // 7.5° at Lv.1 -> 1.0° at Lv.50+
  moveSpeed: number; // pixels/sec
  jumpVelocity: number;
  jumpGravity: number;
  critChance: number;
  cooldownRecoveryRate: number;
  maxDashCharges: number; // 1 to 5 consecutive dashes scaled by Speed
}

// Fast, responsive action-combat speed baseline!
const BASELINE_MOVE_SPEED = 96;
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
 * - Very light Pokémon (<= 5 kg)   -> 1.07× speed
 * - Very heavy Pokémon (>= 150 kg) -> 0.85× speed
 */
export function getWeightSpeedFactor(weightKg: number): number {
  const minW = Math.log(5);
  const maxW = Math.log(150);
  const w = Math.log(Math.max(1, weightKg));
  const t = Math.max(0, Math.min(1, (w - minW) / (maxW - minW)));
  return 1.07 - t * 0.22;
}

/**
 * Generous, rewarding experience curve so all Pokémon gain higher XP, level up faster,
 * unlock stronger attack patterns, and evolve smoothly.
 */
export function xpRequiredForLevel(level: number): number {
  if (level <= 1) return 0;
  return Math.round(1.35 * Math.pow(level, 2.85));
}

/**
 * High-yield battle experience gained from defeating an enemy Pokémon.
 */
export function calcBattleXpReward(enemyDexNumber: number, enemyLevel: number, isRare: boolean): number {
  const b = getBaseStats(enemyDexNumber);
  const baseStatTotal = b.hp + b.attack + b.defense + b.spAttack + b.spDefense + b.speed;
  const baseYield = Math.round(baseStatTotal * 0.85);
  const rareBonus = isRare ? 1.8 : 1.0;
  return Math.max(36, Math.round(((baseYield * (enemyLevel + 2)) / 4.2) * rareBonus));
}

// Evolution stage lookup for Gen 1:
// Large power jumps between evolution stages (e.g. Venusaur is WAY stronger than Bulbasaur!)
const LEGENDARY_DEX = new Set([144, 145, 146, 150, 151]);

const STAGE_2_EVOS = new Set([
  3, 6, 9, 12, 15, 18, 31, 34, 45, 62, 65, 68, 71, 76, 94, 149,
]);

// Middle stage of 3-stage evolution lines (Ivysaur, Charmeleon, Wartortle, Pidgeotto, etc.)
const STAGE_1_MIDDLE_EVOS = new Set([
  2, 5, 8, 11, 14, 17, 30, 33, 44, 61, 64, 67, 70, 75, 93, 148,
]);

// Final stage of 2-stage evolution lines (Raticate, Raichu, Arcanine, Gyarados, etc.)
const STAGE_1_FINAL_EVOS = new Set([
  20, 22, 24, 26, 28, 36, 38, 40, 42, 47, 49, 51, 53, 55, 57, 59,
  73, 78, 80, 82, 85, 87, 89, 91, 97, 99, 101, 103, 105, 110, 112,
  117, 119, 121, 130, 134, 135, 136, 139, 141,
]);

// Single-stage strong/rare Pokémon (Snorlax, Lapras, Aerodactyl, Scyther, etc.)
const SINGLE_STAGE_STRONG = new Set([
  106, 107, 113, 115, 122, 123, 124, 125, 126, 127, 128, 131, 137, 142, 143,
]);

// Single-stage regular Pokémon (Farfetch'd, Onix, Lickitung, Tangela, Ditto)
const SINGLE_STAGE_REGULAR = new Set([83, 95, 108, 114, 132]);

export function getEvolutionStageMultiplier(dexNumber: number): number {
  if (LEGENDARY_DEX.has(dexNumber)) return 2.2;
  if (STAGE_2_EVOS.has(dexNumber)) return 2.1; // +45% over Stage 1 middle (1.45 * 1.45)
  if (STAGE_1_FINAL_EVOS.has(dexNumber)) return 1.48; // +48% over base stage
  if (SINGLE_STAGE_STRONG.has(dexNumber)) return 1.48;
  if (STAGE_1_MIDDLE_EVOS.has(dexNumber)) return 1.45; // +45% over base stage
  if (SINGLE_STAGE_REGULAR.has(dexNumber)) return 1.2;
  return 1.0;
}

/**
 * Compresses the stat distance between species of the same evolution stage
 * so every same-stage battle is close and challenging, while preserving each
 * species' distinct strengths (fast, bulky, attacker, etc.).
 */
function compressBaseStat(base: number): number {
  return Math.max(45, Math.round(75 + (base - 75) * 0.35));
}

/**
 * Level-driven battle stat computation:
 * - Every level up smoothly increases HP, ATK, DEF, SP.A, SP.D, SPD, Energy, Stamina,
 *   accuracy, movement speed, jump power, crit chance, and cooldown recovery!
 */
export function computeBattleStats(
  dexNumber: number,
  level: number,
  weightKg = 20,
): ComputedStats {
  const b = getBaseStats(dexNumber);
  const lv = Math.max(1, Math.min(100, Math.round(level)));
  const lvProgress = Math.min(1, (lv - 1) / 49); // 0 at Lv.1 -> 1 at Lv.50+
  const lvMult = 0.78 + lvProgress * 0.62 + Math.max(0, lv - 50) * 0.008;
  const evoMult = getEvolutionStageMultiplier(dexNumber);

  const effHp = compressBaseStat(b.hp) * evoMult;
  const effAtk = compressBaseStat(b.attack) * evoMult;
  const effDef = compressBaseStat(b.defense) * evoMult;
  const effSpA = compressBaseStat(b.spAttack) * evoMult;
  const effSpD = compressBaseStat(b.spDefense) * evoMult;
  const effSpd = compressBaseStat(b.speed) * evoMult;

  const maxHp = Math.round(effHp * lvMult * 3.1);
  const attack = Math.round(effAtk * lvMult);
  const defense = Math.round(effDef * lvMult);
  const spAttack = Math.round(effSpA * lvMult);
  const spDefense = Math.round(effSpD * lvMult);
  const speed = Math.round(effSpd * lvMult);

  const energyBase = 95 + lvProgress * 55;
  const maxMp = Math.round(energyBase + compressBaseStat(b.spAttack) * 0.65 * Math.sqrt(evoMult));
  const maxStamina = Math.round(energyBase + compressBaseStat(b.attack) * 0.65 * Math.sqrt(evoMult));

  const accuracy = Math.round(78 + lvProgress * 21);
  const maxDeviationDeg = Number((7.5 - lvProgress * 6.5).toFixed(2));

  const t = Math.max(0, Math.min(1, (b.speed - MIN_BASE_SPEED) / (MAX_BASE_SPEED - MIN_BASE_SPEED)));
  const speedCurve = 0.65 + 1.45 * Math.pow(t, 1.75);
  const weightFactor = getWeightSpeedFactor(weightKg);
  const evoSpeedBoost = Math.pow(evoMult, 0.38);
  const lvSpeedMult = 0.88 + lvProgress * 0.32;
  const moveSpeed = Math.round(BASELINE_MOVE_SPEED * speedCurve * weightFactor * lvSpeedMult * evoSpeedBoost);

  const jumpScale = 0.85 + t * 0.28;
  const jumpWeight = Math.max(0.92, Math.min(1.04, weightFactor));
  const jumpMult = 0.92 + lvProgress * 0.22;
  const gravityMult = 1.04 - lvProgress * 0.12;
  const jumpVelocity = Math.round(235 * jumpMult * jumpScale * jumpWeight);
  const jumpGravity = Math.round(920 * gravityMult * (0.94 + t * 0.12));

  const critChance = Number((0.04 + t * 0.08 + lvProgress * 0.06).toFixed(3));
  const cooldownRecoveryRate = Number((0.72 + t * 0.44 + lvProgress * 0.36).toFixed(2));
  const maxDashCharges = Math.max(1, Math.min(5, Math.floor(t * 5) + 1));

  return {
    level: lv,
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
    maxDashCharges,
  };
}

/**
 * Deviates an aimed 360-degree direction vector by a small angle scaled by Pokémon level
 * (Lv.1: ±7.5° -> Lv.50+: ±1.0°).
 */
export function applyAccuracyDeviation(
  dirX: number,
  dirY: number,
  level: number,
): { x: number; y: number } {
  const lv = Math.max(1, Math.min(100, level));
  const lvProgress = Math.min(1, (lv - 1) / 49);
  const maxDevDeg = 7.5 - lvProgress * 6.5;
  const offsetDeg = (Math.random() * 2 - 1) * maxDevDeg;
  const baseAngle = Math.atan2(dirY, dirX);
  const finalAngle = baseAngle + (offsetDeg * Math.PI) / 180;
  return { x: Math.cos(finalAngle), y: Math.sin(finalAngle) };
}

/**
 * Stage- & evolution-driven real-time battle damage formula (independent of raw level!):
 * - Same-stage, same-evolution-tier fights take ~6–9 hits, keeping every battle tense & challenging.
 * - Higher evolution stages (e.g. Venusaur vs Bulbasaur) have massively higher ATK/SP.A/DEF/HP,
 *   allowing dominant 1–2 hit knockouts while taking minimal damage in return.
 */
export function calculateDamage(params: {
  level?: number;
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
  const statRatio = Math.pow(off / Math.max(1, def), 1.1);
  // Scales gently with attacker's offensive tier so equal-tier high-evo clashes still take ~7–8 hits
  const tierScale = Math.pow(off / 56, 0.65);

  // Move power factor: power 40 -> 0.94, power 65 -> 1.14, power 95 -> 1.34, power 120 -> 1.49
  const powerFactor = 0.45 + Math.pow(Math.max(15, power) / 60, 0.68) * 0.65;

  // Balanced type effectiveness (2.0x -> 1.60x, 4.0x -> 2.20x, 0.5x -> 0.55x)
  const effTypeMult =
    typeMultiplier > 1
      ? 1 + (typeMultiplier - 1) * 0.6
      : Math.max(0.35, typeMultiplier * 1.1);

  const stabMult = stab > 1 ? 1.15 : 1.0;
  const critMult = isCrit ? 1.35 : 1.0;
  const variance = 0.9 + Math.random() * 0.14;

  const baseDamage = 24 * powerFactor * statRatio * tierScale;
  return Math.max(1, Math.round(baseDamage * stabMult * effTypeMult * critMult * extraMultiplier * variance));
}

