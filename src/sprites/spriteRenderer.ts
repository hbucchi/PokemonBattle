import { PokemonSpecies } from '../data/pokemon';

export interface SpriteDrawParams {
  species: PokemonSpecies;
  x: number;
  y: number;
  facingX: number;
  facingY: number;
  animTime: number;
  isMoving: boolean;
  isCasting: boolean;
  castColor?: string;
  hitFlashTimer: number;
  invulnTimer: number;
  isEnemy: boolean;
}

const FRAME_SIZE = 64;
const spriteCache = new Map<string, HTMLImageElement | 'loading' | 'missing'>();

function getSpriteSheet(speciesId: string): HTMLImageElement | null {
  const cached = spriteCache.get(speciesId);
  if (cached instanceof HTMLImageElement) return cached;
  if (cached === 'loading' || cached === 'missing') return null;

  spriteCache.set(speciesId, 'loading');
  const img = new Image();
  img.onload = () => spriteCache.set(speciesId, img);
  img.onerror = () => spriteCache.set(speciesId, 'missing');

  const embedded = (window as unknown as { __EMBEDDED_SPRITES__?: Record<string, string> })
    .__EMBEDDED_SPRITES__?.[speciesId];

  img.src = embedded ? `data:image/png;base64,${embedded}` : `/sprites/${speciesId}.png`;
  return null;
}

export function preloadPokemonSprites(speciesIds: string[]): void {
  for (const id of speciesIds) {
    getSpriteSheet(id);
  }
}

/**
 * Draws a Pokémon using its 3-direction sprite sheet:
 *   Frame 0 (0..64):   DOWN  (facing viewer)
 *   Frame 1 (64..128): UP    (back to viewer)
 *   Frame 2 (128..192): RIGHT (sideways profile; flipped horizontally for LEFT)
 *
 * Falls back cleanly to a simple placeholder shape while loading.
 */
export function drawPokemonSprite(ctx: CanvasRenderingContext2D, p: SpriteDrawParams): void {
  const { species, x, y, facingX, facingY, animTime, isMoving, isCasting, castColor, hitFlashTimer, invulnTimer } = p;
  const r = species.radius;

  ctx.save();

  // Blink during invulnerability frames (dash or post-hit)
  if (invulnTimer > 0 && Math.floor(invulnTimer * 24) % 2 === 0) {
    ctx.globalAlpha = 0.45;
  }

  // Ground shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
  ctx.beginPath();
  ctx.ellipse(x, y + r * 0.9, r * 1.05, r * 0.45, 0, 0, Math.PI * 2);
  ctx.fill();

  // Team ring
  ctx.strokeStyle = p.isEnemy ? 'rgba(239, 68, 68, 0.5)' : 'rgba(56, 189, 248, 0.6)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(x, y + r * 0.9, r * 1.22, r * 0.54, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Casting charge aura
  if (isCasting) {
    const pulse = 1 + Math.sin(animTime * 30) * 0.14;
    ctx.strokeStyle = castColor ?? '#fde047';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y - 4, r * 1.45 * pulse, 0, Math.PI * 2);
    ctx.stroke();
  }

  const sheet = getSpriteSheet(species.id);
  const bob = isMoving ? Math.abs(Math.sin(animTime * 12)) * -4.5 : Math.sin(animTime * 4) * 1.2;
  const tilt = isMoving ? Math.sin(animTime * 12) * 0.06 : 0;

  if (sheet) {
    // Choose frame based on dominant facing axis:
    // 0 = down (front), 1 = up (back), 2 = right (flipped for left)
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

    const drawSize = species.id === 'onix' ? 68 : Math.round(r * 3.15);
    const sx = frameIndex * FRAME_SIZE;

    ctx.save();
    ctx.translate(x, y + r * 0.85 + bob);
    if (tilt !== 0) ctx.rotate(tilt);
    if (flipX) ctx.scale(-1, 1);

    ctx.imageSmoothingEnabled = false;
    if (hitFlashTimer > 0) {
      ctx.filter = 'brightness(2.8) saturate(0.2)';
    }

    ctx.drawImage(
      sheet,
      sx,
      0,
      FRAME_SIZE,
      FRAME_SIZE,
      -drawSize / 2,
      -drawSize + 4,
      drawSize,
      drawSize,
    );

    ctx.restore();
  } else {
    // Minimal fallback while image loads
    ctx.fillStyle = hitFlashTimer > 0 ? '#ffffff' : species.palette.body;
    ctx.strokeStyle = species.palette.outline;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(x, y + bob, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}
