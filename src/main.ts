import './styles.css';
import { BattleScene } from './battle/battleScene';
import { FATALITY_CATALOG, FatalityVariant } from './battle/fatalityCutscene';
import { FIRERED_ITEMS, ItemPocket, KANTO_BADGES, MART_INVENTORIES, MartTier } from './data/items';
import { getLearnableMovesForSpecies, getUnlockedMovesForSpecies, MOVES } from './data/moves';
import { ALL_SPECIES_SORTED, POKEMON_SPECIES } from './data/pokemon';
import { STAGE_SHORT_LABELS } from './data/stats';
import { TYPE_COLORS } from './data/types';
import { AudioManager } from './engine/audio';
import { ActionName, InputManager } from './engine/input';
import { getNextFireRedObjective, KANTO_TOWN_MAP_NODES } from './story/kantoData';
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
        ? `${s.leadName} ${stageBadge}`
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

type MenuView = 'main' | 'pokemon' | 'pokemon_detail' | 'bag' | 'trainer' | 'pokedex' | 'town_map' | 'mart';
let currentMenuView: MenuView = 'main';
let selectedPokemonIdx = 0;
let selectedMoveSlot = 0;
let bagFeedback = '';
let activeBagPocket: ItemPocket = 'medicine';
let pendingMedicineItemId: string | null = null;
let activeMartTier: MartTier = 'early';
let activeMartTitle = 'POKé MART';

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
      <div class="poke-card-meta">${sp.weightKg}kg • ${sp.types.join('/').toUpperCase()}</div>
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
    const money = scene.getMoney();
    const caughtIds = scene.getPokedexCaughtIds();
    const seenIds = scene.getPokedexSeenIds();
    const hofCount = scene.getHallOfFameCount();
    const nextHint = getNextFireRedObjective({
      badges: summary.badges,
      keyItems: scene.getKeyItems(),
      storyFlags: scene.getStoryFlags(),
      hallOfFameCount: hofCount,
    });

    menuBody.innerHTML = `
      ${bagFeedback ? `<div class="bag-toast">${bagFeedback}</div>` : ''}
      ${activeMode === 'story' ? `<div style="font-size:11px;padding:6px 9px;margin-bottom:8px;border-radius:6px;background:rgba(250,204,21,0.12);border:1px solid rgba(250,204,21,0.35);color:#fef08a;"><b>NEXT OBJECTIVE:</b> ${nextHint}</div>` : ''}
      <div class="menu-main-list">
        <button type="button" class="menu-main-btn" data-nav="pokedex">
          <span>▶ POKéDEX</span>
          <span class="menu-main-sub">Caught: ${caughtIds.length}/151 • Seen: ${seenIds.length}/151</span>
        </button>
        <button type="button" class="menu-main-btn" data-nav="pokemon">
          <span>▶ POKéMON</span>
          <span class="menu-main-sub">${party.length} in party</span>
        </button>
        <button type="button" class="menu-main-btn" data-nav="bag">
          <span>▶ BAG (3 POCKETS)</span>
          <span class="menu-main-sub">₽${money.toLocaleString()} • Potions ×${inv.potions} • Balls ×${inv.pokeballs} • Keys ×${scene.getKeyItems().length}</span>
        </button>
        <button type="button" class="menu-main-btn" data-nav="trainer">
          <span>▶ TRAINER CARD</span>
          <span class="menu-main-sub">Badges: ${summary.badges.length}/8 • ₽${money.toLocaleString()}${hofCount > 0 ? ` • ★ CHAMP ×${hofCount}` : ''}</span>
        </button>
        ${
          activeMode === 'story'
            ? `<button type="button" class="menu-main-btn" data-nav="town_map">
                <span>▶ KANTO TOWN MAP</span>
                <span class="menu-main-sub">${storyScene.getCurrentMapTitle()}</span>
              </button>`
            : ''
        }
        <button type="button" class="menu-main-btn" data-nav="save_now">
          <span>▶ SAVE GAME</span>
          <span class="menu-main-sub">Save Slot ${scene.getActiveSaveSlot()}</span>
        </button>
        <button type="button" class="menu-main-btn" data-nav="save_slots">
          <span>▶ LOAD / NEW / DELETE GAME</span>
          <span class="menu-main-sub">Manage 3 Save Slots</span>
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
        bagFeedback = '';
        pendingMedicineItemId = null;
        if (nav === 'pokemon') {
          currentMenuView = 'pokemon';
          renderMenu();
        } else if (nav === 'bag') {
          currentMenuView = 'bag';
          renderMenu();
        } else if (nav === 'trainer') {
          currentMenuView = 'trainer';
          renderMenu();
        } else if (nav === 'pokedex') {
          currentMenuView = 'pokedex';
          renderMenu();
        } else if (nav === 'town_map') {
          currentMenuView = 'town_map';
          renderMenu();
        } else if (nav === 'save_now') {
          scene.saveStoryState();
          audio.play('catch_success', 0.2);
          bagFeedback = `RED saved the game to Slot ${scene.getActiveSaveSlot()}!`;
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

  if (currentMenuView === 'mart') {
    const stockIds = MART_INVENTORIES[activeMartTier] ?? MART_INVENTORIES.early;
    const money = scene.getMoney();
    const bag = scene.getItemBag();
    menuTitle.textContent = `${activeMartTitle} — ₽${money.toLocaleString()}`;
    menuBack.classList.add('hidden');
    menuBody.innerHTML = `
      ${bagFeedback ? `<div class="bag-toast">${bagFeedback}</div>` : ''}
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;padding:6px 10px;border-radius:6px;background:rgba(37,99,235,0.18);border:1px solid rgba(96,165,250,0.4);font-size:12px;">
        <span><b>CLERK:</b> Welcome! How may I serve you?</span>
        <span style="font-weight:800;color:#fde047;">₽${money.toLocaleString()}</span>
      </div>
      <div class="bag-list">
        ${stockIds
          .map((itemId) => {
            const def = FIRERED_ITEMS[itemId];
            if (!def) return '';
            const owned = bag[itemId] ?? 0;
            const can1 = money >= def.price;
            const can5 = money >= def.price * 5;
            return `
              <div class="bag-row">
                <div class="bag-info">
                  <span class="bag-name">${def.name} <span style="color:#fde047;">₽${def.price}</span> <span style="opacity:0.7;font-size:11px;">(In Bag: ${owned})</span></span>
                  <span class="bag-desc">${def.description}</span>
                </div>
                <div style="display:flex;gap:4px;">
                  <button type="button" class="bag-use-btn" data-buy="${itemId}" data-qty="1" ${can1 ? '' : 'disabled'}>×1</button>
                  <button type="button" class="bag-use-btn" data-buy="${itemId}" data-qty="5" ${can5 ? '' : 'disabled'}>×5</button>
                </div>
              </div>
            `;
          })
          .join('')}
      </div>
    `;
    menuBody.querySelectorAll<HTMLButtonElement>('[data-buy]').forEach((b) => {
      b.addEventListener('click', () => {
        const itemId = b.dataset.buy!;
        const qty = Number(b.dataset.qty || '1');
        const res = scene.buyItem(itemId, qty);
        bagFeedback = res.message;
        if (res.ok) audio.play('catch_success', 0.22);
        renderMenu();
      });
    });
    return;
  }

  if (currentMenuView === 'pokedex') {
    const caughtSet = new Set(scene.getPokedexCaughtIds());
    const seenSet = new Set(scene.getPokedexSeenIds());
    menuTitle.textContent = `KANTO POKéDEX — CAUGHT ${caughtSet.size}/151 • SEEN ${seenSet.size}/151`;
    menuBack.classList.remove('hidden');
    menuBody.innerHTML = '';

    const search = document.createElement('input');
    search.type = 'search';
    search.className = 'menu-search';
    search.placeholder = 'Filter 151 Kanto Pokémon by name or #...';

    const grid = document.createElement('div');
    grid.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fill,minmax(125px,1fr));gap:6px;max-height:300px;overflow-y:auto;padding-right:2px;';

    const drawDex = (q: string) => {
      grid.innerHTML = '';
      const term = q.trim().toLowerCase();
      for (const sp of ALL_SPECIES_SORTED) {
        const num = String(sp.dexNumber).padStart(3, '0');
        if (term && !sp.name.toLowerCase().includes(term) && !num.includes(term)) continue;
        const caught = caughtSet.has(sp.id);
        const seen = seenSet.has(sp.id);
        const card = document.createElement('div');
        card.style.cssText = `display:flex;align-items:center;gap:6px;padding:5px 7px;border-radius:6px;border:1px solid ${caught ? 'rgba(74,222,128,0.55)' : seen ? 'rgba(148,163,184,0.35)' : 'rgba(51,65,85,0.4)'};background:${caught ? 'rgba(22,101,52,0.25)' : 'rgba(15,23,42,0.65)'};font-size:11px;`;
        card.innerHTML = `
          <img src="${getSpriteThumbUrl(sp.id)}" alt="" style="width:30px;height:30px;image-rendering:pixelated;${seen ? '' : 'filter:brightness(0) opacity(0.35);'}" />
          <div style="min-width:0;flex:1;">
            <div style="font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">#${num} ${seen ? sp.name : '?????'}</div>
            <div style="font-size:10px;opacity:0.75;">${caught ? '● CAUGHT' : seen ? '○ SEEN' : '— UNSEEN'}</div>
          </div>
        `;
        grid.appendChild(card);
      }
    };
    search.addEventListener('input', () => drawDex(search.value));
    drawDex('');
    menuBody.appendChild(search);
    menuBody.appendChild(grid);
    return;
  }

  if (currentMenuView === 'town_map') {
    const curMapId = storyScene.getCurrentMapId();
    const summary = scene.getTrainerSummary();
    const nextHint = getNextFireRedObjective({
      badges: summary.badges,
      keyItems: scene.getKeyItems(),
      storyFlags: scene.getStoryFlags(),
      hallOfFameCount: scene.getHallOfFameCount(),
    });
    menuTitle.textContent = 'KANTO TOWN MAP';
    menuBack.classList.remove('hidden');
    menuBody.innerHTML = `
      <div style="position:relative;width:100%;height:210px;border-radius:8px;overflow:hidden;background:linear-gradient(180deg,#1e3a5f 0%,#14532d 35%,#166534 75%,#1d4ed8 100%);border:2px solid rgba(148,163,184,0.45);margin-bottom:8px;">
        ${KANTO_TOWN_MAP_NODES.map((n) => {
          const isHere = n.mapIds.includes(curMapId);
          const bg =
            n.kind === 'league'
              ? '#f59e0b'
              : n.kind === 'city'
                ? '#ef4444'
                : '#38bdf8';
          return `
            <div title="${n.name} — ${n.subtitle}" style="position:absolute;left:${n.xPct}%;top:${n.yPct}%;transform:translate(-50%,-50%);text-align:center;">
              <div style="width:${isHere ? 14 : 10}px;height:${isHere ? 14 : 10}px;margin:0 auto;border-radius:50%;background:${isHere ? '#fde047' : bg};border:2px solid #fff;box-shadow:${isHere ? '0 0 10px #fde047' : '0 1px 3px rgba(0,0,0,0.6)'};"></div>
              <div style="font-size:8px;font-weight:800;color:#fff;text-shadow:0 1px 2px #000;white-space:nowrap;margin-top:1px;">${n.name.replace(' CITY', '').replace(' TOWN', '').replace(' ISLAND', '')}${isHere ? ' ★' : ''}</div>
            </div>
          `;
        }).join('')}
      </div>
      <div class="bag-list">
        <div class="bag-row">
          <div class="bag-info">
            <span class="bag-name">CURRENT LOCATION</span>
            <span class="bag-desc">${storyScene.getCurrentMapTitle()}</span>
          </div>
        </div>
        <div class="bag-row">
          <div class="bag-info">
            <span class="bag-name">NEXT FIRERED OBJECTIVE</span>
            <span class="bag-desc">${nextHint}</span>
          </div>
        </div>
      </div>
    `;
    return;
  }

  if (currentMenuView === 'trainer') {
    const summary = scene.getTrainerSummary();
    const money = scene.getMoney();
    const hofCount = scene.getHallOfFameCount();
    const caughtIds = scene.getPokedexCaughtIds();
    menuTitle.textContent = 'TRAINER CARD — RED';
    menuBack.classList.remove('hidden');
    menuBody.innerHTML = `
      <div class="bag-list">
        <div class="bag-row">
          <div class="bag-info">
            <span class="bag-name">RED (PALLET TOWN) ${hofCount > 0 ? `<span style="color:#fde047;">★ CHAMPION ×${hofCount}</span>` : ''}</span>
            <span class="bag-desc">Money: ₽${money.toLocaleString()} • Pokédex: ${caughtIds.length}/151 • Party: ${summary.partyCount}</span>
          </div>
        </div>
        <div class="bag-row" style="flex-direction:column;align-items:stretch;gap:6px;">
          <div class="bag-name">KANTO GYM BADGES (${summary.badges.length} / 8)</div>
          <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:5px;">
            ${KANTO_BADGES.map((b) => {
              const earned = summary.badges.includes(b.id);
              return `
                <div style="padding:5px;border-radius:6px;text-align:center;font-size:10px;border:1px solid ${earned ? '#facc15' : 'rgba(148,163,184,0.25)'};background:${earned ? 'rgba(234,179,8,0.22)' : 'rgba(15,23,42,0.55)'};opacity:${earned ? 1 : 0.45};">
                  <div style="font-weight:800;color:${earned ? '#fef08a' : '#94a3b8'};">${earned ? b.icon + ' ' : ''}${b.id.replace(' Badge', '')}</div>
                  <div style="font-size:9px;opacity:0.85;">${b.leader}</div>
                </div>
              `;
            }).join('')}
          </div>
        </div>
        <div class="bag-row">
          <div class="bag-info">
            <span class="bag-name">CURRENT LOCATION</span>
            <span class="bag-desc">${activeMode === 'story' ? storyScene.getCurrentMapTitle() : 'BATTLE ARENA (LV. 50)'}</span>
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
          <div class="poke-card-name">${m.species.name} ${genderIcon}</div>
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
          AVAILABLE MOVES (${unlockedMoves.length} UNLOCKED)${nextLocked ? ' • MORE AS YOU GROW' : ' • ALL LEARNED!'}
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

  // Bag / Inventory view (Authentic 3-Pocket FireRed Bag in Story Mode!)
  menuTitle.textContent = `BAG — ₽${scene.getMoney().toLocaleString()}`;
  menuBack.classList.remove('hidden');

  if (activeMode !== 'story') {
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
            <span class="bag-desc">Throw immediately to try catching the wild Pokémon!</span>
          </div>
          <button type="button" class="bag-use-btn" data-item="pokeball">USE</button>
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
    return;
  }

  const bag = scene.getItemBag();
  const keyItems = scene.getKeyItems();
  const party = scene.getParty();
  const pocketTabs: Array<{ id: ItemPocket; label: string }> = [
    { id: 'medicine', label: 'MEDICINE' },
    { id: 'pokeballs', label: 'POKé BALLS' },
    { id: 'key', label: `KEY ITEMS (${keyItems.length})` },
  ];

  const renderPocketRows = (): string => {
    if (activeBagPocket === 'key') {
      if (keyItems.length === 0) {
        return `<div class="bag-row"><div class="bag-info"><span class="bag-name">No Key Items yet</span><span class="bag-desc">Explore Kanto to collect Oak's Parcel, Pokédex, Bicycle, HMs &amp; more!</span></div></div>`;
      }
      return keyItems
        .map((id) => {
          const def = FIRERED_ITEMS[id];
          return `
            <div class="bag-row">
              <div class="bag-info">
                <span class="bag-name">★ ${def?.name ?? id}</span>
                <span class="bag-desc">${def?.description ?? 'Important FireRed Key Item.'}</span>
              </div>
            </div>
          `;
        })
        .join('');
    }
    const itemsInPocket = Object.values(FIRERED_ITEMS).filter(
      (it) => it.category === activeBagPocket && (bag[it.id] ?? 0) > 0,
    );
    if (itemsInPocket.length === 0) {
      return `<div class="bag-row"><div class="bag-info"><span class="bag-name">Pocket is empty</span><span class="bag-desc">Visit any city POKé MART to stock up!</span></div></div>`;
    }
    return itemsInPocket
      .map((it) => {
        const qty = bag[it.id] ?? 0;
        const canUse = it.category === 'medicine' && party.length > 0;
        return `
          <div class="bag-row">
            <div class="bag-info">
              <span class="bag-name">${it.name} ×${qty}</span>
              <span class="bag-desc">${it.description}</span>
            </div>
            ${
              canUse
                ? `<button type="button" class="bag-use-btn" data-med-use="${it.id}">USE</button>`
                : `<span style="font-size:10px;opacity:0.7;">IN BATTLE</span>`
            }
          </div>
        `;
      })
      .join('');
  };

  menuBody.innerHTML = `
    ${bagFeedback ? `<div class="bag-toast">${bagFeedback}</div>` : ''}
    <div style="display:flex;gap:6px;margin-bottom:8px;">
      ${pocketTabs
        .map(
          (t) =>
            `<button type="button" class="bag-use-btn" data-pocket="${t.id}" style="flex:1;${activeBagPocket === t.id ? 'background:#2563eb;color:#fff;border-color:#93c5fd;' : 'opacity:0.65;'}">${t.label}</button>`,
        )
        .join('')}
    </div>
    ${
      pendingMedicineItemId && FIRERED_ITEMS[pendingMedicineItemId]
        ? `
          <div style="padding:8px;margin-bottom:8px;border-radius:6px;background:rgba(22,163,74,0.18);border:1px solid rgba(74,222,128,0.45);">
            <div style="font-size:11px;font-weight:700;margin-bottom:6px;">Use ${FIRERED_ITEMS[pendingMedicineItemId].name} on which POKéMON?</div>
            <div style="display:flex;flex-wrap:wrap;gap:5px;">
              ${party
                .map(
                  (m, idx) =>
                    `<button type="button" class="bag-use-btn" data-med-target="${idx}">${m.species.name} (${Math.ceil(m.hp)}/${m.stats.maxHp} HP)</button>`,
                )
                .join('')}
              <button type="button" class="bag-use-btn" data-med-cancel="1" style="opacity:0.75;">Cancel</button>
            </div>
          </div>
        `
        : ''
    }
    <div class="bag-list">${renderPocketRows()}</div>
  `;

  menuBody.querySelectorAll<HTMLButtonElement>('[data-pocket]').forEach((b) => {
    b.addEventListener('click', () => {
      activeBagPocket = b.dataset.pocket as ItemPocket;
      pendingMedicineItemId = null;
      bagFeedback = '';
      renderMenu();
    });
  });
  menuBody.querySelectorAll<HTMLButtonElement>('[data-med-use]').forEach((b) => {
    b.addEventListener('click', () => {
      pendingMedicineItemId = b.dataset.medUse ?? null;
      bagFeedback = '';
      renderMenu();
    });
  });
  menuBody.querySelectorAll<HTMLButtonElement>('[data-med-target]').forEach((b) => {
    b.addEventListener('click', () => {
      if (!pendingMedicineItemId) return;
      const idx = Number(b.dataset.medTarget ?? '0');
      const res = scene.useMedicineItem(pendingMedicineItemId, idx);
      bagFeedback = res.message;
      if (res.ok) audio.play('catch_success', 0.22);
      pendingMedicineItemId = null;
      renderMenu();
    });
  });
  menuBody.querySelector<HTMLButtonElement>('[data-med-cancel]')?.addEventListener('click', () => {
    pendingMedicineItemId = null;
    renderMenu();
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
storyScene.setKilledTrainerLookup((trainerName) => scene.getKilledTrainerSpecies(trainerName));
storyScene.setFireRedProgressHooks({
  getBadgeCount: () => scene.getBadges().length,
  hasKeyItem: (id) => scene.hasKeyItem(id),
  grantKeyItem: (id) => scene.grantKeyItem(id),
  hasStoryFlag: (flag) => scene.hasStoryFlag(flag),
  setStoryFlag: (flag) => scene.setStoryFlag(flag),
  addItem: (itemId, qty) => scene.addItem(itemId, qty),
  onOpenMart: (tier, cityName) => {
    activeMartTier = tier;
    activeMartTitle = cityName;
    currentMenuView = 'mart';
    bagFeedback = '';
    menuEl?.classList.remove('hidden');
    renderMenu();
  },
});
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
