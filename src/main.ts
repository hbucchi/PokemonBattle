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

// Wire up Lower-Left Continuous Analog Joystick (tracks on window so holding never drops!)
const stick = document.getElementById('thumbstick') as HTMLDivElement | null;
const knob = document.getElementById('thumbstick-knob') as HTMLDivElement | null;

if (stick && knob) {
  let activePointerId: number | null = null;
  const maxRadius = 25;
  const deadzone = 4;

  const updateStick = (clientX: number, clientY: number) => {
    const rect = stick.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const dist = Math.hypot(dx, dy);

    if (dist <= deadzone) {
      knob.style.transform = 'translate(0px, 0px)';
      input.setThumbstick(0, 0);
      return;
    }

    const angle = Math.atan2(dy, dx);
    const clamped = Math.min(maxRadius, dist);
    const ox = Math.cos(angle) * clamped;
    const oy = Math.sin(angle) * clamped;

    knob.style.transform = `translate(${ox}px, ${oy}px)`;
    // Continuous full-speed directional steering as long as held!
    const strength = Math.min(1, Math.max(0.45, dist / maxRadius));
    input.setThumbstick(Math.cos(angle) * strength, Math.sin(angle) * strength);
  };

  const resetStick = () => {
    activePointerId = null;
    stick.classList.remove('active');
    knob.style.transform = 'translate(0px, 0px)';
    input.setThumbstick(0, 0);
  };

  stick.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    activePointerId = e.pointerId;
    stick.classList.add('active');
    try {
      stick.setPointerCapture(e.pointerId);
    } catch {
      // Fallback: window listeners below still track the drag continuously
    }
    updateStick(e.clientX, e.clientY);
  });

  window.addEventListener('pointermove', (e) => {
    if (activePointerId === null || e.pointerId !== activePointerId) return;
    e.preventDefault();
    updateStick(e.clientX, e.clientY);
  });

  window.addEventListener('pointerup', (e) => {
    if (activePointerId !== null && e.pointerId === activePointerId) {
      resetStick();
    }
  });

  window.addEventListener('pointercancel', (e) => {
    if (activePointerId !== null && e.pointerId === activePointerId) {
      resetStick();
    }
  });
}

// Wire up Lower-Right 4 Game Boy Action Buttons
document.querySelectorAll<HTMLButtonElement>('[data-hold]').forEach((btn) => {
  const action = btn.dataset.hold as ActionName;
  let holdPointerId: number | null = null;

  btn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    holdPointerId = e.pointerId;
    btn.classList.add('pressed');
    try {
      btn.setPointerCapture(e.pointerId);
    } catch {
      // window pointerup handles release
    }
    input.setVirtualHeld(action, true);
  });

  const release = (e: PointerEvent) => {
    if (holdPointerId === null || e.pointerId !== holdPointerId) return;
    holdPointerId = null;
    btn.classList.remove('pressed');
    input.setVirtualHeld(action, false);
  };
  window.addEventListener('pointerup', release);
  window.addEventListener('pointercancel', release);
});

document.querySelectorAll<HTMLButtonElement>('[data-press]').forEach((btn) => {
  const action = btn.dataset.press as ActionName;
  btn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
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
    e.stopPropagation();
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
