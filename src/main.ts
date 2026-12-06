import './styles.css';
import { BattleScene } from './battle/battleScene';
import { FATALITY_CATALOG, FatalityVariant } from './battle/fatalityCutscene';
import { getLearnableMovesForSpecies, getUnlockedMovesForSpecies, MOVES } from './data/moves';
import { ALL_SPECIES_SORTED, POKEMON_SPECIES } from './data/pokemon';
import { STAGE_SHORT_LABELS } from './data/stats';
import { TYPE_COLORS } from './data/types';
import { AudioManager } from './engine/audio';
import { ActionName, InputManager } from './engine/input';
import { StoryScene } from './story/storyScene';

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const ctx = canvas.getContext('2d');

if (!ctx) {
  throw new Error('Could not initialize 2D canvas context');
}

const input = new InputManager(canvas);
const audio = new AudioManager();
const scene = new BattleScene(input, audio);
const storyScene = new StoryScene(input, audio);
let activeMode: 'story' | 'battle' = 'story';
storyScene.resetToPalletTown();

// Fullscreen toggle button
const fsBtn = document.getElementById('btn-fullscreen') as HTMLButtonElement | null;
const stageEl = document.getElementById('game-stage') as HTMLElement | null;
if (fsBtn && stageEl) {
  fsBtn.addEventListener('click', () => {
    if (!document.fullscreenElement) {
      void stageEl.requestFullscreen?.().catch(() => {});
    } else {
      void document.exitFullscreen?.().catch(() => {});
    }
  });
}

// Lower-Left Continuous Analog Joystick
// Uses both PointerEvents and safe resize/orientationchange recovery so rotating
// a phone sideways never breaks or stalls directional movement!
const stick = document.getElementById('thumbstick') as HTMLDivElement | null;
const knob = document.getElementById('thumbstick-knob') as HTMLDivElement | null;

if (stick && knob) {
  let activePointerId: number | null = null;
  let activeTouchId: number | null = null;

  const updateStick = (clientX: number, clientY: number) => {
    const rect = stick.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const maxRadius = rect.width * 0.34;
    const deadzone = 4;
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
    const strength = Math.min(1, Math.max(0.5, dist / maxRadius));
    input.setThumbstick(Math.cos(angle) * strength, Math.sin(angle) * strength);
  };

  const resetStick = () => {
    activePointerId = null;
    activeTouchId = null;
    stick.classList.remove('active');
    knob.style.transform = 'translate(0px, 0px)';
    input.setThumbstick(0, 0);
  };

  // Explicit Touch Events (most reliable across iOS Safari & Android Chrome rotations!)
  stick.addEventListener(
    'touchstart',
    (e) => {
      e.preventDefault();
      e.stopPropagation();
      const t = e.changedTouches[0];
      if (!t) return;
      activeTouchId = t.identifier;
      activePointerId = null;
      stick.classList.add('active');
      updateStick(t.clientX, t.clientY);
    },
    { passive: false },
  );

  window.addEventListener(
    'touchmove',
    (e) => {
      if (activeTouchId === null) return;
      for (let i = 0; i < e.touches.length; i++) {
        const t = e.touches[i];
        if (t.identifier === activeTouchId) {
          e.preventDefault();
          updateStick(t.clientX, t.clientY);
          return;
        }
      }
    },
    { passive: false },
  );

  const onTouchEnd = (e: TouchEvent) => {
    if (activeTouchId === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === activeTouchId) {
        resetStick();
        return;
      }
    }
  };
  window.addEventListener('touchend', onTouchEnd, { passive: true });
  window.addEventListener('touchcancel', onTouchEnd, { passive: true });

  // Mouse / Desktop Pointer Events (ignored if touch is active)
  stick.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch') return;
    e.preventDefault();
    e.stopPropagation();
    activePointerId = e.pointerId;
    stick.classList.add('active');
    try {
      stick.setPointerCapture(e.pointerId);
    } catch {
      // window listeners handle drag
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

  // Always reset cleanly on phone rotation / viewport resize so nothing gets stuck!
  window.addEventListener('orientationchange', resetStick);
  window.addEventListener('resize', resetStick);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) resetStick();
  });
}

// Lower-Right 4 Game Boy Action Buttons (multi-touch friendly!)
const gbActions = document.querySelector<HTMLDivElement>('.gb-actions');

document.querySelectorAll<HTMLButtonElement>('[data-hold]').forEach((btn) => {
  const action = btn.dataset.hold as ActionName;
  let holdPointerId: number | null = null;

  btn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    holdPointerId = e.pointerId;
    btn.classList.add('pressed');
    gbActions?.classList.add('engaged');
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
    gbActions?.classList.remove('engaged');
    input.setVirtualHeld(action, false);
  };
  window.addEventListener('pointerup', release);
  window.addEventListener('pointercancel', release);
  window.addEventListener('orientationchange', () => {
    holdPointerId = null;
    btn.classList.remove('pressed');
    gbActions?.classList.remove('engaged');
    input.setVirtualHeld(action, false);
  });
});

document.querySelectorAll<HTMLButtonElement>('[data-press]').forEach((btn) => {
  const action = btn.dataset.press as ActionName;
  btn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    btn.classList.add('pressed');
    gbActions?.classList.add('engaged');
    input.triggerVirtualPress(action);
  });
  const clear = () => {
    btn.classList.remove('pressed');
    gbActions?.classList.remove('engaged');
  };
  btn.addEventListener('pointerup', clear);
  btn.addEventListener('pointerleave', clear);
  btn.addEventListener('pointercancel', clear);
});

const basicSub = document.getElementById('basic-sub') as HTMLSpanElement | null;
const atkSub = document.getElementById('atk-sub') as HTMLSpanElement | null;
const dashSub = document.getElementById('dash-sub') as HTMLSpanElement | null;

// Main Mode Select Modal (Story Mode vs Lv.50 Arena Mode)
const modeSelectModal = document.getElementById('mode-select-modal') as HTMLDivElement | null;
const modeBtnStory = document.getElementById('mode-btn-story') as HTMLButtonElement | null;
const modeBtnArena = document.getElementById('mode-btn-arena') as HTMLButtonElement | null;
const modeBtnSandbox = document.getElementById('mode-btn-sandbox') as HTMLButtonElement | null;

// Save / Load / New / Delete Game Modal
const saveSlotsModal = document.getElementById('save-slots-modal') as HTMLDivElement | null;
const saveSlotsBody = document.getElementById('save-slots-body') as HTMLDivElement | null;
const saveSlotsBack = document.getElementById('save-slots-back') as HTMLButtonElement | null;
let saveSlotsReturnTo: 'mode' | 'pause' = 'mode';
let confirmDeleteSlot: number | null = null;

function formatSavedTime(ts?: number): string {
  if (!ts) return '';
  try {
    const d = new Date(ts);
    return d.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

function renderSaveSlotsModal(): void {
  if (!saveSlotsBody) return;
  const slots = scene.listSaveSlots();
  const activeSlot = scene.getActiveSaveSlot();

  const rowsHtml = slots
    .map((s) => {
      const isCurrent = s.exists && s.slot === activeSlot;
      if (!s.exists) {
        return `
          <div class="save-slot-card empty">
            <div class="save-slot-left">
              <div class="save-slot-icon empty-icon">+</div>
              <div class="save-slot-info">
                <div class="save-slot-title">SLOT ${s.slot} — EMPTY</div>
                <div class="save-slot-meta">Start a brand-new adventure in Prof. Oak's Lab!</div>
              </div>
            </div>
            <div class="save-slot-actions">
              <button type="button" class="save-btn save-btn-new" data-slot-new="${s.slot}">✨ NEW GAME</button>
            </div>
          </div>
        `;
      }

      const thumbHtml = s.leadSpeciesId
        ? `<div class="poke-thumb save-slot-thumb" style="background-image:url('${getSpriteThumbUrl(s.leadSpeciesId)}')"></div>`
        : `<div class="save-slot-icon lab-icon">🧪</div>`;
      const stageBadge = s.leadStage
        ? `<span class="stage-pill stage-${s.leadStage}">${STAGE_SHORT_LABELS[s.leadStage]}</span>`
        : '';
      const leadLine = s.starterChosen && s.leadName
        ? `Lv.${s.leadLevel ?? 5} ${s.leadName} ${stageBadge}`
        : `In Prof. Oak's Lab (Choose Starter)`;
      const timeStr = formatSavedTime(s.savedAt);
      const isConfirmingDel = confirmDeleteSlot === s.slot;

      return `
        <div class="save-slot-card${isCurrent ? ' current' : ''}">
          <div class="save-slot-left">
            ${thumbHtml}
            <div class="save-slot-info">
              <div class="save-slot-title">
                SLOT ${s.slot}${isCurrent ? ' <span class="save-active-tag">ACTIVE</span>' : ''}
              </div>
              <div class="save-slot-lead">${leadLine}</div>
              <div class="save-slot-meta">
                Party: ${s.partyCount} • Badges: ${s.badgeCount}/8 • Caught: ${s.caughtCount}${timeStr ? ` • ${timeStr}` : ''}
              </div>
            </div>
          </div>
          <div class="save-slot-actions">
            <button type="button" class="save-btn save-btn-load" data-slot-load="${s.slot}">▶ LOAD</button>
            <button type="button" class="save-btn save-btn-del${isConfirmingDel ? ' confirming' : ''}" data-slot-del="${s.slot}">
              ${isConfirmingDel ? 'CONFIRM?' : '🗑 DELETE'}
            </button>
          </div>
        </div>
      `;
    })
    .join('');

  saveSlotsBody.innerHTML = `<div class="save-slots-list">${rowsHtml}</div>`;

  saveSlotsBody.querySelectorAll<HTMLButtonElement>('[data-slot-new]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const slot = Number(btn.dataset.slotNew ?? 1);
      confirmDeleteSlot = null;
      scene.startNewStoryGame(slot);
      saveSlotsModal?.classList.add('hidden');
      modeSelectModal?.classList.add('hidden');
      draftModal?.classList.add('hidden');
      closeActiveMenu();
      activeMode = 'story';
      storyScene.resetToOaksLab();
      canvas.focus();
    });
  });

  saveSlotsBody.querySelectorAll<HTMLButtonElement>('[data-slot-load]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const slot = Number(btn.dataset.slotLoad ?? 1);
      confirmDeleteSlot = null;
      scene.loadStorySlot(slot);
      saveSlotsModal?.classList.add('hidden');
      modeSelectModal?.classList.add('hidden');
      draftModal?.classList.add('hidden');
      closeActiveMenu();
      activeMode = 'story';
      if (!scene.hasStarterChosen()) {
        storyScene.resetToOaksLab();
      } else {
        storyScene.resetToPalletTown();
      }
      canvas.focus();
    });
  });

  saveSlotsBody.querySelectorAll<HTMLButtonElement>('[data-slot-del]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const slot = Number(btn.dataset.slotDel ?? 1);
      if (confirmDeleteSlot !== slot) {
        confirmDeleteSlot = slot;
        renderSaveSlotsModal();
        return;
      }
      confirmDeleteSlot = null;
      scene.deleteStorySlot(slot);
      renderSaveSlotsModal();
    });
  });
}

function openSaveSlotsModal(returnTo: 'mode' | 'pause'): void {
  saveSlotsReturnTo = returnTo;
  confirmDeleteSlot = null;
  modeSelectModal?.classList.add('hidden');
  draftModal?.classList.add('hidden');
  saveSlotsModal?.classList.remove('hidden');
  renderSaveSlotsModal();
}

saveSlotsBack?.addEventListener('click', () => {
  confirmDeleteSlot = null;
  saveSlotsModal?.classList.add('hidden');
  if (saveSlotsReturnTo === 'mode') {
    modeSelectModal?.classList.remove('hidden');
  } else {
    canvas.focus();
  }
});

// Prof. Oak's Table Starter Selection Confirmation Modal
const starterPickModal = document.getElementById('starter-pick-modal') as HTMLDivElement | null;
const starterPickTitle = document.getElementById('starter-pick-title') as HTMLSpanElement | null;
const starterPickBody = document.getElementById('starter-pick-body') as HTMLDivElement | null;

const STARTER_BLURBS: Record<'bulbasaur' | 'charmander' | 'squirtle', string> = {
  bulbasaur: 'A calm Grass/Poison partner with balanced stats and strong Vine Whip & Razor Leaf attacks.',
  charmander: 'A fiery Fire partner with high offense, quick reflexes, and blazing Ember & Flamethrower moves.',
  squirtle: 'A sturdy Water partner with tough defense and crisp Bubble & Water Gun attacks.',
};

function openStarterPickModal(speciesId: 'bulbasaur' | 'charmander' | 'squirtle'): void {
  if (!starterPickModal || !starterPickTitle || !starterPickBody) return;
  const sp = POKEMON_SPECIES[speciesId];
  if (!sp) return;
  starterPickTitle.textContent = `CHOOSE ${sp.name.toUpperCase()}?`;
  const typeBadges = sp.types
    .map((t) => `<span class="move-type-badge" style="background:${TYPE_COLORS[t]}">${t.toUpperCase()}</span>`)
    .join(' ');
  starterPickBody.innerHTML = `
    <div class="starter-pick-wrap">
      <div class="poke-thumb starter-pick-thumb" style="background-image:url('${getSpriteThumbUrl(sp.id)}')"></div>
      <div class="starter-pick-name">#${String(sp.dexNumber).padStart(3, '0')} ${sp.name}</div>
      <div class="starter-pick-types">${typeBadges}</div>
      <div class="starter-pick-desc">${STARTER_BLURBS[speciesId]}</div>
      <div class="starter-pick-btns">
        <button type="button" id="btn-confirm-starter" class="save-btn save-btn-new">✓ YES, CHOOSE ${sp.name.toUpperCase()}!</button>
        <button type="button" id="btn-cancel-starter" class="save-btn save-btn-cancel">✕ LOOK AT OTHERS</button>
      </div>
    </div>
  `;
  starterPickModal.classList.remove('hidden');

  starterPickBody.querySelector<HTMLButtonElement>('#btn-confirm-starter')?.addEventListener('click', () => {
    scene.chooseStarter(speciesId);
    starterPickModal.classList.add('hidden');
    storyScene.showStarterChosenDialog(sp.name);
    canvas.focus();
  });
  starterPickBody.querySelector<HTMLButtonElement>('#btn-cancel-starter')?.addEventListener('click', () => {
    starterPickModal.classList.add('hidden');
    canvas.focus();
  });
}

modeBtnStory?.addEventListener('click', () => {
  openSaveSlotsModal('mode');
});

modeBtnArena?.addEventListener('click', () => {
  modeSelectModal?.classList.add('hidden');
  activeMode = 'battle';
  scene.requestNewDraft();
});

modeBtnSandbox?.addEventListener('click', () => {
  modeSelectModal?.classList.add('hidden');
  draftModal?.classList.add('hidden');
  activeMode = 'battle';
  scene.startSandboxAll151();
  canvas.focus();
});

// FireRed-style SELECT Menu Controller (POKéMON + BAG + TRAINER + MODE SELECT)
const menuEl = document.getElementById('gb-menu') as HTMLDivElement | null;
const menuTitle = document.getElementById('gb-menu-title') as HTMLSpanElement | null;
const menuBody = document.getElementById('gb-menu-body') as HTMLDivElement | null;
const menuBack = document.getElementById('gb-menu-back') as HTMLButtonElement | null;
const menuClose = document.getElementById('gb-menu-close') as HTMLButtonElement | null;

type MenuView = 'main' | 'pokemon' | 'pokemon_detail' | 'bag' | 'trainer';
let currentMenuView: MenuView = 'main';
let selectedPokemonIdx = 0;
let selectedMoveSlot = 0;
let bagFeedback = '';

function getSpriteThumbUrl(speciesId: string): string {
  const embedded = (window as unknown as { __EMBEDDED_SPRITES__?: Record<string, string> })
    .__EMBEDDED_SPRITES__?.[speciesId];
  return embedded ? `data:image/png;base64,${embedded}` : `./sprites/${speciesId}.png`;
}

// Arena Mode 3-Pokémon Lv.50 Draft Controller
const draftModal = document.getElementById('draft-modal') as HTMLDivElement | null;
const draftGrid = document.getElementById('draft-grid') as HTMLDivElement | null;
const draftSlots = document.getElementById('draft-slots') as HTMLDivElement | null;
const draftSearch = document.getElementById('draft-search') as HTMLInputElement | null;
const draftRandomBtn = document.getElementById('draft-random-btn') as HTMLButtonElement | null;
const draftStartBtn = document.getElementById('draft-start-btn') as HTMLButtonElement | null;

const draftPool = ALL_SPECIES_SORTED;
let selectedDraftIds: string[] = [];

function renderDraftSlotsAndButton(): void {
  if (draftSlots) {
    draftSlots.innerHTML = '';
    for (let i = 0; i < 3; i++) {
      const id = selectedDraftIds[i];
      const pill = document.createElement('button');
      pill.type = 'button';
      if (id && POKEMON_SPECIES[id]) {
        pill.className = 'draft-slot-pill';
        pill.textContent = `${POKEMON_SPECIES[id].name} ✕`;
        pill.addEventListener('click', () => {
          selectedDraftIds = selectedDraftIds.filter((x) => x !== id);
          renderDraftModal();
        });
      } else {
        pill.className = 'draft-slot-pill empty';
        pill.textContent = `Slot ${i + 1}`;
      }
      draftSlots.appendChild(pill);
    }
  }
  if (draftStartBtn) {
    draftStartBtn.textContent = `START (${selectedDraftIds.length}/3)`;
    draftStartBtn.disabled = selectedDraftIds.length !== 3;
  }
}

function renderDraftModal(): void {
  renderDraftSlotsAndButton();
  if (!draftGrid) return;
  const q = (draftSearch?.value ?? '').trim().toLowerCase();
  draftGrid.innerHTML = '';

  draftPool.forEach((sp) => {
    if (q) {
      const hay = `${sp.dexNumber} #${String(sp.dexNumber).padStart(3, '0')} ${sp.name} ${sp.types.join(' ')}`.toLowerCase();
      if (!hay.includes(q)) return;
    }
    const isPicked = selectedDraftIds.includes(sp.id);
    const card = document.createElement('button');
    card.type = 'button';
    card.className = `poke-card${isPicked ? ' picked' : ''}`;
    card.innerHTML = `
      <div class="poke-thumb" style="background-image:url('${getSpriteThumbUrl(sp.id)}')"></div>
      <div class="poke-card-name">#${String(sp.dexNumber).padStart(3, '0')} ${sp.name}</div>
      <div class="poke-card-meta">Lv.5 • ${sp.weightKg}kg • ${sp.types.join('/').toUpperCase()}</div>
      <div class="poke-card-meta">${isPicked ? '✓ SELECTED' : 'TAP TO PICK'}</div>
    `;
    card.addEventListener('click', () => {
      if (isPicked) {
        selectedDraftIds = selectedDraftIds.filter((x) => x !== sp.id);
      } else if (selectedDraftIds.length < 3) {
        selectedDraftIds.push(sp.id);
      }
      renderDraftModal();
    });
    draftGrid.appendChild(card);
  });
}

function openDraftModal(): void {
  if (!draftModal) return;
  selectedDraftIds = [];
  if (draftSearch) draftSearch.value = '';
  draftModal.classList.remove('hidden');
  renderDraftModal();
}

const draftStoryBtn = document.getElementById('draft-story-btn') as HTMLButtonElement | null;

draftStoryBtn?.addEventListener('click', () => {
  draftModal?.classList.add('hidden');
  scene.enterStoryMode();
  activeMode = 'story';
  storyScene.closeMenu();
  storyScene.syncMusic();
  canvas.focus();
});

draftSearch?.addEventListener('keydown', (e) => e.stopPropagation());
draftSearch?.addEventListener('input', () => renderDraftModal());

draftRandomBtn?.addEventListener('click', () => {
  const copy = [...draftPool];
  const picks: string[] = [];
  while (picks.length < 3 && copy.length > 0) {
    const idx = Math.floor(Math.random() * copy.length);
    picks.push(copy.splice(idx, 1)[0].id);
  }
  selectedDraftIds = picks;
  renderDraftModal();
});

draftStartBtn?.addEventListener('click', () => {
  if (selectedDraftIds.length !== 3) return;
  draftModal?.classList.add('hidden');
  activeMode = 'battle';
  scene.startArenaWithTeam(selectedDraftIds);
  canvas.focus();
});

scene.setDraftRequestListener(() => {
  openDraftModal();
});

function closeActiveMenu(): void {
  scene.closeMenu();
  storyScene.closeMenu();
  menuEl?.classList.add('hidden');
}

function renderMenu(): void {
  if (!menuEl || !menuTitle || !menuBody || !menuBack) return;

  if (currentMenuView === 'main') {
    menuTitle.textContent = activeMode === 'story' ? `MENU — ${storyScene.getCurrentMapTitle()}` : 'PAUSE MENU';
    menuBack.classList.add('hidden');
    const party = scene.getParty();
    const inv = scene.getInventory();
    const summary = scene.getTrainerSummary();

    menuBody.innerHTML = `
      <div class="menu-main-list">
        <button type="button" class="menu-main-btn" data-nav="pokemon">
          <span>▶ POKéMON</span>
          <span class="menu-main-sub">${party.length} in party</span>
        </button>
        <button type="button" class="menu-main-btn" data-nav="bag">
          <span>▶ BAG (INVENTORY)</span>
          <span class="menu-main-sub">Potions ×${inv.potions} • Ethers ×${inv.ethers} • Balls ×${inv.pokeballs}</span>
        </button>
        <button type="button" class="menu-main-btn" data-nav="trainer">
          <span>▶ TRAINER CARD</span>
          <span class="menu-main-sub">Badges: ${summary.badges.length}/8 • Caught: ${summary.caughtCount}</span>
        </button>
        <button type="button" class="menu-main-btn" data-nav="save_slots">
          <span>▶ LOAD / NEW / DELETE GAME</span>
          <span class="menu-main-sub">Active Save: Slot ${scene.getActiveSaveSlot()} (auto-saved)</span>
        </button>
        <button type="button" class="menu-main-btn" data-nav="mode_select">
          <span>▶ MAIN MENU (STORY / ARENA LV.50)</span>
          <span class="menu-main-sub">Switch between Story Mode &amp; Lv.50 Arena</span>
        </button>
        <button type="button" class="menu-main-btn" data-nav="close">
          <span>▶ RESUME</span>
          <span class="menu-main-sub">${activeMode === 'story' ? storyScene.getCurrentMapTitle() : 'Back to battle'}</span>
        </button>
      </div>
    `;

    menuBody.querySelectorAll<HTMLButtonElement>('[data-nav]').forEach((b) => {
      b.addEventListener('click', () => {
        const nav = b.dataset.nav;
        if (nav === 'pokemon') {
          currentMenuView = 'pokemon';
          renderMenu();
        } else if (nav === 'bag') {
          currentMenuView = 'bag';
          bagFeedback = '';
          renderMenu();
        } else if (nav === 'trainer') {
          currentMenuView = 'trainer';
          renderMenu();
        } else if (nav === 'save_slots') {
          closeActiveMenu();
          openSaveSlotsModal('pause');
        } else if (nav === 'mode_select') {
          closeActiveMenu();
          modeSelectModal?.classList.remove('hidden');
        } else {
          closeActiveMenu();
        }
      });
    });
    return;
  }

  if (currentMenuView === 'trainer') {
    const summary = scene.getTrainerSummary();
    const badgeList = summary.badges.length > 0 ? summary.badges.join(', ') : 'None yet — challenge Pewter Gym!';
    menuTitle.textContent = 'TRAINER CARD — RED';
    menuBack.classList.remove('hidden');
    menuBody.innerHTML = `
      <div class="bag-list">
        <div class="bag-row">
          <div class="bag-info">
            <span class="bag-name">TRAINER NAME</span>
            <span class="bag-desc">RED (Pallet Town)</span>
          </div>
        </div>
        <div class="bag-row">
          <div class="bag-info">
            <span class="bag-name">GYM INSIGNIAS (${summary.badges.length} / 8)</span>
            <span class="bag-desc">${badgeList}</span>
          </div>
        </div>
        <div class="bag-row">
          <div class="bag-info">
            <span class="bag-name">CURRENT LOCATION</span>
            <span class="bag-desc">${activeMode === 'story' ? storyScene.getCurrentMapTitle() : 'BATTLE ARENA (LV. 50)'}</span>
          </div>
        </div>
        <div class="bag-row">
          <div class="bag-info">
            <span class="bag-name">PARTY POKéMON</span>
            <span class="bag-desc">${summary.partyCount} Pokémon in team</span>
          </div>
        </div>
        <div class="bag-row">
          <div class="bag-info">
            <span class="bag-name">POKéMON CAUGHT</span>
            <span class="bag-desc">${summary.caughtCount} caught • ${summary.speciesDefeated} defeated</span>
          </div>
        </div>
      </div>
    `;
    return;
  }

  if (currentMenuView === 'pokemon') {
    const party = scene.getParty();
    const activeIdx = scene.getActivePartyIndex();
    menuTitle.textContent = `POKéMON TEAM (${party.length})`;
    menuBack.classList.remove('hidden');

    menuBody.innerHTML = '';
    const search = document.createElement('input');
    search.type = 'search';
    search.className = 'poke-search';
    search.placeholder = 'Filter by name, #number, or type...';
    search.addEventListener('keydown', (e) => e.stopPropagation());

    const grid = document.createElement('div');
    grid.className = 'poke-grid';

    const drawGrid = (query: string) => {
      grid.innerHTML = '';
      const q = query.trim().toLowerCase();
      party.forEach((m, idx) => {
        if (q) {
          const hay = `${m.species.dexNumber} #${String(m.species.dexNumber).padStart(3, '0')} ${m.species.name} ${m.species.types.join(' ')} ${m.stage}`.toLowerCase();
          if (!hay.includes(q)) return;
        }
        const maxHp = scene.getMemberMaxHp(m);
        const pct = Math.max(0, Math.round((m.hp / maxHp) * 100));
        const genderIcon = m.gender === 'female' ? '♀' : '♂';
        const card = document.createElement('button');
        card.type = 'button';
        card.className = `poke-card${idx === activeIdx ? ' active' : ''}${m.hp <= 0 ? ' fainted' : ''}`;
        card.innerHTML = `
          <div class="poke-thumb" style="background-image:url('${getSpriteThumbUrl(m.species.id)}')"></div>
          <div class="poke-card-name">Lv.${m.level} ${m.species.name} ${genderIcon}</div>
          <div class="poke-card-meta"><span class="stage-pill stage-${m.stage}">${STAGE_SHORT_LABELS[m.stage]}</span> • ${m.species.types.join('/').toUpperCase()}</div>
          <div class="poke-hp-track"><div class="poke-hp-fill" style="width:${pct}%"></div></div>
          <div class="poke-card-meta">${idx === activeIdx ? '★ LEAD • TAP FOR MOVES' : `HP ${m.hp}/${maxHp} • TAP`}</div>
        `;
        card.addEventListener('click', () => {
          selectedPokemonIdx = idx;
          selectedMoveSlot = 0;
          currentMenuView = 'pokemon_detail';
          renderMenu();
        });
        grid.appendChild(card);
      });
    };

    search.addEventListener('input', () => drawGrid(search.value));
    drawGrid('');

    menuBody.appendChild(search);
    menuBody.appendChild(grid);
    return;
  }

  if (currentMenuView === 'pokemon_detail') {
    const party = scene.getParty();
    const member = party[selectedPokemonIdx];
    if (!member) {
      currentMenuView = 'pokemon';
      renderMenu();
      return;
    }
    const activeIdx = scene.getActivePartyIndex();
    const isLead = selectedPokemonIdx === activeIdx;
    const maxHp = scene.getMemberMaxHp(member);
    const genderIcon = member.gender === 'female' ? '♀' : '♂';
    const unlockedMoves = getUnlockedMovesForSpecies(
      member.species.moves,
      member.species.types,
      member.level,
    );
    const allLearnable = getLearnableMovesForSpecies(member.species.moves, member.species.types);
    const nextLocked = allLearnable.find((e) => e.unlockLevel > member.level);

    menuTitle.textContent = `${member.species.name.toUpperCase()} — MOVES & STAGE`;
    menuBack.classList.remove('hidden');

    const slotLabels = ['[1] BASIC ATK', '[2] SPC 1', '[3] SPC 2', '[4] SPC 3'];
    const slotsHtml = member.equippedMoves
      .map((moveId, idx) => {
        const mv = MOVES[moveId];
        const typeColor = mv ? TYPE_COLORS[mv.type] : '#64748b';
        const isSel = idx === selectedMoveSlot;
        return `
          <button type="button" class="move-slot-btn${isSel ? ' selected' : ''}" data-slot="${idx}">
            <span class="move-slot-tag">${slotLabels[idx]}</span>
            <span class="move-slot-name">${mv ? mv.name : '—'}</span>
            <span class="move-slot-meta">
              <span class="move-type-dot" style="background:${typeColor}"></span>
              ${mv ? `${mv.type.toUpperCase()} • PWR ${mv.power} • ${mv.category === 'physical' ? 'PHY' : 'SPC'}` : ''}
            </span>
          </button>
        `;
      })
      .join('');

    const availHtml = unlockedMoves
      .map((entry) => {
        const mv = entry.move;
        const typeColor = TYPE_COLORS[mv.type];
        const equippedAt = member.equippedMoves.indexOf(entry.moveId);
        const isCurrentSlot = member.equippedMoves[selectedMoveSlot] === entry.moveId;
        return `
          <button type="button" class="move-pick-btn${isCurrentSlot ? ' current' : ''}" data-move-id="${entry.moveId}">
            <div class="move-pick-top">
              <span class="move-type-badge" style="background:${typeColor}">${mv.type.toUpperCase()}</span>
              <span class="move-pick-name">${mv.name}</span>
              <span class="move-pick-lv">Lv.${entry.unlockLevel}</span>
            </div>
            <div class="move-pick-sub">
              <span>${mv.category === 'physical' ? 'PHY' : 'SPC'} • PWR ${mv.power} • ${mv.mpCost} EN</span>
              ${equippedAt >= 0 ? `<span class="move-eq-tag">SLOT ${equippedAt + 1}</span>` : ''}
            </div>
          </button>
        `;
      })
      .join('');

    const st = member.stats;
    menuBody.innerHTML = `
      <div class="poke-detail-wrap">
        <div class="poke-detail-header">
          <div class="poke-thumb detail-thumb" style="background-image:url('${getSpriteThumbUrl(member.species.id)}')"></div>
          <div class="poke-detail-info">
            <div class="poke-detail-title">
              ${member.species.name} ${genderIcon}
              <span class="stage-pill stage-${member.stage}">${STAGE_SHORT_LABELS[member.stage]}</span>
              <span class="poke-detail-lv">Lv.${member.level}</span>
            </div>
            <div class="poke-detail-stats">
              HP ${member.hp}/${maxHp} • ATK ${st.attack} • DEF ${st.defense} • SP.A ${st.spAttack} • SP.D ${st.spDefense} • SPD ${st.speed} (${st.moveSpeed}px/s)
            </div>
            <div class="poke-detail-actions">
              <button type="button" class="bag-use-btn" id="btn-set-lead" ${isLead || member.hp <= 0 ? 'disabled' : ''}>
                ${isLead ? '★ ACTIVE LEAD' : member.hp <= 0 ? 'FAINTED' : activeMode === 'story' ? '★ SET AS LEAD' : '★ SEND OUT'}
              </button>
            </div>
          </div>
        </div>

        <div class="move-section-title">EQUIPPED MOVES — TAP A SLOT TO REPLACE</div>
        <div class="move-slots-grid">${slotsHtml}</div>

        <div class="move-section-title">
          AVAILABLE MOVES (${unlockedMoves.length} UNLOCKED)${nextLocked ? ` • NEXT AT LV.${nextLocked.unlockLevel}` : ' • ALL LEARNED!'}
        </div>
        <div class="move-pool-grid">${availHtml}</div>
      </div>
    `;

    const leadBtn = menuBody.querySelector<HTMLButtonElement>('#btn-set-lead');
    leadBtn?.addEventListener('click', () => {
      scene.selectPartyMember(selectedPokemonIdx);
      if (activeMode === 'story') renderMenu();
    });

    menuBody.querySelectorAll<HTMLButtonElement>('[data-slot]').forEach((b) => {
      b.addEventListener('click', () => {
        selectedMoveSlot = Number(b.dataset.slot ?? 0);
        renderMenu();
      });
    });

    menuBody.querySelectorAll<HTMLButtonElement>('[data-move-id]').forEach((b) => {
      b.addEventListener('click', () => {
        const moveId = b.dataset.moveId;
        if (!moveId) return;
        scene.setPartyMemberMove(selectedPokemonIdx, selectedMoveSlot, moveId);
        renderMenu();
      });
    });
    return;
  }

  // Bag / Inventory view
  menuTitle.textContent = 'BAG (INVENTORY)';
  menuBack.classList.remove('hidden');
  const inv = scene.getInventory();
  menuBody.innerHTML = `
    ${bagFeedback ? `<div class="bag-toast">${bagFeedback}</div>` : ''}
    <div class="bag-list">
      <div class="bag-row">
        <div class="bag-info">
          <span class="bag-name">Potion ×${inv.potions}</span>
          <span class="bag-desc">Restores +70 HP to your active Pokémon.</span>
        </div>
        <button type="button" class="bag-use-btn" data-item="potion">USE</button>
      </div>
      <div class="bag-row">
        <div class="bag-info">
          <span class="bag-name">Ether ×${inv.ethers}</span>
          <span class="bag-desc">Restores +60 Energy to your active Pokémon.</span>
        </div>
        <button type="button" class="bag-use-btn" data-item="ether">USE</button>
      </div>
      <div class="bag-row">
        <div class="bag-info">
          <span class="bag-name">Poké Ball ×${inv.pokeballs}</span>
          <span class="bag-desc">${activeMode === 'story' ? 'Use in wild battles to capture Pokémon!' : 'Throw immediately to try catching the wild Pokémon!'}</span>
        </div>
        <button type="button" class="bag-use-btn" data-item="pokeball" ${activeMode === 'story' ? 'disabled' : ''}>USE</button>
      </div>
    </div>
  `;

  menuBody.querySelectorAll<HTMLButtonElement>('[data-item]').forEach((b) => {
    b.addEventListener('click', () => {
      const kind = b.dataset.item as 'potion' | 'ether' | 'pokeball';
      bagFeedback = scene.useInventoryItem(kind);
      renderMenu();
    });
  });
}

const handleMenuToggle = (open: boolean) => {
  if (!menuEl) return;
  if (open) {
    currentMenuView = 'main';
    bagFeedback = '';
    menuEl.classList.remove('hidden');
    renderMenu();
  } else {
    menuEl.classList.add('hidden');
  }
};

const wildChoiceModal = document.getElementById('wild-choice-modal') as HTMLDivElement | null;
const wildChoiceTitle = document.getElementById('wild-choice-title') as HTMLSpanElement | null;
const wildChoiceFeedback = document.getElementById('wild-choice-feedback') as HTMLDivElement | null;
const wildBallsSub = document.getElementById('wild-balls-sub') as HTMLSpanElement | null;
const wildBtnCapture = document.getElementById('wild-btn-capture') as HTMLButtonElement | null;
const wildBtnLeave = document.getElementById('wild-btn-leave') as HTMLButtonElement | null;
const wildBtnFatality = document.getElementById('wild-btn-fatality') as HTMLButtonElement | null;

scene.setStoryBattleListeners(
  (enemyName, pokeballs, isTrainerBattle) => {
    if (wildChoiceTitle) {
      wildChoiceTitle.textContent = isTrainerBattle
        ? `TRAINER'S ${enemyName.toUpperCase()} FAINTED!`
        : `${enemyName.toUpperCase()} FAINTED!`;
    }
    if (wildBtnCapture) {
      wildBtnCapture.classList.toggle('hidden', Boolean(isTrainerBattle));
    }
    if (wildBtnLeave) {
      const lbl = wildBtnLeave.querySelector('span:first-child');
      const sub = wildBtnLeave.querySelector('.menu-main-sub');
      if (lbl) lbl.textContent = isTrainerBattle ? '🏃 SPARE & CONTINUE' : '🏃 LEAVE BATTLEFIELD';
      if (sub) {
        sub.textContent = isTrainerBattle
          ? 'Spare the Pokémon and continue the trainer battle'
          : 'Leave fainted & return to overworld';
      }
    }
    if (wildBallsSub) wildBallsSub.textContent = `Poké Balls left: ×${pokeballs}`;
    if (wildChoiceFeedback) {
      wildChoiceFeedback.textContent = '';
      wildChoiceFeedback.classList.add('hidden');
    }
    wildChoiceModal?.classList.remove('hidden');
  },
  () => {
    wildChoiceModal?.classList.add('hidden');
    for (const m of scene.getParty()) {
      m.hp = m.stats.maxHp;
    }
    scene.saveStoryState();
    activeMode = 'story';
    storyScene.syncMusic();
    canvas.focus();
  },
  (revertedEvolution) => {
    wildChoiceModal?.classList.add('hidden');
    activeMode = 'story';
    storyScene.respawnAtSafePoint(revertedEvolution);
    canvas.focus();
  },
);

wildBtnCapture?.addEventListener('click', () => {
  const res = scene.captureDefeatedWild();
  if (wildBallsSub) wildBallsSub.textContent = `Poké Balls left: ×${res.pokeballs}`;
  if (res.started) {
    wildChoiceModal?.classList.add('hidden');
    canvas.focus();
  } else if (wildChoiceFeedback) {
    wildChoiceFeedback.textContent = res.message;
    wildChoiceFeedback.classList.remove('hidden');
  }
});

wildBtnLeave?.addEventListener('click', () => {
  wildChoiceModal?.classList.add('hidden');
  scene.leaveWildBattle();
});

const fatalitySelectModal = document.getElementById('fatality-select-modal') as HTMLDivElement | null;
const fatalitySelectBody = document.getElementById('fatality-select-body') as HTMLDivElement | null;
const fatalityRandomBtn = document.getElementById('fatality-random-btn') as HTMLButtonElement | null;
const fatalityBackBtn = document.getElementById('fatality-back-btn') as HTMLButtonElement | null;

function openFatalitySelectModal(): void {
  if (!fatalitySelectModal || !fatalitySelectBody) {
    scene.executeFatality();
    canvas.focus();
    return;
  }
  fatalitySelectBody.innerHTML = `
    <div class="fatality-grid">
      ${FATALITY_CATALOG.map(
        (item) => `
          <button type="button" class="fatality-pick-btn" data-fatality="${item.id}">
            <span class="fatality-pick-icon">${item.icon}</span>
            <span class="fatality-pick-name">${item.name}</span>
            <span class="fatality-pick-desc">${item.desc}</span>
          </button>
        `,
      ).join('')}
    </div>
  `;
  fatalitySelectBody.querySelectorAll<HTMLButtonElement>('[data-fatality]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const variant = btn.dataset.fatality as FatalityVariant;
      fatalitySelectModal.classList.add('hidden');
      scene.executeFatality(variant);
      canvas.focus();
    });
  });
  fatalitySelectModal.classList.remove('hidden');
}

fatalityRandomBtn?.addEventListener('click', () => {
  fatalitySelectModal?.classList.add('hidden');
  scene.executeFatality();
  canvas.focus();
});

fatalityBackBtn?.addEventListener('click', () => {
  fatalitySelectModal?.classList.add('hidden');
  wildChoiceModal?.classList.remove('hidden');
});

wildBtnFatality?.addEventListener('click', () => {
  wildChoiceModal?.classList.add('hidden');
  openFatalitySelectModal();
});

scene.setMenuToggleListener(handleMenuToggle);
storyScene.setMenuToggleListener(handleMenuToggle);
storyScene.setHealPartyListener(() => scene.healPartyFull());
storyScene.setBadgeChecker((badgeName) => scene.hasBadge(badgeName));
storyScene.setStarterStateProvider(() => ({
  hasStarter: scene.hasStarterChosen(),
  starterSpeciesId: scene.getStarterSpeciesId(),
  leadMember: scene.getStoryLeadMember(),
}));
storyScene.setStarterPickListener((speciesId) => {
  openStarterPickModal(speciesId);
});
storyScene.setGymChallengeListener((leaderInfo, roster, randomTeamCount, allowedObstacles) => {
  wildChoiceModal?.classList.add('hidden');
  activeMode = 'battle';
  scene.startGymBattle(leaderInfo, roster, randomTeamCount, allowedObstacles);
  canvas.focus();
});
storyScene.setWildEncounterListener((speciesId, level, isGymBattle, allowedObstacles) => {
  wildChoiceModal?.classList.add('hidden');
  activeMode = 'battle';
  scene.startWildStoryBattle(speciesId, level, isGymBattle, allowedObstacles);
  canvas.focus();
});

menuBack?.addEventListener('click', () => {
  if (currentMenuView === 'pokemon_detail') {
    currentMenuView = 'pokemon';
  } else {
    currentMenuView = 'main';
  }
  renderMenu();
});

menuClose?.addEventListener('click', () => {
  closeActiveMenu();
});

// Start directly in Story Mode (Pallet Town)!
canvas.focus();

let lastTime = performance.now();

let loopErrorCount = 0;

function loop(now: number): void {
  // Always schedule the next frame FIRST so a single thrown exception can never freeze the game.
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000) || 0);
  lastTime = now;

  try {
    if (activeMode === 'story') {
      storyScene.update(dt);
      storyScene.render(ctx!, canvas.width, canvas.height);
      if (basicSub) basicSub.textContent = storyScene.hasActiveDialog() ? 'Next ▼' : 'Talk/Read';
      if (atkSub) atkSub.textContent = storyScene.hasActiveDialog() ? 'Next ▼' : 'Interact';
      if (dashSub) dashSub.textContent = 'Dash';
    } else {
      scene.update(dt);
      scene.render(ctx!, canvas.width, canvas.height);
      const ui = scene.getUiSnapshot();
      if (basicSub) basicSub.textContent = ui.canAdvance ? 'Next ▶' : ui.basicMoveName;
      if (atkSub) atkSub.textContent = ui.canAdvance ? 'Next ▶' : ui.selectedMoveName;
      if (dashSub) {
        const filled = '●'.repeat(Math.max(0, ui.dashCharges));
        const empty = '○'.repeat(Math.max(0, ui.maxDashCharges - ui.dashCharges));
        dashSub.textContent = ui.maxDashCharges > 1 ? `${filled}${empty}` : 'Dash';
      }
    }
  } catch (err) {
    loopErrorCount += 1;
    if (loopErrorCount <= 5) console.error('[PokemonBattle] frame error (recovered):', err);
    // Reset any half-applied canvas state so the next frame renders cleanly
    try {
      for (let i = 0; i < 64; i++) ctx!.restore(); // unwind any leaked save() calls (no-op when empty)
      ctx!.setTransform(1, 0, 0, 1, 0, 0);
      ctx!.globalAlpha = 1;
      ctx!.globalCompositeOperation = 'source-over';
      ctx!.filter = 'none';
    } catch {
      // ignore
    }
    if (activeMode !== 'story') scene.recoverFromFrameError();
  }

  input.endFrame();
}

requestAnimationFrame(loop);
