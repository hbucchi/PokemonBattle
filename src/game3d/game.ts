import * as THREE from 'three';
import { ARENA_RADIUS, ArenaScene, buildArena } from './arena';
import { sfx } from './audio';
import { ThirdPersonCamera } from './cameraController';
import { getTypeMultiplier, MoveDef, MOVES, SPECIES, SpeciesDef, SpeciesId } from './data';
import { AnimState, createPokemonRig, PokemonRig } from './models';
import { VfxManager } from './vfx';

export interface FighterState {
  isPlayer: boolean;
  species: SpeciesDef;
  rig: PokemonRig;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  facingYaw: number;
  hp: number;
  mp: number;
  grounded: boolean;
  dashTimer: number;
  dashCooldown: number;
  dashDir: THREE.Vector3;
  attackAnimTimer: number;
  chargeTimer: number;
  hitFlash: number;
  invulnTimer: number;
  cooldowns: Record<string, number>;
  aiTimer: number;
  aiStrafeDir: number;
}

interface ActiveProjectile {
  owner: FighterState;
  move: MoveDef;
  mesh: THREE.Object3D;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  radius: number;
}

export interface HudCallbacks {
  onHudUpdate: (player: FighterState, enemy: FighterState, cam: ThirdPersonCamera) => void;
  onDamageNumber: (screenX: number, screenY: number, amount: number, effectiveness: number, isPlayerTarget: boolean) => void;
  onCallout: (text: string, color?: string) => void;
  onHitMarker: (superEffective: boolean) => void;
  onMatchEnd: (playerWon: boolean, playerSpecies: SpeciesDef, enemySpecies: SpeciesDef) => void;
}

export class PokemonBattle3DGame {
  public mode: 'lobby' | 'battle' | 'ended' = 'lobby';
  public selectedPlayerSpecies: SpeciesId = 'bulbasaur';
  public selectedOpponentMode: 'auto' | SpeciesId = 'auto';

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private arena: ArenaScene;
  private vfx: VfxManager;
  public camCtrl: ThirdPersonCamera;

  private player: FighterState | null = null;
  private enemy: FighterState | null = null;
  private lobbyShowcaseRig: PokemonRig | null = null;
  private projectiles: ActiveProjectile[] = [];

  private keys = new Set<string>();
  private virtualMoveX = 0; // -1 left .. +1 right
  private virtualMoveY = 0; // -1 back .. +1 forward
  private clock = new THREE.Clock();
  private elapsedTime = 0;
  private callbacks: HudCallbacks;

  constructor(private canvas: HTMLCanvasElement, callbacks: HudCallbacks) {
    this.callbacks = callbacks;

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.1, 450);

    this.arena = buildArena(this.scene);
    this.vfx = new VfxManager(this.scene);
    this.camCtrl = new ThirdPersonCamera(canvas);

    this.setupLobbyShowcase('bulbasaur');
    this.bindInput();

    window.addEventListener('resize', this.handleResize);
    this.animate();
  }

  private handleResize = (): void => {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  };

  private bindInput(): void {
    window.addEventListener('keydown', (e) => {
      if (this.mode !== 'battle') return;
      this.keys.add(e.code);

      if (e.code === 'Space') {
        e.preventDefault();
        this.tryJump(this.player);
      } else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        this.tryDash(this.player);
      } else if (e.code === 'KeyJ') {
        this.castPlayerMove('basic_strike');
      } else if (e.code === 'Digit1') {
        this.castPlayerSlot(0);
      } else if (e.code === 'Digit2') {
        this.castPlayerSlot(1);
      } else if (e.code === 'Digit3') {
        this.castPlayerSlot(2);
      } else if (e.code === 'Digit4') {
        this.castPlayerSlot(3);
      } else if (e.code === 'Tab') {
        e.preventDefault();
        this.camCtrl.lockOn = !this.camCtrl.lockOn;
        this.callbacks.onCallout(this.camCtrl.lockOn ? 'TARGET LOCK-ON' : '360° FREE CAMERA', '#38bdf8');
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    // Left click on canvas during battle: quick strike (if no drag) or pointer-lock option on double click
    let downX = 0;
    let downY = 0;
    this.canvas.addEventListener('mousedown', (e) => {
      if (this.mode !== 'battle') return;
      sfx.unlock();
      downX = e.clientX;
      downY = e.clientY;
    });

    this.canvas.addEventListener('mouseup', (e) => {
      if (this.mode !== 'battle') return;
      if (e.button === 0) {
        const moved = Math.hypot(e.clientX - downX, e.clientY - downY);
        if (moved < 6) {
          this.castPlayerMove('basic_strike');
        }
      }
    });

    this.canvas.addEventListener('dblclick', () => {
      if (this.mode === 'battle' && !this.camCtrl.isPointerLocked) {
        this.camCtrl.requestLock();
      }
    });
  }

  public setupLobbyShowcase(species: SpeciesId): void {
    this.selectedPlayerSpecies = species;
    if (this.lobbyShowcaseRig) {
      this.scene.remove(this.lobbyShowcaseRig.root);
      this.lobbyShowcaseRig = null;
    }
    this.clearBattleEntities();

    const rig = createPokemonRig(species);
    rig.root.position.set(2.4, 0, 0);
    rig.root.scale.setScalar(1.35);
    this.scene.add(rig.root);
    this.lobbyShowcaseRig = rig;
    this.mode = 'lobby';
  }

  private clearBattleEntities(): void {
    if (this.player) {
      this.scene.remove(this.player.rig.root);
      this.player = null;
    }
    if (this.enemy) {
      this.scene.remove(this.enemy.rig.root);
      this.enemy = null;
    }
    for (const p of this.projectiles) {
      this.scene.remove(p.mesh);
    }
    this.projectiles = [];
    this.vfx.clear();
  }

  public startBattle(): void {
    sfx.unlock();
    if (this.lobbyShowcaseRig) {
      this.scene.remove(this.lobbyShowcaseRig.root);
      this.lobbyShowcaseRig = null;
    }
    this.clearBattleEntities();

    const playerSp = this.selectedPlayerSpecies;
    const enemySp: SpeciesId =
      this.selectedOpponentMode === 'auto'
        ? playerSp === 'bulbasaur'
          ? 'charmander'
          : 'bulbasaur'
        : this.selectedOpponentMode;

    this.player = this.createFighter(playerSp, true, new THREE.Vector3(0, 0, 12), Math.PI);
    this.enemy = this.createFighter(enemySp, false, new THREE.Vector3(0, 0, -12), 0);

    // Position camera directly behind player's back looking toward the enemy!
    this.camCtrl.yaw = 0; // Forward is -Z (from +12 toward -12 where enemy stands)
    this.camCtrl.pitch = 0.24;
    this.camCtrl.distance = 8.4;
    this.camCtrl.lockOn = false;

    this.mode = 'battle';
    this.callbacks.onCallout('BATTLE START!', '#fde047');
  }

  private createFighter(speciesId: SpeciesId, isPlayer: boolean, pos: THREE.Vector3, facingYaw: number): FighterState {
    const species = SPECIES[speciesId];
    const rig = createPokemonRig(speciesId);
    rig.root.position.copy(pos);
    rig.root.rotation.y = facingYaw;
    this.scene.add(rig.root);

    // Add a subtle glowing arena base ring under enemy so they are always super readable from afar
    const ringColor = isPlayer ? 0x38bdf8 : 0xf43f5e;
    const baseRing = new THREE.Mesh(
      new THREE.RingGeometry(species.radius * 0.95, species.radius * 1.15, 28),
      new THREE.MeshBasicMaterial({ color: ringColor, transparent: true, opacity: 0.55, side: THREE.DoubleSide })
    );
    baseRing.rotation.x = -Math.PI / 2;
    baseRing.position.y = 0.05;
    rig.root.add(baseRing);

    return {
      isPlayer,
      species,
      rig,
      pos: pos.clone(),
      vel: new THREE.Vector3(),
      facingYaw,
      hp: species.maxHp,
      mp: species.maxMp,
      grounded: true,
      dashTimer: 0,
      dashCooldown: 0,
      dashDir: new THREE.Vector3(0, 0, -1),
      attackAnimTimer: 0,
      chargeTimer: 0,
      hitFlash: 0,
      invulnTimer: 0,
      cooldowns: {},
      aiTimer: 0.8,
      aiStrafeDir: 1,
    };
  }

  public castPlayerSlot(slotIndex: number): void {
    if (this.mode !== 'battle' || !this.player) return;
    const moveId = this.player.species.moves[slotIndex];
    if (moveId) this.castPlayerMove(moveId);
  }

  public castPlayerMove(moveId: string): void {
    if (this.mode !== 'battle' || !this.player || !this.enemy) return;
    // Aim toward camera forward (or directly toward enemy if locked on)
    const aimDir = this.camCtrl.getForwardXZ();
    if (this.camCtrl.lockOn) {
      aimDir.subVectors(this.enemy.pos, this.player.pos);
      aimDir.y = 0;
      if (aimDir.lengthSq() > 0.001) aimDir.normalize();
    }
    this.executeMove(this.player, this.enemy, moveId, aimDir);
  }

  public setVirtualMove(x: number, y: number): void {
    this.virtualMoveX = Math.max(-1, Math.min(1, x));
    this.virtualMoveY = Math.max(-1, Math.min(1, y));
  }

  public jumpPlayer(): void {
    if (this.mode !== 'battle') return;
    sfx.unlock();
    this.tryJump(this.player);
  }

  public dashPlayer(): void {
    if (this.mode !== 'battle') return;
    sfx.unlock();
    this.tryDash(this.player);
  }

  public toggleLockOn(): void {
    if (this.mode !== 'battle') return;
    this.camCtrl.lockOn = !this.camCtrl.lockOn;
    this.callbacks.onCallout(this.camCtrl.lockOn ? 'TARGET LOCK-ON' : '360° FREE CAMERA', '#38bdf8');
  }

  private tryJump(f: FighterState | null): void {
    if (!f || !f.grounded || f.hp <= 0) return;
    f.vel.y = f.species.jumpForce;
    f.grounded = false;
    sfx.playJump();
    this.vfx.spawnShockwave(f.pos, 0xffffff, 2.0, 0.22);
  }

  private tryDash(f: FighterState | null): void {
    if (!f || f.dashCooldown > 0 || f.hp <= 0) return;
    const dir = new THREE.Vector3();
    if (f.isPlayer) {
      const fwd = this.camCtrl.getForwardXZ();
      const right = this.camCtrl.getRightXZ();
      if (this.keys.has('KeyW')) dir.add(fwd);
      if (this.keys.has('KeyS')) dir.sub(fwd);
      if (this.keys.has('KeyD')) dir.add(right);
      if (this.keys.has('KeyA')) dir.sub(right);
      if (Math.abs(this.virtualMoveX) > 0.05 || Math.abs(this.virtualMoveY) > 0.05) {
        dir.addScaledVector(fwd, this.virtualMoveY);
        dir.addScaledVector(right, this.virtualMoveX);
      }
      if (dir.lengthSq() < 0.01) dir.copy(fwd);
    } else {
      dir.set(Math.sin(f.facingYaw), 0, Math.cos(f.facingYaw));
    }
    dir.normalize();
    f.dashDir.copy(dir);
    f.dashTimer = 0.2;
    f.dashCooldown = 1.45;
    f.invulnTimer = 0.26;
    sfx.playDash();
    this.vfx.spawnBurst(f.pos.clone().add(new THREE.Vector3(0, 0.7, 0)), 0xbae6fd, 8, 6);
  }

  private executeMove(attacker: FighterState, target: FighterState, moveId: string, aimDir: THREE.Vector3): boolean {
    if (attacker.hp <= 0 || target.hp <= 0) return false;
    const move = MOVES[moveId];
    if (!move) return false;
    if ((attacker.cooldowns[moveId] ?? 0) > 0) return false;
    if (attacker.mp < move.mpCost) {
      if (attacker.isPlayer) this.callbacks.onCallout('LOW MP — USE STRIKE (LMB)!', '#60a5fa');
      return false;
    }

    attacker.mp = Math.max(0, attacker.mp - move.mpCost);
    attacker.cooldowns[moveId] = move.cooldown;
    attacker.attackAnimTimer = Math.max(0.28, move.duration * 0.65);
    attacker.facingYaw = Math.atan2(aimDir.x, aimDir.z);

    const colorHex = parseInt(move.color.replace('#', ''), 16);

    if (move.archetype === 'melee') {
      if (move.id === 'vine_whip') {
        sfx.playGrass();
        this.vfx.spawnVineWhip(attacker.pos, aimDir, move.range);
      } else {
        sfx.playHit(false);
        this.vfx.spawnSlashArc(attacker.pos, aimDir, colorHex, move.range * 0.65);
      }
      // Check cone/range hit in front of attacker
      const toTarget = new THREE.Vector3().subVectors(target.pos, attacker.pos);
      toTarget.y = 0;
      const dist = toTarget.length();
      if (dist <= move.range + target.species.radius) {
        const dot = dist > 0.01 ? toTarget.clone().normalize().dot(aimDir) : 1;
        if (dot > 0.25) {
          this.applyHit(attacker, target, move, aimDir);
        }
      }
    } else if (move.archetype === 'projectile') {
      if (move.type === 'fire') sfx.playFire();
      else sfx.playGrass();

      const count = move.id === 'razor_leaf' ? 3 : 1;
      for (let i = 0; i < count; i++) {
        const spreadAngle = count === 3 ? (i - 1) * 0.14 : 0;
        const dir = aimDir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), spreadAngle).normalize();
        this.spawnProjectile(attacker, move, dir);
      }
    } else if (move.archetype === 'dash') {
      sfx.playDash();
      attacker.dashDir.copy(aimDir);
      attacker.dashTimer = move.duration;
      attacker.invulnTimer = 0.2;
      this.vfx.spawnShockwave(attacker.pos, colorHex, 3.2, 0.3);
      // Immediate or close lunge check + mid-dash hit check handled via short delay
      setTimeout(() => {
        if (this.mode !== 'battle' || attacker.hp <= 0 || target.hp <= 0) return;
        const dist = attacker.pos.distanceTo(target.pos);
        if (dist <= move.radius + target.species.radius + 3.2) {
          this.applyHit(attacker, target, move, aimDir);
        }
      }, 160);
    } else if (move.archetype === 'aoe') {
      sfx.playFire();
      this.vfx.spawnFireSpin(attacker.pos, move.radius, move.duration);
      this.vfx.spawnShockwave(attacker.pos, colorHex, move.radius * 0.9, 0.45);
      const dist = attacker.pos.distanceTo(target.pos);
      if (dist <= move.radius + target.species.radius) {
        const push = new THREE.Vector3().subVectors(target.pos, attacker.pos);
        push.y = 0;
        if (push.lengthSq() < 0.01) push.copy(aimDir);
        else push.normalize();
        this.applyHit(attacker, target, move, push);
      }
    } else if (move.archetype === 'beam') {
      sfx.playBeam();
      attacker.chargeTimer = 0.35;
      this.vfx.spawnSolarBeam(attacker.pos, aimDir, move.range, move.duration);
      if (attacker.isPlayer) this.camCtrl.addShake(0.35, 0.25);

      // Line-segment distance check from attacker along aimDir
      const toTarget = new THREE.Vector3().subVectors(target.pos, attacker.pos);
      toTarget.y = 0;
      const proj = toTarget.dot(aimDir);
      if (proj > 0 && proj <= move.range) {
        const perpSq = toTarget.lengthSq() - proj * proj;
        const hitRad = move.radius + target.species.radius;
        if (perpSq <= hitRad * hitRad) {
          this.applyHit(attacker, target, move, aimDir);
        }
      }
    } else if (move.archetype === 'cone') {
      sfx.playFire();
      this.vfx.spawnFlamethrowerStream(attacker.pos, aimDir, move.range, move.duration);
      if (attacker.isPlayer) this.camCtrl.addShake(0.28, 0.22);

      const toTarget = new THREE.Vector3().subVectors(target.pos, attacker.pos);
      toTarget.y = 0;
      const dist = toTarget.length();
      if (dist <= move.range + target.species.radius) {
        const dot = dist > 0.01 ? toTarget.clone().normalize().dot(aimDir) : 1;
        if (dot > 0.62) {
          this.applyHit(attacker, target, move, aimDir);
        }
      }
    }

    return true;
  }

  private spawnProjectile(owner: FighterState, move: MoveDef, dir: THREE.Vector3): void {
    const group = new THREE.Group();
    const spawnPos = owner.pos.clone().add(new THREE.Vector3(0, 1.4, 0)).addScaledVector(dir, 1.4);
    group.position.copy(spawnPos);

    if (move.id === 'razor_leaf') {
      const leafMat = new THREE.MeshStandardMaterial({
        color: 0x4ade80,
        emissive: 0x22c55e,
        emissiveIntensity: 0.7,
        roughness: 0.3,
      });
      const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.08, 0.45), leafMat);
      group.add(leaf);
    } else {
      // Ember fireball
      const outer = new THREE.Mesh(
        new THREE.SphereGeometry(0.5, 12, 10),
        new THREE.MeshBasicMaterial({ color: 0xf97316 })
      );
      const inner = new THREE.Mesh(
        new THREE.SphereGeometry(0.28, 10, 8),
        new THREE.MeshBasicMaterial({ color: 0xfef08a })
      );
      const light = new THREE.PointLight(0xff7a1a, 2.5, 8);
      group.add(outer, inner, light);
    }

    this.scene.add(group);
    this.projectiles.push({
      owner,
      move,
      mesh: group,
      pos: spawnPos,
      vel: dir.clone().multiplyScalar(move.speed),
      life: move.duration,
      radius: move.radius,
    });
  }

  private applyHit(attacker: FighterState, target: FighterState, move: MoveDef, dir: THREE.Vector3): void {
    if (target.invulnTimer > 0 || target.hp <= 0) return;

    const mult = getTypeMultiplier(move.type, target.species.types);
    const atkRatio = attacker.species.attack / target.species.defense;
    const rawDamage = move.power * 0.42 * atkRatio * mult * (0.94 + Math.random() * 0.12);
    const damage = Math.max(4, Math.round(rawDamage));

    target.hp = Math.max(0, target.hp - damage);
    target.hitFlash = 1.0;
    target.vel.x += dir.x * move.knockback;
    target.vel.z += dir.z * move.knockback;
    if (target.grounded) {
      target.vel.y = Math.min(8, move.knockback * 0.35);
      target.grounded = false;
    }

    // Basic strike restores MP!
    if (move.id === 'basic_strike') {
      attacker.mp = Math.min(attacker.species.maxMp, attacker.mp + 14);
    }

    const colorHex = parseInt(move.color.replace('#', ''), 16);
    this.vfx.spawnBurst(target.pos.clone().add(new THREE.Vector3(0, 1.3, 0)), colorHex, 14, 10);
    this.vfx.spawnShockwave(target.pos, colorHex, 3.0, 0.28);
    sfx.playHit(mult > 1.05);

    if (attacker.isPlayer) {
      this.callbacks.onHitMarker(mult > 1.05);
      this.camCtrl.addShake(mult > 1.05 ? 0.32 : 0.18, 0.16);
      if (mult > 1.05) this.callbacks.onCallout('SUPER EFFECTIVE!', '#facc15');
    } else {
      this.camCtrl.addShake(0.28, 0.18);
    }

    // Project 3D hit position to 2D screen for Fortnite-style floating damage number
    const screenPt = target.pos.clone().add(new THREE.Vector3(0, target.species.height + 0.6, 0));
    screenPt.project(this.camera);
    if (screenPt.z < 1) {
      const sx = (screenPt.x * 0.5 + 0.5) * window.innerWidth;
      const sy = (-screenPt.y * 0.5 + 0.5) * window.innerHeight;
      this.callbacks.onDamageNumber(sx, sy, damage, mult, target.isPlayer);
    }

    if (target.hp <= 0) {
      this.mode = 'ended';
      this.camCtrl.exitLock();
      const playerWon = !target.isPlayer;
      sfx.playVictory(playerWon);
      this.vfx.spawnBurst(target.pos.clone().add(new THREE.Vector3(0, 1.2, 0)), 0xfde047, 26, 14);
      setTimeout(() => {
        if (this.player && this.enemy) {
          this.callbacks.onMatchEnd(playerWon, this.player.species, this.enemy.species);
        }
      }, 950);
    }
  }

  private updateFighterPhysics(f: FighterState, dt: number): void {
    // Cooldowns & MP regen
    for (const k of Object.keys(f.cooldowns)) {
      if (f.cooldowns[k] > 0) f.cooldowns[k] = Math.max(0, f.cooldowns[k] - dt);
    }
    if (f.dashCooldown > 0) f.dashCooldown = Math.max(0, f.dashCooldown - dt);
    if (f.invulnTimer > 0) f.invulnTimer = Math.max(0, f.invulnTimer - dt);
    if (f.attackAnimTimer > 0) f.attackAnimTimer = Math.max(0, f.attackAnimTimer - dt);
    if (f.chargeTimer > 0) f.chargeTimer = Math.max(0, f.chargeTimer - dt);
    if (f.hitFlash > 0) f.hitFlash = Math.max(0, f.hitFlash - dt * 3.8);

    if (f.hp > 0) {
      f.mp = Math.min(f.species.maxMp, f.mp + f.species.mpRegen * dt);
    }

    // Dash override velocity
    if (f.dashTimer > 0) {
      f.dashTimer = Math.max(0, f.dashTimer - dt);
      f.pos.x += f.dashDir.x * 29 * dt;
      f.pos.z += f.dashDir.z * 29 * dt;
    }

    // Gravity & vertical velocity
    f.vel.y -= 34 * dt;
    f.pos.addScaledVector(f.vel, dt);

    // Horizontal friction
    const damping = Math.exp(-8.5 * dt);
    f.vel.x *= damping;
    f.vel.z *= damping;

    // Ground plane
    if (f.pos.y <= 0) {
      f.pos.y = 0;
      f.vel.y = 0;
      f.grounded = true;
    }

    // Arena Storm Shield circular boundary
    const maxR = ARENA_RADIUS - f.species.radius - 0.3;
    const distFromCenter = Math.hypot(f.pos.x, f.pos.z);
    if (distFromCenter > maxR) {
      const nx = f.pos.x / distFromCenter;
      const nz = f.pos.z / distFromCenter;
      f.pos.x = nx * maxR;
      f.pos.z = nz * maxR;
    }

    // Tactical cover obstacle collisions
    for (const obs of this.arena.obstacles) {
      if (f.pos.y < obs.height) {
        const dx = f.pos.x - obs.x;
        const dz = f.pos.z - obs.z;
        const minD = obs.radius + f.species.radius;
        const dSq = dx * dx + dz * dz;
        if (dSq < minD * minD && dSq > 0.0001) {
          const d = Math.sqrt(dSq);
          f.pos.x = obs.x + (dx / d) * minD;
          f.pos.z = obs.z + (dz / d) * minD;
        }
      }
    }

    // Sync 3D model transform & animation
    f.rig.root.position.copy(f.pos);
    // Smooth yaw interpolation
    let yawDiff = f.facingYaw - f.rig.root.rotation.y;
    while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
    while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
    f.rig.root.rotation.y += yawDiff * Math.min(1, dt * 15);

    const horizSpeed = Math.hypot(f.vel.x, f.vel.z);
    let anim: AnimState = 'idle';
    if (f.hp <= 0) anim = 'faint';
    else if (f.chargeTimer > 0) anim = 'charge';
    else if (f.attackAnimTimer > 0) anim = 'attack';
    else if (!f.grounded) anim = 'jump';
    else if (horizSpeed > 1.2 || f.dashTimer > 0) anim = 'run';

    // Scale shadow disc based on jump height
    const shadowScale = Math.max(0.45, 1 - f.pos.y * 0.12);
    f.rig.shadowDisc.scale.setScalar(shadowScale);
    f.rig.shadowDisc.position.y = -f.pos.y + 0.03;

    f.rig.update(dt, this.elapsedTime, anim, Math.min(1.4, horizSpeed / f.species.moveSpeed), f.hitFlash);
  }

  private updatePlayerControl(dt: number): void {
    const p = this.player;
    if (!p || p.hp <= 0) return;

    const fwd = this.camCtrl.getForwardXZ();
    const right = this.camCtrl.getRightXZ();
    const moveDir = new THREE.Vector3();

    if (this.keys.has('KeyW')) moveDir.add(fwd);
    if (this.keys.has('KeyS')) moveDir.sub(fwd);
    if (this.keys.has('KeyD')) moveDir.add(right);
    if (this.keys.has('KeyA')) moveDir.sub(right);

    const hasStick = Math.hypot(this.virtualMoveX, this.virtualMoveY) > 0.08;
    if (hasStick) {
      moveDir.addScaledVector(fwd, this.virtualMoveY);
      moveDir.addScaledVector(right, this.virtualMoveX);
    }

    if (moveDir.lengthSq() > 0.001) {
      const mag = Math.min(1, moveDir.length());
      moveDir.normalize();
      const targetSpeed = p.species.moveSpeed * (hasStick ? Math.max(0.35, mag) : 1);
      p.vel.x = THREE.MathUtils.lerp(p.vel.x, moveDir.x * targetSpeed, Math.min(1, dt * 12));
      p.vel.z = THREE.MathUtils.lerp(p.vel.z, moveDir.z * targetSpeed, Math.min(1, dt * 12));
    }

    // Fortnite rule: Pokemon ALWAYS faces away from camera (player looking at its back) unless free-orbiting with RMB!
    if (!this.camCtrl.isFreeOrbiting) {
      p.facingYaw = Math.atan2(fwd.x, fwd.z);
    }
  }

  private updateEnemyAI(dt: number): void {
    const ai = this.enemy;
    const player = this.player;
    if (!ai || !player || ai.hp <= 0 || player.hp <= 0) return;

    const toPlayer = new THREE.Vector3().subVectors(player.pos, ai.pos);
    toPlayer.y = 0;
    const dist = toPlayer.length();
    const dirToPlayer = dist > 0.01 ? toPlayer.clone().normalize() : new THREE.Vector3(0, 0, 1);

    ai.facingYaw = Math.atan2(dirToPlayer.x, dirToPlayer.z);
    ai.aiTimer -= dt;

    // Strafe & spacing behavior
    const strafeVec = new THREE.Vector3(-dirToPlayer.z * ai.aiStrafeDir, 0, dirToPlayer.x * ai.aiStrafeDir);
    const desiredVel = new THREE.Vector3();

    if (dist > 13) {
      desiredVel.addScaledVector(dirToPlayer, ai.species.moveSpeed * 0.85);
      desiredVel.addScaledVector(strafeVec, ai.species.moveSpeed * 0.35);
    } else if (dist < 4.8) {
      desiredVel.addScaledVector(dirToPlayer, -ai.species.moveSpeed * 0.35);
      desiredVel.addScaledVector(strafeVec, ai.species.moveSpeed * 0.78);
    } else {
      desiredVel.addScaledVector(strafeVec, ai.species.moveSpeed * 0.65);
      desiredVel.addScaledVector(dirToPlayer, ai.species.moveSpeed * 0.25);
    }

    ai.vel.x = THREE.MathUtils.lerp(ai.vel.x, desiredVel.x, Math.min(1, dt * 6));
    ai.vel.z = THREE.MathUtils.lerp(ai.vel.z, desiredVel.z, Math.min(1, dt * 6));

    if (ai.aiTimer <= 0) {
      ai.aiTimer = 0.75 + Math.random() * 0.85;
      if (Math.random() < 0.35) ai.aiStrafeDir *= -1;
      if (Math.random() < 0.16 && ai.grounded) this.tryJump(ai);

      // Pick a smart move based on distance & MP
      const [m0, m1, m2, m3] = ai.species.moves;
      if (dist < 5.5) {
        if (Math.random() < 0.45 && this.executeMove(ai, player, m2, dirToPlayer)) return;
        if (this.executeMove(ai, player, m0, dirToPlayer)) return;
        this.executeMove(ai, player, 'basic_strike', dirToPlayer);
      } else if (dist < 17) {
        if (Math.random() < 0.45 && this.executeMove(ai, player, m3, dirToPlayer)) return;
        if (this.executeMove(ai, player, m1, dirToPlayer)) return;
      } else {
        if (this.executeMove(ai, player, m1, dirToPlayer)) return;
        if (Math.random() < 0.4) this.executeMove(ai, player, m3, dirToPlayer);
      }
    }
  }

  private updateProjectiles(dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      p.pos.addScaledVector(p.vel, dt);
      p.mesh.position.copy(p.pos);
      p.mesh.rotation.y += dt * 14;

      const target = p.owner.isPlayer ? this.enemy : this.player;
      let hit = false;

      if (target && target.hp > 0) {
        const dx = p.pos.x - target.pos.x;
        const dz = p.pos.z - target.pos.z;
        const dy = p.pos.y - (target.pos.y + 1.2);
        const hitR = p.radius + target.species.radius;
        if (dx * dx + dz * dz < hitR * hitR && Math.abs(dy) < 2.2) {
          const dir = p.vel.clone().setY(0).normalize();
          this.applyHit(p.owner, target, p.move, dir);
          hit = true;
        }
      }

      // Check obstacle hit
      if (!hit) {
        for (const obs of this.arena.obstacles) {
          const d = Math.hypot(p.pos.x - obs.x, p.pos.z - obs.z);
          if (d < obs.radius + 0.4 && p.pos.y < obs.height) {
            this.vfx.spawnBurst(p.pos, 0xfef08a, 7, 6);
            hit = true;
            break;
          }
        }
      }

      if (hit || p.life <= 0 || Math.hypot(p.pos.x, p.pos.z) > ARENA_RADIUS + 2) {
        this.scene.remove(p.mesh);
        this.projectiles.splice(i, 1);
      }
    }
  }

  private resolveFighterSeparation(): void {
    if (!this.player || !this.enemy) return;
    const dx = this.player.pos.x - this.enemy.pos.x;
    const dz = this.player.pos.z - this.enemy.pos.z;
    const minDist = this.player.species.radius + this.enemy.species.radius;
    const dSq = dx * dx + dz * dz;
    if (dSq < minDist * minDist && dSq > 0.0001) {
      const d = Math.sqrt(dSq);
      const push = (minDist - d) * 0.5;
      const nx = dx / d;
      const nz = dz / d;
      this.player.pos.x += nx * push;
      this.player.pos.z += nz * push;
      this.enemy.pos.x -= nx * push;
      this.enemy.pos.z -= nz * push;
    }
  }

  private animate = (): void => {
    requestAnimationFrame(this.animate);
    const dt = Math.min(0.05, this.clock.getDelta());
    this.elapsedTime += dt;

    this.arena.update(dt, this.elapsedTime);
    this.vfx.update(dt);

    if (this.mode === 'lobby') {
      if (this.lobbyShowcaseRig) {
        this.lobbyShowcaseRig.root.rotation.y = Math.sin(this.elapsedTime * 0.65) * 0.55 - 0.35;
        this.lobbyShowcaseRig.update(dt, this.elapsedTime, 'idle', 0, 0);
      }
      // Scenic Fortnite lobby camera looking at the showcase Pokemon on the right
      const sway = Math.sin(this.elapsedTime * 0.35) * 0.6;
      this.camera.position.set(1.2 + sway, 2.9, 7.6);
      this.camera.lookAt(0.4, 1.5, 0);
    } else if (this.player && this.enemy) {
      if (this.mode === 'battle') {
        this.updatePlayerControl(dt);
        this.updateEnemyAI(dt);
      }
      this.updateFighterPhysics(this.player, dt);
      this.updateFighterPhysics(this.enemy, dt);
      this.resolveFighterSeparation();
      this.updateProjectiles(dt);

      this.camCtrl.update(this.camera, this.player.pos, this.enemy.pos, dt, this.keys);
      this.callbacks.onHudUpdate(this.player, this.enemy, this.camCtrl);
    }

    this.renderer.render(this.scene, this.camera);
  };
}
