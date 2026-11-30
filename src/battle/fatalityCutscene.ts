import { PokemonSpecies } from '../data/pokemon';
import { TYPE_COLORS } from '../data/types';
import { drawPokemonSprite } from '../sprites/spriteRenderer';

export type FatalityVariant =
  | 'fire_inferno'
  | 'psychic_crush'
  | 'dash_shred'
  | 'razor_storm'
  | 'hydro_obliterate';

export const SCREAM_EMOTIONS = [
  'pain',
  'desperate',
  'afraid',
  'resolute',
  'burning',
  'shocked',
  'exhausted',
  'pleading',
] as const;

export const ALL_SCREAM_IDS: string[] = [
  ...SCREAM_EMOTIONS.map((e) => `scream_male_${e}`),
  ...SCREAM_EMOTIONS.map((e) => `scream_female_${e}`),
];

export function pickRandomScreamForGender(gender: 'male' | 'female'): string {
  const emotion = SCREAM_EMOTIONS[Math.floor(Math.random() * SCREAM_EMOTIONS.length)];
  return `scream_${gender}_${emotion}`;
}

/**
 * Selects a Fatality animation matching the winner Pokémon's elemental type(s):
 *  - Fire: Fire Inferno or Physical Dash Shred
 *  - Water / Ice: Hydro Obliterate
 *  - Grass / Bug: Razor Storm
 *  - Psychic / Ghost / Poison / Electric / Dragon / Fairy: Psychic Crush
 *  - Normal / Fighting / Flying / Rock / Ground: Physical Dash Shred
 */
export function pickFatalityVariantForSpecies(winner: PokemonSpecies): FatalityVariant {
  const pool = new Set<FatalityVariant>();
  for (const t of winner.types) {
    if (t === 'fire') {
      pool.add('fire_inferno');
      pool.add('dash_shred');
    } else if (t === 'water' || t === 'ice') {
      pool.add('hydro_obliterate');
    } else if (t === 'grass' || t === 'bug') {
      pool.add('razor_storm');
    } else if (
      t === 'psychic' ||
      t === 'ghost' ||
      t === 'poison' ||
      t === 'electric' ||
      t === 'dragon' ||
      t === 'fairy'
    ) {
      pool.add('psychic_crush');
    } else {
      pool.add('dash_shred');
    }
  }
  const choices = Array.from(pool);
  return choices[Math.floor(Math.random() * choices.length)] ?? 'dash_shred';
}

export interface FatalityCutsceneState {
  winner: PokemonSpecies;
  victim: PokemonSpecies;
  variant: FatalityVariant;
  screamId: string;
  elapsed: number;
  duration: number;
}

export const FATALITY_CUTSCENE_DURATION = 4.8;

const VFX_FRAME = 64;
const spriteCache = new Map<string, HTMLImageElement | 'loading' | 'missing'>();

function getFatalitySprite(id: string): HTMLImageElement | null {
  const cached = spriteCache.get(id);
  if (cached instanceof HTMLImageElement) return cached;
  if (cached === 'loading' || cached === 'missing') return null;

  spriteCache.set(id, 'loading');
  const img = new Image();
  img.onload = () => spriteCache.set(id, img);
  img.onerror = () => spriteCache.set(id, 'missing');

  const embedded = (window as unknown as { __EMBEDDED_SPRITES__?: Record<string, string> })
    .__EMBEDDED_SPRITES__?.[id];
  img.src = embedded ? `data:image/png;base64,${embedded}` : `./sprites/${id}.png`;
  return null;
}

export function preloadFatalitySprites(): void {
  getFatalitySprite('vfx_fire');
  getFatalitySprite('vfx_water');
  getFatalitySprite('vfx_grass');
  getFatalitySprite('vfx_psychic');
  getFatalitySprite('skeleton_pidgey');
  getFatalitySprite('skeleton_rattata');
  getFatalitySprite('skeleton_charmander');
  getFatalitySprite('skeleton_quadruped');
  getFatalitySprite('fatality_blood_splatter');
  getFatalitySprite('fatality_skull');
}

function getSkeletonIdForPokemon(species: PokemonSpecies): string {
  const id = species.id;
  if (id === 'pidgey' || id === 'pidgeotto' || id === 'pidgeot' || species.types.includes('flying')) {
    return 'skeleton_pidgey';
  }
  if (
    id === 'rattata' ||
    id === 'raticate' ||
    id === 'pikachu' ||
    id === 'raichu' ||
    id === 'sandshrew' ||
    id === 'meowth' ||
    id === 'persian'
  ) {
    return 'skeleton_rattata';
  }
  if (
    id === 'charmander' ||
    id === 'charmeleon' ||
    id === 'charizard' ||
    id === 'squirtle' ||
    id === 'wartortle' ||
    id === 'blastoise' ||
    id === 'abra' ||
    id === 'kadabra' ||
    id === 'alakazam' ||
    id === 'machop' ||
    id === 'machoke' ||
    id === 'machamp' ||
    id === 'mewtwo' ||
    id === 'mew'
  ) {
    return 'skeleton_charmander';
  }
  return 'skeleton_quadruped';
}

/**
 * 5 randomly selected, 100% sprite-driven Mortal Kombat-style Fatalities (4.8s):
 *  - fire_inferno:     vfx_fire.png blazing stream & pillar + X-ray skeleton flash
 *  - psychic_crush:    vfx_psychic.png telekinetic lift, crushing rings & skeleton implosion
 *  - dash_shred:       3 hyper-speed winner sprite blitzes + crimson slash star bursts
 *  - razor_storm:      vfx_grass.png spinning razor-leaf cyclone slicing victim apart
 *  - hydro_obliterate: vfx_water.png high-pressure hydro torrent + tidal crush + skeleton flash
 * All conclude with fatality_blood_splatter.png, slow-dripping blood, fatality_skull.png & FATALITY!
 */
export function renderFatalityCutscene(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  fc: FatalityCutsceneState,
): void {
  const t = fc.elapsed;
  const primaryColor = TYPE_COLORS[fc.winner.types[0]] ?? '#ef4444';
  const fireSheet = getFatalitySprite('vfx_fire');
  const waterSheet = getFatalitySprite('vfx_water');
  const grassSheet = getFatalitySprite('vfx_grass');
  const psychicSheet = getFatalitySprite('vfx_psychic');
  const skeletonImg = getFatalitySprite(getSkeletonIdForPokemon(fc.victim));
  const bloodImg = getFatalitySprite('fatality_blood_splatter');
  const skullImg = getFatalitySprite('fatality_skull');

  ctx.save();

  // Camera shake during attack & obliteration!
  if (t >= 1.25 && t <= 2.95) {
    const intensity = t > 2.45 ? 11 : 5.5;
    ctx.translate((Math.random() - 0.5) * intensity * 2, (Math.random() - 0.5) * intensity * 2);
  }

  // 1. Dark Eclipse Background with Variant-Tinted Crimson Vignette
  const bg = ctx.createRadialGradient(
    width * 0.5,
    height * 0.52,
    40,
    width * 0.5,
    height * 0.52,
    width * 0.72,
  );
  bg.addColorStop(0, fc.variant === 'psychic_crush' ? '#240933' : fc.variant === 'hydro_obliterate' ? '#071b33' : '#2a080d');
  bg.addColorStop(0.55, '#120306');
  bg.addColorStop(1, '#040102');
  ctx.fillStyle = bg;
  ctx.fillRect(-20, -20, width + 40, height + 40);

  // Dark stone battle floor
  ctx.fillStyle = '#1c1917';
  ctx.fillRect(0, height * 0.68, width, height * 0.32);
  ctx.fillStyle = '#7f1d1d';
  ctx.fillRect(0, height * 0.68, width, 3);

  let winX = width * 0.23;
  let winY = height * 0.66;
  const vicX = width * 0.75;
  let vicY = height * 0.66;

  // Dash Shred animates the winner dashing across the victim 3 times!
  let dashFacing = 1;
  if (fc.variant === 'dash_shred' && t >= 1.25 && t <= 2.75) {
    const dtPhase = (t - 1.25) / 1.5; // 0..1 across 3 blitzes
    const blitzIdx = Math.floor(dtPhase * 3);
    const localP = (dtPhase * 3) % 1;
    if (blitzIdx % 2 === 0) {
      winX = width * 0.16 + localP * (width * 0.72);
      winY = height * 0.62 - Math.sin(localP * Math.PI) * 38;
      dashFacing = 1;
    } else {
      winX = width * 0.88 - localP * (width * 0.72);
      winY = height * 0.62 - Math.sin(localP * Math.PI) * 38;
      dashFacing = -1;
    }
  }

  // Psychic Crush levitates the victim into the air before slamming them down!
  if (fc.variant === 'psychic_crush' && t >= 1.25 && t < 2.76) {
    const liftP = Math.min(1, (t - 1.25) / 0.5);
    const slamP = t > 2.42 ? Math.min(1, (t - 2.42) / 0.26) : 0;
    vicY = height * 0.66 - liftP * 92 * (1 - slamP) + Math.sin(t * 14) * 6 * (1 - slamP);
  }

  // 2. Winner Pokémon Sprite (with dash afterimages for dash_shred!)
  const winZoom = Math.min(2.1, Math.max(1.15, 95 / Math.max(32, fc.winner.radius * 3.0)));
  if (fc.variant === 'dash_shred' && t >= 1.25 && t <= 2.75) {
    for (let g = 1; g <= 3; g++) {
      ctx.save();
      ctx.globalAlpha = 0.26 - g * 0.06;
      ctx.translate(winX - dashFacing * g * 28, winY);
      ctx.scale(winZoom, winZoom);
      drawPokemonSprite(ctx, {
        species: fc.winner,
        x: 0,
        y: 0,
        z: 0,
        facingX: dashFacing,
        facingY: 0,
        animTime: t * 2,
        isMoving: true,
        isCharging: false,
        isCasting: true,
        castColor: '#ef4444',
        hitFlashTimer: 0,
        invulnTimer: 0,
        isEnemy: false,
      });
      ctx.restore();
    }
  }

  ctx.save();
  ctx.translate(winX, winY);
  ctx.scale(winZoom, winZoom);
  drawPokemonSprite(ctx, {
    species: fc.winner,
    x: 0,
    y: 0,
    z: 0,
    facingX: t >= 3.05 ? 0 : dashFacing,
    facingY: t >= 3.05 ? 1 : 0,
    animTime: t * 1.3,
    isMoving: fc.variant === 'dash_shred' && t >= 1.25 && t <= 2.75,
    isCharging: t < 1.35,
    isCasting: t >= 1.15 && t <= 2.75,
    castColor: primaryColor,
    hitFlashTimer: 0,
    invulnTimer: 0,
    isEnemy: false,
  });
  ctx.restore();

  // 3. Victim Pokémon -> Flashing Pokémon-Structure X-Ray Skeleton!
  if (t < 2.76) {
    const isHitPhase = t >= 1.42;
    const dazeSway = !isHitPhase ? Math.sin(t * 10) * 5 : (Math.random() - 0.5) * 10;
    const dissolveAlpha = t > 2.48 ? Math.max(0, 1 - (t - 2.48) / 0.28) : 1;

    const usesSkeleton =
      fc.variant === 'fire_inferno' ||
      fc.variant === 'psychic_crush' ||
      fc.variant === 'hydro_obliterate';

    const showSkeleton =
      isHitPhase &&
      usesSkeleton &&
      skeletonImg !== null &&
      (t >= 2.28 || Math.floor((t - 1.42) / 0.11) % 2 === 0);

    ctx.save();
    ctx.globalAlpha = dissolveAlpha;
    ctx.translate(vicX + dazeSway, vicY);

    if (showSkeleton && skeletonImg) {
      const glowGrad = ctx.createRadialGradient(0, -48, 8, 0, -48, 72);
      glowGrad.addColorStop(0, 'rgba(186, 230, 253, 0.72)');
      glowGrad.addColorStop(0.55, fc.variant === 'psychic_crush' ? 'rgba(192, 132, 252, 0.4)' : 'rgba(251, 146, 60, 0.35)');
      glowGrad.addColorStop(1, 'rgba(239, 68, 68, 0)');
      ctx.fillStyle = glowGrad;
      ctx.beginPath();
      ctx.arc(0, -48, 72, 0, Math.PI * 2);
      ctx.fill();

      ctx.imageSmoothingEnabled = false;
      const skH = 114;
      const skW = Math.round((skeletonImg.width / Math.max(1, skeletonImg.height)) * skH);
      ctx.drawImage(skeletonImg, -skW / 2, -skH + 8, skW, skH);
    } else {
      const vicZoom = Math.min(2.0, Math.max(1.1, 90 / Math.max(32, fc.victim.radius * 3.0)));
      ctx.scale(vicZoom, vicZoom);
      drawPokemonSprite(ctx, {
        species: fc.victim,
        x: 0,
        y: 0,
        z: 0,
        facingX: -1,
        facingY: 0,
        animTime: t,
        isMoving: false,
        isCharging: false,
        isCasting: false,
        hitFlashTimer: isHitPhase ? 0.14 : 0,
        invulnTimer: 0,
        isEnemy: true,
      });
    }
    ctx.restore();
  }

  // 4. Phase 1 Header: "FINISH HIM!"
  if (t < 1.38) {
    const pop = Math.min(1, t / 0.18);
    const fadeOut = t > 1.15 ? Math.max(0, 1 - (t - 1.15) / 0.23) : 1;
    ctx.save();
    ctx.globalAlpha = fadeOut;
    ctx.translate(width / 2, 92);
    const pulse = 1 + Math.sin(t * 12) * 0.03;
    ctx.scale((0.82 + pop * 0.22) * pulse, (0.82 + pop * 0.22) * pulse);
    ctx.font = '900 46px Impact, "Arial Black", sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 8;
    ctx.strokeStyle = '#450a0a';
    ctx.strokeText('FINISH HIM!', 0, 0);
    ctx.fillStyle = '#facc15';
    ctx.fillText('FINISH HIM!', 0, 0);
    ctx.restore();
  }

  // 5. Phase 2 (1.25s - 2.82s): Variant-Specific Sprite VFX Execution!
  if (t >= 1.25 && t <= 2.82) {
    const bp = Math.min(1, (t - 1.25) / 0.32);
    const bFade = t > 2.52 ? Math.max(0, 1 - (t - 2.52) / 0.3) : 1;
    ctx.save();
    ctx.globalAlpha = bFade;
    ctx.imageSmoothingEnabled = false;

    if (fc.variant === 'fire_inferno' && fireSheet) {
      const startX = winX + 38;
      const startY = winY - 36;
      const endY = vicY - 40;
      const count = 9;
      for (let i = 0; i < count; i++) {
        const frac = (i / (count - 1)) * bp;
        const fx = startX + (vicX - startX) * frac;
        const fy = startY + (endY - startY) * frac + Math.sin(t * 18 + i * 1.4) * 10;
        const frame = Math.floor(t * 14 + i) % 3;
        const size = 64 + frac * 54;
        ctx.drawImage(fireSheet, frame * VFX_FRAME, 0, VFX_FRAME, VFX_FRAME, fx - size / 2, fy - size / 2, size, size);
      }
      if (bp >= 0.72) {
        const pillarPositions = [
          { dx: -36, dy: -22, sz: 108, phase: 0 },
          { dx: 36, dy: -20, sz: 108, phase: 1 },
          { dx: 0, dy: -46, sz: 136, phase: 2 },
          { dx: -18, dy: -94, sz: 98, phase: 1 },
          { dx: 22, dy: -98, sz: 98, phase: 0 },
        ];
        for (const p of pillarPositions) {
          const frame = Math.floor(t * 15 + p.phase) % 3;
          const wobbleX = Math.sin(t * 16 + p.phase * 2) * 5;
          ctx.drawImage(fireSheet, frame * VFX_FRAME, 0, VFX_FRAME, VFX_FRAME, vicX + p.dx + wobbleX - p.sz / 2, vicY + p.dy - p.sz / 2, p.sz, p.sz);
        }
      }
    } else if (fc.variant === 'psychic_crush' && psychicSheet) {
      // Swirling neon psychic rings & warp stars crushing the levitated victim!
      for (let i = 0; i < 6; i++) {
        const ang = t * 5.2 + (Math.PI * 2 * i) / 6;
        const shrink = Math.max(18, 92 - (t - 1.25) * 44);
        const px = vicX + Math.cos(ang) * shrink;
        const py = vicY - 40 + Math.sin(ang) * (shrink * 0.62);
        const frame = i % 2 === 0 ? 1 : 3;
        const sz = 68;
        ctx.drawImage(psychicSheet, frame * VFX_FRAME, 0, VFX_FRAME, VFX_FRAME, px - sz / 2, py - sz / 2, sz, sz);
      }
      // Central psychic implosion ring
      const ringSz = 115 + Math.sin(t * 18) * 18;
      ctx.drawImage(psychicSheet, 2 * VFX_FRAME, 0, VFX_FRAME, VFX_FRAME, vicX - ringSz / 2, vicY - 40 - ringSz / 2, ringSz, ringSz);
    } else if (fc.variant === 'dash_shred') {
      // High-speed crimson slash impacts using vfx_psychic warp stars & early blood bursts!
      const blitzIdx = Math.floor(((t - 1.25) / 1.5) * 3);
      if (psychicSheet) {
        for (let s = 0; s <= Math.min(2, blitzIdx); s++) {
          const sx = vicX + (s - 1) * 24;
          const sy = vicY - 42 + (s % 2 === 0 ? -14 : 14);
          ctx.save();
          ctx.translate(sx, sy);
          ctx.rotate(s * 0.8 + t * 4);
          ctx.drawImage(psychicSheet, 3 * VFX_FRAME, 0, VFX_FRAME, VFX_FRAME, -52, -52, 104, 104);
          ctx.restore();
        }
      }
      if (bloodImg && t >= 1.55) {
        const bSz = 96;
        ctx.globalAlpha = 0.72 * bFade;
        ctx.drawImage(bloodImg, vicX - bSz / 2, vicY - 78, bSz, bSz * 1.1);
      }
    } else if (fc.variant === 'razor_storm' && grassSheet) {
      // Swirling vortex of razor-sharp vfx_grass.png leaves shredding the victim!
      for (let i = 0; i < 12; i++) {
        const ang = t * 9.5 + (Math.PI * 2 * i) / 12;
        const rad = 28 + (i % 3) * 32;
        const lx = vicX + Math.cos(ang) * rad;
        const ly = vicY - 38 + Math.sin(ang) * (rad * 0.58) - (i % 4) * 14;
        const frame = Math.floor(t * 16 + i) % 3;
        const sz = 66;
        ctx.save();
        ctx.translate(lx, ly);
        ctx.rotate(ang + t * 6);
        ctx.drawImage(grassSheet, frame * VFX_FRAME, 0, VFX_FRAME, VFX_FRAME, -sz / 2, -sz / 2, sz, sz);
        ctx.restore();
      }
      if (bloodImg && t >= 1.65) {
        ctx.globalAlpha = 0.65 * bFade;
        ctx.drawImage(bloodImg, vicX - 50, vicY - 82, 100, 118);
      }
    } else if (fc.variant === 'hydro_obliterate' && waterSheet) {
      // High-pressure hydro torrent of vfx_water.png sprites blasting & drowning the victim!
      const startX = winX + 38;
      const startY = winY - 36;
      const endY = vicY - 40;
      for (let i = 0; i < 9; i++) {
        const frac = (i / 8) * bp;
        const wx = startX + (vicX - startX) * frac;
        const wy = startY + (endY - startY) * frac + Math.cos(t * 16 + i) * 9;
        const frame = Math.floor(t * 14 + i) % 3;
        const sz = 66 + frac * 56;
        ctx.drawImage(waterSheet, frame * VFX_FRAME, 0, VFX_FRAME, VFX_FRAME, wx - sz / 2, wy - sz / 2, sz, sz);
      }
      if (bp >= 0.7) {
        for (let k = 0; k < 4; k++) {
          const frame = Math.floor(t * 15 + k) % 3;
          const sz = 112;
          ctx.drawImage(
            waterSheet,
            frame * VFX_FRAME,
            0,
            VFX_FRAME,
            VFX_FRAME,
            vicX + (k - 1.5) * 24 - sz / 2,
            vicY - 48 - (k % 2) * 34 - sz / 2,
            sz,
            sz,
          );
        }
      }
    }

    ctx.restore();
  }

  // Blinding white-crimson impact flash (2.66s - 2.98s)
  if (t >= 2.66 && t <= 2.98) {
    const fAlpha = 1 - Math.abs(t - 2.8) / 0.18;
    if (fAlpha > 0) {
      ctx.fillStyle = `rgba(255, 210, 210, ${Math.min(0.86, fAlpha)})`;
      ctx.fillRect(-20, -20, width + 40, height + 40);
    }
  }

  // 6. Phase 3 (2.72s - 4.80s): Lingering Blood Splatter Sprites & Slow Dripping Blood!
  if (t >= 2.72) {
    const bt = t - 2.72;
    const splatPop = Math.min(1, bt / 0.14);
    const slowSlide = bt * 20;

    ctx.save();
    ctx.imageSmoothingEnabled = false;

    const curtainBase = Math.min(26, bt * 24);
    ctx.fillStyle = 'rgba(153, 27, 27, 0.88)';
    ctx.fillRect(0, 0, width, curtainBase);

    const dripCols = [
      { x: 34, w: 12, speed: 46, maxH: 130 },
      { x: 96, w: 8, speed: 34, maxH: 96 },
      { x: 168, w: 14, speed: 52, maxH: 155 },
      { x: 256, w: 9, speed: 38, maxH: 112 },
      { x: 358, w: 15, speed: 48, maxH: 148 },
      { x: 462, w: 10, speed: 42, maxH: 124 },
      { x: 548, w: 14, speed: 55, maxH: 168 },
      { x: 642, w: 9, speed: 36, maxH: 104 },
      { x: 690, w: 12, speed: 44, maxH: 136 },
    ];
    for (const d of dripCols) {
      const dh = Math.min(d.maxH, bt * d.speed);
      ctx.fillStyle = '#991b1b';
      ctx.fillRect(d.x, 0, d.w, dh);
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(d.x + 2, 0, Math.max(2, d.w - 5), Math.max(0, dh - 4));
      ctx.beginPath();
      ctx.arc(d.x + d.w / 2, dh, d.w * 0.56, 0, Math.PI * 2);
      ctx.fill();
    }

    if (bloodImg) {
      const splatters = [
        { x: vicX, y: vicY - 56 + slowSlide * 0.7, scale: 1.15 * splatPop, alpha: 0.94 },
        { x: width * 0.14, y: 66 + slowSlide * 1.05, scale: 0.82 * splatPop, alpha: 0.85 },
        { x: width * 0.86, y: 74 + slowSlide * 1.15, scale: 0.92 * splatPop, alpha: 0.88 },
        { x: width * 0.52, y: 58 + slowSlide * 0.85, scale: 0.72 * splatPop, alpha: 0.72 },
      ];
      for (const s of splatters) {
        const w = bloodImg.width * s.scale;
        const h = bloodImg.height * s.scale;
        ctx.globalAlpha = s.alpha;
        ctx.drawImage(bloodImg, s.x - w / 2, s.y - h / 2, w, h);
      }
    }
    ctx.restore();
  }

  // 7. Phase 3 (2.95s - 4.80s): Burning Skull + Iconic Dripping "FATALITY" Emblem!
  if (t >= 2.95) {
    const ft = t - 2.95;
    const fp = Math.min(1, ft / 0.28);

    if (skullImg) {
      ctx.save();
      ctx.globalAlpha = fp * 0.86;
      ctx.imageSmoothingEnabled = false;
      const skullScale = (0.95 + Math.sin(ft * 4) * 0.04) * (1.25 - fp * 0.25);
      const sw = 124 * skullScale;
      const sh = 124 * skullScale;
      ctx.drawImage(skullImg, width / 2 - sw / 2, height * 0.22 - sh / 2, sw, sh);
      ctx.restore();
    }

    ctx.save();
    ctx.translate(width / 2, height * 0.42);
    const slam = 1.65 - fp * 0.65;
    ctx.scale(slam, slam);
    ctx.font = '900 68px Impact, "Arial Black", sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 10;
    ctx.strokeStyle = '#090202';
    ctx.strokeText('FATALITY', 0, 0);

    const textGrad = ctx.createLinearGradient(0, -54, 0, 12);
    textGrad.addColorStop(0, '#fca5a5');
    textGrad.addColorStop(0.45, '#dc2626');
    textGrad.addColorStop(1, '#7f1d1d');
    ctx.fillStyle = textGrad;
    ctx.fillText('FATALITY', 0, 0);

    ctx.fillStyle = '#b91c1c';
    const dripOffsets = [
      { dx: -116, maxL: 48, rate: 28 },
      { dx: -64, maxL: 34, rate: 22 },
      { dx: -12, maxL: 56, rate: 30 },
      { dx: 42, maxL: 40, rate: 25 },
      { dx: 96, maxL: 52, rate: 27 },
    ];
    for (const d of dripOffsets) {
      const dripLen = Math.min(d.maxL, ft * d.rate);
      ctx.fillRect(d.dx, 2, 5.5, dripLen);
      ctx.beginPath();
      ctx.arc(d.dx + 2.75, 2 + dripLen, 3.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    ctx.save();
    ctx.globalAlpha = fp;
    ctx.font = '900 22px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fde047';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 4;
    const msg = `${fc.winner.name.toUpperCase()} WINS!`;
    ctx.strokeText(msg, width / 2, height * 0.58);
    ctx.fillText(msg, width / 2, height * 0.58);
    ctx.restore();
  }

  ctx.restore();
}
