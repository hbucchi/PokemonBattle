import { POKEMON_SPECIES, PokemonSpecies } from '../data/pokemon';
import { computePokemonScale } from '../data/scale';
import { TYPE_COLORS } from '../data/types';
import { drawPixelFxFrame } from './pixelfxPlayer';
import { FighterAnimState, preloadPmdPokemon, resolvePmdFrame } from './pmdSprites';

export type { FighterAnimState };

export interface SpriteDrawParams {
  species: PokemonSpecies;
  x: number;
  y: number;
  z: number;
  facingX: number;
  facingY: number;
  animTime: number;
  animState?: FighterAnimState;
  animStateTime?: number;
  isMoving: boolean;
  isCharging: boolean;
  chargeRatio?: number;
  isCasting: boolean;
  castColor?: string;
  hitFlashTimer: number;
  invulnTimer: number;
  isEnemy: boolean;
}

const FRAME_SIZE = 64;
const spriteCache = new Map<string, HTMLImageElement | 'loading' | 'missing'>();
const flashCache = new Map<string, HTMLCanvasElement | HTMLImageElement>();

/** White hit-flash silhouette of a fallback sprite sheet, baked once. */
function getFlashSheet(speciesId: string, sheet: HTMLImageElement): HTMLCanvasElement | HTMLImageElement {
  const cached = flashCache.get(speciesId);
  if (cached) return cached;
  try {
    const c = document.createElement('canvas');
    c.width = sheet.naturalWidth;
    c.height = sheet.naturalHeight;
    const g = c.getContext('2d');
    if (!g) throw new Error('no 2d ctx');
    g.drawImage(sheet, 0, 0);
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = 'rgba(255, 255, 255, 0.85)';
    g.fillRect(0, 0, c.width, c.height);
    flashCache.set(speciesId, c);
    return c;
  } catch {
    flashCache.set(speciesId, sheet);
    return sheet;
  }
}

function getSpriteSheet(speciesId: string): HTMLImageElement | null {
  const cached = spriteCache.get(speciesId);
  if (cached instanceof HTMLImageElement) return cached.naturalWidth > 0 ? cached : null;
  if (cached === 'loading' || cached === 'missing') return null;

  spriteCache.set(speciesId, 'loading');
  const img = new Image();
  img.onload = () => spriteCache.set(speciesId, img);
  img.onerror = () => spriteCache.set(speciesId, 'missing');

  const embedded = (window as unknown as { __EMBEDDED_SPRITES__?: Record<string, string> })
    .__EMBEDDED_SPRITES__?.[speciesId];

  img.src = embedded ? `data:image/png;base64,${embedded}` : `./sprites/${speciesId}.png`;
  return null;
}

export function preloadPokemonSprites(speciesIds: string[]): void {
  for (const id of speciesIds) {
    getSpriteSheet(id);
    const spec = POKEMON_SPECIES[id];
    if (spec) {
      preloadPmdPokemon(spec.dexNumber);
    }
  }
}

/**
 * Draws a layered, type-matched elemental power aura when charging energy
 * or charging a special move (including animated Dragon Ball style charge-up VFX).
 */
function drawElementalPowerAura(
  ctx: CanvasRenderingContext2D,
  x: number,
  liftedY: number,
  drawW: number,
  drawH: number,
  r: number,
  animTime: number,
  chargeRatio: number,
  primaryType: string,
): void {
  const typeColor = TYPE_COLORS[primaryType as keyof typeof TYPE_COLORS] ?? '#38bdf8';
  const intensity = 0.55 + 0.45 * Math.min(1, chargeRatio);
  const pulse = 0.5 + 0.5 * Math.sin(animTime * 18);

  // Animated PixelFX Dragon Ball style charge-up energy aura behind fighter
  drawPixelFxFrame(ctx, 'charge-up', x, liftedY + r * 0.15, animTime, {
    scale: Math.max(0.72, Math.min(1.45, (drawH / 64) * (0.95 + chargeRatio * 0.35))),
    alpha: 0.72 * intensity,
    loop: true,
    speedMult: 0.85,
    additive: true,
  });

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // 1. Ground energy pressure wave (expanding isometric ellipse rings)
  for (let i = 0; i < 2; i++) {
    const waveT = (animTime * 1.9 + i * 0.5) % 1;
    const radX = (r * 0.85 + waveT * r * 1.45) * (0.9 + intensity * 0.25);
    const radY = radX * 0.46;
    ctx.globalAlpha = (1 - waveT) * 0.58 * intensity;
    ctx.strokeStyle = i === 0 ? typeColor : '#fef08a';
    ctx.lineWidth = 2.6 * (1 - waveT * 0.5);
    ctx.beginPath();
    ctx.ellipse(x, liftedY + r * 0.52, radX, radY, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // 2. Soft rising elemental aura flame / bloom behind Pokémon
  const auraR = Math.max(drawW, drawH) * (0.68 + pulse * 0.12 + chargeRatio * 0.22);
  const grad = ctx.createRadialGradient(
    x,
    liftedY - drawH * 0.22,
    auraR * 0.1,
    x,
    liftedY - drawH * 0.25,
    auraR,
  );
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.28, typeColor);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = (0.24 + pulse * 0.14) * intensity;
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(x, liftedY - drawH * 0.25, auraR, 0, Math.PI * 2);
  ctx.fill();

  // 3. Type-specific rising streaks or crackling arcs
  const streakCount = chargeRatio >= 0.85 ? 8 : 5;
  for (let s = 0; s < streakCount; s++) {
    const t = (animTime * 2.8 + s * (1 / streakCount)) % 1;
    const seed = s * 2.7 + Math.floor(animTime * 2.8 + s * (1 / streakCount));
    const sxOff = Math.sin(seed) * (drawW * 0.46);
    const syBottom = liftedY + r * 0.65 - t * (drawH * 1.15);
    const streakH = (12 + (1 - t) * 18) * (0.85 + chargeRatio * 0.45);
    ctx.globalAlpha = Math.sin(t * Math.PI) * 0.88 * intensity;
    ctx.strokeStyle = s % 2 === 0 ? typeColor : '#fef08a';
    ctx.lineWidth = chargeRatio >= 0.85 ? 2.8 : 2.1;
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (primaryType === 'electric') {
      // Jagged lightning crackle
      ctx.moveTo(x + sxOff, syBottom);
      ctx.lineTo(x + sxOff + (s % 2 === 0 ? 6 : -6), syBottom - streakH * 0.45);
      ctx.lineTo(x + sxOff - (s % 2 === 0 ? 4 : -4), syBottom - streakH);
    } else {
      ctx.moveTo(x + sxOff, syBottom);
      ctx.lineTo(x + sxOff * 0.82, syBottom - streakH);
    }
    ctx.stroke();
  }

  // 4. Orbiting elemental wisps + 4-point star glints at high charge
  const orbCount = chargeRatio >= 0.85 ? 5 : 3;
  for (let i = 0; i < orbCount; i++) {
    const ang = animTime * 6.5 + (Math.PI * 2 * i) / orbCount;
    const ox = x + Math.cos(ang) * (drawW * 0.56);
    const oy = liftedY - drawH * 0.25 + Math.sin(ang) * (drawH * 0.26);
    const sz = (3.5 + pulse * 3.5) * (0.85 + chargeRatio * 0.45);
    ctx.globalAlpha = 0.85 * intensity;
    ctx.fillStyle = i % 2 === 0 ? '#fef08a' : typeColor;
    ctx.beginPath();
    ctx.moveTo(ox, oy - sz);
    ctx.lineTo(ox + sz * 0.28, oy - sz * 0.28);
    ctx.lineTo(ox + sz, oy);
    ctx.lineTo(ox + sz * 0.28, oy + sz * 0.28);
    ctx.lineTo(ox, oy + sz);
    ctx.lineTo(ox - sz * 0.28, oy + sz * 0.28);
    ctx.lineTo(ox - sz, oy);
    ctx.lineTo(ox - sz * 0.28, oy - sz * 0.28);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
}

/**
 * Draws a Pokémon using its 8-directional PMDCollab animated sprite sheet
 * (Walk, Idle, Attack, Charge, Shoot, Hurt, Hop, Faint), scaled by official
 * Pokédex height/width, with seamless fallback to the 3-direction static sheet.
 */
export function drawPokemonSprite(ctx: CanvasRenderingContext2D, p: SpriteDrawParams): void {
  const {
    species,
    x,
    y,
    z,
    facingX,
    facingY,
    animTime,
    isMoving,
    isCharging,
    chargeRatio = 0,
    isCasting,
    hitFlashTimer,
    invulnTimer,
  } = p;

  const metrics = computePokemonScale(species.heightM, species.widthRatio);
  const r = metrics.hitboxRadius;
  const liftedY = y - z;
  const primaryType = species.types[0] ?? 'normal';

  const resolvedState: FighterAnimState =
    p.animState ??
    (hitFlashTimer > 0.04
      ? 'hurt'
      : isCasting
        ? 'attack'
        : isCharging
          ? 'charge'
          : isMoving
            ? 'walk'
            : 'idle');
  const stateTime = p.animStateTime ?? animTime;

  ctx.save();

  if (invulnTimer > 0 && Math.floor(invulnTimer * 24) % 2 === 0) {
    ctx.globalAlpha = 0.45;
  }

  // Draw elemental charge aura behind the Pokémon when charging
  if (isCharging || chargeRatio > 0.15) {
    drawElementalPowerAura(
      ctx,
      x,
      liftedY,
      metrics.drawWidth,
      metrics.drawHeight,
      r,
      animTime,
      Math.max(isCharging ? 0.45 : 0, chargeRatio),
      primaryType,
    );
  }

  // Subtle squash & stretch for impact, jump, and charge juice
  let scaleX = 1;
  let scaleY = 1;
  if (z > 4) {
    scaleX = 0.92;
    scaleY = 1.09;
  } else if (hitFlashTimer > 0) {
    scaleX = 1.12;
    scaleY = 0.88;
  } else if (isCharging) {
    const pulse = Math.sin(animTime * 22);
    scaleX = 1 + pulse * 0.05;
    scaleY = 1 - pulse * 0.045;
  }

  // 1) Preferred path: PMDCollab 8-directional multi-frame animated sprite!
  const pmd = resolvePmdFrame(
    species.dexNumber,
    resolvedState,
    stateTime,
    facingX,
    facingY,
    hitFlashTimer > 0,
  );

  if (pmd) {
    // Keep body size consistent across Walk and Attack without shrinking padded flying sprites (e.g. Charizard 48px vs Venusaur 32px)
    const normBase = Math.min(36, Math.max(24, pmd.baseFrameHeight));
    const pixelScale = (metrics.drawHeight * 1.16) / normBase;
    const drawW = pmd.sw * pixelScale;
    const drawH = pmd.sh * pixelScale;

    ctx.save();
    // Anchor at fighter center-feet so oversized Attack/Shoot frames expand naturally
    ctx.translate(x, liftedY + r * 0.2);
    ctx.scale(scaleX, scaleY);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(
      pmd.image,
      pmd.sx,
      pmd.sy,
      pmd.sw,
      pmd.sh,
      -drawW / 2,
      -drawH * 0.62,
      drawW,
      drawH,
    );

    // Bright additive charge glint over the animated sprite
    if (isCharging || chargeRatio > 0.25) {
      const flashFrame = resolvePmdFrame(
        species.dexNumber,
        resolvedState,
        stateTime,
        facingX,
        facingY,
        true,
      );
      if (flashFrame) {
        const shineAlpha = (0.24 + 0.3 * (0.5 + 0.5 * Math.sin(animTime * 20))) * Math.max(0.5, chargeRatio);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = shineAlpha;
        ctx.drawImage(
          flashFrame.image,
          flashFrame.sx,
          flashFrame.sy,
          flashFrame.sw,
          flashFrame.sh,
          -drawW / 2,
          -drawH * 0.62,
          drawW,
          drawH,
        );
        ctx.restore();
      }
    }
    ctx.restore();
    ctx.restore();
    return;
  }

  // 2) Fallback path: existing 3-direction sprite sheet while PMD loads
  const sheet = getSpriteSheet(species.id);
  const bob = z > 1 ? 0 : isMoving ? Math.abs(Math.sin(animTime * 13)) * -5.2 : Math.sin(animTime * 4.2) * 1.6;
  const tilt = z > 1 ? 0 : isMoving ? Math.sin(animTime * 13) * 0.065 : Math.sin(animTime * 2.4) * 0.014;

  if (sheet) {
    let frameIndex = 0;
    let flipX = false;

    if (Math.abs(facingX) >= Math.abs(facingY)) {
      frameIndex = 2;
      flipX = facingX < 0;
    } else if (facingY < 0) {
      frameIndex = 1;
    } else {
      frameIndex = 0;
    }

    const sx = frameIndex * FRAME_SIZE;

    ctx.save();
    ctx.translate(x, liftedY + r * 0.85 + bob);
    if (tilt !== 0) ctx.rotate(tilt);
    ctx.scale((flipX ? -1 : 1) * scaleX, scaleY);

    ctx.imageSmoothingEnabled = false;
    const src = hitFlashTimer > 0 ? getFlashSheet(species.id, sheet) : sheet;
    if (metrics.drawWidth > 0 && metrics.drawHeight > 0) {
      ctx.drawImage(
        src,
        sx,
        0,
        FRAME_SIZE,
        FRAME_SIZE,
        -metrics.drawWidth / 2,
        -metrics.drawHeight + 4,
        metrics.drawWidth,
        metrics.drawHeight,
      );

      if (isCharging) {
        const shineAlpha = 0.32 + 0.36 * (0.5 + 0.5 * Math.sin(animTime * 20));
        const flashSheet = getFlashSheet(species.id, sheet);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = shineAlpha;
        ctx.drawImage(
          flashSheet,
          sx,
          0,
          FRAME_SIZE,
          FRAME_SIZE,
          -metrics.drawWidth / 2,
          -metrics.drawHeight + 4,
          metrics.drawWidth,
          metrics.drawHeight,
        );
        ctx.restore();
      }
    }

    ctx.restore();
  } else {
    // Minimal diamond fallback while sprite loads
    ctx.fillStyle = hitFlashTimer > 0 || isCharging ? '#fef08a' : species.palette.body;
    ctx.strokeStyle = species.palette.outline;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y + bob - r);
    ctx.lineTo(x + r * 0.85, y + bob);
    ctx.lineTo(x, y + bob + r);
    ctx.lineTo(x - r * 0.85, y + bob);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}
