import { PokemonSpecies } from '../data/pokemon';
import { drawPokemonSprite } from '../sprites/spriteRenderer';

export interface PokeballCutsceneState {
  species: PokemonSpecies;
  elapsed: number;
  duration: number;
  ownerLabel?: string;
  isEnemy?: boolean;
}

export const POKEBALL_CUTSCENE_DURATION = 1.35;

/**
 * Classic Pokémon anime-style Poké Ball throw cut-in:
 * - Cartoonish blue (player) or crimson (opponent trainer) speed-line background
 * - Poké Ball rolls/arcs through the air
 * - Snaps open and shoots a red energy laser beam
 * - Red energy burst materializes into the incoming Pokémon!
 */
export function renderPokeballCutscene(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  cs: PokeballCutsceneState,
): void {
  const t = Math.max(0, Math.min(1, cs.elapsed / cs.duration));
  const fadeOut = t > 0.88 ? 1 - (t - 0.88) / 0.12 : 1;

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
    const a1 = a0 + Math.PI / rayCount * 0.42;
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

  // Key positions
  const ballOpenTime = 0.38; // normalized (0..1)
  const revealStart = 0.55;
  const ballDestX = width * 0.34;
  const ballDestY = height * 0.32;
  const pokeX = width * 0.58;
  const pokeY = height * 0.62;

  // 2. Poké Ball trajectory & spin
  let ballX = ballDestX;
  let ballY = ballDestY;
  let ballSpin = 0;
  let openAmt = 0;

  if (t < ballOpenTime) {
    const p = t / ballOpenTime;
    const ease = 1 - Math.pow(1 - p, 2);
    ballX = -40 + (ballDestX + 40) * ease;
    // Parabolic high arc
    ballY = height * 0.78 - Math.sin(p * Math.PI * 0.72) * (height * 0.56);
    ballSpin = p * Math.PI * 6.5;

    // Motion trail behind rolling Poké Ball
    for (let tr = 1; tr <= 4; tr++) {
      const tp = Math.max(0, p - tr * 0.045);
      const te = 1 - Math.pow(1 - tp, 2);
      const tx = -40 + (ballDestX + 40) * te;
      const ty = height * 0.78 - Math.sin(tp * Math.PI * 0.72) * (height * 0.56);
      ctx.save();
      ctx.globalAlpha = fadeOut * (0.28 - tr * 0.06);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(tx, ty, 22 - tr * 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  } else {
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
      const orbR = 26 + beamP * 54 + Math.sin(cs.elapsed * 45) * 6;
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

  // 4. Draw the Poké Ball (closed rolling or popped open with red-white flash inside)
  drawAnimePokeball(ctx, ballX, ballY, 28, ballSpin, openAmt);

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
