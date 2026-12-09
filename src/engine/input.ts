export type ActionName =
  | 'up'
  | 'down'
  | 'left'
  | 'right'
  | 'basicAttack'
  | 'attack'
  | 'charge'
  | 'jump'
  | 'dash'
  | 'item'
  | 'toggleItem'
  | 'move1'
  | 'move2'
  | 'move3'
  | 'move4'
  | 'switchPrev'
  | 'switchNext'
  | 'confirm'
  | 'start'
  | 'select';

const CODE_TO_ACTION: Record<string, ActionName> = {
  KeyW: 'up',
  ArrowUp: 'up',
  KeyS: 'down',
  ArrowDown: 'down',
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
  // Desktop right-hand UIHJK layout:
  //   U = Charge, I = Dash
  //   H = Basic Attack, J = Special Attack, K = Jump / Fly
  KeyH: 'basicAttack',
  KeyZ: 'basicAttack',
  KeyJ: 'attack',
  KeyL: 'attack',
  KeyX: 'attack',
  KeyU: 'charge',
  ShiftLeft: 'charge',
  ShiftRight: 'charge',
  KeyK: 'jump',
  Space: 'jump',
  KeyI: 'dash',
  KeyF: 'dash',
  KeyV: 'dash',
  KeyC: 'item',
  KeyO: 'toggleItem',
  Digit1: 'move1',
  Numpad1: 'move1',
  Digit2: 'move2',
  Numpad2: 'move2',
  Digit3: 'move3',
  Numpad3: 'move3',
  Digit4: 'move4',
  Numpad4: 'move4',
  KeyQ: 'switchPrev',
  KeyE: 'switchNext',
  Enter: 'confirm',
  Escape: 'start',
  KeyP: 'start',
  Tab: 'select',
};

const KEY_TO_ACTION: Record<string, ActionName> = {
  w: 'up',
  arrowup: 'up',
  s: 'down',
  arrowdown: 'down',
  a: 'left',
  arrowleft: 'left',
  d: 'right',
  arrowright: 'right',
  h: 'basicAttack',
  z: 'basicAttack',
  j: 'attack',
  l: 'attack',
  x: 'attack',
  u: 'charge',
  shift: 'charge',
  k: 'jump',
  ' ': 'jump',
  i: 'dash',
  f: 'dash',
  v: 'dash',
  c: 'item',
  o: 'toggleItem',
  '1': 'move1',
  '2': 'move2',
  '3': 'move3',
  '4': 'move4',
  q: 'switchPrev',
  e: 'switchNext',
  enter: 'confirm',
  escape: 'start',
  p: 'start',
  tab: 'select',
};

export interface CanvasTap {
  x: number;
  y: number;
  pending: boolean;
}

export class InputManager {
  private held = new Set<ActionName>();
  private justPressed = new Set<ActionName>();
  private virtualHeld = new Set<ActionName>();

  // Analog thumbstick vector (-1..1 on each axis)
  private stickX = 0;
  private stickY = 0;

  // Two-finger pinch-to-zoom state (accumulated multiplicative zoom factor per frame)
  private stageTouches = new Map<number, { x: number; y: number }>();
  private lastPinchDist: number | null = null;
  private pendingZoomFactor = 1;
  private suppressTapUntilAllReleased = false;

  public canvasTap: CanvasTap = { x: 0, y: 0, pending: false };

  constructor(canvas: HTMLCanvasElement) {
    const resolveAction = (e: KeyboardEvent): ActionName | undefined => {
      return CODE_TO_ACTION[e.code] ?? KEY_TO_ACTION[e.key.toLowerCase()];
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const action = resolveAction(e);
      if (!action) return;
      e.preventDefault();
      e.stopPropagation();
      if (!this.held.has(action)) {
        this.justPressed.add(action);
      }
      this.held.add(action);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const action = resolveAction(e);
      if (!action) return;
      e.preventDefault();
      this.held.delete(action);
    };

    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('keyup', onKeyUp, true);
    canvas.addEventListener('keydown', onKeyDown);
    canvas.addEventListener('keyup', onKeyUp);

    window.addEventListener('blur', () => {
      this.held.clear();
      this.virtualHeld.clear();
      this.justPressed.clear();
      this.stickX = 0;
      this.stickY = 0;
      this.stageTouches.clear();
      this.lastPinchDist = null;
      this.suppressTapUntilAllReleased = false;
    });

    const isUiControlTarget = (target: EventTarget | null): boolean => {
      if (!(target instanceof Element)) return false;
      return Boolean(
        target.closest('.thumbstick, .gb-actions, .gb-meta, .fs-btn, .gb-menu, .draft-modal'),
      );
    };

    const getTwoFingerDist = (): number | null => {
      if (this.stageTouches.size < 2) return null;
      const pts = Array.from(this.stageTouches.values());
      return Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
    };

    const stageHost = canvas.parentElement ?? canvas;

    stageHost.addEventListener(
      'touchstart',
      (e) => {
        for (let i = 0; i < e.changedTouches.length; i++) {
          const t = e.changedTouches[i];
          if (isUiControlTarget(t.target)) continue;
          this.stageTouches.set(t.identifier, { x: t.clientX, y: t.clientY });
        }
        if (this.stageTouches.size >= 2) {
          e.preventDefault();
          this.canvasTap.pending = false;
          this.suppressTapUntilAllReleased = true;
          this.lastPinchDist = getTwoFingerDist();
        }
      },
      { passive: false },
    );

    stageHost.addEventListener(
      'touchmove',
      (e) => {
        let updated = false;
        for (let i = 0; i < e.changedTouches.length; i++) {
          const t = e.changedTouches[i];
          if (this.stageTouches.has(t.identifier)) {
            this.stageTouches.set(t.identifier, { x: t.clientX, y: t.clientY });
            updated = true;
          }
        }
        if (updated && this.stageTouches.size >= 2) {
          e.preventDefault();
          this.canvasTap.pending = false;
          const dist = getTwoFingerDist();
          if (dist && dist > 6) {
            if (this.lastPinchDist && this.lastPinchDist > 6) {
              const ratio = Math.max(0.8, Math.min(1.25, dist / this.lastPinchDist));
              this.pendingZoomFactor *= ratio;
            }
            this.lastPinchDist = dist;
          }
        }
      },
      { passive: false },
    );

    const onStageTouchEnd = (e: TouchEvent) => {
      for (let i = 0; i < e.changedTouches.length; i++) {
        this.stageTouches.delete(e.changedTouches[i].identifier);
      }
      if (this.stageTouches.size < 2) {
        this.lastPinchDist = null;
      }
      if (this.stageTouches.size === 0) {
        // Defer clearing tap suppression by a tick so lifting the last pinch finger doesn't fire a tap
        setTimeout(() => {
          if (this.stageTouches.size === 0) this.suppressTapUntilAllReleased = false;
        }, 60);
      }
    };
    window.addEventListener('touchend', onStageTouchEnd, { passive: true });
    window.addEventListener('touchcancel', onStageTouchEnd, { passive: true });

    // Support trackpad two-finger pinch (Ctrl+wheel) & mouse wheel zoom on canvas
    stageHost.addEventListener(
      'wheel',
      (e) => {
        if (isUiControlTarget(e.target)) return;
        e.preventDefault();
        const sensitivity = e.ctrlKey ? 0.0085 : 0.0016;
        const factor = Math.max(0.82, Math.min(1.22, Math.exp(-e.deltaY * sensitivity)));
        this.pendingZoomFactor *= factor;
      },
      { passive: false },
    );

    canvas.addEventListener('pointerdown', (e) => {
      window.focus();
      canvas.focus();
      if (this.stageTouches.size >= 2 || this.suppressTapUntilAllReleased) {
        this.canvasTap.pending = false;
        return;
      }
      const rect = canvas.getBoundingClientRect();
      const logicalW = Number(canvas.dataset.logicalWidth) || canvas.width;
      const logicalH = Number(canvas.dataset.logicalHeight) || canvas.height;
      this.canvasTap.x = ((e.clientX - rect.left) * logicalW) / rect.width;
      this.canvasTap.y = ((e.clientY - rect.top) * logicalH) / rect.height;
      this.canvasTap.pending = true;
    });
  }

  public consumeZoomFactor(): number {
    const f = this.pendingZoomFactor;
    this.pendingZoomFactor = 1;
    return f;
  }

  public setThumbstick(x: number, y: number): void {
    this.stickX = x;
    this.stickY = y;
  }

  public setVirtualHeld(action: ActionName, isDown: boolean): void {
    if (isDown) {
      if (!this.virtualHeld.has(action)) {
        this.justPressed.add(action);
      }
      this.virtualHeld.add(action);
    } else {
      this.virtualHeld.delete(action);
    }
  }

  public triggerVirtualPress(action: ActionName): void {
    this.justPressed.add(action);
  }

  public isHeld(action: ActionName): boolean {
    return this.held.has(action) || this.virtualHeld.has(action);
  }

  public wasPressed(action: ActionName): boolean {
    return this.justPressed.has(action);
  }

  public getMoveVector(): { x: number; y: number } {
    if (Math.hypot(this.stickX, this.stickY) > 0.08) {
      return { x: this.stickX, y: this.stickY };
    }
    let x = 0;
    let y = 0;
    if (this.isHeld('left')) x -= 1;
    if (this.isHeld('right')) x += 1;
    if (this.isHeld('up')) y -= 1;
    if (this.isHeld('down')) y += 1;

    if (x !== 0 && y !== 0) {
      const inv = 1 / Math.SQRT2;
      x *= inv;
      y *= inv;
    }
    return { x, y };
  }

  public endFrame(): void {
    this.justPressed.clear();
    this.canvasTap.pending = false;
    this.pendingZoomFactor = 1;
  }
}
