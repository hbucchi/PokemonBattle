export class InputManager {
  private held = new Set<string>();
  private justPressed = new Set<string>();

  constructor() {
    window.addEventListener('keydown', (e) => {
      const code = e.code;
      if (
        code === 'Space' ||
        code === 'ArrowUp' ||
        code === 'ArrowDown' ||
        code === 'ArrowLeft' ||
        code === 'ArrowRight'
      ) {
        e.preventDefault();
      }
      if (!this.held.has(code)) {
        this.justPressed.add(code);
      }
      this.held.add(code);
    });

    window.addEventListener('keyup', (e) => {
      this.held.delete(e.code);
    });

    window.addEventListener('blur', () => {
      this.held.clear();
      this.justPressed.clear();
    });
  }

  public isHeld(code: string): boolean {
    return this.held.has(code);
  }

  public wasPressed(code: string): boolean {
    return this.justPressed.has(code);
  }

  public getMoveVector(): { x: number; y: number } {
    let x = 0;
    let y = 0;
    if (this.isHeld('KeyA') || this.isHeld('ArrowLeft')) x -= 1;
    if (this.isHeld('KeyD') || this.isHeld('ArrowRight')) x += 1;
    if (this.isHeld('KeyW') || this.isHeld('ArrowUp')) y -= 1;
    if (this.isHeld('KeyS') || this.isHeld('ArrowDown')) y += 1;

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
