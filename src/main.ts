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

// Wire up Lower-Left Finger-Sensor Analog Thumbstick
const stick = document.getElementById('thumbstick') as HTMLDivElement | null;
const knob = document.getElementById('thumbstick-knob') as HTMLDivElement | null;

if (stick && knob) {
  let activePointerId: number | null = null;
  const maxRadius = 34;

  const updateStick = (clientX: number, clientY: number) => {
    const rect = stick.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(maxRadius, dist);
    const angle = Math.atan2(dy, dx);
    const ox = Math.cos(angle) * clamped;
    const oy = Math.sin(angle) * clamped;

    knob.style.transform = `translate(${ox}px, ${oy}px)`;
    if (dist > 6) {
      input.setThumbstick(ox / maxRadius, oy / maxRadius);
    } else {
      input.setThumbstick(0, 0);
    }
  };

  const resetStick = () => {
    activePointerId = null;
    stick.classList.remove('active');
    knob.style.transform = 'translate(0px, 0px)';
    input.setThumbstick(0, 0);
  };

  stick.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    activePointerId = e.pointerId;
    stick.setPointerCapture(e.pointerId);
    stick.classList.add('active');
    updateStick(e.clientX, e.clientY);
  });

  stick.addEventListener('pointermove', (e) => {
    if (activePointerId !== e.pointerId) return;
    e.preventDefault();
    updateStick(e.clientX, e.clientY);
  });

  stick.addEventListener('pointerup', (e) => {
    if (activePointerId === e.pointerId) resetStick();
  });
  stick.addEventListener('pointercancel', resetStick);
}

// Wire up Lower-Right 4 Opaque Game Boy Action Buttons
document.querySelectorAll<HTMLButtonElement>('[data-hold]').forEach((btn) => {
  const action = btn.dataset.hold as ActionName;
  const down = (e: PointerEvent) => {
    e.preventDefault();
    btn.classList.add('pressed');
    btn.setPointerCapture(e.pointerId);
    input.setVirtualHeld(action, true);
  };
  const up = () => {
    btn.classList.remove('pressed');
    input.setVirtualHeld(action, false);
  };
  btn.addEventListener('pointerdown', down);
  btn.addEventListener('pointerup', up);
  btn.addEventListener('pointercancel', up);
});

document.querySelectorAll<HTMLButtonElement>('[data-press]').forEach((btn) => {
  const action = btn.dataset.press as ActionName;
  btn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    btn.classList.add('pressed');
    input.triggerVirtualPress(action);
  });
  const clear = () => btn.classList.remove('pressed');
  btn.addEventListener('pointerup', clear);
  btn.addEventListener('pointerleave', clear);
  btn.addEventListener('pointercancel', clear);
});

const itemTogglePill = document.getElementById('item-toggle-pill') as HTMLButtonElement | null;
const atkSub = document.getElementById('atk-sub') as HTMLSpanElement | null;
const itemSub = document.getElementById('item-sub') as HTMLSpanElement | null;

if (itemTogglePill) {
  itemTogglePill.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    input.triggerVirtualPress('toggleItem');
  });
}

canvas.focus();

let lastTime = performance.now();

function loop(now: number): void {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  scene.update(dt);
  scene.render(ctx!, canvas.width, canvas.height);

  // Keep Game Boy action labels synced with selected move & item counts
  const ui = scene.getUiSnapshot();
  if (atkSub) atkSub.textContent = ui.canAdvance ? 'Next ▶' : ui.selectedMoveName;
  if (itemSub) itemSub.textContent = ui.selectedItem === 'potion' ? `Pot ×${ui.potions}` : `Ball ×${ui.pokeballs}`;
  if (itemTogglePill) {
    itemTogglePill.textContent =
      ui.selectedItem === 'potion'
        ? `Potion (${ui.potions}) ⇄`
        : `Poké Ball (${ui.pokeballs}) ⇄`;
  }

  input.endFrame();
  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
