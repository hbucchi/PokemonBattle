import { PokemonSpecies } from '../data/pokemon';
import { computePokemonScale } from '../data/scale';

export interface SpriteDrawParams {
  species: PokemonSpecies;
  x: number;
  y: number;
  z: number;
  facingX: number;
  facingY: number;
  animTime: number;
  isMoving: boolean;
  isCharging: boolean;
  isCasting: boolean;
  castColor?: string;
  hitFlashTimer: number;
  invulnTimer: number;
  isEnemy: boolean;
}

const FRAME_SIZE = 64;
const spriteCache = new Map<string, HTMLImageElement | 'loading' | 'missing'>();

const flashCache = new Map<string, HTMLCanvasElement | HTMLImageElement>();

/** White hit-flash silhouette of a sprite sheet, baked once (no per-frame ctx.filter). */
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
    g.fillStyle = 'rgba(255, 255, 255, 0.82)';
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
  }
}

/**
 * Draws a Pokémon using its 3-direction sprite sheet scaled by its official
 * Pokédex height (m) and width ratio.
 */
export function drawPokemonSprite(ctx: CanvasRenderingContext2D, p: SpriteDrawParams): void {
  const { species, x, y, z, facingX, facingY, animTime, isMoving, isCharging, hitFlashTimer, invulnTimer } = p;
  const metrics = computePokemonScale(species.heightM, species.widthRatio);
  const r = metrics.hitboxRadius;

  ctx.save();

  if (invulnTimer > 0 && Math.floor(invulnTimer * 24) % 2 === 0) {
    ctx.globalAlpha = 0.45;
  }

  // No ground circle/ellipse around Pokémon — keep silhouettes clean and crisp!
  const liftedY = y - z;

  const sheet = getSpriteSheet(species.id);
  const bob = z > 1 ? 0 : isMoving ? Math.abs(Math.sin(animTime * 13)) * -5.2 : Math.sin(animTime * 4.2) * 1.6;
  const tilt = z > 1 ? 0 : isMoving ? Math.sin(animTime * 13) * 0.065 : Math.sin(animTime * 2.4) * 0.014;
  // Subtle organic squash & stretch for fluid Labs-style motion
  let scaleX = 1;
  let scaleY = 1;
  if (z > 4) {
    scaleX = 0.93;
    scaleY = 1.08;
  } else if (isCharging) {
    const pulse = Math.sin(animTime * 20);
    scaleX = 1 + pulse * 0.055;
    scaleY = 1 - pulse * 0.045;
  } else if (isMoving) {
    const stride = Math.sin(animTime * 26);
    scaleX = 1 + stride * 0.045;
    scaleY = 1 - stride * 0.045;
  } else {
    const breathe = Math.sin(animTime * 4.2);
    scaleX = 1 + breathe * 0.022;
    scaleY = 1 - breathe * 0.022;
  }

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

      // Charging makes the Pokémon itself SHINE brightly (zero circles!) with rising streaks & star glints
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

    // Rising vertical energy streaks + twinkling 4-point star glints while charging (no circles!)
    if (isCharging) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let s = 0; s < 5; s++) {
        const t = (animTime * 2.4 + s * 0.21) % 1;
        const sxOff = Math.sin(s * 2.7 + Math.floor(animTime * 2.4 + s * 0.21)) * (metrics.drawWidth * 0.36);
        const syBottom = liftedY + r * 0.7 - t * (metrics.drawHeight * 0.95);
        const streakH = 10 + (1 - t) * 14;
        ctx.globalAlpha = Math.sin(t * Math.PI) * 0.85;
        ctx.strokeStyle = s % 2 === 0 ? '#38bdf8' : '#fef08a';
        ctx.lineWidth = 2.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x + sxOff, syBottom);
        ctx.lineTo(x + sxOff, syBottom - streakH);
        ctx.stroke();
      }
      for (let i = 0; i < 4; i++) {
        const phase = animTime * 8.2 + i * 1.65;
        const glint = Math.max(0, Math.sin(phase));
        if (glint < 0.15) continue;
        const gx = x + Math.cos(i * 1.7 + Math.floor(phase / Math.PI) * 0.9) * (metrics.drawWidth * 0.38);
        const gy = liftedY - metrics.drawHeight * 0.35 + Math.sin(i * 2.3 + Math.floor(phase / Math.PI)) * (metrics.drawHeight * 0.32);
        const sz = 4 + glint * 6.5;
        ctx.globalAlpha = glint * 0.95;
        ctx.fillStyle = i % 2 === 0 ? '#fef08a' : '#e0f2fe';
        ctx.beginPath();
        ctx.moveTo(gx, gy - sz);
        ctx.lineTo(gx + sz * 0.24, gy - sz * 0.24);
        ctx.lineTo(gx + sz, gy);
        ctx.lineTo(gx + sz * 0.24, gy + sz * 0.24);
        ctx.lineTo(gx, gy + sz);
        ctx.lineTo(gx - sz * 0.24, gy + sz * 0.24);
        ctx.lineTo(gx - sz, gy);
        ctx.lineTo(gx - sz * 0.24, gy - sz * 0.24);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
  } else {
    // Minimal diamond fallback while sprite loads (no circle!)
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
