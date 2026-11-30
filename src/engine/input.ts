export type ActionName =
  | 'up'
  | 'down'
  | 'left'
  | 'right'
  | 'basicAttack'
  | 'attack'
  | 'charge'
  | 'jump'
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
  KeyJ: 'basicAttack',
  KeyZ: 'basicAttack',
  KeyL: 'attack',
  KeyX: 'attack',
  KeyK: 'charge',
  ShiftLeft: 'charge',
  ShiftRight: 'charge',
  Space: 'jump',
  KeyC: 'item',
  KeyI: 'toggleItem',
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
  j: 'basicAttack',
  z: 'basicAttack',
  l: 'attack',
  x: 'attack',
  k: 'charge',
  shift: 'charge',
  ' ': 'jump',
  c: 'item',
  i: 'toggleItem',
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
    });

    canvas.addEventListener('pointerdown', (e) => {
      window.focus();
      canvas.focus();
      const rect = canvas.getBoundingClientRect();
      this.canvasTap.x = ((e.clientX - rect.left) * canvas.width) / rect.width;
      this.canvasTap.y = ((e.clientY - rect.top) * canvas.height) / rect.height;
      this.canvasTap.pending = true;
    });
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
  }
}
