import { PokemonSpecies } from '../data/pokemon';
import { drawPokemonSprite } from '../sprites/spriteRenderer';
import {
  drawComicPanel,
  getComicPanelImage,
  mapTrainerIdToComicPanel,
  preloadAllComicPanels,
} from './comicPanelHelper';

export interface PokeballCutsceneState {
  species: PokemonSpecies;
  elapsed: number;
  duration: number;
  ownerLabel?: string;
  isEnemy?: boolean;
  trainerSpriteId?: string;
}

export const POKEBALL_CUTSCENE_DURATION = 1.85;

const throwSpriteCache = new Map<string, HTMLImageElement | 'loading' | 'missing'>();

function getThrowSprite(id: string): HTMLImageElement | null {
  const cached = throwSpriteCache.get(id);
  if (cached instanceof HTMLImageElement) return cached.naturalWidth > 0 ? cached : null;
  if (cached === 'loading' || cached === 'missing') return null;

  throwSpriteCache.set(id, 'loading');
  const img = new Image();
  img.onload = () => throwSpriteCache.set(id, img);
  img.onerror = () => throwSpriteCache.set(id, 'missing');

  const embedded = (window as unknown as { __EMBEDDED_SPRITES__?: Record<string, string> })
    .__EMBEDDED_SPRITES__?.[id];
  img.src = embedded ? `data:image/png;base64,${embedded}` : `./sprites/${id}.png`;
  return null;
}

export function preloadTrainerBattleSprites(): void {
  preloadAllComicPanels();
  for (const id of [
    'red_throw_back',
    'red_defeat',
    'red_victory',
    'aria_throw',
    'aria_victory',
    'aria_defeat',
    'brock_throw',
    'brock_victory',
    'brock_defeat',
    'dancer_throw',
    'dancer_victory',
    'dancer_defeat',
    'charming_throw',
    'charming_victory',
    'charming_defeat',
    'misty_throw',
    'misty_victory',
    'misty_defeat',
    'gary_throw',
    'gary_victory',
    'gary_defeat',
    'youngster_throw',
    'youngster_victory',
    'youngster_defeat',
    'hiker_throw',
    'hiker_victory',
    'hiker_defeat',
    'camper_throw',
    'camper_victory',
    'camper_defeat',
    'swimmer_throw',
    'swimmer_victory',
    'swimmer_defeat',
    'psychic_throw',
    'psychic_victory',
    'psychic_defeat',
  ]) {
    getThrowSprite(id);
  }
}

/**
 * Classic Pokémon anime-style Trainer Throw + Poké Ball Cut-in:
 * - Phase 1 (0..0.28): Trainer (Red back-view on left, or Enemy Trainer on right) appears in throwing pose
 * - Phase 2 (0.28..0.46): Trainer slides smoothly off-screen to the side as Poké Ball launches!
 * - Phase 3 (0.46..1.00): Poké Ball snaps open, shoots red laser beam, and materializes the Pokémon!
 */
export function renderPokeballCutscene(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  cs: PokeballCutsceneState,
): void {
  const safeDur = Number.isFinite(cs.duration) && cs.duration > 0 ? cs.duration : POKEBALL_CUTSCENE_DURATION;
  const t = Math.max(0, Math.min(1, (cs.elapsed || 0) / safeDur));
  const fadeOut = t > 0.9 ? 1 - (t - 0.9) / 0.1 : 1;

  ctx.save();
  ctx.globalAlpha = fadeOut;

  // 1. Cartoonish Anime Background with radial burst + animated speed lines
  const bgGrad = ctx.createRadialGradient(
    width * 0.52,
    height * 0.48,
    30,
    width * 0.52,
    height * 0.48,
    width * 0.72,
  );
  if (cs.isEnemy) {
    bgGrad.addColorStop(0, '#f87171');
    bgGrad.addColorStop(0.45, '#dc2626');
    bgGrad.addColorStop(1, '#7f1d1d');
  } else {
    bgGrad.addColorStop(0, '#60a5fa');
    bgGrad.addColorStop(0.45, '#2563eb');
    bgGrad.addColorStop(1, '#1d4ed8');
  }
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Comic/anime radial starburst rays
  ctx.save();
  ctx.translate(width * 0.55, height * 0.5);
  ctx.rotate(cs.elapsed * 0.55);
  const rayCount = 16;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.11)';
  for (let i = 0; i < rayCount; i++) {
    const a0 = (Math.PI * 2 * i) / rayCount;
    const a1 = a0 + (Math.PI / rayCount) * 0.42;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a0) * width, Math.sin(a0) * width);
    ctx.lineTo(Math.cos(a1) * width, Math.sin(a1) * width);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Diagonal anime speed streaks
  ctx.save();
  ctx.strokeStyle = 'rgba(224, 242, 254, 0.35)';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (let i = 0; i < 14; i++) {
    const seed = i * 97.3;
    const speedOffset = ((cs.elapsed * 950 + seed * 11) % (width + 260)) - 130;
    const y = ((i * 39 + 18) % (height - 40)) + 20;
    const len = 55 + (i % 4) * 32;
    ctx.beginPath();
    ctx.moveTo(speedOffset, y);
    ctx.lineTo(speedOffset + len, y - 16);
    ctx.stroke();
  }
  ctx.restore();

  // 1B. Trainer Poké Ball Throwing Cut-in — crisp HD Comic-Book Panel!
  const trainerId = cs.trainerSpriteId ?? (cs.isEnemy ? 'brock_throw' : 'red_throw_back');
  const comicId = mapTrainerIdToComicPanel(trainerId);
  const comicImg = comicId ? getComicPanelImage(comicId) : null;
  const trainerImg = comicImg ?? getThrowSprite(trainerId);
  const throwStart = 0.24;
  const slideDone = 0.50;
  if (trainerImg && trainerImg.naturalWidth > 0 && trainerImg.naturalHeight > 0 && t < slideDone) {
    const enterP = Math.min(1, t / 0.12);
    const slideOutP = t > throwStart ? Math.min(1, (t - throwStart) / (slideDone - throwStart)) : 0;
    const easeIn = 1 - Math.pow(1 - enterP, 2);
    const easeOut = slideOutP * slideOutP;

    const panelW = 196;
    const panelH = 248;
    let tx: number;
    if (cs.isEnemy) {
      const restX = width * 0.72;
      tx = restX + (1 - easeIn) * 240 + easeOut * 360;
    } else {
      const restX = width * 0.26;
      tx = restX - (1 - easeIn) * 240 - easeOut * 360;
    }
    const ty = height - panelH - 36;

    ctx.save();
    ctx.globalAlpha = fadeOut * (1 - easeOut * 0.85);
    if (comicImg) {
      drawComicPanel(ctx, comicImg, {
        x: tx - panelW / 2,
        y: ty,
        w: panelW,
        h: panelH,
        tiltRad: cs.isEnemy ? 0.035 : -0.035,
        caption: cs.ownerLabel ? cs.ownerLabel.toUpperCase() : cs.isEnemy ? 'CHALLENGER' : 'RED',
        captionBg: cs.isEnemy ? '#f87171' : '#fde047',
      });
    } else {
      const scaleFit = Math.min(240 / Math.max(1, trainerImg.height), 225 / Math.max(1, trainerImg.width));
      const drawH = Math.round(trainerImg.height * scaleFit);
      const drawW = Math.round(trainerImg.width * scaleFit);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(trainerImg, tx - drawW / 2, height - drawH - 22, drawW, drawH);
    }
    ctx.restore();
  }

  // Key positions for Poké Ball & Pokémon materialize
  const ballLaunchTime = 0.22;
  const ballOpenTime = 0.52; // normalized (0..1)
  const revealStart = 0.65;
  const ballDestX = cs.isEnemy ? width * 0.62 : width * 0.34;
  const ballDestY = height * 0.32;
  const pokeX = cs.isEnemy ? width * 0.44 : width * 0.58;
  const pokeY = height * 0.62;

  // 2. Poké Ball trajectory & spin (launches right as trainer throws!)
  let ballX = ballDestX;
  let ballY = ballDestY;
  let ballSpin = 0;
  let openAmt = 0;
  const showBall = t >= ballLaunchTime;

  if (showBall && t < ballOpenTime) {
    const p = (t - ballLaunchTime) / (ballOpenTime - ballLaunchTime);
    const ease = 1 - Math.pow(1 - p, 2);
    const startX = cs.isEnemy ? width * 0.68 : width * 0.32;
    const startY = height * 0.56;
    ballX = startX + (ballDestX - startX) * ease;
    // Parabolic high arc
    ballY = startY + (ballDestY - startY) * ease - Math.sin(p * Math.PI) * (height * 0.24);
    ballSpin = (cs.isEnemy ? -1 : 1) * p * Math.PI * 6.5;

    // Motion trail behind rolling Poké Ball
    for (let tr = 1; tr <= 4; tr++) {
      const tp = Math.max(0, p - tr * 0.055);
      const te = 1 - Math.pow(1 - tp, 2);
      const trx = startX + (ballDestX - startX) * te;
      const tryY = startY + (ballDestY - startY) * te - Math.sin(tp * Math.PI) * (height * 0.24);
      ctx.save();
      ctx.globalAlpha = Math.max(0, fadeOut * (0.28 - tr * 0.06));
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(trx, tryY, Math.max(0.5, 20 - tr * 3), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  } else if (showBall) {
    const pOpen = Math.min(1, (t - ballOpenTime) / 0.14);
    openAmt = pOpen;
    ballSpin = Math.PI * 6.5 * (1 - pOpen * 0.15) - 0.35;
    // Slight recoil as laser fires
    ballX = ballDestX - Math.sin(pOpen * Math.PI) * 10;
    ballY = ballDestY - Math.sin(pOpen * Math.PI) * 8;
  }

  // 3. Red Anime Energy Laser shooting from inside the open Poké Ball
  if (t >= ballOpenTime) {
    const beamP = Math.min(1, (t - ballOpenTime) / 0.18);
    const beamFade = t > revealStart + 0.18 ? Math.max(0, 1 - (t - (revealStart + 0.18)) / 0.18) : 1;

    if (beamFade > 0.01) {
      const endX = ballX + (pokeX - ballX) * beamP;
      const endY = ballY + (pokeY - ballY) * beamP;

      ctx.save();
      ctx.globalAlpha = fadeOut * beamFade;

      // Wide outer red anime glow beam
      const grad = ctx.createLinearGradient(ballX, ballY, endX, endY);
      grad.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
      grad.addColorStop(0.2, 'rgba(239, 68, 68, 0.95)');
      grad.addColorStop(1, 'rgba(220, 38, 38, 0.85)');

      ctx.strokeStyle = 'rgba(239, 68, 68, 0.45)';
      ctx.lineWidth = 46 * beamFade;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(ballX, ballY);
      ctx.lineTo(endX, endY);
      ctx.stroke();

      ctx.strokeStyle = grad;
      ctx.lineWidth = 22 * beamFade;
      ctx.beginPath();
      ctx.moveTo(ballX, ballY);
      ctx.lineTo(endX, endY);
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 8 * beamFade;
      ctx.beginPath();
      ctx.moveTo(ballX, ballY);
      ctx.lineTo(endX, endY);
      ctx.stroke();

      // Impact red energy orb where laser lands
      const orbR = Math.max(8, 26 + beamP * 54 + Math.sin(cs.elapsed * 45) * 6);
      const orbGrad = ctx.createRadialGradient(endX, endY, 6, endX, endY, orbR);
      orbGrad.addColorStop(0, '#ffffff');
      orbGrad.addColorStop(0.45, '#f87171');
      orbGrad.addColorStop(1, 'rgba(239, 68, 68, 0)');
      ctx.fillStyle = orbGrad;
      ctx.beginPath();
      ctx.arc(endX, endY, orbR, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
  }

  // 4. Draw the Poké Ball once released by the trainer!
  if (showBall) {
    drawAnimePokeball(ctx, ballX, ballY, 28, ballSpin, openAmt);
  }

  // 5. Reveal the incoming Pokémon out of the red light!
  if (t >= revealStart) {
    const revP = Math.min(1, (t - revealStart) / 0.25);
    const popScale = 0.55 + Math.sin(Math.min(1, revP) * Math.PI * 0.68) * 1.15;

    // Bright red-white burst ring behind Pokémon
    if (revP < 0.9) {
      ctx.save();
      ctx.globalAlpha = fadeOut * (1 - revP) * 0.85;
      ctx.strokeStyle = '#fca5a5';
      ctx.lineWidth = 8 * (1 - revP) + 2;
      ctx.beginPath();
      ctx.arc(pokeX, pokeY - 24, 30 + revP * 115, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Draw the incoming Pokémon heroically scaled up!
    ctx.save();
    ctx.translate(pokeX, pokeY);
    const heroZoom = Math.min(2.3, Math.max(1.15, 110 / Math.max(36, cs.species.radius * 3.2))) * popScale;
    ctx.scale(heroZoom, heroZoom);
    drawPokemonSprite(ctx, {
      species: cs.species,
      x: 0,
      y: 0,
      z: 0,
      facingX: 0,
      facingY: 1,
      animTime: cs.elapsed,
      isMoving: false,
      isCharging: false,
      isCasting: false,
      hitFlashTimer: revP < 0.35 ? 0.14 : 0, // Red/white materialize flash!
      invulnTimer: 0,
      isEnemy: false,
    });
    ctx.restore();

    // Classic bold anime banner at bottom: "GO, <NAME>!"
    ctx.save();
    ctx.globalAlpha = fadeOut * Math.min(1, revP * 2);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.84)';
    ctx.fillRect(0, height - 64, width, 54);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(0, height - 64, width, 4);
    ctx.fillStyle = '#fde047';
    ctx.font = '900 22px sans-serif';
    ctx.textAlign = 'center';
    const banner = cs.ownerLabel
      ? `${cs.ownerLabel.toUpperCase()} SENT OUT ${cs.species.name.toUpperCase()}!`
      : `GO, ${cs.species.name.toUpperCase()}!`;
    ctx.fillText(banner, width / 2, height - 28);
    ctx.restore();
  }

  ctx.restore();
}

function drawAnimePokeball(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  angle: number,
  openAmt: number,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);

  const split = openAmt * 14;

  // Inner blinding red-white laser core when opened
  if (openAmt > 0.05) {
    const coreGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, r * 1.15);
    coreGrad.addColorStop(0, '#ffffff');
    coreGrad.addColorStop(0.5, '#ef4444');
    coreGrad.addColorStop(1, 'rgba(239, 68, 68, 0)');
    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.15, 0, Math.PI * 2);
    ctx.fill();
  }

  // Top Red Half (tilts open upward)
  ctx.save();
  ctx.translate(0, -split * 0.7);
  ctx.rotate(-openAmt * 0.45);
  ctx.fillStyle = '#ef4444';
  ctx.beginPath();
  ctx.arc(0, 0, r, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  // Cartoon specular shine
  ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.beginPath();
  ctx.ellipse(-r * 0.34, -r * 0.42, r * 0.24, r * 0.13, -0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(0, 0, r, Math.PI, 0);
  ctx.closePath();
  ctx.stroke();
  ctx.restore();

  // Bottom White Half (tilts open downward)
  ctx.save();
  ctx.translate(0, split * 0.7);
  ctx.rotate(openAmt * 0.45);
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI);
  ctx.closePath();
  ctx.stroke();
  ctx.restore();

  // Center release button (visible while closed or popping open)
  if (openAmt < 0.7) {
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = openAmt > 0.1 ? '#fca5a5' : '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.18, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}
