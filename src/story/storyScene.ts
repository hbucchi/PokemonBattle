import { AudioManager } from '../engine/audio';
import type { ObstacleKind, VoiceGroup } from '../battle/battleScene';
import type { PartyMember } from '../battle/entities';
import { getMinSpawnLevel, MYTHICAL_LV50_IDS, RARE_LV40_IDS } from '../data/evolutions';
import { ALL_SPECIES_SORTED, POKEMON_SPECIES, PokemonSpecies } from '../data/pokemon';
import { getTypeMultiplier } from '../data/types';
import { MartTier } from '../data/items';
import { InputManager } from '../engine/input';
import { KANTO_TRAINER_BATTLES, KANTO_WILD_POOLS } from './kantoData';
import {
  isTileSolid,
  STORY_MAPS,
  StoryMapDef,
  StoryMapId,
  TileKind,
  WarpDef,
} from './palletTownMaps';

/**
 * Picks a Pokémon species for Gary that beats the player's lead Pokémon's type
 * (classic starter triangle for starters; best type-counter species matching playerLevel for any other Pokémon).
 */
function pickGaryCounterSpecies(playerSpecies: PokemonSpecies, _playerLevel: number): PokemonSpecies {
  const id = playerSpecies.id;
  // Classic starter counter triangle — always Phase 1 Pokémon!
  if (id === 'bulbasaur' || id === 'ivysaur' || id === 'venusaur') {
    return POKEMON_SPECIES.charmander;
  }
  if (id === 'charmander' || id === 'charmeleon' || id === 'charizard') {
    return POKEMON_SPECIES.squirtle;
  }
  if (id === 'squirtle' || id === 'wartortle' || id === 'blastoise') {
    return POKEMON_SPECIES.bulbasaur;
  }

  // General Phase 1 type counter for any other Pokémon
  const validPool = ALL_SPECIES_SORTED.filter((sp) => {
    if (sp.id === playerSpecies.id) return false;
    if (RARE_LV40_IDS.has(sp.id) || MYTHICAL_LV50_IDS.has(sp.id)) return false;
    return getMinSpawnLevel(sp.id) === 1;
  });
  const pool = validPool.length > 0 ? validPool : ALL_SPECIES_SORTED;

  let bestScore = -999;
  let bestCandidates: PokemonSpecies[] = [];

  for (const cand of pool) {
    // Best offensive multiplier of candidate's types against player's types
    let offBest = 0;
    for (const ct of cand.types) {
      offBest = Math.max(offBest, getTypeMultiplier(ct, playerSpecies.types));
    }
    // Worst incoming multiplier of player's types against candidate's types
    let defWorst = 0;
    for (const pt of playerSpecies.types) {
      defWorst = Math.max(defWorst, getTypeMultiplier(pt, cand.types));
    }
    // Strongly reward super-effective offense (>=2x) and resisting player's type (<=0.5x)
    const score = offBest * 3 - defWorst * 1.5;
    if (score > bestScore + 0.01) {
      bestScore = score;
      bestCandidates = [cand];
    } else if (Math.abs(score - bestScore) <= 0.01) {
      bestCandidates.push(cand);
    }
  }

  if (bestCandidates.length > 0) {
    return bestCandidates[Math.floor(Math.random() * bestCandidates.length)];
  }
  return POKEMON_SPECIES.squirtle;
}

const TILE = 32;
const TILE_STEP_DURATION = 0.165; // Crisp, fast overworld walking cadence (~6 tiles/sec)
const DEFAULT_STORY_ZOOM = 2.15; // Always zoomed close to the player so not much of the map is revealed!
const MIN_STORY_ZOOM = 1.65;
const MAX_STORY_ZOOM = 3.0;
const WILD_GRASS_CHANCE_PER_STEP = 0.10; // 10% chance per tall-grass tile step

type CardinalDir = 'up' | 'down' | 'left' | 'right';

const STORY_SPRITE_IDS = [
  'tile_grass',
  'tile_path',
  'tile_tree',
  'tile_water',
  'tile_floor_wood',
  'tile_floor_lab',
  'tile_wall_in',
  'bldg_house',
  'bldg_house_blue',
  'bldg_house_green',
  'bldg_lab',
  'bldg_pokecenter',
  'bldg_pokemart',
  'bldg_gym',
  'bldg_landmark',
  'prop_tall_grass',
  'prop_flower',
  'prop_fence',
  'prop_sign',
  'prop_mailbox',
  'prop_rug_exit',
  'prop_stairs',
  'prop_plant',
  'prop_table',
  'prop_bed',
  'prop_pc',
  'prop_tv',
  'prop_bookshelf',
  'prop_pokeball_table',
  'prop_nes',
  'prop_map_table',
  'prop_machine',
  'npc_red',
  'npc_red_run',
  'npc_oak',
  'npc_blue',
  'npc_brock',
  'npc_mom',
  'npc_daisy',
  'npc_aide',
  'npc_nurse',
  'npc_trainer_female',
  'npc_dancer',
  'npc_mrs_charming',
  'npc_misty',
  'npc_girl',
  'npc_swimmer',
  'npc_youngster',
  'npc_hiker',
  'npc_camper',
  'npc_psychic',
] as const;

const storySpriteCache = new Map<string, HTMLImageElement | 'loading' | 'missing'>();

function getStorySprite(id: string): HTMLImageElement | null {
  const cached = storySpriteCache.get(id);
  if (cached instanceof HTMLImageElement) return cached.naturalWidth > 0 ? cached : null;
  if (cached === 'loading' || cached === 'missing') return null;

  storySpriteCache.set(id, 'loading');
  const img = new Image();
  img.onload = () => storySpriteCache.set(id, img);
  img.onerror = () => storySpriteCache.set(id, 'missing');

  const embedded = (window as unknown as { __EMBEDDED_SPRITES__?: Record<string, string> })
    .__EMBEDDED_SPRITES__?.[id];
  img.src = embedded ? `data:image/png;base64,${embedded}` : `./sprites/${id}.png?v=firered2`;
  return null;
}

const PROP_SPRITE_MAP: Partial<Record<TileKind, string>> = {
  tree: 'tile_tree',
  fence: 'prop_fence',
  sign: 'prop_sign',
  mailbox: 'prop_mailbox',
  plant: 'prop_plant',
  table: 'prop_table',
  bed: 'prop_bed',
  pc: 'prop_pc',
  tv: 'prop_tv',
  bookshelf: 'prop_bookshelf',
  pokeball_table: 'prop_pokeball_table',
  nes: 'prop_nes',
  map_table: 'prop_map_table',
  machine: 'prop_machine',
};

export class StoryScene {
  private mapId: StoryMapId = 'pallet_town';
  // Strict integer tile occupancy (always up, down, left, right!)
  private tileX = 5;
  private tileY = 7;
  private stepFromX = 5;
  private stepFromY = 7;
  private stepProgress = 1; // 1 = resting squarely centered in (tileX, tileY); 0..1 = stepping 1 cardinal tile
  private stepParity = 0; // Alternates 0 (left leg front) <-> 1 (right leg front) with legs-together in between!
  private stepStartedFromRest = true;
  private autoWalkPath: Array<{ tx: number; ty: number }> = [];
  private autoWalkFaceAtEnd: CardinalDir | null = null;
  private facing: CardinalDir = 'down';
  private walkAnim = 0;
  private isMoving = false;
  private worldTime = 0;

  // Dialog state
  private dialogLines: string[] = [];
  private dialogIndex = 0;

  // Quick GBA black fade warp transition
  private pendingWarp: WarpDef | null = null;
  private sharedInteriorReturn: { toMap: StoryMapId; toX: number; toY: number } | null = null;
  private fadeAlpha = 0;
  private fadeDir: 'none' | 'out' | 'in' = 'none';
  private warpCooldown = 0;
  private lastCamX = 0;
  private lastCamY = 0;
  private smoothCamX = 5 * TILE + TILE / 2;
  private smoothCamY = 7 * TILE + TILE / 2;
  private zoom = DEFAULT_STORY_ZOOM;

  private menuOpen = false;
  private onMenuToggle?: (open: boolean) => void;
  private onWildEncounter?: (
    speciesId: string,
    level: number,
    isGymBattle?: boolean,
    allowedObstacles?: ObstacleKind[],
  ) => void;
  private onGymChallenge?: (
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
  ) => void;
  private hasBadgeCheck?: (badgeName: string) => boolean;
  private getKilledTrainerSpecies?: (trainerName: string) => string[];
  private onHealParty?: () => void;
  private fireRedHooks?: {
    getBadgeCount: () => number;
    hasKeyItem: (id: string) => boolean;
    grantKeyItem: (id: string) => boolean;
    hasStoryFlag: (flag: string) => boolean;
    setStoryFlag: (flag: string) => void;
    addItem: (itemId: string, qty: number) => void;
    onOpenMart: (tier: MartTier, cityName: string) => void;
  };
  private starterStateProvider?: () => {
    hasStarter: boolean;
    starterSpeciesId?: string;
    leadMember: PartyMember | null;
  };
  private onStarterPick?: (speciesId: 'bulbasaur' | 'charmander' | 'squirtle') => void;

  constructor(
    private readonly input: InputManager,
    private readonly audio: AudioManager,
  ) {
    for (const id of STORY_SPRITE_IDS) getStorySprite(id);
    this.syncMusic();
  }

  public setFireRedProgressHooks(hooks: {
    getBadgeCount: () => number;
    hasKeyItem: (id: string) => boolean;
    grantKeyItem: (id: string) => boolean;
    hasStoryFlag: (flag: string) => boolean;
    setStoryFlag: (flag: string) => void;
    addItem: (itemId: string, qty: number) => void;
    onOpenMart: (tier: MartTier, cityName: string) => void;
  }): void {
    this.fireRedHooks = hooks;
  }

  public getCurrentMapId(): StoryMapId {
    return this.mapId;
  }

  private getStepDuration(): number {
    const map = STORY_MAPS[this.mapId];
    if (map?.isOutdoor && this.fireRedHooks?.hasKeyItem('bicycle')) {
      return TILE_STEP_DURATION / 1.45;
    }
    return TILE_STEP_DURATION;
  }

  private snapToTile(tx: number, ty: number, facing?: CardinalDir): void {
    this.tileX = Math.round(tx);
    this.tileY = Math.round(ty);
    this.stepFromX = this.tileX;
    this.stepFromY = this.tileY;
    this.stepProgress = 1;
    this.stepStartedFromRest = true;
    this.isMoving = false;
    this.autoWalkPath = [];
    this.autoWalkFaceAtEnd = null;
    this.smoothCamX = this.tileX * TILE + TILE / 2;
    this.smoothCamY = this.tileY * TILE + TILE / 2;
    if (facing) this.facing = facing;
  }

  private getVisualPos(): { px: number; py: number } {
    const rawP = Math.max(0, Math.min(1, this.stepProgress));
    // Gentle ease-in only on the very first step from standstill; continuous multi-tile walking stays 100% linear & silky!
    const p =
      this.stepStartedFromRest && rawP < 0.3
        ? (rawP / 0.3) * (rawP / 0.3) * 0.3 * 0.55 + rawP * 0.45
        : rawP;
    const gx = this.stepFromX + (this.tileX - this.stepFromX) * p;
    const gy = this.stepFromY + (this.tileY - this.stepFromY) * p;
    return {
      px: gx * TILE + TILE / 2,
      py: gy * TILE + TILE / 2,
    };
  }

  public setHealPartyListener(cb: () => void): void {
    this.onHealParty = cb;
  }

  public setBadgeChecker(cb: (badgeName: string) => boolean): void {
    this.hasBadgeCheck = cb;
  }

  public setKilledTrainerLookup(cb: (trainerName: string) => string[]): void {
    this.getKilledTrainerSpecies = cb;
  }

  public setStarterStateProvider(
    cb: () => {
      hasStarter: boolean;
      starterSpeciesId?: string;
      leadMember: PartyMember | null;
    },
  ): void {
    this.starterStateProvider = cb;
  }

  public setStarterPickListener(
    cb: (speciesId: 'bulbasaur' | 'charmander' | 'squirtle') => void,
  ): void {
    this.onStarterPick = cb;
  }

  public setGymChallengeListener(
    cb: (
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
    ) => void,
  ): void {
    this.onGymChallenge = cb;
  }

  public syncMusic(): void {
    this.audio.setMusicDuck(false);
    if (
      this.mapId === 'cerulean_city' ||
      this.mapId === 'cerulean_gym' ||
      this.mapId === 'vermilion_city' ||
      this.mapId === 'ss_anne' ||
      this.mapId === 'vermilion_gym' ||
      this.mapId === 'celadon_city' ||
      this.mapId === 'celadon_gym' ||
      this.mapId === 'saffron_city' ||
      this.mapId === 'saffron_gym' ||
      this.mapId === 'cinnabar_island' ||
      this.mapId === 'cinnabar_gym'
    ) {
      this.audio.playMusic('bgm_cerulean_city', 0.21);
    } else if (
      this.mapId === 'pewter_city' ||
      this.mapId === 'pewter_pokecenter' ||
      this.mapId === 'pewter_gym' ||
      this.mapId === 'viridian_city' ||
      this.mapId === 'viridian_mart' ||
      this.mapId === 'viridian_gym' ||
      this.mapId === 'lavender_town' ||
      this.mapId === 'fuchsia_city' ||
      this.mapId === 'fuchsia_gym' ||
      this.mapId === 'indigo_plateau' ||
      this.mapId.startsWith('league_')
    ) {
      this.audio.playMusic('bgm_pewter_city', 0.22);
    } else if (
      this.mapId === 'route_1' ||
      this.mapId === 'route1_house' ||
      this.mapId === 'route_3' ||
      this.mapId === 'route_4' ||
      this.mapId === 'route_24_25' ||
      this.mapId === 'route_5_6' ||
      this.mapId === 'route_8_7'
    ) {
      this.audio.playMusic('bgm_route_classical_1', 0.21);
    } else if (
      this.mapId === 'route_2' ||
      this.mapId === 'viridian_forest' ||
      this.mapId === 'mt_moon' ||
      this.mapId === 'route_9_10' ||
      this.mapId === 'rock_tunnel' ||
      this.mapId === 'pokemon_tower' ||
      this.mapId === 'rocket_hideout' ||
      this.mapId === 'silph_co' ||
      this.mapId === 'route_12_15' ||
      this.mapId === 'safari_zone' ||
      this.mapId === 'route_21_sea' ||
      this.mapId === 'pokemon_mansion' ||
      this.mapId === 'route_22_23' ||
      this.mapId === 'victory_road'
    ) {
      this.audio.playMusic('bgm_route_classical_2', 0.21);
    } else {
      this.audio.playMusic('bgm_pallet_town', 0.22);
    }
  }

  public setMenuToggleListener(cb: (open: boolean) => void): void {
    this.onMenuToggle = cb;
  }

  public setWildEncounterListener(
    cb: (
      speciesId: string,
      level: number,
      isGymBattle?: boolean,
      allowedObstacles?: ObstacleKind[],
    ) => void,
  ): void {
    this.onWildEncounter = cb;
  }

  /**
   * Inspects ONLY the tiles actually visible around Red right before battle starts,
   * so the battlefield never spawns objects that weren't in the pre-battle surroundings!
   */
  public getVisibleBattleObstacles(canvasW = 720, canvasH = 480): ObstacleKind[] {
    const map = STORY_MAPS[this.mapId];
    if (this.mapId === 'cerulean_gym') {
      return ['lake', 'block'];
    }
    if (!map || !map.isOutdoor || this.mapId === 'pewter_gym') {
      return ['block'];
    }

    const halfCols = Math.max(5, Math.ceil(canvasW / this.zoom / TILE / 2) + 1);
    const halfRows = Math.max(4, Math.ceil(canvasH / this.zoom / TILE / 2) + 1);
    const r0 = Math.max(0, this.tileY - halfRows);
    const r1 = Math.min(map.height - 1, this.tileY + halfRows);
    const c0 = Math.max(0, this.tileX - halfCols);
    const c1 = Math.min(map.width - 1, this.tileX + halfCols);

    const found = new Set<ObstacleKind>();
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        const t = map.tiles[r]?.[c];
        if (!t) continue;
        if (t === 'tree') found.add('tree');
        else if (t === 'tall_grass' || t === 'flower' || t === 'plant') found.add('bush');
        else if (t === 'water') found.add('lake');
        else if (t === 'fence') found.add('fence');
        else if (
          t === 'roof_red' ||
          t === 'wall_house' ||
          t === 'window_house' ||
          t === 'roof_lab' ||
          t === 'wall_lab' ||
          t === 'window_lab'
        ) {
          found.add('house');
        }
      }
    }

    if (found.size === 0) {
      return ['bush'];
    }
    return Array.from(found);
  }

  public closeMenu(): void {
    if (!this.menuOpen) return;
    this.menuOpen = false;
    this.onMenuToggle?.(false);
  }

  public isMenuOpen(): boolean {
    return this.menuOpen;
  }

  public resetToPalletTown(): void {
    this.mapId = 'pallet_town';
    this.snapToTile(5, 7, 'down');
    this.dialogLines = [
      'Welcome to PALLET TOWN!',
      'Move tile-by-tile (WASD / Arrows / Stick, or tap any tile like Tibia!) — explore houses, talk to trainers, or step through tall grass!',
    ];
    this.dialogIndex = 0;
    this.pendingWarp = null;
    this.fadeAlpha = 0;
    this.fadeDir = 'none';
    this.syncMusic();
  }

  public resetToOaksLab(): void {
    this.mapId = 'oaks_lab';
    this.snapToTile(6, 6, 'up');
    this.dialogLines = [
      'PROF. OAK: Welcome, RED! Before you head out on your journey, you need your very first POKéMON!',
      'PROF. OAK: Walk over to the table on my right and choose one of the 3 POKé BALLS: BULBASAUR, CHARMANDER, or SQUIRTLE!',
    ];
    this.dialogIndex = 0;
    this.pendingWarp = null;
    this.pendingNpcBattle = null;
    this.pendingGymChallenge = null;
    this.fadeAlpha = 0;
    this.fadeDir = 'none';
    this.syncMusic();
  }

  public showStarterChosenDialog(speciesName: string): void {
    this.audio.play('catch_success', 0.28);
    this.openDialog([
      `RED received ${speciesName.toUpperCase()} from PROF. OAK!`,
      `PROF. OAK: ${speciesName.toUpperCase()} is full of energy! Take great care of your new partner!`,
      `GARY: Hey, RED! Now that you picked ${speciesName.toUpperCase()}, come talk to me for a battle!`,
    ]);
  }

  private lastSafePoint: { mapId: StoryMapId; x: number; y: number; label: string } = {
    mapId: 'pallet_town',
    x: 5,
    y: 7,
    label: 'home',
  };
  private pendingNpcBattle: { speciesId: string; level: number; isGymBattle?: boolean } | null = null;
  private pendingGymChallenge: {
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
    };
    roster: Array<{ speciesId: string; level: number }>;
    randomTeamCount?: number;
  } | null = null;

  public respawnAtSafePoint(revertedEvolution?: boolean): void {
    // Return to last visited Pokémon Center OR right in front of Red's House!
    this.mapId = this.lastSafePoint.mapId;
    this.snapToTile(this.lastSafePoint.x, this.lastSafePoint.y, 'down');
    this.pendingWarp = null;
    this.pendingNpcBattle = null;
    this.pendingGymChallenge = null;
    this.fadeAlpha = 0.9;
    this.fadeDir = 'in';
    this.dialogLines = [
      `You scurried back to ${this.lastSafePoint.label} to protect your exhausted POKéMON...`,
      revertedEvolution
        ? 'All XP and evolutions gained during that battle were lost. Your team was healed!'
        : 'All XP gained during that battle was lost. Your team has been healed!',
    ];
    this.dialogIndex = 0;
    this.syncMusic();
  }

  public getCurrentMapTitle(): string {
    return STORY_MAPS[this.mapId].title;
  }

  public hasActiveDialog(): boolean {
    return this.dialogLines.length > 0;
  }

  private triggerWildGrassEncounter(): void {
    const poolDef = KANTO_WILD_POOLS[this.mapId] ?? {
      minLevel: 2,
      maxLevel: 5,
      species: ['pidgey', 'rattata'],
    };
    const speciesId = poolDef.species[Math.floor(Math.random() * poolDef.species.length)];
    const span = Math.max(1, poolDef.maxLevel - poolDef.minLevel + 1);
    const level = poolDef.minLevel + Math.floor(Math.random() * span);
    this.audio.play('grass_cast', 0.28);
    this.onWildEncounter?.(speciesId, level, false, this.getVisibleBattleObstacles());
  }

  public update(dt: number): void {
    this.worldTime += dt;
    if (this.warpCooldown > 0) this.warpCooldown = Math.max(0, this.warpCooldown - dt);

    const zoomDelta = this.input.consumeZoomFactor();
    if (zoomDelta !== 1) {
      this.zoom = Math.max(MIN_STORY_ZOOM, Math.min(MAX_STORY_ZOOM, this.zoom * zoomDelta));
    }

    if (this.input.wasPressed('select')) {
      this.menuOpen = !this.menuOpen;
      this.onMenuToggle?.(this.menuOpen);
      return;
    }

    if (this.menuOpen) return;

    // Handle quick GBA warp fade transition
    if (this.fadeDir === 'out') {
      this.fadeAlpha = Math.min(1, this.fadeAlpha + dt * 5.2);
      if (this.fadeAlpha >= 1 && this.pendingWarp) {
        this.mapId = this.pendingWarp.toMap;
        this.snapToTile(this.pendingWarp.toX, this.pendingWarp.toY, this.pendingWarp.facing);
        this.pendingWarp = null;
        this.fadeDir = 'in';
        this.warpCooldown = 0.25;
        this.syncMusic();
      }
      return;
    }
    if (this.fadeDir === 'in') {
      this.fadeAlpha = Math.max(0, this.fadeAlpha - dt * 5.2);
      if (this.fadeAlpha <= 0) this.fadeDir = 'none';
      return;
    }

    const interactPressed =
      this.input.wasPressed('basicAttack') ||
      this.input.wasPressed('attack') ||
      this.input.wasPressed('confirm') ||
      this.input.wasPressed('jump') ||
      (this.input.canvasTap.pending && this.dialogLines.length > 0);

    if (this.dialogLines.length > 0) {
      if (interactPressed) {
        this.input.canvasTap.pending = false;
        this.audio.play('ui_dialog_blip', 0.14);
        this.dialogIndex += 1;
        if (this.dialogIndex >= this.dialogLines.length) {
          this.dialogLines = [];
          this.dialogIndex = 0;
          if (this.pendingGymChallenge) {
            const g = this.pendingGymChallenge;
            this.pendingGymChallenge = null;
            this.onGymChallenge?.(
              g.leaderInfo,
              g.roster,
              g.randomTeamCount,
              this.getVisibleBattleObstacles(),
            );
          } else if (this.pendingNpcBattle) {
            const b = this.pendingNpcBattle;
            this.pendingNpcBattle = null;
            this.onWildEncounter?.(
              b.speciesId,
              b.level,
              b.isGymBattle,
              this.getVisibleBattleObstacles(),
            );
          }
        }
      }
      return;
    }

    const map = STORY_MAPS[this.mapId];

    // Interaction check when resting on a tile (NPCs, signs, mailboxes, TV, PC — NOT tall grass!)
    if (interactPressed && this.stepProgress >= 1) {
      if (this.tryInteractFacing(map)) return;
    }

    // Click/Tap-a-Tile on the map (zoom-adjusted world coordinates!)
    if (this.input.canvasTap.pending) {
      this.input.canvasTap.pending = false;
      const worldX = this.input.canvasTap.x / this.zoom + this.lastCamX;
      const worldY = this.input.canvasTap.y / this.zoom + this.lastCamY;
      const tapTx = Math.floor(worldX / TILE);
      const tapTy = Math.floor(worldY / TILE);
      if (tapTx >= 0 && tapTy >= 0 && tapTx < map.width && tapTy < map.height) {
        const manhattan = Math.abs(tapTx - this.tileX) + Math.abs(tapTy - this.tileY);
        if (this.stepProgress >= 1 && manhattan === 1 && this.isTileBlocked(map, tapTx, tapTy)) {
          this.facing = this.dirBetween(this.tileX, this.tileY, tapTx, tapTy);
          if (this.tryInteractFacing(map)) return;
        }
        this.planCardinalAutoWalk(map, tapTx, tapTy);
      }
    }

    // Advance any in-progress 1-tile step first (always completes onto exact tile center!)
    let remDt = dt;
    let justFinishedStep = false;
    const stepDur = this.getStepDuration();
    if (this.stepProgress < 1) {
      this.isMoving = true;
      this.walkAnim += dt * (stepDur < TILE_STEP_DURATION ? 11.5 : 8.5);
      const needed = (1 - this.stepProgress) * stepDur;
      if (remDt < needed) {
        this.stepProgress += remDt / stepDur;
        return;
      }
      remDt -= needed;
      this.stepProgress = 1;
      this.stepFromX = this.tileX;
      this.stepFromY = this.tileY;
      justFinishedStep = true;
      if (this.onTileStepArrived(map)) return;
    }

    // Read manual cardinal direction (WASD / Arrow keys / Thumbstick — strictly 4-way, never diagonal!)
    const manualDir = this.readCardinalDirection();
    if (manualDir) {
      this.autoWalkPath = [];
      this.autoWalkFaceAtEnd = null;
      this.beginCardinalStep(map, manualDir, remDt, !justFinishedStep);
      return;
    }

    // Follow queued click-to-walk cardinal path if active
    if (this.autoWalkPath.length > 0) {
      const next = this.autoWalkPath.shift()!;
      const dir = this.dirBetween(this.tileX, this.tileY, next.tx, next.ty);
      if (Math.abs(next.tx - this.tileX) + Math.abs(next.ty - this.tileY) === 1) {
        this.beginCardinalStep(map, dir, remDt, !justFinishedStep);
        return;
      }
      this.autoWalkPath = [];
    }

    if (this.autoWalkFaceAtEnd) {
      this.facing = this.autoWalkFaceAtEnd;
      this.autoWalkFaceAtEnd = null;
    }

    this.isMoving = false;
    this.stepStartedFromRest = true;
  }

  private readCardinalDirection(): CardinalDir | null {
    // Instant single-tap responsiveness even if a key was tapped & released within 1 frame
    if (this.input.wasPressed('up')) return 'up';
    if (this.input.wasPressed('down')) return 'down';
    if (this.input.wasPressed('left')) return 'left';
    if (this.input.wasPressed('right')) return 'right';

    const mv = this.input.getMoveVector();
    if (Math.hypot(mv.x, mv.y) <= 0.22) return null;
    if (Math.abs(mv.x) >= Math.abs(mv.y)) {
      return mv.x > 0 ? 'right' : 'left';
    }
    return mv.y > 0 ? 'down' : 'up';
  }

  private dirBetween(x0: number, y0: number, x1: number, y1: number): CardinalDir {
    const dx = x1 - x0;
    const dy = y1 - y0;
    if (Math.abs(dx) >= Math.abs(dy)) return dx >= 0 ? 'right' : 'left';
    return dy >= 0 ? 'down' : 'up';
  }

  private beginCardinalStep(
    map: StoryMapDef,
    dir: CardinalDir,
    carryDt: number,
    fromRest = false,
  ): void {
    this.facing = dir;
    const dx = dir === 'left' ? -1 : dir === 'right' ? 1 : 0;
    const dy = dir === 'up' ? -1 : dir === 'down' ? 1 : 0;
    const nx = this.tileX + dx;
    const ny = this.tileY + dy;

    if (this.isTileBlocked(map, nx, ny)) {
      this.autoWalkPath = [];
      this.isMoving = false;
      this.stepStartedFromRest = true;
      return;
    }

    const blocked = map.blockedTriggers?.find((b) => b.x === nx && b.y === ny);
    if (blocked) {
      this.autoWalkPath = [];
      this.isMoving = false;
      this.stepStartedFromRest = true;
      this.openDialog(blocked.lines);
      return;
    }

    const stepDur = this.getStepDuration();
    this.stepFromX = this.tileX;
    this.stepFromY = this.tileY;
    this.tileX = nx;
    this.tileY = ny;
    this.stepParity = (this.stepParity + 1) % 2;
    this.stepStartedFromRest = fromRest;
    this.stepProgress = Math.min(0.99, Math.max(0, carryDt / stepDur));
    this.walkAnim += carryDt * (stepDur < TILE_STEP_DURATION ? 11.5 : 8.5);
    this.isMoving = true;
  }

  private getWarpGateBlockLines(toMap: StoryMapId): string[] | null {
    const h = this.fireRedHooks;
    if (!h) return null;
    if (toMap === 'ss_anne' && !h.hasKeyItem('ss_ticket')) {
      return [
        'SAILOR: Welcome to the S.S. ANNE! Sorry, you need an S.S. TICKET to board!',
        'Tip: Visit BILL at the Sea Cottage north of CERULEAN CITY (ROUTE 24 & 25)!',
      ];
    }
    if (toMap === 'vermilion_gym' && !h.hasKeyItem('hm01_cut')) {
      return [
        'A thorny shrub blocks the entrance to VERMILION GYM!',
        'Tip: Board the S.S. ANNE in VERMILION HARBOR and help the CAPTAIN to receive HM01 CUT!',
      ];
    }
    if (toMap === 'saffron_city' && !h.hasKeyItem('tea')) {
      return [
        'SAFFRON GUARD: Gee, I\'m awfully thirsty... Oh, wait there, the road\'s closed!',
        'Tip: Visit the old lady in CELADON CITY to get some refreshing TEA for the guards!',
      ];
    }
    if (toMap === 'route_21_sea' && !h.hasKeyItem('hm03_surf')) {
      return [
        'The ocean waves are too deep to cross on foot!',
        'Tip: Explore the SAFARI ZONE in FUCHSIA CITY and talk to the WARDEN for HM03 SURF!',
      ];
    }
    if (toMap === 'cinnabar_gym' && !h.hasKeyItem('secret_key')) {
      return [
        'CINNABAR GYM\'s door is locked tight!',
        'Tip: Search the ruined POKéMON MANSION in CINNABAR ISLAND to find the SECRET KEY!',
      ];
    }
    if (toMap === 'viridian_gym' && h.getBadgeCount() < 7) {
      return [
        'The VIRIDIAN CITY GYM doors are locked... The GYM LEADER is away!',
        `Collect 7 KANTO BADGES first (You currently have ${h.getBadgeCount()}/7).`,
      ];
    }
    if (toMap === 'victory_road' && h.getBadgeCount() < 8) {
      return [
        'BADGE CHECK GUARD: Only TRAINERS with all 8 KANTO BADGES may pass into VICTORY ROAD!',
        `You currently have ${h.getBadgeCount()}/8 BADGES.`,
      ];
    }
    if (toMap === 'league_bruno' && !h.hasStoryFlag('e4_lorelei_beaten')) {
      return ['The door is sealed! Defeat ELITE FOUR LORELEI first to advance!'];
    }
    if (toMap === 'league_agatha' && !h.hasStoryFlag('e4_bruno_beaten')) {
      return ['The door is sealed! Defeat ELITE FOUR BRUNO first to advance!'];
    }
    if (toMap === 'league_lance' && !h.hasStoryFlag('e4_agatha_beaten')) {
      return ['The door is sealed! Defeat ELITE FOUR AGATHA first to advance!'];
    }
    if (toMap === 'league_champion' && !h.hasStoryFlag('e4_lance_beaten')) {
      return ['The door is sealed! Defeat ELITE FOUR LANCE first to face the CHAMPION!'];
    }
    return null;
  }

  /**
   * Fires at the exact instant Red finishes stepping onto (tileX, tileY).
   * Returns true if a warp or wild encounter interrupted further movement.
   */
  private onTileStepArrived(map: StoryMapDef): boolean {
    const tx = this.tileX;
    const ty = this.tileY;

    // 1. Door / stair / exit-mat / route-border warps
    if (this.warpCooldown <= 0) {
      const warp = map.warps.find((w) => w.x === tx && w.y === ty);
      if (warp) {
        const blockLines = this.getWarpGateBlockLines(warp.toMap);
        if (blockLines) {
          this.isMoving = false;
          this.autoWalkPath = [];
          this.warpCooldown = 0.35;
          this.openDialog(blockLines);
          return true;
        }
        this.isMoving = false;
        this.autoWalkPath = [];
        this.audio.play('sfx_room_door', 0.16);

        const isSharedInterior = (mId: StoryMapId) =>
          mId === 'pewter_pokecenter' || mId === 'viridian_mart' || mId === 'route1_house';

        let resolvedWarp: WarpDef = warp;
        if (map.isOutdoor && isSharedInterior(warp.toMap)) {
          this.sharedInteriorReturn = {
            toMap: map.id,
            toX: tx,
            toY: Math.min(map.height - 2, ty + 1),
          };
        } else if (isSharedInterior(map.id) && this.sharedInteriorReturn) {
          resolvedWarp = {
            ...warp,
            toMap: this.sharedInteriorReturn.toMap,
            toX: this.sharedInteriorReturn.toX,
            toY: this.sharedInteriorReturn.toY,
            facing: 'down',
          };
          this.sharedInteriorReturn = null;
        }

        this.pendingWarp = resolvedWarp;
        this.fadeDir = 'out';
        return true;
      }
    }

    // 2. 10% wild Pokémon encounter roll per tall_grass tile step
    if (map.tiles[ty]?.[tx] === 'tall_grass') {
      const starterState = this.starterStateProvider?.();
      if (starterState && !starterState.hasStarter) {
        this.isMoving = false;
        this.autoWalkPath = [];
        this.openDialog([
          "PROF. OAK: Hey! Wait! Don't go out into the tall grass without a POKéMON!",
          "Visit PROF. OAK'S LAB and pick one of the 3 POKé BALLS on the table first!",
        ]);
        return true;
      }
      if (Math.random() < WILD_GRASS_CHANCE_PER_STEP) {
        this.isMoving = false;
        this.autoWalkPath = [];
        this.triggerWildGrassEncounter();
        return true;
      }
    }

    return false;
  }

  private planCardinalAutoWalk(map: StoryMapDef, goalX: number, goalY: number): void {
    this.autoWalkPath = [];
    this.autoWalkFaceAtEnd = null;
    if (goalX === this.tileX && goalY === this.tileY) return;

    let destX = goalX;
    let destY = goalY;

    // If player clicked a solid tile / NPC, walk to the nearest open cardinal tile adjacent to it & face it!
    if (this.isTileBlocked(map, goalX, goalY)) {
      const candidates: Array<{ x: number; y: number; face: CardinalDir; dist: number }> = [];
      for (const [dx, dy, face] of [
        [0, 1, 'up'],
        [0, -1, 'down'],
        [1, 0, 'left'],
        [-1, 0, 'right'],
      ] as Array<[number, number, CardinalDir]>) {
        let cx = goalX + dx;
        let cy = goalY + dy;
        // Also support walking in front of a counter ('table') to face Nurse Joy!
        if (map.tiles[cy]?.[cx] === 'table' && !this.isTileBlocked(map, cx + dx, cy + dy)) {
          cx += dx;
          cy += dy;
        }
        if (!this.isTileBlocked(map, cx, cy)) {
          candidates.push({
            x: cx,
            y: cy,
            face,
            dist: Math.abs(cx - this.tileX) + Math.abs(cy - this.tileY),
          });
        }
      }
      candidates.sort((a, b) => a.dist - b.dist);
      if (candidates.length === 0) return;
      destX = candidates[0].x;
      destY = candidates[0].y;
      this.autoWalkFaceAtEnd = candidates[0].face;
      if (destX === this.tileX && destY === this.tileY) {
        this.facing = candidates[0].face;
        this.autoWalkFaceAtEnd = null;
        this.tryInteractFacing(map);
        return;
      }
    }

    // 4-directional BFS shortest cardinal path (strictly Up / Down / Left / Right!)
    const startKey = `${this.tileX},${this.tileY}`;
    const prev = new Map<string, { x: number; y: number } | null>([[startKey, null]]);
    const queue: Array<{ x: number; y: number }> = [{ x: this.tileX, y: this.tileY }];
    const maxVisited = 900;

    while (queue.length > 0 && prev.size < maxVisited) {
      const cur = queue.shift()!;
      if (cur.x === destX && cur.y === destY) break;
      for (const [dx, dy] of [
        [0, -1],
        [0, 1],
        [-1, 0],
        [1, 0],
      ]) {
        const nx = cur.x + dx;
        const ny = cur.y + dy;
        const key = `${nx},${ny}`;
        if (prev.has(key)) continue;
        if (this.isTileBlocked(map, nx, ny)) continue;
        // Don't route THROUGH warps unless the warp itself is the clicked tile!
        if ((nx !== destX || ny !== destY) && map.warps.some((w) => w.x === nx && w.y === ny)) {
          continue;
        }
        prev.set(key, cur);
        queue.push({ x: nx, y: ny });
      }
    }

    const goalKey = `${destX},${destY}`;
    if (!prev.has(goalKey)) return;

    const steps: Array<{ tx: number; ty: number }> = [];
    let curX = destX;
    let curY = destY;
    while (curX !== this.tileX || curY !== this.tileY) {
      steps.push({ tx: curX, ty: curY });
      const p = prev.get(`${curX},${curY}`);
      if (!p) break;
      curX = p.x;
      curY = p.y;
    }
    steps.reverse();
    this.autoWalkPath = steps;
  }

  private tryInteractFacing(map: StoryMapDef): boolean {
    const target = this.getFacingTile();
    const npc = this.findInteractableNpc(map);
    if (npc) {
      npc.facing =
        this.facing === 'up'
          ? 'down'
          : this.facing === 'down'
            ? 'up'
            : this.facing === 'left'
              ? 'right'
              : 'left';
      if (npc.id === 'prof_oak') {
        const st = this.starterStateProvider?.();
        if (st && !st.hasStarter) {
          this.openDialog([
            'PROF. OAK: Welcome, RED! Before you set off on your journey, you need your very own POKéMON!',
            'PROF. OAK: Walk over to the table on my right and choose one of the 3 POKé BALLS: BULBASAUR, CHARMANDER, or SQUIRTLE!',
          ]);
        } else if (
          this.fireRedHooks?.hasKeyItem('oaks_parcel') &&
          !this.fireRedHooks?.hasKeyItem('pokedex')
        ) {
          this.fireRedHooks.grantKeyItem('pokedex');
          this.fireRedHooks.grantKeyItem('town_map');
          this.fireRedHooks.addItem('poke_ball', 5);
          this.audio.play('catch_success', 0.28);
          this.openDialog([
            'PROF. OAK: Oh! This is the custom POKé BALL I ordered! Thank you, RED!',
            'PROF. OAK: I have a big request for you! On the desk there is my invention, the POKéDEX!',
            'PROF. OAK: It automatically records data on POKéMON you\'ve seen or caught! Take this POKéDEX, TOWN MAP, and 5 POKé BALLS!',
            'RED received the POKéDEX, TOWN MAP, and 5× POKé BALL! To make a complete guide on all the POKéMON in KANTO — that was my dream!',
          ]);
        } else {
          const starterName = st?.starterSpeciesId
            ? POKEMON_SPECIES[st.starterSpeciesId]?.name.toUpperCase() ?? 'your partner'
            : 'your partner';
          this.openDialog([
            `PROF. OAK: Look how happy ${starterName} is! Train hard and challenge all 8 KANTO GYMS to reach INDIGO PLATEAU!`,
            !this.fireRedHooks?.hasKeyItem('pokedex')
              ? 'PROF. OAK: By the way, stop by the VIRIDIAN CITY POKé MART — the clerk has a parcel for me!'
              : 'PROF. OAK: My nephew GARY is right over there if you want a challenging battle anytime!',
          ]);
        }
        return true;
      }
      if (npc.id === 'rival_blue') {
        const st = this.starterStateProvider?.();
        if (st && (!st.hasStarter || !st.leadMember)) {
          this.openDialog([
            'GARY: Yo, RED! Gramps wants you to pick one of the 3 POKé BALLS on the table first.',
            'GARY: Go choose your POKéMON, then come back and battle me!',
          ]);
          return true;
        }
        const lead = st?.leadMember;
        const leadSp = lead?.species ?? POKEMON_SPECIES.charmander;
        const matchLv = lead?.level ?? 5;
        const counterSp = pickGaryCounterSpecies(leadSp, matchLv);
        this.pendingGymChallenge = {
          leaderInfo: {
            leaderName: 'Gary',
            leaderSpriteId: 'npc_blue',
            isGym: false,
            keepExactLevels: true,
            voiceGroup: 'gary',
            posePrefix: 'gary',
            powerTier: 'strong',
            victoryLines: [
              `GARY: WHAT?! Unbelievable! I even picked ${counterSp.name.toUpperCase()} to counter your ${leadSp.name.toUpperCase()}!`,
              'GARY: Smell ya later, RED! Talk to me anytime when you want another rival showdown!',
            ],
          },
          roster: [{ speciesId: counterSp.id, level: matchLv }],
        };
        this.openDialog([
          `GARY: Heh, ready to battle, RED? I brought my ${counterSp.name.toUpperCase()} — it beats your ${leadSp.name.toUpperCase()}'s type!`,
          'GARY: Let\'s see what you\'ve got!',
        ]);
        return true;
      }
      if (npc.id === 'nurse_joy') {
        const ret = this.sharedInteriorReturn;
        this.lastSafePoint = ret
          ? {
              mapId: ret.toMap,
              x: ret.toX,
              y: ret.toY,
              label: `the ${ret.toMap.replace(/_/g, ' ').toUpperCase()} POKéMON CENTER`,
            }
          : {
              mapId: 'pewter_city',
              x: 18,
              y: 16,
              label: 'the PEWTER POKéMON CENTER',
            };
        this.onHealParty?.();
        this.audio.play('catch_success', 0.25);
        this.openDialog(npc.lines);
        return true;
      }
      // Guard all trainer/gym challenges if the player has not chosen a starter yet
      if (
        npc.id === 'trainer_route1_charming' ||
        npc.id === 'trainer_route2' ||
        npc.id === 'trainer_pallet_dancer' ||
        npc.id === 'trainer_pallet_joey' ||
        npc.id === 'trainer_pewter_hiker' ||
        npc.id === 'trainer_pewter_camper' ||
        npc.id === 'trainer_cerulean_swimmer' ||
        npc.id === 'trainer_cerulean_psychic' ||
        npc.id === 'gym_brock' ||
        npc.id === 'gym_misty'
      ) {
        const st = this.starterStateProvider?.();
        if (st && !st.hasStarter) {
          this.openDialog([
            "You don't have a POKéMON yet! Visit PROF. OAK'S LAB and choose one of the 3 POKé BALLS on the table first!",
          ]);
          return true;
        }
      }
      if (npc.id === 'trainer_pallet_joey') {
        this.pendingGymChallenge = {
          leaderInfo: {
            leaderName: 'Youngster Joey',
            leaderSpriteId: 'npc_youngster',
            isGym: false,
            voiceGroup: 'joey',
            posePrefix: 'youngster',
            powerTier: 'weak',
            victoryLines: [
              'YOUNGSTER JOEY: Whoa!! Your team completely outclassed mine!',
              'YOUNGSTER JOEY: Come battle me in PALLET TOWN anytime!',
            ],
          },
          roster: [
            { speciesId: 'caterpie', level: 4 },
            { speciesId: 'pidgey', level: 4 },
          ],
        };
        this.openDialog([
          'YOUNGSTER JOEY: Hey! My team is just starting out too — let\'s have a friendly battle!',
        ]);
        return true;
      }
      if (npc.id === 'trainer_pewter_hiker') {
        this.pendingGymChallenge = {
          leaderInfo: {
            leaderName: 'Hiker Bruno',
            leaderSpriteId: 'npc_hiker',
            isGym: false,
            voiceGroup: 'bruno',
            posePrefix: 'hiker',
            powerTier: 'weak',
            victoryLines: [
              'HIKER BRUNO: Bwahaha! You crushed my whole squad! You are ready for BROCK!',
              'HIKER BRUNO: Talk to me in PEWTER CITY whenever you want a rematch!',
            ],
          },
          roster: [
            { speciesId: 'geodude', level: 8 },
            { speciesId: 'machop', level: 8 },
          ],
        };
        this.openDialog([
          'HIKER BRUNO: Bwahaha! Warm up for PEWTER GYM against my toughest partners!',
        ]);
        return true;
      }
      if (npc.id === 'trainer_pewter_camper') {
        this.pendingGymChallenge = {
          leaderInfo: {
            leaderName: 'Camper Leo',
            leaderSpriteId: 'npc_camper',
            isGym: false,
            voiceGroup: 'leo',
            posePrefix: 'camper',
            powerTier: 'weak',
            victoryLines: [
              'CAMPER LEO: Nice moves! That was an awesome PEWTER CITY battle!',
              'CAMPER LEO: Challenge me again anytime you pass through PEWTER CITY!',
            ],
          },
          roster: [
            { speciesId: 'nidoran-m', level: 8 },
            { speciesId: 'bellsprout', level: 8 },
          ],
        };
        this.openDialog([
          'CAMPER LEO: Ready for a PEWTER CITY warm-up?! My team is all fired up!',
        ]);
        return true;
      }
      if (npc.id === 'trainer_cerulean_swimmer') {
        this.pendingGymChallenge = {
          leaderInfo: {
            leaderName: 'Swimmer Marina',
            leaderSpriteId: 'npc_swimmer',
            isGym: false,
            voiceGroup: 'misty_young',
            posePrefix: 'swimmer',
            powerTier: 'normal',
            victoryLines: [
              'SWIMMER MARINA: Splash out! You surfed right past my Water POKéMON!',
              'SWIMMER MARINA: Come find me in CERULEAN CITY anytime for another round!',
            ],
          },
          roster: [
            { speciesId: 'poliwag', level: 18 },
            { speciesId: 'horsea', level: 18 },
            { speciesId: 'goldeen', level: 18 },
          ],
        };
        this.openDialog([
          'SWIMMER MARINA: Think you can ride CERULEAN CITY\'s waves?! Let\'s see you take on my Water team!',
        ]);
        return true;
      }
      if (npc.id === 'trainer_cerulean_psychic') {
        this.pendingGymChallenge = {
          leaderInfo: {
            leaderName: 'Psychic Luna',
            leaderSpriteId: 'npc_psychic',
            isGym: false,
            voiceGroup: 'aria_young_v2',
            posePrefix: 'psychic',
            powerTier: 'strong',
            victoryLines: [
              'PSYCHIC LUNA: Incredible... I didn\'t foresee a strategy that sharp!',
              'PSYCHIC LUNA: Return to me in CERULEAN CITY whenever you seek another mental duel!',
            ],
          },
          roster: [
            { speciesId: 'abra', level: 18 },
            { speciesId: 'drowzee', level: 18 },
            { speciesId: 'jigglypuff', level: 18 },
          ],
        };
        this.openDialog([
          'PSYCHIC LUNA: I foresaw our clash in CERULEAN CITY! Let\'s test your mind against my team!',
        ]);
        return true;
      }
      if (npc.id === 'trainer_route1_charming') {
        this.pendingGymChallenge = {
          leaderInfo: {
            leaderName: 'Mrs. Charming',
            leaderSpriteId: 'npc_mrs_charming',
            isGym: false,
            voiceGroup: 'charming_young',
            posePrefix: 'charming',
            powerTier: 'weak',
            victoryLines: [
              'MRS. CHARMING: Ugh, no way!! How did you beat my whole squad?!',
              'MRS. CHARMING: Come find me on ROUTE 1 anytime — next time you are going down!',
            ],
          },
          roster: [
            { speciesId: 'pidgey', level: 5 },
            { speciesId: 'oddish', level: 5 },
          ],
        };
        this.openDialog([
          'MRS. CHARMING: Hey cutie, eyes up here! Ready for an exciting battle against my team?!',
        ]);
        return true;
      }
      if (npc.id === 'trainer_route2') {
        this.pendingGymChallenge = {
          leaderInfo: {
            leaderName: 'Ace Aria',
            leaderSpriteId: 'npc_trainer_female',
            isGym: false,
            voiceGroup: 'aria_young_v2',
            posePrefix: 'aria',
            powerTier: 'weak',
            victoryLines: [
              'ARIA: Ugh, dammit! You really know how to command your POKéMON!',
              'ARIA: Talk to me anytime on ROUTE 2 if you want another round!',
            ],
          },
          roster: [
            { speciesId: 'bulbasaur', level: 7 },
            { speciesId: 'bellsprout', level: 7 },
          ],
        };
        this.openDialog([
          'ARIA: Yes!! Our eyes met! Ready to take on my team here on ROUTE 2?!',
        ]);
        return true;
      }
      if (npc.id === 'trainer_pallet_dancer') {
        this.pendingGymChallenge = {
          leaderInfo: {
            leaderName: 'Dancer Carmen',
            leaderSpriteId: 'npc_dancer',
            isGym: false,
            voiceGroup: 'carmen_young',
            posePrefix: 'dancer',
            powerTier: 'weak',
            victoryLines: [
              'CARMEN: Argh, dammit! You totally broke my rhythm and outplayed me!',
              'CARMEN: Come find me in PALLET TOWN whenever you want another fiery battle!',
            ],
          },
          roster: [
            { speciesId: 'nidoran-f', level: 4 },
            { speciesId: 'oddish', level: 5 },
          ],
        };
        this.openDialog([
          'DANCER CARMEN: Ooh, yes!! Let us turn PALLET TOWN into our stage! My partners are fired up!',
        ]);
        return true;
      }
      if (npc.id === 'gym_brock') {
        const hasBoulder = Boolean(this.hasBadgeCheck?.('Boulder Badge'));
        this.pendingGymChallenge = {
          leaderInfo: {
            leaderName: 'Brock',
            leaderSpriteId: 'npc_brock',
            badgeName: 'Boulder Badge',
            isGym: true,
            voiceGroup: 'brock',
            posePrefix: 'brock',
            powerTier: 'strong',
            victoryLines: hasBoulder
              ? [
                  'BROCK: What an incredible rematch!! Your POKéMON keep getting stronger and stronger!',
                  'BROCK: Come back to PEWTER GYM anytime you want another rock-hard clash!',
                ]
              : [
                  'BROCK: I took you for granted! As proof of your victory, here is the BOULDER BADGE!',
                  'You received the BOULDER BADGE! (1 / 8 INSIGNIAS)',
                  'BROCK: Head east to CERULEAN CITY to challenge MISTY — or rematch me anytime!',
                ],
          },
          roster: [
            { speciesId: 'geodude', level: 10 },
            { speciesId: 'machop', level: 12 },
            { speciesId: 'onix', level: 14 },
          ],
        };
        this.openDialog(
          hasBoulder
            ? [
                'BROCK: Back for a rematch?! My rock-hard defense is ready to test you all over again!',
                'BROCK: Show me everything you have against my GEODUDE, MACHOP, and ONIX!',
              ]
            : [
                "BROCK: I'm BROCK! I'm PEWTER's GYM LEADER! My rock-hard willpower is evident even in my POKéMON!",
                'BROCK: Show me your best against my GEODUDE, MACHOP, and ONIX!',
              ],
        );
        return true;
      }
      if (npc.id === 'gym_misty') {
        const hasCascade = Boolean(this.hasBadgeCheck?.('Cascade Badge'));
        this.pendingGymChallenge = {
          leaderInfo: {
            leaderName: 'Misty',
            leaderSpriteId: 'npc_misty',
            badgeName: 'Cascade Badge',
            isGym: true,
            voiceGroup: 'misty_young',
            posePrefix: 'misty',
            powerTier: 'strong',
            victoryLines: hasCascade
              ? [
                  'MISTY: Argh, you beat me AGAIN?! You really know how to handle my Water team!',
                  'MISTY: Come back to CERULEAN GYM anytime for another splashy rematch!',
                ]
              : [
                  'MISTY: Whoa!! I cannot believe you actually beat my WATER team! Take the CASCADE BADGE!',
                  'You received the CASCADE BADGE! (2 / 8 INSIGNIAS)',
                  'MISTY: Rematch me anytime — next time my Water POKéMON will wash you away!',
                ],
          },
          roster: [
            { speciesId: 'staryu', level: 18 },
            { speciesId: 'psyduck', level: 20 },
            { speciesId: 'horsea', level: 22 },
          ],
        };
        this.openDialog(
          hasCascade
            ? [
                'MISTY: Back for another round in CERULEAN GYM?! My STARYU, PSYDUCK, and HORSEA are pumped!',
              ]
            : [
                "MISTY: Welcome to CERULEAN GYM! My policy is an all-out offensive with WATER-type POKéMON!",
                'MISTY: Ready to make a huge splash against STARYU, PSYDUCK, and HORSEA?!',
              ],
        );
        return true;
      }
      // === FIRERED KANTO EXPANSION: NURSE JOYS, POKé MARTS, KEY ITEMS & TRAINERS ===
      if (npc.id.endsWith('_nurse')) {
        this.lastSafePoint = {
          mapId: this.mapId,
          x: this.tileX,
          y: this.tileY,
          label: map.title,
        };
        this.onHealParty?.();
        this.audio.play('catch_success', 0.25);
        this.openDialog([
          ...npc.lines,
          'Your POKéMON have been restored to full health, energy, and stamina — and your respawn checkpoint was updated!',
        ]);
        return true;
      }

      if (npc.id.startsWith('mart_')) {
        const h = this.fireRedHooks;
        if (
          npc.id === 'mart_viridian' &&
          h &&
          !h.hasKeyItem('oaks_parcel') &&
          !h.hasKeyItem('pokedex')
        ) {
          h.grantKeyItem('oaks_parcel');
          this.audio.play('catch_success', 0.28);
          this.openDialog([
            'CLERK: Hey! You came from PALLET TOWN! You know PROF. OAK, right?',
            'CLERK: His order came in. Will you take it to him?',
            'RED received OAK\'S PARCEL! Deliver it to PROF. OAK in PALLET TOWN LAB!',
          ]);
          return true;
        }
        const tierMap: Record<string, { tier: MartTier; label: string }> = {
          mart_viridian: { tier: 'early', label: 'VIRIDIAN POKé MART' },
          mart_cerulean: { tier: 'early', label: 'CERULEAN POKé MART' },
          mart_vermilion: { tier: 'mid', label: 'VERMILION POKé MART' },
          mart_lavender: { tier: 'mid', label: 'LAVENDER POKé MART' },
          mart_celadon: { tier: 'celadon', label: 'CELADON DEPT. STORE' },
          mart_saffron: { tier: 'celadon', label: 'SAFFRON POKé MART' },
          mart_fuchsia: { tier: 'late', label: 'FUCHSIA POKé MART' },
          mart_cinnabar: { tier: 'late', label: 'CINNABAR POKé MART' },
          mart_league: { tier: 'league', label: 'INDIGO PLATEAU MART' },
        };
        const info = tierMap[npc.id] ?? { tier: 'early' as MartTier, label: 'POKé MART' };
        this.fireRedHooks?.onOpenMart(info.tier, info.label);
        return true;
      }

      if (npc.id === 'npc_bill') {
        const h = this.fireRedHooks;
        if (h && !h.hasKeyItem('ss_ticket')) {
          h.grantKeyItem('ss_ticket');
          this.audio.play('catch_success', 0.28);
          this.openDialog([
            'BILL: Hiya! I\'m a POKéMANIAC! Call me BILL! Thanks for helping me out of that teleporter jam!',
            'BILL: I have to thank you... Oh, here! Maybe this\'ll do! It\'s a ticket for the luxury cruise liner S.S. ANNE in VERMILION CITY!',
            'RED received the S.S. TICKET! Head south from CERULEAN CITY to VERMILION HARBOR!',
          ]);
        } else {
          this.openDialog([
            'BILL: Enjoy the S.S. ANNE cruise in VERMILION CITY! Say hi to the CAPTAIN for me!',
          ]);
        }
        return true;
      }

      if (npc.id === 'npc_fan_club_chairman') {
        const h = this.fireRedHooks;
        if (h && !h.hasKeyItem('bicycle')) {
          h.grantKeyItem('bicycle');
          this.audio.play('catch_success', 0.28);
          this.openDialog([
            'CHAIRMAN: I chair the POKéMON FAN CLUB! My favorite RAPIDASH is cute, lovely, smart, plus amazing!',
            'CHAIRMAN: Oh, thank you for listening! Here, take this brand-new BICYCLE!',
            'RED received the BICYCLE! You now zoom 45% faster across all outdoor KANTO roads!',
          ]);
        } else {
          this.openDialog(['CHAIRMAN: Enjoy your BICYCLE! Ride swiftly across all of KANTO!']);
        }
        return true;
      }

      if (npc.id === 'npc_ss_captain') {
        const h = this.fireRedHooks;
        if (h && !h.hasKeyItem('hm01_cut')) {
          h.grantKeyItem('hm01_cut');
          this.audio.play('catch_success', 0.28);
          this.openDialog([
            'CAPTAIN: Ooargh... I feel hideous... Urrp! Seasick...',
            'RED rubbed the CAPTAIN\'s back! Rub-a-dub... Rub-a-dub...',
            'CAPTAIN: Whew! Thank you! I feel much better! Here, take HM01 CUT — now you can clear the shrub blocking VERMILION GYM!',
            'RED received HM01 CUT!',
          ]);
        } else {
          this.openDialog([
            'CAPTAIN: Thanks again, matey! With HM01 CUT you can enter VERMILION GYM and challenge LT. SURGE!',
          ]);
        }
        return true;
      }

      if (npc.id === 'npc_tea_lady') {
        const h = this.fireRedHooks;
        if (h && !h.hasKeyItem('tea')) {
          h.grantKeyItem('tea');
          this.audio.play('catch_success', 0.28);
          this.openDialog([
            'OLD LADY: Oh, you look thirsty from all that traveling! Nothing beats my freshly brewed CELADON TEA!',
            'RED received TEA! Give this to the thirsty guards at the SAFFRON CITY GATE!',
          ]);
        } else {
          this.openDialog(['OLD LADY: The SAFFRON CITY guards love my TEA! They\'ll let you right through!']);
        }
        return true;
      }

      if (npc.id === 'saffron_guard_west') {
        const h = this.fireRedHooks;
        if (h?.hasKeyItem('tea')) {
          this.openDialog([
            'GUARD: Oh, that TEA looks delicious! Mind if I have a sip? ...Gulp, gulp! Ahh!',
            'GUARD: You can go on through to SAFFRON CITY! I\'ll share this with the other guards!',
          ]);
        } else {
          this.openDialog([
            'GUARD: Gee, I\'m awfully thirsty... Oh, wait there, the road to SAFFRON CITY is closed!',
            'Tip: Get TEA from the old lady in CELADON CITY!',
          ]);
        }
        return true;
      }

      if (npc.id === 'npc_mr_fuji') {
        const h = this.fireRedHooks;
        if (h && !h.hasKeyItem('silph_scope') && !h.hasStoryFlag('tower_rocket_cleared')) {
          this.openDialog([
            'MR. FUJI: Restless spirits and TEAM ROCKET are haunting POKéMON TOWER!',
            'Defeat the TEAM ROCKET GRUNT here or bring the SILPH SCOPE from CELADON ROCKET HIDEOUT!',
          ]);
          return true;
        }
        if (h && !h.hasKeyItem('poke_flute')) {
          h.grantKeyItem('poke_flute');
          this.audio.play('catch_success', 0.28);
          this.openDialog([
            'MR. FUJI: Eh? You came to save me? Thank you! The restless spirit of MAROWAK has finally calmed.',
            'MR. FUJI: Please accept this POKé FLUTE! Upon hearing its melody, sleeping POKéMON like SNORLAX will spring awake!',
            'RED received the POKé FLUTE!',
          ]);
        } else {
          this.openDialog(['MR. FUJI: May the POKé FLUTE guide your way south toward FUCHSIA CITY!']);
        }
        return true;
      }

      if (npc.id === 'npc_snorlax') {
        const h = this.fireRedHooks;
        if (!h?.hasKeyItem('poke_flute')) {
          this.openDialog([
            'A gigantic sleeping SNORLAX blocks the bridge! Zzz... Zzz...',
            'Tip: Rescue MR. FUJI in LAVENDER TOWN\'s POKéMON TOWER to receive the POKé FLUTE!',
          ]);
          return true;
        }
        this.pendingNpcBattle = { speciesId: 'snorlax', level: 30, isGymBattle: false };
        this.audio.play('catch_success', 0.22);
        this.openDialog([
          'RED played the POKé FLUTE! ♪♫',
          'SNORLAX woke up! It attacked in a grumpy rage!',
        ]);
        return true;
      }

      if (npc.id === 'npc_silph_president') {
        const h = this.fireRedHooks;
        if (!h?.hasStoryFlag('silph_giovanni_defeated')) {
          this.openDialog([
            'PRESIDENT: Oh, help! TEAM ROCKET BOSS GIOVANNI is right over there trying to steal our MASTER BALL!',
            'Please defeat GIOVANNI and save SILPH CO.!',
          ]);
          return true;
        }
        if (!h.hasStoryFlag('master_ball_claimed')) {
          h.setStoryFlag('master_ball_claimed');
          h.addItem('master_ball', 1);
          this.audio.play('catch_success', 0.3);
          this.openDialog([
            'PRESIDENT: Thank you for saving SILPH CO.! I will never forget you saved us in our moment of peril!',
            'PRESIDENT: I have to thank you in some way. Because I am rich, I can give you our secret prototype — the MASTER BALL!',
            'RED received 1× MASTER BALL! It catches any wild POKéMON without fail!',
          ]);
        } else {
          this.openDialog(['PRESIDENT: Use that MASTER BALL wisely, RED! SAFFRON GYM is now open too!']);
        }
        return true;
      }

      if (npc.id === 'npc_safari_warden') {
        const h = this.fireRedHooks;
        if (h && !h.hasKeyItem('hm03_surf')) {
          h.grantKeyItem('hm03_surf');
          this.audio.play('catch_success', 0.28);
          this.openDialog([
            'WARDEN: Thanks, kid! You found my GOLD TEETH in the SAFARI ZONE! Now I can talk straight again!',
            'WARDEN: Here\'s a real thank-you — take HM03 SURF! Now you can cross ROUTE 21 SEA to CINNABAR ISLAND!',
            'RED received HM03 SURF!',
          ]);
        } else {
          this.openDialog(['WARDEN: With HM03 SURF, head south from FUCHSIA CITY or PALLET TOWN to reach CINNABAR ISLAND!']);
        }
        return true;
      }

      if (npc.id === 'npc_secret_key') {
        const h = this.fireRedHooks;
        if (h && !h.hasKeyItem('secret_key')) {
          h.grantKeyItem('secret_key');
          this.audio.play('catch_success', 0.28);
          this.openDialog([
            'You found a gleaming metallic key resting beside the research journals!',
            'RED received the SECRET KEY! It unlocks CINNABAR ISLAND GYM!',
          ]);
        } else {
          this.openDialog(['You already picked up the SECRET KEY. Head to CINNABAR GYM to challenge BLAINE!']);
        }
        return true;
      }

      if (npc.id === 'npc_badge_guard') {
        const count = this.fireRedHooks?.getBadgeCount() ?? 0;
        if (count >= 8) {
          this.openDialog([
            'GUARD: Oh! You have all 8 KANTO GYM BADGES — BOULDER through EARTH!',
            'GUARD: You may pass into VICTORY ROAD and the INDIGO PLATEAU POKéMON LEAGUE! Good luck, future CHAMPION!',
          ]);
        } else {
          this.openDialog([
            `GUARD: Halt! Only TRAINERS with all 8 KANTO BADGES may enter VICTORY ROAD! You currently have ${count}/8.`,
          ]);
        }
        return true;
      }

      const kantoTrainer = KANTO_TRAINER_BATTLES[npc.id];
      if (kantoTrainer) {
        const st = this.starterStateProvider?.();
        if (st && !st.hasStarter) {
          this.openDialog([
            "You don't have a POKéMON yet! Visit PROF. OAK'S LAB and pick one of the 3 POKé BALLS first!",
          ]);
          return true;
        }
        this.pendingGymChallenge = {
          leaderInfo: {
            leaderName: kantoTrainer.leaderName,
            leaderSpriteId: kantoTrainer.leaderSpriteId,
            badgeName: kantoTrainer.badgeName,
            isGym: kantoTrainer.isGym,
            keepExactLevels: kantoTrainer.keepExactLevels,
            voiceGroup: kantoTrainer.voiceGroup,
            posePrefix: kantoTrainer.posePrefix,
            powerTier: kantoTrainer.powerTier,
            prizeMoney: kantoTrainer.prizeMoney,
            grantKeyItem: kantoTrainer.grantKeyItem,
            grantStoryFlag: kantoTrainer.grantStoryFlag,
            isChampion: kantoTrainer.isChampion,
            victoryLines: kantoTrainer.victoryLines,
          },
          roster: kantoTrainer.roster,
        };
        this.openDialog(kantoTrainer.introLines);
        return true;
      }

      this.openDialog(npc.lines);
      return true;
    }
    const inter = map.interactables.find((it) => it.x === target.tx && it.y === target.ty);
    if (inter) {
      if (map.id === 'oaks_lab' && target.ty === 3 && (target.tx === 8 || target.tx === 9 || target.tx === 10)) {
        const starterMap: Record<number, 'bulbasaur' | 'charmander' | 'squirtle'> = {
          8: 'bulbasaur',
          9: 'charmander',
          10: 'squirtle',
        };
        const pickedId = starterMap[target.tx];
        const st = this.starterStateProvider?.();
        if (st && !st.hasStarter) {
          this.audio.play('ui_dialog_blip', 0.16);
          this.onStarterPick?.(pickedId);
          return true;
        }
        const chosenName = st?.starterSpeciesId
          ? POKEMON_SPECIES[st.starterSpeciesId]?.name.toUpperCase() ?? 'your starter'
          : 'your starter';
        this.openDialog([
          ...inter.lines,
          `You already chose ${chosenName}! Leave the other POKé BALLS for PROF. OAK's research.`,
        ]);
        return true;
      }
      this.openDialog(inter.lines);
      return true;
    }
    return false;
  }

  private openDialog(lines: string[]): void {
    let finalLines = lines;
    if (this.pendingGymChallenge && !this.pendingGymChallenge.leaderInfo.isGym) {
      const info = this.pendingGymChallenge.leaderInfo;
      const killed = this.getKilledTrainerSpecies?.(info.leaderName) ?? [];
      if (killed.length > 0) {
        const upper = info.leaderName.toUpperCase();
        const killedNames = killed
          .slice(0, 3)
          .map((id) => POKEMON_SPECIES[id]?.name.toUpperCase() ?? id.toUpperCase())
          .join(' & ');
        finalLines = [
          `${upper}: YOU!! You murdered my ${killedNames}!!`,
          `${upper}: I trained day and night for this — I WILL AVENGE THEM!!`,
        ];
        info.victoryLines = [
          `${upper}: *sniff* No... I can't believe you did it again!!`,
          `${upper}: Stay away from me... YOU'RE A MONSTER!!`,
        ];
      }
    }
    this.audio.play('ui_dialog_blip', 0.14);
    this.dialogLines = finalLines;
    this.dialogIndex = 0;
  }

  private getFacingTile(): { tx: number; ty: number } {
    const cx = this.tileX;
    const cy = this.tileY;
    if (this.facing === 'up') return { tx: cx, ty: cy - 1 };
    if (this.facing === 'down') return { tx: cx, ty: cy + 1 };
    if (this.facing === 'left') return { tx: cx - 1, ty: cy };
    return { tx: cx + 1, ty: cy };
  }

  private findInteractableNpc(map: StoryMapDef) {
    const target = this.getFacingTile();
    const direct = map.npcs.find((n) => n.x === target.tx && n.y === target.ty);
    if (direct) return direct;

    // Allow talking to Nurse Joy & receptionists directly across a counter ('table') tile!
    if (map.tiles[target.ty]?.[target.tx] === 'table') {
      const dx = this.facing === 'left' ? -1 : this.facing === 'right' ? 1 : 0;
      const dy = this.facing === 'up' ? -1 : this.facing === 'down' ? 1 : 0;
      const across = map.npcs.find((n) => n.x === target.tx + dx && n.y === target.ty + dy);
      if (across) return across;
    }
    return undefined;
  }

  private isTileBlocked(map: StoryMapDef, tx: number, ty: number): boolean {
    if (tx < 0 || ty < 0 || tx >= map.width || ty >= map.height) return true;
    const tile = map.tiles[ty][tx];
    if (isTileSolid(tile)) return true;
    if (map.npcs.some((n) => n.x === tx && n.y === ty)) return true;
    return false;
  }

  public render(ctx: CanvasRenderingContext2D, width: number, height: number): void {
    const map = STORY_MAPS[this.mapId];
    const worldW = map.width * TILE;
    const worldH = map.height * TILE;
    const { px, py } = this.getVisualPos();

    ctx.fillStyle = map.isOutdoor ? '#14331b' : '#0f172a';
    ctx.fillRect(0, 0, width, height);

    const viewW = width / this.zoom;
    const viewH = height / this.zoom;

    // Smooth camera follow centered on Red
    this.smoothCamX += (px - this.smoothCamX) * 0.35;
    this.smoothCamY += (py - this.smoothCamY) * 0.35;

    let camX = this.smoothCamX - viewW / 2;
    let camY = this.smoothCamY - viewH / 2;
    if (worldW <= viewW) {
      camX = -(viewW - worldW) / 2;
    } else {
      camX = Math.max(0, Math.min(worldW - viewW, camX));
    }
    if (worldH <= viewH) {
      camY = -(viewH - worldH) / 2;
    } else {
      camY = Math.max(0, Math.min(worldH - viewH, camY));
    }

    this.lastCamX = camX;
    this.lastCamY = camY;

    ctx.save();
    ctx.scale(this.zoom, this.zoom);
    ctx.translate(-this.lastCamX, -this.lastCamY);
    ctx.imageSmoothingEnabled = false;

    // LAYER 1: Seamless Base Ground (zero visible tile borders!)
    for (let row = 0; row < map.height; row++) {
      for (let col = 0; col < map.width; col++) {
        const tile = map.tiles[row][col];
        this.drawGroundLayer(ctx, map, tile, col * TILE, row * TILE);
      }
    }

    // LAYER 1B: Unified Seamless Water Bodies (outdoor lakes AND Cerulean Gym indoor pools!)
    this.drawUnifiedWaterLayer(ctx, map);

    // LAYER 2: Walkable Ground Overlays (Flowers, Tall Grass, Rugs, Stairs)
    for (let row = 0; row < map.height; row++) {
      for (let col = 0; col < map.width; col++) {
        const tile = map.tiles[row][col];
        this.drawGroundOverlay(ctx, tile, col * TILE, row * TILE, col, row);
      }
    }

    // LAYER 3: Y-Sorted Transparent Objects (Buildings, Props, Trees, Signs, Mailboxes, NPCs, Red)
    type DepthItem = { sortY: number; draw: () => void };
    const depthItems: DepthItem[] = [];

    if (this.mapId === 'pallet_town') {
      const houseImg = getStorySprite('bldg_house');
      const labImg = getStorySprite('bldg_lab');
      if (houseImg) {
        depthItems.push({
          sortY: (3 + 4) * TILE - 4,
          draw: () => ctx.drawImage(houseImg, 3 * TILE, 3 * TILE, 5 * TILE, 4 * TILE),
        });
        depthItems.push({
          sortY: (3 + 4) * TILE - 4,
          draw: () => ctx.drawImage(houseImg, 14 * TILE, 3 * TILE, 5 * TILE, 4 * TILE),
        });
      }
      if (labImg) {
        depthItems.push({
          sortY: (10 + 5) * TILE - 4,
          draw: () => ctx.drawImage(labImg, 12 * TILE, 10 * TILE, 8 * TILE, 5 * TILE),
        });
      }
    } else if (this.mapId === 'route_1') {
      const houseImg = getStorySprite('bldg_house');
      if (houseImg) {
        depthItems.push({
          sortY: (3 + 4) * TILE - 4,
          draw: () => ctx.drawImage(houseImg, 12 * TILE, 3 * TILE, 5 * TILE, 4 * TILE),
        });
      }
    } else if (this.mapId === 'pewter_city') {
      const gymImg = getStorySprite('bldg_gym') ?? getStorySprite('bldg_lab');
      const landmarkImg = getStorySprite('bldg_landmark') ?? getStorySprite('bldg_house');
      const pcImg = getStorySprite('bldg_pokecenter') ?? getStorySprite('bldg_house');
      if (gymImg) {
        // Brock's Pewter City Gym
        depthItems.push({
          sortY: (6 + 5) * TILE - 4,
          draw: () => ctx.drawImage(gymImg, 5 * TILE, 6 * TILE, 8 * TILE, 5 * TILE),
        });
      }
      if (landmarkImg) {
        // Pewter Museum of Science
        depthItems.push({
          sortY: (4 + 4) * TILE - 4,
          draw: () => ctx.drawImage(landmarkImg, 15 * TILE, 4 * TILE, 5 * TILE, 4 * TILE),
        });
      }
      if (pcImg) {
        // Pewter Pokémon Center
        depthItems.push({
          sortY: (12 + 4) * TILE - 4,
          draw: () => ctx.drawImage(pcImg, 16 * TILE, 12 * TILE, 5 * TILE, 4 * TILE),
        });
      }
    } else if (this.mapId === 'cerulean_city') {
      const gymImg = getStorySprite('bldg_gym') ?? getStorySprite('bldg_lab');
      const pcImg = getStorySprite('bldg_pokecenter') ?? getStorySprite('bldg_house');
      if (gymImg) {
        // Misty's Cerulean City Gym
        depthItems.push({
          sortY: (5 + 5) * TILE - 4,
          draw: () => ctx.drawImage(gymImg, 4 * TILE, 5 * TILE, 8 * TILE, 5 * TILE),
        });
      }
      if (pcImg) {
        depthItems.push({
          sortY: (13 + 4) * TILE - 4,
          draw: () => ctx.drawImage(pcImg, 16 * TILE, 13 * TILE, 5 * TILE, 4 * TILE),
        });
      }
    }

    // Data-driven buildings for all Kanto expansion cities, towns, routes, and Indigo Plateau
    if (map.buildings && map.buildings.length > 0) {
      for (const b of map.buildings) {
        const img = getStorySprite(b.spriteId) ?? getStorySprite('bldg_house');
        if (!img) continue;
        depthItems.push({
          sortY: (b.y + b.h) * TILE - 4,
          draw: () => ctx.drawImage(img, b.x * TILE, b.y * TILE, b.w * TILE, b.h * TILE),
        });
      }
    }

    for (let row = 0; row < map.height; row++) {
      for (let col = 0; col < map.width; col++) {
        const tile = map.tiles[row][col];
        const spriteId = PROP_SPRITE_MAP[tile];
        if (!spriteId) continue;
        const img = getStorySprite(spriteId);
        if (!img) continue;
        const x = col * TILE;
        const y = row * TILE;
        // Mailboxes & signs sit slightly in front of house bottom edges
        const frontBias = tile === 'mailbox' || tile === 'sign' ? 2 : 0;
        depthItems.push({
          sortY: (row + 1) * TILE + frontBias,
          draw: () => ctx.drawImage(img, x, y, TILE, TILE),
        });
      }
    }

    for (const npc of map.npcs) {
      depthItems.push({
        sortY: (npc.y + 1) * TILE - 2,
        draw: () =>
          this.drawCharacterSprite(
            ctx,
            this.getNpcSpriteId(npc.id),
            npc.x * TILE + TILE / 2,
            npc.y * TILE + TILE / 2,
            npc.facing,
            false,
          ),
      });
    }

    depthItems.push({
      sortY: py + 12,
      draw: () => this.drawCharacterSprite(ctx, 'npc_red', px, py, this.facing, this.isMoving),
    });

    depthItems.sort((a, b) => a.sortY - b.sortY);
    for (const item of depthItems) item.draw();

    ctx.restore();

    // Top-left FireRed Location Sign Banner
    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.strokeStyle = '#60a5fa';
    ctx.lineWidth = 2;
    ctx.fillRect(14, 12, 206, 30);
    ctx.strokeRect(14, 12, 206, 30);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 12px ui-monospace, monospace';
    ctx.textAlign = 'left';
    ctx.fillText(map.title, 24, 31);
    ctx.restore();

    // Context prompt if facing an NPC (including across a counter!) or interactable
    if (this.dialogLines.length === 0) {
      const fTile = this.getFacingTile();
      const hasNpc = Boolean(this.findInteractableNpc(map));
      const hasObj = map.interactables.some((it) => it.x === fTile.tx && it.y === fTile.ty);
      if (hasNpc || hasObj) {
        ctx.save();
        ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 2;
        const bw = 178;
        ctx.fillRect((width - bw) / 2, 12, bw, 28);
        ctx.strokeRect((width - bw) / 2, 12, bw, 28);
        ctx.fillStyle = '#fde047';
        ctx.font = 'bold 11px ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.fillText(hasNpc ? 'PRESS ATK TO TALK' : 'PRESS ATK TO READ', width / 2, 30);
        ctx.restore();
      }
    }

    if (this.dialogLines.length > 0) {
      this.drawDialogBox(ctx, width, height, this.dialogLines[this.dialogIndex]);
    }

    if (this.fadeAlpha > 0.01) {
      ctx.fillStyle = `rgba(0, 0, 0, ${this.fadeAlpha})`;
      ctx.fillRect(0, 0, width, height);
    }
  }

  private drawUnifiedWaterLayer(ctx: CanvasRenderingContext2D, map: StoryMapDef): void {
    const waterImg = getStorySprite('tile_water');
    if (!waterImg) return;

    // Collect all water cells into ONE unified clipping region so lakes look like a single body of water!
    const waterCells: Array<{ col: number; row: number }> = [];
    for (let row = 0; row < map.height; row++) {
      for (let col = 0; col < map.width; col++) {
        if (map.tiles[row][col] === 'water') {
          waterCells.push({ col, row });
        }
      }
    }
    if (waterCells.length === 0) return;

    const worldW = map.width * TILE;
    const worldH = map.height * TILE;

    ctx.save();
    ctx.beginPath();
    for (const c of waterCells) {
      ctx.rect(c.col * TILE, c.row * TILE, TILE, TILE);
    }
    ctx.clip();

    // 1. Single continuous world-space repeating water texture (zero per-tile seams!)
    const pattern = ctx.createPattern(waterImg, 'repeat');
    const scrollX = (this.worldTime * 11) % TILE;
    const scrollY = (this.worldTime * 4 + Math.sin(this.worldTime * 1.2) * 2.2) % TILE;
    if (pattern) {
      ctx.save();
      ctx.translate(scrollX, scrollY);
      ctx.fillStyle = pattern;
      ctx.fillRect(-scrollX, -scrollY, worldW + TILE, worldH + TILE);
      ctx.restore();
    }

    // 2. Gentle continuous sunlit water ripples flowing smoothly across the whole lake
    const rippleShift = (this.worldTime * 18) % 64;
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.24)';
    ctx.lineWidth = 2;
    for (let ry = -32; ry < worldH + 32; ry += 22) {
      const waveOff = Math.sin(this.worldTime * 1.8 + ry * 0.08) * 6;
      ctx.beginPath();
      for (let rx = -64; rx < worldW + 64; rx += 24) {
        const wx = rx + rippleShift;
        const wy = ry + Math.sin((rx + this.worldTime * 24) * 0.06) * 2.5 + waveOff;
        if (rx === -64) ctx.moveTo(wx, wy);
        else ctx.lineTo(wx, wy);
      }
      ctx.stroke();
    }

    // 3. Organic shoreline banks & soft foam ONLY on outer edges bordering land (never between water tiles!)
    const isWater = (c: number, r: number) => map.tiles[r]?.[c] === 'water';
    const foamPulse = 0.25 + 0.12 * Math.sin(this.worldTime * 2.8);

    for (const { col, row } of waterCells) {
      const x = col * TILE;
      const y = row * TILE;
      const northLand = !isWater(col, row - 1);
      const southLand = !isWater(col, row + 1);
      const westLand = !isWater(col - 1, row);
      const eastLand = !isWater(col + 1, row);

      if (northLand) {
        ctx.fillStyle = map.isOutdoor ? '#785a3c' : '#475569';
        ctx.fillRect(x, y, TILE, 3);
        ctx.fillStyle = map.isOutdoor ? '#d6b87c' : '#cbd5e1';
        ctx.fillRect(x, y + 3, TILE, 3);
        ctx.fillStyle = `rgba(224, 242, 254, ${foamPulse + 0.15})`;
        ctx.fillRect(x, y + 6, TILE, 2);
      }
      if (southLand) {
        ctx.fillStyle = map.isOutdoor ? '#785a3c' : '#475569';
        ctx.fillRect(x, y + TILE - 3, TILE, 3);
        ctx.fillStyle = map.isOutdoor ? '#c8a668' : '#94a3b8';
        ctx.fillRect(x, y + TILE - 6, TILE, 3);
        ctx.fillStyle = `rgba(224, 242, 254, ${foamPulse + 0.1})`;
        ctx.fillRect(x, y + TILE - 8, TILE, 2);
      }
      if (westLand) {
        ctx.fillStyle = map.isOutdoor ? '#785a3c' : '#475569';
        ctx.fillRect(x, y, 3, TILE);
        ctx.fillStyle = map.isOutdoor ? '#d6b87c' : '#cbd5e1';
        ctx.fillRect(x + 3, y, 3, TILE);
        ctx.fillStyle = `rgba(224, 242, 254, ${foamPulse + 0.1})`;
        ctx.fillRect(x + 6, y, 2, TILE);
      }
      if (eastLand) {
        ctx.fillStyle = map.isOutdoor ? '#785a3c' : '#475569';
        ctx.fillRect(x + TILE - 3, y, 3, TILE);
        ctx.fillStyle = map.isOutdoor ? '#c8a668' : '#94a3b8';
        ctx.fillRect(x + TILE - 6, y, 3, TILE);
        ctx.fillStyle = `rgba(224, 242, 254, ${foamPulse + 0.1})`;
        ctx.fillRect(x + TILE - 8, y, 2, TILE);
      }
    }

    ctx.restore();
  }

  private drawGroundLayer(
    ctx: CanvasRenderingContext2D,
    map: StoryMapDef,
    tile: TileKind,
    x: number,
    y: number,
  ): void {
    // +0.45px overlap on opaque ground tiles prevents sub-pixel hairlines during smooth float camera motion!
    const sz = TILE + 0.45;
    if (map.isOutdoor) {
      if (tile === 'water') {
        return;
      }

      if (tile === 'path') {
        const pathImg = getStorySprite('tile_path');
        if (pathImg) ctx.drawImage(pathImg, x, y, sz, sz);
        return;
      }

      const grassImg = getStorySprite('tile_grass');
      if (grassImg) ctx.drawImage(grassImg, x, y, sz, sz);
      return;
    }

    if (tile === 'wall_in') {
      const wallImg = getStorySprite('tile_wall_in');
      if (wallImg) ctx.drawImage(wallImg, x, y, sz, sz);
      return;
    }

    const isStoneFloor =
      map.id === 'oaks_lab' || map.id === 'pewter_pokecenter' || map.id === 'pewter_gym';
    const floorId = isStoneFloor ? 'tile_floor_lab' : 'tile_floor_wood';
    const floorImg = getStorySprite(floorId);
    if (floorImg) ctx.drawImage(floorImg, x, y, sz, sz);
  }

  private drawGroundOverlay(
    ctx: CanvasRenderingContext2D,
    tile: TileKind,
    x: number,
    y: number,
    col: number,
    row: number,
  ): void {
    if (tile === 'flower') {
      const img = getStorySprite('prop_flower');
      if (!img) return;
      const sway = Math.sin(this.worldTime * 3.8 + col * 0.9) * 1.4;
      ctx.drawImage(img, x + sway, y, TILE, TILE);
      return;
    }

    if (tile === 'tall_grass') {
      const img = getStorySprite('prop_tall_grass');
      if (!img) return;
      const windSkew = Math.sin(this.worldTime * 3.8 + col * 0.75 + row * 0.5) * 0.1;
      const rustleSlot = Math.floor(this.worldTime / 2.8) % 6;
      const tileHash = (col * 7 + row * 13) % 6;
      const rustlePhase = (this.worldTime % 2.8) / 2.8;
      const isRustling = tileHash === rustleSlot && rustlePhase < 0.45;
      const shakeX = isRustling ? Math.sin(this.worldTime * 42) * 2.4 : 0;

      ctx.save();
      ctx.translate(x + TILE / 2 + shakeX, y + TILE);
      ctx.transform(1, 0, windSkew, 1, 0, 0);
      ctx.drawImage(img, -TILE / 2, -TILE, TILE, TILE);
      ctx.restore();
      return;
    }

    if (tile === 'rug_exit') {
      const img = getStorySprite('prop_rug_exit');
      if (img) ctx.drawImage(img, x, y, TILE, TILE);
      return;
    }

    if (tile === 'stairs_up' || tile === 'stairs_down') {
      const img = getStorySprite('prop_stairs');
      if (img) ctx.drawImage(img, x, y, TILE, TILE);
    }
  }

  private getNpcSpriteId(npcId: string): string {
    switch (npcId) {
      case 'prof_oak':
      case 'gym_blaine':
      case 'mr_fuji':
      case 'silph_president':
      case 'safari_warden':
        return 'npc_oak';
      case 'rival_blue':
      case 'champion_blue':
      case 'e4_lance':
        return 'npc_blue';
      case 'gym_brock':
      case 'gym_surge':
      case 'gym_koga':
      case 'gym_giovanni':
      case 'boss_giovanni_hideout':
      case 'boss_giovanni_silph':
      case 'e4_bruno':
      case 'trainer_mansion_burglar':
        return 'npc_brock';
      case 'mom':
        return 'npc_mom';
      case 'nurse_joy':
      case 'nurse_assistant':
      case 'nursery_nurse':
        return 'npc_nurse';
      case 'trainer_route2':
      case 'trainer_route3_lass':
      case 'trainer_victory_cool':
        return 'npc_trainer_female';
      case 'trainer_pallet_dancer':
        return 'npc_dancer';
      case 'trainer_route1_charming':
      case 'gym_erika':
      case 'e4_agatha':
        return 'npc_mrs_charming';
      case 'gym_misty':
      case 'e4_lorelei':
        return 'npc_misty';
      case 'gym_sabrina':
      case 'trainer_cerulean_psychic':
        return 'npc_psychic';
      case 'daisy':
        return 'npc_daisy';
      case 'pallet_girl':
      case 'pewter_girl':
        return 'npc_girl';
      case 'cerulean_swimmer':
      case 'trainer_cerulean_swimmer':
      case 'trainer_route21_swimmer':
      case 'trainer_ssanne_sailor':
        return 'npc_swimmer';
      case 'trainer_pallet_joey':
      case 'trainer_forest_sammy':
      case 'trainer_forest_rick':
        return 'npc_youngster';
      case 'trainer_pewter_hiker':
      case 'trainer_rocktunnel_hiker':
        return 'npc_hiker';
      case 'trainer_pewter_camper':
      case 'trainer_mtmoon_nerd':
      case 'trainer_rocktunnel_maniac':
      case 'trainer_route8_gambler':
        return 'npc_camper';
      default: {
        const lower = npcId.toLowerCase();
        if (lower.includes('nurse')) return 'npc_nurse';
        if (lower.includes('lass') || lower.includes('cool')) return 'npc_trainer_female';
        if (lower.includes('girl') || lower.includes('daisy')) return 'npc_girl';
        if (lower.includes('swimmer') || lower.includes('sailor') || lower.includes('captain')) return 'npc_swimmer';
        if (lower.includes('hiker')) return 'npc_hiker';
        if (lower.includes('rocket') || lower.includes('giovanni')) return 'npc_brock';
        if (lower.includes('psychic')) return 'npc_psychic';
        if (lower.includes('camper') || lower.includes('guide') || lower.includes('guard')) return 'npc_camper';
        if (lower.includes('boy') || lower.includes('youngster')) return 'npc_youngster';
        if (lower.includes('oak') || lower.includes('fuji') || lower.includes('president')) return 'npc_oak';
        return 'npc_aide';
      }
    }
  }

  /**
   * Renders authentic GBA Pokémon FireRed 3-direction character sprites (32×48 frames):
   * - For Red while moving: strictly alternates [left-front (0) -> legs-together (1) -> right-front (2) -> legs-together (1)]
   *   synchronized to each tile step!
   * - When stopped: rests cleanly in legs-together pose (col 1 of `npc_red_run` so transition into/out of walking is seamless!).
   */
  private drawCharacterSprite(
    ctx: CanvasRenderingContext2D,
    spriteId: string,
    x: number,
    y: number,
    facing: 'up' | 'down' | 'left' | 'right',
    moving: boolean,
  ): void {
    const dirIdx = facing === 'down' ? 0 : facing === 'up' ? 1 : 2;
    const flipX = facing === 'left';

    if (spriteId === 'npc_red') {
      const runImg = getStorySprite('npc_red_run');
      if (runImg) {
        const fw = Math.round(runImg.naturalWidth / 3);
        const fh = Math.round(runImg.naturalHeight / 3);
        let col = 1; // Default: both feet resting level!
        let bob = 0;
        if (moving && this.stepProgress >= 0.18 && this.stepProgress < 0.82) {
          col = this.stepParity === 0 ? 0 : 2; // 0 = left foot forward, 2 = right foot forward
          bob = facing === 'left' || facing === 'right' ? -0.8 : 0;
        }
        ctx.save();
        ctx.translate(x, y + bob);
        if (flipX) ctx.scale(-1, 1);
        ctx.imageSmoothingEnabled = false;
        // Anchor feet cleanly at the bottom of the 32×32 tile (+14px from tile center)
        ctx.drawImage(runImg, col * fw, dirIdx * fh, fw, fh, -16, 14 - fh, 32, fh);
        ctx.restore();
        return;
      }
    }

    const img = getStorySprite(spriteId);
    if (!img) return;

    const fw = Math.round(img.naturalWidth / 3);
    const fh = img.naturalHeight;

    ctx.save();
    ctx.translate(x, y);
    if (flipX) ctx.scale(-1, 1);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, dirIdx * fw, 0, fw, fh, -16, 14 - fh, 32, fh);
    ctx.restore();
  }

  private drawDialogBox(ctx: CanvasRenderingContext2D, width: number, height: number, text: string): void {
    const bx = 20;
    const bw = width - 40;
    const bh = 88;
    const by = height - bh - 14;

    ctx.save();
    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = '#1e3a8a';
    ctx.lineWidth = 4;
    ctx.fillRect(bx, by, bw, bh);
    ctx.strokeRect(bx, by, bw, bh);
    ctx.strokeStyle = '#93c5fd';
    ctx.lineWidth = 2;
    ctx.strokeRect(bx + 4, by + 4, bw - 8, bh - 8);

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'left';
    const words = text.split(' ');
    const lines: string[] = [];
    let cur = '';
    for (const word of words) {
      const test = cur ? `${cur} ${word}` : word;
      if (ctx.measureText(test).width > bw - 48) {
        lines.push(cur);
        cur = word;
      } else {
        cur = test;
      }
    }
    if (cur) lines.push(cur);

    lines.slice(0, 3).forEach((ln, idx) => {
      ctx.fillText(ln, bx + 20, by + 30 + idx * 22);
    });

    if (Math.floor(this.worldTime * 3) % 2 === 0) {
      ctx.fillStyle = '#ef4444';
      ctx.font = 'bold 14px sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText('▼', bx + bw - 16, by + bh - 14);
    }

    ctx.restore();
  }
}
