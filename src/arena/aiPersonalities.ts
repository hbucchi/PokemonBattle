import { PokemonSpecies } from '../data/pokemon';
import { getBaseStats } from '../data/stats';

export type AiPersonalityId =
  | 'aggressive'
  | 'defensive'
  | 'counter'
  | 'arcane'
  | 'brawler'
  | 'tactician'
  | 'ambusher';

export interface AiPersonalityProfile {
  id: AiPersonalityId;
  label: string;
  color: string;
  /** Preferred combat distance to the player (px) */
  desiredDist: number;
  /** Multiplier on strafe speed/width */
  strafeWeight: number;
  /** How often the AI re-evaluates & attempts an action (seconds) */
  decisionIntervalMin: number;
  decisionIntervalMax: number;
  /** Chance to evade an incoming projectile/hazard with Dash */
  dodgeChance: number;
  /** Score multiplier for Physical moves */
  physicalBias: number;
  /** Score multiplier for Special (magical/elemental) moves */
  specialBias: number;
  /** Extra weight on super-effective type matchups */
  typeMatchupWeight: number;
  /** Probability to use Ninja Art (Clone / Illusion / Trap) when ready */
  ninjaArtChance: number;
  /** Mana threshold below which AI actively holds CHG when safe */
  chargeMpThreshold: number;
  /** HP ratio below which AI considers switching in 3v3 */
  switchHpThreshold: number;
  /** Probability to overcharge a special move when casting */
  overchargeChance: number;
  /** Whether AI dashes forward to close distance aggressively */
  aggressiveDashIn: boolean;
  /** Whether AI watches for player casts to dodge & immediately counter-attack */
  counterReactive: boolean;
  /** Whether AI cycles between burst-dive and retreat phases */
  hitAndRun: boolean;
}

export const AI_PERSONALITIES: Record<AiPersonalityId, AiPersonalityProfile> = {
  aggressive: {
    id: 'aggressive',
    label: 'Aggressive',
    color: '#f97316',
    desiredDist: 88,
    strafeWeight: 0.42,
    decisionIntervalMin: 0.52,
    decisionIntervalMax: 0.82,
    dodgeChance: 0.16,
    physicalBias: 1.22,
    specialBias: 1.12,
    typeMatchupWeight: 1.0,
    ninjaArtChance: 0.18,
    chargeMpThreshold: 18,
    switchHpThreshold: 0.2,
    overchargeChance: 0.24,
    aggressiveDashIn: true,
    counterReactive: false,
    hitAndRun: false,
  },
  defensive: {
    id: 'defensive',
    label: 'Defensive',
    color: '#38bdf8',
    desiredDist: 255,
    strafeWeight: 0.82,
    decisionIntervalMin: 0.85,
    decisionIntervalMax: 1.35,
    dodgeChance: 0.55,
    physicalBias: 0.78,
    specialBias: 1.18,
    typeMatchupWeight: 1.35,
    ninjaArtChance: 0.36,
    chargeMpThreshold: 44,
    switchHpThreshold: 0.44,
    overchargeChance: 0.3,
    aggressiveDashIn: false,
    counterReactive: false,
    hitAndRun: false,
  },
  counter: {
    id: 'counter',
    label: 'Counter',
    color: '#facc15',
    desiredDist: 175,
    strafeWeight: 0.75,
    decisionIntervalMin: 0.75,
    decisionIntervalMax: 1.15,
    dodgeChance: 0.52,
    physicalBias: 1.15,
    specialBias: 1.15,
    typeMatchupWeight: 1.45,
    ninjaArtChance: 0.26,
    chargeMpThreshold: 32,
    switchHpThreshold: 0.32,
    overchargeChance: 0.34,
    aggressiveDashIn: false,
    counterReactive: true,
    hitAndRun: false,
  },
  arcane: {
    id: 'arcane',
    label: 'Magical',
    color: '#a855f7',
    desiredDist: 245,
    strafeWeight: 0.68,
    decisionIntervalMin: 0.68,
    decisionIntervalMax: 1.08,
    dodgeChance: 0.34,
    physicalBias: 0.55,
    specialBias: 1.85,
    typeMatchupWeight: 1.35,
    ninjaArtChance: 0.28,
    chargeMpThreshold: 52,
    switchHpThreshold: 0.35,
    overchargeChance: 0.48,
    aggressiveDashIn: false,
    counterReactive: false,
    hitAndRun: false,
  },
  brawler: {
    id: 'brawler',
    label: 'Physical',
    color: '#ef4444',
    desiredDist: 68,
    strafeWeight: 0.38,
    decisionIntervalMin: 0.56,
    decisionIntervalMax: 0.88,
    dodgeChance: 0.22,
    physicalBias: 1.85,
    specialBias: 0.62,
    typeMatchupWeight: 1.05,
    ninjaArtChance: 0.16,
    chargeMpThreshold: 20,
    switchHpThreshold: 0.24,
    overchargeChance: 0.16,
    aggressiveDashIn: true,
    counterReactive: false,
    hitAndRun: false,
  },
  tactician: {
    id: 'tactician',
    label: 'Tactician',
    color: '#22c55e',
    desiredDist: 195,
    strafeWeight: 0.78,
    decisionIntervalMin: 0.68,
    decisionIntervalMax: 1.05,
    dodgeChance: 0.42,
    physicalBias: 1.0,
    specialBias: 1.25,
    typeMatchupWeight: 2.0,
    ninjaArtChance: 0.46,
    chargeMpThreshold: 42,
    switchHpThreshold: 0.42,
    overchargeChance: 0.35,
    aggressiveDashIn: false,
    counterReactive: true,
    hitAndRun: false,
  },
  ambusher: {
    id: 'ambusher',
    label: 'Ambusher',
    color: '#ec4899',
    desiredDist: 225,
    strafeWeight: 0.92,
    decisionIntervalMin: 0.58,
    decisionIntervalMax: 0.95,
    dodgeChance: 0.46,
    physicalBias: 1.25,
    specialBias: 1.15,
    typeMatchupWeight: 1.2,
    ninjaArtChance: 0.38,
    chargeMpThreshold: 30,
    switchHpThreshold: 0.34,
    overchargeChance: 0.28,
    aggressiveDashIn: true,
    counterReactive: false,
    hitAndRun: true,
  },
};

/**
 * Curated eligible personality pools for iconic Gen 1 Pokémon.
 * At the start of each fight, one personality is randomly rolled from the eligible list.
 */
const SPECIES_PERSONALITY_OVERRIDES: Partial<Record<string, AiPersonalityId[]>> = {
  bulbasaur: ['aggressive', 'defensive', 'tactician'],
  ivysaur: ['defensive', 'tactician', 'arcane'],
  venusaur: ['defensive', 'tactician', 'arcane'],
  charmander: ['aggressive', 'arcane', 'ambusher'],
  charmeleon: ['aggressive', 'brawler', 'arcane'],
  charizard: ['aggressive', 'arcane', 'ambusher'],
  squirtle: ['defensive', 'counter', 'tactician'],
  wartortle: ['defensive', 'counter', 'tactician'],
  blastoise: ['defensive', 'arcane', 'counter'],
  pikachu: ['ambusher', 'aggressive', 'arcane'],
  raichu: ['ambusher', 'aggressive', 'arcane'],
  alakazam: ['arcane', 'tactician', 'counter'],
  machamp: ['brawler', 'aggressive', 'counter'],
  gengar: ['ambusher', 'arcane', 'tactician'],
  snorlax: ['defensive', 'brawler', 'counter'],
  onix: ['defensive', 'brawler'],
  golem: ['defensive', 'brawler'],
  scyther: ['ambusher', 'brawler', 'aggressive'],
  gyarados: ['aggressive', 'brawler', 'arcane'],
  lapras: ['defensive', 'arcane', 'tactician'],
  jolteon: ['ambusher', 'arcane', 'aggressive'],
  vaporeon: ['defensive', 'arcane', 'tactician'],
  flareon: ['aggressive', 'brawler', 'arcane'],
  dragonite: ['aggressive', 'arcane', 'counter'],
  mewtwo: ['arcane', 'tactician', 'aggressive'],
  mew: ['tactician', 'arcane', 'ambusher', 'counter'],
};

/**
 * Returns the 2-4 eligible AI personalities for any Gen 1 Pokémon based on
 * curated overrides or canonical base stats & elemental types.
 */
export function getEligiblePersonalities(species: PokemonSpecies): AiPersonalityId[] {
  const override = SPECIES_PERSONALITY_OVERRIDES[species.id];
  if (override && override.length > 0) return override;

  const b = getBaseStats(species.dexNumber);
  const pool = new Set<AiPersonalityId>();

  // Physical vs Special (Magical) inclination
  if (b.spAttack >= b.attack + 12) {
    pool.add('arcane');
  } else if (b.attack >= b.spAttack + 12) {
    pool.add('brawler');
  } else {
    pool.add('counter');
  }

  // Bulk / Defensive inclination
  if (b.hp + b.defense + b.spDefense >= 235 || species.types.includes('rock') || species.types.includes('water')) {
    pool.add('defensive');
  }

  // Speed / Hit-and-run / Aggressive inclination
  if (b.speed >= 95) {
    pool.add('ambusher');
    pool.add('aggressive');
  } else if (b.attack >= 85 || species.types.includes('fire') || species.types.includes('fighting') || species.types.includes('dragon')) {
    pool.add('aggressive');
  }

  // Tactical / Trickster types
  if (
    species.types.includes('psychic') ||
    species.types.includes('ghost') ||
    species.types.includes('grass') ||
    species.types.includes('poison') ||
    species.types.includes('ice')
  ) {
    pool.add('tactician');
  }

  // Ensure every Pokémon always has at least 2-3 varied presets
  if (pool.size < 2) {
    pool.add('counter');
    if (pool.size < 2) pool.add('aggressive');
  }

  return Array.from(pool).slice(0, 4);
}

/**
 * Randomly selects one AI personality from a Pokémon's eligible preset pool.
 */
export function rollPersonalityForSpecies(species: PokemonSpecies): AiPersonalityId {
  const eligible = getEligiblePersonalities(species);
  return eligible[Math.floor(Math.random() * eligible.length)] ?? 'tactician';
}
