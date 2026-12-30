import * as THREE from 'three';

export class ThirdPersonCamera {
  public yaw = 0;       // Horizontal orbit angle (radians, 0 = behind +Z facing)
  public pitch = 0.24;  // Vertical pitch: negative = below looking up, positive = above looking down
  public distance = 8.4;
  public minDistance = 4.2;
  public maxDistance = 16.5;

  public isPointerLocked = false;
  public isFreeOrbiting = false; // True while right-dragging to inspect 360° around the Pokemon
  public lockOn = false;

  public shakeTime = 0;
  public shakeIntensity = 0;

  private isDragging = false;
  private lastX = 0;
  private lastY = 0;
  private currentLookAt = new THREE.Vector3();
  private initialized = false;

  constructor(private domElement: HTMLElement) {
    this.bindEvents();
  }

  private bindEvents(): void {
    this.domElement.addEventListener('contextmenu', (e) => e.preventDefault());

    this.domElement.addEventListener('mousedown', (e) => {
      if (e.button === 2 || e.button === 1) {
        this.isDragging = true;
        this.isFreeOrbiting = true;
        this.lastX = e.clientX;
        this.lastY = e.clientY;
      } else if (e.button === 0 && !this.isPointerLocked) {
        this.isDragging = true;
        this.lastX = e.clientX;
        this.lastY = e.clientY;
      }
    });

    window.addEventListener('mousemove', (e) => {
      if (this.isPointerLocked) {
        this.yaw -= e.movementX * 0.0028;
        this.pitch = THREE.MathUtils.clamp(this.pitch + e.movementY * 0.0025, -1.05, 1.38);
      } else if (this.isDragging) {
        const dx = e.clientX - this.lastX;
        const dy = e.clientY - this.lastY;
        this.lastX = e.clientX;
        this.lastY = e.clientY;
        if (Math.abs(dx) > 0 || Math.abs(dy) > 0) {
          this.yaw -= dx * 0.0065;
          this.pitch = THREE.MathUtils.clamp(this.pitch + dy * 0.0055, -1.05, 1.38);
        }
      }
    });

    window.addEventListener('mouseup', () => {
      this.isDragging = false;
      this.isFreeOrbiting = false;
    });

    this.domElement.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        this.distance = THREE.MathUtils.clamp(this.distance + e.deltaY * 0.007, this.minDistance, this.maxDistance);
      },
      { passive: false }
    );

    // Multi-touch 360° orbit + two-finger pinch zoom (independent of joystick touches)
    let touchId: number | null = null;
    let pinchDist = 0;

    this.domElement.addEventListener(
      'touchstart',
      (e) => {
        if (e.target !== this.domElement) return;
        e.preventDefault();
        if (e.touches.length === 2) {
          const [a, b] = [e.touches[0], e.touches[1]];
          pinchDist = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
          touchId = null;
          return;
        }
        if (touchId === null && e.changedTouches.length > 0) {
          const t = e.changedTouches[0];
          touchId = t.identifier;
          this.lastX = t.clientX;
          this.lastY = t.clientY;
        }
      },
      { passive: false }
    );

    this.domElement.addEventListener(
      'touchmove',
      (e) => {
        if (e.target !== this.domElement) return;
        e.preventDefault();
        if (e.touches.length === 2) {
          const [a, b] = [e.touches[0], e.touches[1]];
          const nextDist = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
          if (pinchDist > 0) {
            const delta = pinchDist - nextDist;
            this.distance = THREE.MathUtils.clamp(this.distance + delta * 0.025, this.minDistance, this.maxDistance);
          }
          pinchDist = nextDist;
          return;
        }
        for (let i = 0; i < e.touches.length; i++) {
          const t = e.touches[i];
          if (t.identifier === touchId) {
            const dx = t.clientX - this.lastX;
            const dy = t.clientY - this.lastY;
            this.lastX = t.clientX;
            this.lastY = t.clientY;
            this.yaw -= dx * 0.0085;
            this.pitch = THREE.MathUtils.clamp(this.pitch + dy * 0.007, -1.05, 1.38);
            break;
          }
        }
      },
      { passive: false }
    );

    const endTouch = (e: TouchEvent) => {
      pinchDist = 0;
      for (let i = 0; i < e.changedTouches.length; i++) {
        if (e.changedTouches[i].identifier === touchId) {
          touchId = null;
          break;
        }
      }
    };
    this.domElement.addEventListener('touchend', endTouch, { passive: true });
    this.domElement.addEventListener('touchcancel', endTouch, { passive: true });

    document.addEventListener('pointerlockchange', () => {
      this.isPointerLocked = document.pointerLockElement === this.domElement;
    });
  }

  public requestLock(): void {
    if (this.domElement.requestPointerLock) {
      this.domElement.requestPointerLock();
    }
  }

  public exitLock(): void {
    if (document.pointerLockElement) {
      document.exitPointerLock();
    }
  }

  public addShake(intensity: number, duration = 0.18): void {
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
    this.shakeTime = Math.max(this.shakeTime, duration);
  }

  /** Forward XZ direction the camera is looking (away from camera, toward crosshair) */
  public getForwardXZ(out = new THREE.Vector3()): THREE.Vector3 {
    // Camera is at offset (+sin(yaw), ..., +cos(yaw)) behind target, so forward is (-sin(yaw), 0, -cos(yaw))
    return out.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)).normalize();
  }

  /** Right XZ direction relative to camera */
  public getRightXZ(out = new THREE.Vector3()): THREE.Vector3 {
    return out.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw)).normalize();
  }

  public update(
    camera: THREE.PerspectiveCamera,
    playerPos: THREE.Vector3,
    enemyPos: THREE.Vector3 | null,
    dt: number,
    keys: Set<string>
  ): void {
    // Keyboard 360° orbit fallback (Arrow keys)
    const orbitSpeed = 2.1;
    if (keys.has('ArrowLeft')) this.yaw += orbitSpeed * dt;
    if (keys.has('ArrowRight')) this.yaw -= orbitSpeed * dt;
    if (keys.has('ArrowUp')) this.pitch = THREE.MathUtils.clamp(this.pitch + 1.45 * dt, -1.05, 1.38);
    if (keys.has('ArrowDown')) this.pitch = THREE.MathUtils.clamp(this.pitch - 1.45 * dt, -1.05, 1.38);

    // Optional soft Lock-On to rival Pokemon (only when not actively free-orbiting with RMB)
    if (this.lockOn && enemyPos && !this.isFreeOrbiting) {
      const toEnemy = new THREE.Vector3().subVectors(enemyPos, playerPos);
      // Desired yaw so camera sits behind player looking toward enemy
      const desiredYaw = Math.atan2(-toEnemy.x, -toEnemy.z);
      let diff = desiredYaw - this.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.yaw += diff * Math.min(1, dt * 7.5);
    }

    // Fortnite-style subtle over-the-right-shoulder offset when behind player
    const shoulderOffset = this.isFreeOrbiting ? 0 : 0.72;
    const rightVec = this.getRightXZ();
    const targetPivot = new THREE.Vector3(
      playerPos.x + rightVec.x * shoulderOffset,
      playerPos.y + 1.65,
      playerPos.z + rightVec.z * shoulderOffset
    );

    if (!this.initialized) {
      this.currentLookAt.copy(targetPivot);
      this.initialized = true;
    } else {
      this.currentLookAt.lerp(targetPivot, Math.min(1, dt * 14));
    }

    // Spherical orbit position around targetPivot
    const horizDist = Math.cos(this.pitch) * this.distance;
    let camX = this.currentLookAt.x + Math.sin(this.yaw) * horizDist;
    let camY = this.currentLookAt.y + Math.sin(this.pitch) * this.distance;
    let camZ = this.currentLookAt.z + Math.cos(this.yaw) * horizDist;

    // When pitching below (negative pitch) to look up from underneath the Pokemon,
    // keep camera just above the grass floor so the opaque island top never blocks the view!
    if (camY < 0.32) {
      camY = 0.32;
    }

    // Apply combat camera shake
    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
      const mag = this.shakeIntensity * (this.shakeTime / 0.18);
      camX += (Math.random() - 0.5) * mag;
      camY += (Math.random() - 0.5) * mag;
      camZ += (Math.random() - 0.5) * mag;
    } else {
      this.shakeIntensity = 0;
    }

    camera.position.set(camX, camY, camZ);

    // Look slightly ahead of the Pokemon in combat (or right at the Pokemon when inspecting 360°)
    const lookTarget = this.currentLookAt.clone();
    if (!this.isFreeOrbiting && this.pitch > -0.3) {
      const fwd = this.getForwardXZ();
      lookTarget.addScaledVector(fwd, 2.2);
      lookTarget.y += 0.25;
    }
    camera.lookAt(lookTarget);
  }
}
