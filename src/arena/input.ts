export interface ArenaInputState {
  moveX: number;
  moveY: number;
  mouseScreenX: number;
  mouseScreenY: number;
  mouseActive: boolean;
  castMove: number | null; // 0..3
  dash: boolean;
  switchNext: boolean;
  switchSlot: number | null; // 0..2
  pause: boolean;
}

export class ArenaInput {
  private keys = new Set<string>();
  private queuedCast: number | null = null;
  private queuedDash = false;
  private queuedSwitchNext = false;
  private queuedSwitchSlot: number | null = null;
  private queuedPause = false;

  private mouseScreenX = 0;
  private mouseScreenY = 0;
  private mouseActive = false;
  private canvas: HTMLCanvasElement;

  private touchMoveX = 0;
  private touchMoveY = 0;
  private activeTouchId: number | null = null;
  private touchOriginX = 0;
  private touchOriginY = 0;

  private onKeyDown: (e: KeyboardEvent) => void;
  private onKeyUp: (e: KeyboardEvent) => void;
  private onMouseMove: (e: MouseEvent) => void;
  private onMouseDown: (e: MouseEvent) => void;
  private onContextMenu: (e: MouseEvent) => void;
  private onTouchStart: (e: TouchEvent) => void;
  private onTouchMove: (e: TouchEvent) => void;
  private onTouchEnd: (e: TouchEvent) => void;
  private onBlur: () => void;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;

    this.onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

      const code = e.code;
      this.keys.add(code);

      if (code === 'Space' || code === 'ShiftLeft' || code === 'ShiftRight') {
        e.preventDefault();
        if (!e.repeat) this.queuedDash = true;
      } else if (code === 'Digit1' || code === 'Numpad1' || code === 'KeyJ') {
        if (!e.repeat) this.queuedCast = 0;
      } else if (code === 'Digit2' || code === 'Numpad2' || code === 'KeyK') {
        if (!e.repeat) this.queuedCast = 1;
      } else if (code === 'Digit3' || code === 'Numpad3' || code === 'KeyQ') {
        if (!e.repeat) this.queuedCast = 2;
      } else if (code === 'Digit4' || code === 'Numpad4' || code === 'KeyE') {
        if (!e.repeat) this.queuedCast = 3;
      } else if (code === 'Tab') {
        e.preventDefault();
        if (!e.repeat) this.queuedSwitchNext = true;
      } else if (code === 'KeyZ') {
        if (!e.repeat) this.queuedSwitchSlot = 0;
      } else if (code === 'KeyX') {
        if (!e.repeat) this.queuedSwitchSlot = 1;
      } else if (code === 'KeyC') {
        if (!e.repeat) this.queuedSwitchSlot = 2;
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
        this.queuedCast = 0;
      } else if (e.button === 2) {
        this.queuedCast = 1;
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
      this.activeTouchId = null;
      this.touchMoveX = 0;
      this.touchMoveY = 0;
    };

    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    canvas.addEventListener('mousemove', this.onMouseMove);
    canvas.addEventListener('mousedown', this.onMouseDown);
    canvas.addEventListener('contextmenu', this.onContextMenu);
    canvas.addEventListener('touchstart', this.onTouchStart, { passive: true });
    canvas.addEventListener('touchmove', this.onTouchMove, { passive: false });
    canvas.addEventListener('touchend', this.onTouchEnd);
    canvas.addEventListener('touchcancel', this.onTouchEnd);
  }

  public triggerMove(slot: number): void {
    this.queuedCast = slot;
  }

  public triggerDash(): void {
    this.queuedDash = true;
  }

  public triggerSwitch(slot: number): void {
    this.queuedSwitchSlot = slot;
  }

  public consume(): ArenaInputState {
    let moveX = this.touchMoveX;
    let moveY = this.touchMoveY;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveX -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveX += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveY -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveY += 1;

    const len = Math.hypot(moveX, moveY);
    if (len > 1) {
      moveX /= len;
      moveY /= len;
    }

    const state: ArenaInputState = {
      moveX,
      moveY,
      mouseScreenX: this.mouseScreenX,
      mouseScreenY: this.mouseScreenY,
      mouseActive: this.mouseActive,
      castMove: this.queuedCast,
      dash: this.queuedDash,
      switchNext: this.queuedSwitchNext,
      switchSlot: this.queuedSwitchSlot,
      pause: this.queuedPause,
    };

    this.queuedCast = null;
    this.queuedDash = false;
    this.queuedSwitchNext = false;
    this.queuedSwitchSlot = null;
    this.queuedPause = false;

    return state;
  }

  public destroy(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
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
