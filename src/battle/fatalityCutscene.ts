import { PokemonSpecies } from '../data/pokemon';
import { TYPE_COLORS } from '../data/types';
import { drawPokemonSprite } from '../sprites/spriteRenderer';

export interface FatalityCutsceneState {
  winner: PokemonSpecies;
  victim: PokemonSpecies;
  elapsed: number;
  duration: number;
}

export const FATALITY_CUTSCENE_DURATION = 2.45;

/**
 * Dramatic Mortal Kombat-style arcade Fatality execution sequence:
 *  - Phase 1 (0.00 - 0.65s): Crimson eclipse + "FINISH HIM!" + ultimate aura charge
 *  - Phase 2 (0.65 - 1.35s): Gigantic elemental execution beam + screen shake + obliteration flash
 *  - Phase 3 (1.35 - 2.45s): Victim dissolves in sparks/embers + iconic "FATALITY" emblem
 */
export function renderFatalityCutscene(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  fc: FatalityCutsceneState,
): void {
  const t = fc.elapsed;
  const primaryColor = TYPE_COLORS[fc.winner.types[0]] ?? '#ef4444';

  ctx.save();

  // Camera shake during execution blast!
  if (t >= 0.65 && t <= 1.48) {
    const intensity = t > 1.15 ? 11 : 6;
    ctx.translate((Math.random() - 0.5) * intensity * 2, (Math.random() - 0.5) * intensity * 2);
  }

  // 1. Dark Eclipse Background with Crimson Vignette
  const bg = ctx.createRadialGradient(
    width * 0.5,
    height * 0.52,
    40,
    width * 0.5,
    height * 0.52,
    width * 0.72,
  );
  bg.addColorStop(0, '#2a080d');
  bg.addColorStop(0.55, '#120306');
  bg.addColorStop(1, '#040102');
  ctx.fillStyle = bg;
  ctx.fillRect(-20, -20, width + 40, height + 40);

  // Dark stone battle floor
  ctx.fillStyle = '#1c1917';
  ctx.fillRect(0, height * 0.68, width, height * 0.32);
  ctx.fillStyle = '#7f1d1d';
  ctx.fillRect(0, height * 0.68, width, 3);

  const winX = width * 0.24;
  const winY = height * 0.66;
  const vicX = width * 0.74;
  const vicY = height * 0.66;

  // 2. Winner Pokémon (charging in Phase 1, firing in Phase 2, posing in Phase 3)
  ctx.save();
  ctx.translate(winX, winY);
  const winZoom = Math.min(2.1, Math.max(1.15, 95 / Math.max(32, fc.winner.radius * 3.0)));
  ctx.scale(winZoom, winZoom);
  drawPokemonSprite(ctx, {
    species: fc.winner,
    x: 0,
    y: 0,
    z: 0,
    facingX: t >= 1.55 ? 0 : 1,
    facingY: t >= 1.55 ? 1 : 0,
    animTime: t * 1.4,
    isMoving: false,
    isCharging: t < 0.75,
    isCasting: t >= 0.55 && t <= 1.32,
    castColor: primaryColor,
    hitFlashTimer: 0,
    invulnTimer: 0,
    isEnemy: false,
  });
  ctx.restore();

  // 3. Victim Pokémon (swaying dazed until obliterated at 1.35s!)
  if (t < 1.38) {
    const dazeSway = t < 0.65 ? Math.sin(t * 14) * 5 : (Math.random() - 0.5) * 10;
    const dissolveAlpha = t > 1.15 ? Math.max(0, 1 - (t - 1.15) / 0.23) : 1;
    ctx.save();
    ctx.globalAlpha = dissolveAlpha;
    ctx.translate(vicX + dazeSway, vicY);
    const vicZoom = Math.min(2.0, Math.max(1.1, 90 / Math.max(32, fc.victim.radius * 3.0)));
    ctx.scale(vicZoom, vicZoom);
    drawPokemonSprite(ctx, {
      species: fc.victim,
      x: 0,
      y: 0,
      z: 0,
      facingX: -1,
      facingY: 0,
      animTime: t,
      isMoving: false,
      isCharging: false,
      isCasting: false,
      hitFlashTimer: t >= 0.7 ? 0.14 : 0,
      invulnTimer: 0,
      isEnemy: true,
    });
    ctx.restore();
  }

  // 4. Phase 1 Header: "FINISH HIM!"
  if (t < 0.78) {
    const pop = Math.min(1, t / 0.14);
    ctx.save();
    ctx.translate(width / 2, 92);
    ctx.scale(0.85 + pop * 0.2, 0.85 + pop * 0.2);
    ctx.font = '900 44px Impact, "Arial Black", sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 7;
    ctx.strokeStyle = '#450a0a';
    ctx.strokeText('FINISH HIM!', 0, 0);
    ctx.fillStyle = '#facc15';
    ctx.fillText('FINISH HIM!', 0, 0);
    ctx.restore();
  }

  // 5. Phase 2: Colossal Elemental Execution Beam & Pillar
  if (t >= 0.65 && t <= 1.45) {
    const bp = Math.min(1, (t - 0.65) / 0.16);
    const bFade = t > 1.2 ? Math.max(0, 1 - (t - 1.2) / 0.25) : 1;
    const startX = winX + 36;
    const startY = winY - 28;
    const endX = startX + (vicX - startX + 80) * bp;
    const endY = vicY - 28;

    ctx.save();
    ctx.globalAlpha = bFade;

    // Giant outer elemental inferno beam
    ctx.strokeStyle = primaryColor;
    ctx.lineWidth = 74 * bFade;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.lineTo(endX, endY);
    ctx.stroke();

    // Inner crimson energy core
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 42 * bFade;
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.lineTo(endX, endY);
    ctx.stroke();

    // Blinding white laser core
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 18 * bFade;
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.lineTo(endX, endY);
    ctx.stroke();

    // Towering vertical impact pillar over victim
    if (bp >= 0.8) {
      const pGrad = ctx.createLinearGradient(vicX - 58, 0, vicX + 58, 0);
      pGrad.addColorStop(0, 'rgba(239, 68, 68, 0)');
      pGrad.addColorStop(0.3, primaryColor);
      pGrad.addColorStop(0.5, '#ffffff');
      pGrad.addColorStop(0.7, primaryColor);
      pGrad.addColorStop(1, 'rgba(239, 68, 68, 0)');
      ctx.fillStyle = pGrad;
      ctx.fillRect(vicX - 58, 0, 116, height * 0.72);
    }

    ctx.restore();
  }

  // Obliteration particle burst at 1.22s - 1.95s
  if (t >= 1.2 && t <= 2.1) {
    const ep = (t - 1.2) / 0.9;
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - ep);
    for (let i = 0; i < 28; i++) {
      const ang = (Math.PI * 2 * i) / 28 + (i % 3) * 0.2;
      const dist = ep * (70 + (i % 5) * 42);
      const px = vicX + Math.cos(ang) * dist;
      const py = vicY - 24 + Math.sin(ang) * dist - ep * 24;
      ctx.fillStyle = i % 3 === 0 ? '#ef4444' : i % 3 === 1 ? primaryColor : '#fde047';
      ctx.beginPath();
      ctx.arc(px, py, 5.5 * (1 - ep * 0.6), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // White-red blinding impact flash
  if (t >= 1.18 && t <= 1.38) {
    const fAlpha = 1 - Math.abs(t - 1.26) / 0.12;
    if (fAlpha > 0) {
      ctx.fillStyle = `rgba(255, 225, 225, ${Math.min(0.88, fAlpha)})`;
      ctx.fillRect(-20, -20, width + 40, height + 40);
    }
  }

  // 6. Phase 3: Iconic "FATALITY" Emblem + Winner Banner
  if (t >= 1.42) {
    const fp = Math.min(1, (t - 1.42) / 0.22);
    ctx.save();
    ctx.translate(width / 2, height * 0.36);
    const slam = 1.65 - fp * 0.65;
    ctx.scale(slam, slam);
    ctx.font = '900 66px Impact, "Arial Black", sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 9;
    ctx.strokeStyle = '#090202';
    ctx.strokeText('FATALITY', 0, 0);

    const textGrad = ctx.createLinearGradient(0, -52, 0, 10);
    textGrad.addColorStop(0, '#fca5a5');
    textGrad.addColorStop(0.45, '#dc2626');
    textGrad.addColorStop(1, '#7f1d1d');
    ctx.fillStyle = textGrad;
    ctx.fillText('FATALITY', 0, 0);

    // Stylized arcade blood-drip accents under letters
    ctx.fillStyle = '#b91c1c';
    const dripLen = Math.min(20, (t - 1.42) * 26);
    for (const dx of [-102, -38, 18, 86]) {
      ctx.fillRect(dx, 2, 5, dripLen);
      ctx.beginPath();
      ctx.arc(dx + 2.5, 2 + dripLen, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    ctx.save();
    ctx.globalAlpha = fp;
    ctx.font = '900 22px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fde047';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 4;
    const msg = `${fc.winner.name.toUpperCase()} WINS!`;
    ctx.strokeText(msg, width / 2, height * 0.5);
    ctx.fillText(msg, width / 2, height * 0.5);
    ctx.restore();
  }

  ctx.restore();
}
