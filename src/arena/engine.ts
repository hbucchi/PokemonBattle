import { getMoveSpecialPattern, MOVES, MoveDef, MovePattern } from '../data/moves';
import { POKEMON_SPECIES, PokemonSpecies } from '../data/pokemon';
import { computePokemonScale } from '../data/scale';
import { calculateDamage, computeBattleStats, getBaseStats } from '../data/stats';
import { getTypeMultiplier, TYPE_COLORS } from '../data/types';
import { drawPixelFxFrame, getPixelFxDuration, PixelFxId, WorldVfxBurst } from '../sprites/pixelfxPlayer';
import { drawPokemonSprite, FighterAnimState, preloadPokemonSprites } from '../sprites/spriteRenderer';
import {
  drawAttackEffect,
  drawGroundDecal,
  drawTeleportWarpEffect,
  preloadVfxSprites,
} from '../sprites/vfxRenderer';
import { AI_PERSONALITIES, rollPersonalityForSpecies } from './aiPersonalities';
import { ARENA_CENTER, ARENAS, clampToRoundArena, getArenaSprite, preloadArenaSprites } from './arenas';
import { ArenaInput, VirtualButtonName } from './input';
import { arenaSfx } from './sfx';
import {
  BeamStruggleState,
  checkElementalReaction,
  DanmakuWaveState,
  DetonationMark,
  DomainExpansionState,
  DramaticFinishState,
  getDesperationLabel,
  getDomainName,
  getSignatureSuperForSpecies,
  GravityWellEntity,
  JudgementCutState,
  PinballBlitzState,
  RagingDemonState,
  SeismicSlamState,
  SuperCutInState,
  TimeStopState,
  TripleFinishState,
} from './superMechanics';
import {
  drawBeamStruggleWorld,
  drawDetonationMarks,
  drawDomainWorldOverlay,
  drawGravityWells,
  drawJudgementCuts,
  drawPinballBlitzTrail,
  drawSpiritBombChargeOrb,
  drawSuperScreenOverlays,
  drawTripleFinishWorld,
} from './superRenderer';
import {
  ActiveAttack,
  ArenaDef,
  ArenaObstacle,
  ArenaTrap,
  AttackTier,
  Fighter,
  FloatingText,
  GroundDecal,
  GroundDecalKind,
  HudSnapshot,
  MatchConfig,
  MatchResult,
  NinjaArtKind,
  Particle,
  ShadowClone,
  TeamMemberState,
  WarpEffect,
} from './types';

const BATTLE_LEVEL = 50;
// GBA Dragon Ball (Legacy of Goku II / Buu's Fury) pacing: deliberate, dodgeable & strategic
const DASH_DURATION = 0.2;
const DASH_SPEED_MULT = 2.45;
const SWITCH_COOLDOWN_SEC = 2.0;
const NINJA_ART_COOLDOWN_SEC = 10.0;
const NINJA_ART_MP_COST = 48;
const SPECIAL_OVERCHARGE_BONUS_SEC = 0.8;
const BEAM_EXTEND_SEC = 0.48;
const CONE_EXTEND_SEC = 0.36;

/**
 * Every special attack (slots 1..3) demands charging before it can fire:
 * weaker specials require ~2.0s, medium ~3.5-4.8s, and massive ultimates up to 7.0s.
 */
function getMoveRequiredChargeSec(move: MoveDef, slot: number): number {
  if (slot === 0) return 0;
  const powerT = Math.max(0, Math.min(1, (move.power - 35) / 105));
  const tierBonus =
    move.sizeTier === 'huge'
      ? 0.65
      : move.sizeTier === 'large'
        ? 0.3
        : move.sizeTier === 'small'
          ? -0.25
          : 0;
  const raw = 2.0 + powerT * 4.5 + tierBonus;
  return Number(Math.max(2.0, Math.min(7.0, raw)).toFixed(1));
}

/**
 * Attack power hierarchy (Tier 1 -> Tier 4):
 * Higher-tier attacks nullify/trump weaker opposing attacks on contact.
 * Same-tier attacks detonate in a dramatic mutual clash explosion!
 */
function getAttackTier(move: MoveDef, chargeMult = 1.0): AttackTier {
  const effPower = move.power * (chargeMult >= 1.2 ? 1.08 : 1.0);
  if (effPower >= 110 || move.sizeTier === 'huge') return 4;
  if (effPower >= 80 || move.sizeTier === 'large') return 3;
  if (effPower >= 55 || move.sizeTier === 'medium') return 2;
  return 1;
}

/** Mana spends noticeably on every attack so players & AI must manage energy strategically. */
function getEffectiveMoveMpCost(move: MoveDef, slot: number): number {
  if (slot === 0) {
    return move.mpCost > 0 ? Math.max(14, Math.round(move.mpCost * 1.4)) : 14;
  }
  return Math.round(Math.max(46, (move.mpCost || 22) * 2.45));
}

/**
 * Speed-scaled cooldowns:
 * - Physical attacks: 2s (ultra-fast speedsters) to 12s (slow heavyweights) based on Base Speed.
 * - Special / Power moves: 3.4s to 10.5s based on move cooldown & speed.
 */
function getEffectiveMoveCooldown(move: MoveDef, slot: number, species: PokemonSpecies): number {
  const spd = getBaseStats(species.dexNumber).speed;
  const speedT = Math.max(0, Math.min(1, (spd - 20) / 110)); // 0 = slow (<=20), 1 = ultra-fast (>=130)

  if (move.category === 'physical' || slot === 0) {
    const basePhys = 11.6 - speedT * 9.6; // 11.6s (slow) -> 2.0s (fast)
    const powerAdd = slot > 0 ? Math.min(1.4, (move.power / 100) * 1.2) : 0;
    return Number(Math.max(2.0, Math.min(12.0, basePhys + powerAdd)).toFixed(1));
  }
  const rawSpecial = (move.cooldown || 1.6) * 2.6 * (1.24 - speedT * 0.44);
  return Number(Math.max(3.4, Math.min(10.5, rawSpecial)).toFixed(1));
}

const TELEPORT_DASH_IDS = new Set([
  'abra',
  'kadabra',
  'alakazam',
  'mewtwo',
  'mew',
  'gastly',
  'haunter',
  'gengar',
  'mr_mime',
  'drowzee',
  'hypno',
  'slowbro',
  'pikachu',
  'raichu',
  'jolteon',
  'electrode',
  'zapdos',
  'aerodactyl',
  'dugtrio',
  'scyther',
  'starmie',
  'rapidash',
]);

function computePowerScale(dexNumber: number): { scale: number; tierLabel: string } {
  const b = getBaseStats(dexNumber);
  const bst = b.hp + b.attack + b.defense + b.spAttack + b.spDefense + b.speed;
  // Map BST 195..680 -> 0.62..1.48 so weak Pokemon fire minor attacks & titans unleash huge AoEs
  const t = Math.max(0, Math.min(1, (bst - 200) / 420));
  const scale = Number((0.62 + t * 0.84).toFixed(2));
  const tierLabel =
    bst >= 560 ? 'APEX' : bst >= 485 ? 'ELITE' : bst >= 390 ? 'STRONG' : bst >= 310 ? 'NIMBLE' : 'MINOR';
  return { scale, tierLabel };
}

function computeDashProfile(species: PokemonSpecies): {
  maxCharges: number;
  rechargeSec: number;
  canTeleport: boolean;
} {
  const spd = getBaseStats(species.dexNumber).speed;
  const canTeleport = TELEPORT_DASH_IDS.has(species.id) || spd >= 115;

  // Fast Pokemon dash up to 4x more often without rest!
  if (spd >= 120) return { maxCharges: 6, rechargeSec: 0.72, canTeleport };
  if (spd >= 95) return { maxCharges: 5, rechargeSec: 0.98, canTeleport };
  if (spd >= 75) return { maxCharges: 4, rechargeSec: 1.3, canTeleport };
  if (spd >= 55) return { maxCharges: 3, rechargeSec: 1.8, canTeleport };
  return { maxCharges: 2, rechargeSec: 2.6, canTeleport };
}

function pickNinjaArtForSpecies(species: PokemonSpecies): NinjaArtKind {
  const types = species.types;
  if (types.includes('psychic') || types.includes('ghost') || types.includes('fairy')) {
    return 'illusion';
  }
  // Shadow Clone ability is strictly reserved for super-fast Pokémon (Base Speed >= 100)!
  const spd = getBaseStats(species.dexNumber).speed;
  if (spd >= 100) {
    return 'clone';
  }
  return 'trap';
}

const FLIGHTLESS_FLYING_IDS = new Set(['doduo', 'dodrio']);

function isAirborneCapable(species: PokemonSpecies): boolean {
  if (FLIGHTLESS_FLYING_IDS.has(species.id)) return false;
  return (
    species.types.includes('flying') ||
    species.types.includes('ghost') ||
    species.id === 'mew' ||
    species.id === 'mewtwo' ||
    species.id === 'magnemite' ||
    species.id === 'magneton' ||
    species.id === 'koffing' ||
    species.id === 'weezing' ||
    species.id === 'beedrill' ||
    species.id === 'butterfree' ||
    species.id === 'venomoth' ||
    species.id === 'porygon'
  );
}

export interface ArenaEngineCallbacks {
  onHudUpdate: (hud: HudSnapshot) => void;
  onMatchEnd: (result: MatchResult, survivingPlayerTeam: TeamMemberState[]) => void;
}

export class ArenaEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private input: ArenaInput;
  private callbacks: ArenaEngineCallbacks;

  private config: MatchConfig;
  private arena: ArenaDef;
  private obstacles: ArenaObstacle[];

  private player: Fighter;
  private enemy: Fighter;
  private attacks: ActiveAttack[] = [];
  private clones: ShadowClone[] = [];
  private traps: ArenaTrap[] = [];
  private warps: WarpEffect[] = [];
  private decals: GroundDecal[] = [];
  private vfxBursts: WorldVfxBurst[] = [];
  private particles: Particle[] = [];
  private floatingTexts: FloatingText[] = [];
  private nextEntityId = 1;

  // All 20 Super Attack Mechanics live state
  private cutIn: SuperCutInState | null = null;
  private beamStruggle: BeamStruggleState | null = null;
  private ragingDemon: RagingDemonState | null = null;
  private dramaticFinish: DramaticFinishState | null = null;
  private domain: DomainExpansionState | null = null;
  private timeStop: TimeStopState | null = null;
  private gravityWells: GravityWellEntity[] = [];
  private judgementCuts: JudgementCutState[] = [];
  private seismicSlam: SeismicSlamState | null = null;
  private pinballBlitz: PinballBlitzState | null = null;
  private detonationMarks: DetonationMark[] = [];
  private danmakuWaves: DanmakuWaveState[] = [];
  private tripleFinish: TripleFinishState | null = null;

  private rafId = 0;
  private lastTimestamp = 0;
  private destroyed = false;
  private paused = false;
  private ended = false;

  private countdown = 1.8;
  private lastCountdownInt = 3;
  private elapsedSec = 0;
  private arenaAnimTime = 0;
  private hitstopTimer = 0;
  private shakeIntensity = 0;

  private camX = ARENA_CENTER.x;
  private camY = ARENA_CENTER.y;
  private camZoom = 1;
  private camPunchX = 0;
  private camPunchY = 0;
  private camZoomKick = 0;

  // Input buffer for responsive combat feel (150ms window)
  private inputBuffer: {
    kind: 'basic' | 'special' | 'direct' | 'dash';
    slot?: number;
    chargeMult?: number;
    timer: number;
  } | null = null;

  // Match stats
  private damageDealt = 0;
  private damageTaken = 0;
  private kosScored = 0;

  // Offscreen static arena cache (baked once, zero per-frame pattern/gradient/clip!)
  private arenaCacheCanvas: HTMLCanvasElement | null = null;
  private arenaCacheHasFloor = false;
  private arenaCacheSize = 0;

  // AI internal timers
  private aiDecisionTimer = 0;
  private aiStrafeSign = 1;
  private aiStrafeTimer = 0;
  private hudEmitTimer = 0;

  constructor(
    canvas: HTMLCanvasElement,
    config: MatchConfig,
    callbacks: ArenaEngineCallbacks,
    carryOverPlayerTeam?: TeamMemberState[],
  ) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('Could not initialize 2D canvas context');
    this.ctx = ctx;
    this.config = config;
    this.callbacks = callbacks;
    this.input = new ArenaInput(canvas);

    this.arena = ARENAS[config.arenaId];
    this.obstacles = this.arena.buildObstacles(ARENA_CENTER.x, ARENA_CENTER.y, this.arena.radius);

    const allTeamIds = [...config.playerTeamIds, ...config.enemyTeamIds];
    const matchTypes: string[] = [];
    for (const id of allTeamIds) {
      const sp = POKEMON_SPECIES[id];
      if (sp) matchTypes.push(...sp.types);
    }

    preloadArenaSprites();
    preloadVfxSprites(matchTypes);
    preloadPokemonSprites(allTeamIds);

    const playerTeam = carryOverPlayerTeam
      ? carryOverPlayerTeam.map((m) => this.prepareCarryOverMember(m))
      : config.playerTeamIds.map((id) => this.createTeamMember(id));
    const enemyTeam = config.enemyTeamIds.map((id) => this.createTeamMember(id));

    const firstAlivePlayer = Math.max(
      0,
      playerTeam.findIndex((m) => !m.fainted),
    );

    this.player = this.createFighter('player', playerTeam, firstAlivePlayer, ARENA_CENTER.x - 190, ARENA_CENTER.y, 1, 0);
    this.enemy = this.createFighter('enemy', enemyTeam, 0, ARENA_CENTER.x + 190, ARENA_CENTER.y, -1, 0);

    this.resizeCanvas();
    window.addEventListener('resize', this.handleResize);
    this.emitHud();
    this.lastTimestamp = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  private createTeamMember(speciesId: string): TeamMemberState {
    const species = POKEMON_SPECIES[speciesId] ?? POKEMON_SPECIES.pikachu;
    const stats = computeBattleStats(species.dexNumber, BATTLE_LEVEL, species.weightKg);
    return {
      species,
      stats,
      hp: stats.maxHp,
      maxHp: stats.maxHp,
      mp: stats.maxMp,
      maxMp: stats.maxMp,
      cooldowns: [0, 0, 0, 0],
      fainted: false,
      aiPersonality: rollPersonalityForSpecies(species),
    };
  }

  private prepareCarryOverMember(prev: TeamMemberState): TeamMemberState {
    const healedHp = prev.fainted
      ? 0
      : Math.min(prev.maxHp, Math.round(prev.hp + prev.maxHp * 0.4));
    return {
      ...prev,
      hp: healedHp,
      mp: prev.maxMp,
      cooldowns: [0, 0, 0, 0],
    };
  }

  private createFighter(
    side: 'player' | 'enemy',
    team: TeamMemberState[],
    activeIndex: number,
    x: number,
    y: number,
    facingX: number,
    facingY: number,
  ): Fighter {
    const active = team[activeIndex];
    const dash = computeDashProfile(active.species);
    const power = computePowerScale(active.species.dexNumber);
    return {
      side,
      team,
      activeIndex,
      selectedSpecialSlot: 1,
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
      animState: 'idle',
      animStateTime: 0,
      hurtTimer: 0,
      isMoving: false,
      isChargingEnergy: false,
      specialChargeTimer: 0,
      specialChargeSlot: null,
      specialChargeRequired: 0,
      specialAutoChannel: false,
      specialFullBurstDone: false,
      hitFlashTimer: 0,
      invulnTimer: 0.4,
      castTimer: 0,
      castDuration: 0,
      castMove: null,
      castDirX: facingX,
      castDirY: facingY,
      castFired: false,
      castChargeMult: 1,
      dashTimer: 0,
      dashDirX: facingX,
      dashDirY: facingY,
      dashCharges: dash.maxCharges,
      maxDashCharges: dash.maxCharges,
      dashRechargeTimer: 0,
      dashRechargeSec: dash.rechargeSec,
      canTeleportDash: dash.canTeleport,
      powerScale: power.scale,
      ninjaArt: pickNinjaArtForSpecies(active.species),
      ninjaArtCooldown: 0,
      confusedTimer: 0,
      snaredTimer: 0,
      switchCooldown: 0,
      superGauge: 35,
      awakenedTimer: 0,
      fatigueTimer: 0,
      witchParryTimer: 0,
      witchSlowTimer: 0,
      mirrorCoatTimer: 0,
      primedElement: null,
      primedTimer: 0,
      desperationActive: false,
      superPoseTimer: 0,
      afterimages: [],
    };
  }

  private syncFighterProfile(f: Fighter): void {
    const sp = this.getActiveMember(f).species;
    const dash = computeDashProfile(sp);
    const power = computePowerScale(sp.dexNumber);
    f.maxDashCharges = dash.maxCharges;
    f.dashCharges = Math.min(f.dashCharges, dash.maxCharges);
    f.dashRechargeSec = dash.rechargeSec;
    f.canTeleportDash = dash.canTeleport;
    f.powerScale = power.scale;
    f.ninjaArt = pickNinjaArtForSpecies(sp);
  }

  private handleResize = (): void => {
    this.resizeCanvas();
  };

  private resizeCanvas(): void {
    const parent = this.canvas.parentElement;
    const width = parent ? parent.clientWidth : window.innerWidth;
    const height = parent ? parent.clientHeight : window.innerHeight;
    const maxDpr = width <= 900 ? 1.25 : 1.5;
    const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    this.canvas.width = Math.max(1, Math.floor(width * dpr));
    this.canvas.height = Math.max(1, Math.floor(height * dpr));
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
    this.emitHud();
  }

  public togglePause(): void {
    if (this.ended) return;
    this.paused = !this.paused;
    this.emitHud();
  }

  public setThumbstick(x: number, y: number): void {
    this.input.setThumbstick(x, y);
  }

  public setVirtualButton(btn: VirtualButtonName, down: boolean): void {
    this.input.setVirtualButton(btn, down);
  }

  public selectSpecialMove(slot: number): void {
    this.input.selectSpecialMove(slot);
  }

  public triggerMove(slot: number): void {
    this.input.triggerMove(slot);
  }

  public triggerDash(): void {
    this.input.triggerDash();
  }

  public triggerSwitch(slot: number): void {
    this.input.triggerSwitch(slot);
  }

  public destroy(): void {
    this.destroyed = true;
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.handleResize);
    this.input.destroy();
  }

  private loop = (timestamp: number): void => {
    if (this.destroyed) return;
    const rawDt = (timestamp - this.lastTimestamp) / 1000;
    this.lastTimestamp = timestamp;
    const dt = Math.min(0.05, Math.max(0.001, rawDt));

    const inp = this.input.consume();
    if (inp.pause && !this.ended) {
      this.paused = !this.paused;
      this.emitHud();
    }

    if (!this.paused && !this.ended) {
      this.update(dt, inp);
      this.render();
    } else if (this.ended) {
      this.render();
    }

    this.rafId = requestAnimationFrame(this.loop);
  };

  private getActiveMember(f: Fighter): TeamMemberState {
    return f.team[f.activeIndex];
  }

  private getMoveDef(species: PokemonSpecies, slot: number): MoveDef {
    const id = species.moves[slot] ?? species.moves[0];
    return MOVES[id] ?? MOVES.tackle;
  }

  private update(dt: number, inp: ReturnType<ArenaInput['consume']>): void {
    this.arenaAnimTime += dt;

    // #4 Dramatic Finish slow-mo KO spectacle before match result modal!
    if (this.dramaticFinish) {
      this.dramaticFinish.elapsed += dt;
      const slowDt = dt * 0.16;
      this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 10);
      this.camX += (this.dramaticFinish.impactX - this.camX) * Math.min(1, dt * 7);
      this.camY += (this.dramaticFinish.impactY - this.camY) * Math.min(1, dt * 7);
      this.camZoom += (1.35 - this.camZoom) * Math.min(1, dt * 6);
      this.updateVfxBursts(dt * 0.55);
      this.updateParticles(slowDt);
      this.updateFloatingTexts(slowDt);
      if (this.dramaticFinish.elapsed >= this.dramaticFinish.duration) {
        const winner = this.dramaticFinish.winner;
        this.dramaticFinish = null;
        this.finishMatch(winner);
      }
      return;
    }

    // #1 Super Flash Freeze + Anime Cut-In pause
    if (this.cutIn) {
      this.cutIn.elapsed += dt;
      this.updateParticles(dt * 0.15);
      if (this.cutIn.elapsed >= this.cutIn.duration) {
        this.cutIn = null;
      }
      return;
    }

    // #2 Interactive Beam Struggle Tug-of-War!
    if (this.beamStruggle) {
      this.updateBeamStruggle(dt, inp);
      this.updateParticles(dt);
      this.updateVfxBursts(dt);
      this.updateFloatingTexts(dt);
      this.updateCamera(dt);
      return;
    }

    // #3 Raging Demon "Lights Out" blackout hit flurry
    if (this.ragingDemon && this.ragingDemon.phase === 'blackout') {
      this.updateRagingDemon(dt);
      this.updateParticles(dt);
      this.updateFloatingTexts(dt);
      return;
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 24);
      this.updateParticles(dt * 0.35);
      return;
    }

    // Intro countdown
    if (this.countdown > 0) {
      this.countdown -= dt;
      const secInt = Math.ceil(this.countdown);
      if (secInt < this.lastCountdownInt && secInt > 0) {
        this.lastCountdownInt = secInt;
        arenaSfx.countdownTick(false);
      }
      if (this.countdown <= 0) {
        this.countdown = 0;
        arenaSfx.countdownTick(true);
        this.spawnFloatingText(ARENA_CENTER.x, ARENA_CENTER.y - 30, 'FIGHT!', '#fde047', 1.7);
      }
      this.updateCamera(dt);
      this.updateParticles(dt);
      this.updateFloatingTexts(dt);
      this.hudEmitTimer += dt;
      if (this.hudEmitTimer >= 0.08) {
        this.hudEmitTimer = 0;
        this.emitHud();
      }
      return;
    }

    this.elapsedSec += dt;
    this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 28);
    this.camPunchX *= Math.exp(-14 * dt);
    this.camPunchY *= Math.exp(-14 * dt);
    this.camZoomKick *= Math.exp(-9 * dt);

    // #6 Time Stop + #13 Witch Time per-fighter time scaling!
    const playerFrozen = this.timeStop !== null && this.timeStop.owner !== 'player';
    const enemyFrozen = this.timeStop !== null && this.timeStop.owner !== 'enemy';
    const playerDt = playerFrozen ? 0 : this.player.witchSlowTimer > 0 ? dt * 0.28 : dt;
    const enemyDt = enemyFrozen ? 0 : this.enemy.witchSlowTimer > 0 ? dt * 0.28 : dt;

    if (playerDt > 0) this.updateFighterTimers(this.player, playerDt);
    else this.player.witchSlowTimer = Math.max(0, this.player.witchSlowTimer - dt);
    if (enemyDt > 0) this.updateFighterTimers(this.enemy, enemyDt);
    else this.enemy.witchSlowTimer = Math.max(0, this.enemy.witchSlowTimer - dt);

    if (playerDt > 0) this.handlePlayerInput(playerDt, inp);
    if (enemyDt > 0) this.updateEnemyAi(enemyDt);

    if (playerDt > 0) this.integrateFighter(this.player, playerDt);
    if (enemyDt > 0) this.integrateFighter(this.enemy, enemyDt);
    if (!this.seismicSlam) this.resolveFighterSeparation();

    if (playerDt > 0) this.updateFighterAnimState(this.player, playerDt);
    if (enemyDt > 0) this.updateFighterAnimState(this.enemy, enemyDt);

    this.updateSuperMechanics(dt);
    this.updateAttacks(dt);
    this.updateClones(dt);
    this.updateTraps(dt);
    this.updateWarps(dt);
    this.updateDecals(dt);
    this.updateVfxBursts(dt);
    this.updateParticles(dt);
    this.updateFloatingTexts(dt);
    this.updateCamera(dt);

    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= 0.1) {
      this.hudEmitTimer = 0;
      this.emitHud();
    }
  }

  private updateFighterAnimState(f: Fighter, dt: number): void {
    const member = this.getActiveMember(f);
    let nextState: FighterAnimState = 'idle';
    if (member.fainted || member.hp <= 0) {
      nextState = 'faint';
    } else if (f.hurtTimer > 0) {
      nextState = 'hurt';
    } else if (f.superPoseTimer > 0) {
      nextState = 'super';
    } else if (f.dashTimer > 0) {
      nextState = 'dash';
    } else if (f.castTimer > 0 && f.castMove) {
      nextState =
        f.castMove.archetype === 'melee' || f.castMove.archetype === 'dash' ? 'attack' : 'cast';
    } else if (f.isChargingEnergy || f.specialChargeTimer > 0.14) {
      nextState = 'charge';
    } else if (f.isMoving) {
      nextState = 'walk';
    }

    if (nextState !== f.animState) {
      f.animState = nextState;
      f.animStateTime = 0;
    } else {
      f.animStateTime += dt;
    }
  }

  private updateDecals(dt: number): void {
    for (let i = this.decals.length - 1; i >= 0; i--) {
      this.decals[i].life -= dt;
      if (this.decals[i].life <= 0) {
        this.decals.splice(i, 1);
      }
    }
  }

  private updateVfxBursts(dt: number): void {
    for (let i = this.vfxBursts.length - 1; i >= 0; i--) {
      this.vfxBursts[i].elapsed += dt;
      if (this.vfxBursts[i].elapsed >= this.vfxBursts[i].duration) {
        this.vfxBursts.splice(i, 1);
      }
    }
  }

  private spawnVfxBurst(
    fxId: PixelFxId,
    x: number,
    y: number,
    scale = 1,
    angle = 0,
    additive = false,
  ): void {
    this.vfxBursts.push({
      fxId,
      x,
      y,
      angle,
      scale,
      elapsed: 0,
      duration: getPixelFxDuration(fxId, 0.8),
      additive,
    });
  }

  private updateFighterTimers(f: Fighter, dt: number): void {
    const member = this.getActiveMember(f);
    f.animTime += dt;
    f.hitFlashTimer = Math.max(0, f.hitFlashTimer - dt);
    f.hurtTimer = Math.max(0, f.hurtTimer - dt);
    f.invulnTimer = Math.max(0, f.invulnTimer - dt);
    f.switchCooldown = Math.max(0, f.switchCooldown - dt);
    f.ninjaArtCooldown = Math.max(0, f.ninjaArtCooldown - dt);
    f.confusedTimer = Math.max(0, f.confusedTimer - dt);
    f.snaredTimer = Math.max(0, f.snaredTimer - dt);
    f.witchParryTimer = Math.max(0, f.witchParryTimer - dt);
    f.witchSlowTimer = Math.max(0, f.witchSlowTimer - dt);
    f.mirrorCoatTimer = Math.max(0, f.mirrorCoatTimer - dt);
    f.superPoseTimer = Math.max(0, f.superPoseTimer - dt);

    if (f.primedTimer > 0) {
      f.primedTimer = Math.max(0, f.primedTimer - dt);
      if (f.primedTimer <= 0) f.primedElement = null;
    }

    // #17 Synergy Burst Awakening -> 2s fatigue when it ends
    if (f.awakenedTimer > 0) {
      f.awakenedTimer = Math.max(0, f.awakenedTimer - dt);
      if (f.awakenedTimer <= 0) {
        f.fatigueTimer = 2.0;
        this.spawnFloatingText(f.x, f.y - 36, 'FATIGUED', '#94a3b8', 0.85);
      }
    } else if (f.fatigueTimer > 0) {
      f.fatigueTimer = Math.max(0, f.fatigueTimer - dt);
    }

    // #20 Desperation / Comeback Aura (<30% HP -> Blaze / Torrent / Overgrow / Overdrive!)
    const hpRatio = member.hp / Math.max(1, member.maxHp);
    const shouldDesp = !member.fainted && hpRatio > 0 && hpRatio <= 0.3;
    if (shouldDesp && !f.desperationActive) {
      f.desperationActive = true;
      const lbl = getDesperationLabel(member.species.types[0]);
      this.spawnShockRing(f.x, f.y, '#ef4444', 12, 68, 0.34);
      this.spawnFloatingText(f.x, f.y - 50, lbl, '#f87171', 1.35);
      this.addSuperGauge(f, 20);
    } else if (!shouldDesp) {
      f.desperationActive = false;
    }

    // Passive + active charging Super Gauge trickle
    if (f.isChargingEnergy) {
      this.addSuperGauge(f, 6.5 * dt);
    } else {
      this.addSuperGauge(f, 1.4 * dt);
    }

    // Strategic energy regen (Domain boosts owner's MP regen; fatigue slows it)
    const inOwnDomain = this.domain?.owner === f.side;
    for (let i = 0; i < f.team.length; i++) {
      const m = f.team[i];
      if (m.fainted) continue;
      const isAct = i === f.activeIndex;
      let regenRate = isAct ? (f.isChargingEnergy ? 32 : 4.2) : 3.0;
      if (isAct && inOwnDomain) regenRate *= 1.4;
      if (isAct && f.fatigueTimer > 0) regenRate *= 0.45;
      m.mp = Math.min(m.maxMp, m.mp + regenRate * dt);
      for (let c = 0; c < 4; c++) {
        m.cooldowns[c] = Math.max(0, m.cooldowns[c] - dt * m.stats.cooldownRecoveryRate);
      }
    }

    // Energy charge aura particles (additive sparks & wisps)
    if (f.isChargingEnergy && Math.random() < 0.65) {
      const a = Math.random() * Math.PI * 2;
      const r = 24 + Math.random() * 18;
      this.particles.push({
        x: f.x + Math.cos(a) * r,
        y: f.y + Math.sin(a) * r * 0.6,
        vx: -Math.cos(a) * 52,
        vy: -55 - Math.random() * 45,
        size: 2.5 + Math.random() * 3,
        color: TYPE_COLORS[member.species.types[0]] ?? '#38bdf8',
        alpha: 0.95,
        life: 0.28,
        maxLife: 0.28,
        kind: Math.random() < 0.55 ? 'spark' : 'orb',
        additive: true,
      });
    }

    // Speed-scaled dash charge recovery (up to 4x faster for fast Pokemon!)
    if (f.dashCharges < f.maxDashCharges) {
      f.dashRechargeTimer += dt;
      if (f.dashRechargeTimer >= f.dashRechargeSec) {
        f.dashRechargeTimer -= f.dashRechargeSec;
        f.dashCharges++;
      }
    } else {
      f.dashRechargeTimer = 0;
    }

    // Dash timer & afterimages
    if (f.dashTimer > 0) {
      f.dashTimer = Math.max(0, f.dashTimer - dt);
      if (Math.random() < 0.78) {
        f.afterimages.push({
          x: f.x,
          y: f.y,
          alpha: 0.5,
          facingX: f.facingX,
          facingY: f.facingY,
          animState: f.animState,
          animStateTime: f.animStateTime,
        });
      }
    }
    for (let i = f.afterimages.length - 1; i >= 0; i--) {
      f.afterimages[i].alpha -= dt * 2.7;
      if (f.afterimages[i].alpha <= 0) f.afterimages.splice(i, 1);
    }

    // Cast timer (windup -> active -> recovery)
    if (f.castTimer > 0 && f.castMove) {
      f.castTimer -= dt;
      const windup = Math.min(0.14, f.castMove.castTime * 0.48);
      if (!f.castFired && f.castDuration - f.castTimer >= windup) {
        f.castFired = true;
        this.spawnMoveAttack(f, f.castMove, f.castDirX, f.castDirY, f.castChargeMult);
      }
      if (f.castTimer <= 0) {
        f.castTimer = 0;
        f.castMove = null;
      }
    }

    // Jump / Fly physics: only flying/levitating Pokémon stay mid-air; grounded Pokémon drop fast!
    if (f.z > 0 || f.vz !== 0) {
      f.z += f.vz * dt;
      const canFly = isAirborneCapable(member.species);
      const grav = canFly ? 340 : 1180;
      f.vz -= grav * dt;
      if (f.z <= 0) {
        f.z = 0;
        f.vz = 0;
      }
    }
  }

  private screenToWorld(sx: number, sy: number): { x: number; y: number } {
    const viewW = this.canvas.clientWidth || 800;
    const viewH = this.canvas.clientHeight || 500;
    return {
      x: (sx - viewW / 2) / this.camZoom + this.camX,
      y: (sy - viewH / 2) / this.camZoom + this.camY,
    };
  }

  private handlePlayerInput(dt: number, inp: ReturnType<ArenaInput['consume']>): void {
    const f = this.player;
    const member = this.getActiveMember(f);

    if (inp.selectSpecialSlot !== null) {
      f.selectedSpecialSlot = inp.selectSpecialSlot;
    }

    // 3v3 Switching
    if (f.team.length > 1 && f.switchCooldown <= 0) {
      if (inp.switchSlot !== null && inp.switchSlot !== f.activeIndex) {
        this.trySwitchMember(f, inp.switchSlot);
      } else if (inp.switchNext) {
        const nextIdx = this.findNextAliveIndex(f, 1);
        if (nextIdx !== -1) this.trySwitchMember(f, nextIdx);
      } else if (inp.switchPrev) {
        const prevIdx = this.findNextAliveIndex(f, -1);
        if (prevIdx !== -1) this.trySwitchMember(f, prevIdx);
      }
    }

    // Charge Energy (CHG [U / Shift])
    f.isChargingEnergy = inp.chargeHeld && f.castTimer <= 0 && f.dashTimer <= 0;

    // Aim direction
    let aimX = f.facingX;
    let aimY = f.facingY;
    if (inp.mouseActive) {
      const worldMouse = this.screenToWorld(inp.mouseScreenX, inp.mouseScreenY);
      const dx = worldMouse.x - f.x;
      const dy = worldMouse.y - f.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 6) {
        aimX = dx / dist;
        aimY = dy / dist;
      }
    } else {
      const edx = this.enemy.x - f.x;
      const edy = this.enemy.y - f.y;
      const edist = Math.hypot(edx, edy);
      if (edist > 1) {
        aimX = edx / edist;
        aimY = edy / edist;
      } else if (inp.moveX !== 0 || inp.moveY !== 0) {
        aimX = inp.moveX;
        aimY = inp.moveY;
      }
    }

    // Confusion wobble (Genjutsu!)
    if (f.confusedTimer > 0) {
      const wobble = Math.sin(this.arenaAnimTime * 9) * 0.35;
      const c = Math.cos(wobble);
      const s = Math.sin(wobble);
      const wx = aimX * c - aimY * s;
      const wy = aimX * s + aimY * c;
      aimX = wx;
      aimY = wy;
    }

    // Movement (GBA Dragon Ball Legacy of Goku II / Buu's Fury pacing — weighty & deliberate)
    if (f.dashTimer <= 0) {
      let speedMult = 0.96;
      if (f.isChargingEnergy) speedMult = 0.2;
      else if (f.castTimer > 0) speedMult = 0.36;
      else if (f.specialChargeTimer > 0) speedMult = 0.56;
      if (f.awakenedTimer > 0) speedMult *= 1.25;
      if (this.domain?.owner === f.side) speedMult *= 1.18;
      if (f.snaredTimer > 0) speedMult *= 0.45;
      if (f.confusedTimer > 0) speedMult *= 0.78;

      const speed = member.stats.moveSpeed * speedMult;
      f.vx = inp.moveX * speed;
      f.vy = inp.moveY * speed;
      f.isMoving = Math.abs(inp.moveX) > 0.05 || Math.abs(inp.moveY) > 0.05;
      if (f.castTimer <= 0) {
        f.facingX = aimX;
        f.facingY = aimY;
      } else {
        // #9 Steerable Beams: smoothly update facing even while beaming!
        f.facingX = aimX;
        f.facingY = aimY;
      }
    }

    // Jump / Fly (JMP [K / Space]) — only flying/levitating Pokémon stay mid-air!
    const canFly = isAirborneCapable(member.species);
    if (inp.jumpPressed && f.z <= 1) {
      f.vz = canFly ? 240 : 225;
      arenaSfx.dash();
    } else if (inp.jumpHeld && f.z > 6 && canFly && f.vz < 28) {
      // Smooth mid-air hover/glide exclusively for flying/levitating Pokémon
      f.vz += 320 * dt;
    }

    // Decay input buffer
    if (this.inputBuffer) {
      this.inputBuffer.timer -= dt;
      if (this.inputBuffer.timer <= 0) this.inputBuffer = null;
    }

    // Dash / Teleport-Dash (DSH [I / F]) — supports Dash-Cancel out of cast recovery!
    const canDashNow = f.dashTimer <= 0 && f.dashCharges > 0 && (f.castTimer <= 0 || f.castFired);
    if (inp.dashPressed) {
      if (canDashNow) {
        if (f.castTimer > 0 && f.castFired) {
          f.castTimer = 0;
          f.castMove = null;
        }
        const dx = inp.moveX !== 0 || inp.moveY !== 0 ? inp.moveX : aimX;
        const dy = inp.moveX !== 0 || inp.moveY !== 0 ? inp.moveY : aimY;
        this.performDash(f, dx, dy);
        this.inputBuffer = null;
      } else {
        this.inputBuffer = { kind: 'dash', timer: 0.15 };
      }
    } else if (this.inputBuffer?.kind === 'dash' && canDashNow) {
      if (f.castTimer > 0 && f.castFired) {
        f.castTimer = 0;
        f.castMove = null;
      }
      const dx = inp.moveX !== 0 || inp.moveY !== 0 ? inp.moveX : aimX;
      const dy = inp.moveX !== 0 || inp.moveY !== 0 ? inp.moveY : aimY;
      this.performDash(f, dx, dy);
      this.inputBuffer = null;
    }

    // Naruto Ninja Art (ART [O])
    if (inp.ninjaArtPressed) {
      this.tryUseNinjaArt(f, aimX, aimY);
    }

    // #18 3v3 Combined Team-Up Super (TEAM [T])
    if (inp.tripleFinishPressed) {
      if (this.tryTriggerTripleFinish(f, aimX, aimY)) return;
    }

    // Signature Super Ultimate (ULT [R / V])
    if (inp.ultimatePressed) {
      if (this.tryTriggerSignatureSuper(f, aimX, aimY)) return;
    }

    // Direct cast (1 = basic instant, 2/3/4 or clicking a special move chip = start 2-7s channel charge!)
    if (inp.directCastSlot !== null) {
      if (inp.directCastSlot === 0) {
        this.resetSpecialCharge(f);
        if (f.castTimer <= 0) {
          this.tryCastMove(f, 0, aimX, aimY, 1.0);
          this.inputBuffer = null;
          return;
        }
        this.inputBuffer = { kind: 'direct', slot: 0, timer: 0.15 };
      } else {
        f.selectedSpecialSlot = inp.directCastSlot;
        if (f.castTimer <= 0 && f.dashTimer <= 0) {
          this.beginSpecialCharge(f, inp.directCastSlot, true);
        }
      }
    }

    // Basic Attack (ATK [H / Z / LMB]) — cancels any in-progress special charge
    if (inp.basicPressed) {
      this.resetSpecialCharge(f);
      if (f.castTimer <= 0) {
        this.tryCastMove(f, 0, aimX, aimY, 1.0);
        this.inputBuffer = null;
      } else {
        this.inputBuffer = { kind: 'basic', timer: 0.15 };
      }
    }

    // Required 2s-7s Special Attack Charging (Hold SPC [J / L / X / RMB] OR auto-channel from [2]/[3]/[4])
    if (inp.specialHeld && f.castTimer <= 0 && f.dashTimer <= 0) {
      if (f.specialChargeSlot === null || f.specialChargeSlot !== f.selectedSpecialSlot) {
        this.beginSpecialCharge(f, f.selectedSpecialSlot, false);
      } else {
        f.specialAutoChannel = false;
      }
    }

    if (f.specialChargeSlot !== null && f.castTimer <= 0 && f.dashTimer <= 0) {
      const slot = f.specialChargeSlot;
      const mv = this.getMoveDef(member.species, slot);
      const mpCost = getEffectiveMoveMpCost(mv, slot);
      if (member.cooldowns[slot] > 0 || member.mp < mpCost) {
        this.resetSpecialCharge(f);
      } else if (f.specialAutoChannel || inp.specialHeld) {
        const req = Math.max(2.0, f.specialChargeRequired);
        // #17 Awakening (2.0x charge speed) & #20 Desperation (1.4x charge speed)
        const chargeSpeedMult = (f.awakenedTimer > 0 ? 2.0 : 1.0) * (f.desperationActive ? 1.4 : 1.0);
        f.specialChargeTimer = Math.min(req + SPECIAL_OVERCHARGE_BONUS_SEC, f.specialChargeTimer + dt * chargeSpeedMult);

        if (f.specialChargeTimer >= req && !f.specialFullBurstDone) {
          f.specialFullBurstDone = true;
          arenaSfx.chargeReady();
          this.spawnShockRing(f.x, f.y, mv.coreColor, 14, 62, 0.28);
          this.spawnBurst(f.x, f.y, '#fef08a', 12, 185, 'spark');
          this.spawnFloatingText(f.x, f.y - 44, 'CHARGED!', '#fde047', 1.1);
          if (f.specialAutoChannel) {
            this.resetSpecialCharge(f);
            this.tryCastMove(f, slot, aimX, aimY, 1.15);
            this.inputBuffer = null;
          }
        }

        if (f.specialChargeSlot !== null && f.specialChargeTimer > 0.12 && Math.random() < 0.55) {
          this.particles.push({
            x: f.x + (Math.random() - 0.5) * 34,
            y: f.y + (Math.random() - 0.5) * 26,
            vx: (Math.random() - 0.5) * 45,
            vy: -42 - Math.random() * 32,
            size: 3 + Math.random() * 2.5,
            color: mv.color,
            alpha: 0.95,
            life: 0.24,
            maxLife: 0.24,
            kind: Math.random() < 0.5 ? 'spark' : 'orb',
            additive: true,
          });
        }
      } else if (inp.specialReleased) {
        const req = Math.max(2.0, f.specialChargeRequired);
        if (f.specialChargeTimer >= req) {
          const overRatio = Math.min(1, (f.specialChargeTimer - req) / SPECIAL_OVERCHARGE_BONUS_SEC);
          const chargeMult = 1.15 + overRatio * 0.25;
          this.resetSpecialCharge(f);
          this.tryCastMove(f, slot, aimX, aimY, chargeMult);
          this.inputBuffer = null;
        } else {
          if (f.specialChargeTimer > 0.18) {
            this.spawnFloatingText(f.x, f.y - 38, `NEED ${req.toFixed(1)}s CHG!`, '#fbbf24', 0.95);
          }
          this.resetSpecialCharge(f);
        }
      } else {
        this.resetSpecialCharge(f);
      }
    } else if (!inp.specialHeld && !f.specialAutoChannel) {
      this.resetSpecialCharge(f);
    }

    // Flush buffered basic attack as soon as recovery ends
    if (f.castTimer <= 0 && this.inputBuffer) {
      const buf = this.inputBuffer;
      if (buf.kind === 'basic' || (buf.kind === 'direct' && buf.slot === 0)) {
        this.tryCastMove(f, 0, aimX, aimY, 1.0);
        this.inputBuffer = null;
      }
    }
  }

  private resetSpecialCharge(f: Fighter): void {
    f.specialChargeTimer = 0;
    f.specialChargeSlot = null;
    f.specialChargeRequired = 0;
    f.specialAutoChannel = false;
    f.specialFullBurstDone = false;
  }

  private beginSpecialCharge(f: Fighter, slot: number, autoChannel: boolean): boolean {
    const member = this.getActiveMember(f);
    if (member.fainted || slot <= 0) return false;
    const move = this.getMoveDef(member.species, slot);
    if (member.cooldowns[slot] > 0) {
      if (f.side === 'player') {
        this.spawnFloatingText(f.x, f.y - 34, `CD ${member.cooldowns[slot].toFixed(1)}s`, '#94a3b8', 0.85);
      }
      return false;
    }
    const mpCost = getEffectiveMoveMpCost(move, slot);
    if (member.mp < mpCost) {
      if (f.side === 'player') {
        this.spawnFloatingText(f.x, f.y - 34, 'LOW MANA', '#94a3b8', 0.85);
      }
      return false;
    }
    if (f.specialChargeSlot === slot) {
      f.specialAutoChannel = autoChannel;
      return true;
    }
    const req = getMoveRequiredChargeSec(move, slot);
    f.specialChargeSlot = slot;
    f.specialChargeRequired = req;
    f.specialChargeTimer = 0;
    f.specialAutoChannel = autoChannel;
    f.specialFullBurstDone = false;
    return true;
  }

  private updateEnemyAi(dt: number): void {
    const ai = this.enemy;
    const target = this.player;
    const aiMember = this.getActiveMember(ai);
    const targetMember = this.getActiveMember(target);
    const profile = AI_PERSONALITIES[aiMember.aiPersonality] ?? AI_PERSONALITIES.tactician;

    // Naruto Shadow Clones & Illusions can distract the Enemy AI!
    let targetX = target.x;
    let targetY = target.y;
    const decoyClones = this.clones.filter((c) => c.owner === 'player');
    if (decoyClones.length > 0 && (ai.confusedTimer > 0 || Math.sin(this.arenaAnimTime * 1.3) > 0.2)) {
      const c = decoyClones[0];
      targetX = c.x;
      targetY = c.y;
    }

    const dx = targetX - ai.x;
    const dy = targetY - ai.y;
    const dist = Math.max(1, Math.hypot(dx, dy));
    let dirX = dx / dist;
    let dirY = dy / dist;

    if (ai.confusedTimer > 0) {
      const wobble = Math.sin(this.arenaAnimTime * 8) * 0.55;
      const cos = Math.cos(wobble);
      const sin = Math.sin(wobble);
      const nx = dirX * cos - dirY * sin;
      const ny = dirX * sin + dirY * cos;
      dirX = nx;
      dirY = ny;
    }

    ai.facingX = dirX;
    ai.facingY = dirY;

    this.aiStrafeTimer -= dt;
    if (this.aiStrafeTimer <= 0) {
      this.aiStrafeTimer = 0.75 + Math.random() * 1.1;
      this.aiStrafeSign = Math.random() < 0.5 ? -1 : 1;
    }

    // 1. Personality-aware evasion & Counter-reactivity!
    let counterOpportunity = false;
    if (profile.counterReactive && target.castTimer > 0 && !target.castFired && dist < 290) {
      counterOpportunity = true;
      if (ai.dashTimer <= 0 && ai.dashCharges > 0 && Math.random() < profile.dodgeChance * 0.35) {
        this.performDash(ai, -dirY * this.aiStrafeSign, dirX * this.aiStrafeSign);
        this.aiDecisionTimer = Math.min(this.aiDecisionTimer, 0.14);
      }
    }

    if (ai.dashTimer <= 0 && ai.dashCharges > 0) {
      for (const atk of this.attacks) {
        if (atk.owner !== 'player') continue;
        const adx = ai.x - atk.x;
        const ady = ai.y - atk.y;
        const adist = Math.hypot(adx, ady);
        if ((atk.pattern === 'sky_drop' || atk.pattern === 'area_eruption') && adist < atk.radius + 30) {
          this.performDash(ai, adx || 1, ady || 0);
          if (profile.counterReactive) this.aiDecisionTimer = Math.min(this.aiDecisionTimer, 0.16);
          break;
        }
        if (adist < 135 && (atk.vx !== 0 || atk.vy !== 0)) {
          const dot = (adx * atk.dirX + ady * atk.dirY) / Math.max(1, adist);
          if (dot > 0.7 && Math.random() < profile.dodgeChance * 0.38) {
            this.performDash(ai, -atk.dirY * this.aiStrafeSign, atk.dirX * this.aiStrafeSign);
            if (profile.counterReactive) this.aiDecisionTimer = Math.min(this.aiDecisionTimer, 0.16);
            break;
          }
        }
      }
    }

    // 2. Strategic Energy Charging (Magical / Defensive / Tactician actively charge EN when safe!)
    const safeChargeDist = profile.id === 'arcane' || profile.id === 'defensive' ? 185 : 225;
    ai.isChargingEnergy =
      aiMember.mp < profile.chargeMpThreshold &&
      dist > safeChargeDist &&
      ai.castTimer <= 0 &&
      ai.dashTimer <= 0;

    const moves = [0, 1, 2, 3].map((i) => this.getMoveDef(aiMember.species, i));
    const hasRanged = moves.some((m) => m.archetype !== 'melee' && m.archetype !== 'dash');

    // Ambusher alternates between wide flanking orbit (2.6s) and sudden close-range burst dive (1.8s)
    const ambushDive = profile.hitAndRun && this.arenaAnimTime % 4.4 > 2.6;
    let desiredDist = ambushDive ? 74 : profile.desiredDist;
    if (!hasRanged) desiredDist = Math.min(desiredDist, 82);

    // Aggressive / Brawler / Ambusher burst-dash forward to close distance
    if (
      (profile.aggressiveDashIn || ambushDive) &&
      ai.dashTimer <= 0 &&
      ai.dashCharges >= 2 &&
      !ai.isChargingEnergy &&
      dist > desiredDist + 105 &&
      Math.random() < 0.03
    ) {
      this.performDash(ai, dirX, dirY);
    }

    if (ai.dashTimer <= 0) {
      let mx = 0;
      let my = 0;
      if (!ai.isChargingEnergy) {
        if (dist > desiredDist + 36) {
          mx += dirX;
          my += dirY;
        } else if (dist < desiredDist - 38) {
          mx -= dirX * 0.9;
          my -= dirY * 0.9;
        }
        mx += -dirY * this.aiStrafeSign * profile.strafeWeight;
        my += dirX * this.aiStrafeSign * profile.strafeWeight;

        const edgeDist = Math.hypot(ai.x - ARENA_CENTER.x, ai.y - ARENA_CENTER.y);
        if (edgeDist > this.arena.radius - 75) {
          mx += ((ARENA_CENTER.x - ai.x) / Math.max(1, edgeDist)) * 1.15;
          my += ((ARENA_CENTER.y - ai.y) / Math.max(1, edgeDist)) * 1.15;
        }
      }

      const mlen = Math.hypot(mx, my);
      if (mlen > 0.05) {
        let speedMult = ai.castTimer > 0 ? 0.34 : ai.specialChargeSlot !== null ? 0.44 : 0.86;
        if (ai.awakenedTimer > 0) speedMult *= 1.25;
        if (this.domain?.owner === ai.side) speedMult *= 1.18;
        if (ai.snaredTimer > 0) speedMult *= 0.45;
        if (ai.confusedTimer > 0) speedMult *= 0.72;
        const speed = aiMember.stats.moveSpeed * speedMult;
        ai.vx = (mx / mlen) * speed;
        ai.vy = (my / mlen) * speed;
        ai.isMoving = true;
      } else {
        ai.vx = 0;
        ai.vy = 0;
        ai.isMoving = false;
      }
    }

    // 3. Advance active Enemy AI special charge (same 2s-7s rule as player!)
    if (ai.specialChargeSlot !== null && ai.castTimer <= 0 && ai.dashTimer <= 0) {
      const slot = ai.specialChargeSlot;
      const mv = this.getMoveDef(aiMember.species, slot);
      const mpCost = getEffectiveMoveMpCost(mv, slot);
      if (aiMember.cooldowns[slot] > 0 || aiMember.mp < mpCost) {
        this.resetSpecialCharge(ai);
      } else {
        const req = Math.max(2.0, ai.specialChargeRequired);
        const chargeSpeedMult = (ai.awakenedTimer > 0 ? 2.0 : 1.0) * (ai.desperationActive ? 1.4 : 1.0);
        ai.specialChargeTimer += dt * chargeSpeedMult;
        if (ai.specialChargeTimer > 0.12 && Math.random() < 0.5) {
          this.particles.push({
            x: ai.x + (Math.random() - 0.5) * 34,
            y: ai.y + (Math.random() - 0.5) * 26,
            vx: (Math.random() - 0.5) * 42,
            vy: -40 - Math.random() * 30,
            size: 3 + Math.random() * 2.2,
            color: mv.color,
            alpha: 0.92,
            life: 0.24,
            maxLife: 0.24,
            kind: Math.random() < 0.5 ? 'spark' : 'orb',
            additive: true,
          });
        }
        if (ai.specialChargeTimer >= req) {
          const jitter = (Math.random() - 0.5) * 0.12;
          const cos = Math.cos(jitter);
          const sin = Math.sin(jitter);
          const chargeMult = Math.random() < profile.overchargeChance ? 1.25 : 1.15;
          this.resetSpecialCharge(ai);
          this.tryCastMove(ai, slot, dirX * cos - dirY * sin, dirX * sin + dirY * cos, chargeMult);
        }
        return;
      }
    }

    this.aiDecisionTimer -= dt;
    if (this.aiDecisionTimer <= 0) {
      const span = profile.decisionIntervalMax - profile.decisionIntervalMin;
      this.aiDecisionTimer = profile.decisionIntervalMin + Math.random() * span;

      // Enemy Signature Super / 3v3 Triple Finish when Super Gauge is full!
      if (ai.superGauge >= 100 && ai.castTimer <= 0 && ai.dashTimer <= 0 && Math.random() < 0.65) {
        if (ai.team.filter((m) => !m.fainted).length >= 2 && Math.random() < 0.3) {
          if (this.tryTriggerTripleFinish(ai, dirX, dirY)) return;
        }
        if (this.tryTriggerSignatureSuper(ai, dirX, dirY)) return;
      }

      // Tactical 3v3 switch based on personality HP threshold
      if (ai.team.length > 1 && ai.switchCooldown <= 0 && aiMember.hp < aiMember.maxHp * profile.switchHpThreshold) {
        const bestSwitch = this.findBestAiSwitch(ai, targetMember.species);
        if (bestSwitch !== -1 && Math.random() < (profile.id === 'tactician' ? 0.65 : 0.38)) {
          this.trySwitchMember(ai, bestSwitch);
          return;
        }
      }

      // Personality-driven Ninja Art (Clone / Illusion / Trap)
      if (
        ai.ninjaArtCooldown <= 0 &&
        aiMember.mp >= NINJA_ART_MP_COST + 14 &&
        Math.random() < profile.ninjaArtChance
      ) {
        this.tryUseNinjaArt(ai, dirX, dirY);
        return;
      }

      // Counter personality waits briefly if player isn't attacking unless close or full MP
      if (
        profile.id === 'counter' &&
        !counterOpportunity &&
        target.castTimer <= 0 &&
        target.specialChargeSlot === null &&
        dist > 110 &&
        aiMember.mp < aiMember.maxMp * 0.75 &&
        Math.random() < 0.45
      ) {
        return;
      }

      if (ai.castTimer <= 0 && !ai.isChargingEnergy && ai.specialChargeSlot === null) {
        let bestSlot = -1;
        let bestScore = -1;
        for (let slot = 0; slot < 4; slot++) {
          const m = moves[slot];
          const cost = getEffectiveMoveMpCost(m, slot);
          if (aiMember.cooldowns[slot] > 0 || aiMember.mp < cost) continue;
          const effRange =
            m.archetype === 'melee'
              ? 95 * ai.powerScale
              : m.archetype === 'aoe'
                ? (m.radius + 45) * ai.powerScale
                : Math.max(210, m.range);
          if (dist > effRange * 1.15 && m.archetype !== 'dash' && m.archetype !== 'teleport') continue;

          const typeMult = getTypeMultiplier(m.type, targetMember.species.types);
          const typeScore = Math.pow(Math.max(0.25, typeMult), profile.typeMatchupWeight);
          const categoryBias = m.category === 'physical' ? profile.physicalBias : profile.specialBias;
          const counterBonus = counterOpportunity && slot > 0 ? 1.35 : 1.0;
          const score =
            (m.power + 25) * typeScore * categoryBias * counterBonus * (0.85 + Math.random() * 0.3);
          if (score > bestScore) {
            bestScore = score;
            bestSlot = slot;
          }
        }
        if (bestSlot !== -1) {
          if (bestSlot === 0) {
            const jitter = (Math.random() - 0.5) * 0.12;
            const cos = Math.cos(jitter);
            const sin = Math.sin(jitter);
            this.tryCastMove(ai, 0, dirX * cos - dirY * sin, dirX * sin + dirY * cos, 1.0);
          } else {
            // Specials require charging 2s-7s!
            this.beginSpecialCharge(ai, bestSlot, true);
          }
        }
      }
    }
  }

  private findBestAiSwitch(ai: Fighter, opponent: PokemonSpecies): number {
    let bestIdx = -1;
    let bestScore = -999;
    for (let i = 0; i < ai.team.length; i++) {
      if (i === ai.activeIndex || ai.team[i].fainted) continue;
      const cand = ai.team[i];
      const hpRatio = cand.hp / cand.maxHp;
      if (hpRatio < 0.35) continue;
      const offMult = Math.max(...cand.species.types.map((t) => getTypeMultiplier(t, opponent.types)));
      const score = offMult * 2 + hpRatio;
      if (score > bestScore) {
        bestScore = score;
        bestIdx = i;
      }
    }
    return bestIdx;
  }

  private findNextAliveIndex(f: Fighter, dir = 1): number {
    const n = f.team.length;
    for (let offset = 1; offset < n; offset++) {
      const idx = (f.activeIndex + offset * dir + n) % n;
      if (!f.team[idx].fainted) return idx;
    }
    return -1;
  }

  private trySwitchMember(f: Fighter, targetIndex: number): boolean {
    if (targetIndex < 0 || targetIndex >= f.team.length) return false;
    if (targetIndex === f.activeIndex || f.team[targetIndex].fainted) return false;

    f.activeIndex = targetIndex;
    f.selectedSpecialSlot = 1;
    f.switchCooldown = SWITCH_COOLDOWN_SEC;
    f.invulnTimer = Math.max(f.invulnTimer, 0.7);
    f.castTimer = 0;
    f.castMove = null;
    f.dashTimer = 0;
    this.resetSpecialCharge(f);
    this.syncFighterProfile(f);

    const next = this.getActiveMember(f);
    arenaSfx.switchPokemon();
    this.spawnBurst(f.x, f.y, f.side === 'player' ? '#38bdf8' : '#f43f5e', 18, 170);
    this.spawnFloatingText(f.x, f.y - 42, `GO, ${next.species.name.toUpperCase()}!`, '#f8fafc', 1.05);
    this.emitHud();
    return true;
  }

  private performDash(f: Fighter, dirX: number, dirY: number): void {
    this.resetSpecialCharge(f);
    const member = this.getActiveMember(f);
    const len = Math.hypot(dirX, dirY) || 1;
    const dx = dirX / len;
    const dy = dirY / len;
    f.dashDirX = dx;
    f.dashDirY = dy;
    f.facingX = dx;
    f.facingY = dy;
    f.dashCharges = Math.max(0, f.dashCharges - 1);

    if (f.canTeleportDash) {
      // TELEPORT-DASH (Mewtwo, Abra, Pikachu, Jolteon, Gengar, super-fast Pokemon!)
      const metrics = computePokemonScale(member.species.heightM, member.species.widthRatio);
      this.warps.push({ x: f.x, y: f.y, elapsed: 0, duration: 0.34 });
      this.spawnBurst(f.x, f.y, '#e879f9', 14, 150);

      const blinkDist = Math.round(135 + Math.min(60, getBaseStats(member.species.dexNumber).speed * 0.4));
      const dest = clampToRoundArena(
        f.x + dx * blinkDist,
        f.y + dy * blinkDist,
        ARENA_CENTER.x,
        ARENA_CENTER.y,
        this.arena.radius,
        metrics.hitboxRadius + 8,
      );
      f.x = dest.x;
      f.y = dest.y;
      f.invulnTimer = Math.max(f.invulnTimer, 0.28);
      f.dashTimer = 0.08;
      f.vx = dx * 90;
      f.vy = dy * 90;

      this.warps.push({ x: f.x, y: f.y, elapsed: 0, duration: 0.34 });
      this.spawnBurst(f.x, f.y, '#38bdf8', 14, 160);
      arenaSfx.cast('teleport');
      return;
    }

    // Standard high-speed dash
    f.dashTimer = DASH_DURATION;
    f.invulnTimer = Math.max(f.invulnTimer, DASH_DURATION * 0.85);
    const speed = member.stats.moveSpeed * DASH_SPEED_MULT;
    f.vx = dx * speed;
    f.vy = dy * speed;
    arenaSfx.dash();
    this.spawnBurst(f.x, f.y, '#e2e8f0', 8, 95);
  }

  // ==================== NARUTO-INSPIRED NINJA ARTS ====================

  private tryUseNinjaArt(f: Fighter, dirX: number, dirY: number): boolean {
    const member = this.getActiveMember(f);
    if (f.ninjaArtCooldown > 0) return false;
    if (member.mp < NINJA_ART_MP_COST) {
      if (f.side === 'player') {
        this.spawnFloatingText(f.x, f.y - 34, 'LOW ENERGY', '#94a3b8', 0.85);
      }
      return false;
    }

    member.mp -= NINJA_ART_MP_COST;
    f.ninjaArtCooldown = NINJA_ART_COOLDOWN_SEC;
    const opp = f.side === 'player' ? this.enemy : this.player;

    if (f.ninjaArt === 'clone') {
      // SHADOW CLONE JUTSU!
      const count = f.powerScale >= 1.05 ? 2 : 1;
      for (let i = 0; i < count; i++) {
        const ang = (Math.PI * 2 * i) / count + Math.random() * 0.8;
        const cx = f.x + Math.cos(ang) * 54;
        const cy = f.y + Math.sin(ang) * 54;
        this.clones.push({
          id: this.nextEntityId++,
          owner: f.side,
          species: member.species,
          x: cx,
          y: cy,
          facingX: dirX,
          facingY: dirY,
          orbitAngle: ang,
          life: 6.0,
          maxLife: 6.0,
          shootTimer: 0.7 + i * 0.45,
          hp: 1,
          isIllusion: false,
        });
        this.spawnBurst(cx, cy, '#f8fafc', 14, 125);
      }
      arenaSfx.cast('teleport');
      this.spawnFloatingText(f.x, f.y - 44, 'SHADOW CLONE!', '#38bdf8', 1.2);
      return true;
    }

    if (f.ninjaArt === 'illusion') {
      // GENJUTSU ILLUSION!
      const dist = Math.hypot(opp.x - f.x, opp.y - f.y);
      this.warps.push({ x: f.x, y: f.y, elapsed: 0, duration: 0.45 });
      this.warps.push({ x: opp.x, y: opp.y, elapsed: 0, duration: 0.45 });
      this.spawnBurst(opp.x, opp.y, '#c084fc', 24, 185);
      if (dist < 420 * f.powerScale) {
        opp.confusedTimer = Math.max(opp.confusedTimer, 2.7);
        this.spawnFloatingText(opp.x, opp.y - 46, 'GENJUTSU! CONFUSED', '#e879f9', 1.2);
      }
      // Spawn 2 phantom mirages orbiting the confused target!
      for (let i = 0; i < 2; i++) {
        const ang = i * Math.PI + Math.random();
        const mx = opp.x + Math.cos(ang) * 78;
        const my = opp.y + Math.sin(ang) * 78;
        this.clones.push({
          id: this.nextEntityId++,
          owner: f.side,
          species: member.species,
          x: mx,
          y: my,
          facingX: -Math.cos(ang),
          facingY: -Math.sin(ang),
          orbitAngle: ang,
          life: 4.5,
          maxLife: 4.5,
          shootTimer: 0.9 + i * 0.5,
          hp: 1,
          isIllusion: true,
        });
      }
      arenaSfx.cast('teleport');
      this.spawnFloatingText(f.x, f.y - 44, 'ILLUSION!', '#e879f9', 1.2);
      return true;
    }

    // ELEMENTAL ARENA TRAPS!
    const trapCount = f.powerScale >= 1.1 ? 3 : 2;
    const type = member.species.types[0];
    const color = TYPE_COLORS[type] ?? '#f97316';
    for (let i = 0; i < trapCount; i++) {
      const spread = (i - (trapCount - 1) / 2) * 0.65;
      const cos = Math.cos(spread);
      const sin = Math.sin(spread);
      const txDir = dirX * cos - dirY * sin;
      const tyDir = dirX * sin + dirY * cos;
      const dist = 62 + i * 26;
      const pos = clampToRoundArena(
        f.x + txDir * dist,
        f.y + tyDir * dist,
        ARENA_CENTER.x,
        ARENA_CENTER.y,
        this.arena.radius,
        28,
      );
      this.traps.push({
        id: this.nextEntityId++,
        owner: f.side,
        x: pos.x,
        y: pos.y,
        radius: Math.round(28 * f.powerScale),
        color,
        coreColor: '#ffffff',
        moveType: type,
        power: Math.round(62 * f.powerScale),
        armTimer: 0.45,
        life: 11.0,
        maxLife: 11.0,
        attackerStats: member.stats,
        attackerTypes: member.species.types,
      });
      this.spawnBurst(pos.x, pos.y, color, 8, 95);
    }
    arenaSfx.cast('aoe');
    this.spawnFloatingText(f.x, f.y - 44, 'ELEMENTAL TRAP!', '#facc15', 1.2);
    return true;
  }

  // ==================== 20 ICONIC SUPER ATTACK MECHANICS ====================

  private addSuperGauge(f: Fighter, amount: number): void {
    f.superGauge = Math.max(0, Math.min(100, f.superGauge + amount));
  }

  /** #1 Super Flash Freeze + Anime Cut-In Banner */
  private triggerSuperCutIn(f: Fighter, moveName: string, color: string): void {
    const m = this.getActiveMember(f);
    this.cutIn = {
      side: f.side,
      speciesId: m.species.id,
      speciesName: m.species.name,
      moveName,
      color,
      elapsed: 0,
      duration: 0.44,
    };
    f.superPoseTimer = 0.7;
    arenaSfx.superFlash();
    this.spawnVfxBurst('impact-frame', f.x, f.y - 10, 1.4, 0, true);
  }

  /** #18 3v3 Combined Team-Up Super ("Triple Finish") */
  private tryTriggerTripleFinish(f: Fighter, dirX: number, dirY: number): boolean {
    const aliveAllies = f.team.filter((m, idx) => !m.fainted && idx !== f.activeIndex);
    if (aliveAllies.length === 0) return false;
    if (f.superGauge < 100) {
      if (f.side === 'player') {
        this.spawnFloatingText(f.x, f.y - 38, `SUPER ${Math.floor(f.superGauge)}%`, '#fde047', 0.9);
      }
      return false;
    }
    f.superGauge = 0;
    this.resetSpecialCharge(f);

    const len = Math.hypot(dirX, dirY) || 1;
    const dx = dirX / len;
    const dy = dirY / len;
    const perpX = -dy;
    const perpY = dx;

    const active = this.getActiveMember(f);
    const allies: TripleFinishState['allies'] = [
      { speciesId: active.species.id, x: f.x, y: f.y, color: TYPE_COLORS[active.species.types[0]] ?? '#fde047' },
    ];
    aliveAllies.slice(0, 2).forEach((ally, idx) => {
      const sign = idx === 0 ? -1 : 1;
      const ax = f.x + perpX * sign * 58 - dx * 22;
      const ay = f.y + perpY * sign * 58 - dy * 22;
      this.warps.push({ x: ax, y: ay, elapsed: 0, duration: 0.36 });
      allies.push({
        speciesId: ally.species.id,
        x: ax,
        y: ay,
        color: TYPE_COLORS[ally.species.types[0]] ?? '#38bdf8',
      });
    });

    this.tripleFinish = {
      owner: f.side,
      elapsed: 0,
      duration: 1.65,
      dirX: dx,
      dirY: dy,
      allies,
      fired: false,
      hitTickTimer: 0,
    };
    this.triggerSuperCutIn(f, 'TRIPLE FINISH', '#fde047');
    return true;
  }

  /** Triggers the active Pokémon's curated Signature Super (#3, #5, #6, #7, #8, #11-#17) */
  private tryTriggerSignatureSuper(f: Fighter, dirX: number, dirY: number): boolean {
    const member = this.getActiveMember(f);
    if (member.fainted) return false;
    if (f.superGauge < 100) {
      if (f.side === 'player') {
        this.spawnFloatingText(f.x, f.y - 38, `SUPER ${Math.floor(f.superGauge)}%`, '#fde047', 0.9);
      }
      return false;
    }

    const sig = getSignatureSuperForSpecies(member.species);
    const opp = f.side === 'player' ? this.enemy : this.player;
    const len = Math.hypot(dirX, dirY) || 1;
    const dx = dirX / len;
    const dy = dirY / len;

    f.superGauge = 0;
    this.resetSpecialCharge(f);
    this.triggerSuperCutIn(f, sig.name, sig.color);

    switch (sig.kind) {
      case 'domain': {
        // #5 Domain Expansion — if an enemy Domain is active, SHATTER IT in a Domain Clash!
        if (this.domain && this.domain.owner !== f.side) {
          arenaSfx.clashExplosion();
          this.spawnVfxBurst('big-explosion', ARENA_CENTER.x, ARENA_CENTER.y, 1.8, 0, true);
          this.spawnFloatingText(ARENA_CENTER.x, ARENA_CENTER.y - 36, 'DOMAIN CLASH!!', '#fde047', 1.5);
          this.shakeIntensity = 14;
        }
        const elem = member.species.types[0];
        this.domain = {
          owner: f.side,
          element: elem,
          name: getDomainName(elem),
          color: sig.color,
          accentColor: '#fde047',
          elapsed: 0,
          duration: 10.0,
          hazardTimer: 1.4,
        };
        this.spawnVfxBurst('rune-circle', f.x, f.y, 2.2, 0, true);
        break;
      }

      case 'timestop': {
        // #6 Time Stop / Chrono Freeze
        arenaSfx.timeStop();
        this.timeStop = {
          owner: f.side,
          elapsed: 0,
          duration: 2.5,
          queuedHits: [],
        };
        this.spawnVfxBurst('time-stop', f.x, f.y, 1.8, 0, true);
        this.spawnFloatingText(f.x, f.y - 48, 'TIME STOP!!', '#38bdf8', 1.4);
        break;
      }

      case 'raging_demon': {
        // #3 Raging Demon ("Lights Out")
        this.ragingDemon = {
          owner: f.side,
          targetSide: opp.side,
          elapsed: 0,
          duration: 0.9,
          phase: 'dash',
          hitsRemaining: 10,
          hitInterval: 0.075,
          totalDamage: Math.round((member.stats.attack + member.stats.spAttack) * 0.44),
          dirX: dx,
          dirY: dy,
          color: sig.color,
        };
        f.invulnTimer = Math.max(f.invulnTimer, 0.55);
        break;
      }

      case 'gravity_well': {
        // #7 Gravity Well / Singularity Vortex
        const pos = clampToRoundArena(
          f.x + dx * 165,
          f.y + dy * 165,
          ARENA_CENTER.x,
          ARENA_CENTER.y,
          this.arena.radius,
          44,
        );
        this.gravityWells.push({
          id: this.nextEntityId++,
          owner: f.side,
          x: pos.x,
          y: pos.y,
          radius: 175,
          color: sig.color,
          elapsed: 0,
          duration: 3.6,
          tickTimer: 0.45,
        });
        break;
      }

      case 'judgement_cut': {
        // #8 Judgement Cut Spatial Slash Grid
        const lines: JudgementCutState['lines'] = [];
        for (let i = 0; i < 6; i++) {
          const ang = (Math.PI * i) / 6 + (Math.random() - 0.5) * 0.35;
          const offX = (Math.random() - 0.5) * 58;
          const offY = (Math.random() - 0.5) * 58;
          const halfLen = 135;
          lines.push({
            x1: opp.x + offX - Math.cos(ang) * halfLen,
            y1: opp.y + offY - Math.sin(ang) * halfLen,
            x2: opp.x + offX + Math.cos(ang) * halfLen,
            y2: opp.y + offY + Math.sin(ang) * halfLen,
          });
        }
        this.judgementCuts.push({
          id: this.nextEntityId++,
          owner: f.side,
          lines,
          color: '#38bdf8',
          elapsed: 0,
          telegraphSec: 0.52,
          duration: 1.0,
          detonated: false,
        });
        f.invulnTimer = Math.max(f.invulnTimer, 0.45);
        this.warps.push({ x: f.x, y: f.y, elapsed: 0, duration: 0.35 });
        break;
      }

      case 'seismic_slam': {
        // #11 Command Grab Slam (Seismic Toss / Potemkin Buster)
        this.seismicSlam = {
          owner: f.side,
          targetSide: opp.side,
          phase: 'rush',
          elapsed: 0,
          dirX: dx,
          dirY: dy,
          dropX: ARENA_CENTER.x,
          dropY: ARENA_CENTER.y,
          color: sig.color,
        };
        f.invulnTimer = Math.max(f.invulnTimer, 0.55);
        break;
      }

      case 'pinball_blitz': {
        // #12 Pinball Arena Blitz (Volt Tackle / Extreme Speed)
        this.pinballBlitz = {
          owner: f.side,
          bouncesLeft: 5,
          vx: dx * 560,
          vy: dy * 560,
          color: sig.color,
          elapsed: 0,
          hitCooldown: 0,
          trail: [{ x: f.x, y: f.y }],
        };
        f.invulnTimer = Math.max(f.invulnTimer, 1.4);
        break;
      }

      case 'witch_time': {
        // #13 Witch Time Perfect-Parry Stance
        f.witchParryTimer = 1.15;
        this.spawnVfxBurst('parry', f.x, f.y - 8, 1.35, 0, true);
        this.spawnFloatingText(f.x, f.y - 46, 'PARRY STANCE!', '#c084fc', 1.2);
        break;
      }

      case 'mirror_coat': {
        // #14 Mirror Coat / Full Counter Prismatic Barrier
        f.mirrorCoatTimer = 1.8;
        this.spawnVfxBurst('divine-shield', f.x, f.y - 8, 1.6, 0, true);
        this.spawnFloatingText(f.x, f.y - 46, 'MIRROR COAT!', '#67e8f9', 1.2);
        break;
      }

      case 'detonation_marks': {
        // #15 Delayed Detonation Marks ("You Are Already Dead")
        const baseDmg = Math.round(Math.max(18, (member.stats.attack + member.stats.spAttack) * 0.14));
        for (let i = 0; i < 4; i++) {
          this.detonationMarks.push({
            id: this.nextEntityId++,
            owner: f.side,
            targetSide: opp.side,
            timer: 1.55 + i * 0.28,
            maxTimer: 1.55 + i * 0.28,
            damage: baseDmg,
            color: sig.color,
            orbitOffset: (Math.PI * 2 * i) / 4,
          });
        }
        this.warps.push({ x: f.x, y: f.y, elapsed: 0, duration: 0.35 });
        this.spawnVfxBurst('double-slash', opp.x, opp.y - 6, 1.4, 0, true);
        this.spawnFloatingText(opp.x, opp.y - 48, 'MARKED x4!', sig.color, 1.25);
        break;
      }

      case 'danmaku': {
        // #16 Bullet-Hell Danmaku Spell Card
        this.danmakuWaves.push({
          owner: f.side,
          wavesRemaining: 3,
          waveTimer: 0.05,
          waveIndex: 0,
          color: sig.color,
          coreColor: '#ffffff',
          moveType: member.species.types[0],
        });
        f.vz = 150;
        this.spawnFloatingText(f.x, f.y - 48, 'SPELL CARD!', sig.color, 1.3);
        break;
      }

      case 'awakening': {
        // #17 Synergy Burst / Awakening Install
        f.awakenedTimer = 11.0;
        f.fatigueTimer = 0;
        member.mp = member.maxMp;
        this.spawnVfxBurst('sunburst', f.x, f.y - 8, 1.7, 0, true);
        this.spawnShockRing(f.x, f.y, '#fde047', 16, 120, 0.42);
        this.spawnFloatingText(f.x, f.y - 52, 'SYNERGY BURST!!', '#fde047', 1.4);
        break;
      }
    }

    this.emitHud();
    return true;
  }

  /** #2 Interactive Beam Struggle Tug-of-War Update */
  private updateBeamStruggle(dt: number, inp: ReturnType<ArenaInput['consume']>): void {
    const bs = this.beamStruggle;
    if (!bs) return;
    bs.elapsed += dt;

    // Player mashes ATK / SPC / DSH / ULT to push the clash sphere toward the enemy!
    let playerPush = 0;
    if (inp.basicPressed) playerPush += 0.14;
    if (inp.specialReleased) playerPush += 0.16;
    if (inp.dashPressed) playerPush += 0.11;
    if (inp.ultimatePressed) playerPush += 0.18;
    if (playerPush > 0) {
      bs.balance = Math.min(1, bs.balance + playerPush);
      this.shakeIntensity = Math.max(this.shakeIntensity, 6);
    }

    // Enemy pushes back periodically
    bs.aiPushTimer -= dt;
    if (bs.aiPushTimer <= 0) {
      bs.aiPushTimer = 0.16 + Math.random() * 0.12;
      bs.balance = Math.max(-1, bs.balance - (0.095 + Math.random() * 0.05));
    }

    // Slide clash sphere between player and enemy
    const t = 0.5 + bs.balance * 0.42;
    bs.clashX = this.player.x + (this.enemy.x - this.player.x) * t;
    bs.clashY = this.player.y + (this.enemy.y - this.player.y) * t;

    if (Math.random() < 0.7) {
      this.spawnBurst(bs.clashX, bs.clashY, '#fde047', 3, 190, 'spark');
    }

    if (Math.abs(bs.balance) >= 0.98 || bs.elapsed >= bs.maxDuration) {
      const winnerSide = Math.abs(bs.balance) < 0.14 ? null : bs.balance > 0 ? 'player' : 'enemy';
      // Remove both clashing attacks
      for (let i = this.attacks.length - 1; i >= 0; i--) {
        if (this.attacks[i].id === bs.playerAttackId || this.attacks[i].id === bs.enemyAttackId) {
          this.attacks.splice(i, 1);
        }
      }
      arenaSfx.clashExplosion();
      this.spawnVfxBurst('nuke', bs.clashX, bs.clashY, 1.55, 0, true);
      this.shakeIntensity = 16;
      this.hitstopTimer = 0.08;

      if (winnerSide) {
        const winner = winnerSide === 'player' ? this.player : this.enemy;
        const loser = winnerSide === 'player' ? this.enemy : this.player;
        const dmg = Math.round(this.getActiveMember(loser).maxHp * 0.28);
        this.spawnFloatingText(bs.clashX, bs.clashY - 34, 'OVERWHELMED!!', '#fde047', 1.5);
        this.applyDirectSuperDamage(winner, loser, dmg, 'BEAM STRUGGLE', '#fde047', true);
      } else {
        this.spawnFloatingText(bs.clashX, bs.clashY - 34, 'DRAW EXPLOSION!!', '#fde047', 1.45);
      }
      this.beamStruggle = null;
    }
  }

  /** #3 Raging Demon Update */
  private updateRagingDemon(dt: number): void {
    const rd = this.ragingDemon;
    if (!rd) return;
    const owner = rd.owner === 'player' ? this.player : this.enemy;
    const target = rd.targetSide === 'player' ? this.player : this.enemy;

    if (rd.phase === 'dash') {
      rd.elapsed += dt;
      owner.x += rd.dirX * 520 * dt;
      owner.y += rd.dirY * 520 * dt;
      const dist = Math.hypot(target.x - owner.x, target.y - owner.y);
      if (dist < 62) {
        rd.phase = 'blackout';
        rd.elapsed = 0;
        arenaSfx.superFlash();
        return;
      }
      if (rd.elapsed > 0.55) {
        this.ragingDemon = null;
      }
      return;
    }

    // Blackout 10-hit flurry!
    rd.elapsed += dt;
    rd.hitInterval -= dt;
    if (rd.hitInterval <= 0 && rd.hitsRemaining > 0) {
      rd.hitInterval = 0.072;
      rd.hitsRemaining--;
      arenaSfx.hit(1.5, rd.hitsRemaining === 0);
      this.shakeIntensity = 9;
    }
    if (rd.elapsed >= rd.duration) {
      const dmg = rd.totalDamage;
      const color = rd.color;
      this.ragingDemon = null;
      this.spawnVfxBurst('dark-explosion', target.x, target.y - 6, 1.55, 0, true);
      this.applyDirectSuperDamage(owner, target, dmg, 'SHADOW DEMON', color, true);
    }
  }

  /** Updates all active Super Mechanics (#3 dash, #5-#8, #11-#12, #15-#16, #18) */
  private updateSuperMechanics(dt: number): void {
    // #3 Raging Demon dash phase
    if (this.ragingDemon && this.ragingDemon.phase === 'dash') {
      this.updateRagingDemon(dt);
    }

    // #5 Domain Expansion hazards & timer
    if (this.domain) {
      this.domain.elapsed += dt;
      this.domain.hazardTimer -= dt;
      if (this.domain.hazardTimer <= 0) {
        this.domain.hazardTimer = 1.85;
        const owner = this.domain.owner === 'player' ? this.player : this.enemy;
        const opp = this.domain.owner === 'player' ? this.enemy : this.player;
        const baseMove = this.getMoveDef(this.getActiveMember(owner).species, 1);
        this.attacks.push({
          id: this.nextEntityId++,
          owner: owner.side,
          move: { ...baseMove, type: this.domain.element, power: 58, color: this.domain.color },
          tier: 2,
          pattern: 'sky_drop',
          x: opp.x + (Math.random() - 0.5) * 32,
          y: opp.y + (Math.random() - 0.5) * 32,
          originX: opp.x,
          originY: opp.y,
          vx: 0,
          vy: 0,
          dirX: 1,
          dirY: 0,
          radius: 42,
          length: 0,
          elapsed: 0,
          skyFallDelay: 0.95,
          duration: 1.4,
          hasHit: false,
          hitTickTimer: 0,
          attackerAttack: this.getActiveMember(owner).stats.attack,
          attackerSpAttack: this.getActiveMember(owner).stats.spAttack,
          attackerTypes: [this.domain.element],
          critChance: 0.1,
        });
      }
      if (this.domain.elapsed >= this.domain.duration) {
        this.domain = null;
      }
    }

    // #6 Time Stop release -> detonate all queued hits simultaneously!
    if (this.timeStop) {
      this.timeStop.elapsed += dt;
      if (this.timeStop.elapsed >= this.timeStop.duration) {
        const ts = this.timeStop;
        this.timeStop = null;
        if (ts.queuedHits.length > 0) {
          arenaSfx.clashExplosion();
          const owner = ts.owner === 'player' ? this.player : this.enemy;
          const target = ts.owner === 'player' ? this.enemy : this.player;
          let totalDmg = 0;
          for (const q of ts.queuedHits) {
            totalDmg += q.damage;
            target.kbVx += q.kbX * 0.6;
            target.kbVy += q.kbY * 0.6;
            this.spawnBurst(q.x, q.y, q.color, 8, 180, 'spark');
          }
          this.spawnVfxBurst('nuke', target.x, target.y - 6, 1.4, 0, true);
          this.applyDirectSuperDamage(owner, target, totalDmg, 'TIME RESUME', '#38bdf8', true);
        }
      }
    }

    // #7 Gravity Wells pulling opponent & loose enemy projectiles inward!
    for (let i = this.gravityWells.length - 1; i >= 0; i--) {
      const w = this.gravityWells[i];
      w.elapsed += dt;
      w.tickTimer -= dt;
      const owner = w.owner === 'player' ? this.player : this.enemy;
      const opp = w.owner === 'player' ? this.enemy : this.player;
      const dx = w.x - opp.x;
      const dy = w.y - opp.y;
      const dist = Math.hypot(dx, dy);
      if (dist < w.radius && dist > 8) {
        const pull = (1 - dist / w.radius) * 260;
        opp.x += (dx / dist) * pull * dt;
        opp.y += (dy / dist) * pull * dt;
      }
      // Pull opposing projectiles into the singularity!
      for (const atk of this.attacks) {
        if (atk.owner === w.owner || (atk.vx === 0 && atk.vy === 0)) continue;
        const adx = w.x - atk.x;
        const ady = w.y - atk.y;
        const ad = Math.hypot(adx, ady);
        if (ad < w.radius && ad > 4) {
          atk.vx += (adx / ad) * 420 * dt;
          atk.vy += (ady / ad) * 420 * dt;
        }
      }
      if (w.tickTimer <= 0) {
        w.tickTimer = 0.55;
        if (dist < w.radius * 0.72) {
          this.applyDirectSuperDamage(owner, opp, 16, 'GRAVITY', w.color, false);
        }
      }
      if (w.elapsed >= w.duration) {
        this.spawnVfxBurst('dark-explosion', w.x, w.y, 1.35, 0, true);
        this.gravityWells.splice(i, 1);
      }
    }

    // #8 Judgement Cut Spatial Slash Grid telegraph -> shatter!
    for (let i = this.judgementCuts.length - 1; i >= 0; i--) {
      const cut = this.judgementCuts[i];
      cut.elapsed += dt;
      if (!cut.detonated && cut.elapsed >= cut.telegraphSec) {
        cut.detonated = true;
        arenaSfx.judgementShatter();
        const owner = cut.owner === 'player' ? this.player : this.enemy;
        const opp = cut.owner === 'player' ? this.enemy : this.player;
        let hits = 0;
        for (const l of cut.lines) {
          const lx = l.x2 - l.x1;
          const ly = l.y2 - l.y1;
          const l2 = lx * lx + ly * ly || 1;
          const t = Math.max(0, Math.min(1, ((opp.x - l.x1) * lx + (opp.y - l.y1) * ly) / l2));
          const px = l.x1 + lx * t;
          const py = l.y1 + ly * t;
          if (Math.hypot(opp.x - px, opp.y - py) < 34) hits++;
          this.spawnVfxBurst('sword-slash', (l.x1 + l.x2) * 0.5, (l.y1 + l.y2) * 0.5, 1.1, Math.atan2(ly, lx), true);
        }
        if (hits > 0) {
          const dmg = Math.round(32 + hits * 18);
          this.applyDirectSuperDamage(owner, opp, dmg, 'JUDGEMENT CUT', '#38bdf8', true);
        }
        this.shakeIntensity = Math.max(this.shakeIntensity, 11);
      }
      if (cut.elapsed >= cut.duration) {
        this.judgementCuts.splice(i, 1);
      }
    }

    // #11 Seismic Slam (rush -> ascend off-screen -> comet plummet!)
    if (this.seismicSlam) {
      const ss = this.seismicSlam;
      const owner = ss.owner === 'player' ? this.player : this.enemy;
      const target = ss.targetSide === 'player' ? this.player : this.enemy;
      ss.elapsed += dt;

      if (ss.phase === 'rush') {
        owner.x += ss.dirX * 520 * dt;
        owner.y += ss.dirY * 520 * dt;
        if (Math.hypot(target.x - owner.x, target.y - owner.y) < 58) {
          ss.phase = 'ascend';
          ss.elapsed = 0;
          arenaSfx.dash();
          this.spawnFloatingText(owner.x, owner.y - 44, 'SEISMIC GRAB!!', '#facc15', 1.3);
        } else if (ss.elapsed > 0.5) {
          this.seismicSlam = null;
        }
      } else if (ss.phase === 'ascend') {
        owner.z = Math.min(340, owner.z + 640 * dt);
        target.x = owner.x;
        target.y = owner.y;
        target.z = owner.z + 12;
        target.invulnTimer = 0.2;
        if (ss.elapsed >= 0.55) {
          ss.phase = 'plummet';
          ss.elapsed = 0;
          owner.x = ss.dropX;
          owner.y = ss.dropY;
          target.x = ss.dropX;
          target.y = ss.dropY;
        }
      } else {
        owner.z = Math.max(0, owner.z - 980 * dt);
        target.z = owner.z;
        if (owner.z <= 1) {
          owner.z = 0;
          target.z = 0;
          arenaSfx.clashExplosion();
          this.spawnVfxBurst('ground-slam', ss.dropX, ss.dropY, 1.85, 0, true);
          this.decals.push({
            x: ss.dropX,
            y: ss.dropY,
            radius: 72,
            kind: 'crater',
            color: '#f97316',
            life: 8.0,
            maxLife: 8.0,
            seed: Math.random() * 100,
          });
          const m = this.getActiveMember(owner);
          const dmg = Math.round(Math.max(65, m.stats.attack * 0.88));
          this.seismicSlam = null;
          this.applyDirectSuperDamage(owner, target, dmg, 'SEISMIC SLAM', ss.color, true);
        }
      }
    }

    // #12 Pinball Blitz wall-ricochet comet!
    if (this.pinballBlitz) {
      const pb = this.pinballBlitz;
      const owner = pb.owner === 'player' ? this.player : this.enemy;
      const opp = pb.owner === 'player' ? this.enemy : this.player;
      pb.elapsed += dt;
      pb.hitCooldown = Math.max(0, pb.hitCooldown - dt);

      owner.x += pb.vx * dt;
      owner.y += pb.vy * dt;
      pb.trail.push({ x: owner.x, y: owner.y });
      if (pb.trail.length > 24) pb.trail.shift();

      const fromC = Math.hypot(owner.x - ARENA_CENTER.x, owner.y - ARENA_CENTER.y);
      if (fromC >= this.arena.radius - 26) {
        pb.bouncesLeft--;
        arenaSfx.dash();
        this.spawnBurst(owner.x, owner.y, pb.color, 12, 190, 'spark');
        // Snap bounce toward opponent!
        const tdx = opp.x - owner.x;
        const tdy = opp.y - owner.y;
        const td = Math.hypot(tdx, tdy) || 1;
        pb.vx = (tdx / td) * 580;
        pb.vy = (tdy / td) * 580;
        owner.facingX = tdx / td;
        owner.facingY = tdy / td;
      }

      if (pb.hitCooldown <= 0 && Math.hypot(opp.x - owner.x, opp.y - owner.y) < 48) {
        pb.hitCooldown = 0.28;
        this.spawnVfxBurst('crit-hit', opp.x, opp.y - 6, 1.1, 0, true);
        this.applyDirectSuperDamage(owner, opp, 28, 'PINBALL BLITZ', pb.color, false);
      }

      if (pb.bouncesLeft <= 0 || pb.elapsed > 2.4) {
        this.pinballBlitz = null;
      }
    }

    // #15 Delayed Detonation Marks countdown -> chained explosions!
    for (let i = this.detonationMarks.length - 1; i >= 0; i--) {
      const m = this.detonationMarks[i];
      m.timer -= dt;
      if (m.timer <= 0) {
        const owner = m.owner === 'player' ? this.player : this.enemy;
        const target = m.targetSide === 'player' ? this.player : this.enemy;
        this.spawnVfxBurst('plasma-explosion', target.x, target.y - 8, 1.25, 0, true);
        this.applyDirectSuperDamage(owner, target, m.damage, 'HEX DETONATE', m.color, false);
        this.detonationMarks.splice(i, 1);
      }
    }

    // #16 Bullet-Hell Danmaku Spell Card rhythmic rotating rings!
    for (let i = this.danmakuWaves.length - 1; i >= 0; i--) {
      const dw = this.danmakuWaves[i];
      dw.waveTimer -= dt;
      if (dw.waveTimer <= 0 && dw.wavesRemaining > 0) {
        dw.wavesRemaining--;
        dw.waveIndex++;
        dw.waveTimer = 0.65;
        const owner = dw.owner === 'player' ? this.player : this.enemy;
        const member = this.getActiveMember(owner);
        const mv = this.getMoveDef(member.species, 1);
        const count = 12;
        const spinOffset = dw.waveIndex * 0.26 * (dw.waveIndex % 2 === 0 ? 1 : -1);
        for (let k = 0; k < count; k++) {
          const ang = (Math.PI * 2 * k) / count + spinOffset;
          const dx = Math.cos(ang);
          const dy = Math.sin(ang);
          this.attacks.push({
            id: this.nextEntityId++,
            owner: owner.side,
            move: { ...mv, type: dw.moveType, power: 54, color: dw.color, coreColor: dw.coreColor },
            tier: 2,
            pattern: 'nova_ring',
            x: owner.x + dx * 24,
            y: owner.y + dy * 24,
            originX: owner.x,
            originY: owner.y,
            vx: dx * 155,
            vy: dy * 155,
            dirX: dx,
            dirY: dy,
            radius: 12,
            length: 0,
            elapsed: 0,
            duration: 2.3,
            hasHit: false,
            hitTickTimer: 0,
            attackerAttack: member.stats.attack,
            attackerSpAttack: member.stats.spAttack,
            attackerTypes: member.species.types,
            critChance: member.stats.critChance,
          });
        }
        arenaSfx.cast('projectile');
      }
      if (dw.wavesRemaining <= 0) {
        this.danmakuWaves.splice(i, 1);
      }
    }

    // #18 3v3 Triple Finish synchronized braided mega-beam!
    if (this.tripleFinish) {
      const tf = this.tripleFinish;
      tf.elapsed += dt;
      tf.hitTickTimer = Math.max(0, tf.hitTickTimer - dt);
      const owner = tf.owner === 'player' ? this.player : this.enemy;
      const opp = tf.owner === 'player' ? this.enemy : this.player;

      if (!tf.fired && tf.elapsed >= 0.55) {
        tf.fired = true;
        arenaSfx.cast('beam');
        this.shakeIntensity = 12;
      }
      if (tf.fired && tf.hitTickTimer <= 0 && tf.allies.length > 0) {
        const cx = tf.allies[0].x;
        const cy = tf.allies[0].y;
        const dx = opp.x - cx;
        const dy = opp.y - cy;
        const proj = dx * tf.dirX + dy * tf.dirY;
        const perp = Math.abs(dx * -tf.dirY + dy * tf.dirX);
        if (proj >= 0 && proj <= 540 && perp <= 46) {
          tf.hitTickTimer = 0.22;
          this.applyDirectSuperDamage(owner, opp, 30, 'TRIPLE FINISH', '#fde047', true);
        }
      }
      if (tf.elapsed >= tf.duration) {
        this.tripleFinish = null;
      }
    }
  }

  /** Unified super damage helper supporting #4 Dramatic Finish KO! */
  private applyDirectSuperDamage(
    attacker: Fighter,
    target: Fighter,
    rawDmg: number,
    moveName: string,
    color: string,
    canDramaticFinish: boolean,
  ): void {
    const targetMember = this.getActiveMember(target);
    if (targetMember.fainted) return;

    const despMult = attacker.desperationActive ? 1.3 : 1.0;
    const domMult = this.domain?.owner === attacker.side ? 1.22 : 1.0;
    const dmg = Math.max(8, Math.round(rawDmg * despMult * domMult));

    // If opponent is frozen in Time Stop, queue this damage for simultaneous detonation!
    if (this.timeStop && this.timeStop.owner === attacker.side && moveName !== 'TIME RESUME') {
      this.timeStop.queuedHits.push({
        targetSide: target.side,
        damage: dmg,
        kbX: (target.x - attacker.x) * 1.4,
        kbY: (target.y - attacker.y) * 1.4,
        color,
        x: target.x,
        y: target.y,
      });
      this.spawnFloatingText(target.x, target.y - 34, `STORED ${dmg}`, '#38bdf8', 0.95);
      return;
    }

    targetMember.hp = Math.max(0, targetMember.hp - dmg);
    target.hitFlashTimer = 0.16;
    target.hurtTimer = 0.22;

    if (attacker.side === 'player') this.damageDealt += dmg;
    else this.damageTaken += dmg;

    this.addSuperGauge(target, 10);
    arenaSfx.hit(1.5, true);
    this.spawnFloatingText(target.x, target.y - 34, `${dmg}! ${moveName}`, color, 1.2);
    this.shakeIntensity = Math.max(this.shakeIntensity, 9);

    if (targetMember.hp <= 0) {
      const aliveLeft = target.team.filter((m) => !m.fainted && m !== targetMember).length;
      if (canDramaticFinish && aliveLeft === 0 && !this.dramaticFinish) {
        targetMember.fainted = true;
        if (target.side === 'enemy') this.kosScored++;
        arenaSfx.dramaticFinish();
        this.spawnVfxBurst('nuke', target.x, target.y - 10, 2.0, 0, true);
        this.dramaticFinish = {
          winner: attacker.side,
          moveName,
          color,
          impactX: target.x,
          impactY: target.y,
          elapsed: 0,
          duration: 1.5,
        };
        this.emitHud();
        return;
      }
      this.handleKnockout(target);
    }
    this.emitHud();
  }

  private tryCastMove(f: Fighter, slot: number, dirX: number, dirY: number, chargeMult = 1.0): boolean {
    const member = this.getActiveMember(f);
    if (member.fainted) return false;
    if (member.cooldowns[slot] > 0) return false;

    const move = this.getMoveDef(member.species, slot);
    const mpCost = getEffectiveMoveMpCost(move, slot);
    if (member.mp < mpCost) {
      if (f.side === 'player') {
        this.spawnFloatingText(f.x, f.y - 34, 'LOW MANA', '#94a3b8', 0.85);
      }
      return false;
    }

    member.mp -= mpCost;
    member.cooldowns[slot] = getEffectiveMoveCooldown(move, slot, member.species);

    // Prevent power-spam bursts: casting any special puts other specials on a 1.0s global pacing delay
    if (slot > 0) {
      for (let s = 1; s < 4; s++) {
        if (s !== slot && member.cooldowns[s] < 1.0) {
          member.cooldowns[s] = 1.0;
        }
      }
    }

    // #1 Super Flash Freeze + Anime Cut-In whenever ANY Tier 4 Ultimate activates!
    const tier = getAttackTier(move, chargeMult);
    if (slot > 0 && tier >= 4) {
      this.triggerSuperCutIn(f, move.name, move.color);
    }

    const len = Math.hypot(dirX, dirY) || 1;
    f.castDirX = dirX / len;
    f.castDirY = dirY / len;
    f.facingX = f.castDirX;
    f.facingY = f.castDirY;
    f.castMove = move;
    f.castDuration = Math.max(0.2, Math.min(0.42, move.castTime + 0.12));
    f.castTimer = f.castDuration;
    f.castFired = false;
    f.castChargeMult = chargeMult;

    arenaSfx.cast(move.archetype);
    return true;
  }

  // ==================== MULTI-PATTERN POWER-SCALED ATTACKS ====================

  private spawnMoveAttack(
    f: Fighter,
    move: MoveDef,
    dirX: number,
    dirY: number,
    chargeMult = 1.0,
  ): void {
    const member = this.getActiveMember(f);
    const opp = f.side === 'player' ? this.enemy : this.player;
    const metrics = computePokemonScale(member.species.heightM, member.species.widthRatio);
    const pScale = f.powerScale;
    const totalScale = pScale * (0.85 + chargeMult * 0.25);

    const spawnDist = metrics.hitboxRadius + 14;
    const ox = f.x + dirX * spawnDist;
    const oy = f.y + dirY * spawnDist;

    // Kinetic combat juice: forward lunge on melee strikes, bright muzzle flash on ranged/beam/cone
    if (move.archetype === 'melee') {
      f.kbVx += dirX * 195;
      f.kbVy += dirY * 195;
      this.spawnBurst(f.x - dirX * 8, f.y + 8, '#e2e8f0', 4, 85, 'smoke');
    } else if (move.archetype !== 'teleport') {
      this.spawnShockRing(ox, oy, move.coreColor, 6, 26 * totalScale, 0.16);
      this.spawnBurst(ox, oy, move.color, 6, 145, 'spark');
    }

    const baseTier = getAttackTier(move, chargeMult);
    const attackTier = (f.awakenedTimer > 0 ? Math.min(4, baseTier + 1) : baseTier) as AttackTier;
    const pushAtk = (partial: Partial<ActiveAttack> & { x: number; y: number; duration: number; radius: number }) => {
      const isMovingBlast = Boolean(partial.vx || partial.vy);
      const scaledDuration = isMovingBlast ? partial.duration * 1.45 : partial.duration;
      this.attacks.push({
        id: this.nextEntityId++,
        owner: f.side,
        move,
        tier: attackTier,
        originX: f.x,
        originY: f.y,
        vx: 0,
        vy: 0,
        dirX,
        dirY,
        baseDirX: dirX,
        baseDirY: dirY,
        length: 0,
        elapsed: 0,
        chargeMult,
        powerScale: pScale,
        hasHit: false,
        hitTickTimer: 0,
        trail: [{ x: partial.x, y: partial.y }],
        attackerAttack: member.stats.attack,
        attackerSpAttack: member.stats.spAttack,
        attackerTypes: member.species.types,
        critChance: member.stats.critChance,
        ...partial,
        duration: scaledDuration,
      });
    };

    // Teleport move -> blink + warp star + AoE burst
    if (move.archetype === 'teleport') {
      this.warps.push({ x: f.x, y: f.y, elapsed: 0, duration: 0.35 });
      const blinkDist = Math.min(200, Math.max(120, move.range || 160));
      const dest = clampToRoundArena(
        f.x + dirX * blinkDist,
        f.y + dirY * blinkDist,
        ARENA_CENTER.x,
        ARENA_CENTER.y,
        this.arena.radius,
        metrics.hitboxRadius + 8,
      );
      f.x = dest.x;
      f.y = dest.y;
      f.invulnTimer = Math.max(f.invulnTimer, 0.28);
      this.warps.push({ x: f.x, y: f.y, elapsed: 0, duration: 0.35 });
      pushAtk({
        x: f.x,
        y: f.y,
        radius: Math.round(Math.max(46, (move.radius || 64) * totalScale)),
        duration: 0.3,
      });
      return;
    }

    // Physical melee / dash moves
    if (move.archetype === 'melee' || move.archetype === 'dash') {
      if (move.archetype === 'dash') {
        f.dashDirX = dirX;
        f.dashDirY = dirY;
        f.dashTimer = 0.22;
        f.vx = dirX * Math.max(360, move.speed || 420);
        f.vy = dirY * Math.max(360, move.speed || 420);
      } else {
        f.vx += dirX * 155;
        f.vy += dirY * 155;
      }
      pushAtk({
        x: ox,
        y: oy,
        radius: Math.round(Math.max(26, (move.radius || 36) * totalScale)),
        duration: Math.max(0.18, Math.min(0.28, move.duration || 0.22)),
      });
      this.spawnBurst(ox, oy, move.color, 6, 95);
      return;
    }

    // Native Beam / Cone / AoE moves (Kamehameha progressive travel & dramatic hold!)
    if (move.archetype === 'beam') {
      pushAtk({
        x: f.x,
        y: f.y,
        radius: Math.round(Math.max(16, (move.radius || 22) * totalScale)),
        length: Math.round(Math.max(240, Math.min(480, (move.range || 340) * (0.8 + pScale * 0.3)))),
        duration: Math.max(0.88, Math.min(1.18, (move.duration || 0.45) * 2.1)),
      });
      this.spawnBurst(ox, oy, move.color, 10, 120, 'spark');
      return;
    }

    if (move.archetype === 'cone') {
      pushAtk({
        x: f.x,
        y: f.y,
        radius: Math.round(Math.max(85, Math.min(220, (move.range || 138) * totalScale))),
        duration: Math.max(0.68, Math.min(0.92, (move.duration || 0.4) * 1.75)),
      });
      this.spawnBurst(ox, oy, move.color, 10, 120, 'spark');
      return;
    }

    if (move.archetype === 'aoe') {
      pushAtk({
        x: f.x,
        y: f.y,
        radius: Math.round(Math.max(62, Math.min(180, (move.radius || 90) * totalScale))),
        duration: Math.max(0.46, Math.min(0.68, (move.duration || 0.42) * 1.35)),
      });
      this.spawnBurst(f.x, f.y, move.color, 14, 150, 'spark');
      return;
    }

    // Special Projectile Multi-Patterns (slower, clearly dodgeable energy blasts!)
    const pattern: MovePattern = getMoveSpecialPattern(move) ?? 'single_blast';
    const baseSpeed = Math.max(125, Math.min(205, (move.speed || 320) * 0.48));
    const orbRadius = Math.round(Math.max(10, Math.min(28, (move.radius || 15) * totalScale)));

    if (pattern === 'sky_drop') {
      // Stronger Pokemon drop multiple staggered sky-drops; weaker drop 1 smaller one!
      const dropCount = pScale >= 1.2 ? 3 : pScale >= 0.92 ? 2 : 1;
      for (let i = 0; i < dropCount; i++) {
        const spreadR = i === 0 ? 0 : 48 * pScale;
        const ang = Math.random() * Math.PI * 2;
        const pos = clampToRoundArena(
          opp.x + Math.cos(ang) * spreadR,
          opp.y + Math.sin(ang) * spreadR,
          ARENA_CENTER.x,
          ARENA_CENTER.y,
          this.arena.radius,
          28,
        );
        const delay = 1.35 + i * 0.28;
        pushAtk({
          pattern: 'sky_drop',
          x: pos.x,
          y: pos.y,
          radius: Math.round(Math.max(26, Math.min(68, 36 * totalScale))),
          skyFallDelay: delay,
          duration: delay + 0.45,
        });
      }
      return;
    }

    if (pattern === 'area_eruption') {
      // Huge multi-zone area eruption for strong Pokemon, 2 compact ones for weaker!
      const count = pScale >= 1.18 ? 4 : pScale >= 0.9 ? 3 : 2;
      for (let i = 0; i < count; i++) {
        const ang = (Math.PI * 2 * i) / count + Math.random() * 0.4;
        const dist = i === 0 ? 12 : (48 + Math.random() * 36) * pScale;
        const pos = clampToRoundArena(
          opp.x + Math.cos(ang) * dist,
          opp.y + Math.sin(ang) * dist,
          ARENA_CENTER.x,
          ARENA_CENTER.y,
          this.arena.radius,
          28,
        );
        const delay = 0.95 + i * 0.16;
        pushAtk({
          pattern: 'area_eruption',
          x: pos.x,
          y: pos.y,
          radius: Math.round(Math.max(24, Math.min(64, 34 * totalScale))),
          skyFallDelay: delay,
          duration: delay + 0.42,
        });
      }
      return;
    }

    if (pattern === 'twin_helix') {
      for (const sign of [-1, 1]) {
        pushAtk({
          pattern: 'twin_helix',
          x: ox,
          y: oy,
          vx: dirX * (baseSpeed * 0.92),
          vy: dirY * (baseSpeed * 0.92),
          helixSign: sign,
          radius: orbRadius,
          duration: 1.35,
        });
      }
      return;
    }

    if (pattern === 'cross4') {
      const arms = pScale >= 1.25 ? 8 : 4;
      const baseAngle = Math.atan2(dirY, dirX);
      for (let i = 0; i < arms; i++) {
        const ang = baseAngle + (Math.PI * 2 * i) / arms;
        const dx = Math.cos(ang);
        const dy = Math.sin(ang);
        pushAtk({
          pattern: 'cross4',
          x: f.x + dx * spawnDist,
          y: f.y + dy * spawnDist,
          dirX: dx,
          dirY: dy,
          vx: dx * (baseSpeed * 0.88),
          vy: dy * (baseSpeed * 0.88),
          radius: orbRadius,
          duration: 1.15,
        });
      }
      return;
    }

    if (pattern === 'cone_horiz') {
      const count = pScale >= 1.15 ? 5 : 3;
      const baseAngle = Math.atan2(dirY, dirX);
      const halfSpread = 0.42 * Math.min(1.3, pScale);
      for (let i = 0; i < count; i++) {
        const t = i / (count - 1) - 0.5;
        const ang = baseAngle + t * halfSpread * 2;
        const dx = Math.cos(ang);
        const dy = Math.sin(ang);
        pushAtk({
          pattern: 'cone_horiz',
          x: f.x + dx * spawnDist,
          y: f.y + dy * spawnDist,
          dirX: dx,
          dirY: dy,
          vx: dx * (baseSpeed * 0.92),
          vy: dy * (baseSpeed * 0.92),
          phaseTimer: 0.24,
          radius: orbRadius,
          duration: 1.2,
        });
      }
      return;
    }

    if (pattern === 'nova_ring') {
      const count = pScale >= 1.2 ? 10 : pScale >= 0.9 ? 8 : 6;
      for (let i = 0; i < count; i++) {
        const ang = (Math.PI * 2 * i) / count;
        const dx = Math.cos(ang);
        const dy = Math.sin(ang);
        pushAtk({
          pattern: 'nova_ring',
          x: f.x + dx * spawnDist,
          y: f.y + dy * spawnDist,
          dirX: dx,
          dirY: dy,
          vx: dx * (baseSpeed * 0.78),
          vy: dy * (baseSpeed * 0.78),
          radius: Math.round(orbRadius * 0.95),
          duration: 1.05,
        });
      }
      return;
    }

    if (pattern === 'guided_barrage') {
      const count = pScale >= 1.15 ? 4 : pScale >= 0.88 ? 3 : 2;
      const baseAngle = Math.atan2(dirY, dirX);
      for (let i = 0; i < count; i++) {
        const offset = (i - (count - 1) / 2) * 0.45;
        const dx = Math.cos(baseAngle + offset);
        const dy = Math.sin(baseAngle + offset);
        pushAtk({
          pattern: 'guided_barrage',
          x: f.x + dx * spawnDist,
          y: f.y + dy * spawnDist,
          dirX: dx,
          dirY: dy,
          vx: dx * (baseSpeed * 0.78),
          vy: dy * (baseSpeed * 0.78),
          radius: Math.round(orbRadius * 0.92),
          duration: 1.65,
        });
      }
      return;
    }

    if (pattern === 'spiral_vortex') {
      const count = pScale >= 1.15 ? 5 : 3;
      for (let i = 0; i < count; i++) {
        const ang = (Math.PI * 2 * i) / count;
        pushAtk({
          pattern: 'spiral_vortex',
          x: f.x + Math.cos(ang) * 26,
          y: f.y + Math.sin(ang) * 26,
          spiralAngle: ang,
          spiralRadius: 26,
          radius: Math.round(orbRadius * 0.95),
          duration: 1.55,
        });
      }
      return;
    }

    if (pattern === 'homing_30') {
      pushAtk({
        pattern: 'homing_30',
        x: ox,
        y: oy,
        vx: dirX * (baseSpeed * 0.86),
        vy: dirY * (baseSpeed * 0.86),
        radius: Math.round(orbRadius * 1.08),
        duration: 1.55,
      });
      return;
    }

    // Default single_blast
    pushAtk({
      pattern: 'single_blast',
      x: ox,
      y: oy,
      vx: dirX * baseSpeed,
      vy: dirY * baseSpeed,
      radius: Math.round(orbRadius * 1.12),
      duration: 1.25,
    });
  }

  private integrateFighter(f: Fighter, dt: number): void {
    const member = this.getActiveMember(f);
    const metrics = computePokemonScale(member.species.heightM, member.species.widthRatio);

    // Apply movement + smooth physical knockback velocity with exponential ground friction
    f.x += (f.vx + f.kbVx) * dt;
    f.y += (f.vy + f.kbVy) * dt;

    const kbSpeed = Math.hypot(f.kbVx, f.kbVy);
    if (kbSpeed > 18) {
      const decay = Math.exp(-8.5 * dt);
      f.kbVx *= decay;
      f.kbVy *= decay;
      if (kbSpeed > 95 && f.z <= 2 && Math.random() < 0.45) {
        this.particles.push({
          x: f.x + (Math.random() - 0.5) * 14,
          y: f.y + 8 + (Math.random() - 0.5) * 6,
          vx: -f.kbVx * 0.15 + (Math.random() - 0.5) * 24,
          vy: -12 - Math.random() * 18,
          size: 4 + Math.random() * 4,
          endSize: 10 + Math.random() * 5,
          color: '#cbd5e1',
          alpha: 0.55,
          life: 0.28,
          maxLife: 0.28,
          kind: 'smoke',
        });
      }
    } else {
      f.kbVx = 0;
      f.kbVy = 0;
    }

    // Obstacle push-out (flying/jumping high skips low lakes & fences!)
    for (const obs of this.obstacles) {
      if (!obs.blocksMovement) continue;
      if (f.z > 20 && (obs.kind === 'lake' || obs.kind === 'fence')) continue;
      const dx = f.x - obs.x;
      const dy = f.y - obs.y;
      const rx = obs.rx + metrics.hitboxRadius * 0.8;
      const ry = obs.ry + metrics.hitboxRadius * 0.8;
      const nx = dx / rx;
      const ny = dy / ry;
      const d = Math.hypot(nx, ny);
      if (d < 1) {
        const push = d > 0.0001 ? 1 / d : 1;
        f.x = obs.x + nx * push * rx;
        f.y = obs.y + ny * push * ry;
      }
    }

    const clamped = clampToRoundArena(
      f.x,
      f.y,
      ARENA_CENTER.x,
      ARENA_CENTER.y,
      this.arena.radius,
      metrics.hitboxRadius + 6,
    );
    f.x = clamped.x;
    f.y = clamped.y;
  }

  private resolveFighterSeparation(): void {
    const pM = computePokemonScale(
      this.getActiveMember(this.player).species.heightM,
      this.getActiveMember(this.player).species.widthRatio,
    );
    const eM = computePokemonScale(
      this.getActiveMember(this.enemy).species.heightM,
      this.getActiveMember(this.enemy).species.widthRatio,
    );
    const minDist = (pM.hitboxRadius + eM.hitboxRadius) * 0.85;
    const dx = this.enemy.x - this.player.x;
    const dy = this.enemy.y - this.player.y;
    const dist = Math.hypot(dx, dy);
    if (dist < minDist && dist > 0.001) {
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
    for (let i = this.attacks.length - 1; i >= 0; i--) {
      const atk = this.attacks[i];
      // #6 Time Stop freezes opposing projectiles & beams in mid-air!
      if (this.timeStop && atk.owner !== this.timeStop.owner) continue;
      atk.elapsed += dt;
      atk.hitTickTimer = Math.max(0, atk.hitTickTimer - dt);

      const ownerFighter = atk.owner === 'player' ? this.player : this.enemy;
      const targetFighter = atk.owner === 'player' ? this.enemy : this.player;

      const isOrbPattern =
        atk.pattern === 'single_blast' ||
        atk.pattern === 'twin_helix' ||
        atk.pattern === 'cross4' ||
        atk.pattern === 'cone_horiz' ||
        atk.pattern === 'homing_30' ||
        atk.pattern === 'nova_ring' ||
        atk.pattern === 'guided_barrage' ||
        atk.pattern === 'spiral_vortex';

      if (atk.pattern === 'spiral_vortex') {
        atk.spiralAngle = (atk.spiralAngle ?? 0) + dt * 5.2;
        atk.spiralRadius = (atk.spiralRadius ?? 26) + dt * 155 * (atk.powerScale ?? 1);
        atk.x = atk.originX + Math.cos(atk.spiralAngle) * atk.spiralRadius;
        atk.y = atk.originY + Math.sin(atk.spiralAngle) * atk.spiralRadius;
      } else if (isOrbPattern || atk.move.archetype === 'projectile') {
        // Pattern-specific steering!
        if (atk.pattern === 'twin_helix' && atk.baseDirX !== undefined && atk.baseDirY !== undefined) {
          const perpX = -atk.baseDirY;
          const perpY = atk.baseDirX;
          const wave = Math.cos(atk.elapsed * 16) * 195 * (atk.helixSign ?? 1);
          atk.x += (atk.vx + perpX * wave) * dt;
          atk.y += (atk.vy + perpY * wave) * dt;
        } else if (atk.pattern === 'homing_30' && atk.elapsed < 1.15) {
          const speed = Math.hypot(atk.vx, atk.vy) || 320;
          const tdx = targetFighter.x - atk.x;
          const tdy = targetFighter.y - atk.y;
          const tdist = Math.hypot(tdx, tdy) || 1;
          const desiredX = tdx / tdist;
          const desiredY = tdy / tdist;
          const turn = Math.min(1, dt * 3.4);
          atk.dirX = atk.dirX * (1 - turn) + desiredX * turn;
          atk.dirY = atk.dirY * (1 - turn) + desiredY * turn;
          const dlen = Math.hypot(atk.dirX, atk.dirY) || 1;
          atk.dirX /= dlen;
          atk.dirY /= dlen;
          atk.vx = atk.dirX * speed;
          atk.vy = atk.dirY * speed;
          atk.x += atk.vx * dt;
          atk.y += atk.vy * dt;
        } else if (atk.pattern === 'guided_barrage' && atk.elapsed < 1.35) {
          const speed = Math.hypot(atk.vx, atk.vy) || 300;
          const tdx = targetFighter.x - atk.x;
          const tdy = targetFighter.y - atk.y;
          const tdist = Math.hypot(tdx, tdy) || 1;
          const turn = Math.min(1, dt * 4.2);
          atk.dirX = atk.dirX * (1 - turn) + (tdx / tdist) * turn;
          atk.dirY = atk.dirY * (1 - turn) + (tdy / tdist) * turn;
          const dlen = Math.hypot(atk.dirX, atk.dirY) || 1;
          atk.dirX /= dlen;
          atk.dirY /= dlen;
          atk.vx = atk.dirX * speed;
          atk.vy = atk.dirY * speed;
          atk.x += atk.vx * dt;
          atk.y += atk.vy * dt;
        } else {
          atk.x += atk.vx * dt;
          atk.y += atk.vy * dt;
        }

        // Record tapered ribbon trail positions
        if (!atk.trail) atk.trail = [];
        const lastPt = atk.trail[atk.trail.length - 1];
        if (!lastPt || Math.hypot(atk.x - lastPt.x, atk.y - lastPt.y) > 4) {
          atk.trail.push({ x: atk.x, y: atk.y });
          if (atk.trail.length > 10) atk.trail.shift();
        }

        // Elemental trail particles (additive sparks & wisps)
        if (Math.random() < 0.72) {
          this.particles.push({
            x: atk.x + (Math.random() - 0.5) * 8,
            y: atk.y + (Math.random() - 0.5) * 8,
            vx: -atk.vx * 0.14 + (Math.random() - 0.5) * 34,
            vy: -atk.vy * 0.14 + (Math.random() - 0.5) * 34,
            size: 2.5 + Math.random() * 3.2,
            color: Math.random() < 0.4 ? atk.move.coreColor : atk.move.color,
            alpha: 0.9,
            life: 0.22,
            maxLife: 0.22,
            kind: Math.random() < 0.55 ? 'spark' : 'orb',
            additive: true,
          });
        }

        // Obstacle collision
        let blocked = false;
        for (const obs of this.obstacles) {
          if (!obs.blocksProjectiles) continue;
          const nx = (atk.x - obs.x) / (obs.rx + atk.radius * 0.4);
          const ny = (atk.y - obs.y) / (obs.ry + atk.radius * 0.4);
          if (nx * nx + ny * ny < 1) {
            blocked = true;
            break;
          }
        }
        const outOfArena =
          Math.hypot(atk.x - ARENA_CENTER.x, atk.y - ARENA_CENTER.y) > this.arena.radius + 14;
        if (blocked || outOfArena) {
          this.spawnShockRing(atk.x, atk.y, atk.move.color, 6, Math.max(22, atk.radius * 1.4), 0.22);
          this.spawnBurst(atk.x, atk.y, atk.move.color, 10, 145, 'spark');
          this.attacks.splice(i, 1);
          continue;
        }

        // Shadow Clone interception!
        let interceptedClone = false;
        for (let ci = this.clones.length - 1; ci >= 0; ci--) {
          const clone = this.clones[ci];
          if (clone.owner === atk.owner) continue;
          if (Math.hypot(atk.x - clone.x, atk.y - clone.y) < atk.radius + 20) {
            this.poofClone(ci);
            this.spawnBurst(atk.x, atk.y, atk.move.color, 10, 120);
            interceptedClone = true;
            break;
          }
        }
        if (interceptedClone) {
          this.attacks.splice(i, 1);
          continue;
        }
      } else if (atk.move.archetype === 'dash' || atk.move.archetype === 'melee') {
        const m = computePokemonScale(
          this.getActiveMember(ownerFighter).species.heightM,
          this.getActiveMember(ownerFighter).species.widthRatio,
        );
        atk.x = ownerFighter.x + atk.dirX * (m.hitboxRadius + 12);
        atk.y = ownerFighter.y + atk.dirY * (m.hitboxRadius + 12);
      } else if (atk.move.archetype === 'beam' || atk.move.archetype === 'cone') {
        atk.originX = ownerFighter.x;
        atk.originY = ownerFighter.y;
        atk.x = ownerFighter.x;
        atk.y = ownerFighter.y;
        // #9 Steerable Sweeping Beam: smoothly pivot beam toward caster's aim & carve ground decals!
        if (atk.move.archetype === 'beam') {
          const curAng = Math.atan2(atk.dirY, atk.dirX);
          const wantAng = Math.atan2(ownerFighter.facingY, ownerFighter.facingX);
          let diff = wantAng - curAng;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          const maxTurn = 0.92 * dt;
          const nextAng = curAng + Math.max(-maxTurn, Math.min(maxTurn, diff));
          atk.dirX = Math.cos(nextAng);
          atk.dirY = Math.sin(nextAng);
          if (Math.random() < 0.22) {
            const curLen = atk.length * Math.min(1, atk.elapsed / BEAM_EXTEND_SEC);
            this.spawnGroundDecal(
              atk.originX + atk.dirX * curLen,
              atk.originY + atk.dirY * curLen,
              atk.move.type,
              atk.move.color,
              16,
            );
          }
        }
      }

      if (atk.elapsed >= atk.duration) {
        this.attacks.splice(i, 1);
      }
    }

    // Attack Power Hierarchy: stronger attacks trump weaker ones; same-tier attacks CLASH EXPLODE!
    this.resolveAttackClashes();

    // Hit checks against fighters for all surviving attacks
    for (let i = this.attacks.length - 1; i >= 0; i--) {
      const atk = this.attacks[i];
      if (this.timeStop && atk.owner !== this.timeStop.owner) continue;
      const ownerFighter = atk.owner === 'player' ? this.player : this.enemy;
      const targetFighter = atk.owner === 'player' ? this.enemy : this.player;
      const isOrbPattern =
        atk.pattern === 'single_blast' ||
        atk.pattern === 'twin_helix' ||
        atk.pattern === 'cross4' ||
        atk.pattern === 'cone_horiz' ||
        atk.pattern === 'homing_30' ||
        atk.pattern === 'nova_ring' ||
        atk.pattern === 'guided_barrage' ||
        atk.pattern === 'spiral_vortex';

      if (this.checkAttackHit(atk, targetFighter)) {
        const reflected = this.applyAttackHit(atk, ownerFighter, targetFighter);
        if (!reflected && (isOrbPattern || atk.move.archetype === 'projectile')) {
          this.attacks.splice(i, 1);
        }
      }
    }
  }

  private resolveAttackClashes(): void {
    const n = this.attacks.length;
    if (n < 2) return;
    const destroyed = new Set<number>();

    for (let i = 0; i < n; i++) {
      const a = this.attacks[i];
      if (destroyed.has(a.id) || !this.isClashableAttack(a)) continue;

      for (let j = i + 1; j < n; j++) {
        const b = this.attacks[j];
        if (b.owner === a.owner || destroyed.has(b.id) || !this.isClashableAttack(b)) continue;

        const hitPt = this.getAttackCollisionPoint(a, b);
        if (!hitPt) continue;

        if (a.tier > b.tier) {
          // Stronger attack nullifies/trumps the weaker attack!
          destroyed.add(b.id);
          arenaSfx.attackTrumped();
          this.addSuperGauge(a.owner === 'player' ? this.player : this.enemy, 12);
          this.spawnShockRing(hitPt.x, hitPt.y, a.move.coreColor, 8, Math.max(30, b.radius * 1.8), 0.24);
          this.spawnBurst(hitPt.x, hitPt.y, b.move.color, 12, 165, 'spark');
          this.spawnFloatingText(hitPt.x, hitPt.y - 24, 'TRUMPED!', a.move.coreColor, 1.05);
        } else if (b.tier > a.tier) {
          destroyed.add(a.id);
          arenaSfx.attackTrumped();
          this.addSuperGauge(b.owner === 'player' ? this.player : this.enemy, 12);
          this.spawnShockRing(hitPt.x, hitPt.y, b.move.coreColor, 8, Math.max(30, a.radius * 1.8), 0.24);
          this.spawnBurst(hitPt.x, hitPt.y, a.move.color, 12, 165, 'spark');
          this.spawnFloatingText(hitPt.x, hitPt.y - 24, 'TRUMPED!', b.move.coreColor, 1.05);
          break;
        } else {
          this.addSuperGauge(this.player, 16);
          this.addSuperGauge(this.enemy, 16);

          // #2 Interactive Beam Struggle Tug-of-War when two Beams or two Tier-4 Ultimates clash!
          const isEpicStruggle =
            !this.beamStruggle &&
            ((a.move.archetype === 'beam' && b.move.archetype === 'beam') ||
              (a.tier >= 4 && b.tier >= 4));
          if (isEpicStruggle) {
            const pAtk = a.owner === 'player' ? a : b;
            const eAtk = a.owner === 'enemy' ? a : b;
            arenaSfx.superFlash();
            this.beamStruggle = {
              playerAttackId: pAtk.id,
              enemyAttackId: eAtk.id,
              balance: 0,
              elapsed: 0,
              maxDuration: 2.5,
              clashX: hitPt.x,
              clashY: hitPt.y,
              playerColor: pAtk.move.color,
              enemyColor: eAtk.move.color,
              aiPushTimer: 0.22,
            };
            return;
          }

          // Same power tier -> MASSIVE CLASH EXPLOSION (ElevenLabs SFX + Big Explosion VFX!)
          destroyed.add(a.id);
          destroyed.add(b.id);
          arenaSfx.clashExplosion();
          this.spawnVfxBurst('big-explosion', hitPt.x, hitPt.y, 1.25 + a.tier * 0.2, 0, true);
          this.spawnShockRing(hitPt.x, hitPt.y, '#fde047', 12, 72 + a.tier * 18, 0.36);
          this.spawnShockRing(hitPt.x, hitPt.y, '#ffffff', 6, 46 + a.tier * 12, 0.26);
          this.spawnBurst(hitPt.x, hitPt.y, '#fde047', 22, 240, 'spark');
          this.spawnBurst(hitPt.x, hitPt.y, a.move.color, 10, 175, 'smoke');
          this.decals.push({
            x: hitPt.x,
            y: hitPt.y,
            radius: 32 + a.tier * 8,
            kind: 'crater',
            color: '#f97316',
            life: 6.0,
            maxLife: 6.0,
            seed: Math.random() * 100,
          });
          this.shakeIntensity = Math.max(this.shakeIntensity, 10 + a.tier * 3);
          this.hitstopTimer = Math.max(this.hitstopTimer, 0.065);
          this.camZoomKick = Math.max(this.camZoomKick, 0.045);
          this.spawnFloatingText(hitPt.x, hitPt.y - 30, 'CLASH!!', '#fde047', 1.45);
          break;
        }
      }
    }

    if (destroyed.size > 0) {
      for (let i = this.attacks.length - 1; i >= 0; i--) {
        if (destroyed.has(this.attacks[i].id)) {
          this.attacks.splice(i, 1);
        }
      }
    }
  }

  private isClashableAttack(atk: ActiveAttack): boolean {
    if (atk.move.archetype === 'teleport') return false;
    if (atk.pattern === 'sky_drop' || atk.pattern === 'area_eruption') {
      const delay = atk.skyFallDelay ?? 1.1;
      return atk.elapsed >= delay;
    }
    return true;
  }

  private getAttackEffectiveRadius(atk: ActiveAttack): number {
    if (atk.move.archetype === 'aoe') {
      const progress = Math.min(1, atk.elapsed / Math.max(0.05, atk.duration));
      return atk.radius * (0.35 + 0.65 * progress);
    }
    if (atk.move.archetype === 'cone') {
      return atk.radius * Math.min(1, atk.elapsed / CONE_EXTEND_SEC);
    }
    return atk.radius;
  }

  private getAttackCollisionPoint(a: ActiveAttack, b: ActiveAttack): { x: number; y: number } | null {
    const aBeam = a.move.archetype === 'beam';
    const bBeam = b.move.archetype === 'beam';

    if (aBeam && bBeam) {
      const lenA = a.length * Math.min(1, a.elapsed / BEAM_EXTEND_SEC);
      const lenB = b.length * Math.min(1, b.elapsed / BEAM_EXTEND_SEC);
      const steps = 6;
      const threshold = a.radius + b.radius + 6;
      for (let sa = 1; sa <= steps; sa++) {
        const ax = a.originX + a.dirX * ((lenA * sa) / steps);
        const ay = a.originY + a.dirY * ((lenA * sa) / steps);
        const dx = ax - b.originX;
        const dy = ay - b.originY;
        const proj = Math.max(0, Math.min(lenB, dx * b.dirX + dy * b.dirY));
        const cx = b.originX + b.dirX * proj;
        const cy = b.originY + b.dirY * proj;
        if (Math.hypot(ax - cx, ay - cy) <= threshold) {
          return { x: (ax + cx) * 0.5, y: (ay + cy) * 0.5 };
        }
      }
      return null;
    }

    if (aBeam || bBeam) {
      const beam = aBeam ? a : b;
      const other = aBeam ? b : a;
      const len = beam.length * Math.min(1, beam.elapsed / BEAM_EXTEND_SEC);
      if (len < 8) return null;
      const dx = other.x - beam.originX;
      const dy = other.y - beam.originY;
      const proj = Math.max(0, Math.min(len, dx * beam.dirX + dy * beam.dirY));
      const cx = beam.originX + beam.dirX * proj;
      const cy = beam.originY + beam.dirY * proj;
      const otherR = this.getAttackEffectiveRadius(other);
      if (Math.hypot(other.x - cx, other.y - cy) <= beam.radius + otherR + 4) {
        return { x: (other.x + cx) * 0.5, y: (other.y + cy) * 0.5 };
      }
      return null;
    }

    if (a.move.archetype === 'cone' || b.move.archetype === 'cone') {
      const cone = a.move.archetype === 'cone' ? a : b;
      const other = a.move.archetype === 'cone' ? b : a;
      const curR = this.getAttackEffectiveRadius(cone);
      const otherR = this.getAttackEffectiveRadius(other);
      const dx = other.x - cone.originX;
      const dy = other.y - cone.originY;
      const dist = Math.hypot(dx, dy);
      if (dist > curR + otherR) return null;
      const dot = (dx / Math.max(1, dist)) * cone.dirX + (dy / Math.max(1, dist)) * cone.dirY;
      const halfAngle = cone.move.coneAngle ?? 0.52;
      if (dot >= Math.cos(halfAngle + 0.12)) {
        return { x: other.x, y: other.y };
      }
      return null;
    }

    const rA = this.getAttackEffectiveRadius(a);
    const rB = this.getAttackEffectiveRadius(b);
    if (Math.hypot(a.x - b.x, a.y - b.y) <= rA + rB + 4) {
      return { x: (a.x + b.x) * 0.5, y: (a.y + b.y) * 0.5 };
    }
    return null;
  }

  private checkAttackHit(atk: ActiveAttack, target: Fighter): boolean {
    if (target.invulnTimer > 0) return false;

    // Sky-Drop & Area Eruption only detonate once the falling object lands!
    if (atk.pattern === 'sky_drop' || atk.pattern === 'area_eruption') {
      const delay = atk.skyFallDelay ?? 1.1;
      if (atk.elapsed < delay || atk.hasHit) return false;
      const tM = computePokemonScale(
        this.getActiveMember(target).species.heightM,
        this.getActiveMember(target).species.widthRatio,
      );
      return Math.hypot(target.x - atk.x, target.y - atk.y) <= atk.radius + tM.hitboxRadius;
    }

    // Jumping high dodges ground attacks!
    if (target.z > 18 && atk.move.archetype !== 'beam') {
      return false;
    }

    if (atk.move.archetype === 'beam') {
      if (atk.hitTickTimer > 0) return false;
    } else if (atk.hasHit) {
      return false;
    }

    const tMember = this.getActiveMember(target);
    const tMetrics = computePokemonScale(tMember.species.heightM, tMember.species.widthRatio);
    const tr = tMetrics.hitboxRadius;

    if (atk.move.archetype === 'beam') {
      const grow = Math.min(1, atk.elapsed / BEAM_EXTEND_SEC);
      const curLen = atk.length * grow;
      const dx = target.x - atk.originX;
      const dy = target.y - atk.originY;
      const proj = dx * atk.dirX + dy * atk.dirY;
      if (proj < 0 || proj > curLen) return false;
      const perp = Math.abs(dx * -atk.dirY + dy * atk.dirX);
      return perp <= atk.radius + tr;
    }

    if (atk.move.archetype === 'cone') {
      const grow = Math.min(1, atk.elapsed / CONE_EXTEND_SEC);
      const curRadius = atk.radius * grow;
      const dx = target.x - atk.originX;
      const dy = target.y - atk.originY;
      const dist = Math.hypot(dx, dy);
      if (dist > curRadius + tr) return false;
      const dot = (dx / Math.max(1, dist)) * atk.dirX + (dy / Math.max(1, dist)) * atk.dirY;
      const halfAngle = atk.move.coneAngle ?? 0.52;
      return dot >= Math.cos(halfAngle);
    }

    if (atk.move.archetype === 'aoe' || atk.move.archetype === 'teleport') {
      const progress = Math.min(1, atk.elapsed / Math.max(0.05, atk.duration));
      const curRadius = atk.radius * (0.35 + 0.65 * progress);
      return Math.hypot(target.x - atk.x, target.y - atk.y) <= curRadius + tr;
    }

    return Math.hypot(target.x - atk.x, target.y - atk.y) <= atk.radius + tr;
  }

  private applyAttackHit(atk: ActiveAttack, attacker: Fighter, target: Fighter): boolean {
    const targetMember = this.getActiveMember(target);
    const attackerMember = this.getActiveMember(attacker);

    // #13 Witch Time Perfect-Parry Counter!
    if (target.witchParryTimer > 0) {
      target.witchParryTimer = 0;
      target.invulnTimer = Math.max(target.invulnTimer, 0.45);
      attacker.witchSlowTimer = 2.4;
      atk.hasHit = true;
      arenaSfx.witchParry();
      this.addSuperGauge(target, 22);
      this.spawnVfxBurst('parry', target.x, target.y - 6, 1.5, 0, true);
      this.spawnShockRing(target.x, target.y, '#c084fc', 12, 95, 0.36);
      this.spawnFloatingText(target.x, target.y - 46, 'WITCH TIME!!', '#c084fc', 1.45);
      this.hitstopTimer = Math.max(this.hitstopTimer, 0.08);
      return false;
    }

    // #14 Mirror Coat / Full Counter Reflection!
    if (target.mirrorCoatTimer > 0 && (atk.vx !== 0 || atk.vy !== 0)) {
      atk.owner = target.side;
      atk.vx = -atk.vx * 1.5;
      atk.vy = -atk.vy * 1.5;
      atk.dirX = -atk.dirX;
      atk.dirY = -atk.dirY;
      atk.originX = target.x;
      atk.originY = target.y;
      atk.elapsed = 0;
      atk.hasHit = false;
      atk.tier = Math.min(4, atk.tier + 1) as AttackTier;
      atk.chargeMult = (atk.chargeMult ?? 1.0) * 1.35;
      arenaSfx.mirrorReflect();
      this.addSuperGauge(target, 18);
      this.spawnVfxBurst('force-field', target.x, target.y - 6, 1.45, 0, true);
      this.spawnFloatingText(target.x, target.y - 46, 'REFLECTED!!', '#67e8f9', 1.4);
      this.hitstopTimer = Math.max(this.hitstopTimer, 0.06);
      return true;
    }

    const eff = getTypeMultiplier(atk.move.type, targetMember.species.types);
    const isStab = atk.attackerTypes.includes(atk.move.type);
    const isCrit = Math.random() < atk.critChance;

    // Multi-orb patterns & beams scale per-orb damage cleanly so total damage stays balanced & thrilling
    const patternScale =
      atk.isDecoy
        ? 0.35
        : atk.move.archetype === 'beam'
          ? 0.36
          : atk.pattern === 'nova_ring' || atk.pattern === 'guided_barrage' || atk.pattern === 'spiral_vortex'
            ? 0.52
            : atk.pattern === 'cone_horiz' || atk.pattern === 'twin_helix' || atk.pattern === 'cross4'
              ? 0.65
              : atk.pattern === 'area_eruption'
                ? 0.72
                : 1.0;

    // #19 Elemental Combo / Spell Fusion Reactions!
    const reaction = checkElementalReaction(
      target.primedElement,
      atk.move.type,
      atk.move.category === 'physical',
    );
    const reactionMult = reaction ? reaction.bonusMult : 1.0;
    const despMult = attacker.desperationActive ? 1.3 : 1.0;
    const domainMult = this.domain?.owner === attacker.side ? 1.22 : 1.0;

    const rawDamage = calculateDamage({
      level: BATTLE_LEVEL,
      defenderLevel: BATTLE_LEVEL,
      power: atk.move.power,
      isPhysical: atk.move.category === 'physical',
      attacker: attackerMember.stats,
      defender: targetMember.stats,
      stab: isStab ? 1.5 : 1.0,
      typeMultiplier: eff,
      isCrit,
      extraMultiplier: patternScale * (atk.chargeMult ?? 1.0) * reactionMult * despMult * domainMult,
    });
    const dmg = eff === 0 ? 0 : Math.max(1, rawDamage);

    if (atk.move.archetype === 'beam') {
      atk.hitTickTimer = 0.13;
    } else {
      atk.hasHit = true;
    }

    // Smooth velocity-based knockback (never instant teleport!)
    const kb = Math.min(340, (atk.move.knockback || 145) * (atk.chargeMult ?? 1.0)) *
      (atk.move.archetype === 'beam' ? 0.45 : 1.05);
    const kdx = target.x - atk.originX;
    const kdy = target.y - atk.originY;
    const klen = Math.hypot(kdx, kdy) || 1;
    const knx = kdx / klen;
    const kny = kdy / klen;

    // #6 Time Stop: hits against frozen enemy queue up & explode all at once when time resumes!
    if (this.timeStop && this.timeStop.owner === attacker.side) {
      this.timeStop.queuedHits.push({
        targetSide: target.side,
        damage: dmg,
        kbX: knx * kb,
        kbY: kny * kb,
        color: atk.move.color,
        x: target.x,
        y: target.y,
      });
      arenaSfx.hit(eff, isCrit);
      this.spawnBurst(target.x, target.y, '#38bdf8', 8, 130, 'spark');
      this.spawnFloatingText(target.x, target.y - 34, `STORED ${dmg}`, '#38bdf8', 1.0);
      return false;
    }

    // Trigger #19 Elemental Reaction visuals or prime element for next hit
    if (reaction) {
      target.primedElement = null;
      target.primedTimer = 0;
      if (reaction.stunSec > 0) target.snaredTimer = Math.max(target.snaredTimer, reaction.stunSec);
      this.spawnShockRing(target.x, target.y, reaction.color, 14, reaction.aoeRadius, 0.34);
      this.spawnVfxBurst('plasma-explosion', target.x, target.y - 8, 1.35, 0, true);
      this.spawnFloatingText(target.x, target.y - 54, reaction.name, reaction.color, 1.38);
    } else if (atk.move.type !== 'normal') {
      target.primedElement = atk.move.type;
      target.primedTimer = 4.5;
    }

    targetMember.hp = Math.max(0, targetMember.hp - dmg);
    target.hitFlashTimer = 0.14;
    if (dmg > 0) {
      target.hurtTimer = Math.max(target.hurtTimer, atk.move.archetype === 'beam' ? 0.14 : 0.24);
    }

    if (atk.move.mpCost === 0 && !atk.isDecoy) {
      attackerMember.mp = Math.min(attackerMember.maxMp, attackerMember.mp + 12);
    }

    // Fill Super Gauge on combat exchange
    if (!atk.isDecoy) {
      this.addSuperGauge(attacker, atk.move.archetype === 'beam' ? 4 : 11);
      this.addSuperGauge(target, atk.move.archetype === 'beam' ? 3 : 9);
    }

    target.kbVx += knx * kb;
    target.kbVy += kny * kb;

    if (attacker.side === 'player') {
      this.damageDealt += dmg;
    } else {
      this.damageTaken += dmg;
    }

    const isHeavy = eff > 1.2 || isCrit || dmg >= targetMember.maxHp * 0.22 || (atk.chargeMult ?? 1) > 1.2;

    arenaSfx.hit(eff, isCrit);
    this.spawnBurst(target.x, target.y, atk.move.color, isHeavy ? 18 : 11, isHeavy ? 230 : 175, 'spark');
    this.spawnBurst(target.x, target.y, atk.move.coreColor, isHeavy ? 8 : 5, isHeavy ? 160 : 115, 'shard');
    this.spawnShockRing(
      target.x,
      target.y,
      isCrit ? '#fde047' : atk.move.coreColor,
      8,
      isHeavy ? 56 : 36,
      isHeavy ? 0.28 : 0.2,
    );
    if (isHeavy || atk.move.mpCost > 0) {
      this.spawnGroundDecal(target.x, target.y + 8, atk.move.type, atk.move.color, isHeavy ? 34 : 24);
      this.spawnVfxBurst(
        isCrit || eff > 1.2 ? 'crit-hit' : 'plasma-explosion',
        target.x,
        target.y - 6,
        isHeavy ? 1.15 : 0.85,
        Math.atan2(kny, knx),
        true,
      );
    }

    const dmgColor = eff > 1.2 ? '#fde047' : eff < 0.8 ? '#94a3b8' : isCrit ? '#fb923c' : '#ffffff';
    const label =
      eff === 0
        ? 'IMMUNE'
        : isCrit
          ? `${dmg}! CRIT`
          : eff > 1.2
            ? `${dmg}! SUPER`
            : eff < 0.8
              ? `${dmg} RESIST`
              : `${dmg}`;
    this.spawnFloatingText(
      target.x + (Math.random() - 0.5) * 18,
      target.y - 32,
      label,
      dmgColor,
      eff > 1.2 || isCrit ? 1.25 : 1.0,
    );

    // Directional camera punch + micro-hitstop + dynamic zoom kick
    const punch = isHeavy ? 10 : 4.5;
    this.camPunchX += knx * punch;
    this.camPunchY += kny * punch;

    if (isHeavy) {
      this.shakeIntensity = Math.min(12, this.shakeIntensity + 7.2);
      this.hitstopTimer = Math.max(this.hitstopTimer, 0.052);
      this.camZoomKick = Math.min(0.065, this.camZoomKick + 0.042);
    } else {
      this.shakeIntensity = Math.min(7, this.shakeIntensity + 3.2);
      if (atk.move.archetype !== 'beam') {
        this.hitstopTimer = Math.max(this.hitstopTimer, 0.022);
      }
    }

    if (targetMember.hp <= 0) {
      const aliveLeft = target.team.filter((m) => !m.fainted && m !== targetMember).length;
      // #4 Dramatic Finish when a Tier 4 Ultimate lands the final KO blow!
      if (atk.tier >= 4 && aliveLeft === 0 && !this.dramaticFinish) {
        targetMember.fainted = true;
        if (target.side === 'enemy') this.kosScored++;
        arenaSfx.dramaticFinish();
        this.spawnVfxBurst('nuke', target.x, target.y - 10, 2.0, 0, true);
        this.dramaticFinish = {
          winner: attacker.side,
          moveName: atk.move.name,
          color: atk.move.color,
          impactX: target.x,
          impactY: target.y,
          elapsed: 0,
          duration: 1.5,
        };
        this.emitHud();
        return false;
      }
      this.handleKnockout(target);
    }
    this.emitHud();
    return false;
  }

  private updateClones(dt: number): void {
    for (let i = this.clones.length - 1; i >= 0; i--) {
      const c = this.clones[i];
      c.life -= dt;
      if (c.life <= 0) {
        this.poofClone(i);
        continue;
      }
      const owner = c.owner === 'player' ? this.player : this.enemy;
      const target = c.owner === 'player' ? this.enemy : this.player;
      const anchor = c.isIllusion ? target : owner;

      c.orbitAngle += dt * (c.isIllusion ? 2.6 : 1.9);
      const orbitR = c.isIllusion ? 84 : 66;
      const desiredX = anchor.x + Math.cos(c.orbitAngle) * orbitR;
      const desiredY = anchor.y + Math.sin(c.orbitAngle) * orbitR;
      c.x += (desiredX - c.x) * Math.min(1, dt * 6);
      c.y += (desiredY - c.y) * Math.min(1, dt * 6);

      const dx = target.x - c.x;
      const dy = target.y - c.y;
      const d = Math.hypot(dx, dy) || 1;
      c.facingX = dx / d;
      c.facingY = dy / d;

      c.shootTimer -= dt;
      if (c.shootTimer <= 0) {
        c.shootTimer = 1.35;
        const ownerMember = this.getActiveMember(owner);
        const mv = this.getMoveDef(c.species, 1);
        this.attacks.push({
          id: this.nextEntityId++,
          owner: c.owner,
          move: mv,
          tier: 1,
          pattern: 'single_blast',
          x: c.x + c.facingX * 16,
          y: c.y + c.facingY * 16,
          originX: c.x,
          originY: c.y,
          vx: c.facingX * 330,
          vy: c.facingY * 330,
          dirX: c.facingX,
          dirY: c.facingY,
          radius: 11,
          length: 0,
          elapsed: 0,
          duration: 1.0,
          powerScale: 0.72,
          isDecoy: true,
          hasHit: false,
          hitTickTimer: 0,
          attackerAttack: ownerMember.stats.attack,
          attackerSpAttack: ownerMember.stats.spAttack,
          attackerTypes: c.species.types,
          critChance: 0.05,
        });
      }
    }
  }

  private poofClone(index: number): void {
    const c = this.clones[index];
    this.spawnBurst(c.x, c.y, c.isIllusion ? '#c084fc' : '#f1f5f9', 16, 130);
    this.spawnFloatingText(c.x, c.y - 26, 'POOF!', c.isIllusion ? '#e879f9' : '#e2e8f0', 0.9);
    this.clones.splice(index, 1);
  }

  private updateTraps(dt: number): void {
    for (let i = this.traps.length - 1; i >= 0; i--) {
      const trap = this.traps[i];
      trap.life -= dt;
      trap.armTimer = Math.max(0, trap.armTimer - dt);
      if (trap.life <= 0) {
        this.traps.splice(i, 1);
        continue;
      }
      if (trap.armTimer > 0) continue;

      const target = trap.owner === 'player' ? this.enemy : this.player;
      if (target.z > 18 || target.invulnTimer > 0) continue;
      const tMember = this.getActiveMember(target);
      const tMetrics = computePokemonScale(tMember.species.heightM, tMember.species.widthRatio);

      if (Math.hypot(target.x - trap.x, target.y - trap.y) <= trap.radius + tMetrics.hitboxRadius) {
        // Detonate trap!
        const eff = getTypeMultiplier(trap.moveType, tMember.species.types);
        const dmg = calculateDamage({
          level: BATTLE_LEVEL,
          defenderLevel: BATTLE_LEVEL,
          power: trap.power,
          isPhysical: false,
          attacker: trap.attackerStats,
          defender: tMember.stats,
          stab: 1.25,
          typeMultiplier: eff,
          isCrit: false,
          extraMultiplier: 0.85,
        });
        tMember.hp = Math.max(0, tMember.hp - dmg);
        target.hitFlashTimer = 0.16;
        target.snaredTimer = Math.max(target.snaredTimer, 1.45);

        if (trap.owner === 'player') this.damageDealt += dmg;
        else this.damageTaken += dmg;

        arenaSfx.hit(eff, true);
        this.shakeIntensity = Math.min(10, this.shakeIntensity + 6);
        this.spawnBurst(trap.x, trap.y, trap.color, 22, 195);
        this.spawnFloatingText(trap.x, trap.y - 34, `TRAP! -${dmg} SNARED`, '#fde047', 1.15);
        this.traps.splice(i, 1);

        if (tMember.hp <= 0) {
          this.handleKnockout(target);
        }
        this.emitHud();
      }
    }
  }

  private updateWarps(dt: number): void {
    for (let i = this.warps.length - 1; i >= 0; i--) {
      this.warps[i].elapsed += dt;
      if (this.warps[i].elapsed >= this.warps[i].duration) {
        this.warps.splice(i, 1);
      }
    }
  }

  private handleKnockout(f: Fighter): void {
    const member = this.getActiveMember(f);
    member.fainted = true;
    arenaSfx.ko();
    this.shakeIntensity = 12;
    this.hitstopTimer = 0.09;
    this.camZoomKick = Math.min(0.08, this.camZoomKick + 0.06);
    this.spawnVfxBurst('big-explosion', f.x, f.y - 8, 1.2, 0, false);
    this.spawnShockRing(f.x, f.y, '#fde047', 12, 84, 0.35);
    this.spawnBurst(f.x, f.y, TYPE_COLORS[member.species.types[0]] ?? '#f8fafc', 32, 230, 'spark');
    this.spawnFloatingText(f.x, f.y - 45, `${member.species.name.toUpperCase()} KO!`, '#f87171', 1.35);

    if (f.side === 'enemy') {
      this.kosScored++;
    }

    const nextIdx = this.findNextAliveIndex(f, 1);
    if (nextIdx !== -1) {
      f.activeIndex = nextIdx;
      f.selectedSpecialSlot = 1;
      f.invulnTimer = 1.2;
      f.castTimer = 0;
      f.castMove = null;
      f.dashTimer = 0;
      f.specialChargeTimer = 0;
      this.syncFighterProfile(f);

      const next = this.getActiveMember(f);
      this.spawnBurst(f.x, f.y, '#38bdf8', 20, 150);
      this.spawnFloatingText(f.x, f.y - 68, `${next.species.name.toUpperCase()} ENTERS!`, '#e2e8f0', 1.05);
      return;
    }

    this.finishMatch(f.side === 'enemy' ? 'player' : 'enemy');
  }

  private finishMatch(winner: 'player' | 'enemy'): void {
    if (this.ended) return;
    this.ended = true;
    if (winner === 'player') arenaSfx.victory();
    else arenaSfx.defeat();

    const playerSurvivors = this.player.team.filter((m) => !m.fainted).length;
    this.emitHud();

    window.setTimeout(() => {
      if (this.destroyed) return;
      this.callbacks.onMatchEnd(
        {
          winner,
          durationSec: this.elapsedSec,
          damageDealt: this.damageDealt,
          damageTaken: this.damageTaken,
          kosScored: this.kosScored,
          playerSurvivors,
          config: this.config,
        },
        this.player.team,
      );
    }, 650);
  }

  private spawnBurst(
    x: number,
    y: number,
    color: string,
    count: number,
    speed: number,
    kind: 'orb' | 'spark' | 'smoke' | 'shard' = 'orb',
  ): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = speed * (0.35 + Math.random() * 0.78);
      const life = kind === 'smoke' ? 0.34 + Math.random() * 0.25 : 0.22 + Math.random() * 0.26;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        size: kind === 'smoke' ? 5 + Math.random() * 5 : 2.5 + Math.random() * 4,
        endSize: kind === 'smoke' ? 14 + Math.random() * 6 : undefined,
        color,
        alpha: kind === 'smoke' ? 0.55 : 1,
        life,
        maxLife: life,
        kind,
        additive: kind === 'spark' || kind === 'orb',
        rotation: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 14,
      });
    }
  }

  private spawnShockRing(
    x: number,
    y: number,
    color: string,
    startRadius: number,
    endRadius: number,
    duration = 0.24,
  ): void {
    this.particles.push({
      x,
      y,
      vx: 0,
      vy: 0,
      size: startRadius,
      endSize: endRadius,
      color,
      alpha: 0.95,
      life: duration,
      maxLife: duration,
      kind: 'ring',
      additive: true,
    });
  }

  private spawnGroundDecal(x: number, y: number, moveType: string, color: string, radius: number): void {
    let kind: GroundDecalKind = 'crater';
    if (moveType === 'fire') kind = 'scorch';
    else if (moveType === 'ice') kind = 'frost';
    else if (moveType === 'electric') kind = 'electric';
    else if (moveType === 'water') kind = 'water';
    else if (moveType === 'grass' || moveType === 'poison' || moveType === 'bug') kind = 'spore';

    this.decals.push({
      x,
      y,
      radius,
      kind,
      color,
      life: 3.2,
      maxLife: 3.2,
      seed: Math.random() * 100,
    });
    if (this.decals.length > 26) {
      this.decals.shift();
    }
  }

  private spawnFloatingText(x: number, y: number, text: string, color: string, scale = 1): void {
    let sy = y;
    for (const ft of this.floatingTexts) {
      if (Math.abs(ft.x - x) < 52 && Math.abs(ft.y - sy) < 18) {
        sy -= 18;
      }
    }
    this.floatingTexts.push({
      x,
      y: sy,
      vy: -48,
      text,
      color,
      scale,
      life: 0.9,
      maxLife: 0.9,
    });
  }

  private updateParticles(dt: number): void {
    // Cap particle count to keep mobile frame times rock-solid
    if (this.particles.length > 100) {
      this.particles.length = 100;
    }
    let i = this.particles.length - 1;
    while (i >= 0) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        const last = this.particles.pop()!;
        if (i < this.particles.length) {
          this.particles[i] = last;
        }
        i--;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const drag = p.kind === 'spark' ? 0.9 : 0.94;
      p.vx *= drag;
      p.vy *= drag;
      if (p.rotation !== undefined && p.vRot !== undefined) {
        p.rotation += p.vRot * dt;
      }
      p.alpha = p.life / p.maxLife;
      i--;
    }
  }

  private updateFloatingTexts(dt: number): void {
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.life -= dt;
      if (ft.life <= 0) {
        this.floatingTexts.splice(i, 1);
        continue;
      }
      ft.y += ft.vy * dt;
      ft.vy *= 0.95;
    }
  }

  private updateCamera(dt: number): void {
    const viewW = this.canvas.clientWidth || 800;
    const viewH = this.canvas.clientHeight || 500;

    const targetX = this.player.x * 0.58 + this.enemy.x * 0.42;
    const targetY = this.player.y * 0.58 + this.enemy.y * 0.42;

    const spanX = Math.abs(this.player.x - this.enemy.x) + 340;
    const spanY = Math.abs(this.player.y - this.enemy.y) + 280;
    const fitZoom = Math.min(viewW / spanX, viewH / spanY);
    const targetZoom = Math.max(0.74, Math.min(1.22, fitZoom));

    const smooth = 1 - Math.exp(-6.5 * dt);
    this.camX += (targetX - this.camX) * smooth;
    this.camY += (targetY - this.camY) * smooth;
    this.camZoom += (targetZoom - this.camZoom) * smooth;
  }

  // ==================== RENDERING ====================

  private render(): void {
    const ctx = this.ctx;
    const viewW = this.canvas.clientWidth || 800;
    const viewH = this.canvas.clientHeight || 500;

    ctx.save();
    ctx.clearRect(0, 0, viewW, viewH);

    const sx =
      (this.shakeIntensity > 0 ? (Math.random() - 0.5) * this.shakeIntensity * 2 : 0) + this.camPunchX;
    const sy =
      (this.shakeIntensity > 0 ? (Math.random() - 0.5) * this.shakeIntensity * 2 : 0) + this.camPunchY;

    ctx.translate(viewW / 2 + sx, viewH / 2 + sy);
    ctx.scale(this.camZoom + this.camZoomKick, this.camZoom + this.camZoomKick);
    ctx.translate(-this.camX, -this.camY);

    // 1. Round Stadium Arena + ground lakes
    this.drawArena(ctx);

    // 1.2. #5 Domain Expansion arena overwrite!
    if (this.domain) {
      drawDomainWorldOverlay(ctx, this.domain, ARENA_CENTER.x, ARENA_CENTER.y, this.arena.radius, this.arenaAnimTime);
    }

    // 1.5. Elemental Ground Impact Decals (scorch, frost, craters, electric burns)
    for (const decal of this.decals) {
      drawGroundDecal(ctx, decal);
    }

    // 2. Ground Elemental Traps & #7 Gravity Wells
    this.drawTraps(ctx);
    if (this.gravityWells.length > 0) {
      drawGravityWells(ctx, this.gravityWells, this.arenaAnimTime);
    }
    if (this.pinballBlitz) {
      drawPinballBlitzTrail(ctx, this.pinballBlitz);
    }

    // 3. Depth-sorted upright obstacles, shadow clones & Pokemon fighters
    type DrawItem = { sortY: number; draw: () => void };
    const drawList: DrawItem[] = [];

    for (const obs of this.obstacles) {
      if (obs.kind === 'lake') continue;
      drawList.push({
        sortY: obs.y + obs.ry * 0.5,
        draw: () => this.drawObstacle(ctx, obs),
      });
    }

    for (const clone of this.clones) {
      drawList.push({
        sortY: clone.y,
        draw: () => this.drawClone(ctx, clone),
      });
    }

    drawList.push({
      sortY: this.player.y,
      draw: () => this.drawFighter(ctx, this.player),
    });
    drawList.push({
      sortY: this.enemy.y,
      draw: () => this.drawFighter(ctx, this.enemy),
    });

    drawList.sort((a, b) => a.sortY - b.sortY);
    for (const item of drawList) item.draw();

    // 4. Teleport Warp Stars, Animated VFX Attacks, Super World Effects, Particles, Floating Text
    for (const w of this.warps) {
      drawTeleportWarpEffect(ctx, w.x, w.y, Math.min(1, w.elapsed / w.duration));
    }
    for (const atk of this.attacks) {
      drawAttackEffect(ctx, atk);
    }
    if (this.judgementCuts.length > 0) {
      drawJudgementCuts(ctx, this.judgementCuts);
    }
    if (this.detonationMarks.length > 0) {
      drawDetonationMarks(ctx, this.detonationMarks, this.player, this.enemy, this.arenaAnimTime);
    }
    if (this.tripleFinish) {
      drawTripleFinishWorld(ctx, this.tripleFinish, this.arenaAnimTime);
    }
    if (this.beamStruggle) {
      drawBeamStruggleWorld(ctx, this.beamStruggle, this.arenaAnimTime);
    }
    for (const vb of this.vfxBursts) {
      drawPixelFxFrame(ctx, vb.fxId, vb.x, vb.y, vb.elapsed, {
        angle: vb.angle,
        scale: vb.scale,
        loop: false,
        speedMult: 0.8,
        additive: vb.additive,
      });
    }
    this.drawParticles(ctx);
    this.drawFloatingTexts(ctx);

    ctx.restore();

    // 5. Screen-space Anime Cut-In, Beam Struggle HUD, Time Stop, Raging Demon, Dramatic Finish & Domain Pill
    drawSuperScreenOverlays(ctx, viewW, viewH, {
      cutIn: this.cutIn,
      beamStruggle: this.beamStruggle,
      ragingDemon: this.ragingDemon,
      timeStop: this.timeStop,
      dramaticFinish: this.dramaticFinish,
      domain: this.domain,
      animTime: this.arenaAnimTime,
    });
  }

  private ensureArenaCache(floorImg: HTMLImageElement | null): HTMLCanvasElement {
    const radius = this.arena.radius;
    const pad = 420;
    const size = Math.ceil((radius + pad) * 2);
    const hasFloor = Boolean(floorImg);

    if (this.arenaCacheCanvas && this.arenaCacheSize === size && (!hasFloor || this.arenaCacheHasFloor)) {
      return this.arenaCacheCanvas;
    }

    const off = this.arenaCacheCanvas ?? document.createElement('canvas');
    off.width = size;
    off.height = size;
    const g = off.getContext('2d');
    if (!g) return off;

    const cx = size / 2;
    const cy = size / 2;

    const outerGrad = g.createRadialGradient(cx, cy, radius * 0.85, cx, cy, radius + 360);
    outerGrad.addColorStop(0, this.arena.outerColors[0]);
    outerGrad.addColorStop(0.5, this.arena.outerColors[1]);
    outerGrad.addColorStop(1, this.arena.outerColors[2]);
    g.fillStyle = outerGrad;
    g.fillRect(0, 0, size, size);

    g.beginPath();
    g.arc(cx, cy, radius + 16, 0, Math.PI * 2);
    g.fillStyle = this.arena.rimOuterColor;
    g.fill();

    g.save();
    g.beginPath();
    g.arc(cx, cy, radius, 0, Math.PI * 2);
    g.clip();

    const floorPattern = floorImg ? g.createPattern(floorImg, 'repeat') : null;
    if (floorPattern) {
      g.imageSmoothingEnabled = false;
      g.fillStyle = floorPattern;
      g.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
    } else {
      g.fillStyle = this.arena.fallbackFloorColor;
      g.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
    }

    const glow = g.createRadialGradient(cx, cy - 20, 20, cx, cy, radius);
    if (this.arena.theme === 'gym') {
      glow.addColorStop(0, 'rgba(186, 230, 253, 0.14)');
      glow.addColorStop(0.68, 'rgba(15, 23, 42, 0.04)');
      glow.addColorStop(1, 'rgba(2, 6, 23, 0.38)');
    } else {
      glow.addColorStop(0, 'rgba(254, 249, 195, 0.14)');
      glow.addColorStop(0.68, 'rgba(20, 83, 45, 0.04)');
      glow.addColorStop(1, 'rgba(5, 22, 12, 0.36)');
    }
    g.fillStyle = glow;
    g.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);

    g.strokeStyle = this.arena.lineColor;
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(cx, cy - radius + 14);
    g.lineTo(cx, cy + radius - 14);
    g.stroke();

    g.beginPath();
    g.moveTo(cx, cy - 38);
    g.lineTo(cx + 38, cy);
    g.lineTo(cx, cy + 38);
    g.lineTo(cx - 38, cy);
    g.closePath();
    g.stroke();
    g.restore();

    g.strokeStyle = this.arena.rimOuterColor;
    g.lineWidth = 10;
    g.beginPath();
    g.arc(cx, cy, radius + 4, 0, Math.PI * 2);
    g.stroke();

    g.strokeStyle = this.arena.rimInnerColor;
    g.lineWidth = 3.5;
    g.beginPath();
    g.arc(cx, cy, radius, 0, Math.PI * 2);
    g.stroke();

    this.arenaCacheCanvas = off;
    this.arenaCacheSize = size;
    this.arenaCacheHasFloor = hasFloor;
    return off;
  }

  private drawArena(ctx: CanvasRenderingContext2D): void {
    const cx = ARENA_CENTER.x;
    const cy = ARENA_CENTER.y;
    const floorImg = getArenaSprite(this.arena.floorSprite);
    const cache = this.ensureArenaCache(floorImg);
    const half = this.arenaCacheSize / 2;

    // Fill outer void cheaply in case camera pans past cache edge
    ctx.fillStyle = this.arena.outerColors[2];
    ctx.fillRect(cx - half - 400, cy - half - 400, this.arenaCacheSize + 800, this.arenaCacheSize + 800);
    ctx.drawImage(cache, cx - half, cy - half);

    // Draw animated lake obstacles on top of cached arena floor
    for (const obs of this.obstacles) {
      if (obs.kind === 'lake') this.drawObstacle(ctx, obs);
    }
  }

  private drawTraps(ctx: CanvasRenderingContext2D): void {
    for (const trap of this.traps) {
      const armed = trap.armTimer <= 0;
      const pulse = 0.65 + 0.35 * Math.sin(this.arenaAnimTime * 9 + trap.id);
      ctx.save();
      ctx.translate(trap.x, trap.y);
      ctx.globalAlpha = armed ? 0.5 + 0.35 * pulse : 0.32;

      // Glowing Naruto-style elemental seal diamond
      const r = trap.radius;
      ctx.fillStyle = trap.color;
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.72);
      ctx.lineTo(r, 0);
      ctx.lineTo(0, r * 0.72);
      ctx.lineTo(-r, 0);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = trap.owner === 'player' ? '#fde047' : '#fb7185';
      ctx.lineWidth = 2.4;
      ctx.stroke();

      // Inner rune cross
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-r * 0.42, 0);
      ctx.lineTo(r * 0.42, 0);
      ctx.moveTo(0, -r * 0.32);
      ctx.lineTo(0, r * 0.32);
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawClone(ctx: CanvasRenderingContext2D, clone: ShadowClone): void {
    ctx.save();
    ctx.globalAlpha = clone.isIllusion ? 0.52 + Math.sin(this.arenaAnimTime * 14) * 0.16 : 0.76;
    drawPokemonSprite(ctx, {
      species: clone.species,
      x: clone.x,
      y: clone.y,
      z: 0,
      facingX: clone.facingX,
      facingY: clone.facingY,
      animTime: this.arenaAnimTime,
      isMoving: true,
      isCharging: false,
      isCasting: false,
      hitFlashTimer: 0,
      invulnTimer: 0,
      isEnemy: clone.owner === 'enemy',
    });
    ctx.restore();
  }

  private drawObstacle(ctx: CanvasRenderingContext2D, obs: ArenaObstacle): void {
    const img = getArenaSprite(obs.spriteId);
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

    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.beginPath();
    ctx.ellipse(0, obs.ry * 0.35, obs.rx * 0.98, obs.ry * 0.68, 0, 0, Math.PI * 2);
    ctx.fill();

    const aspect = img.naturalHeight / Math.max(1, img.naturalWidth);
    const widthMult =
      obs.kind === 'tree'
        ? 2.58
        : obs.kind === 'bush'
          ? 2.38
          : obs.kind === 'fence'
            ? 2.24
            : 2.32;
    const drawW = obs.rx * widthMult;
    const drawH = drawW * aspect;
    const sway =
      obs.kind === 'tree' || obs.kind === 'bush'
        ? Math.sin(this.arenaAnimTime * 2.2 + obs.x * 0.05) * 0.022
        : 0;

    ctx.translate(0, obs.ry * 0.68);
    if (sway !== 0) ctx.transform(1, 0, sway, 1, 0, 0);
    ctx.drawImage(img, -drawW * 0.5, -drawH, drawW, drawH);
    ctx.restore();
  }

  private drawFighter(ctx: CanvasRenderingContext2D, f: Fighter): void {
    const member = this.getActiveMember(f);
    const species = member.species;
    const metrics = computePokemonScale(species.heightM, species.widthRatio);

    // Dash afterimages (preserving the exact animated frame!)
    for (const img of f.afterimages) {
      ctx.save();
      ctx.globalAlpha = img.alpha * 0.52;
      drawPokemonSprite(ctx, {
        species,
        x: img.x,
        y: img.y,
        z: 0,
        facingX: img.facingX,
        facingY: img.facingY,
        animTime: f.animTime,
        animState: img.animState ?? 'dash',
        animStateTime: img.animStateTime ?? f.animStateTime,
        isMoving: true,
        isCharging: false,
        isCasting: false,
        hitFlashTimer: 0,
        invulnTimer: 0,
        isEnemy: f.side === 'enemy',
      });
      ctx.restore();
    }

    // Enemy heavy-attack windup telegraph (so players can read & dash-dodge!)
    if (f.side === 'enemy' && f.castTimer > 0 && !f.castFired && f.castMove && f.castMove.mpCost > 0) {
      const windup = Math.min(0.14, f.castMove.castTime * 0.48);
      const progress = Math.min(1, (f.castDuration - f.castTimer) / Math.max(0.05, windup));
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = f.castMove.color;
      ctx.lineWidth = 2.4 + progress * 2;
      ctx.globalAlpha = 0.32 + progress * 0.55;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.moveTo(f.x, f.y);
      ctx.lineTo(f.x + f.castDirX * 210, f.y + f.castDirY * 210);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(f.x, f.y - 6, metrics.hitboxRadius * (1.5 - progress * 0.55), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Ground shadow when jumping/flying high
    if (f.z > 2) {
      ctx.save();
      ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
      ctx.beginPath();
      const s = Math.max(0.45, 1 - f.z / 120);
      ctx.ellipse(f.x, f.y + 4, metrics.shadowRadiusX * s, metrics.shadowRadiusY * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Subtle aim chevron for player
    if (f.side === 'player') {
      const aimDist = metrics.hitboxRadius + 16;
      const ax = f.x + f.facingX * aimDist;
      const ay = f.y + f.facingY * aimDist;
      const angle = Math.atan2(f.facingY, f.facingX);
      ctx.save();
      ctx.translate(ax, ay);
      ctx.rotate(angle);
      ctx.fillStyle = f.specialChargeTimer > 0.2 ? '#fde047' : 'rgba(255, 255, 255, 0.76)';
      ctx.beginPath();
      ctx.moveTo(8, 0);
      ctx.lineTo(-4, -5);
      ctx.lineTo(-2, 0);
      ctx.lineTo(-4, 5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // #17 Synergy Burst Awakening / #20 Desperation / #14 Mirror Coat / #13 Witch Parry auras!
    if (f.awakenedTimer > 0) {
      drawPixelFxFrame(ctx, 'sunburst', f.x, f.y - 10 - f.z, this.arenaAnimTime, {
        scale: 1.15,
        loop: true,
        alpha: 0.72,
        additive: true,
      });
    } else if (f.desperationActive) {
      drawPixelFxFrame(ctx, 'rage', f.x, f.y - 8 - f.z, this.arenaAnimTime, {
        scale: 1.15,
        loop: true,
        alpha: 0.8,
        additive: true,
      });
    }

    // Actual Pokémon animated sprite at exact Pokédex scale!
    const chargeReq = Math.max(0.1, f.specialChargeRequired || 2.0);
    const chargeRatio = f.specialChargeSlot !== null ? Math.min(1, f.specialChargeTimer / chargeReq) : 0;
    drawPokemonSprite(ctx, {
      species,
      x: f.x,
      y: f.y,
      z: f.z,
      facingX: f.facingX,
      facingY: f.facingY,
      animTime: f.animTime,
      animState: f.animState,
      animStateTime: f.animStateTime,
      isMoving: f.isMoving,
      isCharging: f.isChargingEnergy || f.specialChargeSlot !== null,
      chargeRatio: f.isChargingEnergy ? Math.max(0.6, chargeRatio) : chargeRatio,
      isCasting: f.castTimer > 0,
      castColor: f.castMove?.color,
      hitFlashTimer: f.hitFlashTimer,
      invulnTimer: f.invulnTimer,
      isEnemy: f.side === 'enemy',
    });

    // #10 Growing Spirit Bomb Sky-Orb overhead when charging Tier 4 Ultimate specials!
    if (f.specialChargeSlot !== null && chargeRatio > 0.08) {
      const chgMv = this.getMoveDef(species, f.specialChargeSlot);
      if (getAttackTier(chgMv, 1.0) >= 4) {
        drawSpiritBombChargeOrb(ctx, f.x, f.y - f.z, chargeRatio, chgMv.color, chgMv.coreColor, this.arenaAnimTime);
      }
    }

    // #14 Mirror Coat / #13 Witch Parry active barrier visuals
    if (f.mirrorCoatTimer > 0) {
      drawPixelFxFrame(ctx, 'divine-shield', f.x, f.y - 12 - f.z, this.arenaAnimTime, {
        scale: 1.35,
        loop: true,
        alpha: 0.85,
        additive: true,
      });
    } else if (f.witchParryTimer > 0) {
      ctx.save();
      ctx.strokeStyle = '#c084fc';
      ctx.lineWidth = 3;
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.arc(f.x, f.y - 12 - f.z, metrics.hitboxRadius + 14, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Status visual: Confused (purple Genjutsu stars) or Snared (amber bind lines)
    if (f.confusedTimer > 0) {
      ctx.save();
      for (let i = 0; i < 3; i++) {
        const a = this.arenaAnimTime * 5 + (Math.PI * 2 * i) / 3;
        const sx = f.x + Math.cos(a) * 18;
        const sy = f.y - metrics.drawHeight - 20 - f.z + Math.sin(a) * 5;
        ctx.fillStyle = '#e879f9';
        ctx.beginPath();
        ctx.arc(sx, sy, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Compact floating HP bar above fighter
    const barW = Math.max(40, Math.min(76, metrics.drawWidth * 0.9));
    const barH = 5;
    const barX = f.x - barW / 2;
    const barY = f.y - metrics.drawHeight - 14 - f.z;
    const hpRatio = Math.max(0, Math.min(1, member.hp / member.maxHp));

    ctx.save();
    ctx.fillStyle = 'rgba(2, 6, 23, 0.75)';
    ctx.fillRect(barX - 1, barY - 1, barW + 2, barH + 2);
    ctx.fillStyle =
      f.side === 'player'
        ? hpRatio > 0.45
          ? '#4ade80'
          : hpRatio > 0.2
            ? '#facc15'
            : '#f87171'
        : '#fb7185';
    ctx.fillRect(barX, barY, barW * hpRatio, barH);

    // Floating Special Charge gauge right above HP bar (visible for both Player & Enemy!)
    if (f.specialChargeSlot !== null && f.specialChargeRequired > 0) {
      const mv = this.getMoveDef(species, f.specialChargeSlot);
      const isReady = f.specialChargeTimer >= f.specialChargeRequired;
      const cBarW = Math.max(barW, 56);
      const cBarH = 5;
      const cBarX = f.x - cBarW / 2;
      const cBarY = barY - 10;

      ctx.fillStyle = 'rgba(2, 6, 23, 0.85)';
      ctx.fillRect(cBarX - 1, cBarY - 1, cBarW + 2, cBarH + 2);
      ctx.fillStyle = isReady ? '#fde047' : mv.color;
      ctx.fillRect(cBarX, cBarY, cBarW * chargeRatio, cBarH);

      ctx.font = '800 10px "Space Grotesk", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 2.6;
      ctx.strokeStyle = 'rgba(2, 6, 23, 0.9)';
      const label = isReady
        ? 'READY!'
        : `${mv.name.slice(0, 10)} ${f.specialChargeTimer.toFixed(1)}/${f.specialChargeRequired.toFixed(1)}s`;
      ctx.strokeText(label, f.x, cBarY - 4);
      ctx.fillStyle = isReady ? '#fef08a' : '#e2e8f0';
      ctx.fillText(label, f.x, cBarY - 4);
    }
    ctx.restore();
  }

  private drawParticles(ctx: CanvasRenderingContext2D): void {
    if (this.particles.length === 0) return;

    const drawOne = (p: Particle) => {
      const progress = 1 - p.life / Math.max(0.001, p.maxLife);
      const alpha = Math.max(0, Math.min(1, p.alpha));
      ctx.globalAlpha = p.kind === 'smoke' ? alpha * 0.48 : alpha;

      if (p.kind === 'ring') {
        const endR = p.endSize ?? p.size * 3.5;
        const rad = p.size + (endR - p.size) * (1 - (1 - progress) * (1 - progress));
        ctx.strokeStyle = p.color;
        ctx.lineWidth = Math.max(1.2, 4.5 * (1 - progress));
        ctx.beginPath();
        ctx.arc(p.x, p.y, rad, 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.kind === 'spark') {
        const speed = Math.hypot(p.vx, p.vy) || 1;
        const dx = p.vx / speed;
        const dy = p.vy / speed;
        const len = Math.max(p.size * 1.8, Math.min(26, speed * 0.085));
        ctx.strokeStyle = p.color;
        ctx.lineWidth = Math.max(1.4, p.size * 0.65);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(p.x - dx * len * 0.65, p.y - dy * len * 0.65);
        ctx.lineTo(p.x + dx * len * 0.35, p.y + dy * len * 0.35);
        ctx.stroke();
      } else if (p.kind === 'shard') {
        const s = p.size * (1 - progress * 0.45);
        const cos = Math.cos(p.rotation ?? 0);
        const sin = Math.sin(p.rotation ?? 0);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.moveTo(p.x + sin * s * 1.4, p.y - cos * s * 1.4);
        ctx.lineTo(p.x + cos * s * 0.85, p.y + sin * s * 0.85);
        ctx.lineTo(p.x - sin * s * 1.4, p.y + cos * s * 1.4);
        ctx.lineTo(p.x - cos * s * 0.85, p.y - sin * s * 0.85);
        ctx.closePath();
        ctx.fill();
      } else if (p.kind === 'smoke') {
        const endR = p.endSize ?? p.size * 2.2;
        const rad = p.size + (endR - p.size) * progress;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, rad, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    ctx.save();
    // Pass 1: standard alpha particles (smoke, shards, normal orbs)
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (!p.additive) drawOne(p);
    }
    // Pass 2: additive glowing particles (sparks, shock rings, energy wisps)
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (p.additive) drawOne(p);
    }
    ctx.restore();
  }

  private drawFloatingTexts(ctx: CanvasRenderingContext2D): void {
    for (const ft of this.floatingTexts) {
      const alpha = Math.min(1, (ft.life / ft.maxLife) * 1.6);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = `800 ${Math.round(14 * ft.scale)}px "Space Grotesk", system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = 'rgba(2, 6, 23, 0.85)';
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }
  }

  private emitHud(): void {
    const pActive = this.getActiveMember(this.player);
    const eActive = this.getActiveMember(this.enemy);
    const pPower = computePowerScale(pActive.species.dexNumber);
    const ePersonality = AI_PERSONALITIES[eActive.aiPersonality] ?? AI_PERSONALITIES.tactician;
    const pSig = getSignatureSuperForSpecies(pActive.species);
    const canTripleFinish =
      this.player.team.filter((m, idx) => !m.fainted && idx !== this.player.activeIndex).length > 0;

    this.callbacks.onHudUpdate({
      player: {
        name: pActive.species.name,
        speciesId: pActive.species.id,
        types: pActive.species.types,
        hp: pActive.hp,
        maxHp: pActive.maxHp,
        mp: Math.round(pActive.mp),
        maxMp: pActive.maxMp,
        dashCharges: this.player.dashCharges,
        maxDashCharges: this.player.maxDashCharges,
        dashRechargeRatio: this.player.dashRechargeTimer / Math.max(0.1, this.player.dashRechargeSec),
        canTeleportDash: this.player.canTeleportDash,
        powerTierLabel: pPower.tierLabel,
        isChargingEnergy: this.player.isChargingEnergy,
        specialChargeRatio:
          this.player.specialChargeSlot !== null && this.player.specialChargeRequired > 0
            ? Math.min(1, this.player.specialChargeTimer / this.player.specialChargeRequired)
            : 0,
        specialChargeSec: this.player.specialChargeTimer,
        specialChargeRequiredSec:
          this.player.specialChargeSlot !== null
            ? this.player.specialChargeRequired
            : getMoveRequiredChargeSec(
                this.getMoveDef(pActive.species, this.player.selectedSpecialSlot),
                this.player.selectedSpecialSlot,
              ),
        specialChargeReady:
          this.player.specialChargeSlot !== null &&
          this.player.specialChargeTimer >= this.player.specialChargeRequired,
        selectedSpecialSlot: this.player.selectedSpecialSlot,
        ninjaArt: this.player.ninjaArt,
        ninjaArtCooldown: this.player.ninjaArtCooldown,
        ninjaArtMaxCooldown: NINJA_ART_COOLDOWN_SEC,
        confused: this.player.confusedTimer > 0,
        snared: this.player.snaredTimer > 0,
        switchCooldown: this.player.switchCooldown,
        superGauge: Math.round(this.player.superGauge),
        signatureSuperName: pSig.name,
        signatureSuperShort: pSig.shortLabel,
        signatureSuperColor: pSig.color,
        awakened: this.player.awakenedTimer > 0,
        desperation: this.player.desperationActive,
        canTripleFinish,
        activeIndex: this.player.activeIndex,
        team: this.player.team.map((m) => ({
          speciesId: m.species.id,
          name: m.species.name,
          hp: m.hp,
          maxHp: m.maxHp,
          fainted: m.fainted,
        })),
        moves: [0, 1, 2, 3].map((slot) => {
          const mv = this.getMoveDef(pActive.species, slot);
          const mpCost = getEffectiveMoveMpCost(mv, slot);
          const maxCooldown = getEffectiveMoveCooldown(mv, slot, pActive.species);
          const chargeSec = getMoveRequiredChargeSec(mv, slot);
          const tier = getAttackTier(mv, 1.0);
          return {
            id: mv.id,
            name: mv.name,
            type: mv.type,
            mpCost,
            cooldown: pActive.cooldowns[slot],
            maxCooldown,
            chargeSec,
            tier,
            canAfford: pActive.mp >= mpCost,
            pattern: getMoveSpecialPattern(mv) ?? 'single_blast',
          };
        }),
      },
      enemy: {
        name: eActive.species.name,
        speciesId: eActive.species.id,
        types: eActive.species.types,
        hp: eActive.hp,
        maxHp: eActive.maxHp,
        mp: Math.round(eActive.mp),
        maxMp: eActive.maxMp,
        activeIndex: this.enemy.activeIndex,
        confused: this.enemy.confusedTimer > 0,
        snared: this.enemy.snaredTimer > 0,
        aiPersonalityLabel: ePersonality.label,
        aiPersonalityColor: ePersonality.color,
        team: this.enemy.team.map((m) => ({
          speciesId: m.species.id,
          name: m.species.name,
          hp: m.hp,
          maxHp: m.maxHp,
          fainted: m.fainted,
        })),
      },
      arenaName: this.arena.name,
      elapsedSec: this.elapsedSec,
      paused: this.paused,
      countdown: this.countdown,
      mode: this.config.mode,
      format: this.config.format,
      gauntletRound: this.config.gauntletRound,
      gauntletStreak: this.config.gauntletStreak,
    });
  }
}
