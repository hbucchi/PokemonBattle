import {
  checkEvolution,
  getMinSpawnLevel,
  pickRandomArenaEnemy,
  RandomEncounter,
} from '../data/evolutions';
import { FIRERED_ITEMS } from '../data/items';
import { getMoveSpecialPattern, getNewlyUnlockedMoves, isMoveUnlocked, MOVES, MoveDef } from '../data/moves';
import { ALL_SPECIES_SORTED, POKEMON_SPECIES, PokemonSpecies } from '../data/pokemon';
import { computePokemonScale } from '../data/scale';
import {
  applyAccuracyDeviation,
  calcBattleXpReward,
  calculateDamage,
  computeBattleStats,
  getLevelChargeMpPerSec,
  xpRequiredForLevel,
} from '../data/stats';
import { getTypeMultiplier, TYPE_COLORS } from '../data/types';
import { AudioManager } from '../engine/audio';
import { InputManager } from '../engine/input';
import { drawPokemonSprite, preloadPokemonSprites } from '../sprites/spriteRenderer';
import { drawAttackEffect, drawTeleportWarpEffect, preloadVfxSprites } from '../sprites/vfxRenderer';
import {
  ActiveAttack,
  createPartyMember,
  Fighter,
  FloatingText,
  Particle,
  PartyMember,
  PokeballProjectile,
} from './entities';
import {
  POKEBALL_CUTSCENE_DURATION,
  PokeballCutsceneState,
  preloadTrainerBattleSprites,
  renderPokeballCutscene,
} from './pokeballCutscene';
import {
  ALL_SCREAM_IDS,
  FATALITY_CUTSCENE_DURATION,
  FatalityCutsceneState,
  FatalityVariant,
  pickFatalityVariantForSpecies,
  pickRandomScreamForGender,
  preloadFatalitySprites,
  preloadPokemonSkeleton,
  renderFatalityCutscene,
  VOICE_WINS_IDS,
} from './fatalityCutscene';
import {
  EVOLUTION_CUTSCENE_DURATION,
  EvolutionCutsceneState,
  renderEvolutionCutscene,
} from './evolutionCutscene';
import {
  GymVictoryCutsceneState,
  renderGymVictoryCutscene,
} from './gymVictoryCutscene';
import {
  preloadVictoryCutsceneSprites,
  renderDefeatCutscene,
  renderWildVictoryCutscene,
  WildVictoryCutsceneState,
} from './wildVictoryCutscene';
import {
  CAPTURE_CUTSCENE_DURATION,
  CaptureCutsceneState,
  CaptureOutcome,
  renderCaptureCutscene,
} from './captureCutscene';

export type ItemKind = 'potion' | 'pokeball';

export interface BattleUiSnapshot {
  basicMoveName: string;
  selectedMoveName: string;
  selectedMoveMp: number;
  selectedItem: ItemKind;
  potions: number;
  pokeballs: number;
  canAdvance: boolean;
  dashCooldown: number;
  dashCharges: number;
  maxDashCharges: number;
}

export interface SaveSlotSummary {
  slot: number;
  exists: boolean;
  starterChosen: boolean;
  starterSpeciesId?: string;
  leadSpeciesId?: string;
  leadName?: string;
  leadLevel?: number;
  partyCount: number;
  badgeCount: number;
  caughtCount: number;
  savedAt?: number;
}

// Round circular stadium arena (centered at 360, 230 with smooth radial boundary)
const ARENA = {
  cx: 360,
  cy: 230,
  radius: 380,
  left: 360 - 380,
  top: 230 - 380,
  right: 360 + 380,
  bottom: 230 + 380,
};

function clampToRoundArena(x: number, y: number, margin = 0): { x: number; y: number } {
  const maxR = Math.max(24, ARENA.radius - margin);
  const dx = x - ARENA.cx;
  const dy = y - ARENA.cy;
  const dist = Math.hypot(dx, dy);
  if (dist <= maxR) return { x, y };
  const s = maxR / (dist || 1);
  return { x: ARENA.cx + dx * s, y: ARENA.cy + dy * s };
}

function isOutsideRoundArena(x: number, y: number, extraMargin = 0): boolean {
  return Math.hypot(x - ARENA.cx, y - ARENA.cy) > ARENA.radius + extraMargin;
}

function randomPointInRoundArena(margin = 24): { x: number; y: number } {
  const maxR = Math.max(24, ARENA.radius - margin);
  const r = maxR * Math.sqrt(Math.random());
  const a = Math.random() * Math.PI * 2;
  return { x: ARENA.cx + Math.cos(a) * r, y: ARENA.cy + Math.sin(a) * r };
}

const PASSIVE_MP_PER_SEC = 1.0;
const PASSIVE_STAMINA_PER_SEC = 2.5;
const JUMP_STAMINA_COST = 8;
const DASH_STAMINA_COST = 14;
const DASH_COOLDOWN = 1.0;
const DASH_DURATION = 0.2;
const MAX_FLY_ENERGY = 100;
const FLY_DRAIN_PER_SEC = 4.0;
const FLY_REGEN_PER_SEC = 1.0;
const FLY_HOVER_Z = 42;

/**
 * Level-scaled energy charge rate (Lv.1: 16 EN/sec -> Lv.50+: 30 EN/sec).
 */
function getChargeMpPerSec(level: number): number {
  return getLevelChargeMpPerSec(level);
}

export type ObstacleKind = 'tree' | 'lake' | 'bush' | 'fence' | 'house' | 'block' | 'tower';

export interface BattleObstacle {
  kind: ObstacleKind;
  x: number;
  y: number;
  rx: number;
  ry: number;
  spriteId?: string;
}

const OBSTACLE_SPRITE_MAP: Record<ObstacleKind, string> = {
  tree: 'bf_tree',
  lake: 'bf_lake',
  bush: 'bf_bush',
  fence: 'bf_fence',
  house: 'bf_house',
  block: 'bf_block',
  tower: 'bf_tower',
};

const LAKE_SPRITE_VARIANTS: Array<{ id: string; rx: number; ry: number }> = [
  { id: 'bf_lake_1', rx: 44, ry: 24 },
  { id: 'bf_lake_2', rx: 42, ry: 26 },
  { id: 'bf_lake_3', rx: 32, ry: 30 },
  { id: 'bf_lake_4', rx: 40, ry: 27 },
];

const battleObstacleSpriteCache = new Map<string, HTMLImageElement | 'loading' | 'missing'>();

function getBattleObstacleSprite(id: string): HTMLImageElement | null {
  const cached = battleObstacleSpriteCache.get(id);
  if (cached instanceof HTMLImageElement) return cached.naturalWidth > 0 ? cached : null;
  if (cached === 'loading' || cached === 'missing') return null;

  battleObstacleSpriteCache.set(id, 'loading');
  const img = new Image();
  img.onload = () => battleObstacleSpriteCache.set(id, img);
  img.onerror = () => battleObstacleSpriteCache.set(id, 'missing');

  const embedded = (window as unknown as { __EMBEDDED_SPRITES__?: Record<string, string> })
    .__EMBEDDED_SPRITES__?.[id];
  img.src = embedded ? `data:image/png;base64,${embedded}` : `./sprites/${id}.png`;
  return null;
}

function preloadBattleObstacleSprites(): void {
  for (const id of [
    ...Object.values(OBSTACLE_SPRITE_MAP),
    ...LAKE_SPRITE_VARIANTS.map((v) => v.id),
    'bf_grass_floor',
    'tile_floor_lab',
  ]) {
    getBattleObstacleSprite(id);
  }
}

function getLocalDayKey(timestampMs = Date.now()): string {
  const d = new Date(timestampMs);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

const VENGEANCE_DAY_MS = 24 * 60 * 60 * 1000;

interface VengeanceRecord {
  species: string[];
  dayKey: string;
  updatedAt: number;
}

export type VoiceGroup =
  | 'brock'
  | 'misty_young'
  | 'aria_young'
  | 'trainer_female'
  | 'aria_young_v2'
  | 'charming_young'
  | 'chloe_young'
  | 'carmen_young'
  | 'gary'
  | 'joey'
  | 'bruno'
  | 'leo';

export class BattleScene {
  private party: PartyMember[] = [];
  private activePartyIndex = 0;
  private selectedMoveIndex = 1;
  private winStreak = 0;
  private currentEncounter: RandomEncounter = {
    species: POKEMON_SPECIES.pidgey,
    level: 1,
    isRare: false,
    arenaTheme: 'grass',
  };
  private caughtNames: string[] = [];

  private selectedItem: ItemKind = 'potion';
  private potions = 5;
  private ethers = 5;
  private pokeballCount = 10;

  private player!: Fighter;
  private enemy!: Fighter;
  private obstacles: BattleObstacle[] = [];
  private arenaAnimTime = 0;

  private attacks: ActiveAttack[] = [];
  private pokeballs: PokeballProjectile[] = [];
  private particles: Particle[] = [];
  private floatingTexts: FloatingText[] = [];

  private nextAttackId = 1;
  private shakeTimer = 0;
  private shakeIntensity = 0;
  private hitstopTimer = 0;
  private koSlowMoTimer = 0;
  private pendingKoSide: 'enemy' | 'player' | null = null;
  private activeBattleTrackId = 'bgm_battle_wild_1';
  private activeBattleTrackVol = 0.24;
  private bannerText = '';
  private bannerTimer = 0;
  private state: 'fighting' | 'victory' | 'defeat' = 'fighting';
  private isPaused = false;
  private menuOpen = false;
  private awaitingDraft = true;
  private battleMode: 'arena' | 'story_wild' = 'arena';
  private switchCutscene: PokeballCutsceneState | null = null;
  private switchCutsceneQueue: PokeballCutsceneState[] = [];
  private fatalityCutscene: FatalityCutsceneState | null = null;
  private trainerFatalityOccurred = false;
  private evolutionCutscene: EvolutionCutsceneState | null = null;
  private gymVictoryCutscene: GymVictoryCutsceneState | null = null;
  private wildVictoryCutscene: WildVictoryCutsceneState | null = null;
  private captureCutscene: CaptureCutsceneState | null = null;
  private frameErrorStreak = 0;
  private battlePinchBias = 1.0;
  private battleCamZoom = 1.35;
  private battleCamX = 0;
  private battleCamY = 0;
  private battleCamInitialized = false;
  private defeatFreezeTimer = 0;
  private defeatOpponentVictorySpriteId: string | null = null;
  private defeatOpponentName: string | null = null;
  private pendingDefeatRevertedEvo = false;
  private pendingStoryVictoryChoice: { enemyName: string; pokeballs: number } | null = null;
  private enemyTotalBattleXp = 0;
  private enemyXpGrantedSoFar = 0;
  private speciesDefeatCount = new Map<string, number>();
  private badges: string[] = [];
  private money = 3000;
  private itemBag: Record<string, number> = { potion: 5, ether: 5, poke_ball: 10 };
  private keyItems: string[] = [];
  private storyFlags: string[] = [];
  private hallOfFameCount = 0;
  private seenSpeciesIds = new Set<string>();
  private caughtSpeciesIds = new Set<string>();
  private wildTrackBag: number[] = [];
  private gymTrackBag: number[] = [];
  private brockVoiceBag: string[] = [];
  private brockKoVoiceBag: string[] = [];
  private brockWinVoiceBag: string[] = [];
  private brockLoseVoiceBag: string[] = [];
  private trainerFemaleVoiceBag: string[] = [];
  private trainerFemaleKoVoiceBag: string[] = [];
  private trainerFemaleWinVoiceBag: string[] = [];
  private trainerFemaleLoseVoiceBag: string[] = [];
  private ariaVoiceBag: string[] = [];
  private ariaKoVoiceBag: string[] = [];
  private ariaWinVoiceBag: string[] = [];
  private ariaLoseVoiceBag: string[] = [];
  private ariaV2VoiceBag: string[] = [];
  private ariaV2KoVoiceBag: string[] = [];
  private ariaV2WinVoiceBag: string[] = [];
  private ariaV2LoseVoiceBag: string[] = [];
  private charmingVoiceBag: string[] = [];
  private charmingKoVoiceBag: string[] = [];
  private charmingWinVoiceBag: string[] = [];
  private charmingLoseVoiceBag: string[] = [];
  private carmenVoiceBag: string[] = [];
  private carmenKoVoiceBag: string[] = [];
  private carmenWinVoiceBag: string[] = [];
  private carmenLoseVoiceBag: string[] = [];
  private mistyVoiceBag: string[] = [];
  private mistyKoVoiceBag: string[] = [];
  private mistyWinVoiceBag: string[] = [];
  private mistyLoseVoiceBag: string[] = [];
  private activeGymRoster: Array<{ speciesId: string; level: number }> = [];
  private activeGymInfo: {
    leaderName: string;
    leaderSpriteId: string;
    badgeName?: string;
    isGym: boolean;
    keepExactLevels?: boolean;
    voiceGroup?: VoiceGroup;
    posePrefix?: string;
    prizeMoney?: number;
    grantKeyItem?: string;
    grantStoryFlag?: string;
    isChampion?: boolean;
    victoryLines: string[];
  } | null = null;
  private preBattlePartySnapshot: Array<{
    species: PokemonSpecies;
    equippedMoves: [string, string, string, string];
    level: number;
    xp: number;
    stats: PartyMember['stats'];
  }> | null = null;
  private onMenuToggle?: (open: boolean) => void;
  private onDraftRequest?: () => void;
  private onStoryVictoryChoice?: (enemyName: string, pokeballs: number, isTrainerBattle?: boolean) => void;
  private onStoryBattleExit?: () => void;
  private onStoryBattleDefeat?: (revertedEvolution: boolean) => void;
  private killedTrainerSpecies = new Map<string, VengeanceRecord>();
  private isRevengeBattle = false;

  private pruneExpiredVengeance(saveIfChanged = false): boolean {
    const today = getLocalDayKey();
    const now = Date.now();
    let changed = false;
    for (const [k, rec] of Array.from(this.killedTrainerSpecies.entries())) {
      if (!rec || !Array.isArray(rec.species) || rec.species.length === 0 || rec.dayKey !== today || now - rec.updatedAt >= VENGEANCE_DAY_MS) {
        this.killedTrainerSpecies.delete(k);
        changed = true;
      }
    }
    if (changed && saveIfChanged && this.party === this.storyParty) {
      this.saveStoryState();
    }
    return changed;
  }

  public getKilledTrainerSpecies(trainerName: string): string[] {
    this.pruneExpiredVengeance(true);
    const key = trainerName.trim().toLowerCase();
    const rec = this.killedTrainerSpecies.get(key);
    return rec ? [...rec.species] : [];
  }

  constructor(
    private readonly input: InputManager,
    private readonly audio: AudioManager,
  ) {
    this.audio.preload([
      'melee_slash',
      'dash_tackle',
      'fire_cast',
      'fire_beam',
      'water_cast',
      'grass_cast',
      'electric_cast',
      'electric_beam',
      'aoe_burst',
      'hit_normal',
      'hit_super',
      'pokeball_throw',
      'catch_success',
      'switch_pokemon',
      'charge_aura',
      'charge_special',
      'charge_ready',
      'ice_cast',
      'psychic_cast',
      'ghost_cast',
      'rock_cast',
      'wind_cast',
      'poison_cast',
      'dragon_cast',
      'hyper_beam',
      'homing_launch',
      'sky_drop',
      'dash_whoosh',
      'jump_whoosh',
      'fatality_singularity',
      'fatality_frost_shatter',
      'fatality_orbital_laser',
      'ui_dialog_blip',
      'sfx_room_door',
      'voice_finish_him',
      'voice_fatality',
      'voice_despair_male_1',
      'voice_despair_male_2',
      'voice_despair_female_1',
      'voice_despair_female_2',
      'voice_grief_male_1',
      'voice_grief_male_2',
      'voice_grief_female_1',
      'voice_grief_female_2',
      'voice_revenge_intro_male_1',
      'voice_revenge_intro_male_2',
      'voice_revenge_intro_female_1',
      'voice_revenge_intro_female_2',
      'voice_revenge_lose1_male_1',
      'voice_revenge_lose1_male_2',
      'voice_revenge_lose1_female_1',
      'voice_revenge_lose1_female_2',
      'voice_revenge_lose2_male_1',
      'voice_revenge_lose2_male_2',
      'voice_revenge_lose2_female_1',
      'voice_revenge_lose2_female_2',
      'scream_female_desperate',
      'scream_female_desperate_2',
      'scream_male_desperate',
      'scream_male_desperate_2',
      ...['gary', 'joey', 'bruno', 'leo'].flatMap((n) => [
        `voice_${n}_intro`,
        `voice_${n}_ko`,
        `voice_${n}_win`,
        `voice_${n}_lose`,
      ]),
      'voice_v3_brock_01',
      'voice_v3_brock_02',
      ...[1, 2, 3, 4].map((i) => `voice_v3_brock_ko_${i}`),
      'voice_v3_brock_win_1',
      'voice_v3_brock_win_2',
      'voice_v3_brock_lose_1',
      'voice_v3_brock_lose_2',
      'voice_v3_misty_01',
      'voice_v3_misty_02',
      ...[1, 2, 3, 4].map((i) => `voice_v3_misty_ko_${i}`),
      'voice_v3_misty_win_1',
      'voice_v3_misty_win_2',
      'voice_v3_misty_lose_1',
      'voice_v3_misty_lose_2',
      ...Array.from({ length: 6 }, (_, i) => `voice_v3_aria_${String(i + 1).padStart(2, '0')}`),
      ...[1, 2, 3, 4].map((i) => `voice_v3_aria_ko_${i}`),
      ...[1, 2, 3].map((i) => `voice_v3_aria_win_${i}`),
      ...[1, 2, 3, 4].map((i) => `voice_v3_aria_lose_${i}`),
      ...Array.from({ length: 6 }, (_, i) => `voice_v3_charming_${String(i + 1).padStart(2, '0')}`),
      ...[1, 2, 3, 4].map((i) => `voice_v3_charming_ko_${i}`),
      ...[1, 2, 3].map((i) => `voice_v3_charming_win_${i}`),
      ...[1, 2, 3].map((i) => `voice_v3_charming_lose_${i}`),
      ...Array.from({ length: 6 }, (_, i) => `voice_v3_carmen_${String(i + 1).padStart(2, '0')}`),
      ...[1, 2, 3, 4].map((i) => `voice_v3_carmen_ko_${i}`),
      ...[1, 2, 3].map((i) => `voice_v3_carmen_win_${i}`),
      ...[1, 2, 3].map((i) => `voice_v3_carmen_lose_${i}`),
      ...ALL_SCREAM_IDS,
      ...VOICE_WINS_IDS,
    ]);
    preloadPokemonSprites(Object.keys(POKEMON_SPECIES));
    preloadVfxSprites();
    preloadFatalitySprites();
    preloadVictoryCutsceneSprites();
    preloadTrainerBattleSprites();
    preloadBattleObstacleSprites();
    this.setupInitialBackdrop();
  }

  private storyParty: PartyMember[] = [];
  private storyActiveIndex = 0;
  private starterChosen = false;
  private starterSpeciesId: string | undefined = undefined;
  private activeSaveSlot = 1;
  private readonly STORY_SAVE_KEY = 'pokemonbattle_story_save_v1';
  private readonly STORY_SLOT_PREFIX = 'pokemonbattle_story_slot_';
  private readonly ACTIVE_SLOT_KEY = 'pokemonbattle_active_slot';

  private getSlotKey(slot: number): string {
    return `${this.STORY_SLOT_PREFIX}${Math.max(1, Math.min(3, Math.floor(slot)))}`;
  }

  private migrateLegacySaveIfNeeded(): void {
    try {
      const legacy = window.localStorage.getItem(this.STORY_SAVE_KEY);
      if (legacy && !window.localStorage.getItem(this.getSlotKey(1))) {
        window.localStorage.setItem(this.getSlotKey(1), legacy);
      }
      const savedActive = Number(window.localStorage.getItem(this.ACTIVE_SLOT_KEY));
      if (savedActive >= 1 && savedActive <= 3) {
        this.activeSaveSlot = savedActive;
      }
    } catch {
      // ignore storage errors
    }
  }

  private setupInitialBackdrop(): void {
    this.migrateLegacySaveIfNeeded();
    this.loadStoryState();
    this.party =
      this.storyParty.length > 0
        ? this.storyParty
        : [createPartyMember(POKEMON_SPECIES.charmander, 5)];
    this.activePartyIndex = Math.min(this.storyActiveIndex, Math.max(0, this.party.length - 1));
    this.awaitingDraft = true;
    this.spawnNextRandomEncounter(true);
  }

  public getActiveSaveSlot(): number {
    return this.activeSaveSlot;
  }

  public hasStarterChosen(): boolean {
    return this.starterChosen && this.storyParty.length > 0;
  }

  public getStarterSpeciesId(): string | undefined {
    return this.starterSpeciesId;
  }

  public getStoryLeadMember(): PartyMember | null {
    return this.storyParty[this.storyActiveIndex] ?? this.storyParty[0] ?? null;
  }

  public chooseStarter(speciesId: 'bulbasaur' | 'charmander' | 'squirtle'): void {
    const sp = POKEMON_SPECIES[speciesId];
    if (!sp) return;
    this.storyParty = [createPartyMember(sp, 5)];
    this.storyActiveIndex = 0;
    this.starterChosen = true;
    this.starterSpeciesId = speciesId;
    this.party = this.storyParty;
    this.activePartyIndex = 0;
    this.saveStoryState();
  }

  public listSaveSlots(): SaveSlotSummary[] {
    this.migrateLegacySaveIfNeeded();
    const summaries: SaveSlotSummary[] = [];
    for (let slot = 1; slot <= 3; slot++) {
      try {
        const raw = window.localStorage.getItem(this.getSlotKey(slot));
        if (!raw) {
          summaries.push({
            slot,
            exists: false,
            starterChosen: false,
            partyCount: 0,
            badgeCount: 0,
            caughtCount: 0,
          });
          continue;
        }
        const data = JSON.parse(raw) as {
          activeIndex?: number;
          starterChosen?: boolean;
          starterSpeciesId?: string;
          savedAt?: number;
          badges?: string[];
          caughtNames?: string[];
          party?: Array<{ speciesId: string; level: number }>;
        };
        const partyArr = Array.isArray(data.party) ? data.party : [];
        const leadIdx = Math.max(0, Math.min(partyArr.length - 1, data.activeIndex ?? 0));
        const lead = partyArr[leadIdx];
        const leadSp = lead ? POKEMON_SPECIES[lead.speciesId] : undefined;
        const chosen = typeof data.starterChosen === 'boolean' ? data.starterChosen : partyArr.length > 0;
        summaries.push({
          slot,
          exists: true,
          starterChosen: chosen,
          starterSpeciesId: data.starterSpeciesId ?? lead?.speciesId,
          leadSpeciesId: leadSp?.id,
          leadName: leadSp?.name,
          leadLevel: lead?.level,
          partyCount: partyArr.length,
          badgeCount: Array.isArray(data.badges) ? data.badges.length : 0,
          caughtCount: Array.isArray(data.caughtNames) ? data.caughtNames.length : 0,
          savedAt: typeof data.savedAt === 'number' ? data.savedAt : undefined,
        });
      } catch {
        summaries.push({
          slot,
          exists: false,
          starterChosen: false,
          partyCount: 0,
          badgeCount: 0,
          caughtCount: 0,
        });
      }
    }
    return summaries;
  }

  public startNewStoryGame(slot: number): void {
    this.activeSaveSlot = Math.max(1, Math.min(3, Math.floor(slot)));
    try {
      window.localStorage.setItem(this.ACTIVE_SLOT_KEY, String(this.activeSaveSlot));
    } catch {
      // ignore
    }
    this.storyParty = [];
    this.storyActiveIndex = 0;
    this.starterChosen = false;
    this.starterSpeciesId = undefined;
    this.caughtNames = [];
    this.badges = [];
    this.money = 3000;
    this.itemBag = { potion: 5, ether: 5, poke_ball: 10 };
    this.keyItems = [];
    this.storyFlags = [];
    this.hallOfFameCount = 0;
    this.seenSpeciesIds.clear();
    this.caughtSpeciesIds.clear();
    this.speciesDefeatCount.clear();
    this.killedTrainerSpecies.clear();
    this.isRevengeBattle = false;
    this.potions = 5;
    this.ethers = 5;
    this.pokeballCount = 10;
    this.battleMode = 'story_wild';
    this.party = this.storyParty;
    this.activePartyIndex = 0;
    this.saveStoryState();
  }

  public loadStorySlot(slot: number): boolean {
    const clamped = Math.max(1, Math.min(3, Math.floor(slot)));
    this.activeSaveSlot = clamped;
    try {
      window.localStorage.setItem(this.ACTIVE_SLOT_KEY, String(clamped));
    } catch {
      // ignore
    }
    const loaded = this.loadStoryState(clamped);
    this.battleMode = 'story_wild';
    this.party = this.storyParty;
    this.activePartyIndex = Math.min(this.storyActiveIndex, Math.max(0, this.storyParty.length - 1));
    return loaded;
  }

  public deleteStorySlot(slot: number): void {
    const clamped = Math.max(1, Math.min(3, Math.floor(slot)));
    try {
      window.localStorage.removeItem(this.getSlotKey(clamped));
      if (clamped === 1) {
        window.localStorage.removeItem(this.STORY_SAVE_KEY);
      }
    } catch {
      // ignore
    }
    if (this.activeSaveSlot === clamped) {
      this.storyParty = [];
      this.storyActiveIndex = 0;
      this.starterChosen = false;
      this.starterSpeciesId = undefined;
      this.caughtNames = [];
      this.badges = [];
      this.money = 3000;
      this.itemBag = { potion: 5, ether: 5, poke_ball: 10 };
      this.keyItems = [];
      this.storyFlags = [];
      this.hallOfFameCount = 0;
      this.seenSpeciesIds.clear();
      this.caughtSpeciesIds.clear();
      this.speciesDefeatCount.clear();
      this.killedTrainerSpecies.clear();
      this.isRevengeBattle = false;
      this.potions = 5;
      this.ethers = 5;
      this.pokeballCount = 10;
      this.party = this.storyParty;
      this.activePartyIndex = 0;
    }
  }

  public enterStoryMode(): void {
    this.battleMode = 'story_wild';
    this.party = this.storyParty;
    this.activePartyIndex = Math.min(this.storyActiveIndex, Math.max(0, this.storyParty.length - 1));
  }

  public hasBadge(badgeName: string): boolean {
    return this.badges.includes(badgeName);
  }

  public getBadges(): string[] {
    return [...this.badges];
  }

  private syncLegacyItemCountsFromBag(): void {
    this.potions = Math.max(0, this.itemBag.potion ?? 0);
    this.ethers = Math.max(0, this.itemBag.ether ?? 0);
    this.pokeballCount =
      Math.max(0, this.itemBag.poke_ball ?? 0) +
      Math.max(0, this.itemBag.great_ball ?? 0) +
      Math.max(0, this.itemBag.ultra_ball ?? 0) +
      Math.max(0, this.itemBag.master_ball ?? 0);
  }

  public getMoney(): number {
    return this.money;
  }

  public addMoney(amount: number): void {
    this.money = Math.max(0, Math.min(999999, this.money + Math.floor(amount)));
    this.saveStoryState();
  }

  public getItemBag(): Record<string, number> {
    return { ...this.itemBag };
  }

  public addItem(itemId: string, qty = 1): void {
    if (!FIRERED_ITEMS[itemId] || qty <= 0) return;
    this.itemBag[itemId] = Math.min(99, (this.itemBag[itemId] ?? 0) + qty);
    this.syncLegacyItemCountsFromBag();
    this.saveStoryState();
  }

  public buyItem(itemId: string, qty = 1): { ok: boolean; message: string } {
    const def = FIRERED_ITEMS[itemId];
    if (!def || def.price <= 0) return { ok: false, message: 'That item is not for sale.' };
    const total = def.price * qty;
    if (this.money < total) {
      return { ok: false, message: `You don't have enough money! Need ₽${total}.` };
    }
    this.money -= total;
    this.itemBag[itemId] = Math.min(99, (this.itemBag[itemId] ?? 0) + qty);
    this.syncLegacyItemCountsFromBag();
    this.saveStoryState();
    return { ok: true, message: `Bought ${qty}× ${def.name} for ₽${total}!` };
  }

  public useMedicineItem(itemId: string, partyIndex: number): { ok: boolean; message: string } {
    const def = FIRERED_ITEMS[itemId];
    if (!def || def.category !== 'medicine') return { ok: false, message: 'Cannot use that item here.' };
    const count = this.itemBag[itemId] ?? 0;
    if (count <= 0) return { ok: false, message: `You are out of ${def.name}!` };
    const member = this.storyParty[partyIndex];
    if (!member) return { ok: false, message: 'Select a valid POKéMON.' };

    if (def.revive) {
      if (member.hp > 0) return { ok: false, message: `${member.species.name} hasn't fainted!` };
      member.hp = Math.max(1, Math.round(member.stats.maxHp * 0.5));
      member.mp = Math.round(member.stats.maxMp * 0.5);
    } else if (def.healMp && !def.healHp) {
      if (member.hp <= 0) return { ok: false, message: `${member.species.name} has fainted! Use a REVIVE first.` };
      if (member.mp >= member.stats.maxMp) return { ok: false, message: `${member.species.name}'s MP is already full!` };
      member.mp = Math.min(member.stats.maxMp, member.mp + def.healMp);
    } else if (def.healHp) {
      if (member.hp <= 0) return { ok: false, message: `${member.species.name} has fainted! Use a REVIVE first.` };
      if (member.hp >= member.stats.maxHp && (!def.healMp || member.mp >= member.stats.maxMp)) {
        return { ok: false, message: `${member.species.name} is already at full health!` };
      }
      member.hp = Math.min(member.stats.maxHp, member.hp + def.healHp);
      if (def.healMp) {
        member.mp = Math.min(member.stats.maxMp, member.mp + def.healMp);
      }
    } else {
      return { ok: false, message: 'It had no effect.' };
    }

    this.itemBag[itemId] = count - 1;
    if (this.itemBag[itemId] <= 0) delete this.itemBag[itemId];
    this.syncLegacyItemCountsFromBag();
    this.saveStoryState();
    return { ok: true, message: `Used ${def.name} on ${member.species.name}!` };
  }

  public getKeyItems(): string[] {
    return [...this.keyItems];
  }

  public hasKeyItem(id: string): boolean {
    return this.keyItems.includes(id);
  }

  public grantKeyItem(id: string): boolean {
    if (this.keyItems.includes(id)) return false;
    this.keyItems.push(id);
    this.saveStoryState();
    return true;
  }

  public getStoryFlags(): string[] {
    return [...this.storyFlags];
  }

  public hasStoryFlag(flag: string): boolean {
    return this.storyFlags.includes(flag);
  }

  public setStoryFlag(flag: string): void {
    if (!this.storyFlags.includes(flag)) {
      this.storyFlags.push(flag);
      this.saveStoryState();
    }
  }

  public getHallOfFameCount(): number {
    return this.hallOfFameCount;
  }

  public recordSeenSpecies(speciesId: string): void {
    if (POKEMON_SPECIES[speciesId]) this.seenSpeciesIds.add(speciesId);
  }

  public recordCaughtSpecies(speciesId: string): void {
    if (POKEMON_SPECIES[speciesId]) {
      this.seenSpeciesIds.add(speciesId);
      this.caughtSpeciesIds.add(speciesId);
    }
  }

  public getPokedexSeenIds(): string[] {
    const out = new Set(this.seenSpeciesIds);
    for (const m of this.storyParty) out.add(m.species.id);
    for (const id of this.caughtSpeciesIds) out.add(id);
    return Array.from(out);
  }

  public getPokedexCaughtIds(): string[] {
    const out = new Set(this.caughtSpeciesIds);
    for (const m of this.storyParty) out.add(m.species.id);
    return Array.from(out);
  }

  private drawFromShuffleBag(bag: number[], count: number): number {
    if (bag.length === 0) {
      for (let i = 1; i <= count; i++) bag.push(i);
      for (let i = bag.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [bag[i], bag[j]] = [bag[j], bag[i]];
      }
    }
    return bag.pop() ?? 1;
  }

  private nextWildTrackId(): string {
    return `bgm_battle_rock_${this.drawFromShuffleBag(this.wildTrackBag, 3)}`;
  }

  private nextGymTrackId(): string {
    return `bgm_battle_rock_${this.drawFromShuffleBag(this.gymTrackBag, 3)}`;
  }

  public resetStorySave(): void {
    this.startNewStoryGame(this.activeSaveSlot);
  }

  public saveStoryState(): void {
    if (this.party === this.storyParty) {
      this.storyActiveIndex = this.activePartyIndex;
    }
    for (const m of this.storyParty) {
      this.seenSpeciesIds.add(m.species.id);
      this.caughtSpeciesIds.add(m.species.id);
    }
    try {
      const payload = {
        hpScale3x: true,
        starterChosen: this.starterChosen,
        starterSpeciesId: this.starterSpeciesId,
        savedAt: Date.now(),
        activeIndex: this.storyActiveIndex,
        potions: this.potions,
        ethers: this.ethers,
        pokeballCount: this.pokeballCount,
        money: this.money,
        itemBag: this.itemBag,
        keyItems: this.keyItems,
        storyFlags: this.storyFlags,
        hallOfFameCount: this.hallOfFameCount,
        seenSpeciesIds: Array.from(this.seenSpeciesIds),
        caughtSpeciesIds: Array.from(this.caughtSpeciesIds),
        caughtNames: this.caughtNames,
        badges: this.badges,
        speciesDefeatCount: Array.from(this.speciesDefeatCount.entries()),
        killedTrainerSpecies: Array.from(this.killedTrainerSpecies.entries()),
        party: this.storyParty.map((m) => ({
          speciesId: m.species.id,
          gender: m.gender,
          equippedMoves: [...m.equippedMoves],
          level: m.level,
          xp: m.xp,
          hp: m.hp,
          mp: m.mp,
          stamina: m.stamina,
        })),
      };
      window.localStorage.setItem(this.getSlotKey(this.activeSaveSlot), JSON.stringify(payload));
    } catch {
      // ignore storage quota/privacy errors
    }
  }

  private loadStoryState(slot = this.activeSaveSlot): boolean {
    try {
      const raw = window.localStorage.getItem(this.getSlotKey(slot));
      if (raw) {
        const data = JSON.parse(raw) as {
          hpScale3x?: boolean;
          starterChosen?: boolean;
          starterSpeciesId?: string;
          activeIndex?: number;
          potions?: number;
          ethers?: number;
          pokeballCount?: number;
          money?: number;
          itemBag?: Record<string, number>;
          keyItems?: string[];
          storyFlags?: string[];
          hallOfFameCount?: number;
          seenSpeciesIds?: string[];
          caughtSpeciesIds?: string[];
          caughtNames?: string[];
          badges?: string[];
          savedAt?: number;
          speciesDefeatCount?: Array<[string, number]>;
          killedTrainerSpecies?: Array<[string, string[] | VengeanceRecord]>;
          party?: Array<{
            speciesId: string;
            gender?: 'male' | 'female';
            equippedMoves?: string[];
            level: number;
            xp: number;
            hp: number;
            mp: number;
            stamina: number;
          }>;
        };
        const hpSaveMult = data.hpScale3x ? 1 : 3;
        const restored: PartyMember[] = [];
        if (Array.isArray(data.party)) {
          for (const p of data.party) {
            const sp = POKEMON_SPECIES[p.speciesId];
            if (!sp) continue;
            const m = createPartyMember(sp, Math.max(1, Math.min(100, p.level || 5)));
            if (p.gender === 'male' || p.gender === 'female') m.gender = p.gender;
            if (Array.isArray(p.equippedMoves) && p.equippedMoves.length === 4) {
              const valid = p.equippedMoves.every((id) => typeof id === 'string' && Boolean(MOVES[id]));
              if (valid) {
                m.equippedMoves = [
                  p.equippedMoves[0],
                  p.equippedMoves[1],
                  p.equippedMoves[2],
                  p.equippedMoves[3],
                ];
              }
            }
            m.xp = Math.max(m.xp, p.xp || m.xp);
            const savedHp = typeof p.hp === 'number' ? p.hp * hpSaveMult : m.stats.maxHp;
            m.hp = Math.max(0, Math.min(m.stats.maxHp, savedHp));
            m.mp = Math.max(0, Math.min(m.stats.maxMp, p.mp ?? m.stats.maxMp));
            m.stamina = Math.max(0, Math.min(m.stats.maxStamina, p.stamina ?? m.stats.maxStamina));
            restored.push(m);
          }
        }
        this.storyParty = restored;
        this.storyActiveIndex = Math.max(0, Math.min(Math.max(0, restored.length - 1), data.activeIndex ?? 0));
        this.starterChosen =
          typeof data.starterChosen === 'boolean' ? data.starterChosen : restored.length > 0;
        this.starterSpeciesId = data.starterSpeciesId ?? restored[0]?.species.id;
        this.potions = typeof data.potions === 'number' ? data.potions : 5;
        this.ethers = typeof data.ethers === 'number' ? data.ethers : 5;
        this.pokeballCount = typeof data.pokeballCount === 'number' ? data.pokeballCount : 10;
        this.money = typeof data.money === 'number' ? data.money : 3000;
        this.itemBag =
          data.itemBag && typeof data.itemBag === 'object'
            ? { ...data.itemBag }
            : { potion: this.potions, ether: this.ethers, poke_ball: this.pokeballCount };
        this.syncLegacyItemCountsFromBag();
        this.keyItems = Array.isArray(data.keyItems) ? data.keyItems : [];
        this.storyFlags = Array.isArray(data.storyFlags) ? data.storyFlags : [];
        this.hallOfFameCount = typeof data.hallOfFameCount === 'number' ? data.hallOfFameCount : 0;
        this.seenSpeciesIds = new Set(Array.isArray(data.seenSpeciesIds) ? data.seenSpeciesIds : []);
        this.caughtSpeciesIds = new Set(Array.isArray(data.caughtSpeciesIds) ? data.caughtSpeciesIds : []);
        for (const m of restored) {
          this.seenSpeciesIds.add(m.species.id);
          this.caughtSpeciesIds.add(m.species.id);
        }
        this.caughtNames = Array.isArray(data.caughtNames) ? data.caughtNames : [];
        this.badges = Array.isArray(data.badges) ? data.badges : [];
        this.speciesDefeatCount = Array.isArray(data.speciesDefeatCount)
          ? new Map(data.speciesDefeatCount)
          : new Map();
        this.killedTrainerSpecies = new Map();
        const today = getLocalDayKey();
        const now = Date.now();
        const saveDayKey = typeof data.savedAt === 'number' ? getLocalDayKey(data.savedAt) : '';
        if (Array.isArray(data.killedTrainerSpecies)) {
          for (const [rawKey, rawVal] of data.killedTrainerSpecies) {
            const key = String(rawKey).trim().toLowerCase();
            if (!key) continue;
            if (Array.isArray(rawVal)) {
              // Legacy format without per-entry date: keep only if saved today
              if (saveDayKey === today && rawVal.length > 0) {
                this.killedTrainerSpecies.set(key, {
                  species: [...rawVal],
                  dayKey: today,
                  updatedAt: typeof data.savedAt === 'number' ? data.savedAt : now,
                });
              }
            } else if (
              rawVal &&
              typeof rawVal === 'object' &&
              Array.isArray(rawVal.species) &&
              rawVal.species.length > 0 &&
              rawVal.dayKey === today &&
              now - (rawVal.updatedAt ?? 0) < VENGEANCE_DAY_MS
            ) {
              this.killedTrainerSpecies.set(key, {
                species: [...rawVal.species],
                dayKey: rawVal.dayKey,
                updatedAt: rawVal.updatedAt,
              });
            }
          }
        }
        return true;
      }
    } catch {
      // fall through to fresh unsaved state
    }
    this.storyParty = [];
    this.storyActiveIndex = 0;
    this.starterChosen = false;
    this.starterSpeciesId = undefined;
    this.caughtNames = [];
    this.badges = [];
    this.money = 3000;
    this.itemBag = { potion: 5, ether: 5, poke_ball: 10 };
    this.keyItems = [];
    this.storyFlags = [];
    this.hallOfFameCount = 0;
    this.seenSpeciesIds.clear();
    this.caughtSpeciesIds.clear();
    this.speciesDefeatCount.clear();
    this.killedTrainerSpecies.clear();
    this.potions = 5;
    this.ethers = 5;
    this.pokeballCount = 10;
    return false;
  }

  public setMenuToggleListener(cb: (open: boolean) => void): void {
    this.onMenuToggle = cb;
  }

  public setDraftRequestListener(cb: () => void): void {
    this.onDraftRequest = cb;
  }

  public setStoryBattleListeners(
    onVictoryChoice: (enemyName: string, pokeballs: number, isTrainerBattle?: boolean) => void,
    onBattleExit: () => void,
    onBattleDefeat?: (revertedEvolution: boolean) => void,
  ): void {
    this.onStoryVictoryChoice = onVictoryChoice;
    this.onStoryBattleExit = onBattleExit;
    this.onStoryBattleDefeat = onBattleDefeat;
  }

  public requestNewDraft(): void {
    this.closeMenu();
    this.isPaused = false;
    this.awaitingDraft = true;
    this.onDraftRequest?.();
  }

  public startArenaWithTeam(speciesIds: string[]): void {
    // Preserve Story Mode team untouched when entering Arena Mode!
    this.saveStoryState();
    const validSpecies = speciesIds
      .map((id) => POKEMON_SPECIES[id])
      .filter((sp): sp is NonNullable<typeof sp> => Boolean(sp));

    const team = validSpecies.length > 0 ? validSpecies : [POKEMON_SPECIES.charmander, POKEMON_SPECIES.squirtle, POKEMON_SPECIES.bulbasaur];
    this.battleMode = 'arena';
    this.activeGymRoster = [];
    this.activeGymInfo = null;
    this.gymVictoryCutscene = null;
    this.defeatFreezeTimer = 0;
    // In Arena Mode, ALL Pokémon are Lv. 50!
    this.party = team.map((sp) => createPartyMember(sp, 50));
    this.activePartyIndex = 0;
    this.selectedMoveIndex = 1;
    this.winStreak = 0;
    this.potions = 5;
    this.ethers = 5;
    this.pokeballCount = 10;
    this.selectedItem = 'potion';
    this.isPaused = false;
    this.menuOpen = false;
    this.awaitingDraft = false;
    this.onMenuToggle?.(false);
    this.spawnNextRandomEncounter(false);
  }

  public startSandboxAll151(): void {
    this.saveStoryState();
    this.battleMode = 'arena';
    this.activeGymRoster = [];
    this.activeGymInfo = null;
    this.gymVictoryCutscene = null;
    this.defeatFreezeTimer = 0;
    this.party = ALL_SPECIES_SORTED.map((sp) => createPartyMember(sp, 50));
    const charmanderIdx = this.party.findIndex((m) => m.species.id === 'charmander');
    this.activePartyIndex = charmanderIdx >= 0 ? charmanderIdx : 0;
    this.selectedMoveIndex = 1;
    this.winStreak = 0;
    this.potions = 10;
    this.ethers = 10;
    this.pokeballCount = 20;
    this.selectedItem = 'potion';
    this.isPaused = false;
    this.menuOpen = false;
    this.awaitingDraft = false;
    this.onMenuToggle?.(false);
    this.spawnNextRandomEncounter(false);
  }

  public getTrainerSummary(): {
    partyCount: number;
    caughtCount: number;
    winStreak: number;
    speciesDefeated: number;
    badges: string[];
  } {
    let totalDefeats = 0;
    for (const c of this.speciesDefeatCount.values()) totalDefeats += c;
    return {
      partyCount: this.party.length,
      caughtCount: this.caughtNames.length,
      winStreak: this.winStreak,
      speciesDefeated: totalDefeats,
      badges: [...this.badges],
    };
  }

  private pullFromVoiceBag(bag: string[], pool: string[]): string {
    if (bag.length === 0) {
      bag.push(...pool);
      for (let i = bag.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [bag[i], bag[j]] = [bag[j], bag[i]];
      }
    }
    return bag.pop()!;
  }

  private playOpponentVoice(
    group: VoiceGroup | undefined,
    phase: 'intro' | 'ko' | 'win' | 'lose',
  ): string | null {
    if (!group) return null;
    let id: string;
    let quote: string | null = null;
    if (group === 'gary' || group === 'joey' || group === 'bruno' || group === 'leo') {
      id = `voice_${group}_${phase}`;
      if (phase === 'ko') {
        const koMap: Record<'gary' | 'joey' | 'bruno' | 'leo', string> = {
          gary: 'Lucky shot! Go, next Pokémon!',
          joey: "Whoa! Okay, you're up next!",
          bruno: 'Ha! Strong hit! Here comes my next one!',
          leo: 'Nice move! Sending out my next partner!',
        };
        quote = koMap[group];
      }
      this.audio.play(id, 0.44);
      return quote;
    }
    if (group === 'brock') {
      if (phase === 'intro') {
        id = this.pullFromVoiceBag(this.brockVoiceBag, ['voice_v3_brock_01', 'voice_v3_brock_02']);
      } else if (phase === 'ko') {
        id = this.pullFromVoiceBag(
          this.brockKoVoiceBag,
          [1, 2, 3, 4].map((i) => `voice_v3_brock_ko_${i}`),
        );
        const koQuotes: Record<string, string> = {
          voice_v3_brock_ko_1: "DAMMIT!! You won't get away with this!!",
          voice_v3_brock_ko_2: "ARGH!! My rock defense isn't broken yet!!",
          voice_v3_brock_ko_3: "IMPRESSIVE HIT!! My real power starts NOW!!",
          voice_v3_brock_ko_4: 'YOU TOOK THAT ONE DOWN?! Step up to my next fighter!!',
        };
        quote = koQuotes[id] ?? "DAMMIT!! You won't get away with this!!";
      } else if (phase === 'win') {
        id = this.pullFromVoiceBag(this.brockWinVoiceBag, [
          'voice_v3_brock_win_1',
          'voice_v3_brock_win_2',
        ]);
      } else {
        id = this.pullFromVoiceBag(this.brockLoseVoiceBag, [
          'voice_v3_brock_lose_1',
          'voice_v3_brock_lose_2',
        ]);
      }
    } else if (group === 'misty_young') {
      if (phase === 'intro') {
        id = this.pullFromVoiceBag(this.mistyVoiceBag, ['voice_v3_misty_01', 'voice_v3_misty_02']);
      } else if (phase === 'ko') {
        id = this.pullFromVoiceBag(
          this.mistyKoVoiceBag,
          [1, 2, 3, 4].map((i) => `voice_v3_misty_ko_${i}`),
        );
        const koQuotes: Record<string, string> = {
          voice_v3_misty_ko_1: "HEY, DAMMIT!! You won't get away with splashing my partner like that!!",
          voice_v3_misty_ko_2: "ARGH!! No way!! Now I'm bringing out the tidal wave!!",
          voice_v3_misty_ko_3: "WHOA, LUCKY HIT!! Let's see you survive my next Water Pokémon!!",
          voice_v3_misty_ko_4: "UGH, SO ANNOYING!! You're not beating Cerulean Gym that easily!!",
        };
        quote = koQuotes[id] ?? "HEY, DAMMIT!! You won't get away with that!!";
      } else if (phase === 'win') {
        id = this.pullFromVoiceBag(this.mistyWinVoiceBag, [
          'voice_v3_misty_win_1',
          'voice_v3_misty_win_2',
        ]);
      } else {
        id = this.pullFromVoiceBag(this.mistyLoseVoiceBag, [
          'voice_v3_misty_lose_1',
          'voice_v3_misty_lose_2',
        ]);
      }
    } else if (
      group === 'aria_young_v2' ||
      group === 'charming_young' ||
      group === 'chloe_young' ||
      group === 'carmen_young'
    ) {
      const cfg =
        group === 'aria_young_v2'
          ? {
              pre: 'voice_v3_aria',
              bags: [
                this.ariaV2VoiceBag,
                this.ariaV2KoVoiceBag,
                this.ariaV2WinVoiceBag,
                this.ariaV2LoseVoiceBag,
              ],
              // Exclude _03 ("Route Two") so Aria's lines match Route 1 Forest Gate
              intros: ['voice_v3_aria_01', 'voice_v3_aria_02', 'voice_v3_aria_04', 'voice_v3_aria_05', 'voice_v3_aria_06'],
              kos: ['voice_v3_aria_ko_1', 'voice_v3_aria_ko_2', 'voice_v3_aria_ko_3', 'voice_v3_aria_ko_4'],
              wins: ['voice_v3_aria_win_1', 'voice_v3_aria_win_2', 'voice_v3_aria_win_3'],
              loses: ['voice_v3_aria_lose_1', 'voice_v3_aria_lose_2', 'voice_v3_aria_lose_3', 'voice_v3_aria_lose_4'],
              koQuotes: [
                "DAMMIT!! You are NOT getting away with this!!",
                "ARGH!! Now you made me REALLY mad!!",
                "HEY, LUCKY HIT!! Watch what my next partner does!!",
                "UGH, DAMMIT!! This battle is NOT over yet!!",
              ],
            }
          : group === 'charming_young'
            ? {
                pre: 'voice_v3_charming',
                bags: [
                  this.charmingVoiceBag,
                  this.charmingKoVoiceBag,
                  this.charmingWinVoiceBag,
                  this.charmingLoseVoiceBag,
                ],
                // Exclude _02 & _win_2 (mentioned Pidgeotto which she doesn't have) and _04 (forest)
                intros: ['voice_v3_charming_01', 'voice_v3_charming_03', 'voice_v3_charming_05', 'voice_v3_charming_06'],
                kos: ['voice_v3_charming_ko_1', 'voice_v3_charming_ko_2', 'voice_v3_charming_ko_3', 'voice_v3_charming_ko_4'],
                wins: ['voice_v3_charming_win_1', 'voice_v3_charming_win_3'],
                loses: ['voice_v3_charming_lose_2', 'voice_v3_charming_lose_3'],
                koQuotes: [
                  "HEY, DAMMIT!! You won't get away with that!!",
                  'WHAT?! HOW DARE YOU!! No more playing nice!!',
                  'UGH, SO RUDE!! That REALLY ticked me off!!',
                  'ARGH, DAMMIT!! You are NOT winning this!!',
                ],
              }
            : group === 'chloe_young'
              ? {
                  pre: 'voice_v3_charming',
                  bags: [
                    this.charmingVoiceBag,
                    this.charmingKoVoiceBag,
                    this.charmingWinVoiceBag,
                    this.charmingLoseVoiceBag,
                  ],
                  // Forest-accurate & general lines for Chloe (no Route 1 or Pidgeotto mentions!)
                  intros: ['voice_v3_charming_04', 'voice_v3_charming_03', 'voice_v3_charming_06'],
                  kos: ['voice_v3_charming_ko_1', 'voice_v3_charming_ko_2', 'voice_v3_charming_ko_3', 'voice_v3_charming_ko_4'],
                  wins: ['voice_v3_charming_win_3'],
                  loses: ['voice_v3_charming_lose_2', 'voice_v3_charming_lose_3'],
                  koQuotes: [
                    "HEY, DAMMIT!! You won't get away with that!!",
                    'WHAT?! HOW DARE YOU!! No more playing nice!!',
                    'UGH, SO RUDE!! That REALLY ticked me off!!',
                    'ARGH, DAMMIT!! You are NOT winning this!!',
                  ],
                }
              : {
                  pre: 'voice_v3_carmen',
                  bags: [
                    this.carmenVoiceBag,
                    this.carmenKoVoiceBag,
                    this.carmenWinVoiceBag,
                    this.carmenLoseVoiceBag,
                  ],
                  // Exclude _02 (mentioned Rattata and Machoke which Carmen doesn't have!)
                  intros: ['voice_v3_carmen_01', 'voice_v3_carmen_03', 'voice_v3_carmen_04', 'voice_v3_carmen_05', 'voice_v3_carmen_06'],
                  kos: ['voice_v3_carmen_ko_1', 'voice_v3_carmen_ko_2', 'voice_v3_carmen_ko_3', 'voice_v3_carmen_ko_4'],
                  wins: ['voice_v3_carmen_win_1', 'voice_v3_carmen_win_2', 'voice_v3_carmen_win_3'],
                  loses: ['voice_v3_carmen_lose_1', 'voice_v3_carmen_lose_2', 'voice_v3_carmen_lose_3'],
                  koQuotes: [
                    "DAMMIT!! You broke my rhythm!! You won't get away with this!!",
                    "ARGH!! Now I'm turning up the HEAT!!",
                    'UGH, DAMMIT!! Watch how hard my next partner strikes!!',
                    'HEY!! Nobody knocks us down like that!!',
                  ],
                };

      if (phase === 'intro') {
        id = this.pullFromVoiceBag(cfg.bags[0], cfg.intros);
      } else if (phase === 'ko') {
        id = this.pullFromVoiceBag(cfg.bags[1], cfg.kos);
        const idx = Number(id.split('_').pop()) || 1;
        quote = cfg.koQuotes[(idx - 1) % cfg.koQuotes.length];
      } else if (phase === 'win') {
        id = this.pullFromVoiceBag(cfg.bags[2], cfg.wins);
      } else {
        id = this.pullFromVoiceBag(cfg.bags[3], cfg.loses);
      }
    } else {
      // Legacy voices preserved on disk for future older NPCs (filtering out lines that said 'trainer')
      const pre = group === 'aria_young' ? 'voice_aria' : 'voice_trainer_f';
      const bags =
        group === 'aria_young'
          ? [this.ariaVoiceBag, this.ariaKoVoiceBag, this.ariaWinVoiceBag, this.ariaLoseVoiceBag]
          : [
              this.trainerFemaleVoiceBag,
              this.trainerFemaleKoVoiceBag,
              this.trainerFemaleWinVoiceBag,
              this.trainerFemaleLoseVoiceBag,
            ];
      if (phase === 'intro') {
        const safeNums = [1, 3, 4, 5, 6, 7, 8, 10, 11, 13, 15, 16];
        const pool = safeNums.map((n) => `${pre}_${String(n).padStart(2, '0')}`);
        id = this.pullFromVoiceBag(bags[0], pool);
      } else if (phase === 'ko') {
        id = this.pullFromVoiceBag(bags[1], [1, 2, 3, 4, 5, 6].map((i) => `${pre}_ko_${i}`));
        const idx = Number(id.split('_').pop()) || 1;
        const koQuotes = [
          "Dammit! You won't get away with this!",
          'Wow, I underestimated you! No more holding back!',
          'Hey, lucky shot! Try that on my next partner!',
          "Whoa, you knocked them out?! This battle isn't over!",
          "Ugh, dammit! Let's see how long your luck lasts!",
          "Wow, you're way stronger than you look!",
        ];
        quote = koQuotes[(idx - 1) % koQuotes.length];
      } else if (phase === 'win') {
        id = this.pullFromVoiceBag(bags[2], [1, 2, 3, 4].map((i) => `${pre}_win_${i}`));
      } else {
        id = this.pullFromVoiceBag(bags[3], [1, 2, 3].map((i) => `${pre}_lose_${i}`));
      }
    }
    this.audio.playVoice(id, 0.95);
    return quote;
  }

  public startGymBattle(
    leaderInfo: {
      leaderName: string;
      leaderSpriteId: string;
      badgeName?: string;
      isGym: boolean;
      keepExactLevels?: boolean;
      voiceGroup?: VoiceGroup;
      posePrefix?: string;
      powerTier?: 'weak' | 'normal' | 'strong';
      prizeMoney?: number;
      grantKeyItem?: string;
      grantStoryFlag?: string;
      isChampion?: boolean;
      victoryLines: string[];
    },
    roster: Array<{ speciesId: string; level: number }>,
    randomTeamCount?: number,
    allowedObstacles?: ObstacleKind[],
  ): void {
    if (this.storyParty.length === 0) return;

    const powerTier = leaderInfo.powerTier ?? (leaderInfo.isGym ? 'strong' : 'normal');
    // Weak trainers bring 1 fewer Pokémon when player has 3+, while normal/strong trainers match player party size
    const baseCount = Math.max(1, this.storyParty.length);
    const targetCount = powerTier === 'weak' && baseCount >= 3 ? baseCount - 1 : baseCount;
    const basePoolIds: string[] = [];

    if (randomTeamCount && randomTeamCount > 0 && roster.length === 0) {
      // Deterministic base Grass/Bug roster (never changes unless killed in a Fatality!)
      basePoolIds.push(
        'bulbasaur',
        'oddish',
        'bellsprout',
        'caterpie',
        'weedle',
        'paras',
        'venonat',
        'exeggcute',
        'tangela',
      );
    } else {
      for (const entry of roster) {
        if (POKEMON_SPECIES[entry.speciesId]) {
          basePoolIds.push(entry.speciesId);
        }
      }
    }

    if (basePoolIds.length === 0) {
      basePoolIds.push('pidgey');
    }

    // Exclude any Pokémon previously killed via Fatality for this trainer so they only replace killed ones!
    const killedList = !leaderInfo.isGym ? this.getKilledTrainerSpecies(leaderInfo.leaderName) : [];
    const killedSet = new Set(killedList);
    this.isRevengeBattle = killedList.length > 0;

    const trainerTypes = new Set(
      basePoolIds.flatMap((id) => POKEMON_SPECIES[id]?.types ?? []),
    );
    const livingBasePool = basePoolIds.filter((id) => !killedSet.has(id));
    // Deterministic Phase 1 fallback pools (sorted by dexNumber, never randomized!)
    const sameTypeExtras = ALL_SPECIES_SORTED.filter(
      (sp) =>
        getMinSpawnLevel(sp.id) === 1 &&
        !livingBasePool.includes(sp.id) &&
        !killedSet.has(sp.id) &&
        sp.types.some((t) => trainerTypes.has(t)),
    );
    const anyLivingFallback = ALL_SPECIES_SORTED.filter(
      (sp) =>
        getMinSpawnLevel(sp.id) === 1 &&
        !livingBasePool.includes(sp.id) &&
        !killedSet.has(sp.id),
    );

    const speciesSequence: string[] = [];
    for (let i = 0; i < targetCount; i++) {
      if (i < livingBasePool.length) {
        speciesSequence.push(livingBasePool[i]);
      } else if (sameTypeExtras.length > 0) {
        speciesSequence.push(sameTypeExtras.shift()!.id);
      } else if (anyLivingFallback.length > 0) {
        speciesSequence.push(anyLivingFallback.shift()!.id);
      } else {
        speciesSequence.push(basePoolIds[i % basePoolIds.length]);
      }
    }

    const effectiveTier = this.isRevengeBattle ? 'strong' : powerTier;
    const levelDelta =
      effectiveTier === 'weak' ? -2 : effectiveTier === 'strong' ? (this.isRevengeBattle ? 4 : 2) : 0;

    const finalRoster: Array<{ speciesId: string; level: number }> =
      speciesSequence.map((speciesId, idx) => {
        const pm = this.storyParty[idx] ?? this.storyParty[0];
        return {
          speciesId,
          level: Math.max(2, Math.min(100, pm.level + levelDelta)),
        };
      });

    if (finalRoster.length === 0) return;
    this.trainerFatalityOccurred = false;
    this.activeGymInfo = leaderInfo;
    this.activeGymRoster = finalRoster.slice(1);
    const first = finalRoster[0];
    this.startWildStoryBattle(first.speciesId, first.level, true, allowedObstacles);

    // Play actor-matched Revenge Intro voice if trainer is avenging a murdered Pokémon, else normal intro!
    if (this.isRevengeBattle) {
      const gender = this.getTrainerGender(leaderInfo);
      const slot = this.getTrainerActorSlot(leaderInfo);
      this.audio.play(`voice_revenge_intro_${gender}_${slot}`, 0.96);
      const killedNames = killedList
        .slice(0, 2)
        .map((id) => POKEMON_SPECIES[id]?.name.toUpperCase() ?? id.toUpperCase())
        .join(' & ');
      this.showBanner(
        `🔥 VENGEANCE BATTLE!! ${leaderInfo.leaderName.toUpperCase()} SWORE TO AVENGE ${killedNames}!!`,
        4.2,
      );
    } else {
      this.playOpponentVoice(leaderInfo.voiceGroup, 'intro');
    }

    // Chain BOTH send-out animations: Enemy Trainer throws & slides right -> Red (back view) throws & slides left!
    const leadSpecies = POKEMON_SPECIES[first.speciesId] ?? POKEMON_SPECIES.pidgey;
    const enemyThrowSprite = this.getOpponentPoseSprite(leaderInfo, 'throw') ?? undefined;
    this.triggerSwitchCutscene(leadSpecies, leaderInfo.leaderName, true, enemyThrowSprite);
    this.triggerSwitchCutscene(this.player.member.species, undefined, false, 'red_throw_back');
  }

  private getOpponentPoseSprite(
    info: { voiceGroup?: VoiceGroup; posePrefix?: string } | null | undefined,
    pose: 'throw' | 'victory' | 'defeat',
  ): string | null {
    if (!info) return null;
    const prefix =
      info.posePrefix ??
      (info.voiceGroup === 'brock' ? 'brock' : info.voiceGroup ? 'aria' : null);
    return prefix ? `${prefix}_${pose}` : null;
  }

  public startWildStoryBattle(
    speciesId: string,
    level = 5,
    isGymBattle = false,
    allowedObstacles?: ObstacleKind[],
  ): void {
    preloadPokemonSkeleton(speciesId);
    this.battleMode = 'story_wild';
    if (!isGymBattle) {
      this.activeGymRoster = [];
      this.activeGymInfo = null;
    }
    if (this.storyParty.length === 0) {
      this.loadStoryState();
    }
    // Always use the persistent Story Mode party — NEVER wipe back to Lv.5!
    this.party = this.storyParty;
    // Recover HP between battles (never mid-battle between trainer Pokémon or switches!)
    for (const m of this.party) {
      m.hp = m.stats.maxHp;
    }
    this.activePartyIndex = Math.min(this.storyActiveIndex, Math.max(0, this.party.length - 1));
    this.storyActiveIndex = this.activePartyIndex;

    const activeMember = this.party[this.activePartyIndex];
    // Energy (MP) does NOT recover between battles — only in-battle CHG, Ethers, or Pokémon Center!
    activeMember.stamina = activeMember.stats.maxStamina;
    activeMember.flyEnergy = MAX_FLY_ENERGY;

    const wildSpecies = POKEMON_SPECIES[speciesId] ?? POKEMON_SPECIES.pidgey;
    this.seenSpeciesIds.add(wildSpecies.id);
    const isGymArena = Boolean(this.activeGymInfo?.isGym);
    this.currentEncounter = {
      species: wildSpecies,
      level,
      isRare: false,
      arenaTheme: isGymArena ? 'gym' : 'grass',
    };

    this.isPaused = false;
    this.menuOpen = false;
    this.awaitingDraft = false;
    this.switchCutscene = null;
    this.switchCutsceneQueue = [];
    this.fatalityCutscene = null;
    this.evolutionCutscene = null;
    this.gymVictoryCutscene = null;
    this.wildVictoryCutscene = null;
    this.captureCutscene = null;
    this.koSlowMoTimer = 0;
    this.pendingKoSide = null;
    this.defeatFreezeTimer = 0;
    this.defeatOpponentVictorySpriteId = null;
    this.defeatOpponentName = null;
    this.pendingStoryVictoryChoice = null;
    const baseXp = calcBattleXpReward(wildSpecies.dexNumber, level, isGymBattle);
    const xpMult = isGymBattle ? 1.0 : this.getSpeciesXpMultiplier(wildSpecies.id);
    this.enemyTotalBattleXp = Math.max(1, Math.round(baseXp * xpMult));
    this.enemyXpGrantedSoFar = 0;
    this.snapshotPartyBeforeBattle();
    this.onMenuToggle?.(false);

    this.audio.setMusicDuck(false);
    this.activeBattleTrackId = isGymBattle ? this.nextGymTrackId() : this.nextWildTrackId();
    this.activeBattleTrackVol = isGymBattle ? 0.28 : 0.24;
    this.audio.playMusic(this.activeBattleTrackId, this.activeBattleTrackVol);

    const effectiveAllowed = allowedObstacles ?? (isGymArena ? ['block'] : ['tree', 'bush']);
    this.generateBattleObstacles(effectiveAllowed);
    this.battleCamInitialized = false;
    this.player = this.makeFighter(activeMember, false, 156, 240, 1, 0);
    this.enemy = this.makeFighter(createPartyMember(wildSpecies, level), true, 564, 240, -1, 0);
    this.attacks = [];
    this.pokeballs = [];
    this.particles = [];
    this.floatingTexts = [];
    this.state = 'fighting';
    const deflatorTag = !isGymBattle && xpMult < 0.995 ? ` (XP ${Math.round(xpMult * 100)}%)` : '';
    const leaderName = this.activeGymInfo?.leaderName ?? 'BROCK';
    const titlePrefix = this.activeGymInfo?.isGym ? 'GYM LEADER ' : '';
    this.showBanner(
      isGymBattle
        ? `${titlePrefix}${leaderName.toUpperCase()} sent out ${wildSpecies.name}!`
        : `Wild ${wildSpecies.name} appeared!${deflatorTag}`,
      2.4,
    );

    // In wild battles, immediately run Red's back-view Poké Ball throw animation!
    if (!isGymBattle) {
      this.triggerSwitchCutscene(activeMember.species, undefined, false, 'red_throw_back');
    }
  }

  public healPartyFull(): void {
    for (const m of this.party) {
      m.hp = m.stats.maxHp;
      m.mp = m.stats.maxMp;
      m.stamina = m.stats.maxStamina;
      m.flyEnergy = MAX_FLY_ENERGY;
      m.cooldowns = {};
    }
    if (this.party === this.storyParty) this.saveStoryState();
  }

  private getSpeciesXpMultiplier(speciesId: string): number {
    const priorDefeats = this.speciesDefeatCount.get(speciesId) ?? 0;
    // -4% compounding deflator per prior defeat of this species (floored at 20%)
    return Math.max(0.2, Math.pow(0.96, priorDefeats));
  }

  private snapshotPartyBeforeBattle(): void {
    this.preBattlePartySnapshot = this.party.map((m) => ({
      species: m.species,
      equippedMoves: [...m.equippedMoves] as [string, string, string, string],
      level: m.level,
      xp: m.xp,
      stats: { ...m.stats },
    }));
  }

  private rollbackPartyAfterDefeat(): boolean {
    let revertedEvolution = false;
    if (this.preBattlePartySnapshot) {
      this.party.forEach((m, idx) => {
        const snap = this.preBattlePartySnapshot?.[idx];
        if (!snap) return;
        if (m.species.id !== snap.species.id) {
          revertedEvolution = true;
        }
        m.species = snap.species;
        m.equippedMoves = [...snap.equippedMoves] as [string, string, string, string];
        m.level = snap.level;
        m.xp = snap.xp;
        m.stats = { ...snap.stats };
        m.hp = m.stats.maxHp;
        m.mp = m.stats.maxMp;
        m.stamina = m.stats.maxStamina;
        m.flyEnergy = MAX_FLY_ENERGY;
        m.cooldowns = {};
      });
    } else {
      for (const m of this.party) {
        m.hp = m.stats.maxHp;
        m.mp = m.stats.maxMp;
        m.stamina = m.stats.maxStamina;
        m.flyEnergy = MAX_FLY_ENERGY;
      }
    }
    if (this.party === this.storyParty) this.saveStoryState();
    return revertedEvolution;
  }

  private openWildVictoryCutscene(
    title: string,
    subtitle: string,
    lines: string[],
    opponentSpriteId?: string,
  ): void {
    this.audio.setMusicDuck(false);
    this.audio.playMusic('bgm_wild_victory', 0.28);
    this.wildVictoryCutscene = {
      title,
      subtitle,
      winnerSpecies: this.player.member.species,
      opponentSpriteId,
      lines,
      lineIndex: 0,
      elapsed: 0,
    };
  }

  public captureDefeatedWild(): {
    started: boolean;
    caught: boolean;
    message: string;
    pokeballs: number;
  } {
    if (this.pokeballCount <= 0) {
      return { started: false, caught: false, message: 'No Poké Balls left!', pokeballs: 0 };
    }
    this.pokeballCount -= 1;
    this.audio.play('pokeball_throw', 0.3);

    // 50/50 capture chance; on fail, 50/50 between hitting the Poké Ball back ('deflect') or dodging ('dodge') then running away!
    const succeeded = Math.random() < 0.5;
    const outcome: CaptureOutcome = succeeded
      ? 'success'
      : Math.random() < 0.5
        ? 'deflect'
        : 'dodge';

    this.captureCutscene = {
      species: this.enemy.member.species,
      level: this.enemy.member.level,
      outcome,
      elapsed: 0,
      duration: CAPTURE_CUTSCENE_DURATION,
      sfxImpactPlayed: false,
      sfxEndPlayed: false,
    };

    if (this.party === this.storyParty) this.saveStoryState();
    return {
      started: true,
      caught: succeeded,
      message: '',
      pokeballs: this.pokeballCount,
    };
  }

  public leaveWildBattle(showVictoryCutscene = true): void {
    for (const m of this.party) {
      if (m.hp > 0) {
        // Energy (MP) does NOT refill between battles!
        m.stamina = m.stats.maxStamina;
        m.flyEnergy = MAX_FLY_ENERGY;
      }
    }
    if (this.party === this.storyParty) this.saveStoryState();
    if (this.activeGymInfo && !this.activeGymInfo.isGym) {
      this.continueOrFinishTrainerBattle();
      return;
    }
    if (showVictoryCutscene && this.battleMode === 'story_wild' && !this.wildVictoryCutscene) {
      const foeName = this.enemy.member.species.name;
      this.openWildVictoryCutscene(
        'VICTORY!',
        `${this.player.member.species.name.toUpperCase()} WINS!`,
        [
          `Wild ${foeName} was defeated!`,
          `${this.player.member.species.name} gained +${this.enemyTotalBattleXp} XP!`,
        ],
      );
      return;
    }
    this.onStoryBattleExit?.();
  }

  private getTrainerGender(info: { voiceGroup?: VoiceGroup; leaderSpriteId: string }): 'male' | 'female' {
    const vg = info.voiceGroup ?? '';
    const sp = info.leaderSpriteId.toLowerCase();
    if (
      vg === 'aria_young_v2' ||
      vg === 'charming_young' ||
      vg === 'carmen_young' ||
      vg === 'misty_young' ||
      sp.includes('female') ||
      sp.includes('dancer') ||
      sp.includes('charming') ||
      sp.includes('misty') ||
      sp.includes('lass') ||
      sp.includes('beauty')
    ) {
      return 'female';
    }
    return 'male';
  }

  private getTrainerActorSlot(info: { voiceGroup?: VoiceGroup; leaderSpriteId: string }): 1 | 2 {
    const vg = info.voiceGroup ?? '';
    if (vg === 'joey' || vg === 'charming_young' || vg === 'carmen_young') {
      return 2;
    }
    return 1;
  }

  public executeFatality(variant?: FatalityVariant): void {
    this.pendingStoryVictoryChoice = null;
    this.audio.play('voice_finish_him', 0.44);
    // Bonus +25% XP for ruthless Fatality execution (scaled by species deflator)
    const bonusXp = Math.max(
      4,
      Math.round(this.enemyTotalBattleXp * 0.25),
    );
    const res = this.applyXpAndEvolution(this.player.member, bonusXp);
    if (res.evolvedFromSpecies && res.evolvedToSpecies) {
      this.triggerEvolutionCutscene(res.evolvedFromSpecies, res.evolvedToSpecies);
    }

    let trainerDespair:
      | {
          trainerName: string;
          trainerSpriteId: string;
          cryLine: string;
          trainerGender: 'male' | 'female';
          actorSlot: 1 | 2;
        }
      | undefined;
    if (this.activeGymInfo && !this.activeGymInfo.isGym) {
      this.trainerFatalityOccurred = true;
      const info = this.activeGymInfo;
      const killedId = this.enemy.member.species.id;
      const key = info.leaderName.trim().toLowerCase();
      this.pruneExpiredVengeance(false);
      const prevRec = this.killedTrainerSpecies.get(key);
      const prevList = prevRec ? prevRec.species : [];
      const nextSpecies = prevList.includes(killedId) ? prevList : [...prevList, killedId];
      this.killedTrainerSpecies.set(key, {
        species: nextSpecies,
        dayKey: getLocalDayKey(),
        updatedAt: Date.now(),
      });
      const enemyUpper = this.enemy.member.species.name.toUpperCase();
      const cries = [
        `NOOOOOOOO!! PLEASE DON'T!!`,
        `NOOOOO!! PLEASE STOP!! NOT MY ${enemyUpper}!!`,
        `PLEASE DON'T DO THIS!! NOOOOOOOO!!`,
      ];
      trainerDespair = {
        trainerName: info.leaderName,
        trainerSpriteId: this.getOpponentPoseSprite(info, 'defeat') ?? info.leaderSpriteId,
        cryLine: cries[Math.floor(Math.random() * cries.length)],
        trainerGender: this.getTrainerGender(info),
        actorSlot: this.getTrainerActorSlot(info),
      };
      // Regular defeat voice is suppressed — trainer cries in despair DURING the fatality!
    }

    if (this.party === this.storyParty) this.saveStoryState();
    this.fatalityCutscene = {
      winner: this.player.member.species,
      victim: this.enemy.member.species,
      variant: variant ?? pickFatalityVariantForSpecies(this.player.member.species),
      screamId: pickRandomScreamForGender(this.enemy.member.gender),
      elapsed: 0,
      duration: FATALITY_CUTSCENE_DURATION,
      trainerDespair,
    };
  }

  private continueOrFinishTrainerBattle(): void {
    if (!this.activeGymInfo) {
      this.onStoryBattleExit?.();
      return;
    }
    if (this.activeGymRoster.length > 0) {
      const koQuote = this.playOpponentVoice(this.activeGymInfo.voiceGroup, 'ko');
      const nextEntry = this.activeGymRoster.shift()!;
      const nextSpecies = POKEMON_SPECIES[nextEntry.speciesId] ?? POKEMON_SPECIES.onix;
      this.currentEncounter = {
        species: nextSpecies,
        level: nextEntry.level,
        isRare: false,
        arenaTheme: this.activeGymInfo.isGym ? 'gym' : 'grass',
      };
      this.enemyTotalBattleXp = Math.max(
        1,
        calcBattleXpReward(nextSpecies.dexNumber, nextEntry.level, true),
      );
      this.enemyXpGrantedSoFar = 0;
      this.enemy = this.makeFighter(
        createPartyMember(nextSpecies, nextEntry.level),
        true,
        564,
        240,
        -1,
        0,
      );
      this.resolveFighterObstacles(this.enemy);
      this.enemy.invulnTimer = 0.7;
      this.attacks = [];
      this.pokeballs = [];
      this.state = 'fighting';
      this.spawnBurst(this.enemy.x, this.enemy.y, '#fde047', 22);
      const titlePrefix = this.activeGymInfo.isGym ? 'GYM LEADER ' : '';
      const leaderUpper = this.activeGymInfo.leaderName.toUpperCase();
      this.showBanner(
        koQuote
          ? `${leaderUpper}: "${koQuote}" → Sent out ${nextSpecies.name}!`
          : `${titlePrefix}${leaderUpper} sent out ${nextSpecies.name}!`,
        3.4,
      );
      const throwSprite = this.getOpponentPoseSprite(this.activeGymInfo, 'throw') ?? undefined;
      this.triggerSwitchCutscene(nextSpecies, this.activeGymInfo.leaderName, true, throwSprite);
      this.saveStoryState();
      return;
    }

    this.state = 'victory';
    this.winStreak += 1;
    const info = this.activeGymInfo;
    this.activeGymInfo = null;
    if (this.isRevengeBattle) {
      const gender = this.getTrainerGender(info);
      const slot = this.getTrainerActorSlot(info);
      const pick = Math.random() < 0.5 ? 'lose1' : 'lose2';
      this.audio.play(`voice_revenge_${pick}_${gender}_${slot}`, 0.98);
    } else if (this.trainerFatalityOccurred) {
      this.audio.playTrainerGriefVoice(
        this.getTrainerGender(info),
        0.98,
        this.getTrainerActorSlot(info),
      );
    } else {
      this.playOpponentVoice(info.voiceGroup, 'lose');
    }
    const defeatSpriteId = this.getOpponentPoseSprite(info, 'defeat') ?? info.leaderSpriteId;
    const leaderUpper = info.leaderName.toUpperCase();
    const reward = info.prizeMoney ?? (info.isGym ? 2000 : 500);
    this.money = Math.min(999999, this.money + reward);
    if (info.grantKeyItem) {
      this.grantKeyItem(info.grantKeyItem);
    }
    if (info.grantStoryFlag) {
      this.setStoryFlag(info.grantStoryFlag);
    }
    if (info.isChampion) {
      this.hallOfFameCount += 1;
    }
    const baseLines = this.trainerFatalityOccurred
      ? [
          `${leaderUpper}: You... you killed my POKéMON... why?!`,
          `${leaderUpper}: How could you do something so cruel?!`,
        ]
      : [...info.victoryLines];
    baseLines.push(`RED got ₽${reward} for winning!`);
    if (info.grantKeyItem && FIRERED_ITEMS[info.grantKeyItem]) {
      baseLines.push(`RED received ${FIRERED_ITEMS[info.grantKeyItem].name.toUpperCase()}!`);
    }
    const finalVictoryLines = baseLines;
    if (info.isChampion) {
      this.saveStoryState();
      this.audio.setMusicDuck(false);
      this.audio.playMusic('bgm_gym_victory', 0.34);
      this.gymVictoryCutscene = {
        elapsed: 0,
        leaderName: info.leaderName,
        leaderSpriteId: defeatSpriteId,
        badgeName: `KANTO HALL OF FAME #${this.hallOfFameCount}`,
        badgeCount: this.badges.length,
        lines: finalVictoryLines,
        lineIndex: 0,
      };
    } else if (info.isGym && info.badgeName) {
      if (!this.badges.includes(info.badgeName)) {
        this.badges.push(info.badgeName);
      }
      this.saveStoryState();
      this.audio.setMusicDuck(false);
      this.audio.playMusic('bgm_gym_victory', 0.3);
      this.gymVictoryCutscene = {
        elapsed: 0,
        leaderName: info.leaderName,
        leaderSpriteId: defeatSpriteId,
        badgeName: info.badgeName,
        badgeCount: this.badges.length,
        lines: finalVictoryLines,
        lineIndex: 0,
      };
    } else {
      this.saveStoryState();
      this.openWildVictoryCutscene(
        'TRAINER DEFEATED!',
        `YOU BEAT ${leaderUpper}!`,
        finalVictoryLines,
        defeatSpriteId,
      );
    }
  }

  private triggerEvolutionCutscene(fromSpecies: PokemonSpecies, toSpecies: PokemonSpecies): void {
    this.audio.play('switch_pokemon', 0.28);
    this.evolutionCutscene = {
      fromSpecies,
      toSpecies,
      elapsed: 0,
      duration: EVOLUTION_CUTSCENE_DURATION,
    };
  }

  public isMenuOpen(): boolean {
    return this.menuOpen;
  }

  public closeMenu(): void {
    if (!this.menuOpen) return;
    this.menuOpen = false;
    this.onMenuToggle?.(false);
  }

  public getParty(): PartyMember[] {
    return this.party;
  }

  public getActivePartyIndex(): number {
    return this.activePartyIndex;
  }

  public getMemberMaxHp(member: PartyMember): number {
    return this.getMaxHp(member);
  }

  private triggerSwitchCutscene(
    species: PokemonSpecies,
    ownerLabel?: string,
    isEnemy = false,
    trainerSpriteId?: string,
  ): void {
    if (!species) return;
    const next: PokeballCutsceneState = {
      species,
      elapsed: 0,
      duration: POKEBALL_CUTSCENE_DURATION,
      ownerLabel,
      isEnemy,
      trainerSpriteId: trainerSpriteId ?? (isEnemy ? 'brock_throw' : 'red_throw_back'),
    };
    if (this.switchCutscene) {
      // Never let cut-ins pile up (rapid switches / double faints): keep at most 2 queued.
      if (this.switchCutsceneQueue.length >= 2) this.switchCutsceneQueue.shift();
      this.switchCutsceneQueue.push(next);
      return;
    }
    this.audio.play('pokeball_throw', 0.28);
    this.switchCutscene = next;
  }

  /** Called by the main loop if a frame threw: drop whatever cut-in was drawing so play resumes. */
  public recoverFromFrameError(): void {
    this.frameErrorStreak += 1;
    if (this.frameErrorStreak >= 2) {
      this.switchCutscene = null;
      this.switchCutsceneQueue = [];
      if (this.evolutionCutscene) this.evolutionCutscene.elapsed = this.evolutionCutscene.duration;
      if (this.captureCutscene) this.captureCutscene.elapsed = this.captureCutscene.duration;
      this.audio.setMusicDuck(false);
      this.frameErrorStreak = 0;
    }
  }

  public selectPartyMember(index: number): boolean {
    if (index < 0 || index >= this.party.length) return false;
    const member = this.party[index];
    if (member.hp <= 0) return false;
    const wasDifferent = index !== this.activePartyIndex;
    this.activePartyIndex = index;
    this.player = this.makeFighter(
      member,
      false,
      this.player.x,
      this.player.y,
      this.player.facingX,
      this.player.facingY,
    );
    this.player.invulnTimer = 0.6;
    this.spawnBurst(this.player.x, this.player.y, '#93c5fd', 12);
    this.showBanner(`Go, ${member.species.name}!`, 1.2);
    this.closeMenu();
    if (wasDifferent) {
      this.triggerSwitchCutscene(member.species);
    } else {
      this.audio.play('switch_pokemon', 0.24);
    }
    return true;
  }

  public getInventory() {
    return {
      potions: this.potions,
      ethers: this.ethers,
      pokeballs: this.pokeballCount,
      selectedItem: this.selectedItem,
    };
  }

  public useInventoryItem(kind: 'potion' | 'ether' | 'pokeball'): string {
    if (kind === 'potion') {
      if (this.potions <= 0) return 'No Potions left!';
      const maxHp = this.getMaxHp(this.player.member);
      if (this.player.member.hp >= maxHp) return `${this.player.member.species.name}'s HP is already full!`;
      this.potions -= 1;
      const healed = Math.min(210, maxHp - this.player.member.hp);
      this.player.member.hp += healed;
      this.audio.play('switch_pokemon', 0.24);
      this.spawnBurst(this.player.x, this.player.y, '#4ade80', 14);
      this.spawnText(this.player.x, this.player.y - 30, `+${healed} HP`, '#4ade80', 1.1);
      return `Restored +${healed} HP!`;
    }
    if (kind === 'ether') {
      if (this.ethers <= 0) return 'No Ethers left!';
      const maxMp = this.player.member.stats.maxMp;
      if (this.player.member.mp >= maxMp) return `${this.player.member.species.name}'s Energy is already full!`;
      this.ethers -= 1;
      const gained = Math.min(60, maxMp - this.player.member.mp);
      this.player.member.mp += gained;
      this.audio.play('switch_pokemon', 0.24);
      this.spawnBurst(this.player.x, this.player.y, '#38bdf8', 14);
      this.spawnText(this.player.x, this.player.y - 30, `+${Math.round(gained)} EN`, '#38bdf8', 1.1);
      return `Restored +${Math.round(gained)} Energy!`;
    }
    if (this.pokeballCount <= 0) return 'No Poké Balls left!';
    this.selectedItem = 'pokeball';
    this.closeMenu();
    this.throwPokeball();
    return 'Threw a Poké Ball!';
  }

  public setPartyMemberMove(partyIdx: number, slotIndex: number, moveId: string): boolean {
    const member = this.party[partyIdx];
    if (!member) return false;
    if (slotIndex < 0 || slotIndex > 3) return false;
    if (!MOVES[moveId]) return false;
    member.equippedMoves[slotIndex] = moveId;
    if (this.party === this.storyParty) this.saveStoryState();
    return true;
  }

  private getResolvedSpecialSlot(member: PartyMember): number | null {
    const moves = member.equippedMoves;
    const preferred = Math.max(1, this.selectedMoveIndex);
    if (moves[preferred] && isMoveUnlocked(moves[preferred], preferred, member.level)) {
      return preferred;
    }
    for (let i = 1; i < moves.length; i++) {
      if (isMoveUnlocked(moves[i], i, member.level)) return i;
    }
    return null;
  }

  public getUiSnapshot(): BattleUiSnapshot {
    const member = this.player.member;
    const basicId = member.equippedMoves[0];
    const basicMove = MOVES[basicId] ?? MOVES.scratch;
    const specSlot = this.getResolvedSpecialSlot(member);

    let selectedMoveName = '—';
    let selectedMoveMp = 0;
    if (specSlot !== null) {
      const move = MOVES[member.equippedMoves[specSlot]] ?? MOVES.ember;
      selectedMoveName = move.name;
      selectedMoveMp = move.mpCost;
    }

    return {
      basicMoveName: basicMove.name,
      selectedMoveName,
      selectedMoveMp,
      selectedItem: this.selectedItem,
      potions: this.potions,
      pokeballs: this.pokeballCount,
      canAdvance: this.state !== 'fighting',
      dashCooldown: this.player.dashCooldown,
      dashCharges: this.player.dashCharges,
      maxDashCharges: this.player.member.stats.maxDashCharges,
    };
  }

  private spawnNextRandomEncounter(silent: boolean): void {
    // Recover HP between battles (never mid-battle!)
    for (const m of this.party) {
      m.hp = m.stats.maxHp;
    }
    const activeMember = this.party[this.activePartyIndex];
    // Energy (MP) does NOT recover between battles — only in-battle CHG, Ethers, or PC!
    activeMember.stamina = activeMember.stats.maxStamina;
    activeMember.flyEnergy = MAX_FLY_ENERGY;

    const enc = pickRandomArenaEnemy(activeMember.level);
    this.currentEncounter = enc;
    const baseXp = calcBattleXpReward(enc.species.dexNumber, enc.level, enc.isRare);
    const xpMult = this.getSpeciesXpMultiplier(enc.species.id);
    this.enemyTotalBattleXp = Math.max(1, Math.round(baseXp * xpMult));
    this.enemyXpGrantedSoFar = 0;
    this.snapshotPartyBeforeBattle();

    const arenaAllowed: ObstacleKind[] =
      enc.arenaTheme === 'gym' ? ['block'] : ['tree', 'bush', 'lake', 'block'];
    this.generateBattleObstacles(arenaAllowed);
    this.battleCamInitialized = false;
    this.koSlowMoTimer = 0;
    this.pendingKoSide = null;
    this.player = this.makeFighter(activeMember, false, 156, 240, 1, 0);
    this.enemy = this.makeFighter(createPartyMember(enc.species, enc.level), true, 564, 240, -1, 0);

    this.attacks = [];
    this.pokeballs = [];
    this.particles = [];
    this.floatingTexts = [];
    this.state = 'fighting';

    if (!silent) {
      this.audio.setMusicDuck(false);
      this.activeBattleTrackId = enc.isRare ? 'bgm_battle_rare' : this.nextWildTrackId();
      this.activeBattleTrackVol = enc.isRare ? 0.28 : 0.24;
      this.audio.playMusic(this.activeBattleTrackId, this.activeBattleTrackVol);
      const prefix = enc.isRare ? '★ RARE ENCOUNTER! ' : 'Wild ';
      const deflatorTag = xpMult < 0.995 ? ` (XP ${Math.round(xpMult * 100)}%)` : '';
      this.showBanner(`${prefix}${enc.species.name} appeared!${deflatorTag}`, 2.4);
    }
  }

  private makeFighter(
    member: PartyMember,
    isEnemy: boolean,
    x: number,
    y: number,
    facingX: number,
    facingY: number,
  ): Fighter {
    return {
      member,
      isEnemy,
      x,
      y,
      z: 0,
      vz: 0,
      vx: 0,
      vy: 0,
      kbVx: 0,
      kbVy: 0,
      facingX,
      facingY,
      animTime: 0,
      hitFlashTimer: 0,
      invulnTimer: 0,
      dashTimer: 0,
      dashCooldown: 0,
      dashCharges: member.stats.maxDashCharges,
      dashRegenTimer: 0,
      dashDirX: facingX,
      dashDirY: facingY,
      isCharging: false,
      isFlying: false,
      teleportTimer: 0,
      teleportTargetX: x,
      teleportTargetY: y,
      teleportMove: null,
      digPhase: 'none',
      digTimer: 0,
      digTargetX: x,
      digTargetY: y,
      digCooldown: 0,
      castingMove: null,
      castTimer: 0,
      castDirX: facingX,
      castDirY: facingY,
      specialChargeTime: 0,
      specialChargePaidEn: 0,
      pendingChargeMult: 1.0,
      basicCooldown: 0,
      aiThinkTimer: 0.6,
      aiStrafeDir: 1,
    };
  }

  /**
   * Spawns solid, untrespassable AI-sprite battlefield obstacles strictly from pre-battle visible kinds,
   * and aligns ALL obstacles on either the exact same X (vertical column) or exact same Y (horizontal row)!
   */
  private generateBattleObstacles(allowedKinds?: ObstacleKind[]): void {
    const validPool: ObstacleKind[] =
      allowedKinds && allowedKinds.length > 0 ? [...allowedKinds] : ['tree', 'bush'];

    const alignMode: 'same_x' | 'same_y' = Math.random() < 0.5 ? 'same_x' : 'same_y';
    const hasLarge = validPool.includes('lake') || validPool.includes('house');
    const alignedXOptions = [322, 360, 398];
    const alignedYOptions = [148, 243, 338];
    const alignedX = alignedXOptions[Math.floor(Math.random() * alignedXOptions.length)];
    const alignedY = alignedYOptions[Math.floor(Math.random() * alignedYOptions.length)];

    // Center row (y=243) sits directly between spawns (156,240) and (564,240), so use 2 obstacles there for wide lanes!
    const targetCount =
      (alignMode === 'same_y' && alignedY === 243) || (alignMode === 'same_x' && hasLarge) ? 2 : 3;

    const kinds: ObstacleKind[] = [];
    const shuffledUnique = [...validPool];
    for (let i = shuffledUnique.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffledUnique[i], shuffledUnique[j]] = [shuffledUnique[j], shuffledUnique[i]];
    }
    for (const k of shuffledUnique) {
      if (kinds.length < targetCount) kinds.push(k);
    }

    const repeatable = validPool.filter((k) => k !== 'house' && k !== 'lake');
    const fillPool = repeatable.length > 0 ? repeatable : validPool;
    while (kinds.length < targetCount) {
      kinds.push(fillPool[Math.floor(Math.random() * fillPool.length)]);
    }

    const buildObsSpec = (kind: ObstacleKind): { rx: number; ry: number; spriteId?: string } => {
      switch (kind) {
        case 'lake': {
          const variant = LAKE_SPRITE_VARIANTS[Math.floor(Math.random() * LAKE_SPRITE_VARIANTS.length)];
          return { rx: variant.rx, ry: variant.ry, spriteId: variant.id };
        }
        case 'house':
          return { rx: 33, ry: 22 };
        case 'fence':
          return { rx: 28, ry: 14 };
        case 'tower':
          return { rx: 24, ry: 20 };
        case 'block':
          return { rx: 24, ry: 19 };
        case 'bush':
          return { rx: 20, ry: 16 };
        case 'tree':
        default:
          return { rx: 23, ry: 19 };
      }
    };

    if (alignMode === 'same_x') {
      const ySlots = targetCount === 2 ? [170, 316] : [132, 243, 354];
      this.obstacles = kinds.map((kind, idx) => {
        const { rx, ry, spriteId } = buildObsSpec(kind);
        return {
          kind,
          x: alignedX,
          y: ySlots[idx],
          rx: Math.round(rx),
          ry: Math.round(ry),
          spriteId,
        };
      });
      return;
    }

    // alignMode === 'same_y': every obstacle shares the exact same Y coordinate!
    const xSlots =
      targetCount === 2
        ? [296, 424]
        : alignedY === 243
          ? [272, 360, 448]
          : [224, 360, 496];
    this.obstacles = kinds.map((kind, idx) => {
      const { rx, ry, spriteId } = buildObsSpec(kind);
      return {
        kind,
        x: xSlots[idx],
        y: alignedY,
        rx: Math.round(rx),
        ry: Math.round(ry),
        spriteId,
      };
    });
  }

  private pushPointOutOfObstacles(
    x: number,
    y: number,
    r: number,
  ): { x: number; y: number; hit: BattleObstacle | null } {
    let { x: cx, y: cy } = clampToRoundArena(x, y, r);
    let hitObs: BattleObstacle | null = null;

    for (let pass = 0; pass < 2; pass++) {
      for (const obs of this.obstacles) {
        const ex = obs.rx + r + 2;
        const ey = obs.ry + r + 2;
        const nx = (cx - obs.x) / ex;
        const ny = (cy - obs.y) / ey;
        const d = Math.hypot(nx, ny);
        if (d < 1) {
          hitObs = obs;
          const ux = d > 0.0001 ? nx / d : cx >= ARENA.cx ? -1 : 1;
          const uy = d > 0.0001 ? ny / d : 0;
          const pushed = clampToRoundArena(obs.x + ux * ex, obs.y + uy * ey, r);
          cx = pushed.x;
          cy = pushed.y;
        }
      }
    }

    return { x: cx, y: cy, hit: hitObs };
  }

  private resolveFighterObstacles(f: Fighter): void {
    if (f.digPhase === 'underground' || f.teleportTimer > 0) return;
    const r = f.member.species.radius;
    const res = this.pushPointOutOfObstacles(f.x, f.y, r);
    if (res.hit) {
      const dx = res.x - res.hit.x;
      const dy = res.y - res.hit.y;
      const len = Math.hypot(dx, dy) || 1;
      const ux = dx / len;
      const uy = dy / len;
      const vn = f.vx * ux + f.vy * uy;
      if (vn < 0) {
        f.vx -= vn * ux;
        f.vy -= vn * uy;
      }
      if (f.dashTimer > 0 && vn < -90) {
        f.dashTimer = 0;
        this.spawnBurst(res.x - ux * r, res.y - uy * r, '#cbd5e1', 6);
      }
      f.x = res.x;
      f.y = res.y;
    }
  }

  private doesSegmentHitTallObstacle(x1: number, y1: number, x2: number, y2: number): BattleObstacle | null {
    const ldx = x2 - x1;
    const ldy = y2 - y1;
    const lenSq = ldx * ldx + ldy * ldy || 1;
    for (const obs of this.obstacles) {
      // Solid upright structures (Trees, Houses, Rock Blocks, Fences, Towers) block projectiles and beams!
      if (obs.kind === 'lake' || obs.kind === 'bush') continue;
      const t = Math.max(0, Math.min(1, ((obs.x - x1) * ldx + (obs.y - y1) * ldy) / lenSq));
      const px = x1 + t * ldx;
      const py = y1 + t * ldy;
      const nx = (px - obs.x) / obs.rx;
      const ny = (py - obs.y) / obs.ry;
      if (nx * nx + ny * ny <= 1) return obs;
    }
    return null;
  }

  private showBanner(text: string, duration = 1.8): void {
    this.bannerText = text;
    this.bannerTimer = duration;
  }

  public update(dt: number): void {
    this.arenaAnimTime += dt;
    const zoomDelta = this.input.consumeZoomFactor();
    if (zoomDelta !== 1) {
      this.battlePinchBias = Math.max(0.82, Math.min(1.4, this.battlePinchBias * zoomDelta));
    }

    if (this.awaitingDraft) return;

    // 5-second dramatic freeze screen on player defeat while defeat theme plays!
    if (this.defeatFreezeTimer > 0) {
      this.defeatFreezeTimer -= dt;
      if (this.defeatFreezeTimer <= 0) {
        this.defeatFreezeTimer = 0;
        if (this.battleMode === 'story_wild') {
          this.onStoryBattleDefeat?.(this.pendingDefeatRevertedEvo);
        }
      }
      return;
    }

    // Classic GBA Gym Leader Victory dialog & Badge insignia award screen!
    if (this.gymVictoryCutscene) {
      this.gymVictoryCutscene.elapsed += dt;
      const advance =
        this.gymVictoryCutscene.elapsed > 0.45 &&
        (this.input.wasPressed('confirm') ||
          this.input.wasPressed('basicAttack') ||
          this.input.wasPressed('attack') ||
          this.input.canvasTap.pending);
      if (advance) {
        this.audio.play('ui_dialog_blip', 0.14);
        this.gymVictoryCutscene.lineIndex += 1;
        if (this.gymVictoryCutscene.lineIndex >= this.gymVictoryCutscene.lines.length) {
          this.gymVictoryCutscene = null;
          this.activeGymInfo = null;
          this.activeGymRoster = [];
          this.leaveWildBattle(false);
        }
      }
      return;
    }

    // Smooth Wild / Trainer Victory Cutscene (Red raising arm in two-finger victory pose!)
    if (this.wildVictoryCutscene) {
      this.wildVictoryCutscene.elapsed += dt;
      const advance =
        this.wildVictoryCutscene.elapsed > 0.4 &&
        (this.input.wasPressed('confirm') ||
          this.input.wasPressed('basicAttack') ||
          this.input.wasPressed('attack') ||
          this.input.canvasTap.pending);
      if (advance) {
        this.audio.play('ui_dialog_blip', 0.14);
        this.wildVictoryCutscene.lineIndex += 1;
        if (this.wildVictoryCutscene.lineIndex >= this.wildVictoryCutscene.lines.length) {
          this.wildVictoryCutscene = null;
          this.activeGymInfo = null;
          this.activeGymRoster = [];
          this.leaveWildBattle(false);
        }
      }
      return;
    }

    // Dramatic 50/50 Wild Pokémon Capture Cutscene (red laser capture OR deflect/dodge + flee!)
    if (this.captureCutscene) {
      const cc = this.captureCutscene;
      cc.elapsed += dt;
      if (!cc.sfxImpactPlayed && cc.elapsed >= 0.85) {
        cc.sfxImpactPlayed = true;
        if (cc.outcome === 'success') {
          this.audio.play('switch_pokemon', 0.34);
        } else if (cc.outcome === 'deflect') {
          this.audio.play('hit_normal', 0.34);
        } else {
          this.audio.play('dash_tackle', 0.3);
        }
      }
      if (!cc.sfxEndPlayed && cc.elapsed >= 2.45) {
        cc.sfxEndPlayed = true;
        if (cc.outcome === 'success') {
          this.audio.play('catch_success', 0.34);
        } else {
          this.audio.play('dash_tackle', 0.25);
        }
      }
      if (cc.elapsed >= cc.duration) {
        this.captureCutscene = null;
        if (cc.outcome === 'success') {
          this.caughtNames.push(cc.species.name);
          if (this.party.length < 6) {
            this.party.push(createPartyMember(cc.species, cc.level));
          }
          if (this.party === this.storyParty) this.saveStoryState();
          this.openWildVictoryCutscene(
            'GOTCHA! VICTORY!',
            `${cc.species.name.toUpperCase()} WAS CAUGHT!`,
            [
              `All right! ${cc.species.name} was caught!`,
              `${this.player.member.species.name} and RED celebrate the victory!`,
            ],
          );
        } else {
          if (this.party === this.storyParty) this.saveStoryState();
          this.leaveWildBattle(false);
        }
      }
      return;
    }

    // Play cinematic Fatality execution sequence with STRICT sequential non-overlapping audio:
    //   Stage 1 (0.15s): Pre-defeat voice (trainer begging not to do it)
    //   Stage 2 (1.60s): Sound of fatality (stop voice cleanly, play ONLY fatality impact SFX)
    //   Stage 3 (3.20s): Post-fatality voice (screaming / crying out loud)
    //   Stage 4 (Exit -> Victory Pose scene): Stop voice cleanly, play ONLY NPC lamenting loss!
    if (this.fatalityCutscene) {
      this.audio.setMusicDuck(true);
      const fc = this.fatalityCutscene;
      const prev = fc.elapsed;
      fc.elapsed += dt;

      // Stage 1: Pre-defeat begging voice (trainer only — exact same voice actor as battle intro!)
      if (fc.trainerDespair && prev < 0.15 && fc.elapsed >= 0.15) {
        this.audio.playTrainerDespairVoice(
          fc.trainerDespair.trainerGender,
          fc.trainerDespair.cryLine,
          0.95,
          fc.trainerDespair.actorSlot,
        );
      }

      // Stage 2: Visceral Fatality SFX (gunshots, roaring fire, crushing water, high-voltage shocks, blade slashes)
      if (fc.variant === 'gun_execute') {
        if (prev < 1.42 && fc.elapsed >= 1.42) {
          this.audio.stopActiveVoice();
          this.audio.playFatalitySfx('gun_rack', 0.62);
        }
        if (prev < 1.65 && fc.elapsed >= 1.65) this.audio.playFatalitySfx('gunshot', 0.72);
        if (prev < 1.98 && fc.elapsed >= 1.98) this.audio.playFatalitySfx('gunshot', 0.72);
        if (prev < 2.30 && fc.elapsed >= 2.30) this.audio.playFatalitySfx('gunshot', 0.74);
        if (prev < 2.65 && fc.elapsed >= 2.65) this.audio.playFatalitySfx('gunshot', 0.78);
      } else {
        if (prev < 1.6 && fc.elapsed >= 1.6) {
          this.audio.stopActiveVoice();
          if (fc.variant === 'black_hole') {
            this.audio.playFatalitySfx('singularity', 0.78);
          } else if (fc.variant === 'frost_shatter') {
            this.audio.playFatalitySfx('frost_shatter', 0.78);
          } else if (fc.variant === 'orbital_laser') {
            this.audio.playFatalitySfx('orbital_laser', 0.8);
          } else if (fc.variant === 'meteor_cataclysm') {
            this.audio.playFatalitySfx('meteor_impact', 0.8);
          } else if (fc.variant === 'fire_inferno' || fc.variant === 'bonfire_roast') {
            this.audio.playFatalitySfx('fire_inferno', 0.68);
          } else if (fc.variant === 'psychic_crush' || fc.variant === 'high_voltage') {
            this.audio.playFatalitySfx('shock_burst', 0.66);
          } else if (fc.variant === 'dash_shred' || fc.variant === 'bisect_slash') {
            this.audio.playFatalitySfx('blade_slash', 0.68);
          } else if (fc.variant === 'boulder_crush' || fc.variant === 'detonate_gibs') {
            this.audio.playFatalitySfx('boulder_crush', 0.72);
          } else if (fc.variant === 'devour_chomp') {
            this.audio.playFatalitySfx('devour_chomp', 0.74);
          } else {
            this.audio.playFatalitySfx('water_vortex', 0.68);
          }
        }
        if (fc.variant === 'dash_shred' && prev < 2.15 && fc.elapsed >= 2.15) {
          this.audio.playFatalitySfx('blade_slash', 0.66);
        } else if (fc.variant === 'detonate_gibs' && prev < 2.15 && fc.elapsed >= 2.15) {
          this.audio.playFatalitySfx('gunshot', 0.72);
        } else if (fc.variant === 'devour_chomp' && prev < 2.25 && fc.elapsed >= 2.25) {
          this.audio.playFatalitySfx('devour_chomp', 0.76);
        }
      }

      // Stage 3: Post-fatality screaming / crying out loud (exact same voice actor, zero overlap!)
      if (prev < 3.2 && fc.elapsed >= 3.2) {
        this.audio.stopActiveVoice();
        const postScreamId = fc.trainerDespair
          ? fc.trainerDespair.trainerGender === 'female'
            ? fc.trainerDespair.actorSlot === 2
              ? 'scream_female_desperate_2'
              : 'scream_female_desperate'
            : fc.trainerDespair.actorSlot === 2
              ? 'scream_male_desperate_2'
              : 'scream_male_desperate'
          : fc.screamId;
        this.audio.play(postScreamId, 0.96);
      }

      const voiceDone = !this.audio.isVoicePlaying();
      const skip =
        fc.elapsed > 7.6 &&
        voiceDone &&
        (this.input.wasPressed('confirm') ||
          this.input.wasPressed('basicAttack') ||
          this.input.wasPressed('attack'));
      const finishedNaturally =
        (fc.elapsed >= fc.duration && voiceDone) || fc.elapsed >= 11.0;
      if (finishedNaturally || skip) {
        this.audio.stopActiveVoice();
        this.fatalityCutscene = null;
        this.audio.setMusicDuck(false);
        if (!this.evolutionCutscene) {
          this.leaveWildBattle();
        }
      }
      return;
    }

    // Play classic shining Pokémon Evolution cutscene (even right in the middle of battle!)
    if (this.evolutionCutscene) {
      this.audio.setMusicDuck(true);
      const ev = this.evolutionCutscene;
      const prev = ev.elapsed;
      ev.elapsed += dt;
      if (prev < 2.95 && ev.elapsed >= 2.95) {
        this.audio.play('catch_success', 0.36);
      }
      const skip =
        ev.elapsed > 3.5 &&
        (this.input.wasPressed('confirm') ||
          this.input.wasPressed('basicAttack') ||
          this.input.wasPressed('attack'));
      if (ev.elapsed >= ev.duration || skip) {
        this.evolutionCutscene = null;
        this.audio.setMusicDuck(false);
        if (this.pendingStoryVictoryChoice) {
          const pending = this.pendingStoryVictoryChoice;
          this.pendingStoryVictoryChoice = null;
          this.onStoryVictoryChoice?.(pending.enemyName, pending.pokeballs);
        } else if (this.state === 'victory' && this.battleMode === 'story_wild') {
          this.leaveWildBattle();
        }
      }
      return;
    }

    // Play anime Trainer Throw + Poké Ball cut-in while cleanly pausing battle physics
    if (this.switchCutscene) {
      const prev = this.switchCutscene.elapsed;
      this.switchCutscene.elapsed += dt;
      if (prev < 1.0 && this.switchCutscene.elapsed >= 1.0) {
        this.audio.play('switch_pokemon', 0.28);
      }
      const skipRequested =
        this.switchCutscene.elapsed > 0.45 &&
        (this.input.wasPressed('confirm') ||
          this.input.wasPressed('basicAttack') ||
          this.input.wasPressed('attack'));
      const dur = Number.isFinite(this.switchCutscene.duration) && this.switchCutscene.duration > 0
        ? this.switchCutscene.duration
        : POKEBALL_CUTSCENE_DURATION;
      // Watchdog: a cut-in can never last more than 4s, no matter what.
      if (this.switchCutscene.elapsed >= dur || this.switchCutscene.elapsed > 4 || skipRequested) {
        const next = this.switchCutsceneQueue.shift() ?? null;
        this.switchCutscene = next;
        if (next) {
          this.audio.play('pokeball_throw', 0.28);
        }
      }
      return;
    }

    if (this.input.wasPressed('select') && this.state === 'fighting') {
      this.menuOpen = !this.menuOpen;
      if (this.menuOpen) this.isPaused = false;
      this.onMenuToggle?.(this.menuOpen);
      return;
    }

    if (this.input.wasPressed('start') && this.state === 'fighting') {
      if (this.menuOpen) {
        this.closeMenu();
      } else {
        this.isPaused = !this.isPaused;
      }
      return;
    }

    if (this.isPaused || this.menuOpen) {
      this.audio.stopChargeLoop();
      return;
    }

    if (this.bannerTimer > 0) this.bannerTimer = Math.max(0, this.bannerTimer - dt);
    if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - dt);

    // 3-second silent slow-motion whenever any Pokémon faints (wild, trainer, or player)!
    if (this.koSlowMoTimer > 0) {
      this.audio.stopChargeLoop();
      this.koSlowMoTimer -= dt;
      const slowDt = dt * 0.16;
      const fainted = this.pendingKoSide === 'enemy' ? this.enemy : this.player;
      fainted.x += fainted.vx * slowDt;
      fainted.y += fainted.vy * slowDt;
      fainted.vx *= 0.96;
      fainted.vy *= 0.96;
      if (fainted.z > 0) {
        fainted.z = Math.max(0, fainted.z - 55 * slowDt);
      }
      this.resolveFighterObstacles(fainted);
      this.player.animTime += slowDt;
      this.enemy.animTime += slowDt;
      if (fainted.hitFlashTimer > 0) {
        fainted.hitFlashTimer = Math.max(0, fainted.hitFlashTimer - slowDt * 1.4);
      }
      this.updateParticles(slowDt);
      this.updateFloatingTexts(slowDt);

      if (this.koSlowMoTimer <= 0) {
        this.koSlowMoTimer = 0;
        const side = this.pendingKoSide;
        this.pendingKoSide = null;
        if (side) {
          this.finishKoAfterSlowMo(side);
        }
      }
      return;
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      this.updateParticles(dt * 0.35);
      this.updateFloatingTexts(dt);
      return;
    }

    if (this.state !== 'fighting') {
      this.updateParticles(dt);
      this.updateFloatingTexts(dt);

      if (
        this.input.wasPressed('confirm') ||
        this.input.wasPressed('basicAttack') ||
        this.input.wasPressed('attack') ||
        this.input.wasPressed('jump')
      ) {
        if (this.battleMode === 'story_wild') {
          if (this.state === 'defeat') {
            for (const m of this.party) {
              m.hp = m.stats.maxHp;
              m.mp = m.stats.maxMp;
              m.stamina = m.stats.maxStamina;
            }
            this.onStoryBattleExit?.();
          }
          // On story_wild victory, user decides via Capture / Leave / Fatality modal (or returns if caught mid-battle)
          return;
        }

        if (this.state === 'victory') {
          for (const m of this.party) {
            if (m.hp > 0) {
              const maxHp = this.getMaxHp(m);
              m.hp = Math.min(maxHp, m.hp + Math.round(maxHp * 0.4));
              m.mp = m.stats.maxMp;
              m.stamina = m.stats.maxStamina;
              m.flyEnergy = MAX_FLY_ENERGY;
            }
          }
          this.spawnNextRandomEncounter(false);
        } else {
          this.requestNewDraft();
        }
      }
      return;
    }

    this.handlePlayerInput(dt);
    this.updateEnemyAI(dt);

    this.updateFighter(this.player, dt);
    this.updateFighter(this.enemy, dt);
    this.separateFighters();
    this.resolveFighterObstacles(this.player);
    this.resolveFighterObstacles(this.enemy);

    this.updateAttacks(dt);
    this.updatePokeballs(dt);
    this.updateParticles(dt);
    this.updateFloatingTexts(dt);
  }

  private handlePlayerInput(dt: number): void {
    const f = this.player;

    // Tapping bottom HUD selects an unlocked Special move slot, fires Basic (slot 1), or opens SELECT menu
    if (this.input.canvasTap.pending && this.input.canvasTap.y >= 414) {
      const px = this.input.canvasTap.x;
      let drawIdx = 0;
      for (let i = 0; i < 4; i++) {
        const moveId = f.member.equippedMoves[i];
        const moveDef = MOVES[moveId];
        if (!moveDef || !isMoveUnlocked(moveDef.id, i, f.member.level)) continue;
        const sx = 16 + drawIdx * 142;
        drawIdx += 1;
        if (px >= sx && px <= sx + 132) {
          if (i === 0) {
            this.tryUseMove(f, moveDef, this.enemy, 0);
          } else {
            this.selectedMoveIndex = i;
          }
          return;
        }
      }
      if (px >= 580) {
        this.menuOpen = true;
        this.onMenuToggle?.(true);
        return;
      }
    }

    // Quick keyboard party cycling (Q / E)
    if (this.input.wasPressed('switchPrev')) {
      this.switchParty(-1);
    } else if (this.input.wasPressed('switchNext')) {
      this.switchParty(1);
    }

    // Move selection via number keys 1-4 (only for unlocked moves)
    const slotActions = ['move1', 'move2', 'move3', 'move4'] as const;
    for (let i = 0; i < 4; i++) {
      if (this.input.wasPressed(slotActions[i])) {
        const moveDef = MOVES[f.member.equippedMoves[i]];
        if (!moveDef || !isMoveUnlocked(moveDef.id, i, f.member.level)) continue;
        if (i >= 1) this.selectedMoveIndex = i;
        this.tryUseMove(f, moveDef, this.enemy, i);
      }
    }

    // Hold CHARGE (upper button) to speed up Energy & Stamina recovery with rising cinematic aura audio!
    const wantsCharge = this.input.isHeld('charge') && !f.castingMove && f.z <= 0.5 && f.dashTimer <= 0;
    f.isCharging = wantsCharge;
    if (f.isCharging) {
      const brake = Math.exp(-10 * dt);
      f.vx *= brake;
      f.vy *= brake;
      const chargeRate = getChargeMpPerSec(f.member.level);
      f.member.mp = Math.min(f.member.stats.maxMp, f.member.mp + chargeRate * dt);
      f.member.stamina = Math.min(f.member.stats.maxStamina, f.member.stamina + chargeRate * 1.15 * dt);
      this.audio.startChargeLoop('aura', 0.28);
      this.audio.updateChargeLoop('aura', f.member.mp / Math.max(1, f.member.stats.maxMp));
      if (Math.random() < 0.65) {
        this.particles.push({
          x: f.x + (Math.random() - 0.5) * 34,
          y: f.y + 12,
          vx: (Math.random() - 0.5) * 14,
          vy: -85 - Math.random() * 75,
          radius: 2.5 + Math.random() * 2.2,
          color: Math.random() < 0.5 ? '#38bdf8' : '#fef08a',
          life: 0.36,
          maxLife: 0.36,
        });
      }
    } else {
      this.audio.stopChargeLoop('aura');
    }

    // JUMP / FLY (lower button — spends Stamina on jump; Flying-types hold JMP to hover!)
    const move = this.input.getMoveVector();
    const isFlyingType = f.member.species.types.includes('flying');
    const holdingJump = this.input.isHeld('jump');

    if (this.input.wasPressed('jump') && f.z <= 0.5 && !f.castingMove) {
      if (f.member.stamina < JUMP_STAMINA_COST) {
        this.spawnText(f.x, f.y - 26, 'LOW STAMINA!', '#fb923c', 0.85);
      } else {
        f.member.stamina -= JUMP_STAMINA_COST;
        f.vz = f.member.stats.jumpVelocity;
        f.isCharging = false;
        this.audio.stopChargeLoop('aura');
        this.audio.play('jump_whoosh', 0.28);
        this.spawnBurst(f.x, f.y + 10, '#e2e8f0', 8);
        if (move.x !== 0 || move.y !== 0) {
          f.vx = move.x * f.member.stats.moveSpeed * 1.25;
          f.vy = move.y * f.member.stats.moveSpeed * 1.25;
          f.facingX = move.x;
          f.facingY = move.y;
        }
      }
    }

    if (isFlyingType && holdingJump && f.member.flyEnergy > 0) {
      // Take off if already holding on ground, or lock into hover once airborne
      if (f.z <= 0.5 && !f.castingMove && f.vz <= 0 && f.member.stamina >= JUMP_STAMINA_COST) {
        f.member.stamina -= JUMP_STAMINA_COST;
        f.vz = f.member.stats.jumpVelocity;
      }
      if (f.z >= FLY_HOVER_Z - 6 || (f.z > 12 && f.vz <= 0)) {
        f.isFlying = true;
        f.isCharging = false;
      }
    } else {
      f.isFlying = false;
    }

    // DASH (purple button / F / V — costs Stamina, 1–5 consecutive charges scaled by Speed, 1s recharge per charge!)
    if (this.input.wasPressed('dash') && !f.castingMove && f.dashTimer <= 0) {
      if (f.dashCharges <= 0) {
        this.spawnText(f.x, f.y - 26, 'DASH RECHARGING', '#c084fc', 0.8);
      } else if (f.member.stamina < DASH_STAMINA_COST) {
        this.spawnText(f.x, f.y - 26, 'LOW STAMINA!', '#fb923c', 0.85);
      } else {
        f.member.stamina -= DASH_STAMINA_COST;
        f.isCharging = false;
        this.audio.stopChargeLoop('aura');
        f.dashCharges = Math.max(0, f.dashCharges - 1);
        if (f.dashRegenTimer <= 0) {
          f.dashRegenTimer = DASH_COOLDOWN;
        }
        f.dashCooldown = f.dashCharges <= 0 ? f.dashRegenTimer : 0;
        f.dashTimer = DASH_DURATION;
        const rawDx = move.x !== 0 || move.y !== 0 ? move.x : f.facingX;
        const rawDy = move.x !== 0 || move.y !== 0 ? move.y : f.facingY;
        const mag = Math.hypot(rawDx, rawDy) || 1;
        f.dashDirX = rawDx / mag;
        f.dashDirY = rawDy / mag;
        f.facingX = f.dashDirX;
        f.facingY = f.dashDirY;
        this.audio.play('dash_whoosh', 0.34);
        this.spawnBurst(f.x, f.y, '#c084fc', 14);
        this.spawnText(f.x, f.y - 26, 'DASH!', '#e9d5ff', 0.9);
      }
    }

    // Fluid Google Labs–style kinetic movement with smooth exponential damping (zero jerky snapping!)
    if (f.dashTimer <= 0 && !f.castingMove && !f.isCharging) {
      const airBoost = f.z > 1 ? 1.18 : 1.0;
      const chargeSlow = f.specialChargeTime > 0.14 ? 0.78 : 1.0;
      const speed = f.member.stats.moveSpeed * 1.2 * airBoost * chargeSlow;
      const targetVx = move.x * speed;
      const targetVy = move.y * speed;
      const accel = move.x !== 0 || move.y !== 0 ? 18 : 14;
      const blend = 1 - Math.exp(-accel * dt);
      f.vx += (targetVx - f.vx) * blend;
      f.vy += (targetVy - f.vy) * blend;
      if (Math.abs(f.vx) < 1 && targetVx === 0) f.vx = 0;
      if (Math.abs(f.vy) < 1 && targetVy === 0) f.vy = 0;
      if (move.x !== 0 || move.y !== 0) {
        f.facingX = move.x;
        f.facingY = move.y;
      }
    }

    // BASIC ATTACK (left button) — fires Slot 0 basic physical attack (free)
    if (this.input.wasPressed('basicAttack') && !f.castingMove) {
      f.isCharging = false;
      this.audio.stopChargeLoop();
      f.specialChargeTime = 0;
      f.pendingChargeMult = 1.0;
      const basicId = f.member.equippedMoves[0];
      const basicDef = MOVES[basicId] ?? MOVES.scratch;
      this.tryUseMove(f, basicDef, this.enemy, 0);
    }

    // SPECIAL ATTACK (SPC / J) — initial blasts (power < 70) fire instantly on tap;
    // strong specials require minimum charge hold (0.45s for power 70–99, 0.75s for 100+).
    // Mana is spent progressively while charging, so getting hit or releasing early loses spent mana!
    const MAX_SPECIAL_CHARGE = 1.0;
    const getMinChargeTime = (m: MoveDef | undefined): number => {
      if (!m || m.power < 70) return 0;
      return m.power >= 100 ? 0.75 : 0.45;
    };
    const holdingSpecial = this.input.isHeld('attack');
    if (holdingSpecial && !f.castingMove && f.dashTimer <= 0) {
      const specIdx = this.getResolvedSpecialSlot(f.member);
      if (specIdx !== null) {
        this.selectedMoveIndex = specIdx;
        const moveDef = MOVES[f.member.equippedMoves[specIdx]];
        const costs = moveDef ? this.getMoveCosts(moveDef, specIdx) : { en: 0, st: 0 };
        const minCharge = getMinChargeTime(moveDef);
        f.isCharging = false;
        const prevT = f.specialChargeTime;
        f.specialChargeTime = Math.min(MAX_SPECIAL_CHARGE, f.specialChargeTime + dt);

        if (f.specialChargeTime > 0.08) {
          this.audio.startChargeLoop('special', 0.3);
          this.audio.updateChargeLoop('special', f.specialChargeTime / MAX_SPECIAL_CHARGE);
        }

        // Progressively commit energy while charging (lost if interrupted by a hit or released early!)
        if (costs.en > 0 && f.specialChargeTime > 0.08) {
          const targetPaid = costs.en * Math.min(1, f.specialChargeTime / Math.max(0.45, minCharge || 0.75));
          const deltaPay = Math.max(0, targetPaid - f.specialChargePaidEn);
          if (deltaPay > 0 && f.member.mp > 0) {
            const actualPay = Math.min(f.member.mp, deltaPay);
            f.member.mp -= actualPay;
            f.specialChargePaidEn += actualPay;
          }
        }

        if (f.specialChargeTime > 0.12 && Math.random() < 0.56) {
          const ang = Math.random() * Math.PI * 2;
          const dist = 28 + Math.random() * 16;
          const ready = f.specialChargeTime >= minCharge;
          this.particles.push({
            x: f.x + Math.cos(ang) * dist,
            y: f.y - f.z + Math.sin(ang) * dist * 0.7,
            vx: -Math.cos(ang) * 78,
            vy: -Math.sin(ang) * 60,
            radius: f.specialChargeTime >= MAX_SPECIAL_CHARGE ? 4.0 : ready ? 3.1 : 2.3,
            color:
              f.specialChargeTime >= MAX_SPECIAL_CHARGE
                ? '#fde047'
                : ready
                  ? (moveDef?.color ?? '#38bdf8')
                  : '#94a3b8',
            life: 0.25,
            maxLife: 0.25,
          });
        }
        if (minCharge > 0 && prevT < minCharge && f.specialChargeTime >= minCharge) {
          this.spawnBurst(f.x, f.y - f.z, moveDef?.color ?? '#38bdf8', 10);
          this.spawnText(f.x, f.y - f.z - 28, 'READY!', '#38bdf8', 0.88);
          this.audio.play('charge_ready', 0.34);
        }
        if (prevT < MAX_SPECIAL_CHARGE && f.specialChargeTime >= MAX_SPECIAL_CHARGE) {
          this.spawnBurst(f.x, f.y - f.z, '#fde047', 14);
          this.spawnText(f.x, f.y - f.z - 32, 'MAX CHARGE!', '#fde047', 0.95);
          this.audio.play('charge_ready', 0.42);
        }
      }
    } else if (!holdingSpecial && (f.specialChargeTime > 0 || this.input.wasPressed('attack'))) {
      this.audio.stopChargeLoop('special');
      const held = f.specialChargeTime;
      const paidEn = f.specialChargePaidEn;
      f.specialChargeTime = 0;
      f.specialChargePaidEn = 0;
      if (!f.castingMove) {
        const specIdx = this.getResolvedSpecialSlot(f.member);
        if (specIdx !== null) {
          this.selectedMoveIndex = specIdx;
          const moveId = f.member.equippedMoves[specIdx];
          const moveDef = MOVES[moveId];
          if (moveDef) {
            const minCharge = getMinChargeTime(moveDef);
            if (minCharge > 0 && held < minCharge) {
              // Released a strong attack before minimum charge — fizzles and spent mana is lost!
              this.spawnText(f.x, f.y - f.z - 30, 'HOLD LONGER!', '#fb923c', 0.88);
              this.audio.play('hit_normal', 0.14);
            } else {
              // Credit already-committed charge mana into f.member.mp right before tryUseMove deducts full cost
              f.member.mp = Math.min(f.member.stats.maxMp, f.member.mp + paidEn);
              const chargeFrac = Math.max(0, Math.min(1, (held - 0.16) / (MAX_SPECIAL_CHARGE - 0.16)));
              f.pendingChargeMult = chargeFrac <= 0 ? 0.88 : 0.9 + chargeFrac * 0.65;
              const fired = this.tryUseMove(f, moveDef, this.enemy, specIdx);
              if (fired && chargeFrac >= 0.45) {
                this.spawnText(
                  f.x,
                  f.y - f.z - 32,
                  chargeFrac >= 0.95 ? 'FULL CHARGE!' : 'CHARGED!',
                  '#fde047',
                  chargeFrac >= 0.95 ? 1.05 : 0.9,
                );
              } else if (!fired) {
                // Failed to fire (e.g. not enough remaining mana) — lose any paid charge mana!
                f.member.mp = Math.max(0, f.member.mp - paidEn);
                f.pendingChargeMult = 1.0;
              }
            }
          }
        }
      }
    }
  }

  private getMoveCosts(move: MoveDef, slotIndex: number): { en: number; st: number } {
    // Slot 0 is every Pokémon's basic attack (0 EN / 0 ST so never soft-locked)
    if (slotIndex === 0) return { en: 0, st: 0 };
    const base = Math.max(6, move.mpCost);
    if (move.category === 'physical') {
      // Physical abilities spend heavy Stamina + light Energy
      return { en: Math.max(4, Math.round(base * 0.3)), st: base };
    }
    // Special abilities spend heavy Energy + light Stamina
    return { en: base, st: Math.max(3, Math.round(base * 0.2)) };
  }

  private getAimDirection(attacker: Fighter, target: Fighter): { x: number; y: number } {
    // Always aim straight at the opponent first before accuracy deviation
    const dx = target.x - attacker.x;
    const dy = target.y - attacker.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 1) return { x: dx / dist, y: dy / dist };
    return { x: attacker.facingX, y: attacker.facingY };
  }

  private getMoveCooldown(move: MoveDef): number {
    // Brisk Poké Arena 2D combat rhythm — responsive dodging & clashing!
    return Math.max(0.72, Number((move.cooldown * 1.22).toFixed(2)));
  }

  private tryUseMove(fighter: Fighter, move: MoveDef, target: Fighter, slotIndex = 1): boolean {
    if (
      fighter.castingMove ||
      fighter.dashTimer > 0 ||
      fighter.teleportTimer > 0 ||
      fighter.digPhase !== 'none'
    ) {
      return false;
    }
    if (!isMoveUnlocked(move.id, slotIndex, fighter.member.level)) {
      return false;
    }
    const cd = fighter.member.cooldowns[move.id] ?? 0;
    if (cd > 0) return false;

    const costs = this.getMoveCosts(move, slotIndex);
    if (fighter.member.mp < costs.en) {
      if (!fighter.isEnemy) {
        this.spawnText(fighter.x, fighter.y - 28, 'HOLD CHG FOR EN!', '#93c5fd', 0.85);
      }
      return false;
    }
    if (fighter.member.stamina < costs.st) {
      if (!fighter.isEnemy) {
        this.spawnText(fighter.x, fighter.y - 28, 'LOW STAMINA!', '#fb923c', 0.85);
      }
      return false;
    }

    fighter.member.mp -= costs.en;
    fighter.member.stamina -= costs.st;
    fighter.member.cooldowns[move.id] = this.getMoveCooldown(move);
    const rawDir = this.getAimDirection(fighter, target);
    const dir = applyAccuracyDeviation(rawDir.x, rawDir.y, fighter.member.level);
    fighter.facingX = dir.x;
    fighter.facingY = dir.y;
    fighter.castingMove = move;
    fighter.castTimer = move.castTime * 0.55;
    fighter.castDirX = dir.x;
    fighter.castDirY = dir.y;
    fighter.vx *= 0.2;
    fighter.vy *= 0.2;
    return true;
  }

  private playMoveCastSfx(move: MoveDef, isDashLunge = false): void {
    const pattern = getMoveSpecialPattern(move);
    if (isDashLunge || move.archetype === 'dash') {
      this.audio.playContextualAttack('lunge', 0.34);
      return;
    }
    if (move.category === 'physical' && move.archetype === 'melee') {
      this.audio.playContextualAttack('slash', 0.32);
      return;
    }
    if (pattern === 'guided_barrage') {
      this.audio.playContextualAttack('homing', 0.36);
      return;
    }
    if (pattern === 'area_eruption' || pattern === 'sky_drop') {
      this.audio.playContextualAttack('sky_drop', 0.36);
      return;
    }
    if (move.vfxStyle === 'fire_blast' || (move.type === 'fire' && (move.archetype === 'beam' || move.power >= 85))) {
      this.audio.playContextualAttack('fire_beam', 0.36);
    } else if (move.vfxStyle === 'fire' || move.type === 'fire') {
      this.audio.playContextualAttack('fire', 0.34);
    } else if (move.vfxStyle === 'thunder_sky' || (move.type === 'electric' && (move.archetype === 'beam' || move.power >= 85))) {
      this.audio.playContextualAttack('electric_beam', 0.36);
    } else if (move.vfxStyle === 'electric' || move.type === 'electric') {
      this.audio.playContextualAttack('shock', 0.34);
    } else if (move.vfxStyle === 'hyper' || move.vfxStyle === 'explosion' || move.sizeTier === 'huge') {
      this.audio.playContextualAttack('blast', 0.38);
    } else if (move.type === 'dragon') {
      this.audio.playContextualAttack('dragon', 0.36);
    } else if (move.type === 'ghost') {
      this.audio.playContextualAttack('ghost', 0.34);
    } else if (move.type === 'grass' || move.type === 'bug') {
      this.audio.playContextualAttack('grass', 0.33);
    } else if (move.type === 'water') {
      this.audio.playContextualAttack('water', 0.34);
    } else if (move.type === 'ice') {
      this.audio.playContextualAttack('ice', 0.33);
    } else if (move.type === 'rock' || move.type === 'ground') {
      this.audio.playContextualAttack('rock', 0.35);
    } else if (move.type === 'flying') {
      this.audio.playContextualAttack('wind', 0.34);
    } else if (move.type === 'psychic' || move.type === 'fairy') {
      this.audio.playContextualAttack('psychic', 0.34);
    } else if (move.type === 'poison') {
      this.audio.playContextualAttack('poison', 0.34);
    } else if (move.archetype === 'projectile' || move.archetype === 'beam' || move.archetype === 'aoe') {
      this.audio.playContextualAttack('blast', 0.34);
    } else {
      this.audio.playContextualAttack('slash', 0.3);
    }
  }

  private fireCastMove(fighter: Fighter): void {
    const rawMove = fighter.castingMove;
    if (!rawMove) return;
    fighter.castingMove = null;

    const chargeMult = !fighter.isEnemy ? (fighter.pendingChargeMult || 1.0) : 1.0;
    fighter.pendingChargeMult = 1.0;
    const attackStartIdx = this.attacks.length;
    const move: MoveDef =
      chargeMult !== 1.0
        ? {
            ...rawMove,
            knockback: Math.round(rawMove.knockback * (0.9 + Math.max(0, chargeMult - 0.85) * 0.55)),
          }
        : rawMove;

    this.fireCastMoveInner(fighter, move);
    for (let k = attackStartIdx; k < this.attacks.length; k++) {
      this.attacks[k].chargeMult = chargeMult;
    }
  }

  private fireCastMoveInner(fighter: Fighter, move: MoveDef): void {

    // Physical moves with longer reach perform a crisp dash-to-hit lunge instead of hitting from afar!
    const isPhysicalDashLunge =
      move.category === 'physical' && move.archetype === 'melee' && move.range > 48;
    this.playMoveCastSfx(move, isPhysicalDashLunge);

    // Boss Teleport Special (Mewtwo & Mew): vanish, warp near opponent, and strike on arrival!
    if (move.archetype === 'teleport') {
      const target = fighter.isEnemy ? this.player : this.enemy;
      this.spawnBurst(fighter.x, fighter.y, '#c084fc', 20);
      this.spawnBurst(fighter.x, fighter.y, '#38bdf8', 10);
      this.spawnText(fighter.x, fighter.y - 26, 'TELEPORT!', '#e879f9', 1.0);

      // Appear behind/beside the target at ambush range
      let flankAngle = Math.atan2(-target.facingY, -target.facingX) + (Math.random() - 0.5) * 1.1;
      if (!fighter.isEnemy) {
        const mv = this.input.getMoveVector();
        if (Math.hypot(mv.x, mv.y) > 0.25) {
          flankAngle = Math.atan2(mv.y, mv.x);
        }
      }
      const ambushDist = target.member.species.radius + fighter.member.species.radius + 26;
      const r = fighter.member.species.radius;
      const clampedTp = clampToRoundArena(
        target.x + Math.cos(flankAngle) * ambushDist,
        target.y + Math.sin(flankAngle) * ambushDist,
        r + 8,
      );
      const safeTp = this.pushPointOutOfObstacles(clampedTp.x, clampedTp.y, r);
      fighter.teleportTargetX = safeTp.x;
      fighter.teleportTargetY = safeTp.y;
      fighter.teleportTimer = 0.24;
      fighter.teleportMove = move;
      fighter.invulnTimer = Math.max(fighter.invulnTimer, 0.36);
      fighter.vx = 0;
      fighter.vy = 0;
      return;
    }

    if (move.archetype === 'dash') {
      fighter.dashTimer = Math.min(0.24, Math.max(0.14, move.duration));
      fighter.dashDirX = fighter.castDirX;
      fighter.dashDirY = fighter.castDirY;
    } else if (isPhysicalDashLunge) {
      fighter.dashTimer = Math.min(0.18, Math.max(0.12, move.duration * 0.85));
      fighter.dashDirX = fighter.castDirX;
      fighter.dashDirY = fighter.castDirY;
      this.spawnBurst(fighter.x, fighter.y, move.coreColor, 6);
    }

    const pattern = getMoveSpecialPattern(move);
    if (pattern === 'single_blast') {
      // High-speed focused one-directional blast flying straight forward!
      const spd = Math.max(330, Math.min(430, move.speed || 370));
      const rng = Math.max(360, move.range || 420);
      const blastRadius = move.sizeTier === 'huge' ? 16 : move.sizeTier === 'large' ? 13 : 10;
      const blastMove: MoveDef = {
        ...move,
        archetype: 'projectile',
        speed: spd,
        range: rng,
        radius: blastRadius,
      };
      this.attacks.push({
        id: this.nextAttackId++,
        move: blastMove,
        ownerIsEnemy: fighter.isEnemy,
        x: fighter.x + fighter.castDirX * (fighter.member.species.radius + 10),
        y: fighter.y + fighter.castDirY * (fighter.member.species.radius + 10),
        vx: fighter.castDirX * spd,
        vy: fighter.castDirY * spd,
        dirX: fighter.castDirX,
        dirY: fighter.castDirY,
        elapsed: 0,
        duration: 1.5,
        distanceTraveled: 0,
        hasHit: false,
        pattern: 'single_blast',
      });
      return;
    }

    if (pattern === 'twin_helix') {
      // Dual counter-spiraling projectiles weaving forward along the aim line!
      const spd = Math.max(255, Math.min(320, move.speed || 280));
      const rng = Math.max(360, move.range || 400);
      const helixMove: MoveDef = {
        ...move,
        archetype: 'projectile',
        sizeTier: 'small',
        speed: spd,
        range: rng,
        radius: 9,
      };
      const ox = fighter.x + fighter.castDirX * (fighter.member.species.radius + 8);
      const oy = fighter.y + fighter.castDirY * (fighter.member.species.radius + 8);
      for (const sign of [-1, 1]) {
        this.attacks.push({
          id: this.nextAttackId++,
          move: helixMove,
          ownerIsEnemy: fighter.isEnemy,
          x: ox,
          y: oy,
          originX: ox,
          originY: oy,
          vx: fighter.castDirX * spd,
          vy: fighter.castDirY * spd,
          dirX: fighter.castDirX,
          dirY: fighter.castDirY,
          initDirX: fighter.castDirX,
          initDirY: fighter.castDirY,
          elapsed: 0,
          duration: 1.65,
          distanceTraveled: 0,
          hasHit: false,
          pattern: 'twin_helix',
          helixPhase: 0,
          helixSign: sign,
        });
      }
      return;
    }

    if (pattern === 'nova_ring') {
      // 6-way expanding radial burst of elemental blasts!
      const spd = Math.max(230, Math.min(290, move.speed || 255));
      const rng = Math.max(210, Math.min(280, move.range || 240));
      const ringMove: MoveDef = {
        ...move,
        archetype: 'projectile',
        sizeTier: 'small',
        speed: spd,
        range: rng,
        radius: 10,
      };
      const baseAngle = Math.atan2(fighter.castDirY, fighter.castDirX);
      for (let k = 0; k < 6; k++) {
        const ang = baseAngle + (k * Math.PI) / 3;
        const dx = Math.cos(ang);
        const dy = Math.sin(ang);
        this.attacks.push({
          id: this.nextAttackId++,
          move: ringMove,
          ownerIsEnemy: fighter.isEnemy,
          x: fighter.x + dx * (fighter.member.species.radius + 6),
          y: fighter.y + dy * (fighter.member.species.radius + 6),
          vx: dx * spd,
          vy: dy * spd,
          dirX: dx,
          dirY: dy,
          elapsed: 0,
          duration: 1.15,
          distanceTraveled: 0,
          hasHit: false,
          pattern: 'nova_ring',
        });
      }
      return;
    }

    if (pattern === 'cross4') {
      // Fires 4 compact Ember-sized elemental orbs simultaneously in N, S, W, E cardinal directions!
      const dirs: Array<[number, number]> = [
        [0, -1],
        [0, 1],
        [-1, 0],
        [1, 0],
      ];
      const spd = Math.min(250, Math.max(210, move.speed || 230));
      const rng = Math.max(280, move.range || 300);
      const orbMove: MoveDef = {
        ...move,
        archetype: 'projectile',
        sizeTier: 'small',
        speed: spd,
        range: rng,
        radius: 9,
      };
      for (const [dx, dy] of dirs) {
        this.attacks.push({
          id: this.nextAttackId++,
          move: orbMove,
          ownerIsEnemy: fighter.isEnemy,
          x: fighter.x + dx * (fighter.member.species.radius + 6),
          y: fighter.y + dy * (fighter.member.species.radius + 6),
          vx: dx * spd,
          vy: dy * spd,
          dirX: dx,
          dirY: dy,
          elapsed: 0,
          duration: 1.55,
          distanceTraveled: 0,
          hasHit: false,
          pattern: 'cross4',
        });
      }
      return;
    }

    if (pattern === 'cone_horiz') {
      // Fires 3 compact energy balls in a cone (±26°), then they straighten and travel horizontally!
      const hDirX = fighter.castDirX >= 0 ? 1 : -1;
      const baseAngle = Math.atan2(fighter.castDirY, fighter.castDirX);
      const spd = Math.min(255, Math.max(215, move.speed || 235));
      const orbMove: MoveDef = {
        ...move,
        archetype: 'projectile',
        sizeTier: 'small',
        speed: spd,
        range: 440,
        radius: 9,
      };
      for (const offset of [-0.46, 0, 0.46]) {
        const ang = baseAngle + offset;
        const dx = Math.cos(ang);
        const dy = Math.sin(ang);
        this.attacks.push({
          id: this.nextAttackId++,
          move: orbMove,
          ownerIsEnemy: fighter.isEnemy,
          x: fighter.x + dx * (fighter.member.species.radius + 6),
          y: fighter.y + dy * (fighter.member.species.radius + 6),
          vx: dx * spd,
          vy: dy * spd,
          dirX: dx,
          dirY: dy,
          elapsed: 0,
          duration: 1.85,
          distanceTraveled: 0,
          hasHit: false,
          pattern: 'cone_horiz',
          phaseTimer: 0.24,
          horizDirX: hDirX,
        });
      }
      return;
    }

    if (pattern === 'homing_30') {
      // Compact homing orb capped at ±30° total turn from launch so it never reverses!
      const spd = Math.min(245, Math.max(210, move.speed || 225));
      const orbMove: MoveDef = {
        ...move,
        archetype: 'projectile',
        sizeTier: 'small',
        speed: spd,
        range: 440,
        radius: 10,
      };
      this.attacks.push({
        id: this.nextAttackId++,
        move: orbMove,
        ownerIsEnemy: fighter.isEnemy,
        x: fighter.x + fighter.castDirX * (fighter.member.species.radius + 8),
        y: fighter.y + fighter.castDirY * (fighter.member.species.radius + 8),
        vx: fighter.castDirX * spd,
        vy: fighter.castDirY * spd,
        dirX: fighter.castDirX,
        dirY: fighter.castDirY,
        initDirX: fighter.castDirX,
        initDirY: fighter.castDirY,
        elapsed: 0,
        duration: 1.9,
        distanceTraveled: 0,
        hasHit: false,
        pattern: 'homing_30',
      });
      return;
    }

    if (pattern === 'sky_drop') {
      // Highlights 2 compact avoidable danger zones; 2.0s later elemental hazards plummet from the sky!
      const target = fighter.isEnemy ? this.player : this.enemy;
      const dropRadius = 34;
      const dropMove: MoveDef = {
        ...move,
        archetype: 'aoe',
        sizeTier: 'medium',
        radius: dropRadius,
      };
      const margin = dropRadius + 16;
      const spots: Array<{ x: number; y: number }> = [
        clampToRoundArena(
          target.x + (Math.random() - 0.5) * 64,
          target.y + (Math.random() - 0.5) * 52,
          margin,
        ),
        randomPointInRoundArena(margin),
      ];
      for (const spot of spots) {
        this.attacks.push({
          id: this.nextAttackId++,
          move: dropMove,
          ownerIsEnemy: fighter.isEnemy,
          x: spot.x,
          y: spot.y,
          vx: 0,
          vy: 0,
          dirX: fighter.castDirX,
          dirY: fighter.castDirY,
          elapsed: 0,
          duration: 2.55,
          distanceTraveled: 0,
          hasHit: false,
          pattern: 'sky_drop',
          skyFallDelay: 2.0,
          skyImpacted: false,
        });
      }
      return;
    }

    if (pattern === 'guided_barrage') {
      // High-tier guided homing missile barrage: 3–4 orbs fan out and curve smoothly onto the opponent!
      const baseAngle = Math.atan2(fighter.castDirY, fighter.castDirX);
      const count = move.power >= 100 ? 4 : 3;
      const spread = 0.62;
      const spd = Math.max(250, Math.min(340, move.speed || 295));
      const orbMove: MoveDef = {
        ...move,
        archetype: 'projectile',
        sizeTier: 'medium',
        power: Math.round(move.power * (count === 4 ? 0.56 : 0.66)),
        speed: spd,
        range: 520,
        radius: 11,
      };
      for (let i = 0; i < count; i++) {
        const frac = count > 1 ? i / (count - 1) - 0.5 : 0;
        const ang = baseAngle + frac * spread;
        const dx = Math.cos(ang);
        const dy = Math.sin(ang);
        this.attacks.push({
          id: this.nextAttackId++,
          move: orbMove,
          ownerIsEnemy: fighter.isEnemy,
          x: fighter.x + dx * (fighter.member.species.radius + 10),
          y: fighter.y + dy * (fighter.member.species.radius + 10),
          vx: dx * spd,
          vy: dy * spd,
          dirX: dx,
          dirY: dy,
          initDirX: fighter.castDirX,
          initDirY: fighter.castDirY,
          elapsed: 0,
          duration: 2.2,
          distanceTraveled: 0,
          hasHit: false,
          pattern: 'guided_barrage',
        });
      }
      return;
    }

    if (pattern === 'area_eruption') {
      // High-tier area-damage chain: 3 staggered erupting shockwave zones tracking across the target zone!
      const target = fighter.isEnemy ? this.player : this.enemy;
      const zoneRadius = 42;
      const zoneMove: MoveDef = {
        ...move,
        archetype: 'aoe',
        sizeTier: 'large',
        power: Math.round(move.power * 0.72),
        radius: zoneRadius,
      };
      const margin = zoneRadius + 14;
      const baseAngle = Math.atan2(target.y - fighter.y, target.x - fighter.x);
      const spots = [
        clampToRoundArena(target.x, target.y, margin),
        clampToRoundArena(target.x + Math.cos(baseAngle + 1.05) * 76, target.y + Math.sin(baseAngle + 1.05) * 76, margin),
        clampToRoundArena(target.x + Math.cos(baseAngle - 1.05) * 76, target.y + Math.sin(baseAngle - 1.05) * 76, margin),
      ];
      spots.forEach((spot, idx) => {
        const delay = 0.75 + idx * 0.32;
        this.attacks.push({
          id: this.nextAttackId++,
          move: zoneMove,
          ownerIsEnemy: fighter.isEnemy,
          x: spot.x,
          y: spot.y,
          vx: 0,
          vy: 0,
          dirX: fighter.castDirX,
          dirY: fighter.castDirY,
          elapsed: 0,
          duration: delay + 0.55,
          distanceTraveled: 0,
          hasHit: false,
          pattern: 'area_eruption',
          skyFallDelay: delay,
          skyImpacted: false,
        });
      });
      return;
    }

    if (pattern === 'spiral_vortex') {
      // High-tier swirling 6-bolt expanding spiral wave!
      const baseAngle = Math.atan2(fighter.castDirY, fighter.castDirX);
      const bolts = 6;
      const spd = Math.max(220, Math.min(300, move.speed || 260));
      const boltMove: MoveDef = {
        ...move,
        archetype: 'projectile',
        sizeTier: 'medium',
        power: Math.round(move.power * 0.58),
        speed: spd,
        range: 460,
        radius: 10,
      };
      for (let i = 0; i < bolts; i++) {
        const ang = baseAngle + (Math.PI * 2 * i) / bolts;
        const dx = Math.cos(ang);
        const dy = Math.sin(ang);
        this.attacks.push({
          id: this.nextAttackId++,
          move: boltMove,
          ownerIsEnemy: fighter.isEnemy,
          x: fighter.x + dx * (fighter.member.species.radius + 8),
          y: fighter.y + dy * (fighter.member.species.radius + 8),
          vx: dx * spd,
          vy: dy * spd,
          dirX: dx,
          dirY: dy,
          initDirX: dx,
          initDirY: dy,
          helixSign: i % 2 === 0 ? 1 : -1,
          elapsed: 0,
          duration: 1.8,
          distanceTraveled: 0,
          hasHit: false,
          pattern: 'spiral_vortex',
        });
      }
      return;
    }

    // Physical melee strikes have tighter close-quarters reach (or lunge into range via dash-to-hit)
    const effectiveMove: MoveDef =
      move.archetype === 'melee'
        ? {
            ...move,
            archetype: isPhysicalDashLunge ? 'dash' : 'melee',
            range: Math.min(38, move.range),
            radius: Math.min(22, move.radius),
            duration: isPhysicalDashLunge ? Math.min(0.2, move.duration) : move.duration,
          }
        : move;

    const meleeReach = Math.min(fighter.member.species.radius + 14, Math.max(18, effectiveMove.range * 0.58));
    const startX =
      effectiveMove.archetype === 'melee'
        ? fighter.x + fighter.castDirX * meleeReach
        : fighter.x + fighter.castDirX * (fighter.member.species.radius + 8);
    const startY =
      effectiveMove.archetype === 'melee'
        ? fighter.y + fighter.castDirY * meleeReach
        : fighter.y + fighter.castDirY * (fighter.member.species.radius + 8);

    this.attacks.push({
      id: this.nextAttackId++,
      move: effectiveMove,
      ownerIsEnemy: fighter.isEnemy,
      x: effectiveMove.archetype === 'aoe' || effectiveMove.archetype === 'dash' ? fighter.x : startX,
      y: effectiveMove.archetype === 'aoe' || effectiveMove.archetype === 'dash' ? fighter.y : startY,
      vx: effectiveMove.archetype === 'projectile' ? fighter.castDirX * effectiveMove.speed : 0,
      vy: effectiveMove.archetype === 'projectile' ? fighter.castDirY * effectiveMove.speed : 0,
      dirX: fighter.castDirX,
      dirY: fighter.castDirY,
      elapsed: 0,
      duration: effectiveMove.duration,
      distanceTraveled: 0,
      hasHit: false,
    });
  }

  private completeTeleport(fighter: Fighter): void {
    const move = fighter.teleportMove;
    fighter.teleportMove = null;
    fighter.x = fighter.teleportTargetX;
    fighter.y = fighter.teleportTargetY;

    const target = fighter.isEnemy ? this.player : this.enemy;
    const dir = this.getAimDirection(fighter, target);
    fighter.facingX = dir.x;
    fighter.facingY = dir.y;

    this.audio.play('aoe_burst', 0.26);
    this.spawnBurst(fighter.x, fighter.y, '#e879f9', 24);
    this.spawnBurst(fighter.x, fighter.y, '#f5d0fe', 12);

    if (move) {
      // Unleash an immediate psychic ambush shockwave right on reappearance!
      const strikeMove: MoveDef = { ...move, archetype: 'aoe' };
      this.attacks.push({
        id: this.nextAttackId++,
        move: strikeMove,
        ownerIsEnemy: fighter.isEnemy,
        x: fighter.x,
        y: fighter.y,
        vx: 0,
        vy: 0,
        dirX: dir.x,
        dirY: dir.y,
        elapsed: 0,
        duration: strikeMove.duration,
        distanceTraveled: 0,
        hasHit: false,
      });
    }

    if (fighter.isEnemy) {
      fighter.aiThinkTimer = 0.28;
    }
  }

  private startDigAbility(fighter: Fighter): void {
    fighter.member.mp = Math.max(0, fighter.member.mp - 10);
    fighter.digPhase = 'underground';
    fighter.digTimer = 3.0; // 3 full seconds underground & 100% immune!
    fighter.digCooldown = 9.0;
    fighter.isCharging = false;
    fighter.vx = 0;
    fighter.vy = 0;
    this.audio.play('aoe_burst', 0.24);
    this.spawnBurst(fighter.x, fighter.y + 8, '#a8a29e', 18);
    this.spawnBurst(fighter.x, fighter.y + 8, '#78350f', 12);
    this.spawnText(fighter.x, fighter.y - 26, 'DIG!', '#fde047', 1.15);
  }

  private completeDigEruption(fighter: Fighter): void {
    fighter.digPhase = 'none';
    fighter.x = fighter.digTargetX;
    fighter.y = fighter.digTargetY;
    const target = fighter.isEnemy ? this.player : this.enemy;
    const dir = this.getAimDirection(fighter, target);
    fighter.facingX = dir.x;
    fighter.facingY = dir.y;

    this.audio.play('aoe_burst', 0.36);
    this.triggerShake(0.28, 9);
    this.spawnBurst(fighter.x, fighter.y, '#d6d3d1', 26);
    this.spawnBurst(fighter.x, fighter.y, '#92400e', 18);
    this.spawnText(fighter.x, fighter.y - 30, 'ERUPTION!', '#fb923c', 1.15);

    const digMove: MoveDef = MOVES.dig ?? {
      id: 'dig',
      name: 'Dig',
      type: 'ground',
      category: 'physical',
      archetype: 'aoe',
      sizeTier: 'large',
      vfxStyle: 'rock',
      power: 80,
      mpCost: 10,
      cooldown: 6,
      castTime: 0.1,
      range: 0,
      speed: 0,
      radius: 68,
      duration: 0.34,
      knockback: 260,
      color: '#a16207',
      coreColor: '#fef08a',
      sfxId: 'aoe_burst',
      description: 'Burrows underground and erupts beneath the foe.',
    };
    this.attacks.push({
      id: this.nextAttackId++,
      move: { ...digMove, archetype: 'aoe', radius: 68, duration: 0.34 },
      ownerIsEnemy: fighter.isEnemy,
      x: fighter.x,
      y: fighter.y,
      vx: 0,
      vy: 0,
      dirX: dir.x,
      dirY: dir.y,
      elapsed: 0,
      duration: 0.34,
      distanceTraveled: 0,
      hasHit: false,
    });
  }

  private updateEnemyAI(dt: number): void {
    const e = this.enemy;
    const p = this.player;

    if (e.castingMove || e.dashTimer > 0 || e.teleportTimer > 0 || e.digPhase !== 'none') return;

    const dx = p.x - e.x;
    const dy = p.y - e.y;
    const dist = Math.hypot(dx, dy) || 1;
    const nx = dx / dist;
    const ny = dy / dist;

    e.facingX = nx;
    e.facingY = ny;

    // Steep level-scaled tactical cunning (Lv.5 ≈ 0.33, Lv.10 ≈ 0.71, Lv.14+ = 1.0; Gym Leaders get +0.25!)
    const gymBoost = this.activeGymInfo ? 0.25 : 0;
    const lvIq = Math.min(0.95, Math.pow(Math.max(1, e.member.level) / 14, 1.35));
    const iq = Math.min(1, 0.08 + lvIq + gymBoost);

    // 1. ONIX SPECIAL ABILITY: DIG (10 EN cost -> 3s underground immune -> 1s cracked floor -> eruption!)
    if (
      (e.member.species.id === 'onix' || e.member.species.id === 'diglett' || e.member.species.id === 'dugtrio') &&
      e.digCooldown <= 0 &&
      e.member.mp >= 10 &&
      Math.random() < 0.015 + iq * 0.02
    ) {
      this.startDigAbility(e);
      return;
    }

    // 2. DETECT & DODGE INCOMING PLAYER ATTACKS (sidestep or JUMP over projectiles!)
    let dodgeX = 0;
    let dodgeY = 0;
    for (const a of this.attacks) {
      if (a.ownerIsEnemy) continue;
      const adx = e.x - a.x;
      const ady = e.y - a.y;
      const adist = Math.hypot(adx, ady);
      if (adist < 145) {
        const headingDot = a.dirX * (adx / (adist || 1)) + a.dirY * (ady / (adist || 1));
        if (headingDot > 0.45 && Math.random() < 0.35 + iq * 0.6) {
          e.isCharging = false;
          // Perpendicular evasive sidestep
          dodgeX = -a.dirY * e.aiStrafeDir;
          dodgeY = a.dirX * e.aiStrafeDir;
          // Higher-level Pokémon jump over incoming ground/projectile attacks!
          if (e.z <= 0.5 && e.member.stamina >= JUMP_STAMINA_COST && adist < 95 && Math.random() < iq * 0.45) {
            e.member.stamina -= JUMP_STAMINA_COST;
            e.vz = e.member.stats.jumpVelocity;
          }
          break;
        }
      }
    }

    // 3. TACTICAL CHARGING: step away to safe range & charge Energy when low on EN!
    if (e.member.mp < e.member.stats.maxMp * 0.28 && dist > 140 && dodgeX === 0 && iq > 0.3) {
      e.isCharging = true;
      e.vx = 0;
      e.vy = 0;
      e.member.mp = Math.min(
        e.member.stats.maxMp,
        e.member.mp + getChargeMpPerSec(e.member.level) * 0.9 * dt,
      );
      e.member.stamina = Math.min(
        e.member.stats.maxStamina,
        e.member.stamina + PASSIVE_STAMINA_PER_SEC * 3.5 * dt,
      );
      if (Math.random() < 0.28) {
        this.particles.push({
          x: e.x + (Math.random() - 0.5) * 32,
          y: e.y + 8,
          vx: (Math.random() - 0.5) * 14,
          vy: -45 - Math.random() * 45,
          radius: 2.5,
          color: '#fbbf24',
          life: 0.28,
          maxLife: 0.28,
        });
      }
      return;
    } else {
      e.isCharging = false;
    }

    // 4. ATTACK DECISION & FEINTING
    e.aiThinkTimer -= dt;
    if (e.aiThinkTimer <= 0) {
      e.aiThinkTimer = Math.max(0.32, 0.88 - iq * 0.44) + Math.random() * 0.35;
      if (Math.random() < 0.4 + iq * 0.25) e.aiStrafeDir *= -1;

      const candidates = e.member.equippedMoves
        .map((id, idx) => ({ move: MOVES[id], idx }))
        .filter((entry): entry is { move: MoveDef; idx: number } => {
          const m = entry.move;
          if (!m) return false;
          if (!isMoveUnlocked(m.id, entry.idx, e.member.level)) return false;
          if ((e.member.cooldowns[m.id] ?? 0) > 0) return false;
          const costs = this.getMoveCosts(m, entry.idx);
          if (e.member.mp < costs.en || e.member.stamina < costs.st) return false;
          if (m.archetype === 'teleport') return true;
          if (m.archetype === 'aoe') return dist < m.radius * 1.15;
          if (m.archetype === 'melee') return dist < m.range + 30;
          if (m.archetype === 'beam' || m.archetype === 'cone') return dist < m.range + 20;
          return true;
        });

      if (candidates.length > 0 && Math.random() < 0.62 + iq * 0.3) {
        const teleportEntry = candidates.find((c) => c.move.archetype === 'teleport');
        // Smarter AI favors stronger special/ranged moves when available
        candidates.sort((a, b) => b.move.power - a.move.power);
        const chosen =
          teleportEntry && (dist > 110 || Math.random() < 0.5)
            ? teleportEntry
            : Math.random() < iq * 0.65
              ? candidates[0]
              : candidates[Math.floor(Math.random() * candidates.length)];
        this.tryUseMove(e, chosen.move, p, chosen.idx);
        return;
      }
    }

    // 5. TACTICAL MOVEMENT: Dodge, Corner Player near Arena Walls, or Feint & Kite!
    const speed = e.member.stats.moveSpeed * (0.74 + iq * 0.22);
    const perpX = -ny * e.aiStrafeDir;
    const perpY = nx * e.aiStrafeDir;

    if (dodgeX !== 0 || dodgeY !== 0) {
      e.vx = dodgeX * speed * 1.15;
      e.vy = dodgeY * speed * 1.15;
      return;
    }

    // Check if player is near the round arena perimeter -> push in to corner them!
    const playerNearWall = Math.hypot(p.x - ARENA.cx, p.y - ARENA.cy) > ARENA.radius - 95;
    // Check if enemy needs space to charge Energy -> retreat!
    const wantsSpace = e.member.mp < e.member.stats.maxMp * 0.3 && iq > 0.3;

    if (wantsSpace && dist < 175) {
      e.vx = (-nx * 0.8 + perpX * 0.45) * speed;
      e.vy = (-ny * 0.8 + perpY * 0.45) * speed;
    } else if (playerNearWall && iq > 0.4 && dist > 68) {
      // Aggressive cornering pressure!
      e.vx = (nx * 0.92 + perpX * 0.22) * speed;
      e.vy = (ny * 0.92 + perpY * 0.22) * speed;
    } else if (dist > 165) {
      e.vx = (nx * 0.85 + perpX * 0.28) * speed;
      e.vy = (ny * 0.85 + perpY * 0.28) * speed;
    } else if (dist < 68) {
      // Feint & retreat out of melee range after attacking
      e.vx = (-nx * 0.65 + perpX * 0.7) * speed;
      e.vy = (-ny * 0.65 + perpY * 0.7) * speed;
    } else {
      e.vx = (nx * 0.18 + perpX * 0.88) * speed;
      e.vy = (ny * 0.18 + perpY * 0.88) * speed;
    }

    // Smooth AI obstacle avoidance around Towers, Trees, and Lakes!
    const er = e.member.species.radius;
    const lookX = e.x + e.vx * 0.34;
    const lookY = e.y + e.vy * 0.34;
    for (const obs of this.obstacles) {
      const ex = obs.rx + er + 14;
      const ey = obs.ry + er + 14;
      const ox = (lookX - obs.x) / ex;
      const oy = (lookY - obs.y) / ey;
      if (ox * ox + oy * oy < 1) {
        const tangX = -oy * e.aiStrafeDir;
        const tangY = ox * e.aiStrafeDir;
        const tLen = Math.hypot(tangX, tangY) || 1;
        e.vx = (tangX / tLen) * speed;
        e.vy = (tangY / tLen) * speed;
        break;
      }
    }
  }

  private updateFighter(f: Fighter, dt: number): void {
    f.animTime += dt;
    if (f.hitFlashTimer > 0) f.hitFlashTimer = Math.max(0, f.hitFlashTimer - dt);
    if (f.invulnTimer > 0) f.invulnTimer = Math.max(0, f.invulnTimer - dt);
    if (f.basicCooldown > 0) f.basicCooldown = Math.max(0, f.basicCooldown - dt);
    if (f.digCooldown > 0) f.digCooldown = Math.max(0, f.digCooldown - dt);

    // Multi-charge Dash recharge (1.0s per charge up to maxDashCharges: 1–5 based on Speed)
    const maxCharges = f.member.stats.maxDashCharges;
    if (f.dashCharges < maxCharges) {
      if (f.dashRegenTimer <= 0) f.dashRegenTimer = DASH_COOLDOWN;
      f.dashRegenTimer -= dt;
      if (f.dashRegenTimer <= 0) {
        f.dashCharges = Math.min(maxCharges, f.dashCharges + 1);
        f.dashRegenTimer = f.dashCharges < maxCharges ? DASH_COOLDOWN : 0;
      }
      f.dashCooldown = f.dashCharges <= 0 ? Math.max(0, f.dashRegenTimer) : 0;
    } else {
      f.dashRegenTimer = 0;
      f.dashCooldown = 0;
    }

    // Slow passive Energy & Stamina recovery; hold CHG to speed up both!
    f.member.mp = Math.min(f.member.stats.maxMp, f.member.mp + PASSIVE_MP_PER_SEC * dt);
    f.member.stamina = Math.min(
      f.member.stats.maxStamina,
      f.member.stamina + PASSIVE_STAMINA_PER_SEC * dt,
    );

    // Speed-scaled cooldown recovery (faster Pokémon recover abilities faster!)
    const cdStep = dt * f.member.stats.cooldownRecoveryRate;
    for (const moveId of Object.keys(f.member.cooldowns)) {
      if (f.member.cooldowns[moveId] > 0) {
        f.member.cooldowns[moveId] = Math.max(0, f.member.cooldowns[moveId] - cdStep);
      }
    }

    // Active Underground DIG Ambush (3s underground immune -> 1s cracked floor telegraph -> eruption!)
    if (f.digPhase === 'underground') {
      f.digTimer -= dt;
      f.vx = 0;
      f.vy = 0;
      if (f.digTimer <= 0) {
        const target = f.isEnemy ? this.player : this.enemy;
        const r = f.member.species.radius;
        const clampedDig = clampToRoundArena(target.x, target.y, r + 12);
        const safeDig = this.pushPointOutOfObstacles(clampedDig.x, clampedDig.y, r);
        f.digTargetX = safeDig.x;
        f.digTargetY = safeDig.y;
        f.digPhase = 'telegraph';
        f.digTimer = 1.0; // Cracked floor warning for 1 full second before erupting!
        this.audio.play('hit_normal', 0.25);
        this.triggerShake(0.25, 3.5);
        this.spawnBurst(f.digTargetX, f.digTargetY, '#a8a29e', 14);
      }
      return;
    }
    if (f.digPhase === 'telegraph') {
      f.digTimer -= dt;
      f.vx = 0;
      f.vy = 0;
      if (Math.random() < 0.45) {
        this.particles.push({
          x: f.digTargetX + (Math.random() - 0.5) * 38,
          y: f.digTargetY + (Math.random() - 0.5) * 18,
          vx: (Math.random() - 0.5) * 35,
          vy: -30 - Math.random() * 45,
          radius: 3,
          color: '#78716c',
          life: 0.26,
          maxLife: 0.26,
        });
      }
      if (f.digTimer <= 0) {
        this.completeDigEruption(f);
      }
      return;
    }

    // Active Boss Teleport blink (vanished in transit)
    if (f.teleportTimer > 0) {
      f.teleportTimer = Math.max(0, f.teleportTimer - dt);
      f.vx = 0;
      f.vy = 0;
      if (f.teleportTimer <= 0) {
        this.completeTeleport(f);
      }
      return;
    }

    // Jump & persistent Flying physics
    if (f.isFlying) {
      f.member.flyEnergy = Math.max(0, f.member.flyEnergy - FLY_DRAIN_PER_SEC * dt);
      f.vz = 0;
      const targetZ = FLY_HOVER_Z + Math.sin(f.animTime * 8) * 3;
      f.z += (targetZ - f.z) * Math.min(1, dt * 12);
      if (Math.random() < 0.25) {
        this.particles.push({
          x: f.x + (Math.random() - 0.5) * 20,
          y: f.y - f.z + 10,
          vx: (Math.random() - 0.5) * 24,
          vy: 28 + Math.random() * 20,
          radius: 2.2,
          color: '#e0e7ff',
          life: 0.24,
          maxLife: 0.24,
        });
      }
      if (f.member.flyEnergy <= 0) {
        f.isFlying = false;
      }
    } else if (f.z > 0 || f.vz > 0) {
      f.z += f.vz * dt;
      f.vz -= f.member.stats.jumpGravity * dt;
      if (f.z <= 0) {
        f.z = 0;
        f.vz = 0;
        this.spawnBurst(f.x, f.y + 10, '#cbd5e1', 5);
      }
    } else if (f.member.species.types.includes('flying')) {
      // Recover Flying Energy on the ground at 1/sec up to 100
      f.member.flyEnergy = Math.min(MAX_FLY_ENERGY, f.member.flyEnergy + FLY_REGEN_PER_SEC * dt);
    }

    if (f.castingMove) {
      f.castTimer -= dt;
      if (f.castTimer <= 0) {
        this.fireCastMove(f);
      }
    }

    if (f.dashTimer > 0) {
      f.dashTimer = Math.max(0, f.dashTimer - dt);
      f.vx = f.dashDirX * 540;
      f.vy = f.dashDirY * 540;
    }

    // Apply movement + smoothly decaying hit knockback velocity
    f.x += (f.vx + f.kbVx) * dt;
    f.y += (f.vy + f.kbVy) * dt;

    if (Math.abs(f.kbVx) > 0.1 || Math.abs(f.kbVy) > 0.1) {
      const kbDecay = Math.exp(-8.5 * dt);
      f.kbVx *= kbDecay;
      f.kbVy *= kbDecay;
      if (Math.hypot(f.kbVx, f.kbVy) < 6) {
        f.kbVx = 0;
        f.kbVy = 0;
      }
    }

    if (f.castingMove) {
      f.vx *= 0.82;
      f.vy *= 0.82;
    }

    const r = f.member.species.radius;
    const clampedPos = clampToRoundArena(f.x, f.y, r);
    f.x = clampedPos.x;
    f.y = clampedPos.y;
    this.resolveFighterObstacles(f);
  }

  private separateFighters(): void {
    // Allow jumping right over, teleporting past, or digging under the opponent!
    if (
      this.player.z > 18 ||
      this.enemy.z > 18 ||
      this.player.teleportTimer > 0 ||
      this.enemy.teleportTimer > 0 ||
      this.player.digPhase !== 'none' ||
      this.enemy.digPhase !== 'none'
    ) {
      return;
    }
    const dx = this.enemy.x - this.player.x;
    const dy = this.enemy.y - this.player.y;
    const dist = Math.hypot(dx, dy) || 0.01;
    const minDist = this.player.member.species.radius + this.enemy.member.species.radius + 4;
    if (dist < minDist) {
      const overlap = (minDist - dist) * 0.5;
      const nx = dx / dist;
      const ny = dy / dist;
      this.player.x -= nx * overlap;
      this.player.y -= ny * overlap;
      this.enemy.x += nx * overlap;
      this.enemy.y += ny * overlap;
    }
  }

  private updateAttacks(dt: number): void {
    // Poké Arena 2D signature Mid-Air Projectile & Beam Clashing!
    for (let i = this.attacks.length - 1; i >= 0; i--) {
      const a = this.attacks[i];
      if (a.hasHit || a.move.archetype !== 'projectile') continue;
      for (let j = i - 1; j >= 0; j--) {
        const b = this.attacks[j];
        if (b.hasHit || b.move.archetype !== 'projectile' || a.ownerIsEnemy === b.ownerIsEnemy) continue;
        const clashDist = (a.move.radius || 10) + (b.move.radius || 10) + 6;
        if (Math.hypot(a.x - b.x, a.y - b.y) <= clashDist) {
          const mx = (a.x + b.x) * 0.5;
          const my = (a.y + b.y) * 0.5;
          const powA = a.move.power * (a.chargeMult ?? 1);
          const powB = b.move.power * (b.chargeMult ?? 1);
          this.spawnBurst(mx, my, '#fef08a', 14);
          this.spawnBurst(mx, my, a.move.color, 8);
          this.spawnText(mx, my - 18, 'CLASH!', '#fef08a', 0.92);
          this.audio.play('hit_normal', 0.28);
          this.hitstopTimer = Math.max(this.hitstopTimer, 0.035);
          if (powA > powB * 1.28) {
            b.hasHit = true;
            this.attacks.splice(j, 1);
            i -= 1;
          } else if (powB > powA * 1.28) {
            a.hasHit = true;
            this.attacks.splice(i, 1);
            break;
          } else {
            a.hasHit = true;
            b.hasHit = true;
            this.attacks.splice(i, 1);
            this.attacks.splice(j, 1);
            i -= 1;
            break;
          }
        }
      }
    }

    for (let i = this.attacks.length - 1; i >= 0; i--) {
      const a = this.attacks[i];
      a.elapsed += dt;

      const owner = a.ownerIsEnemy ? this.enemy : this.player;
      const target = a.ownerIsEnemy ? this.player : this.enemy;

      if (a.move.archetype === 'projectile') {
        const speed = Math.hypot(a.vx, a.vy) || a.move.speed || 280;

        if (a.pattern === 'twin_helix') {
          // Counter-spiraling double-helix projectiles weaving forward along the launch axis!
          const fwdX = a.initDirX ?? a.dirX;
          const fwdY = a.initDirY ?? a.dirY;
          const perpX = -fwdY;
          const perpY = fwdX;
          const sign = a.helixSign ?? 1;
          const freq = 14.5;
          const amp = 22;
          a.helixPhase = (a.helixPhase ?? 0) + dt * freq;
          const baseSpeed = a.move.speed || 280;
          const lateralVel = Math.cos(a.helixPhase) * amp * freq * sign;
          a.vx = fwdX * baseSpeed + perpX * lateralVel;
          a.vy = fwdY * baseSpeed + perpY * lateralVel;
          const vMag = Math.hypot(a.vx, a.vy) || 1;
          a.dirX = a.vx / vMag;
          a.dirY = a.vy / vMag;
        } else if (a.pattern === 'cone_horiz' && a.elapsed >= (a.phaseTimer ?? 0.24)) {
          // After fanning out in a cone, straighten and travel horizontally!
          const targetVx = (a.horizDirX ?? (a.dirX >= 0 ? 1 : -1)) * speed;
          const blend = Math.min(1, dt * 14);
          a.vx += (targetVx - a.vx) * blend;
          a.vy += (0 - a.vy) * blend;
          const mag = Math.hypot(a.vx, a.vy) || 1;
          a.vx = (a.vx / mag) * speed;
          a.vy = (a.vy / mag) * speed;
          a.dirX = a.vx / speed;
          a.dirY = a.vy / speed;
        } else if (a.pattern === 'guided_barrage' && a.elapsed < 1.65) {
          // Smooth guided missiles: accelerate & curve gracefully toward opponent with wider tracking arc
          const curAngle = Math.atan2(a.vy, a.vx);
          const desiredAngle = Math.atan2(target.y - a.y, target.x - a.x);
          let diff = desiredAngle - curAngle;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          const turnRate = a.elapsed < 0.16 ? 1.4 : 4.2;
          const maxStep = turnRate * dt;
          const nextAngle = curAngle + Math.max(-maxStep, Math.min(maxStep, diff));
          const boostedSpeed = Math.min(speed * 1.18, speed * (1 + a.elapsed * 0.25));
          a.dirX = Math.cos(nextAngle);
          a.dirY = Math.sin(nextAngle);
          a.vx = a.dirX * boostedSpeed;
          a.vy = a.dirY * boostedSpeed;
        } else if (a.pattern === 'spiral_vortex') {
          // Gently curve each vortex bolt in a hypnotic expanding spiral
          const curAngle = Math.atan2(a.vy, a.vx);
          const spin = (a.helixSign ?? 1) * 1.65 * dt;
          const nextAngle = curAngle + spin;
          a.dirX = Math.cos(nextAngle);
          a.dirY = Math.sin(nextAngle);
          a.vx = a.dirX * speed;
          a.vy = a.dirY * speed;
        } else if (a.pattern === 'homing_30' && a.elapsed < 1.15) {
          // Gently home toward target, NEVER curving > 30° from initial launch angle and NEVER reversing!
          const initAngle = Math.atan2(a.initDirY ?? a.dirY, a.initDirX ?? a.dirX);
          const curAngle = Math.atan2(a.vy, a.vx);
          const desiredAngle = Math.atan2(target.y - a.y, target.x - a.x);

          const wrap = (ang: number) => {
            let r = ang;
            while (r > Math.PI) r -= Math.PI * 2;
            while (r < -Math.PI) r += Math.PI * 2;
            return r;
          };

          const diffFromInit = wrap(desiredAngle - initAngle);
          // Only steer if target is still ahead (within ±90° of launch), and clamp total offset to ±30° (π/6)
          if (Math.abs(diffFromInit) < Math.PI * 0.5) {
            const maxTurn = Math.PI / 6; // 30 degrees
            const clampedTarget = initAngle + Math.max(-maxTurn, Math.min(maxTurn, diffFromInit));
            const stepDiff = wrap(clampedTarget - curAngle);
            const maxStep = 2.4 * dt;
            const nextAngle = curAngle + Math.max(-maxStep, Math.min(maxStep, stepDiff));
            const finalOffset = Math.max(-maxTurn, Math.min(maxTurn, wrap(nextAngle - initAngle)));
            const finalAngle = initAngle + finalOffset;
            a.dirX = Math.cos(finalAngle);
            a.dirY = Math.sin(finalAngle);
            a.vx = a.dirX * speed;
            a.vy = a.dirY * speed;
          }
        }

        const prevX = a.x;
        const prevY = a.y;
        const stepX = a.vx * dt;
        const stepY = a.vy * dt;
        a.x += stepX;
        a.y += stepY;
        a.distanceTraveled += Math.hypot(stepX, stepY);

        const blockedByObs = this.doesSegmentHitTallObstacle(prevX, prevY, a.x, a.y);
        if (blockedByObs) {
          this.spawnBurst(
            a.x,
            a.y,
            blockedByObs.kind === 'tower' ? '#cbd5e1' : '#22c55e',
            10,
          );
          this.audio.playContextualHit(false, false, 0.75, 0.18);
          this.attacks.splice(i, 1);
          continue;
        }

        const trailChance = a.pattern === 'single_blast' || a.pattern === 'guided_barrage' ? 0.92 : 0.68;
        if (Math.random() < trailChance) {
          this.particles.push({
            x: a.x + (Math.random() - 0.5) * 6,
            y: a.y + (Math.random() - 0.5) * 6,
            vx: -a.vx * 0.14 + (Math.random() - 0.5) * 26,
            vy: -a.vy * 0.14 + (Math.random() - 0.5) * 26,
            radius: a.pattern === 'guided_barrage' ? 4.2 : a.pattern === 'single_blast' ? 4 : 3,
            color: (a.pattern === 'single_blast' || a.pattern === 'guided_barrage') && Math.random() < 0.45 ? a.move.coreColor : a.move.color,
            life: 0.24,
            maxLife: 0.24,
          });
        }
      } else if (a.pattern === 'sky_drop' || a.pattern === 'area_eruption') {
        // Stay anchored at the highlighted danger zone; trigger impact after delay!
        const delay = a.skyFallDelay ?? 2.0;
        if (!a.skyImpacted && a.elapsed >= delay) {
          a.skyImpacted = true;
          this.audio.play('aoe_burst', 0.36);
          this.triggerShake(0.24, 6.5);
          this.spawnBurst(a.x, a.y, a.move.color, 22);
          this.spawnBurst(a.x, a.y, a.move.coreColor, 14);
        }
      } else if (a.move.archetype === 'dash' || a.move.archetype === 'aoe') {
        a.x = owner.x;
        a.y = owner.y;
      } else if (a.move.archetype === 'beam' || a.move.archetype === 'cone') {
        a.x = owner.x + a.dirX * (owner.member.species.radius + 6);
        a.y = owner.y + a.dirY * (owner.member.species.radius + 6);
        if (Math.random() < 0.72) {
          const dist = Math.random() * a.move.range;
          const spread = a.move.archetype === 'cone' ? (Math.random() - 0.5) * 2 * (a.move.coneAngle ?? 0.45) : 0;
          const ang = Math.atan2(a.dirY, a.dirX) + spread;
          this.particles.push({
            x: a.x + Math.cos(ang) * dist + (Math.random() - 0.5) * 10,
            y: a.y + Math.sin(ang) * dist + (Math.random() - 0.5) * 10,
            vx: (Math.random() - 0.5) * 40,
            vy: -20 - Math.random() * 40,
            radius: a.move.sizeTier === 'huge' ? 3.5 : 2.2,
            color: a.move.coreColor,
            life: 0.22,
            maxLife: 0.22,
          });
        }
      }

      // Airborne combat rules:
      // - Flying-type Pokémon hovering in air: IMMUNE to Physical attacks, but Special attacks HIT for 1.2× damage!
      // - Non-flying Pokémon at peak jump height: briefly dodges ground/projectile/beam attacks (but NOT sky drops!).
      const targetIsAirborneFlying =
        target.isFlying || (target.z > 16 && target.member.species.types.includes('flying'));
      const isPhysical = a.move.category === 'physical';
      const dodgedByJump = a.pattern !== 'sky_drop' && !targetIsAirborneFlying && target.z > 16;

      if (
        !a.hasHit &&
        !dodgedByJump &&
        target.teleportTimer <= 0 &&
        target.digPhase === 'none' &&
        target.invulnTimer <= 0 &&
        this.checkAttackHit(a, target)
      ) {
        if (targetIsAirborneFlying && isPhysical && a.pattern !== 'sky_drop') {
          if (!a.immuneShown) {
            a.immuneShown = true;
            this.spawnText(target.x, target.y - 34, 'FLYING IMMUNE!', '#a78bfa', 0.85);
          }
        } else {
          a.hasHit = true;
          this.applyHit(a, owner, target, targetIsAirborneFlying && !isPhysical ? 1.2 : 1.0);
          if (a.move.archetype === 'projectile') {
            this.attacks.splice(i, 1);
            continue;
          }
        }
      }

      const outOfBounds =
        a.move.archetype === 'projectile' &&
        (isOutsideRoundArena(a.x, a.y, 12) || a.distanceTraveled >= a.move.range);

      if (a.elapsed >= a.duration || outOfBounds) {
        this.attacks.splice(i, 1);
      }
    }
  }

  private checkAttackHit(a: ActiveAttack, target: Fighter): boolean {
    const tr = target.member.species.radius;

    if (a.pattern === 'sky_drop' || a.pattern === 'area_eruption') {
      const delay = a.skyFallDelay ?? 2.0;
      if (a.elapsed < delay || a.elapsed > delay + 0.3) return false;
      return Math.hypot(target.x - a.x, target.y - a.y) <= a.move.radius + tr;
    }

    if (a.move.archetype === 'cone') {
      const dx = target.x - a.x;
      const dy = target.y - a.y;
      const dist = Math.hypot(dx, dy);
      const grow = Math.min(1, a.elapsed / 0.12);
      if (dist > a.move.range * grow + tr) return false;
      if (dist <= tr + 8) return true;
      const dot = (dx / dist) * a.dirX + (dy / dist) * a.dirY;
      const angleDiff = Math.acos(Math.max(-1, Math.min(1, dot)));
      const halfAngle = (a.move.coneAngle ?? 0.45) + Math.atan2(tr, dist);
      return angleDiff <= halfAngle;
    }

    if (a.move.archetype === 'beam') {
      const x1 = a.x;
      const y1 = a.y;
      const x2 = a.x + a.dirX * a.move.range;
      const y2 = a.y + a.dirY * a.move.range;
      const ldx = x2 - x1;
      const ldy = y2 - y1;
      const lenSq = ldx * ldx + ldy * ldy || 1;
      const t = Math.max(0, Math.min(1, ((target.x - x1) * ldx + (target.y - y1) * ldy) / lenSq));
      const cx = x1 + t * ldx;
      const cy = y1 + t * ldy;
      const hitRadius = a.move.type === 'electric' ? 12 : a.move.radius;
      if (Math.hypot(target.x - cx, target.y - cy) > hitRadius + tr) return false;
      // Standing behind a solid Tower or Tree shields from beams!
      if (this.doesSegmentHitTallObstacle(x1, y1, cx, cy)) return false;
      return true;
    }

    if (a.move.archetype === 'aoe') {
      const progress = Math.min(1, a.elapsed / (a.duration * 0.75));
      const currentRadius = a.move.radius * progress;
      return Math.hypot(target.x - a.x, target.y - a.y) <= currentRadius + tr;
    }

    return Math.hypot(target.x - a.x, target.y - a.y) <= a.move.radius + tr;
  }

  private applyHit(a: ActiveAttack, attacker: Fighter, target: Fighter, extraMultiplier = 1.0): void {
    const typeMult = getTypeMultiplier(a.move.type, target.member.species.types);
    const stab = attacker.member.species.types.includes(a.move.type) ? 1.2 : 1.0;
    const isPhysical = a.move.category === 'physical';
    const isCrit = typeMult > 0 && Math.random() < attacker.member.stats.critChance;

    const damage = calculateDamage({
      level: attacker.member.level,
      defenderLevel: target.member.level,
      power: a.move.power,
      isPhysical,
      attacker: attacker.member.stats,
      defender: target.member.stats,
      stab,
      typeMultiplier: typeMult,
      isCrit,
      extraMultiplier: extraMultiplier * (a.chargeMult ?? 1.0),
    });

    const prevHp = target.member.hp;
    target.member.hp = Math.max(0, target.member.hp - damage);
    const actualDamage = Math.max(0, prevHp - target.member.hp);
    target.hitFlashTimer = 0.14;
    target.invulnTimer = 0.18;
    const wasCharging =
      target.isCharging || target.specialChargeTime > 0.08 || target.castingMove !== null;
    if (wasCharging) {
      target.isCharging = false;
      target.specialChargeTime = 0;
      target.specialChargePaidEn = 0; // Mana already spent while charging is LOST!
      target.castingMove = null;
      target.castTimer = 0;
      target.pendingChargeMult = 1.0;
      this.spawnText(target.x, target.y - target.z - 42, 'CHARGE BROKEN!', '#f87171', 0.92);
    } else {
      target.isCharging = false;
      target.specialChargeTime = 0;
      target.specialChargePaidEn = 0;
    }

    // Physics-based knockback scaled by Attacker's Attack vs Defender's Defense
    const offStat = isPhysical ? attacker.member.stats.attack : attacker.member.stats.spAttack;
    const defStat = isPhysical ? target.member.stats.defense : target.member.stats.spDefense;
    const pushRatio = Math.max(0.45, Math.min(2.4, Math.pow(offStat / Math.max(1, defStat), 0.95)));
    const basePush = 145 + a.move.knockback * 0.95;
    const pushSpeed = Math.min(680, Math.max(115, basePush * pushRatio * (isPhysical ? 1.15 : 0.95)));
    let pushDirX = a.dirX;
    let pushDirY = a.dirY;
    if (a.move.archetype === 'aoe' || (Math.abs(pushDirX) < 0.01 && Math.abs(pushDirY) < 0.01)) {
      const pdx = target.x - a.x;
      const pdy = target.y - a.y;
      const pd = Math.hypot(pdx, pdy) || 1;
      pushDirX = pdx / pd;
      pushDirY = pdy / pd;
    }
    target.kbVx += pushDirX * pushSpeed;
    target.kbVy += pushDirY * pushSpeed;

    const burstCount =
      a.move.sizeTier === 'huge' ? 28 : a.move.sizeTier === 'large' ? 18 : a.move.sizeTier === 'medium' ? 12 : 8;
    this.spawnBurst(target.x, target.y, a.move.color, typeMult >= 2 || isCrit ? burstCount + 6 : burstCount);
    this.audio.playContextualHit(
      typeMult >= 2 || isCrit || a.move.sizeTier === 'huge',
      isPhysical,
      pushRatio,
      0.3,
    );

    if (typeMult === 0) {
      this.spawnText(target.x, target.y - 24, 'NO EFFECT', '#94a3b8', 0.95);
    } else {
      const dmgColor = isCrit ? '#fb7185' : typeMult >= 2 ? '#fde047' : typeMult < 1 ? '#94a3b8' : '#ffffff';
      const dmgScale = a.move.sizeTier === 'huge' || isCrit ? 1.35 : typeMult >= 2 ? 1.25 : 1.0;
      this.spawnText(target.x, target.y - 24, `-${damage}`, dmgColor, dmgScale);
      if (a.move.sizeTier === 'huge') {
        this.hitstopTimer = 0.08;
        this.triggerShake(0.28, 10);
      } else if (typeMult >= 2 || isCrit) {
        this.hitstopTimer = 0.05;
        this.triggerShake(0.18, 6);
      } else if (a.move.sizeTier === 'large') {
        this.triggerShake(0.14, 5);
      } else {
        this.triggerShake(0.09, 2.5);
      }

      if (extraMultiplier > 1.05) {
        this.spawnText(target.x, target.y - 58, 'AIRBORNE 1.2×!', '#c084fc', 0.85);
      }
      if (isCrit) {
        this.spawnText(target.x, target.y - 42, 'CRITICAL HIT!', '#fb7185', 0.9);
      } else if (typeMult >= 2) {
        this.spawnText(target.x, target.y - 42, 'SUPER EFFECTIVE!', '#fbbf24', 0.85);
      } else if (typeMult < 1) {
        this.spawnText(target.x, target.y - 42, 'NOT VERY EFFECTIVE', '#cbd5e1', 0.78);
      }
    }

    // Pro-rata XP granted immediately during battle based on % of enemy HP dealt!
    if (target.isEnemy && actualDamage > 0 && this.enemyTotalBattleXp > 0) {
      const enemyMaxHp = Math.max(1, target.member.stats.maxHp);
      const fracDealt = Math.min(1, (enemyMaxHp - target.member.hp) / enemyMaxHp);
      const targetCumXp = Math.round(this.enemyTotalBattleXp * fracDealt);
      const hitXp = Math.max(0, targetCumXp - this.enemyXpGrantedSoFar);
      if (hitXp > 0) {
        this.enemyXpGrantedSoFar += hitXp;
        this.spawnText(this.player.x, this.player.y - 36, `+${hitXp} XP`, '#fde047', 0.95);
        const res = this.applyXpAndEvolution(this.player.member, hitXp);
        if (res.evolvedFromSpecies && res.evolvedToSpecies) {
          this.spawnBurst(this.player.x, this.player.y, '#fde047', 30);
          this.spawnText(this.player.x, this.player.y - 56, 'EVOLVED!', '#fde047', 1.3);
          this.triggerEvolutionCutscene(res.evolvedFromSpecies, res.evolvedToSpecies);
        } else if (res.leveledUp) {
          this.spawnBurst(this.player.x, this.player.y, '#38bdf8', 22);
          this.spawnText(
            this.player.x,
            this.player.y - 56,
            `LEVEL UP! Lv.${this.player.member.level}`,
            '#fde047',
            1.22,
          );
          this.audio.play('catch_success', 0.24);
          if (res.learnedMoves.length > 0) {
            this.spawnText(
              this.player.x,
              this.player.y - 72,
              `NEW MOVE: ${res.learnedMoves[0]}!`,
              '#38bdf8',
              1.05,
            );
          }
        }
      }
    }

    if (target.member.hp <= 0 && this.pendingKoSide === null) {
      // Stop music immediately & enter punchy slow-motion KO!
      this.audio.stopMusic();
      this.koSlowMoTimer = 1.7;
      this.pendingKoSide = target.isEnemy ? 'enemy' : 'player';
      this.hitstopTimer = 0;
      this.attacks = [];
      this.pokeballs = [];
      this.player.castingMove = null;
      this.enemy.castingMove = null;
      this.player.isCharging = false;
      this.enemy.isCharging = false;
      target.isFlying = false;
      target.vx = a.dirX * Math.max(140, a.move.knockback * 0.85);
      target.vy = a.dirY * Math.max(140, a.move.knockback * 0.85);
      target.hitFlashTimer = 1.8;
      this.triggerShake(0.35, 8);
      this.spawnBurst(target.x, target.y, target.member.species.palette.body, 30);
      this.spawnBurst(target.x, target.y, '#f8fafc', 14);
      this.showBanner(`${target.member.species.name.toUpperCase()} FAINTED!`, 3.0);
    }
  }

  private finishKoAfterSlowMo(side: 'enemy' | 'player'): void {
    if (side === 'enemy') {
      // If an enemy Trainer / Gym Leader still has remaining Pokémon, resume battle BGM for the next round!
      if (this.activeGymInfo && this.activeGymRoster.length > 0) {
        this.audio.setMusicDuck(false);
        this.audio.playMusic(this.activeBattleTrackId, this.activeBattleTrackVol);
      }
      this.awardVictoryRewards(false);
      return;
    }

    const aliveIdx = this.party.findIndex((m) => m.hp > 0);
    if (aliveIdx !== -1) {
      this.audio.setMusicDuck(false);
      this.audio.playMusic(this.activeBattleTrackId, this.activeBattleTrackVol);
      this.activePartyIndex = aliveIdx;
      const nextMember = this.party[aliveIdx];
      this.player = this.makeFighter(
        nextMember,
        false,
        this.player.x,
        this.player.y,
        this.player.facingX,
        this.player.facingY,
      );
      this.player.invulnTimer = 0.8;
      this.showBanner(`Go, ${nextMember.species.name}!`, 1.5);
      this.triggerSwitchCutscene(nextMember.species);
      return;
    }

    this.state = 'defeat';
    this.audio.setMusicDuck(false);
    this.audio.playMusic('bgm_defeat', 0.28);
    this.playOpponentVoice(this.activeGymInfo?.voiceGroup, 'win');
    this.defeatOpponentVictorySpriteId = this.getOpponentPoseSprite(this.activeGymInfo, 'victory');
    this.defeatOpponentName = this.activeGymInfo?.leaderName ?? null;
    const revertedEvolution = this.rollbackPartyAfterDefeat();
    if (this.battleMode === 'story_wild') {
      this.defeatFreezeTimer = 5.0; // Freeze battle screen for 5 full seconds with defeat song!
      this.pendingDefeatRevertedEvo = revertedEvolution;
      this.activeGymRoster = [];
      this.activeGymInfo = null;
      this.showBanner('All POKéMON fainted! Scurrying back to the Pokémon Center...', 5.0);
    } else {
      this.showBanner(`All Pokémon fainted! (Streak: ${this.winStreak}) Tap ATK to Draft`, 99);
    }
  }

  private awardVictoryRewards(caught: boolean): void {
    this.audio.play('catch_success', 0.26);

    const enemyMem = this.enemy.member;
    // Record this species defeat so future kills of the same species diminish by -4% XP each time
    if (!caught) {
      const spId = enemyMem.species.id;
      this.speciesDefeatCount.set(spId, (this.speciesDefeatCount.get(spId) ?? 0) + 1);
    }
    const totalXp =
      this.enemyTotalBattleXp > 0
        ? this.enemyTotalBattleXp
        : calcBattleXpReward(enemyMem.species.dexNumber, enemyMem.level, this.currentEncounter.isRare);
    const remainingXp = Math.max(0, totalXp - this.enemyXpGrantedSoFar);
    this.enemyXpGrantedSoFar = totalXp;

    const notes: string[] = [];
    if (remainingXp > 0) {
      this.spawnText(this.player.x, this.player.y - 36, `+${remainingXp} XP`, '#fde047', 1.15);
    }

    this.party.forEach((m, idx) => {
      if (m.hp <= 0) return;
      const gained = idx === this.activePartyIndex ? remainingXp : Math.max(4, Math.round(totalXp * 0.4));
      if (gained <= 0) return;
      const res = this.applyXpAndEvolution(m, gained);
      if (res.evolvedFromSpecies && res.evolvedToSpecies) {
        notes.push(`${res.evolvedFrom} evolved into ${res.evolvedTo}!`);
        if (idx === this.activePartyIndex) {
          this.spawnBurst(this.player.x, this.player.y, '#fde047', 30);
          this.spawnText(this.player.x, this.player.y - 56, 'EVOLVED!', '#fde047', 1.3);
          this.triggerEvolutionCutscene(res.evolvedFromSpecies, res.evolvedToSpecies);
        }
      } else if (res.leveledUp && idx === this.activePartyIndex) {
        notes.push(`${m.species.name} grew to Lv.${m.level}!`);
        if (res.learnedMoves.length > 0) {
          notes.push(`${m.species.name} learned ${res.learnedMoves.join(', ')}!`);
        }
        this.spawnBurst(this.player.x, this.player.y, '#38bdf8', 22);
        this.spawnText(
          this.player.x,
          this.player.y - 56,
          `LEVEL UP! Lv.${m.level}`,
          '#fde047',
          1.22,
        );
      }
    });

    // Non-Gym Trainer Battle: allow player to Spare/Continue OR execute a Fatality on the trainer's Pokémon!
    if (this.activeGymInfo && !this.activeGymInfo.isGym) {
      this.state = 'victory';
      this.saveStoryState();
      this.onStoryVictoryChoice?.(enemyMem.species.name, this.pokeballCount, true);
      return;
    }

    // Gym Leader Battle (protected from Fatalities): proceed straight to next Pokémon or Gym Victory!
    if (this.activeGymInfo) {
      this.continueOrFinishTrainerBattle();
      return;
    }

    if (this.battleMode === 'story_wild') {
      this.saveStoryState();
      if (caught) {
        this.showBanner(`Gotcha! ${enemyMem.species.name} was caught! Returning to Pallet Town...`, 2.0);
        if (!this.evolutionCutscene) {
          setTimeout(() => this.onStoryBattleExit?.(), 1100);
        }
      } else {
        this.showBanner(`${enemyMem.species.name} fainted! Choose your next action.`, 99);
        if (this.evolutionCutscene) {
          this.pendingStoryVictoryChoice = {
            enemyName: enemyMem.species.name,
            pokeballs: this.pokeballCount,
          };
        } else {
          this.onStoryVictoryChoice?.(enemyMem.species.name, this.pokeballCount);
        }
      }
      return;
    }

    const prefix = caught
      ? `Gotcha! ${enemyMem.species.name} caught!`
      : `${enemyMem.species.name} fainted!`;
    const extra = notes.length > 0 ? ` ${notes[0]}` : ` +${totalXp} XP!`;
    this.showBanner(`${prefix}${extra} Tap ATK for next battle`, 99);
  }

  private applyXpAndEvolution(
    member: PartyMember,
    xpGain: number,
  ): {
    leveledUp: boolean;
    learnedMoves: string[];
    evolvedFrom?: string;
    evolvedTo?: string;
    evolvedFromSpecies?: PokemonSpecies;
    evolvedToSpecies?: PokemonSpecies;
  } {
    member.xp += xpGain;
    let leveledUp = false;
    const learnedMoves: string[] = [];
    let evolvedFrom: string | undefined;
    let evolvedTo: string | undefined;
    let evolvedFromSpecies: PokemonSpecies | undefined;
    let evolvedToSpecies: PokemonSpecies | undefined;

    while (member.level < 100 && member.xp >= xpRequiredForLevel(member.level + 1)) {
      const prevLevel = member.level;
      member.level += 1;
      leveledUp = true;

      // Track newly unlocked moves at this level
      const newlyUnlocked = getNewlyUnlockedMoves(
        member.species.moves,
        member.species.types,
        prevLevel,
        member.level,
      );
      for (const entry of newlyUnlocked) {
        if (!learnedMoves.includes(entry.move.name)) {
          learnedMoves.push(entry.move.name);
        }
      }

      // Recompute battle stats on every level up!
      const oldMaxHp = member.stats.maxHp;
      const oldMaxMp = member.stats.maxMp;
      member.stats = computeBattleStats(member.species.dexNumber, member.level, member.species.weightKg);
      member.hp = Math.min(member.stats.maxHp, member.hp + Math.max(0, member.stats.maxHp - oldMaxHp));
      member.mp = Math.min(member.stats.maxMp, member.mp + Math.max(0, member.stats.maxMp - oldMaxMp));

      const nextSpecies = checkEvolution(member.species.id, member.level);
      if (nextSpecies) {
        if (!evolvedFrom) {
          evolvedFrom = member.species.name;
          evolvedFromSpecies = member.species;
        }
        const preEvoMaxHp = member.stats.maxHp;
        const preEvoMaxMp = member.stats.maxMp;
        member.species = nextSpecies;
        member.stats = computeBattleStats(nextSpecies.dexNumber, member.level, nextSpecies.weightKg);
        member.hp = Math.min(member.stats.maxHp, member.hp + Math.max(0, member.stats.maxHp - preEvoMaxHp));
        member.mp = Math.min(member.stats.maxMp, member.mp + Math.max(0, member.stats.maxMp - preEvoMaxMp));
        evolvedTo = nextSpecies.name;
        evolvedToSpecies = nextSpecies;
      }
    }

    return { leveledUp, learnedMoves, evolvedFrom, evolvedTo, evolvedFromSpecies, evolvedToSpecies };
  }

  private switchParty(delta: number): void {
    const count = this.party.length;
    for (let step = 1; step < count; step++) {
      const nextIdx = (this.activePartyIndex + delta * step + count) % count;
      if (this.party[nextIdx].hp > 0) {
        this.activePartyIndex = nextIdx;
        const member = this.party[nextIdx];
        this.player = this.makeFighter(
          member,
          false,
          this.player.x,
          this.player.y,
          this.player.facingX,
          this.player.facingY,
        );
        this.player.invulnTimer = 0.6;
        this.spawnBurst(this.player.x, this.player.y, '#93c5fd', 12);
        this.showBanner(`Switched to ${member.species.name}!`, 1.1);
        this.triggerSwitchCutscene(member.species);
        return;
      }
    }
  }

  private throwPokeball(): void {
    if (this.pokeballCount <= 0) {
      this.showBanner('No Poké Balls left!', 1.2);
      return;
    }
    if (this.pokeballs.length > 0) return;

    this.pokeballCount -= 1;
    const dir = this.getAimDirection(this.player, this.enemy);
    this.audio.play('pokeball_throw', 0.25);
    this.pokeballs.push({
      x: this.player.x + dir.x * 18,
      y: this.player.y + dir.y * 18,
      vx: dir.x * 360,
      vy: dir.y * 360,
      elapsed: 0,
      spin: 0,
    });
  }

  private updatePokeballs(dt: number): void {
    for (let i = this.pokeballs.length - 1; i >= 0; i--) {
      const b = this.pokeballs[i];
      b.elapsed += dt;
      b.spin += dt * 16;
      b.x += b.vx * dt;
      b.y += b.vy * dt;

      const dist = Math.hypot(b.x - this.enemy.x, b.y - this.enemy.y);
      if (dist <= this.enemy.member.species.radius + 10) {
        const maxHp = this.getMaxHp(this.enemy.member);
        const hpRatio = this.enemy.member.hp / maxHp;
        const catchChance = Math.min(0.95, Math.max(0.18, 1 - hpRatio * 0.85));

        this.pokeballs.splice(i, 1);
        if (Math.random() <= catchChance) {
          this.spawnBurst(this.enemy.x, this.enemy.y, '#fde047', 24);
          this.caughtNames.push(this.enemy.member.species.name);
          if (this.party.length < 6) {
            this.party.push(createPartyMember(this.enemy.member.species, this.enemy.member.level));
          }
          this.awardVictoryRewards(true);
        } else {
          this.spawnBurst(this.enemy.x, this.enemy.y, '#ef4444', 10);
          this.spawnText(this.enemy.x, this.enemy.y - 26, 'BROKE FREE!', '#f87171', 0.95);
        }
        continue;
      }

      if (b.elapsed > 1.2 || isOutsideRoundArena(b.x, b.y, 16)) {
        this.pokeballs.splice(i, 1);
      }
    }
  }

  private spawnBurst(x: number, y: number, color: string, count: number): void {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const speed = 45 + Math.random() * 140;
      const life = 0.22 + Math.random() * 0.25;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        radius: 2.5 + Math.random() * 3,
        color,
        life,
        maxLife: life,
      });
    }
  }

  private spawnText(x: number, y: number, text: string, color: string, scale = 1): void {
    this.floatingTexts.push({
      x,
      y,
      vy: -42,
      text,
      color,
      life: 0.85,
      maxLife: 0.85,
      scale,
    });
  }

  private triggerShake(duration: number, intensity: number): void {
    this.shakeTimer = Math.max(this.shakeTimer, duration);
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
  }

  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.94;
      p.vy *= 0.94;
      if (p.life <= 0) this.particles.splice(i, 1);
    }
  }

  private updateFloatingTexts(dt: number): void {
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const t = this.floatingTexts[i];
      t.life -= dt;
      t.y += t.vy * dt;
      t.vy *= 0.95;
      if (t.life <= 0) this.floatingTexts.splice(i, 1);
    }
  }

  private getMaxHp(member: PartyMember): number {
    return member.stats.maxHp;
  }

  /**
   * Computes a dynamic fighting-game camera that zooms in on the duel when Pokémon are close,
   * and smoothly zooms out as they separate so BOTH Pokémon + generous padding are ALWAYS 100% visible!
   */
  private updateDynamicBattleCamera(width: number, height: number): void {
    const pScale = computePokemonScale(
      this.player.member.species.heightM,
      this.player.member.species.widthRatio,
    );
    const eScale = computePokemonScale(
      this.enemy.member.species.heightM,
      this.enemy.member.species.widthRatio,
    );

    const px = this.player.x;
    const py = this.player.y;
    const pz = this.player.z;

    const ex = this.enemy.digPhase === 'telegraph' ? this.enemy.digTargetX : this.enemy.x;
    const ey = this.enemy.digPhase === 'telegraph' ? this.enemy.digTargetY : this.enemy.y;
    const ez = this.enemy.digPhase === 'underground' ? 0 : this.enemy.z;

    const padX = 64;
    const padTop = 52;
    const padBot = 42;

    const boxLeft = Math.min(px - pScale.drawWidth * 0.5, ex - eScale.drawWidth * 0.5) - padX;
    const boxRight = Math.max(px + pScale.drawWidth * 0.5, ex + eScale.drawWidth * 0.5) + padX;
    const boxTop = Math.min(py - pz - pScale.drawHeight, ey - ez - eScale.drawHeight) - padTop;
    const boxBottom = Math.max(py + pScale.hitboxRadius, ey + eScale.hitboxRadius) + padBot;

    const reqW = Math.max(180, boxRight - boxLeft);
    const reqH = Math.max(135, boxBottom - boxTop);

    // Reserve top HUD (76px) and bottom controls/margins (46px) so neither Pokémon is ever covered by UI!
    const topHudReserve = 76;
    const botReserve = 46;
    const availW = Math.max(200, width - 24);
    const availH = Math.max(160, height - topHudReserve - botReserve);

    const maxFitZoom = Math.min(availW / reqW, availH / reqH);
    // Spacious Poké Arena 2D framing: zoom in up to ~1.48x when close, smoothly zoom out down to 0.62x across the huge arena!
    const desiredZoom = Math.max(
      0.62,
      Math.min(maxFitZoom, Math.min(1.48, maxFitZoom * 0.92) * this.battlePinchBias),
    );

    const centerX = (boxLeft + boxRight) * 0.5;
    const centerY = (boxTop + boxBottom) * 0.5;
    const screenMidY = topHudReserve + availH * 0.5;

    const targetCamX = centerX - (width * 0.5) / desiredZoom;
    const targetCamY = centerY - screenMidY / desiredZoom;

    if (!this.battleCamInitialized) {
      this.battleCamZoom = desiredZoom;
      this.battleCamX = targetCamX;
      this.battleCamY = targetCamY;
      this.battleCamInitialized = true;
      return;
    }

    const smoothZoom = 0.1;
    this.battleCamZoom += (desiredZoom - this.battleCamZoom) * smoothZoom;
    const curTargetX = centerX - (width * 0.5) / this.battleCamZoom;
    const curTargetY = centerY - screenMidY / this.battleCamZoom;
    this.battleCamX += (curTargetX - this.battleCamX) * 0.14;
    this.battleCamY += (curTargetY - this.battleCamY) * 0.14;
  }

  public render(ctx: CanvasRenderingContext2D, width: number, height: number): void {
    this.updateDynamicBattleCamera(width, height);

    const theme = this.currentEncounter.arenaTheme;
    ctx.fillStyle = theme === 'gym' ? '#27272a' : theme === 'forest' ? '#14291d' : '#1b3824';
    ctx.fillRect(0, 0, width, height);

    ctx.save();
    ctx.scale(this.battleCamZoom, this.battleCamZoom);
    ctx.translate(-this.battleCamX, -this.battleCamY);

    if (this.shakeTimer > 0) {
      const sx = (Math.random() - 0.5) * this.shakeIntensity * 2;
      const sy = (Math.random() - 0.5) * this.shakeIntensity * 2;
      ctx.translate(sx, sy);
    }

    this.drawArena(ctx, width, height);
    this.drawPokeballs(ctx);

    // Y-sort upright AI-generated battlefield obstacles together with both active Pokémon!
    type BattleDepthItem = { sortY: number; draw: () => void };
    const depthList: BattleDepthItem[] = [];

    for (const obs of this.obstacles) {
      if (obs.kind !== 'lake') {
        depthList.push({
          sortY: obs.y + obs.ry * 0.6,
          draw: () => this.drawBattleObstacleSprite(ctx, obs),
        });
      }
    }

    for (const f of [this.player, this.enemy]) {
      const isFaintingSlowMo =
        this.koSlowMoTimer > 0 &&
        ((f.isEnemy && this.pendingKoSide === 'enemy') ||
          (!f.isEnemy && this.pendingKoSide === 'player'));

      if (f.member.hp <= 0 && !isFaintingSlowMo) continue;
      if (f.digPhase === 'underground' && !isFaintingSlowMo) continue;
      if (f.digPhase === 'telegraph' && !isFaintingSlowMo) {
        depthList.push({
          sortY: f.digTargetY - 2,
          draw: () => this.drawDigCrackedFloor(ctx, f.digTargetX, f.digTargetY, 1 - Math.min(1, f.digTimer)),
        });
        continue;
      }
      if (f.teleportTimer > 0 && !isFaintingSlowMo) {
        const p = 1 - Math.min(1, f.teleportTimer / 0.24);
        depthList.push({
          sortY: f.teleportTargetY,
          draw: () => drawTeleportWarpEffect(ctx, f.teleportTargetX, f.teleportTargetY, p),
        });
        continue;
      }

      depthList.push({
        sortY: f.y,
        draw: () => {
          if (isFaintingSlowMo) {
            const koProgress = Math.max(0, Math.min(1, 1 - this.koSlowMoTimer / 3.0));
            const collapseEase = Math.min(1, koProgress * 1.35);
            const fallDir = f.isEnemy ? 1 : -1;
            const tiltRad = fallDir * collapseEase * 1.22;
            const sinkY = collapseEase * 12;
            const alpha = koProgress > 0.78 ? Math.max(0.28, 1 - (koProgress - 0.78) * 3.0) : 1;

            ctx.save();
            ctx.globalAlpha = alpha;
            ctx.translate(f.x, f.y + sinkY);
            ctx.rotate(tiltRad);
            drawPokemonSprite(ctx, {
              species: f.member.species,
              x: 0,
              y: 0,
              z: f.z,
              facingX: f.facingX,
              facingY: f.facingY,
              animTime: f.animTime,
              isMoving: false,
              isCharging: false,
              isCasting: false,
              hitFlashTimer: f.hitFlashTimer,
              invulnTimer: 0,
              isEnemy: f.isEnemy,
            });
            ctx.restore();
            return;
          }

          drawPokemonSprite(ctx, {
            species: f.member.species,
            x: f.x,
            y: f.y,
            z: f.z,
            facingX: f.facingX,
            facingY: f.facingY,
            animTime: f.animTime,
            isMoving: Math.hypot(f.vx, f.vy) > 10,
            isCharging: f.isCharging || f.specialChargeTime > 0.14,
            isCasting: f.castingMove !== null,
            castColor: f.castingMove?.color,
            hitFlashTimer: f.hitFlashTimer,
            invulnTimer: f.invulnTimer,
            isEnemy: f.isEnemy,
          });

          if (!f.isEnemy && f.specialChargeTime > 0.14) {
            const cFrac = Math.min(1, (f.specialChargeTime - 0.14) / 0.86);
            const isMax = cFrac >= 0.99;
            ctx.save();
            // Compact charge gauge right beneath the Pokémon (no ring around sprite)
            const bw = 38;
            const bh = 5;
            const bx = f.x - bw / 2;
            const by = f.y + 18;
            ctx.globalAlpha = 0.92;
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
            ctx.fillStyle = isMax ? '#fde047' : '#38bdf8';
            ctx.fillRect(bx, by, Math.round(bw * cFrac), bh);
            ctx.restore();
          }
        },
      });
    }

    depthList.sort((a, b) => a.sortY - b.sortY);
    for (const item of depthList) item.draw();

    for (const a of this.attacks) {
      drawAttackEffect(ctx, a);
    }

    this.drawParticles(ctx);
    this.drawFloatingTexts(ctx);
    ctx.restore();

    // Subtle cinematic vignette during the 3-second silent slow-motion KO!
    if (this.koSlowMoTimer > 0) {
      const vig = ctx.createRadialGradient(
        width * 0.5,
        height * 0.5,
        width * 0.22,
        width * 0.5,
        height * 0.5,
        width * 0.72,
      );
      vig.addColorStop(0, 'rgba(15, 23, 42, 0)');
      vig.addColorStop(1, 'rgba(2, 6, 23, 0.44)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, width, height);
    }

    this.drawHUD(ctx, width, height);

    if (this.defeatFreezeTimer > 0) {
      renderDefeatCutscene(
        ctx,
        width,
        height,
        this.defeatFreezeTimer,
        this.defeatOpponentVictorySpriteId,
        this.defeatOpponentName,
      );
    }

    if (this.switchCutscene) {
      renderPokeballCutscene(ctx, width, height, this.switchCutscene);
    }

    if (this.evolutionCutscene && !this.fatalityCutscene) {
      renderEvolutionCutscene(ctx, width, height, this.evolutionCutscene);
    }

    if (this.fatalityCutscene) {
      renderFatalityCutscene(ctx, width, height, this.fatalityCutscene);
    }

    if (this.gymVictoryCutscene) {
      renderGymVictoryCutscene(ctx, width, height, this.gymVictoryCutscene);
    }

    if (this.wildVictoryCutscene) {
      renderWildVictoryCutscene(ctx, width, height, this.wildVictoryCutscene);
    }

    if (this.captureCutscene) {
      renderCaptureCutscene(ctx, width, height, this.captureCutscene);
    }
  }

  private drawDigCrackedFloor(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    progress: number,
  ): void {
    ctx.save();
    ctx.translate(x, y);

    // Jagged radial tectonic fissure cracks on the arena floor (zero ellipses/circles!)
    ctx.strokeStyle = '#1c1917';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    const rays = 9;
    for (let i = 0; i < rays; i++) {
      const ang = (Math.PI * 2 * i) / rays + 0.25;
      const len = (24 + (i % 3) * 12) * (0.6 + progress * 0.65);
      const midX = Math.cos(ang + 0.2) * (len * 0.5);
      const midY = Math.sin(ang + 0.2) * (len * 0.34);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(midX, midY);
      ctx.lineTo(Math.cos(ang) * len, Math.sin(ang) * len * 0.64);
      ctx.stroke();

      // Glowing magma/earth warning vein right before eruption
      ctx.strokeStyle = `rgba(251, 146, 60, ${0.4 + progress * 0.6})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(midX, midY);
      ctx.stroke();
      ctx.strokeStyle = '#1c1917';
      ctx.lineWidth = 3.2;
    }
    ctx.restore();
  }

  private drawArena(ctx: CanvasRenderingContext2D, _width: number, _height: number): void {
    const theme = this.currentEncounter.arenaTheme;
    const floorImg = getBattleObstacleSprite(theme === 'gym' ? 'tile_floor_lab' : 'bf_grass_floor');
    const floorPattern = floorImg ? ctx.createPattern(floorImg, 'repeat') : null;
    const { cx, cy, radius } = ARENA;

    ctx.save();

    // Deep atmospheric outer surround outside the round stadium
    const padBg = 900;
    const outerGrad = ctx.createRadialGradient(cx, cy, radius * 0.85, cx, cy, radius + 380);
    if (theme === 'gym') {
      outerGrad.addColorStop(0, '#1e293b');
      outerGrad.addColorStop(0.5, '#0f172a');
      outerGrad.addColorStop(1, '#060a14');
    } else if (theme === 'forest') {
      outerGrad.addColorStop(0, '#143321');
      outerGrad.addColorStop(0.5, '#0b1f14');
      outerGrad.addColorStop(1, '#050e09');
    } else {
      outerGrad.addColorStop(0, '#1a4026');
      outerGrad.addColorStop(0.5, '#0d2616');
      outerGrad.addColorStop(1, '#06130b');
    }
    ctx.fillStyle = outerGrad;
    ctx.fillRect(cx - radius - padBg, cy - radius - padBg, (radius + padBg) * 2, (radius + padBg) * 2);

    // Subtle outer curb shadow beneath the round stadium disc
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, radius + 16, 0, Math.PI * 2);
    ctx.fillStyle = theme === 'gym' ? 'rgba(56, 189, 248, 0.12)' : 'rgba(74, 222, 128, 0.14)';
    ctx.fill();
    ctx.restore();

    // Clipped ROUND stadium playable floor
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.clip();

    if (floorPattern) {
      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = floorPattern;
      ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
    } else {
      ctx.fillStyle = theme === 'gym' ? '#475569' : theme === 'forest' ? '#244a32' : '#3b7a44';
      ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
    }

    // Soft Google Labs–inspired luminous spotlight gradient across the round floor
    const floorGlow = ctx.createRadialGradient(cx, cy - 20, 20, cx, cy, radius);
    if (theme === 'gym') {
      floorGlow.addColorStop(0, 'rgba(186, 230, 253, 0.14)');
      floorGlow.addColorStop(0.68, 'rgba(15, 23, 42, 0.04)');
      floorGlow.addColorStop(1, 'rgba(2, 6, 23, 0.38)');
    } else {
      floorGlow.addColorStop(0, 'rgba(254, 249, 195, 0.14)');
      floorGlow.addColorStop(0.68, 'rgba(20, 83, 45, 0.04)');
      floorGlow.addColorStop(1, 'rgba(5, 22, 12, 0.36)');
    }
    ctx.fillStyle = floorGlow;
    ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);

    // Clean stadium midfield line & subtle inner court arc (clipped to round arena)
    ctx.strokeStyle = theme === 'gym' ? 'rgba(224, 242, 254, 0.24)' : 'rgba(240, 253, 244, 0.22)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx, cy - radius + 12);
    ctx.lineTo(cx, cy + radius - 12);
    ctx.stroke();

    // Subtle decorative diamond emblem at dead-center of the stadium (no circle!)
    ctx.beginPath();
    ctx.moveTo(cx, cy - 36);
    ctx.lineTo(cx + 36, cy);
    ctx.lineTo(cx, cy + 36);
    ctx.lineTo(cx - 36, cy);
    ctx.closePath();
    ctx.stroke();

    // Draw ground Lakes inside the clipped round arena
    for (const obs of this.obstacles) {
      if (obs.kind === 'lake') {
        this.drawBattleObstacleSprite(ctx, obs);
      }
    }
    ctx.restore();

    // Crisp layered ROUND stadium perimeter rim
    ctx.strokeStyle = theme === 'gym' ? 'rgba(148, 163, 184, 0.45)' : 'rgba(134, 239, 172, 0.32)';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(cx, cy, radius + 4, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = theme === 'gym' ? '#e2e8f0' : 'rgba(220, 252, 231, 0.82)';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.stroke();

    ctx.restore();
  }

  private drawBattleObstacleSprite(ctx: CanvasRenderingContext2D, obs: BattleObstacle): void {
    const spriteId = obs.spriteId ?? OBSTACLE_SPRITE_MAP[obs.kind];
    const img = getBattleObstacleSprite(spriteId);
    if (!img) return;

    ctx.save();
    ctx.translate(obs.x, obs.y);
    ctx.imageSmoothingEnabled = false;

    if (obs.kind === 'lake') {
      const w = obs.rx * 2.18;
      const h = obs.ry * 2.22;
      ctx.drawImage(img, -w * 0.5, -h * 0.5, w, h);
      ctx.restore();
      return;
    }

    // Soft contact ground shadow beneath upright obstacles
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.beginPath();
    ctx.ellipse(0, obs.ry * 0.35, obs.rx * 0.98, obs.ry * 0.68, 0, 0, Math.PI * 2);
    ctx.fill();

    const aspect = img.naturalHeight / Math.max(1, img.naturalWidth);
    const widthMult =
      obs.kind === 'house'
        ? 2.42
        : obs.kind === 'tree'
          ? 2.58
          : obs.kind === 'bush'
            ? 2.38
            : obs.kind === 'fence'
              ? 2.24
              : obs.kind === 'block'
                ? 2.32
                : 2.15;
    const drawW = obs.rx * widthMult;
    const drawH = drawW * aspect;
    const sway =
      obs.kind === 'tree' || obs.kind === 'bush'
        ? Math.sin(this.arenaAnimTime * 2.2 + obs.x * 0.05) * 0.022
        : 0;

    const baseY = obs.ry * 0.68;
    ctx.translate(0, baseY);
    if (sway !== 0) {
      ctx.transform(1, 0, sway, 1, 0, 0);
    }
    ctx.drawImage(img, -drawW * 0.5, -drawH, drawW, drawH);
    ctx.restore();
  }

  private drawPokeballs(ctx: CanvasRenderingContext2D): void {
    for (const b of this.pokeballs) {
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.spin);
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(0, 0, 8, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.arc(0, 0, 8, 0, Math.PI);
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 8, 0, Math.PI * 2);
      ctx.moveTo(-8, 0);
      ctx.lineTo(8, 0);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  private drawParticles(ctx: CanvasRenderingContext2D): void {
    for (const p of this.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  private drawFloatingTexts(ctx: CanvasRenderingContext2D): void {
    for (const t of this.floatingTexts) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, t.life / t.maxLife);
      ctx.font = `bold ${Math.round(14 * t.scale)}px ui-monospace, monospace`;
      ctx.textAlign = 'center';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 3;
      ctx.strokeText(t.text, t.x, t.y);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x, t.y);
      ctx.restore();
    }
  }

  private drawHUD(ctx: CanvasRenderingContext2D, width: number, height: number): void {
    ctx.fillStyle = '#111827';
    ctx.fillRect(0, 0, width, 76);
    ctx.fillStyle = '#1f2937';
    ctx.fillRect(0, 74, width, 2);

    this.drawFighterBar(ctx, this.player.member, 16, 4, 270, false);
    this.drawFighterBar(ctx, this.enemy.member, width - 286, 4, 270, true);

    ctx.textAlign = 'center';
    ctx.font = 'bold 10.5px ui-monospace, monospace';
    if (this.activeGymInfo) {
      ctx.fillStyle = '#fde047';
      ctx.fillText(`GYM: ${this.activeGymInfo.leaderName.toUpperCase()}`, width / 2, 20);
      const remaining = 1 + this.activeGymRoster.length;
      ctx.fillStyle = '#fb923c';
      ctx.fillText(`FOE LEFT: ${'●'.repeat(remaining)}`, width / 2, 37);
      ctx.fillStyle = '#94a3b8';
      ctx.fillText(`BADGES: ${this.badges.length}/8`, width / 2, 54);
    } else {
      ctx.fillStyle = this.currentEncounter.isRare ? '#fde047' : '#94a3b8';
      ctx.fillText(
        this.currentEncounter.isRare ? '★ RARE ARENA ★' : this.battleMode === 'story_wild' ? 'WILD BATTLE' : 'RANDOM ARENA',
        width / 2,
        20,
      );
      ctx.fillStyle = '#38bdf8';
      ctx.fillText(`WINS: ${this.winStreak}`, width / 2, 37);
      if (this.caughtNames.length > 0) {
        ctx.fillStyle = '#fbbf24';
        ctx.fillText(`CAUGHT: ${this.caughtNames.length}`, width / 2, 54);
      }
    }

    // Bottom Move Selector Tray (compact 66px height — ONLY unlocked moves are shown!)
    ctx.fillStyle = '#111827';
    ctx.fillRect(0, height - 66, width, 66);
    ctx.fillStyle = '#1f2937';
    ctx.fillRect(0, height - 66, width, 2);

    const moves = this.player.member.equippedMoves;
    const slotW = 132;
    const slotH = 48;
    const startX = 16;
    const slotY = height - 56;

    const resolvedSpec = this.getResolvedSpecialSlot(this.player.member);

    let drawIdx = 0;
    for (let i = 0; i < 4; i++) {
      const move = MOVES[moves[i]];
      if (!move) continue;
      const unlocked = isMoveUnlocked(move.id, i, this.player.member.level);
      // Completely hide locked moves — players should NOT know future moves or unlock levels!
      if (!unlocked) continue;

      const sx = startX + drawIdx * (slotW + 10);
      drawIdx += 1;
      const cd = this.player.member.cooldowns[move.id] ?? 0;
      const costs = this.getMoveCosts(move, i);
      const canAfford = this.player.member.mp >= costs.en && this.player.member.stamina >= costs.st;
      const isArmedSpecial = i === resolvedSpec;

      ctx.fillStyle = isArmedSpecial
        ? '#273552'
        : canAfford && cd <= 0
          ? '#1e293b'
          : '#0f172a';
      ctx.strokeStyle = isArmedSpecial
        ? '#fde047'
        : i === 0
          ? '#f59e0b'
          : TYPE_COLORS[move.type];
      ctx.lineWidth = isArmedSpecial ? 3 : 1.5;
      ctx.fillRect(sx, slotY, slotW, slotH);
      ctx.strokeRect(sx, slotY, slotW, slotH);

      if (cd > 0) {
        const ratio = Math.min(1, cd / this.getMoveCooldown(move));
        ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
        ctx.fillRect(sx, slotY, slotW, slotH * ratio);
      }

      ctx.textAlign = 'left';
      ctx.fillStyle = isArmedSpecial ? '#fde047' : i === 0 ? '#fbbf24' : '#94a3b8';
      ctx.font = 'bold 9.5px ui-monospace, monospace';
      ctx.fillText(
        i === 0
          ? '[1] ATK (LEFT)'
          : isArmedSpecial
            ? `[${i + 1}] SPC ARMED`
            : `[${i + 1}] ${move.sizeTier.toUpperCase()}`,
        sx + 7,
        slotY + 13,
      );

      ctx.fillStyle = canAfford ? '#f8fafc' : '#64748b';
      ctx.font = 'bold 12px sans-serif';
      ctx.fillText(move.name, sx + 7, slotY + 29);

      const isPhys = move.category === 'physical';
      ctx.fillStyle =
        i === 0 ? '#4ade80' : !canAfford ? '#ef4444' : isPhys ? '#fb923c' : '#38bdf8';
      ctx.font = 'bold 9.5px ui-monospace, monospace';
      ctx.fillText(
        i === 0
          ? 'BASIC • FREE'
          : isPhys
            ? `${costs.st} ST • ${costs.en} EN`
            : `${costs.en} EN • ${costs.st} ST`,
        sx + 7,
        slotY + 43,
      );

      if (cd > 0) {
        const realSec = cd / Math.max(0.1, this.player.member.stats.cooldownRecoveryRate);
        ctx.textAlign = 'right';
        ctx.fillStyle = '#fde047';
        ctx.fillText(`${realSec.toFixed(1)}s`, sx + slotW - 7, slotY + 43);
      }
    }

    // Roster / Menu trigger box (bottom right)
    const partyX = width - 130;
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.5;
    ctx.fillRect(partyX, slotY, 114, slotH);
    ctx.strokeRect(partyX, slotY, 114, slotH);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#93c5fd';
    ctx.font = 'bold 9.5px ui-monospace, monospace';
    ctx.fillText('SELECT MENU', partyX + 57, slotY + 15);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 12px sans-serif';
    ctx.fillText(`POKéMON (${this.party.length})`, partyX + 57, slotY + 34);

    if (this.bannerTimer > 0 && this.bannerText && !this.isPaused && !this.awaitingDraft) {
      ctx.save();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      const bw = Math.min(width - 40, Math.max(260, this.bannerText.length * 7.6 + 36));
      const bx = (width - bw) / 2;
      const by = 88;
      ctx.fillRect(bx, by, bw, 34);
      ctx.strokeRect(bx, by, bw, 34);
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 12.5px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(this.bannerText, width / 2, by + 22);
      ctx.restore();
    }

    if (this.isPaused) {
      const pSp = this.player.member.species;
      const ps = this.player.member.stats;
      const eSp = this.enemy.member.species;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
      ctx.fillRect(0, 68, width, height - 134);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fde047';
      ctx.font = 'bold 26px ui-monospace, monospace';
      ctx.fillText('PAUSED', width / 2, 168);
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 13px sans-serif';
      ctx.fillText(
        `#${String(pSp.dexNumber).padStart(3, '0')} ${pSp.name} [Lv.${this.player.member.level}]  vs  #${String(eSp.dexNumber).padStart(3, '0')} ${eSp.name} [Lv.${this.enemy.member.level}]`,
        width / 2,
        205,
      );
      ctx.fillStyle = '#38bdf8';
      ctx.font = 'bold 11.5px "Chakra Petch", "Space Grotesk", sans-serif';
      ctx.fillText(
        `HP ${ps.maxHp} • ATK ${ps.attack} • DEF ${ps.defense} • SP.A ${ps.spAttack} • SP.D ${ps.spDefense} • SPD ${ps.speed} (${ps.moveSpeed}px/s) • ACC ${ps.accuracy}`,
        width / 2,
        238,
      );
      ctx.fillStyle = '#93c5fd';
      ctx.font = '12.5px "Space Grotesk", "Outfit", sans-serif';
      ctx.fillText('Press START to resume  •  Press SELECT for Party, Moves & Bag', width / 2, 272);
    }
  }

  private drawFighterBar(
    ctx: CanvasRenderingContext2D,
    member: PartyMember,
    x: number,
    y: number,
    w: number,
    isEnemy: boolean,
  ): void {
    const maxHp = this.getMaxHp(member);
    const hpRatio = Math.max(0, member.hp / maxHp);
    const mpRatio = Math.max(0, member.mp / member.stats.maxMp);
    const stRatio = Math.max(0, member.stamina / member.stats.maxStamina);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 11.5px "Chakra Petch", "Space Grotesk", sans-serif';
    ctx.fillText(
      `${member.species.name} • Lv.${member.level}`,
      x,
      y + 11,
    );

    const primaryType = member.species.types[0];
    ctx.fillStyle = TYPE_COLORS[primaryType];
    ctx.fillRect(x + w - 56, y, 56, 13);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 9px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(primaryType.toUpperCase(), x + w - 28, y + 10);

    const barY = y + 15;
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(x, barY, w, 10);
    ctx.fillStyle = hpRatio > 0.5 ? '#22c55e' : hpRatio > 0.22 ? '#facc15' : '#ef4444';
    ctx.fillRect(x + 1, barY + 1, (w - 2) * hpRatio, 8);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 8px ui-monospace, monospace';
    ctx.textAlign = isEnemy ? 'right' : 'left';
    ctx.fillText(`HP ${member.hp}/${maxHp}`, isEnemy ? x + w - 4 : x + 4, barY + 8);

    const mpY = y + 27;
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(x, mpY, w, 9);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(x + 1, mpY + 1, (w - 2) * mpRatio, 7);
    ctx.fillStyle = '#e0f2fe';
    ctx.font = 'bold 8px ui-monospace, monospace';
    ctx.fillText(
      `EN ${Math.floor(member.mp)}/${member.stats.maxMp}`,
      isEnemy ? x + w - 4 : x + 4,
      mpY + 7.5,
    );

    const stY = y + 38;
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(x, stY, w, 9);
    ctx.fillStyle = '#f97316';
    ctx.fillRect(x + 1, stY + 1, (w - 2) * stRatio, 7);
    ctx.fillStyle = '#fff7ed';
    ctx.font = 'bold 8px ui-monospace, monospace';
    ctx.fillText(
      `ST ${Math.floor(member.stamina)}/${member.stats.maxStamina}`,
      isEnemy ? x + w - 4 : x + 4,
      stY + 7.5,
    );

    let nextY = y + 49;
    if (member.species.types.includes('flying')) {
      const flyRatio = Math.max(0, member.flyEnergy / MAX_FLY_ENERGY);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(x, nextY, w, 8);
      ctx.fillStyle = '#a78bfa';
      ctx.fillRect(x + 1, nextY + 1, (w - 2) * flyRatio, 6);
      ctx.fillStyle = '#f5f3ff';
      ctx.font = 'bold 7.5px ui-monospace, monospace';
      ctx.fillText(
        `FLY ${Math.floor(member.flyEnergy)}/${MAX_FLY_ENERGY}`,
        isEnemy ? x + w - 4 : x + 4,
        nextY + 6.5,
      );
      nextY += 9;
    }

    if (!isEnemy) {
      const curLvXp = xpRequiredForLevel(member.level);
      const nextLvXp = xpRequiredForLevel(member.level + 1);
      const xpRatio =
        member.level >= 100
          ? 1
          : Math.max(0, Math.min(1, (member.xp - curLvXp) / Math.max(1, nextLvXp - curLvXp)));
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(x, nextY, w, 5);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(x + 1, nextY + 1, (w - 2) * xpRatio, 3);
    }
  }
}
