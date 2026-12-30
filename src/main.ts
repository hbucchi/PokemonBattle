import './styles.css';
import { ARENA_LIST, preloadArenaSprites } from './arena/arenas';
import { ArenaEngine } from './arena/engine';
import {
  getBestGauntletStreak,
  pickGauntletOpponents,
  pickRandomArenaId,
  pickRandomTeam,
  saveBestGauntletStreak,
} from './arena/gauntlet';
import { arenaSfx } from './arena/sfx';
import {
  ArenaId,
  BattleFormat,
  GameMode,
  HudSnapshot,
  MatchConfig,
  MatchResult,
  TeamMemberState,
} from './arena/types';
import { ALL_SPECIES_SORTED, POKEMON_SPECIES } from './data/pokemon';
import { PokemonType, TYPE_COLORS } from './data/types';

const ALL_TYPES: PokemonType[] = [
  'fire',
  'water',
  'grass',
  'electric',
  'psychic',
  'fighting',
  'rock',
  'ground',
  'flying',
  'poison',
  'ice',
  'dragon',
  'ghost',
  'bug',
  'normal',
  'fairy',
];

type Screen = 'lobby' | 'battle';

interface AppState {
  screen: Screen;
  mode: GameMode;
  format: BattleFormat;
  arenaChoice: ArenaId | 'random';
  playerTeam: string[];
  enemyTeam: string[];
  selectingSide: 'player' | 'enemy';
  selectingSlot: number;
  searchQuery: string;
  typeFilter: PokemonType | 'all';
  activeResult: MatchResult | null;
  gauntletCarryTeam: TeamMemberState[] | null;
}

const state: AppState = {
  screen: 'lobby',
  mode: 'quick',
  format: '1v1',
  arenaChoice: 'meadow',
  playerTeam: ['charizard', 'pikachu', 'blastoise'],
  enemyTeam: ['venusaur', 'gengar', 'onix'],
  selectingSide: 'player',
  selectingSlot: 0,
  searchQuery: '',
  typeFilter: 'all',
  activeResult: null,
  gauntletCarryTeam: null,
};

const appEl = document.getElementById('app')!;
let engine: ArenaEngine | null = null;
let currentConfig: MatchConfig | null = null;

preloadArenaSprites();

function teamSize(): number {
  return state.format === '3v3' ? 3 : 1;
}

function activePlayerIds(): string[] {
  return state.playerTeam.slice(0, teamSize());
}

function activeEnemyIds(): string[] {
  return state.enemyTeam.slice(0, teamSize());
}

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
}

function typeBadgesHtml(types: PokemonType[]): string {
  return types
    .map(
      (t) =>
        `<span class="type-pill" style="background:${TYPE_COLORS[t] ?? '#94a3b8'}">${t}</span>`,
    )
    .join('');
}

function spriteThumbStyle(speciesId: string): string {
  return `background-image:url('./sprites/${speciesId}.png')`;
}

// ==================== LOBBY RENDERING ====================

function renderLobby(): void {
  const prevWinScrollY = state.screen === 'lobby' ? window.scrollY : 0;
  const prevRosterScrollTop =
    state.screen === 'lobby' ? (document.getElementById('roster-grid')?.scrollTop ?? 0) : 0;
  const prevTeamsScrollTop =
    state.screen === 'lobby' ? (document.getElementById('teams-scroll')?.scrollTop ?? 0) : 0;

  if (engine) {
    engine.destroy();
    engine = null;
  }
  state.screen = 'lobby';
  state.activeResult = null;
  state.gauntletCarryTeam = null;

  const size = teamSize();
  if (state.selectingSlot >= size) state.selectingSlot = 0;
  if (state.mode === 'gauntlet' && state.selectingSide === 'enemy') {
    state.selectingSide = 'player';
    state.selectingSlot = 0;
  }

  const bestStreak = getBestGauntletStreak(state.format);
  const q = state.searchQuery.trim().toLowerCase();
  const filtered = ALL_SPECIES_SORTED.filter((sp) => {
    if (state.typeFilter !== 'all' && !sp.types.includes(state.typeFilter)) return false;
    if (q && !sp.name.toLowerCase().includes(q) && !String(sp.dexNumber).includes(q)) return false;
    return true;
  });

  const pSet = new Set(activePlayerIds());
  const eSet = new Set(state.mode === 'quick' ? activeEnemyIds() : []);

  const renderSlotList = (side: 'player' | 'enemy', ids: string[]) =>
    ids
      .map((id, idx) => {
        const sp = POKEMON_SPECIES[id] ?? POKEMON_SPECIES.pikachu;
        const isSel = state.selectingSide === side && state.selectingSlot === idx;
        return `
          <div class="slot-card ${isSel ? 'selecting' : ''} ${side === 'enemy' ? 'enemy-slot' : ''}" data-slot-side="${side}" data-slot-idx="${idx}">
            <div class="poke-thumb" style="${spriteThumbStyle(sp.id)}"></div>
            <div class="slot-info">
              <div class="slot-name">${escapeHtml(sp.name)}</div>
              <div class="slot-meta">
                <span>${sp.heightM.toFixed(1)}m</span>
                <span>•</span>
                ${typeBadgesHtml(sp.types)}
              </div>
            </div>
          </div>
        `;
      })
      .join('');

  appEl.innerHTML = `
    <div class="lobby">
      <header class="lobby-header">
        <div class="brand">
          <div class="brand-mark">PA</div>
          <div>
            <h1>POKÉMON ARENA</h1>
            <span>Real-time stadium combat • All 151 Gen 1 Pokémon at true Pokédex scale</span>
          </div>
        </div>
        <div class="header-actions">
          <div class="streak-pill">Best ${state.format} Gauntlet: ${bestStreak}</div>
          <button class="icon-btn" id="btn-mute">${arenaSfx.isMuted() ? 'SFX: OFF' : 'SFX: ON'}</button>
        </div>
      </header>

      <div class="config-bar">
        <div class="config-group">
          <span class="config-label">Mode</span>
          <div class="seg-group">
            <button class="seg-btn ${state.mode === 'quick' ? 'active' : ''}" data-mode="quick">Quick Match</button>
            <button class="seg-btn ${state.mode === 'gauntlet' ? 'active-gold' : ''}" data-mode="gauntlet">Arena Gauntlet</button>
          </div>
        </div>

        <div class="config-group">
          <span class="config-label">Format</span>
          <div class="seg-group">
            <button class="seg-btn ${state.format === '1v1' ? 'active' : ''}" data-format="1v1">1v1 Duel</button>
            <button class="seg-btn ${state.format === '3v3' ? 'active' : ''}" data-format="3v3">3v3 Team</button>
          </div>
        </div>

        <div class="config-group">
          <span class="config-label">Arena</span>
          <div class="seg-group">
            ${ARENA_LIST.map(
              (a) =>
                `<button class="seg-btn ${state.arenaChoice === a.id ? 'active' : ''}" data-arena="${a.id}">${escapeHtml(a.name)}</button>`,
            ).join('')}
            <button class="seg-btn ${state.arenaChoice === 'random' ? 'active' : ''}" data-arena="random">Random</button>
          </div>
        </div>
      </div>

      <div class="lobby-body">
        <aside class="panel teams-panel">
          <div class="teams-scroll" id="teams-scroll">
            <div class="team-section">
              <div class="team-section-head">
                <span class="team-section-title player">Your ${size === 3 ? 'Team (3)' : 'Fighter'}</span>
                <button class="mini-btn" id="btn-rand-player">Randomize</button>
              </div>
              <div class="team-slots">${renderSlotList('player', activePlayerIds())}</div>
            </div>

            ${
              state.mode === 'quick'
                ? `
              <div class="team-section">
                <div class="team-section-head">
                  <span class="team-section-title enemy">Opponent ${size === 3 ? 'Team (3)' : 'Fighter'}</span>
                  <button class="mini-btn" id="btn-rand-enemy">Randomize</button>
                </div>
                <div class="team-slots">${renderSlotList('enemy', activeEnemyIds())}</div>
              </div>
            `
                : `
              <div class="gauntlet-callout">
                <strong>Arena Gauntlet Ladder</strong>
                Fight escalating waves of arena challengers. Surviving fighters recover 40% HP between rounds. How far can your streak go?
              </div>
            `
            }
          </div>

          <div class="teams-footer">
            <div class="controls-card">
              <div><b>WASD / Stick</b> Move</div>
              <div><b>H / LMB</b> Basic ATK</div>
              <div><b>J / RMB (Hold)</b> Special</div>
              <div><b>U / Shift</b> Charge EN</div>
              <div><b>K / Space</b> Jump / Fly</div>
              <div><b>I / F</b> Dash / Warp</div>
              <div><b>O / C</b> Ninja Art</div>
              <div><b>2·3·4 / Q·E</b> Moves / Swap</div>
            </div>
            <button class="launch-btn ${state.mode === 'gauntlet' ? 'gauntlet-btn' : ''}" id="btn-start">
              ${state.mode === 'gauntlet' ? 'Start Gauntlet' : 'Enter Arena'}
            </button>
          </div>
        </aside>

        <section class="panel roster-panel">
          <div class="roster-toolbar">
            ${
              state.mode === 'quick'
                ? `
              <div class="pick-side-toggle" role="group" aria-label="Select team to edit">
                <button class="pick-side-btn ${state.selectingSide === 'player' ? 'active-player' : ''}" data-pick-side="player">Your ${size === 3 ? 'Team' : 'Fighter'}</button>
                <button class="pick-side-btn ${state.selectingSide === 'enemy' ? 'active-enemy' : ''}" data-pick-side="enemy">Opponent</button>
              </div>
            `
                : ''
            }
            <input
              type="text"
              class="search-input"
              id="roster-search"
              placeholder="Search all 151 Pokémon by name or #dex..."
              value="${escapeHtml(state.searchQuery)}"
            />
          </div>
          <div class="type-filters">
            <button class="type-chip ${state.typeFilter === 'all' ? 'active' : ''}" data-type="all">All (${ALL_SPECIES_SORTED.length})</button>
            ${ALL_TYPES.map(
              (t) =>
                `<button class="type-chip ${state.typeFilter === t ? 'active' : ''}" style="--chip-color:${TYPE_COLORS[t]}" data-type="${t}">${t}</button>`,
            ).join('')}
          </div>
          <div class="roster-grid" id="roster-grid">
            ${filtered
              .map((sp) => {
                const cls = pSet.has(sp.id)
                  ? 'in-player'
                  : eSet.has(sp.id)
                    ? 'in-enemy'
                    : '';
                return `
                  <div class="roster-card ${cls}" data-species="${sp.id}">
                    <span class="roster-dex">#${String(sp.dexNumber).padStart(3, '0')}</span>
                    <span class="roster-size">${sp.heightM.toFixed(1)}m</span>
                    <div class="poke-thumb lg" style="${spriteThumbStyle(sp.id)}"></div>
                    <div class="roster-name">${escapeHtml(sp.name)}</div>
                    <div class="type-badges">${typeBadgesHtml(sp.types)}</div>
                  </div>
                `;
              })
              .join('')}
          </div>
        </section>
      </div>
    </div>
  `;

  // Wire lobby events
  document.getElementById('btn-mute')?.addEventListener('click', () => {
    arenaSfx.toggleMute();
    renderLobby();
  });

  appEl.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      arenaSfx.uiClick();
      state.mode = btn.dataset.mode as GameMode;
      renderLobby();
    });
  });

  appEl.querySelectorAll<HTMLButtonElement>('[data-format]').forEach((btn) => {
    btn.addEventListener('click', () => {
      arenaSfx.uiClick();
      state.format = btn.dataset.format as BattleFormat;
      renderLobby();
    });
  });

  appEl.querySelectorAll<HTMLButtonElement>('[data-arena]').forEach((btn) => {
    btn.addEventListener('click', () => {
      arenaSfx.uiClick();
      state.arenaChoice = btn.dataset.arena as ArenaId | 'random';
      renderLobby();
    });
  });

  appEl.querySelectorAll<HTMLElement>('[data-slot-side]').forEach((el) => {
    el.addEventListener('click', () => {
      arenaSfx.uiClick();
      state.selectingSide = el.dataset.slotSide as 'player' | 'enemy';
      state.selectingSlot = Number(el.dataset.slotIdx) || 0;
      renderLobby();
    });
  });

  appEl.querySelectorAll<HTMLButtonElement>('[data-pick-side]').forEach((btn) => {
    btn.addEventListener('click', () => {
      arenaSfx.uiClick();
      state.selectingSide = btn.dataset.pickSide as 'player' | 'enemy';
      state.selectingSlot = 0;
      renderLobby();
    });
  });

  document.getElementById('btn-rand-player')?.addEventListener('click', () => {
    arenaSfx.uiClick();
    state.playerTeam = pickRandomTeam(3);
    renderLobby();
  });

  document.getElementById('btn-rand-enemy')?.addEventListener('click', () => {
    arenaSfx.uiClick();
    state.enemyTeam = pickRandomTeam(3, activePlayerIds());
    renderLobby();
  });

  const searchEl = document.getElementById('roster-search') as HTMLInputElement | null;
  searchEl?.addEventListener('input', () => {
    state.searchQuery = searchEl.value;
    const caret = searchEl.selectionStart ?? state.searchQuery.length;
    renderLobby();
    const nextInput = document.getElementById('roster-search') as HTMLInputElement | null;
    if (nextInput) {
      nextInput.focus();
      nextInput.setSelectionRange(caret, caret);
    }
  });

  appEl.querySelectorAll<HTMLButtonElement>('[data-type]').forEach((btn) => {
    btn.addEventListener('click', () => {
      arenaSfx.uiClick();
      state.typeFilter = btn.dataset.type as PokemonType | 'all';
      renderLobby();
    });
  });

  document.getElementById('roster-grid')?.addEventListener('click', (e) => {
    const card = (e.target as HTMLElement | null)?.closest<HTMLElement>('[data-species]');
    if (!card?.dataset.species) return;
    const speciesId = card.dataset.species;
    arenaSfx.uiClick();
    if (state.selectingSide === 'player') {
      state.playerTeam[state.selectingSlot] = speciesId;
      state.selectingSlot = (state.selectingSlot + 1) % teamSize();
    } else {
      state.enemyTeam[state.selectingSlot] = speciesId;
      state.selectingSlot = (state.selectingSlot + 1) % teamSize();
    }
    renderLobby();
  });

  document.getElementById('btn-start')?.addEventListener('click', () => {
    arenaSfx.uiClick();
    startNewMatch(1, 0, null);
  });

  if (prevTeamsScrollTop > 0) {
    const teamsScroll = document.getElementById('teams-scroll');
    if (teamsScroll) teamsScroll.scrollTop = prevTeamsScrollTop;
  }
  if (prevRosterScrollTop > 0) {
    const grid = document.getElementById('roster-grid');
    if (grid) grid.scrollTop = prevRosterScrollTop;
  }
  if (prevWinScrollY > 0) {
    window.scrollTo(0, prevWinScrollY);
  }
}

// ==================== BATTLE SCREEN ====================

function startNewMatch(
  gauntletRound: number,
  gauntletStreak: number,
  carryOverTeam: TeamMemberState[] | null,
): void {
  arenaSfx.startBattleBgm();
  const size = teamSize();
  const arenaId: ArenaId =
    state.arenaChoice === 'random' ? pickRandomArenaId() : state.arenaChoice;
  const playerTeamIds = activePlayerIds();
  const enemyTeamIds =
    state.mode === 'gauntlet'
      ? pickGauntletOpponents(gauntletRound, size, playerTeamIds)
      : activeEnemyIds();

  currentConfig = {
    mode: state.mode,
    format: state.format,
    arenaId,
    playerTeamIds,
    enemyTeamIds,
    gauntletRound,
    gauntletStreak,
  };

  state.screen = 'battle';
  state.activeResult = null;
  state.gauntletCarryTeam = carryOverTeam;

  if (engine) {
    engine.destroy();
    engine = null;
  }

  appEl.innerHTML = `
    <div class="battle-wrap">
      <canvas class="battle-canvas" id="arena-canvas"></canvas>
      <div class="hud-top" id="hud-top"></div>
      <div class="countdown-banner" id="hud-countdown"></div>

      <!-- Left Analog Finger-Sensor Thumbstick -->
      <div id="thumbstick" class="thumbstick" aria-label="Movement Stick">
        <span class="stick-arrow up">▲</span>
        <span class="stick-arrow down">▼</span>
        <span class="stick-arrow left">◀</span>
        <span class="stick-arrow right">▶</span>
        <div id="thumbstick-knob" class="thumbstick-knob"></div>
      </div>

      <!-- Bottom-Center: Special Move Selector & 3v3 Bench -->
      <div class="hud-center-bottom" id="hud-center-bottom"></div>

      <!-- Bottom-Right: Earlier Game Boy Action Diamond + Dash/Warp + Ninja Art + Signature Super -->
      <div class="gb-actions" id="gb-actions" aria-label="Action Buttons">
        <div class="gb-super-row">
          <button type="button" id="btn-ult" class="gb-super-btn on-cd" data-vbtn="ultimate" title="Signature Super Ultimate (R / V)">
            <span class="gb-label" id="ult-label">ULT [R]</span>
            <span class="gb-sub" id="ult-sub">35%</span>
          </button>
          ${
            currentConfig.format === '3v3'
              ? `<button type="button" id="btn-team" class="gb-super-btn gb-team-btn on-cd" data-vbtn="tripleFinish" title="3v3 Triple Finish Team-Up (T)">
                  <span class="gb-label">TEAM [T]</span>
                  <span class="gb-sub" id="team-sub">3v3</span>
                </button>`
              : ''
          }
        </div>
        <div class="gb-diamond">
          <button type="button" id="btn-art" class="gb-btn gb-art" data-vbtn="ninjaArt" title="Ninja Art (O / C)">
            <span class="gb-label" id="art-label">ART [O]</span>
            <span class="gb-sub" id="art-sub">Clone</span>
          </button>
          <button type="button" id="btn-charge" class="gb-btn gb-top" data-vbtn="charge" title="Charge Energy (U / Shift)">
            <span class="gb-label">CHG [U]</span>
            <span class="gb-sub" id="chg-sub">Hold EN</span>
          </button>
          <button type="button" id="btn-dash" class="gb-btn gb-dash" data-vbtn="dash" title="Dash / Teleport (I / F)">
            <span class="gb-label" id="dash-label">DSH [I]</span>
            <span class="gb-sub" id="dash-sub">3/3</span>
          </button>
          <button type="button" id="btn-basic" class="gb-btn gb-left" data-vbtn="basicAttack" title="Basic Attack (H / Z / LMB)">
            <span class="gb-label">ATK [H]</span>
            <span class="gb-sub" id="basic-sub">Tackle</span>
          </button>
          <button type="button" id="btn-special" class="gb-btn gb-right" data-vbtn="specialAttack" title="Special Attack — Hold to Charge 2-7s (J / X / RMB)">
            <span class="gb-label">SPC [J]</span>
            <span class="gb-sub" id="spc-sub">Ember</span>
          </button>
          <button type="button" id="btn-jump" class="gb-btn gb-bottom" data-vbtn="jump" title="Jump / Fly (K / Space)">
            <span class="gb-label">JMP [K]</span>
            <span class="gb-sub">Jump/Fly</span>
          </button>
        </div>
      </div>

      <div id="hud-overlay"></div>
    </div>
  `;

  const canvas = document.getElementById('arena-canvas') as HTMLCanvasElement;
  const topEl = document.getElementById('hud-top');
  const centerBottomEl = document.getElementById('hud-center-bottom');
  const gbActionsEl = document.getElementById('gb-actions');
  const stickEl = document.getElementById('thumbstick');
  const knobEl = document.getElementById('thumbstick-knob');

  topEl?.addEventListener('pointerdown', (e) => {
    const target = (e.target as HTMLElement | null)?.closest<HTMLElement>('button');
    if (!target) return;
    e.stopPropagation();
    if (target.id === 'hud-btn-pause') {
      engine?.togglePause();
    } else if (target.id === 'hud-btn-mute') {
      arenaSfx.toggleMute();
      target.textContent = arenaSfx.isMuted() ? 'SFX: OFF' : 'SFX: ON';
    } else if (target.id === 'hud-btn-exit') {
      renderLobby();
    }
  });

  centerBottomEl?.addEventListener('pointerdown', (e) => {
    const el = (e.target as HTMLElement | null)?.closest<HTMLElement>(
      '[data-select-special], [data-switch-slot]',
    );
    if (!el) return;
    e.stopPropagation();
    if (el.dataset.selectSpecial !== undefined) {
      const slot = Number(el.dataset.selectSpecial);
      engine?.selectSpecialMove(slot);
      engine?.triggerMove(slot);
    } else if (el.dataset.switchSlot !== undefined && !(el as HTMLButtonElement).disabled) {
      engine?.triggerSwitch(Number(el.dataset.switchSlot));
    }
  });

  // Persistent multi-touch / pointer Game Boy Action Buttons (supports hold-to-charge!)
  gbActionsEl?.querySelectorAll<HTMLButtonElement>('[data-vbtn]').forEach((btn) => {
    const vbtn = btn.dataset.vbtn as
      | 'charge'
      | 'basicAttack'
      | 'specialAttack'
      | 'jump'
      | 'dash'
      | 'ninjaArt'
      | 'ultimate'
      | 'tripleFinish';
    const release = () => {
      btn.classList.remove('pressed');
      engine?.setVirtualButton(vbtn, false);
    };
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      btn.setPointerCapture?.(e.pointerId);
      btn.classList.add('pressed');
      engine?.setVirtualButton(vbtn, true);
    });
    btn.addEventListener('pointerup', release);
    btn.addEventListener('pointercancel', release);
    btn.addEventListener('lostpointercapture', release);
  });

  // Left Analog Finger-Sensor Thumbstick
  if (stickEl && knobEl) {
    let stickPointerId: number | null = null;
    const updateStick = (clientX: number, clientY: number) => {
      const rect = stickEl.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const maxR = rect.width * 0.36;
      const dx = clientX - cx;
      const dy = clientY - cy;
      const dist = Math.hypot(dx, dy);
      const clamped = Math.min(maxR, dist);
      const nx = dist > 0.001 ? (dx / dist) * (clamped / maxR) : 0;
      const ny = dist > 0.001 ? (dy / dist) * (clamped / maxR) : 0;
      knobEl.style.transform = `translate(calc(-50% + ${nx * maxR}px), calc(-50% + ${ny * maxR}px))`;
      engine?.setThumbstick(nx, ny);
    };
    const resetStick = () => {
      stickPointerId = null;
      knobEl.style.transform = 'translate(-50%, -50%)';
      engine?.setThumbstick(0, 0);
    };
    stickEl.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      stickPointerId = e.pointerId;
      stickEl.setPointerCapture?.(e.pointerId);
      updateStick(e.clientX, e.clientY);
    });
    stickEl.addEventListener('pointermove', (e) => {
      if (stickPointerId !== e.pointerId) return;
      e.preventDefault();
      updateStick(e.clientX, e.clientY);
    });
    stickEl.addEventListener('pointerup', (e) => {
      if (stickPointerId === e.pointerId) resetStick();
    });
    stickEl.addEventListener('pointercancel', resetStick);
  }

  hudTopStructKey = '';
  hudBottomStructKey = '';
  hudPausedState = null;

  engine = new ArenaEngine(
    canvas,
    currentConfig,
    {
      onHudUpdate: (hud) => updateBattleHud(hud),
      onMatchEnd: (result, survivingTeam) => {
        state.activeResult = result;
        state.gauntletCarryTeam = survivingTeam;
        if (result.config.mode === 'gauntlet' && result.winner === 'player') {
          saveBestGauntletStreak(result.config.format, result.config.gauntletStreak + 1);
        }
        renderMatchResultOverlay(result);
      },
    },
    carryOverTeam ?? undefined,
  );
}

let hudTopStructKey = '';
let hudBottomStructKey = '';
let hudPausedState: boolean | null = null;

function updateBattleHud(hud: HudSnapshot): void {
  const topEl = document.getElementById('hud-top');
  const centerBottomEl = document.getElementById('hud-center-bottom');
  const cdEl = document.getElementById('hud-countdown');
  const overlayEl = document.getElementById('hud-overlay');
  if (!topEl || !centerBottomEl || !cdEl || !overlayEl) return;

  const pHpPct = Math.max(0, Math.min(100, (hud.player.hp / hud.player.maxHp) * 100));
  const pMpPct = Math.max(0, Math.min(100, (hud.player.mp / hud.player.maxMp) * 100));
  const eHpPct = Math.max(0, Math.min(100, (hud.enemy.hp / hud.enemy.maxHp) * 100));

  // Only rebuild Top HUD DOM when fighter/team/pause/mute/personality structure actually changes!
  const pFaintMask = hud.player.team.map((m) => (m.fainted ? '1' : '0')).join('');
  const eFaintMask = hud.enemy.team.map((m) => (m.fainted ? '1' : '0')).join('');
  const topKey = `${hud.player.speciesId}|${hud.player.activeIndex}|${pFaintMask}|${hud.enemy.speciesId}|${hud.enemy.activeIndex}|${eFaintMask}|${hud.enemy.aiPersonalityLabel}|${hud.paused}|${arenaSfx.isMuted()}|${hud.gauntletRound}`;

  if (topKey !== hudTopStructKey) {
    hudTopStructKey = topKey;
    topEl.innerHTML = `
      <div class="fighter-hud">
        <div class="poke-thumb" style="${spriteThumbStyle(hud.player.speciesId)}"></div>
        <div class="fighter-hud-body">
          <div class="fighter-hud-row">
            <span class="fighter-hud-name">${escapeHtml(hud.player.name)} <span class="tier-tag">${hud.player.powerTierLabel}</span></span>
            <span class="fighter-hud-hp-text" id="hud-p-hp-text">${hud.player.hp} / ${hud.player.maxHp}</span>
          </div>
          <div class="bar-track"><div class="bar-fill hp-player" id="hud-p-hp-fill" style="width:${pHpPct}%"></div></div>
          <div class="bar-track mp-track"><div class="bar-fill mp-fill" id="hud-p-mp-fill" style="width:${pMpPct}%"></div></div>
          <div class="bar-track super-track"><div class="bar-fill super-fill" id="hud-p-super-fill" style="width:${hud.player.superGauge}%"></div></div>
          ${
            hud.player.team.length > 1
              ? `<div class="team-pips">${hud.player.team
                  .map(
                    (m, i) =>
                      `<span class="team-pip ${i === hud.player.activeIndex ? 'active' : ''} ${m.fainted ? 'fainted' : ''}" title="${escapeHtml(m.name)}"></span>`,
                  )
                  .join('')}</div>`
              : ''
          }
        </div>
      </div>

      <div class="hud-center">
        <div class="match-pill">
          <span>${escapeHtml(hud.arenaName)}</span>
          <span>•</span>
          <span id="hud-timer">${formatTime(hud.elapsedSec)}</span>
          ${
            hud.mode === 'gauntlet'
              ? `<span>•</span><span style="color:#fde047">Round ${hud.gauntletRound}</span>`
              : ''
          }
        </div>
        <div class="hud-center-btns">
          <button class="icon-btn" id="hud-btn-pause">${hud.paused ? 'Resume' : 'Pause'}</button>
          <button class="icon-btn" id="hud-btn-mute">${arenaSfx.isMuted() ? 'SFX: OFF' : 'SFX: ON'}</button>
          <button class="icon-btn" id="hud-btn-exit">Lobby</button>
        </div>
      </div>

      <div class="fighter-hud enemy">
        <div class="poke-thumb" style="${spriteThumbStyle(hud.enemy.speciesId)}"></div>
        <div class="fighter-hud-body">
          <div class="fighter-hud-row">
            <span class="fighter-hud-name">${escapeHtml(hud.enemy.name)} <span class="tier-tag" style="color:${hud.enemy.aiPersonalityColor};border-color:${hud.enemy.aiPersonalityColor};background:rgba(15,23,42,0.75)">${escapeHtml(hud.enemy.aiPersonalityLabel.toUpperCase())}</span></span>
            <span class="fighter-hud-hp-text" id="hud-e-hp-text">${hud.enemy.hp} / ${hud.enemy.maxHp}</span>
          </div>
          <div class="bar-track"><div class="bar-fill hp-enemy" id="hud-e-hp-fill" style="width:${eHpPct}%"></div></div>
          ${
            hud.enemy.team.length > 1
              ? `<div class="team-pips">${hud.enemy.team
                  .map(
                    (m, i) =>
                      `<span class="team-pip ${i === hud.enemy.activeIndex ? 'active' : ''} ${m.fainted ? 'fainted' : ''}" title="${escapeHtml(m.name)}"></span>`,
                  )
                  .join('')}</div>`
              : ''
          }
        </div>
      </div>
    `;
  } else {
    // Fast in-place updates — ZERO innerHTML thrashing!
    const pHpText = document.getElementById('hud-p-hp-text');
    const pHpFill = document.getElementById('hud-p-hp-fill');
    const pMpFill = document.getElementById('hud-p-mp-fill');
    const pSuperFill = document.getElementById('hud-p-super-fill');
    const eHpText = document.getElementById('hud-e-hp-text');
    const eHpFill = document.getElementById('hud-e-hp-fill');
    const timerEl = document.getElementById('hud-timer');
    if (pHpText) pHpText.textContent = `${hud.player.hp} / ${hud.player.maxHp}`;
    if (pHpFill) pHpFill.style.width = `${pHpPct}%`;
    if (pMpFill) pMpFill.style.width = `${pMpPct}%`;
    if (pSuperFill) pSuperFill.style.width = `${hud.player.superGauge}%`;
    if (eHpText) eHpText.textContent = `${hud.enemy.hp} / ${hud.enemy.maxHp}`;
    if (eHpFill) eHpFill.style.width = `${eHpPct}%`;
    if (timerEl) timerEl.textContent = formatTime(hud.elapsedSec);
  }

  const cdStr = hud.countdown > 0 ? String(Math.ceil(hud.countdown)) : '';
  if (cdEl.textContent !== cdStr) cdEl.textContent = cdStr;

  // Update persistent Game Boy Action Diamond + Signature Super buttons (zero DOM destruction!)
  const btnUlt = document.getElementById('btn-ult');
  const ultLabel = document.getElementById('ult-label');
  const ultSub = document.getElementById('ult-sub');
  const btnTeam = document.getElementById('btn-team');
  const teamSub = document.getElementById('team-sub');
  const ultReady = hud.player.superGauge >= 100;
  if (ultLabel) ultLabel.textContent = `${hud.player.signatureSuperShort} [R]`;
  if (ultSub) ultSub.textContent = ultReady ? 'READY!!' : `${hud.player.superGauge}%`;
  if (btnUlt) {
    btnUlt.classList.toggle('on-cd', !ultReady);
    btnUlt.title = `${hud.player.signatureSuperName} (R / V)`;
  }
  if (btnTeam) {
    btnTeam.classList.toggle('on-cd', !(ultReady && hud.player.canTripleFinish));
  }
  if (teamSub) {
    teamSub.textContent = ultReady && hud.player.canTripleFinish ? 'TRIPLE!!' : `${hud.player.superGauge}%`;
  }
  const basicMove = hud.player.moves[0];
  const spcMove = hud.player.moves[hud.player.selectedSpecialSlot] ?? hud.player.moves[1];
  const basicSub = document.getElementById('basic-sub');
  const spcSub = document.getElementById('spc-sub');
  const chgSub = document.getElementById('chg-sub');
  const dashLabel = document.getElementById('dash-label');
  const dashSub = document.getElementById('dash-sub');
  const artLabel = document.getElementById('art-label');
  const artSub = document.getElementById('art-sub');
  const btnDash = document.getElementById('btn-dash');
  const btnArt = document.getElementById('btn-art');
  const btnSpc = document.getElementById('btn-special');

  const btnBasic = document.getElementById('btn-basic');
  if (basicSub && basicMove) {
    basicSub.textContent =
      basicMove.cooldown > 0.05 ? `${basicMove.cooldown.toFixed(1)}s` : `${basicMove.name}`;
  }
  if (btnBasic && basicMove) {
    btnBasic.classList.toggle('on-cd', basicMove.cooldown > 0.05 || !basicMove.canAfford);
  }
  if (spcSub && spcMove) {
    spcSub.textContent = hud.player.specialChargeReady
      ? 'RELEASE!'
      : hud.player.specialChargeRatio > 0.02
        ? `${hud.player.specialChargeSec.toFixed(1)}/${hud.player.specialChargeRequiredSec.toFixed(1)}s`
        : spcMove.cooldown > 0.05
          ? `${spcMove.cooldown.toFixed(1)}s`
          : `${spcMove.name} (${spcMove.chargeSec.toFixed(1)}s)`;
  }
  if (btnSpc) {
    btnSpc.classList.toggle('charging', hud.player.specialChargeRatio > 0.02);
    if (spcMove) btnSpc.classList.toggle('on-cd', spcMove.cooldown > 0.05 || !spcMove.canAfford);
  }
  if (chgSub) {
    chgSub.textContent = hud.player.isChargingEnergy ? '+EN!' : `${hud.player.mp} EN`;
  }
  if (dashLabel) {
    dashLabel.textContent = hud.player.canTeleportDash ? 'WRP [I]' : 'DSH [I]';
  }
  if (dashSub) {
    dashSub.textContent = `${hud.player.dashCharges}/${hud.player.maxDashCharges}`;
  }
  if (btnDash) {
    btnDash.classList.toggle('teleport-ready', hud.player.canTeleportDash && hud.player.dashCharges > 0);
    btnDash.classList.toggle('on-cd', hud.player.dashCharges <= 0);
  }
  const artNames: Record<string, string> = {
    clone: 'Clone',
    illusion: 'Illusion',
    trap: 'Trap',
  };
  if (artLabel) artLabel.textContent = 'ART [O]';
  if (artSub) {
    artSub.textContent =
      hud.player.ninjaArtCooldown > 0.05
        ? `${hud.player.ninjaArtCooldown.toFixed(1)}s`
        : artNames[hud.player.ninjaArt] ?? 'Jutsu';
  }
  if (btnArt) {
    btnArt.classList.toggle('on-cd', hud.player.ninjaArtCooldown > 0.05 || hud.player.mp < 48);
  }

  // Bottom-center: Special Move selector chips ([2], [3], [4]) + 3v3 Bench — rebuild ONLY on team/species change!
  const specialMoves = hud.player.moves.slice(1);
  const bottomKey = `${hud.player.speciesId}|${hud.player.activeIndex}|${pFaintMask}|${hud.player.team.length}`;
  if (bottomKey !== hudBottomStructKey) {
    hudBottomStructKey = bottomKey;
    centerBottomEl.innerHTML = `
      <div class="special-strip">
        ${specialMoves
          .map((m, i) => {
            const slot = i + 1;
            const typeColor = TYPE_COLORS[m.type as PokemonType] ?? '#38bdf8';
            const isSelected = hud.player.selectedSpecialSlot === slot;
            const onCd = m.cooldown > 0.05;
            return `
              <button class="spc-chip ${isSelected ? 'selected' : ''} ${onCd || !m.canAfford ? 'dim' : ''}" id="spc-chip-${slot}" data-select-special="${slot}" title="Tier ${m.tier} • Charge ${m.chargeSec.toFixed(1)}s • ${m.mpCost} EN">
                <span class="spc-dot" style="background:${typeColor}"></span>
                <span class="spc-chip-key">[${slot + 1}]</span>
                <span class="spc-chip-name">${escapeHtml(m.name)}</span>
                <span class="spc-chip-cost" id="spc-chip-cost-${slot}">${onCd ? `${m.cooldown.toFixed(1)}s` : `T${m.tier} • ${m.chargeSec.toFixed(1)}s • ${m.mpCost}EN`}</span>
              </button>
            `;
          })
          .join('')}
      </div>
      ${
        hud.player.team.length > 1
          ? `
        <div class="bench-bar">
          ${hud.player.team
            .map((m, idx) => {
              const pct = Math.max(0, Math.min(100, (m.hp / m.maxHp) * 100));
              const isAct = idx === hud.player.activeIndex;
              return `
                <button class="bench-btn ${isAct ? 'active' : ''} ${m.fainted ? 'fainted' : ''}" data-switch-slot="${idx}" ${m.fainted || isAct ? 'disabled' : ''}>
                  <div class="poke-thumb sm" style="${spriteThumbStyle(m.speciesId)}"></div>
                  <div class="bench-info">
                    <div class="bench-name">${escapeHtml(m.name)}</div>
                    <div class="bench-hp"><div id="bench-hp-${idx}" style="width:${pct}%"></div></div>
                  </div>
                </button>
              `;
            })
            .join('')}
        </div>
      `
          : ''
      }
    `;
  } else {
    for (let i = 0; i < specialMoves.length; i++) {
      const slot = i + 1;
      const m = specialMoves[i];
      const onCd = m.cooldown > 0.05;
      const chip = document.getElementById(`spc-chip-${slot}`);
      const costEl = document.getElementById(`spc-chip-cost-${slot}`);
      if (chip) {
        chip.classList.toggle('selected', hud.player.selectedSpecialSlot === slot);
        chip.classList.toggle('dim', onCd || !m.canAfford);
      }
      if (costEl) {
        costEl.textContent = onCd ? `${m.cooldown.toFixed(1)}s` : `T${m.tier} • ${m.chargeSec.toFixed(1)}s • ${m.mpCost}EN`;
      }
    }
    if (hud.player.team.length > 1) {
      for (let idx = 0; idx < hud.player.team.length; idx++) {
        const m = hud.player.team[idx];
        const bar = document.getElementById(`bench-hp-${idx}`);
        if (bar) bar.style.width = `${Math.max(0, Math.min(100, (m.hp / m.maxHp) * 100))}%`;
      }
    }
  }

  // Only mutate pause overlay when paused state actually toggles!
  if (hud.paused !== hudPausedState && !state.activeResult) {
    hudPausedState = hud.paused;
    if (hud.paused) {
      overlayEl.innerHTML = `
        <div class="modal-backdrop">
          <div class="modal-card">
            <div class="modal-title">PAUSED</div>
            <div class="modal-sub">${escapeHtml(hud.arenaName)} • ${hud.format.toUpperCase()}</div>
            <div class="modal-actions">
              <button class="launch-btn" id="pause-resume">Resume Fight</button>
              <button class="secondary-btn" id="pause-restart">Restart Match</button>
              <button class="secondary-btn" id="pause-lobby">Back to Arena Select</button>
            </div>
          </div>
        </div>
      `;
      document.getElementById('pause-resume')?.addEventListener('click', () => engine?.setPaused(false));
      document.getElementById('pause-restart')?.addEventListener('click', () => {
        if (currentConfig) {
          startNewMatch(currentConfig.gauntletRound, currentConfig.gauntletStreak, null);
        }
      });
      document.getElementById('pause-lobby')?.addEventListener('click', () => renderLobby());
    } else {
      overlayEl.innerHTML = '';
    }
  }
}

function renderMatchResultOverlay(result: MatchResult): void {
  const overlayEl = document.getElementById('hud-overlay');
  if (!overlayEl) return;

  const isWin = result.winner === 'player';
  const isGauntlet = result.config.mode === 'gauntlet';
  const nextStreak = isWin ? result.config.gauntletStreak + 1 : result.config.gauntletStreak;
  const bestStreak = getBestGauntletStreak(result.config.format);

  overlayEl.innerHTML = `
    <div class="modal-backdrop">
      <div class="modal-card">
        <div class="modal-title ${isWin ? 'win' : 'lose'}">${isWin ? 'VICTORY!' : 'DEFEAT'}</div>
        <div class="modal-sub">
          ${
            isGauntlet
              ? isWin
                ? `Round ${result.config.gauntletRound} cleared! Streak: ${nextStreak} (Best: ${bestStreak})`
                : `Gauntlet ended on Round ${result.config.gauntletRound} • Final Streak: ${nextStreak}`
              : isWin
                ? 'You dominated the arena!'
                : 'Your opponent claimed the ring.'
          }
        </div>
        <div class="stats-grid">
          <div class="stat-box">
            <div class="stat-val">${result.damageDealt}</div>
            <div class="stat-lbl">Damage Dealt</div>
          </div>
          <div class="stat-box">
            <div class="stat-val">${result.kosScored}</div>
            <div class="stat-lbl">KOs Scored</div>
          </div>
          <div class="stat-box">
            <div class="stat-val">${formatTime(result.durationSec)}</div>
            <div class="stat-lbl">Time</div>
          </div>
        </div>
        <div class="modal-actions">
          ${
            isGauntlet && isWin
              ? `<button class="launch-btn gauntlet-btn" id="res-next">Next Round (Round ${result.config.gauntletRound + 1})</button>`
              : `<button class="launch-btn" id="res-rematch">${isGauntlet ? 'Retry Gauntlet' : 'Rematch'}</button>`
          }
          <button class="secondary-btn" id="res-lobby">Back to Arena Select</button>
        </div>
      </div>
    </div>
  `;

  document.getElementById('res-next')?.addEventListener('click', () => {
    arenaSfx.uiClick();
    startNewMatch(
      result.config.gauntletRound + 1,
      nextStreak,
      state.gauntletCarryTeam,
    );
  });

  document.getElementById('res-rematch')?.addEventListener('click', () => {
    arenaSfx.uiClick();
    startNewMatch(1, 0, null);
  });

  document.getElementById('res-lobby')?.addEventListener('click', () => {
    arenaSfx.uiClick();
    renderLobby();
  });
}

// Boot into the Arena Lobby!
renderLobby();
