import { PokemonSpecies } from '../data/pokemon';
import { computePokemonScale } from '../data/scale';
import { drawPokemonSprite } from '../sprites/spriteRenderer';
import {
  drawComicPanel,
  getComicPanelImageForPose,
  preloadAllComicPanels,
} from './comicPanelHelper';

const PLAYER_HEIGHT_M = 1.6;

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
  if (cached instanceof HTMLImageElement) return cached.naturalWidth > 0 ? cached : null;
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
  preloadAllComicPanels();
  for (const id of [
    'red_victory',
    'red_defeat',
    'aria_victory',
    'aria_defeat',
    'dancer_victory',
    'dancer_defeat',
    'charming_victory',
    'charming_defeat',
    'chloe_victory',
    'chloe_defeat',
    'youngster_victory',
    'youngster_defeat',
    'bugcatcher_victory',
    'bugcatcher_defeat',
    'hiker_victory',
    'hiker_defeat',
    'camper_victory',
    'camper_defeat',
    'swimmer_victory',
    'swimmer_defeat',
    'psychic_victory',
    'psychic_defeat',
    'lass_victory',
    'lass_defeat',
    'sailor_victory',
    'sailor_defeat',
    'rocket_victory',
    'rocket_defeat',
    'misty_victory',
    'misty_defeat',
    'brock_victory',
    'brock_defeat',
    'gary_victory',
    'gary_defeat',
  ]) {
    getVictorySprite(id);
  }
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

  // True-to-life height scaling: Player (Red) is 1.6m tall; Pokémon uses its official heightM!
  const pokeHeightM = Math.max(0.2, cs.winnerSpecies.heightM);
  const maxMeters = Math.max(PLAYER_HEIGHT_M, pokeHeightM);
  const pxPerMeter = Math.min(108, 206 / maxMeters);

  // Red HD Comic Panel (dedicated Victory pose!) on the left!
  const hasDefeatedTrainer = Boolean(cs.opponentSpriteId);
  const redRes = getComicPanelImageForPose('red', 'victory');
  const redComic = redRes.img;
  const redImg = getVictorySprite('red_victory');
  const panelW = hasDefeatedTrainer ? 168 : 196;
  const panelH = 224;
  const panelTopY = 82;
  const bounce = Math.sin(cs.elapsed * 4.2) * 2;
  if (redComic) {
    const rx = hasDefeatedTrainer ? 34 : width * 0.16;
    drawComicPanel(ctx, redComic, {
      x: rx,
      y: panelTopY + bounce,
      w: panelW,
      h: panelH,
      tiltRad: -0.025,
      mood: 'victory',
      caption: 'VICTORY!',
      captionBg: '#fde047',
    });
  } else if (redImg) {
    const redX = hasDefeatedTrainer ? width * 0.24 : width * 0.34;
    const redDrawH = Math.max(34, Math.round(PLAYER_HEIGHT_M * pxPerMeter));
    const redDrawW = Math.round((redImg.width / Math.max(1, redImg.height)) * redDrawH);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(redImg, redX - redDrawW / 2, podiumY - redDrawH + 8 + bounce, redDrawW, redDrawH);
  }

  // Winning Pokémon celebrating right beside Red!
  const metrics = computePokemonScale(cs.winnerSpecies.heightM, cs.winnerSpecies.widthRatio);
  const pokeTargetH = Math.max(48, Math.min(155, pokeHeightM * pxPerMeter));
  const pokeScale = pokeTargetH / Math.max(1, metrics.drawHeight);
  const pokeX = hasDefeatedTrainer ? width * 0.50 : width * 0.65;
  const pokeAnchorY = podiumY - metrics.hitboxRadius * 0.85 * pokeScale + 4;
  ctx.save();
  ctx.translate(pokeX, pokeAnchorY);
  ctx.scale(pokeScale, pokeScale);
  drawPokemonSprite(ctx, {
    species: cs.winnerSpecies,
    x: 0,
    y: 0,
    z: (Math.abs(Math.sin(cs.elapsed * 6.5)) * 10) / Math.max(0.25, pokeScale),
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
  ctx.restore();

  // If this was a Trainer battle, show the defeated Trainer's dedicated Defeat HD Comic Panel on the right!
  if (cs.opponentSpriteId) {
    const oppRes = getComicPanelImageForPose(cs.opponentSpriteId, 'defeat');
    const oppComic = oppRes.img;
    const oppImg = getVictorySprite(cs.opponentSpriteId);
    if (oppComic) {
      drawComicPanel(ctx, oppComic, {
        x: width - panelW - 34,
        y: panelTopY + 4,
        w: panelW,
        h: panelH,
        tiltRad: 0.025,
        mood: oppRes.hasDedicatedPose ? 'normal' : 'defeat',
        caption: 'DEFEATED',
        captionBg: '#f87171',
      });
    } else if (oppImg) {
      const isLyingFlat = oppImg.width > oppImg.height * 1.4;
      const targetMaxH = Math.max(26, Math.round((isLyingFlat ? 0.62 : 1.06) * pxPerMeter));
      const targetMaxW = Math.max(40, Math.round((isLyingFlat ? 1.68 : 1.35) * pxPerMeter));
      const fit = Math.min(targetMaxH / Math.max(1, oppImg.height), targetMaxW / Math.max(1, oppImg.width));
      const oppDrawW = Math.max(16, Math.round(oppImg.width * fit));
      const oppDrawH = Math.max(16, Math.round(oppImg.height * fit));
      ctx.save();
      ctx.globalAlpha = fadeIn * 0.96;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(oppImg, width * 0.78 - oppDrawW / 2, podiumY - oppDrawH + 8, oppDrawW, oppDrawH);
      ctx.restore();
    }
  }

  // Subtle scale tag beneath podium
  ctx.fillStyle = 'rgba(203, 213, 225, 0.72)';
  ctx.font = 'bold 10px ui-monospace, monospace';
  ctx.textAlign = 'center';
  ctx.fillText(
    `RED (${PLAYER_HEIGHT_M.toFixed(1)}m)  •  ${cs.winnerSpecies.name.toUpperCase()} (${cs.winnerSpecies.heightM.toFixed(1)}m)`,
    width / 2,
    podiumY + 26,
  );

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

/**
 * Dramatic 5-second Defeat Screen:
 * Shows Red in his dedicated defeated pose on the left beside the opponent Trainer/Gym Leader
 * in their triumphant victory pose on the right!
 */
export function renderDefeatCutscene(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  remainingSec: number,
  opponentVictorySpriteId: string | null,
  opponentName: string | null,
): void {
  ctx.save();

  // Sombre dark full-screen defeat backdrop
  const bg = ctx.createLinearGradient(0, 0, 0, height);
  bg.addColorStop(0, 'rgba(9, 10, 16, 0.94)');
  bg.addColorStop(0.5, 'rgba(17, 19, 28, 0.92)');
  bg.addColorStop(1, 'rgba(6, 7, 12, 0.96)');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  const panelW = 192;
  const panelH = 248;
  const panelY = 122;

  // Player Red HD Comic Panel (dedicated Defeat pose!)
  const redRes = getComicPanelImageForPose('red', 'defeat');
  const redComic = redRes.img;
  const redDefeat = getVictorySprite('red_defeat');
  const hasOpp = Boolean(opponentVictorySpriteId || opponentName);
  if (redComic) {
    drawComicPanel(ctx, redComic, {
      x: hasOpp ? width * 0.5 - panelW - 22 : width * 0.5 - panelW / 2,
      y: panelY,
      w: panelW,
      h: panelH,
      tiltRad: hasOpp ? -0.03 : 0,
      mood: redRes.hasDedicatedPose ? 'normal' : 'defeat',
      caption: 'DEFEATED',
      captionBg: '#f87171',
    });
  } else if (redDefeat) {
    const redX = hasOpp ? width * 0.34 : width * 0.5;
    const drawH = 156;
    const drawW = Math.round((redDefeat.width / Math.max(1, redDefeat.height)) * drawH);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(redDefeat, redX - drawW / 2, height * 0.67 - drawH + 8, drawW, drawH);
  }

  // Opponent Trainer / Gym Leader HD Comic Panel (dedicated Victory pose!)
  if (hasOpp) {
    const oppRes =
      getComicPanelImageForPose(opponentVictorySpriteId, 'victory').img
        ? getComicPanelImageForPose(opponentVictorySpriteId, 'victory')
        : getComicPanelImageForPose(opponentName, 'victory');
    const oppComic = oppRes.img;
    const oppWin = opponentVictorySpriteId ? getVictorySprite(opponentVictorySpriteId) : null;
    if (oppComic) {
      drawComicPanel(ctx, oppComic, {
        x: width * 0.5 + 22,
        y: panelY,
        w: panelW,
        h: panelH,
        tiltRad: 0.03,
        mood: 'victory',
        caption: `${(opponentName || 'WINNER').toUpperCase()} WINS!`,
        captionBg: '#fde047',
      });
    } else if (oppWin) {
      const drawH = 192;
      const drawW = Math.round((oppWin.width / Math.max(1, oppWin.height)) * drawH);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(oppWin, width * 0.66 - drawW / 2, height * 0.67 - drawH + 8, drawW, drawH);
    }
  }

  ctx.textAlign = 'center';
  ctx.fillStyle = '#f87171';
  ctx.font = '900 28px "Arial Black", Impact, system-ui, sans-serif';
  ctx.strokeStyle = '#090a0f';
  ctx.lineWidth = 5;
  const heading = opponentName ? `${opponentName.toUpperCase()} WINS!` : 'ALL POKéMON FAINTED!';
  ctx.strokeText(heading, width / 2, 74);
  ctx.fillText(heading, width / 2, 74);

  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 14px system-ui, -apple-system, sans-serif';
  ctx.fillText(
    `Returning to Pokémon Center in ${Math.ceil(remainingSec)}s...`,
    width / 2,
    height - 46,
  );
  ctx.restore();
}
