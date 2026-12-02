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
  const { species, x, y, z, facingX, facingY, animTime, isMoving, isCharging, isCasting, castColor, hitFlashTimer, invulnTimer } = p;
  const metrics = computePokemonScale(species.heightM, species.widthRatio);
  const r = metrics.hitboxRadius;

  ctx.save();

  if (invulnTimer > 0 && Math.floor(invulnTimer * 24) % 2 === 0) {
    ctx.globalAlpha = 0.45;
  }

  // Ground shadow scaled to official height/width and shrinks slightly when jumping
  const shadowScale = Math.max(0.55, 1 - z / 110);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
  ctx.beginPath();
  ctx.ellipse(
    x,
    y + r * 0.85,
    metrics.shadowRadiusX * shadowScale,
    metrics.shadowRadiusY * shadowScale,
    0,
    0,
    Math.PI * 2,
  );
  ctx.fill();

  // Team ring on the ground
  ctx.strokeStyle = p.isEnemy ? 'rgba(239, 68, 68, 0.5)' : 'rgba(56, 189, 248, 0.6)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(x, y + r * 0.85, metrics.shadowRadiusX * 1.15, metrics.shadowRadiusY * 1.2, 0, 0, Math.PI * 2);
  ctx.stroke();

  const liftedY = y - z;

  // Casting charge aura
  if (isCasting) {
    const pulse = 1 + Math.sin(animTime * 30) * 0.14;
    ctx.strokeStyle = castColor ?? '#fde047';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, liftedY - 4, r * 1.45 * pulse, 0, Math.PI * 2);
    ctx.stroke();
  }

  const sheet = getSpriteSheet(species.id);
  const bob = z > 1 ? 0 : isMoving ? Math.abs(Math.sin(animTime * 12)) * -4.5 : Math.sin(animTime * 4) * 1.2;
  const tilt = z > 1 ? 0 : isMoving ? Math.sin(animTime * 12) * 0.05 : 0;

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
    if (flipX) ctx.scale(-1, 1);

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

      // Charging makes the Pokémon itself SHINE brightly (no circles!) with twinkling star glints!
      if (isCharging) {
        const shineAlpha = 0.32 + 0.34 * (0.5 + 0.5 * Math.sin(animTime * 18));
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

    // Twinkling 4-point star glints around the shining Pokémon while charging
    if (isCharging) {
      ctx.save();
      for (let i = 0; i < 4; i++) {
        const phase = animTime * 7.5 + i * 1.65;
        const glint = Math.max(0, Math.sin(phase));
        if (glint < 0.15) continue;
        const gx = x + Math.cos(i * 1.7 + Math.floor(phase / Math.PI) * 0.9) * (metrics.drawWidth * 0.38);
        const gy = liftedY - metrics.drawHeight * 0.35 + Math.sin(i * 2.3 + Math.floor(phase / Math.PI)) * (metrics.drawHeight * 0.32);
        const sz = (4 + glint * 6);
        ctx.globalAlpha = glint * 0.95;
        ctx.fillStyle = i % 2 === 0 ? '#fef08a' : '#ffffff';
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
    // Minimal fallback while image loads
    ctx.fillStyle = hitFlashTimer > 0 || isCharging ? '#fef08a' : species.palette.body;
    ctx.strokeStyle = species.palette.outline;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(x, y + bob, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}
