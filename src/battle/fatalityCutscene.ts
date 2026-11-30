import { PokemonSpecies } from '../data/pokemon';
import { computePokemonScale } from '../data/scale';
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

export const VOICE_WINS_SPECIES = [
  'charmander',
  'charmeleon',
  'charizard',
  'pidgey',
  'rattata',
  'bulbasaur',
  'squirtle',
  'pikachu',
] as const;

export const VOICE_WINS_IDS: string[] = VOICE_WINS_SPECIES.map((id) => `voice_wins_${id}`);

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

export const FATALITY_CUTSCENE_DURATION = 8.2;

const VFX_FRAME = 64;
const spriteCache = new Map<string, HTMLImageElement | 'loading' | 'missing'>();

function getFatalitySprite(id: string): HTMLImageElement | null {
  const cached = spriteCache.get(id);
  if (cached instanceof HTMLImageElement) return cached.naturalWidth > 0 ? cached : null;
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
 * Slow, cinematic, type-matched Mortal Kombat-style Fatalities (8.2s):
 *  - Phase 1 (0.00 - 2.10s): Dark crimson eclipse + deep reverb "FINISH HIM!" + dramatic charge
 *  - Phase 2 (2.10 - 4.95s): Slow-motion elemental/physical sprite execution + realistic scream +
 *                             prolonged species-matched X-ray skeleton flash
 *  - Phase 3 (4.85 - 8.20s): Heavy obliteration flash + fatality_blood_splatter.png & slow-oozing
 *                             crimson blood curtains + fatality_skull.png + echoing "FATALITY"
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
  if (t >= 2.1 && t <= 5.25) {
    const intensity = t > 4.4 ? 11 : 5;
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

  // Dash Shred animates the winner dashing across the victim 3 slow-mo times!
  let dashFacing = 1;
  if (fc.variant === 'dash_shred' && t >= 2.1 && t <= 4.9) {
    const dtPhase = (t - 2.1) / 2.8; // 0..1 across 3 dramatic blitzes
    const blitzIdx = Math.floor(dtPhase * 3);
    const localP = (dtPhase * 3) % 1;
    if (blitzIdx % 2 === 0) {
      winX = width * 0.16 + localP * (width * 0.72);
      winY = height * 0.62 - Math.sin(localP * Math.PI) * 42;
      dashFacing = 1;
    } else {
      winX = width * 0.88 - localP * (width * 0.72);
      winY = height * 0.62 - Math.sin(localP * Math.PI) * 42;
      dashFacing = -1;
    }
  }

  // Psychic Crush slowly levitates the victim high into the air before slamming them down!
  if (fc.variant === 'psychic_crush' && t >= 2.1 && t < 4.9) {
    const liftP = Math.min(1, (t - 2.1) / 0.95);
    const slamP = t > 4.35 ? Math.min(1, (t - 4.35) / 0.45) : 0;
    vicY = height * 0.66 - liftP * 96 * (1 - slamP) + Math.sin(t * 9) * 6 * (1 - slamP);
  }

  // 2. Winner Pokémon Sprite (with dash afterimages for dash_shred!)
  const winZoom = Math.min(2.1, Math.max(1.15, 95 / Math.max(32, fc.winner.radius * 3.0)));
  if (fc.variant === 'dash_shred' && t >= 2.1 && t <= 4.9) {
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
        animTime: t * 1.4,
        isMoving: true,
        isCharging: false,
        isCasting: false,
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
    facingX: t >= 5.35 ? 0 : dashFacing,
    facingY: t >= 5.35 ? 1 : 0,
    animTime: t * 0.95,
    isMoving: fc.variant === 'dash_shred' && t >= 2.1 && t <= 4.9,
    isCharging: false,
    isCasting: false,
    castColor: primaryColor,
    hitFlashTimer: 0,
    invulnTimer: 0,
    isEnemy: false,
  });
  ctx.restore();

  // 3. Victim Pokémon -> Prolonged Flashing Pokémon-Structure X-Ray Skeleton!
  if (t < 4.92) {
    const isHitPhase = t >= 2.38;
    const dazeSway = !isHitPhase ? Math.sin(t * 7) * 5 : (Math.random() - 0.5) * 9;
    const dissolveAlpha = t > 4.45 ? Math.max(0, 1 - (t - 4.45) / 0.47) : 1;

    const usesSkeleton =
      fc.variant === 'fire_inferno' ||
      fc.variant === 'psychic_crush' ||
      fc.variant === 'hydro_obliterate';

    // Slower, super-readable skeleton flashes, locking onto the charred skeleton from 4.05s to 4.92s!
    const showSkeleton =
      isHitPhase &&
      usesSkeleton &&
      skeletonImg !== null &&
      (t >= 4.05 || Math.floor((t - 2.38) / 0.16) % 2 === 0);

    ctx.save();
    ctx.globalAlpha = dissolveAlpha;
    ctx.translate(vicX + dazeSway, vicY);

    const vicZoom = Math.min(2.0, Math.max(1.1, 90 / Math.max(32, fc.victim.radius * 3.0)));
    const vicMetrics = computePokemonScale(fc.victim.heightM, fc.victim.widthRatio);

    if (showSkeleton && skeletonImg) {
      // Exact match to the Pokémon's drawn sprite height!
      const skH = Math.round(vicMetrics.drawHeight * vicZoom);
      const skW = Math.round((skeletonImg.width / Math.max(1, skeletonImg.height)) * skH);
      const glowR = Math.max(36, Math.round(skH * 0.72));
      const glowGrad = ctx.createRadialGradient(0, -skH * 0.45, 6, 0, -skH * 0.45, glowR);
      glowGrad.addColorStop(0, 'rgba(186, 230, 253, 0.76)');
      glowGrad.addColorStop(0.55, fc.variant === 'psychic_crush' ? 'rgba(192, 132, 252, 0.42)' : 'rgba(251, 146, 60, 0.38)');
      glowGrad.addColorStop(1, 'rgba(239, 68, 68, 0)');
      ctx.fillStyle = glowGrad;
      ctx.beginPath();
      ctx.arc(0, -skH * 0.45, glowR, 0, Math.PI * 2);
      ctx.fill();

      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(skeletonImg, -skW / 2, -skH + 6, skW, skH);
    } else {
      ctx.scale(vicZoom, vicZoom);
      drawPokemonSprite(ctx, {
        species: fc.victim,
        x: 0,
        y: 0,
        z: 0,
        facingX: -1,
        facingY: 0,
        animTime: t * 0.85,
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

  // 4. Phase 1 Header: "FINISH HIM!" (lingers dramatically for 2.2s!)
  if (t < 2.25) {
    const pop = Math.min(1, t / 0.28);
    const fadeOut = t > 1.85 ? Math.max(0, 1 - (t - 1.85) / 0.4) : 1;
    ctx.save();
    ctx.globalAlpha = fadeOut;
    ctx.translate(width / 2, 92);
    const pulse = 1 + Math.sin(t * 7) * 0.035;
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

  // 5. Phase 2 (2.10s - 5.05s): Slow-Motion Variant-Specific Sprite VFX Execution!
  if (t >= 2.1 && t <= 5.05) {
    const bp = Math.min(1, (t - 2.1) / 0.65);
    const bFade = t > 4.55 ? Math.max(0, 1 - (t - 4.55) / 0.5) : 1;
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
        const fy = startY + (endY - startY) * frac + Math.sin(t * 10 + i * 1.4) * 10;
        const frame = Math.floor(t * 9 + i) % 3;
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
          const frame = Math.floor(t * 10 + p.phase) % 3;
          const wobbleX = Math.sin(t * 10 + p.phase * 2) * 5;
          ctx.drawImage(fireSheet, frame * VFX_FRAME, 0, VFX_FRAME, VFX_FRAME, vicX + p.dx + wobbleX - p.sz / 2, vicY + p.dy - p.sz / 2, p.sz, p.sz);
        }
      }
    } else if (fc.variant === 'psychic_crush' && psychicSheet) {
      for (let i = 0; i < 6; i++) {
        const ang = t * 3.4 + (Math.PI * 2 * i) / 6;
        const shrink = Math.max(18, 98 - (t - 2.1) * 28);
        const px = vicX + Math.cos(ang) * shrink;
        const py = vicY - 40 + Math.sin(ang) * (shrink * 0.62);
        const frame = i % 2 === 0 ? 1 : 3;
        const sz = 68;
        ctx.drawImage(psychicSheet, frame * VFX_FRAME, 0, VFX_FRAME, VFX_FRAME, px - sz / 2, py - sz / 2, sz, sz);
      }
      const ringSz = 115 + Math.sin(t * 11) * 18;
      ctx.drawImage(psychicSheet, 2 * VFX_FRAME, 0, VFX_FRAME, VFX_FRAME, vicX - ringSz / 2, vicY - 40 - ringSz / 2, ringSz, ringSz);
    } else if (fc.variant === 'dash_shred') {
      const blitzIdx = Math.floor(((t - 2.1) / 2.8) * 3);
      if (psychicSheet) {
        for (let s = 0; s <= Math.min(2, blitzIdx); s++) {
          const sx = vicX + (s - 1) * 24;
          const sy = vicY - 42 + (s % 2 === 0 ? -14 : 14);
          ctx.save();
          ctx.translate(sx, sy);
          ctx.rotate(s * 0.8 + t * 2.5);
          ctx.drawImage(psychicSheet, 3 * VFX_FRAME, 0, VFX_FRAME, VFX_FRAME, -52, -52, 104, 104);
          ctx.restore();
        }
      }
      if (bloodImg && t >= 2.65) {
        const bSz = 96;
        ctx.globalAlpha = 0.75 * bFade;
        ctx.drawImage(bloodImg, vicX - bSz / 2, vicY - 78, bSz, bSz * 1.1);
      }
    } else if (fc.variant === 'razor_storm' && grassSheet) {
      for (let i = 0; i < 12; i++) {
        const ang = t * 6.2 + (Math.PI * 2 * i) / 12;
        const rad = 28 + (i % 3) * 32;
        const lx = vicX + Math.cos(ang) * rad;
        const ly = vicY - 38 + Math.sin(ang) * (rad * 0.58) - (i % 4) * 14;
        const frame = Math.floor(t * 10 + i) % 3;
        const sz = 66;
        ctx.save();
        ctx.translate(lx, ly);
        ctx.rotate(ang + t * 4);
        ctx.drawImage(grassSheet, frame * VFX_FRAME, 0, VFX_FRAME, VFX_FRAME, -sz / 2, -sz / 2, sz, sz);
        ctx.restore();
      }
      if (bloodImg && t >= 2.8) {
        ctx.globalAlpha = 0.68 * bFade;
        ctx.drawImage(bloodImg, vicX - 50, vicY - 82, 100, 118);
      }
    } else if (fc.variant === 'hydro_obliterate' && waterSheet) {
      const startX = winX + 38;
      const startY = winY - 36;
      const endY = vicY - 40;
      for (let i = 0; i < 9; i++) {
        const frac = (i / 8) * bp;
        const wx = startX + (vicX - startX) * frac;
        const wy = startY + (endY - startY) * frac + Math.cos(t * 10 + i) * 9;
        const frame = Math.floor(t * 9 + i) % 3;
        const sz = 66 + frac * 56;
        ctx.drawImage(waterSheet, frame * VFX_FRAME, 0, VFX_FRAME, VFX_FRAME, wx - sz / 2, wy - sz / 2, sz, sz);
      }
      if (bp >= 0.7) {
        for (let k = 0; k < 4; k++) {
          const frame = Math.floor(t * 10 + k) % 3;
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

  // Heavy white-crimson impact flash (4.82s - 5.34s)
  if (t >= 4.82 && t <= 5.34) {
    const fAlpha = 1 - Math.abs(t - 5.05) / 0.28;
    if (fAlpha > 0) {
      ctx.fillStyle = `rgba(255, 210, 210, ${Math.min(0.88, fAlpha)})`;
      ctx.fillRect(-20, -20, width + 40, height + 40);
    }
  }

  // 6. Phase 3 (4.92s - 8.20s): Lingering Blood Splatter Sprites & Slow-Oozing Blood Curtains!
  if (t >= 4.92) {
    const bt = t - 4.92;
    const splatPop = Math.min(1, bt / 0.22);
    const slowSlide = bt * 15; // Slow dramatic ooze down the screen over 3+ seconds!

    ctx.save();
    ctx.imageSmoothingEnabled = false;

    const curtainBase = Math.min(28, bt * 15);
    ctx.fillStyle = 'rgba(153, 27, 27, 0.88)';
    ctx.fillRect(0, 0, width, curtainBase);

    const dripCols = [
      { x: 34, w: 12, speed: 34, maxH: 145 },
      { x: 96, w: 8, speed: 24, maxH: 108 },
      { x: 168, w: 14, speed: 38, maxH: 170 },
      { x: 256, w: 9, speed: 28, maxH: 125 },
      { x: 358, w: 15, speed: 35, maxH: 162 },
      { x: 462, w: 10, speed: 31, maxH: 138 },
      { x: 548, w: 14, speed: 40, maxH: 185 },
      { x: 642, w: 9, speed: 26, maxH: 115 },
      { x: 690, w: 12, speed: 32, maxH: 150 },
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

  // 7. Phase 3 (5.35s - 8.20s): Burning Skull + Iconic Slow-Dripping "FATALITY" Emblem!
  if (t >= 5.35) {
    const ft = t - 5.35;
    const fp = Math.min(1, ft / 0.42);

    if (skullImg) {
      ctx.save();
      ctx.globalAlpha = fp * 0.86;
      ctx.imageSmoothingEnabled = false;
      const skullScale = (0.95 + Math.sin(ft * 3) * 0.04) * (1.25 - fp * 0.25);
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
      { dx: -116, maxL: 62, rate: 22 },
      { dx: -64, maxL: 44, rate: 17 },
      { dx: -12, maxL: 72, rate: 24 },
      { dx: 42, maxL: 52, rate: 19 },
      { dx: 96, maxL: 66, rate: 21 },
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
