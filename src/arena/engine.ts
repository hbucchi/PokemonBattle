import { MOVES, MoveDef } from '../data/moves';
import { POKEMON_SPECIES, PokemonSpecies } from '../data/pokemon';
import { computePokemonScale } from '../data/scale';
import { calculateDamage, computeBattleStats } from '../data/stats';
import { getTypeMultiplier, TYPE_COLORS } from '../data/types';
import { drawPokemonSprite, preloadPokemonSprites } from '../sprites/spriteRenderer';
import { ARENA_CENTER, ARENAS, clampToRoundArena, getArenaSprite, preloadArenaSprites } from './arenas';
import { ArenaInput } from './input';
import { arenaSfx } from './sfx';
import {
  ActiveAttack,
  ArenaDef,
  ArenaObstacle,
  Fighter,
  FloatingText,
  HudSnapshot,
  MatchConfig,
  MatchResult,
  Particle,
  TeamMemberState,
} from './types';

const BATTLE_LEVEL = 50;
const DASH_DURATION = 0.17;
const DASH_SPEED_MULT = 2.85;
const DASH_RECHARGE_SEC = 1.65;
const SWITCH_COOLDOWN_SEC = 2.0;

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
  private particles: Particle[] = [];
  private floatingTexts: FloatingText[] = [];
  private nextAttackId = 1;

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

  // Match stats
  private damageDealt = 0;
  private damageTaken = 0;
  private kosScored = 0;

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
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Could not initialize 2D canvas context');
    this.ctx = ctx;
    this.config = config;
    this.callbacks = callbacks;
    this.input = new ArenaInput(canvas);

    this.arena = ARENAS[config.arenaId];
    this.obstacles = this.arena.buildObstacles(ARENA_CENTER.x, ARENA_CENTER.y, this.arena.radius);

    preloadArenaSprites();
    preloadPokemonSprites([...config.playerTeamIds, ...config.enemyTeamIds]);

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
    const maxDash = Math.max(2, Math.min(4, active.stats.maxDashCharges));
    return {
      side,
      team,
      activeIndex,
      x,
      y,
      z: 0,
      vz: 0,
      vx: 0,
      vy: 0,
      facingX,
      facingY,
      animTime: 0,
      isMoving: false,
      hitFlashTimer: 0,
      invulnTimer: 0.4,
      castTimer: 0,
      castDuration: 0,
      castMove: null,
      castDirX: facingX,
      castDirY: facingY,
      castFired: false,
      dashTimer: 0,
      dashDirX: facingX,
      dashDirY: facingY,
      dashCharges: maxDash,
      maxDashCharges: maxDash,
      dashRechargeTimer: 0,
      switchCooldown: 0,
      afterimages: [],
    };
  }

  private handleResize = (): void => {
    this.resizeCanvas();
  };

  private resizeCanvas(): void {
    const parent = this.canvas.parentElement;
    const width = parent ? parent.clientWidth : window.innerWidth;
    const height = parent ? parent.clientHeight : window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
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
    }

    this.render();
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

    this.updateFighterTimers(this.player, dt);
    this.updateFighterTimers(this.enemy, dt);

    // Handle player input
    this.handlePlayerInput(dt, inp);

    // Handle enemy AI
    this.updateEnemyAi(dt);

    // Integrate movement & collisions
    this.integrateFighter(this.player, dt);
    this.integrateFighter(this.enemy, dt);
    this.resolveFighterSeparation();

    // Update active attacks
    this.updateAttacks(dt);
    this.updateParticles(dt);
    this.updateFloatingTexts(dt);
    this.updateCamera(dt);

    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= 0.05) {
      this.hudEmitTimer = 0;
      this.emitHud();
    }
  }

  private updateFighterTimers(f: Fighter, dt: number): void {
    const member = this.getActiveMember(f);
    f.animTime += dt;
    f.hitFlashTimer = Math.max(0, f.hitFlashTimer - dt);
    f.invulnTimer = Math.max(0, f.invulnTimer - dt);
    f.switchCooldown = Math.max(0, f.switchCooldown - dt);

    // Passive energy regen (also gently regens benched teammates)
    for (let i = 0; i < f.team.length; i++) {
      const m = f.team[i];
      if (m.fainted) continue;
      const regenRate = i === f.activeIndex ? 15 : 8;
      m.mp = Math.min(m.maxMp, m.mp + regenRate * dt);
      for (let c = 0; c < 4; c++) {
        m.cooldowns[c] = Math.max(0, m.cooldowns[c] - dt * m.stats.cooldownRecoveryRate);
      }
    }

    // Dash charge recovery
    if (f.dashCharges < f.maxDashCharges) {
      f.dashRechargeTimer += dt;
      if (f.dashRechargeTimer >= DASH_RECHARGE_SEC) {
        f.dashRechargeTimer -= DASH_RECHARGE_SEC;
        f.dashCharges++;
      }
    } else {
      f.dashRechargeTimer = 0;
    }

    // Dash timer & afterimages
    if (f.dashTimer > 0) {
      f.dashTimer = Math.max(0, f.dashTimer - dt);
      if (Math.random() < 0.7) {
        f.afterimages.push({
          x: f.x,
          y: f.y,
          alpha: 0.45,
          facingX: f.facingX,
          facingY: f.facingY,
        });
      }
    }
    for (let i = f.afterimages.length - 1; i >= 0; i--) {
      f.afterimages[i].alpha -= dt * 2.4;
      if (f.afterimages[i].alpha <= 0) f.afterimages.splice(i, 1);
    }

    // Cast timer
    if (f.castTimer > 0 && f.castMove) {
      f.castTimer -= dt;
      const windup = Math.min(0.14, f.castMove.castTime * 0.55);
      if (!f.castFired && f.castDuration - f.castTimer >= windup) {
        f.castFired = true;
        this.spawnMoveAttack(f, f.castMove, f.castDirX, f.castDirY);
      }
      if (f.castTimer <= 0) {
        f.castTimer = 0;
        f.castMove = null;
      }
    }

    // Gentle jump gravity if elevated
    if (f.z > 0 || f.vz !== 0) {
      f.z += f.vz * dt;
      f.vz -= 680 * dt;
      if (f.z <= 0) {
        f.z = 0;
        f.vz = 0;
      }
    }

    // Keep maxDashCharges synced with active member
    const desiredMaxDash = Math.max(2, Math.min(4, member.stats.maxDashCharges));
    if (f.maxDashCharges !== desiredMaxDash) {
      f.maxDashCharges = desiredMaxDash;
      f.dashCharges = Math.min(f.dashCharges, desiredMaxDash);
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

  private handlePlayerInput(_dt: number, inp: ReturnType<ArenaInput['consume']>): void {
    const f = this.player;
    const member = this.getActiveMember(f);

    // 3v3 Switching
    if (f.team.length > 1 && f.switchCooldown <= 0) {
      if (inp.switchSlot !== null && inp.switchSlot !== f.activeIndex) {
        this.trySwitchMember(f, inp.switchSlot);
      } else if (inp.switchNext) {
        const nextIdx = this.findNextAliveIndex(f);
        if (nextIdx !== -1) this.trySwitchMember(f, nextIdx);
      }
    }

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

    // Movement
    if (f.dashTimer <= 0) {
      const speed = member.stats.moveSpeed * (f.castTimer > 0 ? 0.45 : 1.38);
      f.vx = inp.moveX * speed;
      f.vy = inp.moveY * speed;
      f.isMoving = Math.abs(inp.moveX) > 0.05 || Math.abs(inp.moveY) > 0.05;
      if (f.castTimer <= 0) {
        f.facingX = aimX;
        f.facingY = aimY;
      }
    }

    // Dash
    if (inp.dash && f.dashTimer <= 0 && f.dashCharges > 0) {
      const dx = inp.moveX !== 0 || inp.moveY !== 0 ? inp.moveX : aimX;
      const dy = inp.moveX !== 0 || inp.moveY !== 0 ? inp.moveY : aimY;
      this.startDash(f, dx, dy);
    }

    // Cast move
    if (inp.castMove !== null && f.castTimer <= 0) {
      this.tryCastMove(f, inp.castMove, aimX, aimY);
    }
  }

  private updateEnemyAi(dt: number): void {
    const ai = this.enemy;
    const target = this.player;
    const aiMember = this.getActiveMember(ai);
    const targetMember = this.getActiveMember(target);

    const dx = target.x - ai.x;
    const dy = target.y - ai.y;
    const dist = Math.max(1, Math.hypot(dx, dy));
    const dirX = dx / dist;
    const dirY = dy / dist;

    ai.facingX = dirX;
    ai.facingY = dirY;

    this.aiStrafeTimer -= dt;
    if (this.aiStrafeTimer <= 0) {
      this.aiStrafeTimer = 0.8 + Math.random() * 1.1;
      this.aiStrafeSign = Math.random() < 0.5 ? -1 : 1;
    }

    // Check if an enemy projectile is heading right at AI -> dodge dash!
    if (ai.dashTimer <= 0 && ai.dashCharges > 0) {
      for (const atk of this.attacks) {
        if (atk.owner !== 'player') continue;
        if (atk.move.archetype !== 'projectile' && atk.move.archetype !== 'beam') continue;
        const adx = ai.x - atk.x;
        const ady = ai.y - atk.y;
        const adist = Math.hypot(adx, ady);
        if (adist < 120) {
          const dot = (adx * atk.dirX + ady * atk.dirY) / Math.max(1, adist);
          if (dot > 0.72 && Math.random() < 0.14) {
            const perpX = -atk.dirY * this.aiStrafeSign;
            const perpY = atk.dirX * this.aiStrafeSign;
            this.startDash(ai, perpX, perpY);
            break;
          }
        }
      }
    }

    // Determine preferred fighting distance from AI's moveset
    const moves = [0, 1, 2, 3].map((i) => this.getMoveDef(aiMember.species, i));
    const hasRanged = moves.some((m) => m.archetype === 'projectile' || m.archetype === 'beam' || m.archetype === 'cone');
    const desiredDist = hasRanged ? 195 : 68;

    // Movement vector (approach/kite + strafe + center bias if near edge)
    if (ai.dashTimer <= 0) {
      let mx = 0;
      let my = 0;
      if (dist > desiredDist + 38) {
        mx += dirX;
        my += dirY;
      } else if (dist < desiredDist - 42) {
        mx -= dirX * 0.85;
        my -= dirY * 0.85;
      }
      // Strafe perpendicular
      mx += -dirY * this.aiStrafeSign * 0.65;
      my += dirX * this.aiStrafeSign * 0.65;

      // Soft pull away from arena outer edge
      const edgeDist = Math.hypot(ai.x - ARENA_CENTER.x, ai.y - ARENA_CENTER.y);
      if (edgeDist > this.arena.radius - 75) {
        mx += ((ARENA_CENTER.x - ai.x) / Math.max(1, edgeDist)) * 1.1;
        my += ((ARENA_CENTER.y - ai.y) / Math.max(1, edgeDist)) * 1.1;
      }

      const mlen = Math.hypot(mx, my);
      if (mlen > 0.05) {
        const speed = aiMember.stats.moveSpeed * (ai.castTimer > 0 ? 0.42 : 1.24);
        ai.vx = (mx / mlen) * speed;
        ai.vy = (my / mlen) * speed;
        ai.isMoving = true;
      } else {
        ai.vx = 0;
        ai.vy = 0;
        ai.isMoving = false;
      }
    }

    // AI decisions (attack or 3v3 tactical switch)
    this.aiDecisionTimer -= dt;
    if (this.aiDecisionTimer <= 0) {
      this.aiDecisionTimer = 0.24 + Math.random() * 0.22;

      // 3v3 tactical switch if low HP or bad type matchup
      if (ai.team.length > 1 && ai.switchCooldown <= 0 && aiMember.hp < aiMember.maxHp * 0.32) {
        const bestSwitch = this.findBestAiSwitch(ai, targetMember.species);
        if (bestSwitch !== -1 && Math.random() < 0.35) {
          this.trySwitchMember(ai, bestSwitch);
          return;
        }
      }

      if (ai.castTimer <= 0) {
        // Score available moves
        let bestSlot = -1;
        let bestScore = -1;
        for (let slot = 0; slot < 4; slot++) {
          const m = moves[slot];
          if (aiMember.cooldowns[slot] > 0 || aiMember.mp < m.mpCost) continue;
          const effRange = m.archetype === 'melee' ? 95 : m.archetype === 'aoe' ? m.radius + 35 : Math.max(180, m.range);
          if (dist > effRange * 1.12 && m.archetype !== 'dash' && m.archetype !== 'teleport') continue;

          const typeMult = getTypeMultiplier(m.type, targetMember.species.types);
          const score = (m.power + 25) * Math.max(0.25, typeMult) * (0.85 + Math.random() * 0.35);
          if (score > bestScore) {
            bestScore = score;
            bestSlot = slot;
          }
        }
        if (bestSlot !== -1) {
          // Slight natural human-like aim jitter
          const jitter = (Math.random() - 0.5) * 0.14;
          const cos = Math.cos(jitter);
          const sin = Math.sin(jitter);
          this.tryCastMove(ai, bestSlot, dirX * cos - dirY * sin, dirX * sin + dirY * cos);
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
      const offMult = Math.max(
        ...cand.species.types.map((t) => getTypeMultiplier(t, opponent.types)),
      );
      const score = offMult * 2 + hpRatio;
      if (score > bestScore) {
        bestScore = score;
        bestIdx = i;
      }
    }
    return bestIdx;
  }

  private findNextAliveIndex(f: Fighter): number {
    for (let offset = 1; offset < f.team.length; offset++) {
      const idx = (f.activeIndex + offset) % f.team.length;
      if (!f.team[idx].fainted) return idx;
    }
    return -1;
  }

  private trySwitchMember(f: Fighter, targetIndex: number): boolean {
    if (targetIndex < 0 || targetIndex >= f.team.length) return false;
    if (targetIndex === f.activeIndex || f.team[targetIndex].fainted) return false;

    f.activeIndex = targetIndex;
    f.switchCooldown = SWITCH_COOLDOWN_SEC;
    f.invulnTimer = Math.max(f.invulnTimer, 0.7);
    f.castTimer = 0;
    f.castMove = null;
    f.dashTimer = 0;

    const next = this.getActiveMember(f);
    arenaSfx.switchPokemon();
    this.spawnBurst(f.x, f.y, f.side === 'player' ? '#38bdf8' : '#f43f5e', 18, 170);
    this.spawnFloatingText(f.x, f.y - 42, `GO, ${next.species.name.toUpperCase()}!`, '#f8fafc', 1.05);
    this.emitHud();
    return true;
  }

  private startDash(f: Fighter, dirX: number, dirY: number): void {
    const len = Math.hypot(dirX, dirY) || 1;
    f.dashDirX = dirX / len;
    f.dashDirY = dirY / len;
    f.facingX = f.dashDirX;
    f.facingY = f.dashDirY;
    f.dashTimer = DASH_DURATION;
    f.dashCharges = Math.max(0, f.dashCharges - 1);
    f.invulnTimer = Math.max(f.invulnTimer, DASH_DURATION * 0.85);
    const speed = this.getActiveMember(f).stats.moveSpeed * DASH_SPEED_MULT;
    f.vx = f.dashDirX * speed;
    f.vy = f.dashDirY * speed;
    arenaSfx.dash();
    this.spawnBurst(f.x, f.y, '#e2e8f0', 8, 95);
  }

  private tryCastMove(f: Fighter, slot: number, dirX: number, dirY: number): boolean {
    const member = this.getActiveMember(f);
    if (member.fainted) return false;
    if (member.cooldowns[slot] > 0) return false;

    const move = this.getMoveDef(member.species, slot);
    if (member.mp < move.mpCost) {
      if (f.side === 'player') {
        this.spawnFloatingText(f.x, f.y - 34, 'LOW ENERGY', '#94a3b8', 0.85);
      }
      return false;
    }

    member.mp -= move.mpCost;
    member.cooldowns[slot] = Math.max(0.32, move.cooldown);

    const len = Math.hypot(dirX, dirY) || 1;
    f.castDirX = dirX / len;
    f.castDirY = dirY / len;
    f.facingX = f.castDirX;
    f.facingY = f.castDirY;
    f.castMove = move;
    f.castDuration = Math.max(0.16, Math.min(0.38, move.castTime + 0.1));
    f.castTimer = f.castDuration;
    f.castFired = false;

    arenaSfx.cast(move.archetype);
    return true;
  }

  private spawnMoveAttack(f: Fighter, move: MoveDef, dirX: number, dirY: number): void {
    const member = this.getActiveMember(f);
    const metrics = computePokemonScale(member.species.heightM, member.species.widthRatio);
    const spawnDist = metrics.hitboxRadius + 14;
    const ox = f.x + dirX * spawnDist;
    const oy = f.y + dirY * spawnDist;

    if (move.archetype === 'teleport') {
      this.spawnBurst(f.x, f.y, move.color, 16, 140);
      const blinkDist = Math.min(185, Math.max(115, move.range || 155));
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
      f.invulnTimer = Math.max(f.invulnTimer, 0.25);
      this.spawnBurst(f.x, f.y, move.coreColor, 18, 160);
      this.attacks.push({
        id: this.nextAttackId++,
        owner: f.side,
        move,
        x: f.x,
        y: f.y,
        originX: f.x,
        originY: f.y,
        vx: 0,
        vy: 0,
        dirX,
        dirY,
        radius: Math.max(58, move.radius),
        length: 0,
        age: 0,
        duration: 0.26,
        hasHit: false,
        hitTickTimer: 0,
        attackerAttack: member.stats.attack,
        attackerSpAttack: member.stats.spAttack,
        attackerTypes: member.species.types,
        critChance: member.stats.critChance,
      });
      return;
    }

    if (move.archetype === 'dash') {
      f.dashDirX = dirX;
      f.dashDirY = dirY;
      f.dashTimer = 0.22;
      f.vx = dirX * Math.max(360, move.speed || 420);
      f.vy = dirY * Math.max(360, move.speed || 420);
    } else if (move.archetype === 'melee') {
      f.vx += dirX * 150;
      f.vy += dirY * 150;
    }

    const speed =
      move.archetype === 'projectile'
        ? Math.max(330, Math.min(540, move.speed || 410))
        : 0;

    const duration =
      move.archetype === 'projectile'
        ? Math.max(0.55, (move.range || 320) / Math.max(200, speed))
        : move.archetype === 'beam'
          ? Math.max(0.32, Math.min(0.5, move.duration || 0.36))
          : move.archetype === 'cone'
            ? Math.max(0.28, Math.min(0.45, move.duration || 0.32))
            : move.archetype === 'aoe'
              ? Math.max(0.28, Math.min(0.45, move.duration || 0.34))
              : Math.max(0.18, Math.min(0.28, move.duration || 0.22));

    const radius =
      move.archetype === 'melee'
        ? Math.max(34, Math.min(64, (move.radius || 38) + metrics.hitboxRadius * 0.4))
        : move.archetype === 'aoe'
          ? Math.max(72, Math.min(130, move.radius || 90))
          : move.archetype === 'beam'
            ? Math.max(18, Math.min(34, move.radius || 22))
            : move.archetype === 'cone'
              ? Math.max(95, Math.min(165, move.range || 135))
              : Math.max(14, Math.min(28, move.radius || 18));

    this.attacks.push({
      id: this.nextAttackId++,
      owner: f.side,
      move,
      x: move.archetype === 'aoe' ? f.x : ox,
      y: move.archetype === 'aoe' ? f.y : oy,
      originX: f.x,
      originY: f.y,
      vx: dirX * speed,
      vy: dirY * speed,
      dirX,
      dirY,
      radius,
      length: move.archetype === 'beam' ? Math.max(260, Math.min(430, move.range || 340)) : 0,
      age: 0,
      duration,
      hasHit: false,
      hitTickTimer: 0,
      attackerAttack: member.stats.attack,
      attackerSpAttack: member.stats.spAttack,
      attackerTypes: member.species.types,
      critChance: member.stats.critChance,
    });

    this.spawnBurst(ox, oy, move.color, 6, 95);
  }

  private integrateFighter(f: Fighter, dt: number): void {
    const member = this.getActiveMember(f);
    const metrics = computePokemonScale(member.species.heightM, member.species.widthRatio);

    f.x += f.vx * dt;
    f.y += f.vy * dt;

    // Obstacle push-out
    for (const obs of this.obstacles) {
      if (!obs.blocksMovement) continue;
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

    // Clamp inside round arena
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
      atk.age += dt;
      atk.hitTickTimer = Math.max(0, atk.hitTickTimer - dt);

      const ownerFighter = atk.owner === 'player' ? this.player : this.enemy;
      const targetFighter = atk.owner === 'player' ? this.enemy : this.player;

      if (atk.move.archetype === 'projectile') {
        atk.x += atk.vx * dt;
        atk.y += atk.vy * dt;
        if (Math.random() < 0.6) {
          this.particles.push({
            x: atk.x + (Math.random() - 0.5) * 6,
            y: atk.y + (Math.random() - 0.5) * 6,
            vx: -atk.vx * 0.12 + (Math.random() - 0.5) * 28,
            vy: -atk.vy * 0.12 + (Math.random() - 0.5) * 28,
            size: 3 + Math.random() * 3,
            color: atk.move.color,
            alpha: 0.85,
            life: 0.22,
            maxLife: 0.22,
          });
        }

        // Check obstacle collision for projectiles
        let blocked = false;
        for (const obs of this.obstacles) {
          if (!obs.blocksProjectiles) continue;
          const nx = (atk.x - obs.x) / (obs.rx + atk.radius * 0.45);
          const ny = (atk.y - obs.y) / (obs.ry + atk.radius * 0.45);
          if (nx * nx + ny * ny < 1) {
            blocked = true;
            break;
          }
        }
        const outOfArena =
          Math.hypot(atk.x - ARENA_CENTER.x, atk.y - ARENA_CENTER.y) > this.arena.radius + 10;
        if (blocked || outOfArena) {
          this.spawnBurst(atk.x, atk.y, atk.move.color, 10, 120);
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
      }

      // Hit detection against target
      if (this.checkAttackHit(atk, targetFighter)) {
        this.applyAttackHit(atk, ownerFighter, targetFighter);
        if (atk.move.archetype === 'projectile') {
          this.attacks.splice(i, 1);
          continue;
        }
      }

      if (atk.age >= atk.duration) {
        this.attacks.splice(i, 1);
      }
    }
  }

  private checkAttackHit(atk: ActiveAttack, target: Fighter): boolean {
    if (target.invulnTimer > 0) return false;
    if (atk.move.archetype === 'beam') {
      if (atk.hitTickTimer > 0) return false;
    } else if (atk.hasHit) {
      return false;
    }

    const tMember = this.getActiveMember(target);
    const tMetrics = computePokemonScale(tMember.species.heightM, tMember.species.widthRatio);
    const tr = tMetrics.hitboxRadius;

    if (atk.move.archetype === 'beam') {
      // Distance from target center to beam segment
      const dx = target.x - atk.originX;
      const dy = target.y - atk.originY;
      const proj = dx * atk.dirX + dy * atk.dirY;
      if (proj < 0 || proj > atk.length) return false;
      const perp = Math.abs(dx * -atk.dirY + dy * atk.dirX);
      return perp <= atk.radius + tr;
    }

    if (atk.move.archetype === 'cone') {
      const dx = target.x - atk.originX;
      const dy = target.y - atk.originY;
      const dist = Math.hypot(dx, dy);
      if (dist > atk.radius + tr) return false;
      const dot = (dx / Math.max(1, dist)) * atk.dirX + (dy / Math.max(1, dist)) * atk.dirY;
      const halfAngle = atk.move.coneAngle ?? 0.52;
      return dot >= Math.cos(halfAngle);
    }

    if (atk.move.archetype === 'aoe' || atk.move.archetype === 'teleport') {
      const progress = Math.min(1, atk.age / Math.max(0.05, atk.duration));
      const curRadius = atk.radius * (0.35 + 0.65 * progress);
      return Math.hypot(target.x - atk.x, target.y - atk.y) <= curRadius + tr;
    }

    return Math.hypot(target.x - atk.x, target.y - atk.y) <= atk.radius + tr;
  }

  private applyAttackHit(atk: ActiveAttack, attacker: Fighter, target: Fighter): void {
    const targetMember = this.getActiveMember(target);
    const attackerMember = this.getActiveMember(attacker);

    const eff = getTypeMultiplier(atk.move.type, targetMember.species.types);
    const isStab = atk.attackerTypes.includes(atk.move.type);
    const isCrit = Math.random() < atk.critChance;

    // Beam hits multiple small ticks; single-hit moves deal full damage
    const tickScale = atk.move.archetype === 'beam' ? 0.36 : 1.0;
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
      extraMultiplier: tickScale,
    });
    const dmg = eff === 0 ? 0 : Math.max(1, rawDamage);

    targetMember.hp = Math.max(0, targetMember.hp - dmg);
    target.hitFlashTimer = 0.14;

    if (atk.move.archetype === 'beam') {
      atk.hitTickTimer = 0.13;
    } else {
      atk.hasHit = true;
    }

    // Bonus energy to attacker on landing basic move
    if (atk.move.mpCost === 0) {
      attackerMember.mp = Math.min(attackerMember.maxMp, attackerMember.mp + 10);
    }

    // Knockback
    const kb = Math.min(260, atk.move.knockback || 130) * (atk.move.archetype === 'beam' ? 0.25 : 0.45);
    const kdx = target.x - atk.originX;
    const kdy = target.y - atk.originY;
    const klen = Math.hypot(kdx, kdy) || 1;
    target.x += (kdx / klen) * (kb * 0.08);
    target.y += (kdy / klen) * (kb * 0.08);

    // Track stats
    if (attacker.side === 'player') {
      this.damageDealt += dmg;
    } else {
      this.damageTaken += dmg;
    }

    // Feedback: SFX, shake, hitstop, particles, floating numbers
    arenaSfx.hit(eff, isCrit);
    this.spawnBurst(target.x, target.y, atk.move.color, isCrit || eff > 1.2 ? 16 : 10, 165);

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
      eff > 1.2 || isCrit ? 1.2 : 0.98,
    );

    if (eff > 1.2 || isCrit || dmg >= targetMember.maxHp * 0.25) {
      this.shakeIntensity = Math.min(11, this.shakeIntensity + 6.5);
      this.hitstopTimer = 0.045;
    } else {
      this.shakeIntensity = Math.min(7, this.shakeIntensity + 3);
    }

    // Check KO
    if (targetMember.hp <= 0) {
      this.handleKnockout(target);
    }
    this.emitHud();
  }

  private handleKnockout(f: Fighter): void {
    const member = this.getActiveMember(f);
    member.fainted = true;
    arenaSfx.ko();
    this.shakeIntensity = 12;
    this.hitstopTimer = 0.09;
    this.spawnBurst(f.x, f.y, TYPE_COLORS[member.species.types[0]] ?? '#f8fafc', 32, 230);
    this.spawnFloatingText(f.x, f.y - 45, `${member.species.name.toUpperCase()} KO!`, '#f87171', 1.35);

    if (f.side === 'enemy') {
      this.kosScored++;
    }

    const nextIdx = this.findNextAliveIndex(f);
    if (nextIdx !== -1) {
      f.activeIndex = nextIdx;
      f.invulnTimer = 1.2;
      f.castTimer = 0;
      f.castMove = null;
      f.dashTimer = 0;
      const next = this.getActiveMember(f);
      this.spawnBurst(f.x, f.y, '#38bdf8', 20, 150);
      this.spawnFloatingText(f.x, f.y - 68, `${next.species.name.toUpperCase()} ENTERS!`, '#e2e8f0', 1.05);
      return;
    }

    // Match over!
    this.ended = true;
    const winner: 'player' | 'enemy' = f.side === 'enemy' ? 'player' : 'enemy';
    if (winner === 'player') {
      arenaSfx.victory();
    } else {
      arenaSfx.defeat();
    }

    const playerSurvivors = this.player.team.filter((m) => !m.fainted).length;
    this.emitHud();

    // Small dramatic beat before showing result overlay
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

  private spawnBurst(x: number, y: number, color: string, count: number, speed: number): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = speed * (0.35 + Math.random() * 0.75);
      const life = 0.24 + Math.random() * 0.28;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        size: 2.5 + Math.random() * 4.5,
        color,
        alpha: 1,
        life,
        maxLife: life,
      });
    }
  }

  private spawnFloatingText(x: number, y: number, text: string, color: string, scale = 1): void {
    this.floatingTexts.push({
      x,
      y,
      vy: -48,
      text,
      color,
      scale,
      life: 0.85,
      maxLife: 0.85,
    });
  }

  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.94;
      p.vy *= 0.94;
      p.alpha = p.life / p.maxLife;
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

    // Midpoint weighted slightly toward player
    const targetX = this.player.x * 0.58 + this.enemy.x * 0.42;
    const targetY = this.player.y * 0.58 + this.enemy.y * 0.42;

    const spanX = Math.abs(this.player.x - this.enemy.x) + 340;
    const spanY = Math.abs(this.player.y - this.enemy.y) + 280;
    const fitZoom = Math.min(viewW / spanX, viewH / spanY);
    const targetZoom = Math.max(0.76, Math.min(1.22, fitZoom));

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

    // Camera transform + screen shake
    const sx = this.shakeIntensity > 0 ? (Math.random() - 0.5) * this.shakeIntensity * 2 : 0;
    const sy = this.shakeIntensity > 0 ? (Math.random() - 0.5) * this.shakeIntensity * 2 : 0;

    ctx.translate(viewW / 2 + sx, viewH / 2 + sy);
    ctx.scale(this.camZoom, this.camZoom);
    ctx.translate(-this.camX, -this.camY);

    // 1. Round Stadium Arena + ground lakes
    this.drawArena(ctx);

    // 2. Depth-sorted upright obstacles & Pokémon fighters
    type DrawItem = { sortY: number; draw: () => void };
    const drawList: DrawItem[] = [];

    for (const obs of this.obstacles) {
      if (obs.kind === 'lake') continue;
      drawList.push({
        sortY: obs.y + obs.ry * 0.5,
        draw: () => this.drawObstacle(ctx, obs),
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

    // 3. Attacks, particles, floating damage numbers
    this.drawAttacks(ctx);
    this.drawParticles(ctx);
    this.drawFloatingTexts(ctx);

    ctx.restore();
  }

  private drawArena(ctx: CanvasRenderingContext2D): void {
    const cx = ARENA_CENTER.x;
    const cy = ARENA_CENTER.y;
    const radius = this.arena.radius;
    const floorImg = getArenaSprite(this.arena.floorSprite);
    const floorPattern = floorImg ? ctx.createPattern(floorImg, 'repeat') : null;

    ctx.save();

    // Deep atmospheric outer surround
    const pad = 900;
    const outerGrad = ctx.createRadialGradient(cx, cy, radius * 0.85, cx, cy, radius + 380);
    outerGrad.addColorStop(0, this.arena.outerColors[0]);
    outerGrad.addColorStop(0.5, this.arena.outerColors[1]);
    outerGrad.addColorStop(1, this.arena.outerColors[2]);
    ctx.fillStyle = outerGrad;
    ctx.fillRect(cx - radius - pad, cy - radius - pad, (radius + pad) * 2, (radius + pad) * 2);

    // Outer stadium halo
    ctx.beginPath();
    ctx.arc(cx, cy, radius + 16, 0, Math.PI * 2);
    ctx.fillStyle = this.arena.rimOuterColor;
    ctx.fill();

    // Clipped round stadium playable floor
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.clip();

    if (floorPattern) {
      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = floorPattern;
      ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
    } else {
      ctx.fillStyle = this.arena.fallbackFloorColor;
      ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
    }

    // Subtle stadium spotlight gradient
    const glow = ctx.createRadialGradient(cx, cy - 20, 20, cx, cy, radius);
    if (this.arena.theme === 'gym') {
      glow.addColorStop(0, 'rgba(186, 230, 253, 0.14)');
      glow.addColorStop(0.68, 'rgba(15, 23, 42, 0.04)');
      glow.addColorStop(1, 'rgba(2, 6, 23, 0.38)');
    } else {
      glow.addColorStop(0, 'rgba(254, 249, 195, 0.14)');
      glow.addColorStop(0.68, 'rgba(20, 83, 45, 0.04)');
      glow.addColorStop(1, 'rgba(5, 22, 12, 0.36)');
    }
    ctx.fillStyle = glow;
    ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);

    // Midfield line & center diamond emblem
    ctx.strokeStyle = this.arena.lineColor;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx, cy - radius + 14);
    ctx.lineTo(cx, cy + radius - 14);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(cx, cy - 38);
    ctx.lineTo(cx + 38, cy);
    ctx.lineTo(cx, cy + 38);
    ctx.lineTo(cx - 38, cy);
    ctx.closePath();
    ctx.stroke();

    // Ground lakes
    for (const obs of this.obstacles) {
      if (obs.kind === 'lake') this.drawObstacle(ctx, obs);
    }

    ctx.restore();

    // Crisp stadium perimeter rim
    ctx.strokeStyle = this.arena.rimOuterColor;
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(cx, cy, radius + 4, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = this.arena.rimInnerColor;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.stroke();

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

    // Soft contact ground shadow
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

    // Dash afterimages
    for (const img of f.afterimages) {
      ctx.save();
      ctx.globalAlpha = img.alpha * 0.55;
      drawPokemonSprite(ctx, {
        species,
        x: img.x,
        y: img.y,
        z: 0,
        facingX: img.facingX,
        facingY: img.facingY,
        animTime: f.animTime,
        isMoving: true,
        isCharging: false,
        isCasting: false,
        hitFlashTimer: 0,
        invulnTimer: 0,
        isEnemy: f.side === 'enemy',
      });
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
      ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.beginPath();
      ctx.moveTo(7, 0);
      ctx.lineTo(-4, -5);
      ctx.lineTo(-2, 0);
      ctx.lineTo(-4, 5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Actual Pokémon sprite at exact Pokédex scale!
    drawPokemonSprite(ctx, {
      species,
      x: f.x,
      y: f.y,
      z: f.z,
      facingX: f.facingX,
      facingY: f.facingY,
      animTime: f.animTime,
      isMoving: f.isMoving,
      isCharging: false,
      isCasting: f.castTimer > 0,
      castColor: f.castMove?.color,
      hitFlashTimer: f.hitFlashTimer,
      invulnTimer: f.invulnTimer,
      isEnemy: f.side === 'enemy',
    });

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
    ctx.restore();
  }

  private drawAttacks(ctx: CanvasRenderingContext2D): void {
    for (const atk of this.attacks) {
      const progress = Math.min(1, atk.age / Math.max(0.05, atk.duration));
      const fade = 1 - progress * 0.7;

      ctx.save();
      if (atk.move.archetype === 'projectile') {
        const grad = ctx.createRadialGradient(atk.x, atk.y, 2, atk.x, atk.y, atk.radius * 1.45);
        grad.addColorStop(0, atk.move.coreColor || '#ffffff');
        grad.addColorStop(0.5, atk.move.color);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(atk.x, atk.y, atk.radius * 1.45, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = atk.move.coreColor || '#ffffff';
        ctx.beginPath();
        ctx.arc(atk.x, atk.y, atk.radius * 0.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (atk.move.archetype === 'beam') {
        const angle = Math.atan2(atk.dirY, atk.dirX);
        ctx.translate(atk.originX, atk.originY);
        ctx.rotate(angle);
        const pulse = 0.85 + Math.sin(atk.age * 45) * 0.18;
        const w = atk.radius * 2 * pulse * (1 - progress * 0.35);

        ctx.globalAlpha = 0.38 * fade;
        ctx.fillStyle = atk.move.color;
        ctx.fillRect(10, -w * 0.85, atk.length, w * 1.7);

        ctx.globalAlpha = 0.85 * fade;
        ctx.fillStyle = atk.move.color;
        ctx.fillRect(10, -w * 0.45, atk.length, w * 0.9);

        ctx.globalAlpha = 0.95 * fade;
        ctx.fillStyle = atk.move.coreColor || '#ffffff';
        ctx.fillRect(10, -w * 0.2, atk.length, w * 0.4);
      } else if (atk.move.archetype === 'cone') {
        const angle = Math.atan2(atk.dirY, atk.dirX);
        const half = atk.move.coneAngle ?? 0.52;
        const reach = atk.radius * (0.45 + 0.55 * Math.min(1, progress * 1.8));
        ctx.translate(atk.originX, atk.originY);
        ctx.globalAlpha = 0.55 * fade;
        ctx.fillStyle = atk.move.color;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, reach, angle - half, angle + half);
        ctx.closePath();
        ctx.fill();

        ctx.globalAlpha = 0.8 * fade;
        ctx.strokeStyle = atk.move.coreColor || '#ffffff';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, reach * 0.82, angle - half * 0.85, angle + half * 0.85);
        ctx.stroke();
      } else if (atk.move.archetype === 'aoe' || atk.move.archetype === 'teleport') {
        const curR = atk.radius * (0.35 + 0.65 * progress);
        ctx.globalAlpha = 0.28 * fade;
        ctx.fillStyle = atk.move.color;
        ctx.beginPath();
        ctx.arc(atk.x, atk.y, curR, 0, Math.PI * 2);
        ctx.fill();

        ctx.globalAlpha = 0.9 * fade;
        ctx.strokeStyle = atk.move.coreColor || '#ffffff';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(atk.x, atk.y, curR, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        // Melee / Dash slash arc
        const angle = Math.atan2(atk.dirY, atk.dirX);
        ctx.translate(atk.x, atk.y);
        ctx.rotate(angle);
        ctx.globalAlpha = 0.85 * fade;
        ctx.strokeStyle = atk.move.color;
        ctx.lineWidth = 8;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(-8, 0, atk.radius * 0.85, -1.05, 1.05);
        ctx.stroke();

        ctx.strokeStyle = atk.move.coreColor || '#ffffff';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(-8, 0, atk.radius * 0.85, -0.85, 0.85);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  private drawParticles(ctx: CanvasRenderingContext2D): void {
    for (const p of this.particles) {
      ctx.save();
      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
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
        dashRechargeRatio: this.player.dashRechargeTimer / DASH_RECHARGE_SEC,
        switchCooldown: this.player.switchCooldown,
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
          return {
            id: mv.id,
            name: mv.name,
            type: mv.type,
            mpCost: mv.mpCost,
            cooldown: pActive.cooldowns[slot],
            maxCooldown: Math.max(0.32, mv.cooldown),
            canAfford: pActive.mp >= mv.mpCost,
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
