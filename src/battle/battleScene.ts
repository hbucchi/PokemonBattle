import { MOVES, MoveDef } from '../data/moves';
import { POKEMON_SPECIES } from '../data/pokemon';
import { getTypeMultiplier, TYPE_COLORS } from '../data/types';
import { AudioManager } from '../engine/audio';
import { InputManager } from '../engine/input';
import { drawPokemonSprite, preloadPokemonSprites } from '../sprites/spriteRenderer';
import {
  ActiveAttack,
  createPartyMember,
  Fighter,
  FloatingText,
  Particle,
  PartyMember,
  PokeballProjectile,
} from './entities';

interface EncounterDef {
  title: string;
  speciesId: string;
  level: number;
  arenaTheme: 'grass' | 'forest' | 'gym';
  isWild: boolean;
}

const ENCOUNTERS: EncounterDef[] = [
  { title: 'Route 1 — Wild Pidgey', speciesId: 'pidgey', level: 10, arenaTheme: 'grass', isWild: true },
  { title: 'Route 1 — Wild Rattata', speciesId: 'rattata', level: 11, arenaTheme: 'grass', isWild: true },
  { title: 'Viridian Forest — Wild Pikachu', speciesId: 'pikachu', level: 12, arenaTheme: 'forest', isWild: true },
  { title: 'Pewter Gym — Geodude', speciesId: 'geodude', level: 13, arenaTheme: 'gym', isWild: false },
  { title: 'Pewter Gym Leader Brock — Onix', speciesId: 'onix', level: 15, arenaTheme: 'gym', isWild: false },
];

const ARENA = {
  left: 32,
  top: 76,
  right: 688,
  bottom: 392,
};

export class BattleScene {
  private party: PartyMember[] = [];
  private activePartyIndex = 0;
  private encounterIndex = 0;
  private caughtNames: string[] = [];

  private player!: Fighter;
  private enemy!: Fighter;

  private attacks: ActiveAttack[] = [];
  private pokeballs: PokeballProjectile[] = [];
  private particles: Particle[] = [];
  private floatingTexts: FloatingText[] = [];

  private nextAttackId = 1;
  private shakeTimer = 0;
  private shakeIntensity = 0;
  private hitstopTimer = 0;
  private bannerText = '';
  private bannerTimer = 0;
  private state: 'fighting' | 'victory' | 'defeat' | 'campaign_clear' = 'fighting';
  private stateTimer = 0;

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
    ]);
    preloadPokemonSprites(Object.keys(POKEMON_SPECIES));
    this.startNewRun();
  }

  private startNewRun(): void {
    this.party = [
      createPartyMember(POKEMON_SPECIES.charmander, 12),
      createPartyMember(POKEMON_SPECIES.squirtle, 12),
      createPartyMember(POKEMON_SPECIES.bulbasaur, 12),
      createPartyMember(POKEMON_SPECIES.pikachu, 12),
    ];
    this.activePartyIndex = 0;
    this.encounterIndex = 0;
    this.caughtNames = [];
    this.loadEncounter(0);
  }

  private loadEncounter(index: number): void {
    this.encounterIndex = index;
    const enc = ENCOUNTERS[index];
    const enemySpecies = POKEMON_SPECIES[enc.speciesId];

    // Restore player party MP slightly & revive if starting fresh
    const activeMember = this.party[this.activePartyIndex];
    activeMember.mp = activeMember.species.maxMp;

    this.player = this.makeFighter(activeMember, false, 180, 235, 1, 0);
    this.enemy = this.makeFighter(createPartyMember(enemySpecies, enc.level), true, 540, 235, -1, 0);

    this.attacks = [];
    this.pokeballs = [];
    this.particles = [];
    this.floatingTexts = [];
    this.state = 'fighting';
    this.stateTimer = 0;
    this.showBanner(enc.title, 2.4);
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
      vx: 0,
      vy: 0,
      facingX,
      facingY,
      animTime: 0,
      hitFlashTimer: 0,
      invulnTimer: 0,
      dashTimer: 0,
      dashCooldown: 0,
      dashDirX: facingX,
      dashDirY: facingY,
      castingMove: null,
      castTimer: 0,
      castDirX: facingX,
      castDirY: facingY,
      basicCooldown: 0,
      aiThinkTimer: 0.6,
      aiStrafeDir: 1,
    };
  }

  private showBanner(text: string, duration = 1.8): void {
    this.bannerText = text;
    this.bannerTimer = duration;
  }

  public update(dt: number): void {
    if (this.bannerTimer > 0) this.bannerTimer = Math.max(0, this.bannerTimer - dt);
    if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - dt);

    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      this.updateParticles(dt * 0.35);
      this.updateFloatingTexts(dt);
      return;
    }

    if (this.state !== 'fighting') {
      this.stateTimer += dt;
      this.updateParticles(dt);
      this.updateFloatingTexts(dt);

      if (this.input.wasPressed('confirm') || this.input.wasPressed('dash')) {
        if (this.state === 'victory') {
          if (this.encounterIndex + 1 < ENCOUNTERS.length) {
            // Heal party 35% between fights
            for (const m of this.party) {
              if (m.hp > 0) {
                const maxHp = this.getMaxHp(m);
                m.hp = Math.min(maxHp, m.hp + Math.round(maxHp * 0.35));
              }
            }
            this.loadEncounter(this.encounterIndex + 1);
          } else {
            this.state = 'campaign_clear';
          }
        } else {
          this.startNewRun();
        }
      }
      return;
    }

    this.handlePlayerInput();
    this.updateEnemyAI(dt);

    this.updateFighter(this.player, dt);
    this.updateFighter(this.enemy, dt);
    this.separateFighters();

    this.updateAttacks(dt);
    this.updatePokeballs(dt);
    this.updateParticles(dt);
    this.updateFloatingTexts(dt);
  }

  private handlePlayerInput(): void {
    const f = this.player;

    // Handle clicking directly on bottom HUD move slots or party icons
    if (this.input.pointerTarget.active && this.input.pointerTarget.y >= 400) {
      const px = this.input.pointerTarget.x;
      this.input.pointerTarget.active = false;
      for (let i = 0; i < 4; i++) {
        const sx = 16 + i * 142;
        if (px >= sx && px <= sx + 132) {
          const moveDef = MOVES[f.member.species.moves[i]];
          if (moveDef) this.tryUseMove(f, moveDef, this.enemy);
          return;
        }
      }
      if (px >= 580) {
        this.switchParty(1);
        return;
      }
    }

    // Party switching (Q / E)
    if (this.input.wasPressed('switchPrev')) {
      this.switchParty(-1);
    } else if (this.input.wasPressed('switchNext')) {
      this.switchParty(1);
    }

    // Throw Pokeball (C)
    if (this.input.wasPressed('catch')) {
      this.throwPokeball();
    }

    // Dash / Dodge (Space or Shift)
    if (this.input.wasPressed('dash') && f.dashCooldown <= 0 && !f.castingMove) {
      const mv = this.input.getMoveVector();
      const dx = mv.x !== 0 || mv.y !== 0 ? mv.x : f.facingX;
      const dy = mv.x !== 0 || mv.y !== 0 ? mv.y : f.facingY;
      f.dashTimer = 0.16;
      f.dashCooldown = 0.75;
      f.invulnTimer = Math.max(f.invulnTimer, 0.22);
      f.dashDirX = dx;
      f.dashDirY = dy;
      this.audio.play('dash_tackle', 0.18);
      this.spawnBurst(f.x, f.y + 8, '#e2e8f0', 6);
    }

    // Movement (keyboard WASD/Arrows OR click-to-move pointer target)
    let move = this.input.getMoveVector();
    if (move.x === 0 && move.y === 0 && this.input.pointerTarget.active) {
      const tx = Math.max(ARENA.left + 16, Math.min(ARENA.right - 16, this.input.pointerTarget.x));
      const ty = Math.max(ARENA.top + 16, Math.min(ARENA.bottom - 16, this.input.pointerTarget.y));
      const dx = tx - f.x;
      const dy = ty - f.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 8) {
        move = { x: dx / dist, y: dy / dist };
      } else {
        this.input.pointerTarget.active = false;
      }
    }

    if (f.dashTimer <= 0 && !f.castingMove) {
      const speed = f.member.species.moveSpeed;
      f.vx = move.x * speed;
      f.vy = move.y * speed;
      if (move.x !== 0 || move.y !== 0) {
        f.facingX = move.x;
        f.facingY = move.y;
      }
    }

    // Basic melee attack (J or Z or right-click) — 0 MP, regenerates MP on hit!
    if (this.input.wasPressed('melee') && f.basicCooldown <= 0 && !f.castingMove) {
      const dir = this.getAimDirection(f, this.enemy);
      f.facingX = dir.x;
      f.facingY = dir.y;
      this.startMoveCast(f, MOVES.scratch, dir.x, dir.y, true);
      f.basicCooldown = MOVES.scratch.cooldown;
    }

    // 4 Equipped MP Moves (1, 2, 3, 4)
    const slotActions = ['move1', 'move2', 'move3', 'move4'] as const;
    for (let i = 0; i < 4; i++) {
      if (this.input.wasPressed(slotActions[i])) {
        const moveId = f.member.species.moves[i];
        const moveDef = MOVES[moveId];
        if (moveDef) {
          this.tryUseMove(f, moveDef, this.enemy);
        }
      }
    }
  }

  private getAimDirection(attacker: Fighter, target: Fighter): { x: number; y: number } {
    const mv = attacker.isEnemy ? { x: 0, y: 0 } : this.input.getMoveVector();
    if (!attacker.isEnemy && (mv.x !== 0 || mv.y !== 0)) {
      return mv;
    }
    const dx = target.x - attacker.x;
    const dy = target.y - attacker.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 1) return { x: dx / dist, y: dy / dist };
    return { x: attacker.facingX, y: attacker.facingY };
  }

  private tryUseMove(fighter: Fighter, move: MoveDef, target: Fighter): boolean {
    if (fighter.castingMove || fighter.dashTimer > 0) return false;
    const cd = fighter.member.cooldowns[move.id] ?? 0;
    if (cd > 0) return false;

    if (fighter.member.mp < move.mpCost) {
      if (!fighter.isEnemy) {
        this.spawnText(fighter.x, fighter.y - 28, 'LOW MP!', '#93c5fd', 0.9);
      }
      return false;
    }

    fighter.member.mp -= move.mpCost;
    fighter.member.cooldowns[move.id] = move.cooldown;
    const dir = this.getAimDirection(fighter, target);
    fighter.facingX = dir.x;
    fighter.facingY = dir.y;
    this.startMoveCast(fighter, move, dir.x, dir.y, false);
    return true;
  }

  private startMoveCast(
    fighter: Fighter,
    move: MoveDef,
    dirX: number,
    dirY: number,
    isBasicMelee: boolean,
  ): void {
    fighter.castingMove = move;
    fighter.castTimer = move.castTime;
    fighter.castDirX = dirX;
    fighter.castDirY = dirY;
    fighter.vx *= 0.2;
    fighter.vy *= 0.2;
    if (isBasicMelee) {
      // Mark basic melee via quick cast execution
      fighter.castTimer = 0.04;
    }
  }

  private fireCastMove(fighter: Fighter): void {
    const move = fighter.castingMove;
    if (!move) return;
    fighter.castingMove = null;

    const isBasicMelee = move.id === 'scratch';
    this.audio.play(move.sfxId, 0.24);

    if (move.archetype === 'dash') {
      fighter.dashTimer = move.duration;
      fighter.dashDirX = fighter.castDirX;
      fighter.dashDirY = fighter.castDirY;
    }

    const startX =
      move.archetype === 'melee'
        ? fighter.x + fighter.castDirX * (move.range * 0.65)
        : fighter.x + fighter.castDirX * (fighter.member.species.radius + 8);
    const startY =
      move.archetype === 'melee'
        ? fighter.y + fighter.castDirY * (move.range * 0.65)
        : fighter.y + fighter.castDirY * (fighter.member.species.radius + 8);

    this.attacks.push({
      id: this.nextAttackId++,
      move,
      ownerIsEnemy: fighter.isEnemy,
      x: move.archetype === 'aoe' || move.archetype === 'dash' ? fighter.x : startX,
      y: move.archetype === 'aoe' || move.archetype === 'dash' ? fighter.y : startY,
      vx: move.archetype === 'projectile' ? fighter.castDirX * move.speed : 0,
      vy: move.archetype === 'projectile' ? fighter.castDirY * move.speed : 0,
      dirX: fighter.castDirX,
      dirY: fighter.castDirY,
      elapsed: 0,
      duration: move.duration,
      distanceTraveled: 0,
      hasHit: false,
      isBasicMelee,
    });
  }

  private updateEnemyAI(dt: number): void {
    const e = this.enemy;
    const p = this.player;

    if (e.castingMove || e.dashTimer > 0) return;

    const dx = p.x - e.x;
    const dy = p.y - e.y;
    const dist = Math.hypot(dx, dy) || 1;
    const nx = dx / dist;
    const ny = dy / dist;

    e.facingX = nx;
    e.facingY = ny;

    e.aiThinkTimer -= dt;
    if (e.aiThinkTimer <= 0) {
      e.aiThinkTimer = 0.55 + Math.random() * 0.55;
      if (Math.random() < 0.45) e.aiStrafeDir *= -1;

      // Pick a usable move based on distance
      const candidates = e.member.species.moves
        .map((id) => MOVES[id])
        .filter((m): m is MoveDef => {
          if (!m) return false;
          if ((e.member.cooldowns[m.id] ?? 0) > 0) return false;
          if (e.member.mp < m.mpCost) return false;
          if (m.archetype === 'aoe') return dist < m.radius * 1.15;
          if (m.archetype === 'melee') return dist < m.range + 30;
          if (m.archetype === 'beam') return dist < m.range + 20;
          return true;
        });

      if (candidates.length > 0 && Math.random() < 0.72) {
        const chosen = candidates[Math.floor(Math.random() * candidates.length)];
        this.tryUseMove(e, chosen, p);
        return;
      }
    }

    // Steering: approach if far, strafe at mid-range, back off slightly if very close
    const speed = e.member.species.moveSpeed * 0.78;
    const perpX = -ny * e.aiStrafeDir;
    const perpY = nx * e.aiStrafeDir;

    if (dist > 175) {
      e.vx = (nx * 0.85 + perpX * 0.25) * speed;
      e.vy = (ny * 0.85 + perpY * 0.25) * speed;
    } else if (dist < 62) {
      e.vx = (-nx * 0.5 + perpX * 0.7) * speed;
      e.vy = (-ny * 0.5 + perpY * 0.7) * speed;
    } else {
      e.vx = (nx * 0.2 + perpX * 0.85) * speed;
      e.vy = (ny * 0.2 + perpY * 0.85) * speed;
    }
  }

  private updateFighter(f: Fighter, dt: number): void {
    f.animTime += dt;
    if (f.hitFlashTimer > 0) f.hitFlashTimer = Math.max(0, f.hitFlashTimer - dt);
    if (f.invulnTimer > 0) f.invulnTimer = Math.max(0, f.invulnTimer - dt);
    if (f.dashCooldown > 0) f.dashCooldown = Math.max(0, f.dashCooldown - dt);
    if (f.basicCooldown > 0) f.basicCooldown = Math.max(0, f.basicCooldown - dt);

    // Passive MP regeneration
    f.member.mp = Math.min(f.member.species.maxMp, f.member.mp + f.member.species.mpRegen * dt);

    // Tick move cooldowns
    for (const moveId of Object.keys(f.member.cooldowns)) {
      if (f.member.cooldowns[moveId] > 0) {
        f.member.cooldowns[moveId] = Math.max(0, f.member.cooldowns[moveId] - dt);
      }
    }

    // Handle cast windup
    if (f.castingMove) {
      f.castTimer -= dt;
      if (f.castTimer <= 0) {
        this.fireCastMove(f);
      }
    }

    // Dash movement
    if (f.dashTimer > 0) {
      f.dashTimer = Math.max(0, f.dashTimer - dt);
      const dashSpeed = 430;
      f.vx = f.dashDirX * dashSpeed;
      f.vy = f.dashDirY * dashSpeed;
    }

    f.x += f.vx * dt;
    f.y += f.vy * dt;

    // Friction when dashing ends or casting
    if (f.castingMove) {
      f.vx *= 0.82;
      f.vy *= 0.82;
    }

    // Clamp to arena bounds
    const r = f.member.species.radius;
    f.x = Math.max(ARENA.left + r, Math.min(ARENA.right - r, f.x));
    f.y = Math.max(ARENA.top + r, Math.min(ARENA.bottom - r, f.y));
  }

  private separateFighters(): void {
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
    for (let i = this.attacks.length - 1; i >= 0; i--) {
      const a = this.attacks[i];
      a.elapsed += dt;

      const owner = a.ownerIsEnemy ? this.enemy : this.player;
      const target = a.ownerIsEnemy ? this.player : this.enemy;

      if (a.move.archetype === 'projectile') {
        const stepX = a.vx * dt;
        const stepY = a.vy * dt;
        a.x += stepX;
        a.y += stepY;
        a.distanceTraveled += Math.hypot(stepX, stepY);

        if (Math.random() < 0.65) {
          this.particles.push({
            x: a.x + (Math.random() - 0.5) * 6,
            y: a.y + (Math.random() - 0.5) * 6,
            vx: -a.vx * 0.12 + (Math.random() - 0.5) * 30,
            vy: -a.vy * 0.12 + (Math.random() - 0.5) * 30,
            radius: 3.5,
            color: a.move.color,
            life: 0.22,
            maxLife: 0.22,
          });
        }
      } else if (a.move.archetype === 'dash' || a.move.archetype === 'aoe') {
        a.x = owner.x;
        a.y = owner.y;
      } else if (a.move.archetype === 'beam') {
        a.x = owner.x + a.dirX * (owner.member.species.radius + 6);
        a.y = owner.y + a.dirY * (owner.member.species.radius + 6);
      }

      // Collision check against target
      if (!a.hasHit && target.invulnTimer <= 0 && this.checkAttackHit(a, target)) {
        a.hasHit = true;
        this.applyHit(a, owner, target);
        if (a.move.archetype === 'projectile') {
          this.attacks.splice(i, 1);
          continue;
        }
      }

      // Expire attack
      const outOfBounds =
        a.move.archetype === 'projectile' &&
        (a.x < ARENA.left ||
          a.x > ARENA.right ||
          a.y < ARENA.top ||
          a.y > ARENA.bottom ||
          a.distanceTraveled >= a.move.range);

      if (a.elapsed >= a.duration || outOfBounds) {
        this.attacks.splice(i, 1);
      }
    }
  }

  private checkAttackHit(a: ActiveAttack, target: Fighter): boolean {
    const tr = target.member.species.radius;

    if (a.move.archetype === 'beam') {
      // Distance from target center to beam line segment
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
      return Math.hypot(target.x - cx, target.y - cy) <= a.move.radius + tr;
    }

    if (a.move.archetype === 'aoe') {
      const progress = Math.min(1, a.elapsed / (a.duration * 0.75));
      const currentRadius = a.move.radius * progress;
      return Math.hypot(target.x - a.x, target.y - a.y) <= currentRadius + tr;
    }

    return Math.hypot(target.x - a.x, target.y - a.y) <= a.move.radius + tr;
  }

  private applyHit(a: ActiveAttack, attacker: Fighter, target: Fighter): void {
    const typeMult = getTypeMultiplier(a.move.type, target.member.species.types);
    const stab = attacker.member.species.types.includes(a.move.type) ? 1.2 : 1.0;
    const atkRatio = attacker.member.species.attack / Math.max(25, target.member.species.defense);
    const variance = 0.92 + Math.random() * 0.16;

    const rawDamage = Math.round(a.move.power * 0.42 * atkRatio * stab * typeMult * variance);
    const damage = typeMult === 0 ? 0 : Math.max(2, rawDamage);

    target.member.hp = Math.max(0, target.member.hp - damage);
    target.hitFlashTimer = 0.14;
    target.invulnTimer = 0.18;

    // Basic melee restores MP on hit (DBZ action-RPG loop)
    if (a.isBasicMelee && damage > 0) {
      attacker.member.mp = Math.min(attacker.member.species.maxMp, attacker.member.mp + 12);
      this.spawnText(attacker.x, attacker.y - 26, '+12 MP', '#38bdf8', 0.85);
    }

    // Knockback
    const kx = a.dirX * a.move.knockback * 0.14;
    const ky = a.dirY * a.move.knockback * 0.14;
    target.x += kx;
    target.y += ky;

    // Juice: particles, sound, floating numbers, hitstop, shake
    this.spawnBurst(target.x, target.y, a.move.color, typeMult >= 2 ? 16 : 9);
    this.audio.play(typeMult >= 2 ? 'hit_super' : 'hit_normal', 0.25);

    if (typeMult === 0) {
      this.spawnText(target.x, target.y - 24, 'NO EFFECT', '#94a3b8', 0.95);
    } else {
      const dmgColor = typeMult >= 2 ? '#fde047' : typeMult < 1 ? '#94a3b8' : '#ffffff';
      this.spawnText(target.x, target.y - 24, `-${damage}`, dmgColor, typeMult >= 2 ? 1.25 : 1.0);
      if (typeMult >= 2) {
        this.spawnText(target.x, target.y - 42, 'SUPER EFFECTIVE!', '#fbbf24', 0.85);
        this.hitstopTimer = 0.05;
        this.triggerShake(0.18, 6);
      } else if (typeMult < 1) {
        this.spawnText(target.x, target.y - 42, 'NOT VERY EFFECTIVE', '#cbd5e1', 0.78);
      } else {
        this.triggerShake(0.1, 3);
      }
    }

    // Check KO
    if (target.member.hp <= 0) {
      this.spawnBurst(target.x, target.y, target.member.species.palette.body, 22);
      if (target.isEnemy) {
        this.state = 'victory';
        this.audio.play('catch_success', 0.25);
        this.showBanner(`${target.member.species.name} fainted! Press Enter for next battle`, 99);
      } else {
        const aliveIdx = this.party.findIndex((m) => m.hp > 0);
        if (aliveIdx !== -1) {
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
          this.audio.play('switch_pokemon', 0.25);
          this.showBanner(`Go, ${nextMember.species.name}!`, 1.5);
        } else {
          this.state = 'defeat';
          this.showBanner('All your Pokémon fainted! Press Enter to retry', 99);
        }
      }
    }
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
        this.player.invulnTimer = 0.5;
        this.audio.play('switch_pokemon', 0.24);
        this.spawnBurst(this.player.x, this.player.y, '#93c5fd', 12);
        this.showBanner(`Switched to ${member.species.name}!`, 1.1);
        return;
      }
    }
  }

  private throwPokeball(): void {
    const enc = ENCOUNTERS[this.encounterIndex];
    if (!enc.isWild) {
      this.showBanner("Can't catch a Trainer's Pokémon!", 1.3);
      return;
    }
    if (this.pokeballs.length > 0) return;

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
          this.audio.play('catch_success', 0.28);
          this.spawnBurst(this.enemy.x, this.enemy.y, '#fde047', 24);
          this.caughtNames.push(this.enemy.member.species.name);
          this.state = 'victory';
          this.showBanner(
            `Gotcha! ${this.enemy.member.species.name} was caught! Press Enter`,
            99,
          );
        } else {
          this.spawnBurst(this.enemy.x, this.enemy.y, '#ef4444', 10);
          this.spawnText(this.enemy.x, this.enemy.y - 26, 'BROKE FREE!', '#f87171', 0.95);
        }
        continue;
      }

      if (b.elapsed > 1.2 || b.x < ARENA.left || b.x > ARENA.right || b.y < ARENA.top || b.y > ARENA.bottom) {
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
    const scale = 1 + (member.level - 10) * 0.04;
    return Math.round(member.species.maxHp * scale);
  }

  public render(ctx: CanvasRenderingContext2D, width: number, height: number): void {
    ctx.save();
    if (this.shakeTimer > 0) {
      const sx = (Math.random() - 0.5) * this.shakeIntensity * 2;
      const sy = (Math.random() - 0.5) * this.shakeIntensity * 2;
      ctx.translate(sx, sy);
    }

    this.drawArena(ctx, width, height);
    this.drawAttacks(ctx);
    this.drawPokeballs(ctx);

    // Y-sort fighters so lower one draws in front
    const fighters = [this.player, this.enemy].sort((a, b) => a.y - b.y);
    for (const f of fighters) {
      if (f.member.hp > 0) {
        drawPokemonSprite(ctx, {
          species: f.member.species,
          x: f.x,
          y: f.y,
          facingX: f.facingX,
          facingY: f.facingY,
          animTime: f.animTime,
          isMoving: Math.hypot(f.vx, f.vy) > 10,
          isCasting: f.castingMove !== null,
          castColor: f.castingMove?.color,
          hitFlashTimer: f.hitFlashTimer,
          invulnTimer: f.invulnTimer,
          isEnemy: f.isEnemy,
        });
      }
    }

    this.drawParticles(ctx);
    this.drawFloatingTexts(ctx);
    ctx.restore();

    this.drawHUD(ctx, width, height);
  }

  private drawArena(ctx: CanvasRenderingContext2D, width: number, height: number): void {
    const theme = ENCOUNTERS[this.encounterIndex].arenaTheme;

    // Outer frame background
    ctx.fillStyle = theme === 'gym' ? '#27272a' : theme === 'forest' ? '#14291d' : '#1b3824';
    ctx.fillRect(0, 0, width, height);

    // Arena floor
    ctx.fillStyle = theme === 'gym' ? '#57534e' : theme === 'forest' ? '#244a32' : '#3b7a44';
    ctx.fillRect(ARENA.left, ARENA.top, ARENA.right - ARENA.left, ARENA.bottom - ARENA.top);

    // Subtle tile grid (GBA 32x32 feel)
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.08)';
    ctx.lineWidth = 1;
    for (let x = ARENA.left; x <= ARENA.right; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, ARENA.top);
      ctx.lineTo(x, ARENA.bottom);
      ctx.stroke();
    }
    for (let y = ARENA.top; y <= ARENA.bottom; y += 32) {
      ctx.beginPath();
      ctx.moveTo(ARENA.left, y);
      ctx.lineTo(ARENA.right, y);
      ctx.stroke();
    }

    // Center battlefield ring
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(360, 234, 130, 72, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Arena border
    ctx.strokeStyle = theme === 'gym' ? '#a8a29e' : '#14532d';
    ctx.lineWidth = 4;
    ctx.strokeRect(ARENA.left, ARENA.top, ARENA.right - ARENA.left, ARENA.bottom - ARENA.top);

    // Click-to-move waypoint indicator
    if (this.input.pointerTarget.active && this.state === 'fighting') {
      const tx = Math.max(ARENA.left + 16, Math.min(ARENA.right - 16, this.input.pointerTarget.x));
      const ty = Math.max(ARENA.top + 16, Math.min(ARENA.bottom - 16, this.input.pointerTarget.y));
      ctx.save();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(tx, ty, 10, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(56, 189, 248, 0.45)';
      ctx.beginPath();
      ctx.arc(tx, ty, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  private drawAttacks(ctx: CanvasRenderingContext2D): void {
    for (const a of this.attacks) {
      ctx.save();
      const alpha = Math.max(0.25, 1 - a.elapsed / a.duration);

      if (a.move.archetype === 'projectile') {
        ctx.fillStyle = a.move.color;
        ctx.beginPath();
        ctx.arc(a.x, a.y, a.move.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = a.move.coreColor;
        ctx.beginPath();
        ctx.arc(a.x, a.y, a.move.radius * 0.55, 0, Math.PI * 2);
        ctx.fill();
      } else if (a.move.archetype === 'melee') {
        const angle = Math.atan2(a.dirY, a.dirX);
        ctx.strokeStyle = a.move.color;
        ctx.lineWidth = 7;
        ctx.lineCap = 'round';
        ctx.globalAlpha = alpha;
        ctx.beginPath();
        ctx.arc(a.x, a.y, a.move.radius * 0.9, angle - 0.9, angle + 0.9);
        ctx.stroke();
      } else if (a.move.archetype === 'beam') {
        const endX = a.x + a.dirX * a.move.range;
        const endY = a.y + a.dirY * a.move.range;
        const pulse = 1 + Math.sin(a.elapsed * 45) * 0.18;
        ctx.lineCap = 'round';
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = a.move.color;
        ctx.lineWidth = a.move.radius * 1.45 * pulse;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(endX, endY);
        ctx.stroke();

        ctx.strokeStyle = a.move.coreColor;
        ctx.lineWidth = a.move.radius * 0.65 * pulse;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(endX, endY);
        ctx.stroke();
      } else if (a.move.archetype === 'aoe') {
        const progress = Math.min(1, a.elapsed / (a.duration * 0.75));
        const rad = a.move.radius * progress;
        ctx.globalAlpha = alpha * 0.85;
        ctx.strokeStyle = a.move.color;
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.arc(a.x, a.y, rad, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = a.move.coreColor;
        ctx.globalAlpha = alpha * 0.22;
        ctx.beginPath();
        ctx.arc(a.x, a.y, rad, 0, Math.PI * 2);
        ctx.fill();
      } else if (a.move.archetype === 'dash') {
        ctx.globalAlpha = alpha * 0.65;
        ctx.strokeStyle = a.move.color;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(a.x, a.y, a.move.radius, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }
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
    // Top bar background
    ctx.fillStyle = '#111827';
    ctx.fillRect(0, 0, width, 68);
    ctx.fillStyle = '#1f2937';
    ctx.fillRect(0, 66, width, 2);

    // Player status (left)
    this.drawFighterBar(ctx, this.player.member, 16, 10, 270, false);

    // Enemy status (right)
    this.drawFighterBar(ctx, this.enemy.member, width - 286, 10, 270, true);

    // Stage badge center
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 11px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`BATTLE ${this.encounterIndex + 1}/${ENCOUNTERS.length}`, width / 2, 24);
    if (this.caughtNames.length > 0) {
      ctx.fillStyle = '#fbbf24';
      ctx.fillText(`CAUGHT: ${this.caughtNames.length}`, width / 2, 42);
    }

    // Bottom Move Bar (GBA Action RPG Skill Tray)
    ctx.fillStyle = '#111827';
    ctx.fillRect(0, height - 80, width, 80);
    ctx.fillStyle = '#1f2937';
    ctx.fillRect(0, height - 80, width, 2);

    const moves = this.player.member.species.moves;
    const slotW = 132;
    const slotH = 56;
    const startX = 16;
    const slotY = height - 68;

    for (let i = 0; i < 4; i++) {
      const move = MOVES[moves[i]];
      if (!move) continue;
      const sx = startX + i * (slotW + 10);
      const cd = this.player.member.cooldowns[move.id] ?? 0;
      const hasMp = this.player.member.mp >= move.mpCost;

      ctx.fillStyle = hasMp && cd <= 0 ? '#1e293b' : '#0f172a';
      ctx.strokeStyle = TYPE_COLORS[move.type];
      ctx.lineWidth = hasMp && cd <= 0 ? 2 : 1;
      ctx.fillRect(sx, slotY, slotW, slotH);
      ctx.strokeRect(sx, slotY, slotW, slotH);

      // Cooldown overlay
      if (cd > 0) {
        const ratio = cd / move.cooldown;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
        ctx.fillRect(sx, slotY, slotW, slotH * ratio);
      }

      ctx.textAlign = 'left';
      ctx.fillStyle = '#94a3b8';
      ctx.font = 'bold 10px ui-monospace, monospace';
      ctx.fillText(`[${i + 1}] ${move.archetype.toUpperCase()}`, sx + 7, slotY + 15);

      ctx.fillStyle = hasMp ? '#f8fafc' : '#64748b';
      ctx.font = 'bold 12px sans-serif';
      ctx.fillText(move.name, sx + 7, slotY + 33);

      ctx.fillStyle = hasMp ? '#38bdf8' : '#ef4444';
      ctx.font = 'bold 11px ui-monospace, monospace';
      ctx.fillText(`${move.mpCost} MP`, sx + 7, slotY + 49);

      if (cd > 0) {
        ctx.textAlign = 'right';
        ctx.fillStyle = '#fde047';
        ctx.fillText(`${cd.toFixed(1)}s`, sx + slotW - 7, slotY + 49);
      }
    }

    // Party switcher mini-roster (bottom right)
    const partyX = width - 132;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 10px ui-monospace, monospace';
    ctx.fillText('PARTY [Q/E]', partyX, slotY + 11);

    for (let i = 0; i < this.party.length; i++) {
      const m = this.party[i];
      const px = partyX + i * 30;
      const py = slotY + 34;
      const active = i === this.activePartyIndex;
      ctx.fillStyle = m.hp > 0 ? m.species.palette.body : '#334155';
      ctx.strokeStyle = active ? '#fde047' : '#0f172a';
      ctx.lineWidth = active ? 2.5 : 1.5;
      ctx.beginPath();
      ctx.arc(px + 10, py, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Center Banner Toast
    if (this.bannerTimer > 0 && this.bannerText) {
      ctx.save();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      const bw = Math.min(width - 60, Math.max(260, this.bannerText.length * 8.5 + 36));
      const bx = (width - bw) / 2;
      const by = 88;
      ctx.fillRect(bx, by, bw, 34);
      ctx.strokeRect(bx, by, bw, 34);
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(this.bannerText, width / 2, by + 22);
      ctx.restore();
    }

    // Campaign clear overlay
    if (this.state === 'campaign_clear') {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
      ctx.fillRect(0, 68, width, height - 148);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fde047';
      ctx.font = 'bold 26px sans-serif';
      ctx.fillText('BOULDER BADGE EARNED!', width / 2, 210);
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '15px sans-serif';
      ctx.fillText(
        `You cleared Route 1 → Pewter Gym! Caught: ${this.caughtNames.join(', ') || 'None'}`,
        width / 2,
        245,
      );
      ctx.fillStyle = '#93c5fd';
      ctx.fillText('Press Enter or Space to play again', width / 2, 282);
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
    const mpRatio = Math.max(0, member.mp / member.species.maxMp);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText(`${member.species.name}  Lv.${member.level}`, x, y + 13);

    // Type pill
    const primaryType = member.species.types[0];
    ctx.fillStyle = TYPE_COLORS[primaryType];
    ctx.fillRect(x + w - 58, y + 1, 58, 15);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 10px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(primaryType.toUpperCase(), x + w - 29, y + 12);

    // HP Bar
    const barY = y + 21;
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(x, barY, w, 12);
    ctx.fillStyle = hpRatio > 0.5 ? '#22c55e' : hpRatio > 0.22 ? '#facc15' : '#ef4444';
    ctx.fillRect(x + 1, barY + 1, (w - 2) * hpRatio, 10);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 9px ui-monospace, monospace';
    ctx.textAlign = isEnemy ? 'right' : 'left';
    ctx.fillText(`HP ${member.hp}/${maxHp}`, isEnemy ? x + w - 4 : x + 4, barY + 9);

    // MP Bar
    const mpY = y + 37;
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(x, mpY, w, 10);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(x + 1, mpY + 1, (w - 2) * mpRatio, 8);
    ctx.fillStyle = '#e0f2fe';
    ctx.font = 'bold 9px ui-monospace, monospace';
    ctx.fillText(
      `MP ${Math.floor(member.mp)}/${member.species.maxMp}`,
      isEnemy ? x + w - 4 : x + 4,
      mpY + 8,
    );
  }
}
