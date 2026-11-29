import { ActiveAttack } from '../battle/entities';

const VFX_FRAME = 64;
const vfxCache = new Map<string, HTMLImageElement | 'loading' | 'missing'>();

function getVfxSheet(id: string): HTMLImageElement | null {
  const cached = vfxCache.get(id);
  if (cached instanceof HTMLImageElement) return cached;
  if (cached === 'loading' || cached === 'missing') return null;

  vfxCache.set(id, 'loading');
  const img = new Image();
  img.onload = () => vfxCache.set(id, img);
  img.onerror = () => vfxCache.set(id, 'missing');

  const embedded = (window as unknown as { __EMBEDDED_SPRITES__?: Record<string, string> })
    .__EMBEDDED_SPRITES__?.[id];
  img.src = embedded ? `data:image/png;base64,${embedded}` : `./sprites/${id}.png`;
  return null;
}

export function preloadVfxSprites(): void {
  getVfxSheet('vfx_fire');
  getVfxSheet('vfx_water');
  getVfxSheet('vfx_grass');
}

export function drawAttackEffect(ctx: CanvasRenderingContext2D, a: ActiveAttack): void {
  ctx.save();
  const alpha = Math.max(0.28, 1 - (a.elapsed / a.duration) * 0.65);

  if (a.move.archetype === 'beam') {
    drawBeamEffect(ctx, a, alpha);
    ctx.restore();
    return;
  }

  if (a.move.archetype === 'projectile') {
    const vfxId =
      a.move.type === 'fire'
        ? 'vfx_fire'
        : a.move.type === 'water'
          ? 'vfx_water'
          : a.move.type === 'grass'
            ? 'vfx_grass'
            : null;
    const sheet = vfxId ? getVfxSheet(vfxId) : null;

    if (sheet) {
      const frame = Math.floor(a.elapsed * 16) % 3;
      const angle = Math.atan2(a.dirY, a.dirX);
      const size = a.move.radius * 3.1;
      ctx.translate(a.x, a.y);
      ctx.rotate(a.move.type === 'grass' ? a.elapsed * 14 : angle);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(sheet, frame * VFX_FRAME, 0, VFX_FRAME, VFX_FRAME, -size / 2, -size / 2, size, size);
    } else if (a.move.type === 'electric') {
      // Crisp electric spark projectile
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 3;
      ctx.beginPath();
      const angle = Math.atan2(a.dirY, a.dirX);
      for (let s = -1; s <= 1; s++) {
        const ox = Math.cos(angle) * s * 10 + (Math.random() - 0.5) * 6;
        const oy = Math.sin(angle) * s * 10 + (Math.random() - 0.5) * 6;
        if (s === -1) ctx.moveTo(a.x + ox, a.y + oy);
        else ctx.lineTo(a.x + ox, a.y + oy);
      }
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(a.x, a.y, 4.5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = a.move.color;
      ctx.beginPath();
      ctx.arc(a.x, a.y, a.move.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = a.move.coreColor;
      ctx.beginPath();
      ctx.arc(a.x, a.y, a.move.radius * 0.55, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (a.move.archetype === 'melee') {
    const angle = Math.atan2(a.dirY, a.dirX);
    ctx.strokeStyle = a.move.color;
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.arc(a.x, a.y, a.move.radius * 0.9, angle - 0.9, angle + 0.9);
    ctx.stroke();
  } else if (a.move.archetype === 'aoe') {
    const progress = Math.min(1, a.elapsed / (a.duration * 0.75));
    const rad = a.move.radius * progress;
    ctx.globalAlpha = alpha * 0.85;
    ctx.strokeStyle = a.move.color;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(a.x, a.y, rad, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = a.move.coreColor;
    ctx.globalAlpha = alpha * 0.2;
    ctx.beginPath();
    ctx.arc(a.x, a.y, rad, 0, Math.PI * 2);
    ctx.fill();

    // Ring of elemental sprites on fire/water/grass AoE
    const vfxId =
      a.move.type === 'fire'
        ? 'vfx_fire'
        : a.move.type === 'water'
          ? 'vfx_water'
          : a.move.type === 'grass'
            ? 'vfx_grass'
            : null;
    const sheet = vfxId ? getVfxSheet(vfxId) : null;
    if (sheet) {
      ctx.globalAlpha = alpha;
      const count = 6;
      const frame = Math.floor(a.elapsed * 15) % 3;
      for (let i = 0; i < count; i++) {
        const ang = (Math.PI * 2 * i) / count + a.elapsed * 5;
        const sx = a.x + Math.cos(ang) * rad;
        const sy = a.y + Math.sin(ang) * rad;
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(ang);
        ctx.drawImage(sheet, frame * VFX_FRAME, 0, VFX_FRAME, VFX_FRAME, -16, -16, 32, 32);
        ctx.restore();
      }
    }
  } else if (a.move.archetype === 'dash') {
    ctx.globalAlpha = alpha * 0.65;
    ctx.strokeStyle = a.move.color;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(a.x, a.y, a.move.radius, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.restore();
}

function drawBeamEffect(ctx: CanvasRenderingContext2D, a: ActiveAttack, alpha: number): void {
  const angle = Math.atan2(a.dirY, a.dirX);
  const grow = Math.min(1, a.elapsed / 0.1);
  const len = a.move.range * grow;
  const endX = a.x + a.dirX * len;
  const endY = a.y + a.dirY * len;

  // ELECTRIC: Thin jagged crackling yellow thunder bolt
  if (a.move.type === 'electric') {
    const drawBolt = (color: string, width: number, jitter: number, segments: number) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'miter';
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      const perpX = -a.dirY;
      const perpY = a.dirX;
      for (let i = 1; i < segments; i++) {
        const t = i / segments;
        const offset = (Math.random() - 0.5) * jitter * 2;
        const px = a.x + a.dirX * (len * t) + perpX * offset;
        const py = a.y + a.dirY * (len * t) + perpY * offset;
        ctx.lineTo(px, py);
      }
      ctx.lineTo(endX, endY);
      ctx.stroke();
    };

    ctx.globalAlpha = alpha * 0.45;
    drawBolt('#facc15', 10, 12, 12);
    ctx.globalAlpha = alpha;
    drawBolt('#fde047', 4.5, 11, 14);
    drawBolt('#ffffff', 2, 7, 14);
    // Secondary thin crackling arc
    ctx.globalAlpha = alpha * 0.75;
    drawBolt('#fef08a', 1.8, 16, 10);
    return;
  }

  // FIRE / WATER / GRASS: Overlapping animated elemental sprite stream!
  const vfxId =
    a.move.type === 'fire'
      ? 'vfx_fire'
      : a.move.type === 'water'
        ? 'vfx_water'
        : a.move.type === 'grass'
          ? 'vfx_grass'
          : null;
  const sheet = vfxId ? getVfxSheet(vfxId) : null;

  // Subtle glowing under-stream to tie segments together
  ctx.save();
  ctx.lineCap = 'round';
  ctx.globalAlpha = alpha * 0.35;
  ctx.strokeStyle = a.move.color;
  ctx.lineWidth = a.move.type === 'grass' ? 16 : 20;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(endX, endY);
  ctx.stroke();

  ctx.globalAlpha = alpha * 0.65;
  ctx.strokeStyle = a.move.coreColor;
  ctx.lineWidth = a.move.type === 'grass' ? 6 : 7;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(endX, endY);
  ctx.stroke();
  ctx.restore();

  if (sheet) {
    const step = a.move.type === 'grass' ? 28 : 24;
    const count = Math.max(2, Math.floor(len / step));
    const scroll = (a.elapsed * 260) % step;
    const perpX = -a.dirY;
    const perpY = a.dirX;

    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = alpha;

    for (let i = 0; i <= count; i++) {
      const dist = Math.min(len, i * step + scroll);
      const t = dist / Math.max(1, len);
      const wave =
        a.move.type === 'fire'
          ? Math.sin(a.elapsed * 28 + i * 1.4) * 4.5
          : a.move.type === 'water'
            ? Math.sin(a.elapsed * 24 + i * 1.8) * 3.5
            : 0;

      const px = a.x + a.dirX * dist + perpX * wave;
      const py = a.y + a.dirY * dist + perpY * wave;
      const frame = (Math.floor(a.elapsed * 18) + i) % 3;
      const size = (28 + t * 18) * (a.move.type === 'grass' ? 0.92 : 1.05);

      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(a.move.type === 'grass' ? angle + a.elapsed * 12 + i : angle);
      ctx.drawImage(sheet, frame * VFX_FRAME, 0, VFX_FRAME, VFX_FRAME, -size / 2, -size / 2, size, size);
      ctx.restore();
    }
  }
}
