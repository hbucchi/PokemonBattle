/**
 * High-resolution Comic-Book Panel Helper for Battle Intro, Victory, and Defeat cutscenes.
 * Maps trainer sprite IDs to their full-background HD `vn_comic_*.jpg` panels and renders
 * them with crisp HiDPI smoothing, white comic matting, and thick black ink borders.
 */

const comicImgCache = new Map<string, HTMLImageElement | 'loading' | 'missing'>();

export function mapTrainerIdToComicPanel(spriteId?: string | null): string | null {
  if (!spriteId) return null;
  const s = spriteId.toLowerCase();
  if (s.startsWith('vn_comic_')) return s;
  if (s.includes('red')) return 'vn_comic_red';
  if (s.includes('gary') || s.includes('blue')) return 'vn_comic_gary';
  if (s.includes('oak')) return 'vn_comic_oak';
  if (s.includes('mom')) return 'vn_comic_mom';
  if (s.includes('nurse') || s.includes('joy')) return 'vn_comic_nurse';
  if (s.includes('scientist')) return 'vn_comic_scientist';
  if (s.includes('brock')) return 'vn_comic_brock';
  if (s.includes('misty')) return 'vn_comic_misty';
  if (s.includes('dancer') || s.includes('carmen')) return 'vn_comic_carmen';
  if (s.includes('charming')) return 'vn_comic_charming';
  if (s.includes('aria') || s.includes('trainer_female')) return 'vn_comic_aria';
  if (s.includes('chloe')) return 'vn_comic_chloe';
  if (s.includes('bugcatcher') || s.includes('bug')) return 'vn_comic_bugcatcher';
  if (s.includes('hiker')) return 'vn_comic_hiker';
  if (s.includes('camper')) return 'vn_comic_camper';
  if (s.includes('youngster') || s.includes('joey')) return 'vn_comic_joey';
  return null;
}

export function getComicPanelImage(panelId: string): HTMLImageElement | null {
  const cached = comicImgCache.get(panelId);
  if (cached instanceof HTMLImageElement) return cached.naturalWidth > 0 ? cached : null;
  if (cached === 'loading' || cached === 'missing') return null;

  comicImgCache.set(panelId, 'loading');
  const img = new Image();
  img.onload = () => comicImgCache.set(panelId, img);
  img.onerror = () => comicImgCache.set(panelId, 'missing');
  img.src = `./sprites/${panelId}.jpg`;
  return null;
}

/**
 * Resolves a trainer's dedicated `_victory` or `_defeat` HD comic panel if available,
 * seamlessly falling back to their base `vn_comic_<name>.jpg` panel.
 */
export function getComicPanelImageForPose(
  spriteId: string | null | undefined,
  pose: 'normal' | 'victory' | 'defeat',
): { img: HTMLImageElement | null; hasDedicatedPose: boolean } {
  const baseId = mapTrainerIdToComicPanel(spriteId);
  if (!baseId) return { img: null, hasDedicatedPose: false };
  if (pose !== 'normal') {
    const poseId = `${baseId}_${pose}`;
    const poseImg = getComicPanelImage(poseId);
    if (poseImg) return { img: poseImg, hasDedicatedPose: true };
  }
  return { img: getComicPanelImage(baseId), hasDedicatedPose: false };
}

export function preloadAllComicPanels(): void {
  for (const id of [
    'vn_comic_red',
    'vn_comic_red_victory',
    'vn_comic_red_defeat',
    'vn_comic_gary',
    'vn_comic_gary_victory',
    'vn_comic_gary_defeat',
    'vn_comic_oak',
    'vn_comic_mom',
    'vn_comic_nurse',
    'vn_comic_scientist',
    'vn_comic_joey',
    'vn_comic_carmen',
    'vn_comic_carmen_defeat',
    'vn_comic_charming',
    'vn_comic_aria',
    'vn_comic_chloe',
    'vn_comic_bugcatcher',
    'vn_comic_hiker',
    'vn_comic_camper',
    'vn_comic_brock',
    'vn_comic_brock_victory',
    'vn_comic_brock_defeat',
    'vn_comic_misty',
  ]) {
    getComicPanelImage(id);
  }
}

export interface ComicPanelDrawOpts {
  x: number;
  y: number;
  w: number;
  h: number;
  tiltRad?: number;
  mood?: 'normal' | 'victory' | 'defeat';
  caption?: string;
  captionBg?: string;
}

/**
 * Draws a crisp HD image inside a classic comic-book panel:
 * offset black shadow + white outer gutter mat + thick black ink border + cover-fit HD art.
 */
export function drawComicPanel(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  opts: ComicPanelDrawOpts,
): void {
  const { x, y, w, h, tiltRad = 0, mood = 'normal', caption, captionBg = '#fde047' } = opts;

  ctx.save();
  ctx.translate(x + w / 2, y + h / 2);
  if (tiltRad !== 0) ctx.rotate(tiltRad);

  const rx = -w / 2;
  const ry = -h / 2;

  // Hard comic offset shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.72)';
  ctx.fillRect(rx + 6, ry + 6, w, h);

  // Crisp white comic mat border
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(rx - 3, ry - 3, w + 6, h + 6);

  // Inner clip rect for cover-fit HD image
  const pad = 4;
  const ix = rx + pad;
  const iy = ry + pad;
  const iw = w - pad * 2;
  const ih = h - pad * 2;

  ctx.save();
  ctx.beginPath();
  ctx.rect(ix, iy, iw, ih);
  ctx.clip();

  // Compute object-fit: cover with top-biased framing (0.22) so faces are never clipped
  const imgAspect = img.naturalWidth / Math.max(1, img.naturalHeight);
  const boxAspect = iw / Math.max(1, ih);
  let sx = 0;
  let sy = 0;
  let sw = img.naturalWidth;
  let sh = img.naturalHeight;
  if (imgAspect > boxAspect) {
    sw = img.naturalHeight * boxAspect;
    sx = (img.naturalWidth - sw) * 0.5;
  } else {
    sh = img.naturalWidth / boxAspect;
    sy = (img.naturalHeight - sh) * 0.18;
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  if (mood === 'defeat') {
    ctx.filter = 'grayscale(0.72) brightness(0.72) contrast(1.12)';
  } else if (mood === 'victory') {
    ctx.filter = 'saturate(1.12) contrast(1.04)';
  }
  ctx.drawImage(img, sx, sy, sw, sh, ix, iy, iw, ih);
  ctx.filter = 'none';

  if (mood === 'defeat') {
    // Dramatic diagonal comic defeat shade + rain streaks
    ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
    ctx.fillRect(ix, iy, iw, ih);
    ctx.strokeStyle = 'rgba(203, 213, 225, 0.28)';
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 14; i++) {
      const lx = ix + ((i * 29) % iw);
      const ly = iy + ((i * 37) % ih);
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      ctx.lineTo(lx - 8, ly + 22);
      ctx.stroke();
    }
  } else if (mood === 'victory') {
    // Subtle warm golden rim highlight
    const rim = ctx.createLinearGradient(ix, iy, ix, iy + ih);
    rim.addColorStop(0, 'rgba(254, 240, 138, 0.14)');
    rim.addColorStop(0.5, 'rgba(254, 240, 138, 0)');
    rim.addColorStop(1, 'rgba(0, 0, 0, 0.18)');
    ctx.fillStyle = rim;
    ctx.fillRect(ix, iy, iw, ih);
  }
  ctx.restore();

  // Thick black comic ink border
  ctx.strokeStyle = '#0a0a0a';
  ctx.lineWidth = 4.5;
  ctx.strokeRect(rx, ry, w, h);

  // Optional comic caption tag pinned at bottom-left
  if (caption) {
    ctx.font = '900 11px "Arial Black", Impact, system-ui, sans-serif';
    const textW = ctx.measureText(caption).width;
    const tagW = Math.min(w - 10, textW + 14);
    const tagH = 20;
    const tagX = rx + 6;
    const tagY = ry + h - tagH - 6;
    ctx.fillStyle = captionBg;
    ctx.fillRect(tagX, tagY, tagW, tagH);
    ctx.strokeStyle = '#0a0a0a';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(tagX, tagY, tagW, tagH);
    ctx.fillStyle = '#0a0a0a';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(caption, tagX + 7, tagY + tagH / 2 + 0.5, tagW - 12);
    ctx.textBaseline = 'alphabetic';
  }

  ctx.restore();
}
