import {
  drawComicPanel,
  getComicPanelImageForPose,
} from './comicPanelHelper';

export interface GymVictoryCutsceneState {
  leaderName: string;
  leaderSpriteId: string;
  badgeName: string;
  badgeCount: number;
  lines: string[];
  lineIndex: number;
  elapsed: number;
}

const leaderSpriteCache = new Map<string, HTMLImageElement | 'loading' | 'missing'>();

function getLeaderSprite(id: string): HTMLImageElement | null {
  const cached = leaderSpriteCache.get(id);
  if (cached instanceof HTMLImageElement) return cached.naturalWidth > 0 ? cached : null;
  if (cached === 'loading' || cached === 'missing') return null;

  leaderSpriteCache.set(id, 'loading');
  const img = new Image();
  img.onload = () => leaderSpriteCache.set(id, img);
  img.onerror = () => leaderSpriteCache.set(id, 'missing');

  const embedded = (window as unknown as { __EMBEDDED_SPRITES__?: Record<string, string> })
    .__EMBEDDED_SPRITES__?.[id];
  img.src = embedded ? `data:image/png;base64,${embedded}` : `./sprites/${id}.png`;
  return null;
}

/**
 * Classic GBA FireRed Gym Leader Victory Scene:
 * Shows the defeated Gym Leader's sprite, the newly awarded League Badge insignia (X / 8),
 * and classic RPG dialog lines advancing on ATK / CONFIRM.
 */
export function renderGymVictoryCutscene(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  gv: GymVictoryCutsceneState,
): void {
  const t = gv.elapsed;
  const cx = width / 2;

  ctx.save();

  // 1. Triumphant GBA Stone-Gold Victory Backdrop
  const bg = ctx.createRadialGradient(cx, height * 0.38, 30, cx, height * 0.38, width * 0.68);
  bg.addColorStop(0, '#3f3f46');
  bg.addColorStop(0.5, '#1e293b');
  bg.addColorStop(1, '#090d16');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Subtle golden light rays behind the leader & badge
  ctx.save();
  ctx.translate(cx, height * 0.38);
  ctx.rotate(t * 0.28);
  ctx.fillStyle = 'rgba(250, 204, 21, 0.08)';
  for (let i = 0; i < 10; i++) {
    ctx.rotate((Math.PI * 2) / 10);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-22, -260);
    ctx.lineTo(22, -260);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // 2. Top Banner: GYM LEADER DEFEATED!
  ctx.font = '900 28px Impact, "Arial Black", sans-serif';
  ctx.textAlign = 'center';
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#0f172a';
  ctx.strokeText(`GYM LEADER ${gv.leaderName.toUpperCase()} DEFEATED!`, cx, 48);
  ctx.fillStyle = '#fde047';
  ctx.fillText(`GYM LEADER ${gv.leaderName.toUpperCase()} DEFEATED!`, cx, 48);

  // 3. Player Red Victory Pose (left) & Defeated Gym Leader Portrait (right) + Badge in Center!
  const pedestalY = height * 0.64;
  ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
  ctx.beginPath();
  ctx.ellipse(cx - 175, pedestalY + 4, 52, 13, 0, 0, Math.PI * 2);
  ctx.ellipse(cx + 175, pedestalY + 4, 52, 13, 0, 0, Math.PI * 2);
  ctx.fill();

  const redRes = getComicPanelImageForPose('red', 'victory');
  const redComic = redRes.img;
  const redImg = getLeaderSprite('red_victory');
  const panelW = 176;
  const panelH = 228;
  const panelY = 78;
  const bounce = Math.sin(t * 4.2) * 2;
  if (redComic) {
    drawComicPanel(ctx, redComic, {
      x: 36,
      y: panelY + bounce,
      w: panelW,
      h: panelH,
      tiltRad: -0.025,
      mood: 'victory',
      caption: 'CHAMPION!',
      captionBg: '#fde047',
    });
  } else if (redImg) {
    const drawH = 186;
    const drawW = Math.round((redImg.width / Math.max(1, redImg.height)) * drawH);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(redImg, cx - 175 - drawW / 2, pedestalY - drawH + 8 + bounce, drawW, drawH);
  }

  const leaderRes =
    getComicPanelImageForPose(gv.leaderSpriteId, 'defeat').img
      ? getComicPanelImageForPose(gv.leaderSpriteId, 'defeat')
      : getComicPanelImageForPose(gv.leaderName, 'defeat');
  const leaderComic = leaderRes.img;
  const leaderImg = getLeaderSprite(gv.leaderSpriteId);
  if (leaderComic) {
    drawComicPanel(ctx, leaderComic, {
      x: width - panelW - 36,
      y: panelY + 4,
      w: panelW,
      h: panelH,
      tiltRad: 0.025,
      mood: leaderRes.hasDedicatedPose ? 'normal' : 'defeat',
      caption: 'DEFEATED',
      captionBg: '#f87171',
    });
  } else if (leaderImg) {
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    const isLyingFlat = leaderImg.width > leaderImg.height * 1.4;
    const maxW = isLyingFlat ? 210 : 165;
    const maxH = isLyingFlat ? 110 : 148;
    const fit = Math.min(maxW / Math.max(1, leaderImg.width), maxH / Math.max(1, leaderImg.height));
    const drawW = Math.max(20, Math.round(leaderImg.width * fit));
    const drawH = Math.max(20, Math.round(leaderImg.height * fit));
    const leaderCenterX = isLyingFlat ? cx + 188 : cx + 175;
    ctx.drawImage(leaderImg, leaderCenterX - drawW / 2, pedestalY - drawH + 8, drawW, drawH);
  }

  // 4. Gleaming League Insignia Badge Card in the center!
  const bx = cx;
  const by = height * 0.39;
  const pulse = 1 + Math.sin(t * 4) * 0.04;

  ctx.save();
  ctx.translate(bx, by);
  ctx.scale(pulse, pulse);

  // Badge glow
  const glow = ctx.createRadialGradient(0, 0, 8, 0, 0, 62);
  glow.addColorStop(0, 'rgba(254, 240, 138, 0.65)');
  glow.addColorStop(1, 'rgba(250, 204, 21, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, 62, 0, Math.PI * 2);
  ctx.fill();

  // Octagonal Boulder Badge emblem
  ctx.fillStyle = '#94a3b8';
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (Math.PI * 2 * i) / 8 + Math.PI / 8;
    const r = 30;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#cbd5e1';
  ctx.beginPath();
  ctx.arc(0, 0, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.font = '900 15px ui-monospace, monospace';
  ctx.fillStyle = '#fde047';
  ctx.fillText(gv.badgeName.toUpperCase(), bx, by + 54);
  ctx.font = 'bold 13px ui-monospace, monospace';
  ctx.fillStyle = '#e2e8f0';
  ctx.fillText(`INSIGNIAS: ${gv.badgeCount} / 8`, bx, by + 74);

  // 5. Classic GBA FireRed Dialog Box at bottom
  const boxH = 92;
  const boxY = height - boxH - 14;
  ctx.fillStyle = 'rgba(248, 250, 252, 0.96)';
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(22, boxY, width - 44, boxH, 10);
  ctx.fill();
  ctx.stroke();

  const text = gv.lines[gv.lineIndex] ?? '';
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 16px ui-monospace, monospace';
  ctx.textAlign = 'left';

  // Simple 2-line word wrap inside the GBA dialog box
  const words = text.split(' ');
  let line1 = '';
  let line2 = '';
  for (const w of words) {
    if ((line1 + ' ' + w).trim().length <= 54 && line2 === '') {
      line1 = (line1 + ' ' + w).trim();
    } else {
      line2 = (line2 + ' ' + w).trim();
    }
  }
  ctx.fillText(line1, 42, boxY + 36);
  if (line2) ctx.fillText(line2, 42, boxY + 62);

  // Blinking GBA advance triangle
  if (Math.floor(t * 2.5) % 2 === 0) {
    ctx.fillStyle = '#dc2626';
    ctx.font = 'bold 13px ui-monospace, monospace';
    ctx.textAlign = 'right';
    ctx.fillText(
      gv.lineIndex < gv.lines.length - 1 ? 'PRESS ATK ▼' : 'PRESS ATK TO CONTINUE ▶',
      width - 38,
      boxY + boxH - 12,
    );
  }

  ctx.restore();
}
