import './styles.css';
import { MOVES, SpeciesDef, SpeciesId } from './data';
import { FighterState, PokemonBattle3DGame } from './game';
import { ThirdPersonCamera } from './cameraController';

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const hudEl = document.getElementById('hud')!;
const crosshairEl = document.getElementById('crosshair')!;
const hitMarkerEl = document.getElementById('hit-marker')!;
const damageLayerEl = document.getElementById('damage-layer')!;
const lobbyEl = document.getElementById('lobby-overlay')!;
const resultEl = document.getElementById('result-overlay')!;
const calloutEl = document.getElementById('callout-banner')!;

// HUD Elements
const compassTrackEl = document.getElementById('compass-track')!;
const enemyNameEl = document.getElementById('enemy-name')!;
const enemyTypeBadgeEl = document.getElementById('enemy-type-badge')!;
const enemyHpTextEl = document.getElementById('enemy-hp-text')!;
const enemyHpFillEl = document.getElementById('enemy-hp-fill')!;
const enemyHpLagEl = document.getElementById('enemy-hp-lag')!;

const playerAvatarImgEl = document.getElementById('player-avatar-img') as HTMLImageElement;
const playerNameEl = document.getElementById('player-name')!;
const playerTypeBadgeEl = document.getElementById('player-type-badge')!;
const lockIndicatorEl = document.getElementById('lock-indicator')!;
const playerHpFillEl = document.getElementById('player-hp-fill')!;
const playerHpLagEl = document.getElementById('player-hp-lag')!;
const playerHpTextEl = document.getElementById('player-hp-text')!;
const playerMpFillEl = document.getElementById('player-mp-fill')!;
const playerMpTextEl = document.getElementById('player-mp-text')!;
const dashCdEl = document.getElementById('dash-cd')!;
const camModeTextEl = document.getElementById('cam-mode-text')!;
const hotbarEl = document.getElementById('move-hotbar')!;

// Result Overlay Elements
const resultKickerEl = document.getElementById('result-kicker')!;
const resultTitleEl = document.getElementById('result-title')!;
const resultSubtitleEl = document.getElementById('result-subtitle')!;

let calloutTimeout: number | undefined;
let hitMarkerTimeout: number | undefined;
let builtHotbarFor: SpeciesId | null = null;
const slotElements: { btn: HTMLButtonElement; cdEl: HTMLDivElement; moveId: string }[] = [];

function buildHotbar(species: SpeciesDef, game: PokemonBattle3DGame): void {
  hotbarEl.innerHTML = '';
  slotElements.length = 0;
  species.moves.forEach((moveId, idx) => {
    const move = MOVES[moveId];
    const btn = document.createElement('button');
    btn.className = 'move-slot';
    btn.style.setProperty('--slot-color', move.color);
    btn.title = `${move.name}: ${move.description}`;
    btn.innerHTML = `
      <span class="slot-key">${idx + 1}</span>
      <span class="slot-mp">${move.mpCost} MP</span>
      <div class="slot-icon">${move.icon}</div>
      <div class="slot-name">${move.name}</div>
      <div class="slot-cd-overlay hidden"></div>
    `;
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      game.castPlayerSlot(idx);
    });
    const cdEl = btn.querySelector('.slot-cd-overlay') as HTMLDivElement;
    hotbarEl.appendChild(btn);
    slotElements.push({ btn, cdEl, moveId });
  });
  builtHotbarFor = species.id;
}

const game = new PokemonBattle3DGame(canvas, {
  onHudUpdate(player: FighterState, enemy: FighterState, cam: ThirdPersonCamera) {
    if (builtHotbarFor !== player.species.id) {
      buildHotbar(player.species, game);
    }

    // Player vitals
    const pHpPct = (player.hp / player.species.maxHp) * 100;
    const pMpPct = (player.mp / player.species.maxMp) * 100;
    playerNameEl.textContent = player.species.name.toUpperCase();
    const expectedSrc = `./sprites3d/${player.species.id}.png`;
    if (!playerAvatarImgEl.src.endsWith(`/sprites3d/${player.species.id}.png`)) {
      playerAvatarImgEl.src = expectedSrc;
      playerAvatarImgEl.alt = player.species.name;
    }
    playerTypeBadgeEl.textContent = player.species.types[0].toUpperCase();
    playerTypeBadgeEl.className = `type-pill type-${player.species.types[0]}`;
    playerHpFillEl.style.width = `${pHpPct}%`;
    playerHpLagEl.style.width = `${pHpPct}%`;
    playerHpTextEl.textContent = `${Math.ceil(player.hp)} / ${player.species.maxHp}`;
    playerMpFillEl.style.width = `${pMpPct}%`;
    playerMpTextEl.textContent = `${Math.floor(player.mp)} / ${player.species.maxMp}`;

    // Enemy vitals
    const eHpPct = (enemy.hp / enemy.species.maxHp) * 100;
    enemyNameEl.textContent = enemy.species.name.toUpperCase();
    enemyTypeBadgeEl.textContent = enemy.species.types[0].toUpperCase();
    enemyTypeBadgeEl.className = `type-pill type-${enemy.species.types[0]}`;
    enemyHpFillEl.style.width = `${eHpPct}%`;
    enemyHpLagEl.style.width = `${eHpPct}%`;
    enemyHpTextEl.textContent = `${Math.ceil(enemy.hp)} / ${enemy.species.maxHp}`;

    // Dash cooldown bar
    const dashRatio = Math.min(1, player.dashCooldown / 1.45);
    dashCdEl.style.transform = `scaleX(${dashRatio})`;

    // Compass rotation synced to 360° camera yaw
    const normYaw = ((cam.yaw % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    const pxOffset = -(normYaw / (Math.PI * 2)) * 280;
    compassTrackEl.style.transform = `translateX(${pxOffset}px)`;

    // Camera mode status
    lockIndicatorEl.classList.toggle('hidden', !cam.lockOn);
    if (cam.isFreeOrbiting) {
      camModeTextEl.textContent = '360° FREE INSPECT (SIDES / ABOVE / BELOW)';
    } else if (cam.isPointerLocked) {
      camModeTextEl.textContent = 'MOUSE LOOK LOCKED (ESC TO UNLOCK)';
    } else if (cam.lockOn) {
      camModeTextEl.textContent = 'TARGET LOCK-ON (TAB TO FREE)';
    } else {
      camModeTextEl.textContent = '360° ORBIT (DRAG / DBL-CLICK LOCK)';
    }

    // Move hotbar cooldowns & MP availability
    for (const slot of slotElements) {
      const move = MOVES[slot.moveId];
      const cd = player.cooldowns[slot.moveId] ?? 0;
      const enoughMp = player.mp >= move.mpCost;
      slot.btn.classList.toggle('disabled', cd > 0 || !enoughMp);
      if (cd > 0.05) {
        slot.cdEl.classList.remove('hidden');
        slot.cdEl.textContent = cd.toFixed(1);
      } else {
        slot.cdEl.classList.add('hidden');
      }
    }
  },

  onDamageNumber(screenX, screenY, amount, effectiveness, isPlayerTarget) {
    const el = document.createElement('div');
    el.className = 'dmg-num';
    if (isPlayerTarget) el.classList.add('player-hit');
    else if (effectiveness > 1.05) el.classList.add('super');
    else if (effectiveness < 0.95) el.classList.add('resist');

    el.textContent = effectiveness > 1.05 ? `${amount}!` : `${amount}`;
    el.style.left = `${screenX + (Math.random() - 0.5) * 28}px`;
    el.style.top = `${screenY}px`;
    damageLayerEl.appendChild(el);
    setTimeout(() => el.remove(), 850);
  },

  onCallout(text, color = '#fde047') {
    calloutEl.textContent = text;
    calloutEl.style.color = color;
    calloutEl.style.borderColor = color;
    calloutEl.classList.remove('hidden');
    clearTimeout(calloutTimeout);
    calloutTimeout = window.setTimeout(() => {
      calloutEl.classList.add('hidden');
    }, 1150);
  },

  onHitMarker(superEffective) {
    hitMarkerEl.classList.remove('hidden', 'super');
    if (superEffective) hitMarkerEl.classList.add('super');
    void hitMarkerEl.offsetWidth; // restart animation
    clearTimeout(hitMarkerTimeout);
    hitMarkerTimeout = window.setTimeout(() => {
      hitMarkerEl.classList.add('hidden');
    }, 190);
  },

  onMatchEnd(playerWon, playerSpecies, enemySpecies) {
    resultKickerEl.textContent = playerWon ? '#1 VICTORY ROYALE' : 'ELIMINATED';
    resultTitleEl.textContent = playerWon ? 'VICTORY!' : 'DEFEAT';
    resultTitleEl.style.color = playerWon ? '#fde047' : '#fb7185';
    resultSubtitleEl.textContent = playerWon
      ? `${playerSpecies.name} defeated ${enemySpecies.name} in the 3D Arena!`
      : `${enemySpecies.name} knocked out ${playerSpecies.name}! Try again!`;
    resultEl.classList.remove('hidden');
    crosshairEl.classList.add('hidden');
  },
});

// Lobby UI Interactions
const fighterCards = document.querySelectorAll<HTMLButtonElement>('.fighter-card');
fighterCards.forEach((card) => {
  card.addEventListener('click', () => {
    fighterCards.forEach((c) => c.classList.remove('selected'));
    card.classList.add('selected');
    const sp = card.dataset.species as SpeciesId;
    game.setupLobbyShowcase(sp);
  });
});

const oppBtns = document.querySelectorAll<HTMLButtonElement>('.opp-btn');
oppBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    oppBtns.forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    game.selectedOpponentMode = btn.dataset.opp as 'auto' | SpeciesId;
  });
});

function enterArena(): void {
  lobbyEl.classList.add('hidden');
  resultEl.classList.add('hidden');
  hudEl.classList.remove('hidden');
  crosshairEl.classList.remove('hidden');
  builtHotbarFor = null;
  game.startBattle();
}

document.getElementById('btn-play')!.addEventListener('click', enterArena);
document.getElementById('btn-rematch')!.addEventListener('click', enterArena);
document.getElementById('btn-lobby')!.addEventListener('click', () => {
  resultEl.classList.add('hidden');
  hudEl.classList.add('hidden');
  crosshairEl.classList.add('hidden');
  lobbyEl.classList.remove('hidden');
  game.setupLobbyShowcase(game.selectedPlayerSpecies);
});
