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

/**
 * Programmatic GBA-style pixel-art sprite renderer.
 * Designed behind a simple drawPokemonSprite() contract so external PNG sprite
 * sheets (e.g. 4-directional walk/attack sheets) can be swapped in later.
 */
export function drawPokemonSprite(ctx: CanvasRenderingContext2D, p: SpriteDrawParams): void {
  const { species, x, y, facingX, facingY, animTime, isMoving, isCasting, castColor, hitFlashTimer, invulnTimer } = p;
  const pal = species.palette;
  const r = species.radius;

  // Blink during invulnerability frames (dash or post-hit)
  if (invulnTimer > 0 && Math.floor(invulnTimer * 24) % 2 === 0) {
    ctx.globalAlpha = 0.45;
  }

  const bob = isMoving ? Math.sin(animTime * 14) * 2.5 : Math.sin(animTime * 4) * 1;
  const drawY = y + bob;

  ctx.save();

  // Ground shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
  ctx.beginPath();
  ctx.ellipse(x, y + r * 0.85, r * 0.95, r * 0.45, 0, 0, Math.PI * 2);
  ctx.fill();

  // Subtle selection / team ring
  ctx.strokeStyle = p.isEnemy ? 'rgba(239, 68, 68, 0.45)' : 'rgba(56, 189, 248, 0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(x, y + r * 0.85, r * 1.15, r * 0.55, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Casting charge aura
  if (isCasting) {
    const pulse = 1 + Math.sin(animTime * 30) * 0.15;
    ctx.strokeStyle = castColor ?? '#fde047';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, drawY, r * 1.35 * pulse, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Tail flame for Charmander
  if (pal.tailFlame) {
    const tx = x - facingX * (r + 5);
    const ty = drawY - facingY * (r * 0.5) - 2;
    const flicker = Math.sin(animTime * 22) * 2;
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(tx, ty, 6 + flicker * 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(tx, ty - 1, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Serpent trailing segments for Onix
  if (pal.shape === 'serpent') {
    for (let i = 3; i >= 1; i--) {
      const segX = x - facingX * i * 11 + Math.sin(animTime * 6 + i) * 3;
      const segY = drawY - facingY * i * 7 + Math.cos(animTime * 6 + i) * 2;
      const segR = Math.max(8, r - i * 3);
      ctx.fillStyle = hitFlashTimer > 0 ? '#ffffff' : pal.accent;
      ctx.strokeStyle = pal.outline;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(segX, segY, segR, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  // Main body
  ctx.fillStyle = hitFlashTimer > 0 ? '#ffffff' : pal.body;
  ctx.strokeStyle = pal.outline;
  ctx.lineWidth = 2.5;

  if (pal.shape === 'quadruped') {
    ctx.beginPath();
    ctx.ellipse(x, drawY, r * 1.1, r * 0.85, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (pal.shape === 'rock') {
    ctx.beginPath();
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const rad = r * (i % 2 === 0 ? 1.05 : 0.86);
      const px = x + Math.cos(a) * rad;
      const py = drawY + Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(x, drawY, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Shell (Squirtle) or Bulb (Bulbasaur)
  if (pal.shell && hitFlashTimer <= 0) {
    ctx.fillStyle = pal.accent;
    ctx.beginPath();
    ctx.ellipse(x - facingX * 5, drawY - facingY * 3, r * 0.65, r * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = pal.outline;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  if (pal.bulb && hitFlashTimer <= 0) {
    ctx.fillStyle = pal.accent;
    ctx.beginPath();
    ctx.ellipse(x - facingX * 4, drawY - 7, r * 0.65, r * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = pal.outline;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  // Ears (Pikachu / Rattata)
  if (pal.ears === 'long' && hitFlashTimer <= 0) {
    ctx.fillStyle = pal.body;
    ctx.strokeStyle = pal.outline;
    ctx.lineWidth = 2;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(x + side * 8, drawY - r - 2, 3.5, 9, side * 0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(x + side * 10, drawY - r - 8, 2.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = pal.body;
    }
  } else if (pal.ears === 'pointed' && hitFlashTimer <= 0) {
    ctx.fillStyle = pal.accent;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(x + side * 10, drawY - r * 0.7, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Belly patch
  if (hitFlashTimer <= 0 && pal.shape !== 'rock') {
    ctx.fillStyle = pal.belly;
    ctx.beginPath();
    ctx.ellipse(x + facingX * 4, drawY + 3 + facingY * 2, r * 0.48, r * 0.36, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Eyes oriented toward facing direction
  if (hitFlashTimer <= 0) {
    const perpX = -facingY;
    const perpY = facingX;
    const eyeBaseX = x + facingX * (r * 0.45);
    const eyeBaseY = drawY + facingY * (r * 0.35) - 2;

    for (const side of [-1, 1]) {
      const ex = eyeBaseX + perpX * side * 5;
      const ey = eyeBaseY + perpY * side * 3.5;
      ctx.fillStyle = pal.eye;
      ctx.beginPath();
      ctx.arc(ex, ey, 2.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ex - 0.7, ey - 0.7, 0.9, 0, Math.PI * 2);
      ctx.fill();
    }

    // Pikachu red cheeks
    if (species.id === 'pikachu') {
      ctx.fillStyle = pal.accent;
      for (const side of [-1, 1]) {
        const cx = eyeBaseX + perpX * side * 8.5;
        const cy = eyeBaseY + 4 + perpY * side * 3.5;
        ctx.beginPath();
        ctx.arc(cx, cy, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  ctx.restore();
  ctx.globalAlpha = 1;
}
