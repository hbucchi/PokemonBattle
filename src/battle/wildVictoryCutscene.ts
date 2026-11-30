import { PokemonSpecies } from '../data/pokemon';
import { drawPokemonSprite } from '../sprites/spriteRenderer';

export interface WildVictoryCutsceneState {
  title: string;
  subtitle: string;
  winnerSpecies: PokemonSpecies;
  opponentSpriteId?: string; // Optional defeated trainer portrait for Trainer battles
  lines: string[];
  lineIndex: number;
  elapsed: number;
}

const victorySpriteCache = new Map<string, HTMLImageElement | 'loading' | 'missing'>();

function getVictorySprite(id: string): HTMLImageElement | null {
  const cached = victorySpriteCache.get(id);
  if (cached instanceof HTMLImageElement) return cached;
  if (cached === 'loading' || cached === 'missing') return null;

  victorySpriteCache.set(id, 'loading');
  const img = new Image();
  img.onload = () => victorySpriteCache.set(id, img);
  img.onerror = () => victorySpriteCache.set(id, 'missing');

  const embedded = (window as unknown as { __EMBEDDED_SPRITES__?: Record<string, string> })
    .__EMBEDDED_SPRITES__?.[id];
  img.src = embedded ? `data:image/png;base64,${embedded}` : `./sprites/${id}.png`;
  return null;
}

export function preloadVictoryCutsceneSprites(): void {
  getVictorySprite('red_victory');
  getVictorySprite('npc_trainer_female');
}

/**
 * Smooth GBA-style Wild / Trainer Victory Screen:
 * Shows Red raising his arm in a two-finger peace/victory pose beside his winning Pokémon,
 * celebratory golden rays, optional defeated trainer badge, and RPG dialog box.
 */
export function renderWildVictoryCutscene(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  cs: WildVictoryCutsceneState,
): void {
  const fadeIn = Math.min(1, cs.elapsed / 0.25);

  ctx.save();
  ctx.globalAlpha = fadeIn;

  // Celebratory radial emerald-to-navy backdrop
  const bg = ctx.createRadialGradient(
    width * 0.5,
    height * 0.4,
    24,
    width * 0.5,
    height * 0.45,
    width * 0.72,
  );
  bg.addColorStop(0, '#1e40af');
  bg.addColorStop(0.5, '#0f172a');
  bg.addColorStop(1, '#020617');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Rotating golden sunburst rays behind Red
  ctx.save();
  ctx.translate(width * 0.5, height * 0.4);
  ctx.rotate(cs.elapsed * 0.35);
  ctx.fillStyle = 'rgba(250, 204, 21, 0.12)';
  for (let i = 0; i < 16; i++) {
    const a0 = (Math.PI * 2 * i) / 16;
    const a1 = a0 + Math.PI / 28;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a0) * width, Math.sin(a0) * width);
    ctx.lineTo(Math.cos(a1) * width, Math.sin(a1) * width);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Rising golden victory sparkles
  for (let i = 0; i < 16; i++) {
    const px = ((i * 73 + 29) % (width - 40)) + 20;
    const py = height - 110 - (((cs.elapsed * 55 + i * 37) % (height - 130)));
    const alpha = 0.35 + Math.sin(cs.elapsed * 6 + i) * 0.3;
    ctx.fillStyle = `rgba(253, 224, 71, ${alpha})`;
    ctx.beginPath();
    ctx.arc(px, py, 2.5 + (i % 3), 0, Math.PI * 2);
    ctx.fill();
  }

  // Top Victory Banner
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fde047';
  ctx.font = 'bold 26px ui-monospace, monospace';
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 4;
  ctx.strokeText(cs.title, width / 2, 46);
  ctx.fillText(cs.title, width / 2, 46);

  ctx.fillStyle = '#93c5fd';
  ctx.font = 'bold 13px ui-monospace, monospace';
  ctx.fillText(cs.subtitle, width / 2, 68);

  // Glowing Victory Podium
  const podiumY = height * 0.65;
  ctx.fillStyle = 'rgba(250, 204, 21, 0.18)';
  ctx.beginPath();
  ctx.ellipse(width * 0.5, podiumY, 170, 28, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(253, 224, 71, 0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Red raising arm in two-finger Victory Pose!
  const redImg = getVictorySprite('red_victory');
  const redX = cs.opponentSpriteId ? width * 0.42 : width * 0.44;
  const bounce = Math.sin(cs.elapsed * 5.2) * 3;
  if (redImg) {
    const drawH = 196;
    const drawW = Math.round((redImg.width / Math.max(1, redImg.height)) * drawH);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(redImg, redX - drawW / 2, podiumY - drawH + 12 + bounce, drawW, drawH);
  }

  // Winning Pokémon celebrating right next to Red!
  drawPokemonSprite(ctx, {
    species: cs.winnerSpecies,
    x: cs.opponentSpriteId ? width * 0.62 : width * 0.60,
    y: podiumY - 10,
    z: Math.abs(Math.sin(cs.elapsed * 6.5)) * 10,
    facingX: -1,
    facingY: 0.2,
    animTime: cs.elapsed,
    isMoving: false,
    isCharging: false,
    isCasting: false,
    hitFlashTimer: 0,
    invulnTimer: 0,
    isEnemy: false,
  });

  // Classic GBA RPG Dialog Box at the bottom
  const boxX = 24;
  const boxY = height - 114;
  const boxW = width - 48;
  const boxH = 96;

  ctx.fillStyle = '#f8fafc';
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 4;
  ctx.fillRect(boxX, boxY, boxW, boxH);
  ctx.strokeRect(boxX, boxY, boxW, boxH);

  ctx.strokeStyle = '#3b82f6';
  ctx.lineWidth = 2;
  ctx.strokeRect(boxX + 4, boxY + 4, boxW - 8, boxH - 8);

  const line = cs.lines[cs.lineIndex] ?? '';
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 14.5px ui-monospace, monospace';
  ctx.textAlign = 'left';

  // Word-wrap neatly inside GBA dialog box
  const words = line.split(' ');
  const wrapped: string[] = [];
  let cur = '';
  for (const w of words) {
    const test = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(test).width > boxW - 44) {
      wrapped.push(cur);
      cur = w;
    } else {
      cur = test;
    }
  }
  if (cur) wrapped.push(cur);

  wrapped.slice(0, 3).forEach((ln, idx) => {
    ctx.fillText(ln, boxX + 20, boxY + 34 + idx * 22);
  });

  // Blinking GBA advance prompt
  if (Math.floor(cs.elapsed * 3) % 2 === 0) {
    ctx.fillStyle = '#dc2626';
    ctx.font = 'bold 12px ui-monospace, monospace';
    ctx.textAlign = 'right';
    ctx.fillText(
      cs.lineIndex < cs.lines.length - 1 ? 'ATK / TAP ▼' : 'CONTINUE ▶',
      boxX + boxW - 18,
      boxY + boxH - 14,
    );
  }

  ctx.restore();
}
