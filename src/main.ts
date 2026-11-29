import './styles.css';
import { BattleScene } from './battle/battleScene';
import { AudioManager } from './engine/audio';
import { InputManager } from './engine/input';

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const ctx = canvas.getContext('2d');

if (!ctx) {
  throw new Error('Could not initialize 2D canvas context');
}

const input = new InputManager();
const audio = new AudioManager();
const scene = new BattleScene(input, audio);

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
