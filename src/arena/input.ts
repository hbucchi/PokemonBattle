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

  private onKeyDown: (e: KeyboardEvent) => void;
  private onKeyUp: (e: KeyboardEvent) => void;
  private onMouseMove: (e: MouseEvent) => void;
  private onMouseDown: (e: MouseEvent) => void;
  private onContextMenu: (e: MouseEvent) => void;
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

    this.onBlur = () => {
      this.keys.clear();
    };

    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    canvas.addEventListener('mousemove', this.onMouseMove);
    canvas.addEventListener('mousedown', this.onMouseDown);
    canvas.addEventListener('contextmenu', this.onContextMenu);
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
    let moveX = 0;
    let moveY = 0;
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
  }
}
