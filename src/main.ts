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
          <div class="teams-scroll">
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
              <div><b>WASD / Drag</b> Move</div>
              <div><b>Mouse</b> Aim</div>
              <div><b>LMB / 1 / J</b> Move 1</div>
              <div><b>RMB / 2 / K</b> Move 2</div>
              <div><b>Q / 3 & E / 4</b> Moves 3 & 4</div>
              <div><b>Space / Shift</b> Dash</div>
              ${size === 3 ? `<div><b>Tab / Z·X·C</b> Switch</div><div><b>P / Esc</b> Pause</div>` : `<div><b>P / Esc</b> Pause</div><div></div>`}
            </div>
            <button class="launch-btn ${state.mode === 'gauntlet' ? 'gauntlet-btn' : ''}" id="btn-start">
              ${state.mode === 'gauntlet' ? 'Start Gauntlet' : 'Enter Arena'}
            </button>
          </div>
        </aside>

        <section class="panel roster-panel">
          <div class="roster-toolbar">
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

  appEl.querySelectorAll<HTMLElement>('[data-species]').forEach((card) => {
    card.addEventListener('click', () => {
      const speciesId = card.dataset.species!;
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
  });

  document.getElementById('btn-start')?.addEventListener('click', () => {
    arenaSfx.uiClick();
    startNewMatch(1, 0, null);
  });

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
      <div class="hud-bottom" id="hud-bottom"></div>
      <div id="hud-overlay"></div>
    </div>
  `;

  const canvas = document.getElementById('arena-canvas') as HTMLCanvasElement;
  const topEl = document.getElementById('hud-top');
  const bottomEl = document.getElementById('hud-bottom');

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

  bottomEl?.addEventListener('pointerdown', (e) => {
    const el = (e.target as HTMLElement | null)?.closest<HTMLElement>(
      '[data-move-slot], [data-switch-slot], #hud-dash-btn',
    );
    if (!el) return;
    e.stopPropagation();
    if (el.id === 'hud-dash-btn') {
      engine?.triggerDash();
    } else if (el.dataset.moveSlot !== undefined) {
      engine?.triggerMove(Number(el.dataset.moveSlot));
    } else if (el.dataset.switchSlot !== undefined && !(el as HTMLButtonElement).disabled) {
      engine?.triggerSwitch(Number(el.dataset.switchSlot));
    }
  });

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

function updateBattleHud(hud: HudSnapshot): void {
  const topEl = document.getElementById('hud-top');
  const bottomEl = document.getElementById('hud-bottom');
  const cdEl = document.getElementById('hud-countdown');
  const overlayEl = document.getElementById('hud-overlay');
  if (!topEl || !bottomEl || !cdEl || !overlayEl) return;

  const pHpPct = Math.max(0, Math.min(100, (hud.player.hp / hud.player.maxHp) * 100));
  const pMpPct = Math.max(0, Math.min(100, (hud.player.mp / hud.player.maxMp) * 100));
  const eHpPct = Math.max(0, Math.min(100, (hud.enemy.hp / hud.enemy.maxHp) * 100));

  topEl.innerHTML = `
    <div class="fighter-hud">
      <div class="poke-thumb" style="${spriteThumbStyle(hud.player.speciesId)}"></div>
      <div class="fighter-hud-body">
        <div class="fighter-hud-row">
          <span class="fighter-hud-name">${escapeHtml(hud.player.name)}</span>
          <span class="fighter-hud-hp-text">${hud.player.hp} / ${hud.player.maxHp}</span>
        </div>
        <div class="bar-track"><div class="bar-fill hp-player" style="width:${pHpPct}%"></div></div>
        <div class="bar-track mp-track"><div class="bar-fill mp-fill" style="width:${pMpPct}%"></div></div>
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
        <span>${formatTime(hud.elapsedSec)}</span>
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
          <span class="fighter-hud-name">${escapeHtml(hud.enemy.name)}</span>
          <span class="fighter-hud-hp-text">${hud.enemy.hp} / ${hud.enemy.maxHp}</span>
        </div>
        <div class="bar-track"><div class="bar-fill hp-enemy" style="width:${eHpPct}%"></div></div>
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

  cdEl.textContent = hud.countdown > 0 ? String(Math.ceil(hud.countdown)) : '';

  const moveKeys = ['LMB / 1', 'RMB / 2', 'Q / 3', 'E / 4'];
  const benchKeys = ['Z', 'X', 'C'];

  bottomEl.innerHTML = `
    <div class="dash-widget" id="hud-dash-btn">
      <div class="dash-label">Dash [Space]</div>
      <div class="dash-pips">
        ${Array.from({ length: hud.player.maxDashCharges })
          .map((_, i) => `<div class="dash-pip ${i < hud.player.dashCharges ? 'ready' : ''}"></div>`)
          .join('')}
      </div>
    </div>

    <div class="moves-bar">
      ${hud.player.moves
        .map((m, idx) => {
          const typeColor = TYPE_COLORS[m.type as PokemonType] ?? '#38bdf8';
          const onCd = m.cooldown > 0.05;
          const disabled = onCd || !m.canAfford;
          return `
            <button class="move-btn ${disabled ? 'disabled' : ''}" data-move-slot="${idx}">
              <div class="move-type-stripe" style="background:${typeColor}"></div>
              <div class="move-head">
                <span class="move-key">${moveKeys[idx]}</span>
                <span>${m.mpCost > 0 ? `${m.mpCost} EN` : 'FREE'}</span>
              </div>
              <div class="move-name">${escapeHtml(m.name)}</div>
              ${onCd ? `<div class="move-cd-overlay">${m.cooldown.toFixed(1)}s</div>` : ''}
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
                  <div class="bench-name">[${benchKeys[idx]}] ${escapeHtml(m.name)}</div>
                  <div class="bench-hp"><div style="width:${pct}%"></div></div>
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

  if (hud.paused && !state.activeResult) {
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
  } else if (!state.activeResult) {
    overlayEl.innerHTML = '';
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
