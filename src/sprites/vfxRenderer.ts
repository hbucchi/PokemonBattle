import { ActiveAttack, GroundDecal } from '../arena/types';
import { MoveSizeTier } from '../data/moves';
import { drawPixelFxFrame, PixelFxId, preloadPixelFx } from './pixelfxPlayer';

const VFX_FRAME = 64;
const vfxCache = new Map<string, HTMLImageElement | 'loading' | 'missing'>();

function getVfxSheet(id: string): HTMLImageElement | null {
  const cached = vfxCache.get(id);
  if (cached instanceof HTMLImageElement) return cached.naturalWidth > 0 ? cached : null;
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

const ELEMENT_VFX_KEYS = [
  'fire',
  'water',
  'grass',
  'electric',
  'rock',
  'ice',
  'psychic',
  'poison',
  'wind',
  'normal',
] as const;

type ElementVfxKey = (typeof ELEMENT_VFX_KEYS)[number];

function resolveElementVfxKey(moveType: string, vfxStyle: string): ElementVfxKey {
  if (moveType === 'fire' || vfxStyle === 'fire' || vfxStyle === 'fire_blast') return 'fire';
  if (moveType === 'water' || vfxStyle === 'water') return 'water';
  if (moveType === 'grass' || moveType === 'bug' || vfxStyle === 'grass') return 'grass';
  if (moveType === 'electric' || vfxStyle === 'electric' || vfxStyle === 'thunder_sky') return 'electric';
  if (moveType === 'rock' || moveType === 'ground' || vfxStyle === 'rock') return 'rock';
  if (moveType === 'ice' || vfxStyle === 'ice') return 'ice';
  if (moveType === 'psychic' || moveType === 'fairy' || moveType === 'dragon' || vfxStyle === 'psychic') return 'psychic';
  if (moveType === 'poison' || moveType === 'ghost' || vfxStyle === 'poison' || vfxStyle === 'ghost') return 'poison';
  if (moveType === 'flying' || vfxStyle === 'wind') return 'wind';
  return 'normal';
}

function resolveOrbPixelFx(elem: ElementVfxKey): PixelFxId {
  switch (elem) {
    case 'fire':
      return 'fireball';
    case 'water':
      return 'water-orb';
    case 'electric':
      return 'ball-lightning';
    case 'ice':
      return 'ice-lance';
    case 'grass':
      return 'leaf-storm';
    case 'rock':
      return 'boulder';
    case 'psychic':
      return 'arcane-orb';
    case 'poison':
      return 'void-orb';
    default:
      return 'energy-disc';
  }
}

function resolveImpactPixelFx(elem: ElementVfxKey): PixelFxId {
  switch (elem) {
    case 'fire':
      return 'flame-pillar';
    case 'electric':
      return 'lightning-strike';
    case 'ice':
      return 'frost-nova';
    case 'rock':
      return 'quake';
    default:
      return 'plasma-explosion';
  }
}

export function preloadVfxSprites(types?: string[]): void {
  preloadPixelFx(types);
  getVfxSheet('vfx_fire');
  getVfxSheet('vfx_water');
  getVfxSheet('vfx_grass');
  getVfxSheet('vfx_psychic');
  for (const elem of ELEMENT_VFX_KEYS) {
    getVfxSheet(`vfx_orb_${elem}`);
    if (elem !== 'normal') {
      getVfxSheet(`vfx_drop_${elem}`);
    }
  }
}

const glowSpriteCache = new Map<string, HTMLCanvasElement>();

/**
 * Returns a pre-baked 64x64 radial glow canvas for (innerColor, outerColor),
 * avoiding per-frame ctx.createRadialGradient() allocations on the hot render path.
 */
export function getCachedGlowSprite(innerColor: string, outerColor: string): HTMLCanvasElement {
  const key = `${innerColor}|${outerColor}`;
  const cached = glowSpriteCache.get(key);
  if (cached) return cached;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const g = c.getContext('2d');
  if (g) {
    const grad = g.createRadialGradient(32, 32, 3, 32, 32, 32);
    grad.addColorStop(0, innerColor);
    grad.addColorStop(0.45, outerColor);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
  }
  glowSpriteCache.set(key, c);
  return c;
}

/**
 * Draws persistent, fading elemental ground decals (scorch marks, frost crystals,
 * cracked craters, electric burns, water ripples, spore rings) beneath fighters.
 */
export function drawGroundDecal(ctx: CanvasRenderingContext2D, d: GroundDecal): void {
  const alpha = Math.min(1, d.life / Math.max(0.4, d.maxLife * 0.45));
  ctx.save();
  ctx.translate(d.x, d.y);
  ctx.scale(1, 0.62); // Isometric arena floor perspective

  if (d.kind === 'scorch') {
    const glow = getCachedGlowSprite('rgba(15, 23, 42, 0.68)', 'rgba(124, 45, 18, 0.42)');
    ctx.globalAlpha = alpha * 0.8;
    ctx.drawImage(glow, -d.radius, -d.radius, d.radius * 2, d.radius * 2);
  } else if (d.kind === 'frost') {
    ctx.globalAlpha = alpha * 0.68;
    ctx.strokeStyle = '#bae6fd';
    ctx.lineWidth = 2.2;
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI * 2 * i) / 6 + (d.seed % 1);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * d.radius, Math.sin(a) * d.radius);
      ctx.stroke();
    }
  } else if (d.kind === 'electric') {
    ctx.globalAlpha = alpha * 0.62;
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 1.8;
    for (let i = 0; i < 5; i++) {
      const a = (Math.PI * 2 * i) / 5 + (d.seed % 1.5);
      const midR = d.radius * 0.52;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a + 0.25) * midR, Math.sin(a + 0.25) * midR);
      ctx.lineTo(Math.cos(a) * d.radius, Math.sin(a) * d.radius);
      ctx.stroke();
    }
  } else if (d.kind === 'water') {
    const progress = 1 - d.life / Math.max(0.01, d.maxLife);
    ctx.globalAlpha = alpha * 0.52;
    ctx.strokeStyle = '#7dd3fc';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, d.radius * (0.5 + progress * 0.65), 0, Math.PI * 2);
    ctx.stroke();
  } else if (d.kind === 'spore') {
    ctx.globalAlpha = alpha * 0.42;
    ctx.fillStyle = d.color;
    ctx.beginPath();
    ctx.arc(0, 0, d.radius * 0.78, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Crater impact cracks
    ctx.globalAlpha = alpha * 0.55;
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.78)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, d.radius * 0.62, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 5; i++) {
      const a = (Math.PI * 2 * i) / 5 + d.seed;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * d.radius * 0.35, Math.sin(a) * d.radius * 0.35);
      ctx.lineTo(Math.cos(a) * d.radius, Math.sin(a) * d.radius);
      ctx.stroke();
    }
  }

  ctx.restore();
}

/**
 * Draws a tapered additive glowing motion ribbon along a projectile's trail.
 */
function drawMotionRibbon(ctx: CanvasRenderingContext2D, a: ActiveAttack, alpha: number): void {
  const trail = a.trail;
  if (!trail || trail.length < 2) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  for (let i = 1; i < trail.length; i++) {
    const t = i / (trail.length - 1);
    const p0 = trail[i - 1];
    const p1 = trail[i];
    ctx.globalAlpha = alpha * t * 0.55;
    ctx.strokeStyle = a.move.color;
    ctx.lineWidth = Math.max(2, a.radius * 0.95 * t);
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.stroke();

    ctx.globalAlpha = alpha * t * 0.45;
    ctx.strokeStyle = a.move.coreColor;
    ctx.lineWidth = Math.max(1, a.radius * 0.42 * t);
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Renders the neon purple-cyan Psychic Teleport Warp Star (Frame 3 of vfx_psychic.png)
 */
export function drawTeleportWarpEffect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  progress: number,
): void {
  const sheet = getVfxSheet('vfx_psychic');
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(progress * Math.PI * 1.5);
  if (sheet) {
    const sz = 28 + progress * 46;
    ctx.globalAlpha = 0.45 + progress * 0.55;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(sheet, 3 * VFX_FRAME, 0, VFX_FRAME, VFX_FRAME, -sz / 2, -sz / 2, sz, sz);
  } else {
    ctx.strokeStyle = '#e879f9';
    ctx.lineWidth = 3;
    ctx.globalAlpha = 0.35 + progress * 0.65;
    ctx.beginPath();
    ctx.arc(0, 0, 34 * (1 - progress * 0.65), 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function tierScale(tier: MoveSizeTier): number {
  switch (tier) {
    case 'small':
      return 0.68;
    case 'medium':
      return 0.84;
    case 'large':
      return 1.04;
    case 'huge':
      return 1.24;
  }
}

export function drawAttackEffect(ctx: CanvasRenderingContext2D, a: ActiveAttack): void {
  ctx.save();
  const alpha = Math.max(0.28, 1 - (a.elapsed / a.duration) * 0.62);
  const pScale = a.powerScale ?? 1.0;
  const scale = tierScale(a.move.sizeTier) * pScale;

  // Sky-Drop & Area Eruption: geometric diamond danger zone -> starburst impact!
  if (a.pattern === 'sky_drop' || a.pattern === 'area_eruption') {
    drawSkyDropEffect(ctx, a);
    ctx.restore();
    return;
  }

  // Elemental orb patterns (including guided_barrage & spiral_vortex): type-matched orb sprites + ribbon!
  if (
    a.pattern === 'single_blast' ||
    a.pattern === 'cross4' ||
    a.pattern === 'cone_horiz' ||
    a.pattern === 'homing_30' ||
    a.pattern === 'guided_barrage' ||
    a.pattern === 'spiral_vortex' ||
    a.pattern === 'twin_helix' ||
    a.pattern === 'nova_ring'
  ) {
    drawMotionRibbon(ctx, a, alpha);
    drawElementalOrbEffect(ctx, a, alpha, scale);
    ctx.restore();
    return;
  }

  if (a.move.archetype === 'cone') {
    drawConeEffect(ctx, a, alpha, scale);
    ctx.restore();
    return;
  }

  if (a.move.archetype === 'beam') {
    drawBeamEffect(ctx, a, alpha, scale);
    ctx.restore();
    return;
  }

  if (a.move.archetype === 'projectile') {
    drawMotionRibbon(ctx, a, alpha);
    drawBlastEffect(ctx, a, alpha, scale);
    ctx.restore();
    return;
  }

  if (a.move.archetype === 'aoe') {
    drawAoeEffect(ctx, a, alpha, scale);
    ctx.restore();
    return;
  }

  // Physical (Touch): melee / dash — differentiated by vfxStyle (claw, fang, fist, etc.)
  drawPhysicalEffect(ctx, a, alpha, scale);
  ctx.restore();
}

function drawElementalOrbEffect(
  ctx: CanvasRenderingContext2D,
  a: ActiveAttack,
  alpha: number,
  _scale: number,
): void {
  const elem = resolveElementVfxKey(a.move.type, a.move.vfxStyle);
  const cMult = a.chargeMult ?? 1.0;
  const pScale = a.powerScale ?? 1.0;
  const chargeVisualScale = cMult > 1.02 ? 1 + (cMult - 1) * 0.72 : cMult < 0.92 ? 0.88 : 1;
  // Scale visibly with Pokémon power tier + charge level!
  const sz = Math.max(18, Math.min(62, a.radius * 2.45 * chargeVisualScale * (0.85 + pScale * 0.15)));

  // Soft additive elemental bloom behind projectile (cached glow sprite, zero per-frame gradient!)
  const glow = getCachedGlowSprite(a.move.coreColor, a.move.color);
  const glowR = sz * 0.78;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = Math.min(0.85, alpha * 0.62);
  ctx.drawImage(glow, a.x - glowR, a.y - glowR, glowR * 2, glowR * 2);
  ctx.restore();

  // Preferred: real multi-frame animated PixelFX power attack sprite sheet!
  const fxId = resolveOrbPixelFx(elem);
  const travelAngle =
    Math.hypot(a.vx, a.vy) > 5 ? Math.atan2(a.vy, a.vx) : Math.atan2(a.dirY, a.dirX);
  const fxScale = Math.max(0.55, Math.min(1.35, (sz / 44) * 0.82));
  const drawn = drawPixelFxFrame(ctx, fxId, a.x, a.y, a.elapsed, {
    angle: fxId === 'fireball' || fxId === 'ice-lance' ? travelAngle : a.elapsed * 3.5,
    scale: fxScale,
    alpha: Math.min(1, alpha + 0.22),
    loop: true,
    speedMult: 0.78,
  });
  if (drawn) return;

  // Fallback: static elemental orb sprite
  const img = getVfxSheet(`vfx_orb_${elem}`);
  ctx.save();
  ctx.translate(a.x, a.y);
  ctx.globalAlpha = Math.min(1, alpha + 0.2);
  ctx.rotate(a.elapsed * (elem === 'fire' ? 5 : 10.5));
  if (img) {
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, -sz / 2, -sz / 2, sz, sz);
  } else {
    ctx.fillStyle = a.move.color;
    ctx.beginPath();
    ctx.arc(0, 0, sz * 0.38, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawSkyDropEffect(ctx: CanvasRenderingContext2D, a: ActiveAttack): void {
  const delay = a.skyFallDelay ?? 1.45;
  const r = Math.max(22, Math.min(72, a.radius));
  const elem = resolveElementVfxKey(a.move.type, a.move.vfxStyle);
  const dropImg = getVfxSheet(`vfx_drop_${elem}`);

  ctx.save();
  ctx.translate(a.x, a.y);

  if (a.elapsed < delay) {
    // Phase 1: Pulsing geometric diamond danger zone (zero circles!)
    const p = a.elapsed / delay;
    const pulse = 0.55 + 0.45 * Math.sin(a.elapsed * (6 + p * 18));
    const drawDiamond = (radX: number, radY: number) => {
      ctx.beginPath();
      ctx.moveTo(0, -radY);
      ctx.lineTo(radX, 0);
      ctx.lineTo(0, radY);
      ctx.lineTo(-radX, 0);
      ctx.closePath();
    };

    ctx.fillStyle = a.move.color;
    ctx.globalAlpha = 0.16 + p * 0.22 * pulse;
    drawDiamond(r * 1.05, r * 0.68);
    ctx.fill();

    // Outer glowing diamond border
    ctx.globalAlpha = 0.7 + 0.3 * pulse;
    ctx.strokeStyle = p > 0.72 ? '#ef4444' : a.move.coreColor;
    ctx.lineWidth = 2.5;
    ctx.setLineDash([7, 5]);
    drawDiamond(r * 1.05, r * 0.68);
    ctx.stroke();
    ctx.setLineDash([]);

    // Shrinking inner lock-on diamond approaching impact
    const innerScale = Math.max(0.14, 1 - p);
    ctx.strokeStyle = a.move.color;
    ctx.lineWidth = 2;
    ctx.globalAlpha = 0.9;
    drawDiamond(r * innerScale, r * 0.66 * innerScale);
    ctx.stroke();

    // In the final 0.32s before impact, show the falling object plunging rapidly from the sky!
    if (p > 0.84) {
      const fallT = (p - 0.84) / 0.16;
      const dropY = -(1 - fallT) * 240;
      ctx.globalAlpha = 1;
      if (dropImg) {
        const aspect = dropImg.naturalWidth / Math.max(1, dropImg.naturalHeight);
        const dh = r * 1.9;
        const dw = dh * aspect;
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(dropImg, -dw / 2, dropY - dh + 10, dw, dh);
      }
    }
  } else {
    // Phase 2: Full animated PixelFX elemental ground eruption / lightning strike!
    const postElapsed = a.elapsed - delay;
    const postT = Math.min(1, postElapsed / Math.max(0.1, a.duration - delay));
    const fade = 1 - postT;
    const impactFx = resolveImpactPixelFx(elem);
    const fxDrawn = drawPixelFxFrame(ctx, impactFx, 0, 0, postElapsed, {
      scale: Math.max(0.9, Math.min(1.85, r / 34)),
      alpha: Math.min(1, fade * 1.35),
      loop: false,
      speedMult: 0.82,
    });

    if (!fxDrawn) {
      const spikes = 10;
      const outerR = r * (0.85 + postT * 0.55);
      const innerR = outerR * 0.48;

      ctx.globalAlpha = fade * 0.82;
      ctx.fillStyle = a.move.coreColor;
      ctx.strokeStyle = a.move.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let i = 0; i < spikes * 2; i++) {
        const ang = (Math.PI * i) / spikes + postT * 0.6;
        const rad = i % 2 === 0 ? outerR : innerR;
        const px = Math.cos(ang) * rad;
        const py = Math.sin(ang) * rad * 0.68;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      if (dropImg) {
        const aspect = dropImg.naturalWidth / Math.max(1, dropImg.naturalHeight);
        const dh = r * 1.95 * (1 - postT * 0.15);
        const dw = dh * aspect;
        ctx.globalAlpha = fade;
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(dropImg, -dw / 2, -dh + 14, dw, dh);
      }
    }
  }

  ctx.restore();
}

function drawPhysicalEffect(ctx: CanvasRenderingContext2D, a: ActiveAttack, alpha: number, scale: number): void {
  const angle = Math.atan2(a.dirY, a.dirX);
  // Animated PixelFX claw-swipe for melee claw/slash hits!
  if (a.move.vfxStyle === 'claw' || a.move.archetype === 'melee') {
    const drawn = drawPixelFxFrame(ctx, 'claw-swipe', a.x, a.y, a.elapsed, {
      angle,
      scale: Math.max(0.75, Math.min(1.4, scale * 0.95)),
      alpha: Math.min(1, alpha + 0.15),
      loop: false,
      speedMult: 0.95,
      additive: true,
    });
    if (drawn && a.move.vfxStyle === 'claw') return;
  }

  ctx.globalAlpha = alpha;
  ctx.translate(a.x, a.y);
  ctx.rotate(angle);

  if (a.move.vfxStyle === 'claw') {
    // 3 sharp parallel claw slash marks
    ctx.lineCap = 'round';
    for (const offset of [-10, 0, 10]) {
      ctx.strokeStyle = a.move.color;
      ctx.lineWidth = 4 * scale;
      ctx.beginPath();
      ctx.arc(0, offset * scale * 0.65, a.move.radius * 0.85, -0.75, 0.75);
      ctx.stroke();
      ctx.strokeStyle = a.move.coreColor;
      ctx.lineWidth = 1.6 * scale;
      ctx.beginPath();
      ctx.arc(0, offset * scale * 0.65, a.move.radius * 0.85, -0.55, 0.55);
      ctx.stroke();
    }
  } else if (a.move.vfxStyle === 'fang') {
    // Snapping upper & lower pixel fangs
    const biteGap = Math.max(2, (1 - a.elapsed / a.duration) * 14 * scale);
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = a.move.color;
    ctx.lineWidth = 2;
    for (const dir of [-1, 1]) {
      for (const fx of [-10, 0, 10]) {
        ctx.beginPath();
        ctx.moveTo(fx * scale - 4, dir * (biteGap + 10));
        ctx.lineTo(fx * scale, dir * biteGap);
        ctx.lineTo(fx * scale + 4, dir * (biteGap + 10));
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }
  } else if (a.move.vfxStyle === 'fist') {
    // Elemental fist / kick shock-ring burst
    const rad = a.move.radius * (0.65 + (a.elapsed / a.duration) * 0.55);
    ctx.strokeStyle = a.move.color;
    ctx.lineWidth = 5 * scale;
    ctx.beginPath();
    ctx.arc(0, 0, rad, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = a.move.coreColor;
    ctx.globalAlpha = alpha * 0.35;
    ctx.beginPath();
    ctx.arc(0, 0, rad * 0.7, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Heavy crescent dash/impact arc
    ctx.strokeStyle = a.move.color;
    ctx.lineWidth = 6 * scale;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, a.move.radius * 0.9, -0.95, 0.95);
    ctx.stroke();
  }
}

function drawBlastEffect(ctx: CanvasRenderingContext2D, a: ActiveAttack, alpha: number, scale: number): void {
  const angle = Math.atan2(a.dirY, a.dirX);
  ctx.globalAlpha = alpha;

  // HUGE Fire Blast: rotating 5-point fiery star (大) + flame sprites!
  if (a.move.vfxStyle === 'fire_blast') {
    const sheet = getVfxSheet('vfx_fire');
    const r = a.move.radius * 1.45;
    ctx.save();
    ctx.translate(a.x, a.y);
    ctx.rotate(a.elapsed * 9);
    // Glowing fiery core star
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    for (let i = 0; i < 5; i++) {
      const ang = (Math.PI * 2 * i) / 5;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r);
      ctx.stroke();
    }
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 3.5;
    for (let i = 0; i < 5; i++) {
      const ang = (Math.PI * 2 * i) / 5;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(ang) * r * 0.85, Math.sin(ang) * r * 0.85);
      ctx.stroke();
    }
    if (sheet) {
      const frame = Math.floor(a.elapsed * 18) % 3;
      const sz = r * 2.1;
      ctx.drawImage(sheet, frame * VFX_FRAME, 0, VFX_FRAME, VFX_FRAME, -sz / 2, -sz / 2, sz, sz);
    }
    ctx.restore();
    return;
  }

  const vfxId =
    a.move.type === 'fire'
      ? 'vfx_fire'
      : a.move.type === 'water' || a.move.type === 'ice'
        ? 'vfx_water'
        : a.move.type === 'grass'
          ? 'vfx_grass'
          : null;
  const sheet = vfxId ? getVfxSheet(vfxId) : null;

  if (sheet) {
    const frame = Math.floor(a.elapsed * 16) % 3;
    const size = a.move.radius * 2.8 * (0.85 + scale * 0.25);
    ctx.translate(a.x, a.y);
    ctx.rotate(a.move.type === 'grass' ? a.elapsed * 14 : angle);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(sheet, frame * VFX_FRAME, 0, VFX_FRAME, VFX_FRAME, -size / 2, -size / 2, size, size);
    return;
  }

  if (a.move.type === 'electric') {
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 3 * scale;
    ctx.beginPath();
    for (let s = -1; s <= 1; s++) {
      const ox = Math.cos(angle) * s * 11 * scale + (Math.random() - 0.5) * 7;
      const oy = Math.sin(angle) * s * 11 * scale + (Math.random() - 0.5) * 7;
      if (s === -1) ctx.moveTo(a.x + ox, a.y + oy);
      else ctx.lineTo(a.x + ox, a.y + oy);
    }
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(a.x, a.y, 4.5 * scale, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  if (a.move.vfxStyle === 'psychic') {
    const pSheet = getVfxSheet('vfx_psychic');
    if (pSheet) {
      const pulse = 1 + Math.sin(a.elapsed * 26) * 0.12;
      const sz = a.move.radius * 3.1 * (0.85 + scale * 0.25) * pulse;
      ctx.save();
      ctx.translate(a.x, a.y);
      ctx.rotate(angle);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(pSheet, 0, 0, VFX_FRAME, VFX_FRAME, -sz / 2, -sz / 2, sz, sz);
      ctx.restore();
      return;
    }
  }

  if (a.move.vfxStyle === 'ghost' || a.move.vfxStyle === 'psychic') {
    ctx.strokeStyle = a.move.color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(a.x, a.y, a.move.radius * (1.2 + Math.sin(a.elapsed * 24) * 0.15), 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = a.move.color;
    ctx.beginPath();
    ctx.arc(a.x, a.y, a.move.radius * 0.85, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = a.move.coreColor;
    ctx.beginPath();
    ctx.arc(a.x, a.y, a.move.radius * 0.42, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  // ROCK: Rotating faceted pixel boulder
  if (a.move.vfxStyle === 'rock') {
    ctx.save();
    ctx.translate(a.x, a.y);
    ctx.rotate(a.elapsed * 10);
    ctx.fillStyle = '#78716c';
    ctx.strokeStyle = '#292524';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let i = 0; i < 7; i++) {
      const ang = (i / 7) * Math.PI * 2;
      const rr = a.move.radius * (i % 2 === 0 ? 1.1 : 0.82);
      const px = Math.cos(ang) * rr;
      const py = Math.sin(ang) * rr;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#d6d3d1';
    ctx.beginPath();
    ctx.arc(-a.move.radius * 0.25, -a.move.radius * 0.25, a.move.radius * 0.28, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  // POISON: Sharp venomous barb + toxic droplets
  if (a.move.vfxStyle === 'poison') {
    ctx.save();
    ctx.translate(a.x, a.y);
    ctx.rotate(angle);
    ctx.fillStyle = '#9333ea';
    ctx.strokeStyle = '#3b0764';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(a.move.radius * 1.4, 0);
    ctx.lineTo(-a.move.radius, -a.move.radius * 0.55);
    ctx.lineTo(-a.move.radius * 0.6, 0);
    ctx.lineTo(-a.move.radius, a.move.radius * 0.55);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    return;
  }

  // Default blast
  ctx.fillStyle = a.move.color;
  ctx.beginPath();
  ctx.arc(a.x, a.y, a.move.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = a.move.coreColor;
  ctx.beginPath();
  ctx.arc(a.x, a.y, a.move.radius * 0.52, 0, Math.PI * 2);
  ctx.fill();
}

/**
 * Front Cone Area Attack (e.g., Flamethrower cone of fire, Gust wind fan, Acid spray, Bubble cone)
 */
function drawConeEffect(ctx: CanvasRenderingContext2D, a: ActiveAttack, alpha: number, scale: number): void {
  const angle = Math.atan2(a.dirY, a.dirX);
  const halfAngle = a.move.coneAngle ?? 0.45;
  const grow = Math.min(1, a.elapsed / 0.36);
  const len = (a.radius || a.move.range) * grow;

  // Translucent elemental cone wedge growing outward from Pokémon
  ctx.save();
  ctx.globalAlpha = alpha * 0.28;
  ctx.fillStyle = a.move.color;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.arc(a.x, a.y, len, angle - halfAngle, angle + halfAngle);
  ctx.closePath();
  ctx.fill();

  ctx.globalAlpha = alpha * 0.55;
  ctx.strokeStyle = a.move.coreColor;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(a.x, a.y, len, angle - halfAngle, angle + halfAngle);
  ctx.stroke();
  ctx.restore();

  // Animated PixelFX cone stream clipped strictly to current outward extension (never pops in!)
  const coneFx: PixelFxId =
    a.move.type === 'fire'
      ? 'flamethrower'
      : a.move.type === 'ice'
        ? 'frost-breath'
        : a.move.type === 'water'
          ? 'water-jet'
          : 'leaf-storm';
  ctx.save();
  ctx.translate(a.x, a.y);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.arc(0, 0, len + 8, -halfAngle - 0.12, halfAngle + 0.12);
  ctx.closePath();
  ctx.clip();
  drawPixelFxFrame(ctx, coneFx, 14, 0, a.elapsed, {
    angle: 0,
    scale: Math.max(0.85, Math.min(1.65, ((a.radius || a.move.range) / 120) * scale)),
    alpha: Math.min(1, alpha + 0.18),
    loop: true,
    speedMult: 0.78,
    additive: coneFx === 'flamethrower' || coneFx === 'frost-breath',
  });
  ctx.restore();

  const vfxId =
    a.move.type === 'fire'
      ? 'vfx_fire'
      : a.move.type === 'water' || a.move.type === 'ice'
        ? 'vfx_water'
        : a.move.type === 'grass'
          ? 'vfx_grass'
          : null;
  const sheet = vfxId ? getVfxSheet(vfxId) : null;

  if (sheet) {
    // Fan multiple rows of animated elemental sprites outward across the cone!
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = alpha;
    const rows = a.move.sizeTier === 'huge' ? 5 : a.move.sizeTier === 'large' ? 4 : 3;
    const scroll = (a.elapsed * 220) % 34;

    for (let r = 0; r < rows; r++) {
      const dist = Math.min(len, 22 + r * (len / rows) + scroll * 0.45);
      const t = dist / Math.max(1, len);
      const fanCount = 1 + r;
      for (let j = 0; j < fanCount; j++) {
        const frac = fanCount === 1 ? 0 : (j / (fanCount - 1)) * 2 - 1;
        const rayAngle = angle + frac * halfAngle * 0.82;
        const px = a.x + Math.cos(rayAngle) * dist;
        const py = a.y + Math.sin(rayAngle) * dist;
        const frame = (Math.floor(a.elapsed * 18) + r + j) % 3;
        const sz = (24 + t * 22) * (0.75 + scale * 0.25);

        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(rayAngle);
        ctx.drawImage(sheet, frame * VFX_FRAME, 0, VFX_FRAME, VFX_FRAME, -sz / 2, -sz / 2, sz, sz);
        ctx.restore();
      }
    }
    return;
  }

  // Wind / Acid / Normal cone arcs sweeping outward
  ctx.globalAlpha = alpha * 0.9;
  for (let i = 1; i <= 4; i++) {
    const dist = ((a.elapsed * 320 + i * (len / 4)) % Math.max(20, len));
    ctx.strokeStyle = i % 2 === 0 ? a.move.coreColor : a.move.color;
    ctx.lineWidth = (3 + i) * scale * 0.7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(a.x, a.y, dist, angle - halfAngle * 0.9, angle + halfAngle * 0.9);
    ctx.stroke();
  }
}

function drawBeamEffect(ctx: CanvasRenderingContext2D, a: ActiveAttack, alpha: number, scale: number): void {
  const angle = Math.atan2(a.dirY, a.dirX);
  // Kamehameha-style progressive travel from caster toward opponent over 0.48s (never pops in!)
  const grow = Math.min(1, a.elapsed / 0.48);
  const fullLen = a.length || a.move.range;
  const len = fullLen * grow;
  const endX = a.x + a.dirX * len;
  const endY = a.y + a.dirY * len;
  const pulse = 0.88 + 0.18 * Math.sin(a.elapsed * 28);
  const originR = (16 + 7 * pulse) * scale;
  const tipR = (14 + 6 * pulse) * scale;

  // 1. Origin Kamehameha charge sphere right at the casting Pokémon
  const originGlow = getCachedGlowSprite('#ffffff', a.move.color);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = Math.min(1, alpha * 0.9);
  ctx.drawImage(originGlow, a.x - originR * 1.4, a.y - originR * 1.4, originR * 2.8, originR * 2.8);

  // 2. Clipped animated PixelFX beam overlay — strictly clipped to current travelling length `len`!
  const beamFx: PixelFxId =
    a.move.type === 'electric'
      ? 'chain-lightning'
      : a.move.type === 'water' || a.move.type === 'ice'
        ? 'water-jet'
        : a.move.type === 'fire'
          ? 'flamethrower'
          : 'arcane-beam';
  ctx.save();
  ctx.translate(a.x, a.y);
  ctx.rotate(angle);
  const clipH = Math.max(44, (a.radius || 22) * 2.4 * scale);
  ctx.beginPath();
  ctx.rect(0, -clipH, Math.max(8, len + 10), clipH * 2);
  ctx.clip();
  drawPixelFxFrame(ctx, beamFx, 10, 0, a.elapsed, {
    angle: 0,
    scale: Math.max(1.0, Math.min(2.1, (fullLen / 145) * scale)),
    alpha: Math.min(1, alpha + 0.15),
    loop: true,
    speedMult: 0.78,
    additive: true,
  });
  ctx.restore();

  // 3. Travelling Kamehameha wavefront head at (endX, endY) so the leading edge is unmistakably clear!
  if (len > 12) {
    ctx.drawImage(originGlow, endX - tipR * 1.5, endY - tipR * 1.5, tipR * 3, tipR * 3);
    ctx.fillStyle = '#ffffff';
    ctx.globalAlpha = Math.min(1, alpha * 0.92);
    ctx.beginPath();
    ctx.arc(endX, endY, tipR * 0.45, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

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
        ctx.lineTo(a.x + a.dirX * (len * t) + perpX * offset, a.y + a.dirY * (len * t) + perpY * offset);
      }
      ctx.lineTo(endX, endY);
      ctx.stroke();
    };

    ctx.globalAlpha = alpha * 0.45;
    drawBolt('#facc15', 9 * scale, 11, 12);
    ctx.globalAlpha = alpha;
    drawBolt('#fde047', 4 * scale, 10, 14);
    drawBolt('#ffffff', 2, 7, 14);
    ctx.globalAlpha = alpha * 0.75;
    drawBolt('#fef08a', 1.8, 16, 10);
    return;
  }

  // PSYCHIC BEAM (Psybeam): Prismatic rainbow-violet wavy beam + generated sprite segments!
  if (a.move.vfxStyle === 'psychic') {
    const pSheet = getVfxSheet('vfx_psychic');
    const perpX = -a.dirY;
    const perpY = a.dirX;
    const prismColors = ['#e879f9', '#38bdf8', '#fde047', '#c084fc'];
    const phase = a.elapsed * 24;

    for (let layer = 0; layer < 3; layer++) {
      ctx.save();
      ctx.globalAlpha = alpha * (layer === 0 ? 0.45 : 0.9);
      ctx.strokeStyle = prismColors[(layer + Math.floor(a.elapsed * 12)) % prismColors.length];
      ctx.lineWidth = (layer === 0 ? 13 : layer === 1 ? 6 : 2.8) * scale;
      ctx.lineCap = 'round';
      ctx.beginPath();
      const steps = 20;
      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        const wave = Math.sin(t * Math.PI * 5 - phase + layer * 1.1) * (8 * scale);
        const px = a.x + a.dirX * (len * t) + perpX * wave;
        const py = a.y + a.dirY * (len * t) + perpY * wave;
        if (s === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.restore();
    }

    if (pSheet && len > 20) {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.imageSmoothingEnabled = false;
      const segSize = 46 * scale;
      const count = Math.max(1, Math.ceil(len / (segSize * 0.72)));
      for (let i = 0; i < count; i++) {
        const d = Math.min(len - 8, (i + 0.5) * (len / count));
        const sx = a.x + a.dirX * d;
        const sy = a.y + a.dirY * d;
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(angle);
        ctx.drawImage(pSheet, 1 * VFX_FRAME, 0, VFX_FRAME, VFX_FRAME, -segSize / 2, -segSize / 2, segSize, segSize);
        ctx.restore();
      }
      ctx.restore();
    }
    return;
  }

  // HUGE HYPER BEAM: Pulsing mega-beam with expanding rings along shaft
  if (a.move.vfxStyle === 'hyper') {
    const pulse = 1 + Math.sin(a.elapsed * 42) * 0.16;
    ctx.lineCap = 'round';
    ctx.globalAlpha = alpha * 0.42;
    ctx.strokeStyle = a.move.color;
    ctx.lineWidth = a.move.radius * 1.65 * pulse;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(endX, endY);
    ctx.stroke();

    ctx.globalAlpha = alpha;
    ctx.strokeStyle = a.move.coreColor;
    ctx.lineWidth = a.move.radius * 0.72 * pulse;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(endX, endY);
    ctx.stroke();

    // Traveling shock rings perpendicular to beam
    const ringCount = a.move.sizeTier === 'huge' ? 6 : 4;
    const scroll = (a.elapsed * 260) % (len / ringCount || 40);
    for (let i = 0; i < ringCount; i++) {
      const d = Math.min(len, i * (len / ringCount) + scroll);
      const rx = a.x + a.dirX * d;
      const ry = a.y + a.dirY * d;
      ctx.save();
      ctx.translate(rx, ry);
      ctx.rotate(angle);
      ctx.strokeStyle = a.move.coreColor;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(0, 0, 5, a.move.radius * 0.95 * pulse, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    return;
  }

  // FIRE / WATER / ICE / GRASS: Overlapping animated elemental sprite stream scaled by sizeTier!
  const vfxId =
    a.move.type === 'fire'
      ? 'vfx_fire'
      : a.move.type === 'water' || a.move.type === 'ice'
        ? 'vfx_water'
        : a.move.type === 'grass'
          ? 'vfx_grass'
          : null;
  const sheet = vfxId ? getVfxSheet(vfxId) : null;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.globalAlpha = alpha * 0.35;
  ctx.strokeStyle = a.move.color;
  ctx.lineWidth = a.move.radius * 1.15;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(endX, endY);
  ctx.stroke();

  ctx.globalAlpha = alpha * 0.7;
  ctx.strokeStyle = a.move.coreColor;
  ctx.lineWidth = a.move.radius * 0.42;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(endX, endY);
  ctx.stroke();
  ctx.restore();

  if (sheet) {
    const step = a.move.type === 'grass' ? 26 : 22;
    const count = Math.max(2, Math.floor(len / step));
    const scroll = (a.elapsed * 260) % step;
    const perpX = -a.dirY;
    const perpY = a.dirX;

    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = alpha;

    for (let i = 0; i <= count; i++) {
      const dist = Math.min(len, i * step + scroll);
      const t = dist / Math.max(1, len);
      const wave = Math.sin(a.elapsed * 26 + i * 1.5) * 4;
      const px = a.x + a.dirX * dist + perpX * wave;
      const py = a.y + a.dirY * dist + perpY * wave;
      const frame = (Math.floor(a.elapsed * 18) + i) % 3;
      const size = (26 + t * 18) * (0.78 + scale * 0.32);

      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(a.move.type === 'grass' ? angle + a.elapsed * 12 + i : angle);
      ctx.drawImage(sheet, frame * VFX_FRAME, 0, VFX_FRAME, VFX_FRAME, -size / 2, -size / 2, size, size);
      ctx.restore();
    }
  }
}

function drawAoeEffect(ctx: CanvasRenderingContext2D, a: ActiveAttack, alpha: number, scale: number): void {
  const progress = Math.min(1, a.elapsed / (a.duration * 0.72));
  const rad = a.move.radius * progress;

  // HUGE THUNDER: Sky-to-ground vertical lightning strike + expanding electric ring!
  if (a.move.vfxStyle === 'thunder_sky') {
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.moveTo(a.x + (Math.random() - 0.5) * 16, a.y - 240);
    ctx.lineTo(a.x + (Math.random() - 0.5) * 20, a.y - 120);
    ctx.lineTo(a.x, a.y);
    ctx.stroke();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y - 240);
    ctx.lineTo(a.x + (Math.random() - 0.5) * 12, a.y - 120);
    ctx.lineTo(a.x, a.y);
    ctx.stroke();
  }

  // HUGE EXPLOSION / SELF-DESTRUCT: Blinding white-orange dome!
  if (a.move.vfxStyle === 'explosion') {
    ctx.globalAlpha = alpha * 0.55;
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.arc(a.x, a.y, rad, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = alpha * 0.8;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(a.x, a.y, rad * 0.62, 0, Math.PI * 2);
    ctx.fill();
  }

  // EARTHQUAKE / FISSURE: Radiating jagged ground cracks!
  if (a.move.vfxStyle === 'rock') {
    ctx.save();
    ctx.globalAlpha = alpha * 0.92;
    ctx.strokeStyle = '#451a03';
    ctx.lineWidth = 4 * scale;
    for (let i = 0; i < 6; i++) {
      const baseAng = (Math.PI * 2 * i) / 6 + 0.25;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      for (let s = 1; s <= 4; s++) {
        const d = (rad * s) / 4;
        const jag = baseAng + (s % 2 === 0 ? 0.14 : -0.14);
        ctx.lineTo(a.x + Math.cos(jag) * d, a.y + Math.sin(jag) * d);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  // BLIZZARD / ICE AOE: Whirling 6-point hexagonal ice crystals!
  if (a.move.vfxStyle === 'ice') {
    ctx.save();
    ctx.globalAlpha = alpha;
    const count = 8;
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + a.elapsed * 4.5;
      const cx = a.x + Math.cos(ang) * rad * 0.82;
      const cy = a.y + Math.sin(ang) * rad * 0.82;
      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 2.5;
      for (let k = 0; k < 3; k++) {
        const a2 = ang + (Math.PI * k) / 3;
        ctx.beginPath();
        ctx.moveTo(cx - Math.cos(a2) * 11, cy - Math.sin(a2) * 11);
        ctx.lineTo(cx + Math.cos(a2) * 11, cy + Math.sin(a2) * 11);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // PSYCHIC / TELEPORT AoE: Concentric neon telekinetic shockwave (Frame 2) + Teleport warp star (Frame 3)!
  if (a.move.vfxStyle === 'psychic') {
    const pSheet = getVfxSheet('vfx_psychic');
    if (pSheet) {
      ctx.save();
      ctx.translate(a.x, a.y);
      ctx.globalAlpha = alpha;
      ctx.imageSmoothingEnabled = false;

      // Rotating expanding concentric psychic shockwave ring
      ctx.save();
      ctx.rotate(a.elapsed * 3.5);
      const ringSize = Math.max(24, rad * 2.25);
      ctx.drawImage(
        pSheet,
        2 * VFX_FRAME,
        0,
        VFX_FRAME,
        VFX_FRAME,
        -ringSize / 2,
        -ringSize / 2,
        ringSize,
        ringSize,
      );
      ctx.restore();

      // Central neon purple-cyan warp star burst (extra bright for Teleport!)
      ctx.save();
      ctx.rotate(-a.elapsed * 7);
      const starSize = Math.max(20, rad * (a.move.id === 'teleport' ? 1.55 : 1.05));
      ctx.globalAlpha = alpha * (a.move.id === 'teleport' ? 0.95 : 0.65);
      ctx.drawImage(
        pSheet,
        3 * VFX_FRAME,
        0,
        VFX_FRAME,
        VFX_FRAME,
        -starSize / 2,
        -starSize / 2,
        starSize,
        starSize,
      );
      ctx.restore();
      ctx.restore();
      return;
    }
  }

  // Radiating starburst shockwave (no plain circles around Pokémon!)
  const spikes = a.move.sizeTier === 'huge' ? 14 : a.move.sizeTier === 'large' ? 12 : 10;
  const drawStarburst = (outerR: number, innerRatio: number, rotOffset: number) => {
    ctx.beginPath();
    for (let i = 0; i < spikes * 2; i++) {
      const ang = (Math.PI * i) / spikes + rotOffset;
      const rr = i % 2 === 0 ? outerR : outerR * innerRatio;
      const px = a.x + Math.cos(ang) * rr;
      const py = a.y + Math.sin(ang) * rr;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  };

  ctx.globalAlpha = alpha * 0.85;
  ctx.strokeStyle = a.move.color;
  ctx.lineWidth = 4.5 * scale;
  drawStarburst(rad, 0.74, a.elapsed * 2.8);
  ctx.stroke();

  if (a.move.sizeTier === 'huge' || a.move.sizeTier === 'large') {
    ctx.globalAlpha = alpha * 0.6;
    ctx.strokeStyle = a.move.coreColor;
    ctx.lineWidth = 2.6 * scale;
    drawStarburst(rad * 0.72, 0.65, -a.elapsed * 3.6);
    ctx.stroke();
  }

  ctx.fillStyle = a.move.coreColor;
  ctx.globalAlpha = alpha * 0.16;
  drawStarburst(rad * 0.92, 0.72, a.elapsed * 2.8);
  ctx.fill();

  // Ring of elemental pixel-art sprites around AoE perimeter
  const vfxId =
    a.move.type === 'fire'
      ? 'vfx_fire'
      : a.move.type === 'water' || a.move.type === 'ice'
        ? 'vfx_water'
        : a.move.type === 'grass'
          ? 'vfx_grass'
          : null;
  const sheet = vfxId ? getVfxSheet(vfxId) : null;
  if (sheet) {
    ctx.globalAlpha = alpha;
    const count = a.move.sizeTier === 'huge' ? 10 : a.move.sizeTier === 'large' ? 8 : 6;
    const frame = Math.floor(a.elapsed * 16) % 3;
    const sz = Math.round(28 * scale);
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + a.elapsed * 5;
      const sx = a.x + Math.cos(ang) * rad;
      const sy = a.y + Math.sin(ang) * rad;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(ang);
      ctx.drawImage(sheet, frame * VFX_FRAME, 0, VFX_FRAME, VFX_FRAME, -sz / 2, -sz / 2, sz, sz);
      ctx.restore();
    }
  }
}
