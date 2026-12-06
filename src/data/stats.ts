import { EVOLUTIONS } from './evolutions';
import { BaseStats, GEN1_BASE_STATS } from './gen1BaseStats';
import { ALL_SPECIES_SORTED } from './pokemon';

export type PokemonStage = 'learning' | 'wary' | 'mature';

export const STAGE_LABELS: Record<PokemonStage, string> = {
  learning: 'Learning',
  wary: 'Wary',
  mature: 'Mature',
};

export const STAGE_SHORT_LABELS: Record<PokemonStage, string> = {
  learning: 'LEARNING',
  wary: 'WARY',
  mature: 'MATURE',
};

export interface StageConfig {
  statMult: number;
  hpMult: number;
  energyBase: number;
  accuracy: number;
  maxDeviationDeg: number;
  moveSpeedMult: number;
  jumpMult: number;
  gravityMult: number;
  critBonus: number;
  cdBonus: number;
  chargeRate: number;
}

const STAGE_CONFIGS: Record<PokemonStage, StageConfig> = {
  learning: {
    statMult: 0.85,
    hpMult: 0.85,
    energyBase: 95,
    accuracy: 74,
    maxDeviationDeg: 9.5,
    moveSpeedMult: 0.9,
    jumpMult: 0.88,
    gravityMult: 1.06,
    critBonus: 0.0,
    cdBonus: 0.0,
    chargeRate: 16,
  },
  wary: {
    statMult: 1.0,
    hpMult: 1.0,
    energyBase: 115,
    accuracy: 88,
    maxDeviationDeg: 4.0,
    moveSpeedMult: 1.0,
    jumpMult: 1.0,
    gravityMult: 1.0,
    critBonus: 0.02,
    cdBonus: 0.18,
    chargeRate: 22,
  },
  mature: {
    statMult: 1.18,
    hpMult: 1.18,
    energyBase: 140,
    accuracy: 98,
    maxDeviationDeg: 1.0,
    moveSpeedMult: 1.12,
    jumpMult: 1.12,
    gravityMult: 0.92,
    critBonus: 0.04,
    cdBonus: 0.34,
    chargeRate: 28,
  },
};

// Precompute evolution level windows [startLv, endLv) per dexNumber so each evolution
// phase is divided into 3 equal blocks: Learning -> Wary -> Mature.
const DEX_TIER_WINDOWS = new Map<number, { startLv: number; endLv: number; waryLevel: number; matureLevel: number }>();

function ensureTierWindows(): void {
  if (DEX_TIER_WINDOWS.size > 0) return;
  const prevEvoLevel = new Map<string, number>();
  for (const rule of Object.values(EVOLUTIONS)) {
    prevEvoLevel.set(rule.evolvesTo, rule.level);
  }
  prevEvoLevel.set('vaporeon', 26);
  prevEvoLevel.set('jolteon', 26);
  prevEvoLevel.set('flareon', 26);

  for (const sp of ALL_SPECIES_SORTED) {
    const startLv = prevEvoLevel.get(sp.id) ?? 1;
    const nextRule = EVOLUTIONS[sp.id];
    const endLv = nextRule ? nextRule.level : startLv + 15;
    const span = Math.max(3, endLv - startLv);
    const waryLevel = startLv + Math.max(1, Math.round(span / 3));
    const matureLevel = startLv + Math.max(2, Math.round((span * 2) / 3));
    DEX_TIER_WINDOWS.set(sp.dexNumber, { startLv, endLv, waryLevel, matureLevel });
  }
}

export function getStageThresholds(dexNumber: number): { waryLevel: number; matureLevel: number } {
  ensureTierWindows();
  const win = DEX_TIER_WINDOWS.get(dexNumber);
  if (win) return { waryLevel: win.waryLevel, matureLevel: win.matureLevel };
  return { waryLevel: 6, matureLevel: 11 };
}

/**
 * Maps a Pokémon's hidden internal level to one of the 3 maturity stages within its
 * current evolution window [startLv, nextEvoLv) divided into 3 equal blocks:
 * - Learning -> Wary -> Mature
 * Upon evolving, the Pokémon resets to Learning of its new evolution window!
 */
export function getPokemonStage(
  levelOrStage: number | PokemonStage,
  dexNumber?: number,
): PokemonStage {
  if (typeof levelOrStage === 'string') return levelOrStage;
  const { waryLevel, matureLevel } =
    dexNumber !== undefined ? getStageThresholds(dexNumber) : { waryLevel: 6, matureLevel: 11 };
  if (levelOrStage >= matureLevel) return 'mature';
  if (levelOrStage >= waryLevel) return 'wary';
  return 'learning';
}

export function getStageChargeMpPerSec(
  levelOrStage: number | PokemonStage,
  dexNumber?: number,
): number {
  return STAGE_CONFIGS[getPokemonStage(levelOrStage, dexNumber)].chargeRate;
}

export interface ComputedStats {
  stage: PokemonStage;
  maxHp: number;
  maxMp: number;
  maxStamina: number;
  attack: number;
  defense: number;
  spAttack: number;
  spDefense: number;
  speed: number;
  accuracy: number; // 74 (Learning), 88 (Wary), 98 (Mature)
  maxDeviationDeg: number;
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
 * Stretched experience curve: requires earned XP per level (levels unlock new moves & evolutions).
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
  if (LEGENDARY_DEX.has(dexNumber)) return 1.88;
  if (STAGE_2_EVOS.has(dexNumber)) return 1.82;
  if (STAGE_1_FINAL_EVOS.has(dexNumber)) return 1.50;
  if (SINGLE_STAGE_STRONG.has(dexNumber)) return 1.48;
  if (STAGE_1_MIDDLE_EVOS.has(dexNumber)) return 1.36;
  if (SINGLE_STAGE_REGULAR.has(dexNumber)) return 1.18;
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
 * Stage-based battle stat computation:
 * - Stats ONLY change based on maturity stage (Learning / Wary / Mature) and evolution stage.
 * - Raw level does NOT alter stats (level is only for unlocking moves & triggering evolutions).
 * - Within the same evolution stage, stat spread is tight so all fights are challenging.
 * - Across evolution stages (e.g. Bulbasaur -> Ivysaur -> Venusaur), stats jump dramatically.
 * - Overall movement speed is deliberately slower so genuinely fast Pokémon feel amazing!
 */
export function computeBattleStats(
  dexNumber: number,
  levelOrStage: number | PokemonStage,
  weightKg = 20,
): ComputedStats {
  const b = getBaseStats(dexNumber);
  const stage = getPokemonStage(levelOrStage, dexNumber);
  const cfg = STAGE_CONFIGS[stage];
  const evoMult = getEvolutionStageMultiplier(dexNumber);

  const effHp = compressBaseStat(b.hp) * evoMult;
  const effAtk = compressBaseStat(b.attack) * evoMult;
  const effDef = compressBaseStat(b.defense) * evoMult;
  const effSpA = compressBaseStat(b.spAttack) * evoMult;
  const effSpD = compressBaseStat(b.spDefense) * evoMult;
  const effSpd = compressBaseStat(b.speed) * evoMult;

  const maxHp = Math.round(effHp * cfg.hpMult * 3.1);
  const attack = Math.round(effAtk * cfg.statMult);
  const defense = Math.round(effDef * cfg.statMult);
  const spAttack = Math.round(effSpA * cfg.statMult);
  const spDefense = Math.round(effSpD * cfg.statMult);
  const speed = Math.round(effSpd * cfg.statMult);

  // Max Energy (Special) & Max Stamina (Physical/Jump) depend only on stage + compressed stats
  const maxMp = Math.round(cfg.energyBase + compressBaseStat(b.spAttack) * 0.65 * Math.sqrt(evoMult));
  const maxStamina = Math.round(cfg.energyBase + compressBaseStat(b.attack) * 0.65 * Math.sqrt(evoMult));

  // Nonlinear speed curve: slow & average Pokémon move deliberately (35–60 px/s),
  // while truly fast species (Pikachu, Jolteon, Alakazam, Dugtrio, Electrode) surge ahead (75–120+ px/s)!
  const t = Math.max(0, Math.min(1, (b.speed - MIN_BASE_SPEED) / (MAX_BASE_SPEED - MIN_BASE_SPEED)));
  const speedCurve = 0.65 + 1.45 * Math.pow(t, 1.75);
  const weightFactor = getWeightSpeedFactor(weightKg);
  const moveSpeed = Math.round(BASELINE_MOVE_SPEED * speedCurve * weightFactor * cfg.moveSpeedMult);

  // Jump velocity & gravity scaled by stage + speed
  const jumpScale = 0.85 + t * 0.28;
  const jumpWeight = Math.max(0.92, Math.min(1.04, weightFactor));
  const jumpVelocity = Math.round(235 * cfg.jumpMult * jumpScale * jumpWeight);
  const jumpGravity = Math.round(920 * cfg.gravityMult * (0.94 + t * 0.12));

  const critChance = Number((0.04 + t * 0.08 + cfg.critBonus).toFixed(3));
  const cooldownRecoveryRate = Number((0.68 + t * 0.44 + cfg.cdBonus).toFixed(2));
  // 1 to 5 consecutive dashes scaled by Speed (slow tanks: 1, starters: 2, fast: 3-4, Electrode/Jolteon: 5)
  const maxDashCharges = Math.max(1, Math.min(5, Math.floor(t * 5) + 1));

  return {
    stage,
    maxHp,
    maxMp,
    maxStamina,
    attack,
    defense,
    spAttack,
    spDefense,
    speed,
    accuracy: cfg.accuracy,
    maxDeviationDeg: cfg.maxDeviationDeg,
    moveSpeed,
    jumpVelocity,
    jumpGravity,
    critChance,
    cooldownRecoveryRate,
    maxDashCharges,
  };
}

/**
 * Deviates an aimed 360-degree direction vector by a random angle based on maturity stage
 * (Learning: ±9.5°, Wary: ±4.0°, Mature: ±1.0°).
 */
export function applyAccuracyDeviation(
  dirX: number,
  dirY: number,
  levelOrStage: number | PokemonStage,
): { x: number; y: number } {
  const maxDevDeg = STAGE_CONFIGS[getPokemonStage(levelOrStage)].maxDeviationDeg;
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

