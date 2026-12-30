export type VirtualButtonName =
  | 'charge'
  | 'basicAttack'
  | 'specialAttack'
  | 'jump'
  | 'dash'
  | 'ninjaArt'
  | 'ultimate'
  | 'tripleFinish';

export interface ArenaInputState {
  moveX: number;
  moveY: number;
  mouseScreenX: number;
  mouseScreenY: number;
  mouseActive: boolean;
  chargeHeld: boolean;
  basicPressed: boolean;
  specialHeld: boolean;
  specialReleased: boolean;
  jumpPressed: boolean;
  jumpHeld: boolean;
  dashPressed: boolean;
  ninjaArtPressed: boolean;
  ultimatePressed: boolean;
  tripleFinishPressed: boolean;
  selectSpecialSlot: number | null; // 1..3
  directCastSlot: number | null; // 0..3
  switchNext: boolean;
  switchPrev: boolean;
  switchSlot: number | null; // 0..2
  pause: boolean;
}

/**
 * Supports the earlier Game Boy action diamond (CHG [U], ATK [H], SPC [J], JMP [K], DSH [I], ART [O], ULT [R])
 * + Left Finger-Sensor Analog Thumbstick + WASD/Arrows + Mouse Aim!
 */
export class ArenaInput {
  private keys = new Set<string>();
  private virtualHeld = new Set<VirtualButtonName>();

  private prevSpecialHeld = false;
  private queuedBasic = false;
  private queuedJump = false;
  private queuedDash = false;
  private queuedNinjaArt = false;
  private queuedUltimate = false;
  private queuedTripleFinish = false;
  private queuedSelectSpecial: number | null = null;
  private queuedDirectCast: number | null = null;
  private queuedSwitchNext = false;
  private queuedSwitchPrev = false;
  private queuedSwitchSlot: number | null = null;
  private queuedPause = false;

  // Analog thumbstick vector (-1..1)
  private stickX = 0;
  private stickY = 0;

  // Canvas drag fallback on touch
  private touchMoveX = 0;
  private touchMoveY = 0;
  private activeTouchId: number | null = null;
  private touchOriginX = 0;
  private touchOriginY = 0;

  private mouseScreenX = 0;
  private mouseScreenY = 0;
  private mouseActive = false;
  private canvas: HTMLCanvasElement;

  private onKeyDown: (e: KeyboardEvent) => void;
  private onKeyUp: (e: KeyboardEvent) => void;
  private onMouseMove: (e: MouseEvent) => void;
  private onMouseDown: (e: MouseEvent) => void;
  private onMouseUp: (e: MouseEvent) => void;
  private onContextMenu: (e: MouseEvent) => void;
  private onTouchStart: (e: TouchEvent) => void;
  private onTouchMove: (e: TouchEvent) => void;
  private onTouchEnd: (e: TouchEvent) => void;
  private onBlur: () => void;

  private rightMouseHeld = false;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;

    this.onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

      const code = e.code;
      this.keys.add(code);

      if (code === 'KeyH' || code === 'KeyZ') {
        if (!e.repeat) this.queuedBasic = true;
      } else if (code === 'KeyK' || code === 'Space') {
        e.preventDefault();
        if (!e.repeat) this.queuedJump = true;
      } else if (code === 'KeyI' || code === 'KeyF') {
        if (!e.repeat) this.queuedDash = true;
      } else if (code === 'KeyO' || code === 'KeyC') {
        if (!e.repeat) this.queuedNinjaArt = true;
      } else if (code === 'KeyR' || code === 'KeyV') {
        if (!e.repeat) this.queuedUltimate = true;
      } else if (code === 'KeyT') {
        if (!e.repeat) this.queuedTripleFinish = true;
      } else if (code === 'Digit1' || code === 'Numpad1') {
        if (!e.repeat) this.queuedDirectCast = 0;
      } else if (code === 'Digit2' || code === 'Numpad2') {
        if (!e.repeat) {
          this.queuedSelectSpecial = 1;
          this.queuedDirectCast = 1;
        }
      } else if (code === 'Digit3' || code === 'Numpad3') {
        if (!e.repeat) {
          this.queuedSelectSpecial = 2;
          this.queuedDirectCast = 2;
        }
      } else if (code === 'Digit4' || code === 'Numpad4') {
        if (!e.repeat) {
          this.queuedSelectSpecial = 3;
          this.queuedDirectCast = 3;
        }
      } else if (code === 'KeyQ') {
        if (!e.repeat) this.queuedSwitchPrev = true;
      } else if (code === 'KeyE' || code === 'Tab') {
        e.preventDefault();
        if (!e.repeat) this.queuedSwitchNext = true;
      } else if (code === 'Escape' || code === 'KeyP') {
        if (!e.repeat) this.queuedPause = true;
      } else if (code === 'ArrowUp' || code === 'ArrowDown' || code === 'ArrowLeft' || code === 'ArrowRight') {
        e.preventDefault();
      }
    };

    this.onKeyUp = (e: KeyboardEvent) => {
      this.keys.delete(e.code);
    };

    this.onMouseMove = (e: MouseEvent) => {
      const rect = this.canvas.getBoundingClientRect();
      this.mouseScreenX = e.clientX - rect.left;
      this.mouseScreenY = e.clientY - rect.top;
      this.mouseActive = true;
    };

    this.onMouseDown = (e: MouseEvent) => {
      const rect = this.canvas.getBoundingClientRect();
      this.mouseScreenX = e.clientX - rect.left;
      this.mouseScreenY = e.clientY - rect.top;
      this.mouseActive = true;
      if (e.button === 0) {
        this.queuedBasic = true;
      } else if (e.button === 2) {
        this.rightMouseHeld = true;
      }
    };

    this.onMouseUp = (e: MouseEvent) => {
      if (e.button === 2) {
        this.rightMouseHeld = false;
      }
    };

    this.onContextMenu = (e: MouseEvent) => {
      e.preventDefault();
    };

    this.onTouchStart = (e: TouchEvent) => {
      if (this.activeTouchId !== null || e.changedTouches.length === 0) return;
      const t = e.changedTouches[0];
      this.activeTouchId = t.identifier;
      this.touchOriginX = t.clientX;
      this.touchOriginY = t.clientY;
      this.touchMoveX = 0;
      this.touchMoveY = 0;
      this.mouseActive = false;
    };

    this.onTouchMove = (e: TouchEvent) => {
      if (this.activeTouchId === null) return;
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        if (t.identifier === this.activeTouchId) {
          e.preventDefault();
          const dx = t.clientX - this.touchOriginX;
          const dy = t.clientY - this.touchOriginY;
          const dist = Math.hypot(dx, dy);
          if (dist > 8) {
            const clamped = Math.min(1, dist / 42);
            this.touchMoveX = (dx / dist) * clamped;
            this.touchMoveY = (dy / dist) * clamped;
          } else {
            this.touchMoveX = 0;
            this.touchMoveY = 0;
          }
          break;
        }
      }
    };

    this.onTouchEnd = (e: TouchEvent) => {
      if (this.activeTouchId === null) return;
      for (let i = 0; i < e.changedTouches.length; i++) {
        if (e.changedTouches[i].identifier === this.activeTouchId) {
          this.activeTouchId = null;
          this.touchMoveX = 0;
          this.touchMoveY = 0;
          break;
        }
      }
    };

    this.onBlur = () => {
      this.keys.clear();
      this.virtualHeld.clear();
      this.rightMouseHeld = false;
      this.stickX = 0;
      this.stickY = 0;
      this.activeTouchId = null;
      this.touchMoveX = 0;
      this.touchMoveY = 0;
    };

    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('mouseup', this.onMouseUp);
    window.addEventListener('blur', this.onBlur);
    canvas.addEventListener('mousemove', this.onMouseMove);
    canvas.addEventListener('mousedown', this.onMouseDown);
    canvas.addEventListener('contextmenu', this.onContextMenu);
    canvas.addEventListener('touchstart', this.onTouchStart, { passive: true });
    canvas.addEventListener('touchmove', this.onTouchMove, { passive: false });
    canvas.addEventListener('touchend', this.onTouchEnd);
    canvas.addEventListener('touchcancel', this.onTouchEnd);
  }

  public setThumbstick(x: number, y: number): void {
    this.stickX = Math.max(-1, Math.min(1, x));
    this.stickY = Math.max(-1, Math.min(1, y));
    if (Math.hypot(x, y) > 0.1) {
      this.mouseActive = false;
    }
  }

  public setVirtualButton(btn: VirtualButtonName, down: boolean): void {
    if (down) {
      this.virtualHeld.add(btn);
      if (btn === 'basicAttack') this.queuedBasic = true;
      if (btn === 'jump') this.queuedJump = true;
      if (btn === 'dash') this.queuedDash = true;
      if (btn === 'ninjaArt') this.queuedNinjaArt = true;
      if (btn === 'ultimate') this.queuedUltimate = true;
      if (btn === 'tripleFinish') this.queuedTripleFinish = true;
    } else {
      this.virtualHeld.delete(btn);
    }
  }

  public selectSpecialMove(slot: number): void {
    if (slot >= 1 && slot <= 3) {
      this.queuedSelectSpecial = slot;
    }
  }

  public triggerMove(slot: number): void {
    if (slot >= 1 && slot <= 3) this.queuedSelectSpecial = slot;
    this.queuedDirectCast = slot;
  }

  public triggerDash(): void {
    this.queuedDash = true;
  }

  public triggerSwitch(slot: number): void {
    this.queuedSwitchSlot = slot;
  }

  public consume(): ArenaInputState {
    let moveX = this.stickX + this.touchMoveX;
    let moveY = this.stickY + this.touchMoveY;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveX -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveX += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveY -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveY += 1;

    const len = Math.hypot(moveX, moveY);
    if (len > 1) {
      moveX /= len;
      moveY /= len;
    }

    const chargeHeld =
      this.keys.has('KeyU') ||
      this.keys.has('ShiftLeft') ||
      this.keys.has('ShiftRight') ||
      this.virtualHeld.has('charge');

    const specialHeld =
      this.keys.has('KeyJ') ||
      this.keys.has('KeyL') ||
      this.keys.has('KeyX') ||
      this.rightMouseHeld ||
      this.virtualHeld.has('specialAttack');

    const specialReleased = this.prevSpecialHeld && !specialHeld;
    this.prevSpecialHeld = specialHeld;

    const jumpHeld =
      this.keys.has('KeyK') ||
      this.keys.has('Space') ||
      this.virtualHeld.has('jump');

    const state: ArenaInputState = {
      moveX,
      moveY,
      mouseScreenX: this.mouseScreenX,
      mouseScreenY: this.mouseScreenY,
      mouseActive: this.mouseActive,
      chargeHeld,
      basicPressed: this.queuedBasic,
      specialHeld,
      specialReleased,
      jumpPressed: this.queuedJump,
      jumpHeld,
      dashPressed: this.queuedDash,
      ninjaArtPressed: this.queuedNinjaArt,
      ultimatePressed: this.queuedUltimate,
      tripleFinishPressed: this.queuedTripleFinish,
      selectSpecialSlot: this.queuedSelectSpecial,
      directCastSlot: this.queuedDirectCast,
      switchNext: this.queuedSwitchNext,
      switchPrev: this.queuedSwitchPrev,
      switchSlot: this.queuedSwitchSlot,
      pause: this.queuedPause,
    };

    this.queuedBasic = false;
    this.queuedJump = false;
    this.queuedDash = false;
    this.queuedNinjaArt = false;
    this.queuedUltimate = false;
    this.queuedTripleFinish = false;
    this.queuedSelectSpecial = null;
    this.queuedDirectCast = null;
    this.queuedSwitchNext = false;
    this.queuedSwitchPrev = false;
    this.queuedSwitchSlot = null;
    this.queuedPause = false;

    return state;
  }

  public destroy(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('mouseup', this.onMouseUp);
    window.removeEventListener('blur', this.onBlur);
    this.canvas.removeEventListener('mousemove', this.onMouseMove);
    this.canvas.removeEventListener('mousedown', this.onMouseDown);
    this.canvas.removeEventListener('contextmenu', this.onContextMenu);
    this.canvas.removeEventListener('touchstart', this.onTouchStart);
    this.canvas.removeEventListener('touchmove', this.onTouchMove);
    this.canvas.removeEventListener('touchend', this.onTouchEnd);
    this.canvas.removeEventListener('touchcancel', this.onTouchEnd);
  }
}
