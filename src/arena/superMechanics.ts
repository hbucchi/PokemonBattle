import { PokemonSpecies } from '../data/pokemon';
import { PokemonType, TYPE_COLORS } from '../data/types';

export type SignatureSuperKind =
  | 'domain'
  | 'timestop'
  | 'raging_demon'
  | 'gravity_well'
  | 'judgement_cut'
  | 'seismic_slam'
  | 'pinball_blitz'
  | 'witch_time'
  | 'mirror_coat'
  | 'detonation_marks'
  | 'danmaku'
  | 'awakening';

export interface SignatureSuperInfo {
  kind: SignatureSuperKind;
  name: string;
  shortLabel: string;
  color: string;
  description: string;
}

export interface SuperCutInState {
  side: 'player' | 'enemy';
  speciesId: string;
  speciesName: string;
  moveName: string;
  color: string;
  elapsed: number;
  duration: number;
}

export interface BeamStruggleState {
  playerAttackId: number;
  enemyAttackId: number;
  balance: number; // -1 (enemy wins) .. 0 (even) .. +1 (player wins)
  elapsed: number;
  maxDuration: number;
  clashX: number;
  clashY: number;
  playerColor: string;
  enemyColor: string;
  aiPushTimer: number;
}

export interface DomainExpansionState {
  owner: 'player' | 'enemy';
  element: PokemonType;
  name: string;
  color: string;
  accentColor: string;
  elapsed: number;
  duration: number;
  hazardTimer: number;
}

export interface TimeStopState {
  owner: 'player' | 'enemy';
  elapsed: number;
  duration: number;
  queuedHits: Array<{
    targetSide: 'player' | 'enemy';
    damage: number;
    kbX: number;
    kbY: number;
    color: string;
    x: number;
    y: number;
  }>;
}

export interface RagingDemonState {
  owner: 'player' | 'enemy';
  targetSide: 'player' | 'enemy';
  elapsed: number;
  duration: number;
  phase: 'dash' | 'blackout';
  hitsRemaining: number;
  hitInterval: number;
  totalDamage: number;
  dirX: number;
  dirY: number;
  color: string;
}

export interface GravityWellEntity {
  id: number;
  owner: 'player' | 'enemy';
  x: number;
  y: number;
  radius: number;
  color: string;
  elapsed: number;
  duration: number;
  tickTimer: number;
}

export interface SpatialSlashLine {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface JudgementCutState {
  id: number;
  owner: 'player' | 'enemy';
  lines: SpatialSlashLine[];
  color: string;
  elapsed: number;
  telegraphSec: number;
  duration: number;
  detonated: boolean;
}

export interface SeismicSlamState {
  owner: 'player' | 'enemy';
  targetSide: 'player' | 'enemy';
  phase: 'rush' | 'ascend' | 'plummet';
  elapsed: number;
  dirX: number;
  dirY: number;
  dropX: number;
  dropY: number;
  color: string;
}

export interface PinballBlitzState {
  owner: 'player' | 'enemy';
  bouncesLeft: number;
  vx: number;
  vy: number;
  color: string;
  elapsed: number;
  hitCooldown: number;
  trail: Array<{ x: number; y: number }>;
}

export interface DetonationMark {
  id: number;
  owner: 'player' | 'enemy';
  targetSide: 'player' | 'enemy';
  timer: number;
  maxTimer: number;
  damage: number;
  color: string;
  orbitOffset: number;
}

export interface DanmakuWaveState {
  owner: 'player' | 'enemy';
  wavesRemaining: number;
  waveTimer: number;
  waveIndex: number;
  color: string;
  coreColor: string;
  moveType: PokemonType;
}

export interface TripleFinishState {
  owner: 'player' | 'enemy';
  elapsed: number;
  duration: number;
  dirX: number;
  dirY: number;
  allies: Array<{
    speciesId: string;
    x: number;
    y: number;
    color: string;
  }>;
  fired: boolean;
  hitTickTimer: number;
}

export interface DramaticFinishState {
  winner: 'player' | 'enemy';
  moveName: string;
  color: string;
  impactX: number;
  impactY: number;
  elapsed: number;
  duration: number;
}

export interface ElementalReactionResult {
  name: string;
  color: string;
  bonusMult: number;
  aoeRadius: number;
  stunSec: number;
}

const DOMAIN_NAMES: Partial<Record<PokemonType, string>> = {
  fire: 'INFERNO DOMAIN',
  water: 'ABYSSAL TIDE',
  electric: 'THUNDER GRID',
  grass: 'VERDANT OVERGROWTH',
  ice: 'ABSOLUTE ZERO',
  psychic: 'PSYCHIC VOID',
  ghost: 'SHADOW REALM',
  poison: 'VENOM MIASMA',
  dragon: 'DRAGON SANCTUM',
  ground: 'TECTONIC RIFT',
  rock: 'OBSIDIAN CITADEL',
  flying: 'TEMPEST SKY',
  fighting: 'CHAMPION RING',
  fairy: 'ASTRAL GARDEN',
};

export function getDomainName(type: PokemonType): string {
  return DOMAIN_NAMES[type] ?? 'ELEMENTAL DOMAIN';
}

const CURATED_SIGNATURES: Record<string, SignatureSuperKind> = {
  // #3 Raging Demon
  gengar: 'raging_demon',
  haunter: 'raging_demon',
  gastly: 'raging_demon',
  // #5 Domain Expansion
  mewtwo: 'domain',
  zapdos: 'domain',
  articuno: 'domain',
  moltres: 'domain',
  venusaur: 'domain',
  lapras: 'domain',
  // #6 Time Stop
  alakazam: 'timestop',
  kadabra: 'timestop',
  abra: 'timestop',
  mew: 'timestop',
  hypno: 'timestop',
  drowzee: 'timestop',
  // #7 Gravity Well
  gyarados: 'gravity_well',
  blastoise: 'gravity_well',
  tentacruel: 'gravity_well',
  cloyster: 'gravity_well',
  poliwrath: 'gravity_well',
  vaporeon: 'gravity_well',
  // #8 Judgement Cut
  scyther: 'judgement_cut',
  kabutops: 'judgement_cut',
  sandslash: 'judgement_cut',
  farfetchd: 'judgement_cut',
  persian: 'judgement_cut',
  dugtrio: 'judgement_cut',
  // #11 Seismic Slam
  machamp: 'seismic_slam',
  machoke: 'seismic_slam',
  charizard: 'seismic_slam',
  primeape: 'seismic_slam',
  snorlax: 'seismic_slam',
  hitmonlee: 'seismic_slam',
  dragonite: 'seismic_slam',
  rhydon: 'seismic_slam',
  golem: 'seismic_slam',
  onix: 'seismic_slam',
  // #12 Pinball Blitz
  pikachu: 'pinball_blitz',
  raichu: 'pinball_blitz',
  jolteon: 'pinball_blitz',
  aerodactyl: 'pinball_blitz',
  rapidash: 'pinball_blitz',
  arcanine: 'pinball_blitz',
  electrode: 'pinball_blitz',
  dodrio: 'pinball_blitz',
  // #13 Witch Time Parry
  hitmonchan: 'witch_time',
  wigglytuff: 'witch_time',
  jigglypuff: 'witch_time',
  // #14 Mirror Coat Reflect
  mr_mime: 'mirror_coat',
  slowbro: 'mirror_coat',
  clefable: 'mirror_coat',
  chansey: 'mirror_coat',
  dewgong: 'mirror_coat',
  // #15 Detonation Marks
  ninetales: 'detonation_marks',
  beedrill: 'detonation_marks',
  nidoking: 'detonation_marks',
  nidoqueen: 'detonation_marks',
  arbok: 'detonation_marks',
  weezing: 'detonation_marks',
  // #16 Danmaku Spell Card
  butterfree: 'danmaku',
  venomoth: 'danmaku',
  starmie: 'danmaku',
  vileplume: 'danmaku',
  exeggutor: 'danmaku',
  // #17 Synergy Burst Awakening
  flareon: 'awakening',
  eevee: 'awakening',
  kangaskhan: 'awakening',
  tauros: 'awakening',
  pinsir: 'awakening',
  electabuzz: 'awakening',
  magmar: 'awakening',
};

const SUPER_META: Record<SignatureSuperKind, Omit<SignatureSuperInfo, 'color'>> = {
  domain: {
    kind: 'domain',
    name: 'Domain Expansion',
    shortLabel: 'DOMAIN',
    description: 'Rewrites the arena for 10s with elemental hazards & buffs.',
  },
  timestop: {
    kind: 'timestop',
    name: 'Chrono Freeze',
    shortLabel: 'TIME STOP',
    description: 'Freezes enemy & projectiles for 2.4s; queued hits detonate at once!',
  },
  raging_demon: {
    kind: 'raging_demon',
    name: 'Shadow Demon',
    shortLabel: 'LIGHTS OUT',
    description: 'Unblockable shadow grab that blacks out the screen for a 10-hit flurry!',
  },
  gravity_well: {
    kind: 'gravity_well',
    name: 'Singularity Vortex',
    shortLabel: 'GRAVITY',
    description: 'Summons a black hole pulling the opponent & projectiles inward.',
  },
  judgement_cut: {
    kind: 'judgement_cut',
    name: 'Judgement Cut',
    shortLabel: 'SLASH GRID',
    description: 'Vanishes and carves 6 spatial slash lines that shatter at once!',
  },
  seismic_slam: {
    kind: 'seismic_slam',
    name: 'Seismic Slam',
    shortLabel: 'SLAM GRAB',
    description: 'Armored rush grab that rockets skyward and comet-slams the arena!',
  },
  pinball_blitz: {
    kind: 'pinball_blitz',
    name: 'Volt Pinball',
    shortLabel: 'PINBALL',
    description: 'Ricochets off the stadium walls 5 times as a homing comet!',
  },
  witch_time: {
    kind: 'witch_time',
    name: 'Witch Counter',
    shortLabel: 'PARRY SLOW',
    description: 'Counter stance: parrying a hit slows the attacker to 28% speed!',
  },
  mirror_coat: {
    kind: 'mirror_coat',
    name: 'Mirror Reflect',
    shortLabel: 'REFLECT',
    description: 'Prismatic barrier that reflects enemy attacks at 1.5x speed & +1 Tier!',
  },
  detonation_marks: {
    kind: 'detonation_marks',
    name: 'Hex Detonation',
    shortLabel: 'HEX MARKS',
    description: 'Rapid blink-flurry planting 4 seals that chain-detonate!',
  },
  danmaku: {
    kind: 'danmaku',
    name: 'Astral Danmaku',
    shortLabel: 'DANMAKU',
    description: 'Unleashes 3 rotating kaleidoscopic bullet-hell orb rings!',
  },
  awakening: {
    kind: 'awakening',
    name: 'Synergy Burst',
    shortLabel: 'AWAKEN',
    description: '10s Overdrive: half charge time, +25% speed, +1 Attack Tier!',
  },
};

export function getSignatureSuperForSpecies(species: PokemonSpecies): SignatureSuperInfo {
  const primary = species.types[0];
  const color = TYPE_COLORS[primary] ?? '#fde047';
  let kind = CURATED_SIGNATURES[species.id];
  if (!kind) {
    if (species.types.includes('ghost')) kind = 'raging_demon';
    else if (species.types.includes('psychic')) kind = 'timestop';
    else if (species.types.includes('fighting') || species.types.includes('rock') || species.types.includes('ground'))
      kind = 'seismic_slam';
    else if (species.types.includes('electric') || species.types.includes('flying')) kind = 'pinball_blitz';
    else if (species.types.includes('water')) kind = 'gravity_well';
    else if (species.types.includes('bug') || species.types.includes('grass')) kind = 'danmaku';
    else if (species.types.includes('poison')) kind = 'detonation_marks';
    else if (species.types.includes('fairy')) kind = 'mirror_coat';
    else if (species.types.includes('fire') || species.types.includes('ice') || species.types.includes('dragon'))
      kind = 'domain';
    else kind = 'awakening';
  }
  const base = SUPER_META[kind];
  const name = kind === 'domain' ? getDomainName(primary) : base.name;
  return { ...base, name, color };
}

/**
 * #19 Elemental Combo / Spell Fusion Reactions!
 * Triggered when an incoming attack type combines with a recent elemental prime or ground hazard.
 */
export function checkElementalReaction(
  primedType: PokemonType | null,
  incomingType: PokemonType,
  isPhysical: boolean,
): ElementalReactionResult | null {
  if (!primedType || primedType === incomingType) return null;
  const pair = new Set<PokemonType>([primedType, incomingType]);

  if (pair.has('fire') && pair.has('grass')) {
    return { name: 'WILDFIRE!', color: '#fb923c', bonusMult: 1.45, aoeRadius: 115, stunSec: 0.35 };
  }
  if (pair.has('water') && pair.has('electric')) {
    return { name: 'OVERLOAD!', color: '#38bdf8', bonusMult: 1.4, aoeRadius: 130, stunSec: 0.6 };
  }
  if (pair.has('poison') && pair.has('fire')) {
    return { name: 'VENOM BLAST!', color: '#c084fc', bonusMult: 1.5, aoeRadius: 120, stunSec: 0.3 };
  }
  if (primedType === 'ice' && (isPhysical || incomingType === 'rock' || incomingType === 'fighting')) {
    return { name: 'SHATTER!!', color: '#67e8f9', bonusMult: 1.65, aoeRadius: 90, stunSec: 0.5 };
  }
  if (pair.has('fire') && pair.has('water')) {
    return { name: 'STEAM BURST!', color: '#e2e8f0', bonusMult: 1.3, aoeRadius: 105, stunSec: 0.25 };
  }
  return null;
}

/** #20 Desperation / Comeback label based on Pokémon primary type */
export function getDesperationLabel(type: PokemonType): string {
  switch (type) {
    case 'fire':
      return 'BLAZE!';
    case 'water':
      return 'TORRENT!';
    case 'grass':
      return 'OVERGROW!';
    case 'bug':
      return 'SWARM!';
    case 'electric':
      return 'VOLT DRIVE!';
    case 'fighting':
      return 'GUTS!';
    case 'dragon':
      return 'BERSERK!';
    default:
      return 'OVERDRIVE!';
  }
}
