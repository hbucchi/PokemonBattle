import './styles.css';
import { BattleScene } from './battle/battleScene';
import { AudioManager } from './engine/audio';
import { ActionName, InputManager } from './engine/input';

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const ctx = canvas.getContext('2d');

if (!ctx) {
  throw new Error('Could not initialize 2D canvas context');
}

const input = new InputManager(canvas);
const audio = new AudioManager();
const scene = new BattleScene(input, audio);

// Wire up interactive on-screen D-pad and action buttons
document.querySelectorAll<HTMLButtonElement>('[data-hold]').forEach((btn) => {
  const action = btn.dataset.hold as ActionName;
  const down = (e: Event) => {
    e.preventDefault();
    input.setVirtualHeld(action, true);
  };
  const up = () => input.setVirtualHeld(action, false);
  btn.addEventListener('pointerdown', down);
  btn.addEventListener('pointerup', up);
  btn.addEventListener('pointerleave', up);
  btn.addEventListener('pointercancel', up);
});

document.querySelectorAll<HTMLButtonElement>('[data-press]').forEach((btn) => {
  const action = btn.dataset.press as ActionName;
  btn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    input.triggerVirtualPress(action);
  });
});

// Focus canvas on load if permitted
canvas.focus();

let lastTime = performance.now();

function loop(now: number): void {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  scene.update(dt);
  scene.render(ctx!, canvas.width, canvas.height);
  input.endFrame();

  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
