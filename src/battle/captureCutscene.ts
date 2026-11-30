import { PokemonSpecies } from '../data/pokemon';
import { computePokemonScale } from '../data/scale';
import { drawPokemonSprite } from '../sprites/spriteRenderer';

export type CaptureOutcome = 'success' | 'deflect' | 'dodge';

export interface CaptureCutsceneState {
  species: PokemonSpecies;
  level: number;
  outcome: CaptureOutcome;
  elapsed: number;
  duration: number;
  sfxImpactPlayed: boolean;
  sfxEndPlayed: boolean;
}

export const CAPTURE_CUTSCENE_DURATION = 3.1;

/**
 * Dramatic anime-style Wild Pokémon Capture Cutscene:
 * - 0.00s..0.85s: Poké Ball arcs from bottom-left toward the wild Pokémon
 * - If 'success' (50%):
 *     0.85s..1.55s: Poké Ball snaps open & fires red capture laser; Pokémon glows red & disappears into ball!
 *     1.55s..3.10s: Poké Ball drops, wobbles, and bursts with golden capture stars ("GOTCHA!")
 * - If 'deflect' (25%):
 *     0.85s..1.65s: Wild Pokémon smacks the Poké Ball flying back across the arena!
 *     1.65s..3.10s: Wild Pokémon dashes away off-screen ("<NAME> RAN AWAY!")
 * - If 'dodge' (25%):
 *     0.85s..1.65s: Wild Pokémon leaps/dodges cleanly as the Poké Ball sails past!
 *     1.65s..3.10s: Wild Pokémon dashes away off-screen ("<NAME> RAN AWAY!")
 */
export function renderCaptureCutscene(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  cs: CaptureCutsceneState,
): void {
  const t = Math.max(0, Math.min(1, cs.elapsed / cs.duration));
  const fadeIn = Math.min(1, cs.elapsed / 0.18);

  ctx.save();
  ctx.globalAlpha = fadeIn;

  // Dynamic stadium/grass capture backdrop
  const bg = ctx.createRadialGradient(
    width * 0.55,
    height * 0.48,
    28,
    width * 0.55,
    height * 0.48,
    width * 0.72,
  );
  bg.addColorStop(0, '#1e3a5f');
  bg.addColorStop(0.55, '#0f172a');
  bg.addColorStop(1, '#020617');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Arena spotlight ring on ground
  const targetBaseX = width * 0.64;
  const targetBaseY = height * 0.62;
  ctx.fillStyle = 'rgba(148, 163, 184, 0.14)';
  ctx.beginPath();
  ctx.ellipse(targetBaseX, targetBaseY + 14, 118, 28, 0, 0, Math.PI * 2);
  ctx.fill();

  // Compute Pokémon position, visibility, and red-absorption effect
  const metrics = computePokemonScale(cs.species.heightM, cs.species.widthRatio);
  const heroScale = Math.min(2.2, Math.max(1.05, 118 / Math.max(36, metrics.drawHeight)));

  let pokeX = targetBaseX;
  let pokeY = targetBaseY;
  let pokeZ = 0;
  let pokeScale = heroScale;
  let pokeAlpha = 1;
  let pokeFlash = 0;
  let facingX = -1;

  // Compute Poké Ball trajectory
  const throwEnd = 0.85;
  const actionEnd = 1.65;
  let ballX = 70;
  let ballY = height - 80;
  let ballSpin = 0;
  let ballOpen = 0;
  let showBall = true;

  if (cs.elapsed < throwEnd) {
    const p = cs.elapsed / throwEnd;
    const ease = 1 - Math.pow(1 - p, 1.8);
    ballX = 64 + (targetBaseX - 88 - 64) * ease;
    ballY = height * 0.76 - Math.sin(p * Math.PI * 0.78) * (height * 0.48);
    ballSpin = p * Math.PI * 7;
  } else if (cs.outcome === 'success') {
    if (cs.elapsed < actionEnd) {
      // Snap open & fire red capture laser beam; Pokémon shrinks into the ball!
      const p = (cs.elapsed - throwEnd) / (actionEnd - throwEnd);
      ballX = targetBaseX - 88;
      ballY = height * 0.34;
      ballOpen = Math.min(1, p * 2.5);
      if (p > 0.75) ballOpen = Math.max(0, 1 - (p - 0.75) * 4);
      ballSpin = 0.4;

      const absorbP = Math.max(0, Math.min(1, (p - 0.12) / 0.7));
      pokeX = targetBaseX + (ballX - targetBaseX) * absorbP;
      pokeY = targetBaseY + (ballY - targetBaseY) * absorbP;
      pokeScale = heroScale * Math.max(0.05, 1 - absorbP * 0.95);
      pokeAlpha = Math.max(0, 1 - absorbP * 1.15);
      pokeFlash = 0.2;

      // Blazing Red Capture Laser Beam
      ctx.save();
      ctx.globalAlpha = fadeIn * (1 - Math.max(0, (p - 0.75) * 4));
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.45)';
      ctx.lineWidth = 42 * (1 - absorbP * 0.6);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(ballX, ballY);
      ctx.lineTo(pokeX, pokeY);
      ctx.stroke();

      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 18 * (1 - absorbP * 0.6);
      ctx.beginPath();
      ctx.moveTo(ballX, ballY);
      ctx.lineTo(pokeX, pokeY);
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 6 * (1 - absorbP * 0.6);
      ctx.beginPath();
      ctx.moveTo(ballX, ballY);
      ctx.lineTo(pokeX, pokeY);
      ctx.stroke();
      ctx.restore();
    } else {
      // Ball drops to ground, wobbles, and bursts with golden capture stars!
      pokeAlpha = 0;
      const p = (cs.elapsed - actionEnd) / (cs.duration - actionEnd);
      const dropP = Math.min(1, p / 0.28);
      const bounce = dropP < 1 ? Math.abs(Math.sin(dropP * Math.PI * 1.5)) * 28 * (1 - dropP) : 0;
      ballX = targetBaseX - 30;
      ballY = height * 0.34 + (targetBaseY + 6 - height * 0.34) * dropP - bounce;
      ballOpen = 0;
      if (p >= 0.28 && p < 0.75) {
        const w = (p - 0.28) / 0.47;
        ballSpin = Math.sin(w * Math.PI * 5) * 0.42;
      } else {
        ballSpin = 0;
      }
      if (p >= 0.75) {
        // Golden capture stars burst!
        const sp = (p - 0.75) / 0.25;
        for (let i = 0; i < 6; i++) {
          const ang = -Math.PI + (Math.PI * (i + 0.5)) / 6;
          const dist = 24 + sp * 62;
          const sx = ballX + Math.cos(ang) * dist;
          const sy = ballY - 12 + Math.sin(ang) * dist;
          ctx.save();
          ctx.globalAlpha = Math.max(0, 1 - sp * 0.7);
          ctx.fillStyle = '#fde047';
          ctx.font = 'bold 20px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('★', sx, sy);
          ctx.restore();
        }
      }
    }
  } else if (cs.outcome === 'deflect') {
    if (cs.elapsed < actionEnd) {
      // Wild Pokémon smacks the Poké Ball back!
      const p = (cs.elapsed - throwEnd) / (actionEnd - throwEnd);
      pokeX = targetBaseX - Math.sin(Math.min(1, p * 3) * Math.PI) * 32;
      // Ball bounces rapidly backward off-screen left
      ballX = targetBaseX - 88 - p * 540;
      ballY = height * 0.38 - Math.sin(p * Math.PI) * 85 + p * 120;
      ballSpin = -p * Math.PI * 14;
      if (p < 0.35) {
        // Impact starburst!
        ctx.save();
        ctx.fillStyle = 'rgba(251, 191, 36, 0.75)';
        ctx.beginPath();
        ctx.arc(targetBaseX - 74, targetBaseY - 18, Math.max(0.5, 36 * (1 - p * 2.5)), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    } else {
      // Wild Pokémon turns & flees off-screen right!
      showBall = false;
      const p = (cs.elapsed - actionEnd) / (cs.duration - actionEnd);
      facingX = 1;
      pokeX = targetBaseX + p * (width * 0.55);
      pokeZ = Math.abs(Math.sin(p * Math.PI * 6)) * 18;
      pokeAlpha = Math.max(0, 1 - Math.max(0, (p - 0.65) / 0.35));
    }
  } else {
    // 'dodge': Wild Pokémon leaps high/back to dodge as Poké Ball sails past, then runs away!
    if (cs.elapsed < actionEnd) {
      const p = (cs.elapsed - throwEnd) / (actionEnd - throwEnd);
      pokeZ = Math.sin(Math.min(1, p * 1.4) * Math.PI) * 72;
      pokeX = targetBaseX + Math.sin(Math.min(1, p * 1.4) * Math.PI) * 28;
      ballX = targetBaseX - 88 + p * 420;
      ballY = height * 0.42 + p * 80;
      ballSpin = p * Math.PI * 10;
    } else {
      showBall = false;
      const p = (cs.elapsed - actionEnd) / (cs.duration - actionEnd);
      facingX = 1;
      pokeX = targetBaseX + p * (width * 0.55);
      pokeZ = Math.abs(Math.sin(p * Math.PI * 6)) * 18;
      pokeAlpha = Math.max(0, 1 - Math.max(0, (p - 0.65) / 0.35));
    }
  }

  // Draw Wild Pokémon
  if (pokeAlpha > 0.02) {
    ctx.save();
    ctx.globalAlpha = fadeIn * pokeAlpha;
    ctx.translate(pokeX, pokeY);
    ctx.scale(pokeScale, pokeScale);
    drawPokemonSprite(ctx, {
      species: cs.species,
      x: 0,
      y: 0,
      z: pokeZ / Math.max(0.2, pokeScale),
      facingX,
      facingY: 0.15,
      animTime: cs.elapsed,
      isMoving: cs.elapsed >= actionEnd,
      isCharging: false,
      isCasting: false,
      hitFlashTimer: pokeFlash,
      invulnTimer: 0,
      isEnemy: true,
    });
    ctx.restore();
  }

  // Draw Poké Ball
  if (showBall) {
    drawCapturePokeball(ctx, ballX, ballY, 20, ballSpin, ballOpen);
  }

  // Bottom Status Banner
  let caption = `Throwing Poké Ball at wild ${cs.species.name}...`;
  let captionColor = '#f8fafc';
  if (cs.elapsed >= throwEnd && cs.elapsed < actionEnd) {
    if (cs.outcome === 'success') {
      caption = `${cs.species.name} is being pulled into the Poké Ball!`;
      captionColor = '#fca5a5';
    } else if (cs.outcome === 'deflect') {
      caption = `SMACK! ${cs.species.name} knocked the Poké Ball right back!`;
      captionColor = '#fbbf24';
    } else {
      caption = `DODGED! ${cs.species.name} leaped right over the Poké Ball!`;
      captionColor = '#38bdf8';
    }
  } else if (cs.elapsed >= actionEnd) {
    if (cs.outcome === 'success') {
      caption = t > 0.82 ? `GOTCHA! ${cs.species.name.toUpperCase()} WAS CAUGHT!` : 'Wiggle... wiggle...';
      captionColor = '#fde047';
    } else {
      caption = `Wild ${cs.species.name} broke away and ran off!`;
      captionColor = '#f87171';
    }
  }

  ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
  ctx.fillRect(0, height - 66, width, 66);
  ctx.fillStyle = cs.outcome === 'success' ? '#fde047' : '#ef4444';
  ctx.fillRect(0, height - 66, width, 3);
  ctx.textAlign = 'center';
  ctx.fillStyle = captionColor;
  ctx.font = 'bold 17px ui-monospace, monospace';
  ctx.fillText(caption, width / 2, height - 28);

  ctx.restore();
}

function drawCapturePokeball(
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
  const split = openAmt * 12;

  if (openAmt > 0.05) {
    const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, r * 1.2);
    glow.addColorStop(0, '#ffffff');
    glow.addColorStop(0.5, '#ef4444');
    glow.addColorStop(1, 'rgba(239,68,68,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Top red half
  ctx.save();
  ctx.translate(0, -split * 0.65);
  ctx.rotate(-openAmt * 0.4);
  ctx.fillStyle = '#ef4444';
  ctx.beginPath();
  ctx.arc(0, 0, r, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();

  // Bottom white half
  ctx.save();
  ctx.translate(0, split * 0.65);
  ctx.rotate(openAmt * 0.4);
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();

  if (openAmt < 0.6) {
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.16, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}
