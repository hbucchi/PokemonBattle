export type ActionName =
  | 'up'
  | 'down'
  | 'left'
  | 'right'
  | 'dash'
  | 'melee'
  | 'move1'
  | 'move2'
  | 'move3'
  | 'move4'
  | 'switchPrev'
  | 'switchNext'
  | 'catch'
  | 'confirm';

const CODE_TO_ACTION: Record<string, ActionName> = {
  KeyW: 'up',
  ArrowUp: 'up',
  KeyS: 'down',
  ArrowDown: 'down',
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
  Space: 'dash',
  ShiftLeft: 'dash',
  ShiftRight: 'dash',
  KeyJ: 'melee',
  KeyZ: 'melee',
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
  KeyC: 'catch',
  Enter: 'confirm',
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
  ' ': 'dash',
  shift: 'dash',
  j: 'melee',
  z: 'melee',
  '1': 'move1',
  '2': 'move2',
  '3': 'move3',
  '4': 'move4',
  q: 'switchPrev',
  e: 'switchNext',
  c: 'catch',
  enter: 'confirm',
};

export interface PointerTarget {
  x: number;
  y: number;
  active: boolean;
}

export class InputManager {
  private held = new Set<ActionName>();
  private justPressed = new Set<ActionName>();
  private virtualHeld = new Set<ActionName>();

  public pointerTarget: PointerTarget = { x: 0, y: 0, active: false };
  public lastKeyboardEventAt = 0;

  constructor(canvas: HTMLCanvasElement) {
    const resolveAction = (e: KeyboardEvent): ActionName | undefined => {
      return CODE_TO_ACTION[e.code] ?? KEY_TO_ACTION[e.key.toLowerCase()];
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const action = resolveAction(e);
      if (!action) return;
      e.preventDefault();
      e.stopPropagation();
      this.lastKeyboardEventAt = performance.now();
      // Cancel click-to-move when user starts steering with keyboard
      if (action === 'up' || action === 'down' || action === 'left' || action === 'right') {
        this.pointerTarget.active = false;
      }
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

    // Attach to both window and canvas (capture phase) so embedded frames never miss keys
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('keyup', onKeyUp, true);
    canvas.addEventListener('keydown', onKeyDown);
    canvas.addEventListener('keyup', onKeyUp);

    window.addEventListener('blur', () => {
      this.held.clear();
      this.virtualHeld.clear();
      this.justPressed.clear();
      this.pointerTarget.active = false;
    });

    // Pointer / click-to-move on the canvas
    let pointerDown = false;
    const updatePointer = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const scaleX = canvas.width / rect.width;
      const scaleY = canvas.height / rect.height;
      this.pointerTarget.x = (e.clientX - rect.left) * scaleX;
      this.pointerTarget.y = (e.clientY - rect.top) * scaleY;
      this.pointerTarget.active = true;
    };

    canvas.addEventListener('pointerdown', (e) => {
      window.focus();
      canvas.focus();
      if (e.button === 2) {
        this.triggerVirtualPress('melee');
        return;
      }
      pointerDown = true;
      updatePointer(e);
    });

    canvas.addEventListener('pointermove', (e) => {
      if (pointerDown) {
        updatePointer(e);
      }
    });

    window.addEventListener('pointerup', () => {
      pointerDown = false;
    });

    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  public setVirtualHeld(action: ActionName, isDown: boolean): void {
    if (isDown) {
      if (!this.virtualHeld.has(action)) {
        this.justPressed.add(action);
      }
      this.virtualHeld.add(action);
      if (action === 'up' || action === 'down' || action === 'left' || action === 'right') {
        this.pointerTarget.active = false;
      }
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
  }
}
