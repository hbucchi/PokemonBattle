import { PokemonSpecies } from '../data/pokemon';
import { computePokemonScale } from '../data/scale';
import { TYPE_COLORS } from '../data/types';
import { drawPokemonSprite } from '../sprites/spriteRenderer';

export type FatalityVariant =
  | 'fire_inferno'
  | 'psychic_crush'
  | 'dash_shred'
  | 'razor_storm'
  | 'hydro_obliterate'
  | 'acid_melt'
  | 'bisect_slash'
  | 'abyss_drown'
  | 'high_voltage'
  | 'detonate_gibs'
  | 'devour_chomp'
  | 'boulder_crush'
  | 'gun_execute';

export interface FatalityCatalogItem {
  id: FatalityVariant;
  icon: string;
  name: string;
  desc: string;
}

export const FATALITY_CATALOG: FatalityCatalogItem[] = [
  { id: 'gun_execute', icon: '🔫', name: 'GUN EXECUTION', desc: 'Pull a pistol and unload rapid-fire rounds' },
  { id: 'devour_chomp', icon: '🦷', name: 'DEVOUR ALIVE', desc: 'Giant jaws chomp and swallow the foe whole' },
  { id: 'boulder_crush', icon: '🪨', name: 'BOULDER CRUSH', desc: 'Smash the foe flat under a giant rock' },
  { id: 'bisect_slash', icon: '⚔️', name: 'CUT IN HALF', desc: 'Slice the enemy cleanly across the torso' },
  { id: 'acid_melt', icon: '🧪', name: 'ACID MELT', desc: 'Melt skin into a bubbling pool of acid' },
  { id: 'detonate_gibs', icon: '💥', name: 'EXPLODE', desc: 'Overload and blast ribs & gibs everywhere' },
  { id: 'fire_inferno', icon: '🔥', name: 'BURN ALIVE', desc: 'Incinerate down to a charred skeleton' },
  { id: 'high_voltage', icon: '⚡', name: 'ELECTROCUTE', desc: 'Sky lightning bolts with X-ray skeleton flashes' },
  { id: 'abyss_drown', icon: '🌊', name: 'DROWN', desc: 'Trap inside a crushing high-pressure water orb' },
  { id: 'dash_shred', icon: '💨', name: 'BLITZ SHRED', desc: 'Triple high-speed tearing slash passes' },
  { id: 'razor_storm', icon: '🍃', name: 'RAZOR STORM', desc: 'Vortex of spinning razor blades' },
  { id: 'psychic_crush', icon: '🔮', name: 'PSYCHIC CRUSH', desc: 'Levitate and telekinetically crush the foe' },
  { id: 'hydro_obliterate', icon: '💧', name: 'HYDRO BLAST', desc: 'High-pressure hydro cannon obliteration' },
];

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

export function pickFatalityVariantForSpecies(winner: PokemonSpecies): FatalityVariant {
  const pool = new Set<FatalityVariant>(['gun_execute', 'devour_chomp', 'boulder_crush']);
  for (const t of winner.types) {
    if (t === 'fire') {
      pool.add('fire_inferno');
      pool.add('detonate_gibs');
      pool.add('bisect_slash');
    } else if (t === 'water' || t === 'ice') {
      pool.add('abyss_drown');
      pool.add('hydro_obliterate');
    } else if (t === 'electric') {
      pool.add('high_voltage');
      pool.add('detonate_gibs');
    } else if (t === 'poison') {
      pool.add('acid_melt');
      pool.add('detonate_gibs');
    } else if (t === 'grass' || t === 'bug') {
      pool.add('bisect_slash');
      pool.add('razor_storm');
      pool.add('acid_melt');
    } else if (t === 'psychic' || t === 'ghost' || t === 'dragon' || t === 'fairy') {
      pool.add('detonate_gibs');
      pool.add('psychic_crush');
      pool.add('high_voltage');
    } else {
      pool.add('bisect_slash');
      pool.add('dash_shred');
      pool.add('detonate_gibs');
    }
  }
  const choices = Array.from(pool);
  return choices[Math.floor(Math.random() * choices.length)] ?? 'bisect_slash';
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

  // Devour Chomp: winner lunges right across the arena to chomp & swallow the victim!
  if (fc.variant === 'devour_chomp' && t >= 2.1 && t <= 5.2) {
    const lungeP = Math.min(1, (t - 2.1) / 0.55);
    const backP = t > 4.6 ? Math.min(1, (t - 4.6) / 0.5) : 0;
    winX = width * 0.23 + (vicX - 52 - width * 0.23) * lungeP * (1 - backP * 0.35);
    winY = height * 0.66 - Math.sin(lungeP * Math.PI) * 24;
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

  // 3. Victim Pokémon -> Variant-specific MK execution (Bisection, Acid Melt, Inflation, X-Ray Skeleton!)
  if (t < 4.92) {
    const isHitPhase = t >= 2.38;
    const dazeSway = !isHitPhase ? Math.sin(t * 7) * 5 : (Math.random() - 0.5) * 9;
    const dissolveAlpha = t > 4.45 ? Math.max(0, 1 - (t - 4.45) / 0.47) : 1;

    const usesSkeleton =
      fc.variant === 'fire_inferno' ||
      fc.variant === 'psychic_crush' ||
      fc.variant === 'hydro_obliterate' ||
      fc.variant === 'acid_melt' ||
      fc.variant === 'high_voltage' ||
      fc.variant === 'abyss_drown';

    const showSkeleton =
      isHitPhase &&
      usesSkeleton &&
      skeletonImg !== null &&
      (fc.variant === 'high_voltage'
        ? Math.floor((t - 2.38) / 0.08) % 2 === 0 || t >= 4.15
        : fc.variant === 'acid_melt'
          ? t >= 3.35
          : t >= 4.05 || Math.floor((t - 2.38) / 0.16) % 2 === 0);

    const vicZoom = Math.min(2.0, Math.max(1.1, 90 / Math.max(32, fc.victim.radius * 3.0)));
    const vicMetrics = computePokemonScale(fc.victim.heightM, fc.victim.widthRatio);

    // Special Case A: BISECT SLASH — literally slice the victim sprite in half and slide the top half off!
    if (fc.variant === 'bisect_slash' && t >= 2.75) {
      const slideP = Math.max(0, Math.min(1, (t - 3.15) / 1.45));
      const cutY = -Math.round(vicMetrics.drawHeight * vicZoom * 0.42);

      // Pressurized crimson pixel blood fountain from the sliced waist!
      if (t >= 2.85) {
        ctx.save();
        for (let b = 0; b < 18; b++) {
          const bPhase = ((t - 2.85) * 2.8 + b * 0.19) % 1;
          const bx = vicX + Math.sin(b * 2.3) * (12 + bPhase * 52);
          const by = vicY + cutY - Math.sin(bPhase * Math.PI) * (54 + (b % 4) * 18) + bPhase * 42;
          ctx.fillStyle = b % 3 === 0 ? '#7f1d1d' : b % 2 === 0 ? '#dc2626' : '#ef4444';
          ctx.fillRect(bx - 3, by - 3, 6, 6);
        }
        ctx.restore();
      }

      // Bottom half (stays rooted on the floor)
      ctx.save();
      ctx.globalAlpha = dissolveAlpha;
      ctx.translate(vicX, vicY);
      ctx.beginPath();
      ctx.rect(-180, cutY, 360, 220);
      ctx.clip();
      ctx.scale(vicZoom, vicZoom);
      drawPokemonSprite(ctx, {
        species: fc.victim, x: 0, y: 0, z: 0, facingX: -1, facingY: 0,
        animTime: 0, isMoving: false, isCharging: false, isCasting: false,
        hitFlashTimer: t < 3.05 ? 0.14 : 0, invulnTimer: 0, isEnemy: true,
      });
      ctx.restore();

      // Top half (slides off diagonally and topples to the ground!)
      ctx.save();
      ctx.globalAlpha = dissolveAlpha;
      const topOffX = slideP * 54;
      const topOffY = slideP * slideP * 52;
      const topRot = slideP * 0.95;
      ctx.translate(vicX + topOffX, vicY + topOffY);
      ctx.rotate(topRot);
      ctx.beginPath();
      ctx.rect(-180, -260, 360, 260 + cutY);
      ctx.clip();
      ctx.scale(vicZoom, vicZoom);
      drawPokemonSprite(ctx, {
        species: fc.victim, x: 0, y: 0, z: 0, facingX: -1, facingY: 0,
        animTime: 0, isMoving: false, isCharging: false, isCasting: false,
        hitFlashTimer: t < 3.05 ? 0.14 : 0, invulnTimer: 0, isEnemy: true,
      });
      ctx.restore();
    } else {
      ctx.save();
      ctx.globalAlpha = dissolveAlpha;
      ctx.translate(vicX + dazeSway, vicY);

      // Acid melt squashes, Detonate swells, Boulder Crush pancakes flat, Devour Chomp swallows!
      let sx = 1;
      let sy = 1;
      if (fc.variant === 'acid_melt' && t >= 2.45) {
        const meltP = Math.min(1, (t - 2.45) / 2.2);
        sx = 1 + meltP * 0.45;
        sy = Math.max(0.28, 1 - meltP * 0.68);
      } else if (fc.variant === 'detonate_gibs' && t >= 2.35) {
        const swellP = Math.min(1, (t - 2.35) / 2.3);
        const pulse = 1 + Math.sin(t * 28) * 0.08 * swellP;
        sx = (1 + swellP * 0.62) * pulse;
        sy = (1 + swellP * 0.52) * pulse;
      } else if (fc.variant === 'boulder_crush' && t >= 2.75) {
        // Pancaked completely flat under the giant rock!
        const flatP = Math.min(1, (t - 2.75) / 0.16);
        sx = 1 + flatP * 1.15;
        sy = Math.max(0.08, 1 - flatP * 0.92);
      } else if (fc.variant === 'devour_chomp' && t >= 2.65) {
        // Chomp-swallowed into the winner's jaws!
        const eatP = Math.min(1, (t - 2.65) / 1.45);
        sx = Math.max(0.02, 1 - eatP);
        sy = Math.max(0.02, 1 - eatP);
      }
      ctx.scale(sx, sy);

      if (showSkeleton && skeletonImg) {
        const skH = Math.round(vicMetrics.drawHeight * vicZoom);
        const skW = Math.round((skeletonImg.width / Math.max(1, skeletonImg.height)) * skH);
        const glowR = Math.max(36, Math.round(skH * 0.78));
        const glowGrad = ctx.createRadialGradient(0, -skH * 0.45, 6, 0, -skH * 0.45, glowR);
        if (fc.variant === 'high_voltage') {
          glowGrad.addColorStop(0, 'rgba(254, 240, 138, 0.92)');
          glowGrad.addColorStop(0.5, 'rgba(56, 189, 248, 0.55)');
          glowGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
        } else if (fc.variant === 'acid_melt') {
          glowGrad.addColorStop(0, 'rgba(163, 230, 53, 0.85)');
          glowGrad.addColorStop(0.55, 'rgba(22, 163, 74, 0.45)');
          glowGrad.addColorStop(1, 'rgba(22, 163, 74, 0)');
        } else {
          glowGrad.addColorStop(0, 'rgba(186, 230, 253, 0.76)');
          glowGrad.addColorStop(
            0.55,
            fc.variant === 'psychic_crush' ? 'rgba(192, 132, 252, 0.42)' : 'rgba(251, 146, 60, 0.38)',
          );
          glowGrad.addColorStop(1, 'rgba(239, 68, 68, 0)');
        }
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
          isCharging: fc.variant === 'detonate_gibs' && isHitPhase,
          isCasting: false,
          hitFlashTimer: isHitPhase ? 0.14 : 0,
          invulnTimer: 0,
          isEnemy: true,
        });
      }
      ctx.restore();
    }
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
    } else if (fc.variant === 'acid_melt') {
      // Reptile-style Acid Melt: neon-green corrosive stream + melting flesh & bubbling acid puddle!
      const startX = winX + 34;
      const startY = winY - 38;
      for (let i = 0; i < 14; i++) {
        const frac = (i / 13) * bp;
        const ax = startX + (vicX - startX) * frac;
        const ay = startY + (vicY - 42 - startY) * frac + Math.sin(t * 14 + i) * 9;
        const r = 10 + frac * 14;
        ctx.fillStyle = i % 2 === 0 ? '#84cc16' : '#a3e635';
        ctx.beginPath();
        ctx.arc(ax, ay, r, 0, Math.PI * 2);
        ctx.fill();
      }
      if (bp >= 0.55) {
        // Dripping melted skin & crimson-acid sludge running down onto a bubbling puddle
        const poolW = 36 + Math.min(1, (t - 2.45) / 2.0) * 110;
        ctx.fillStyle = 'rgba(132, 204, 22, 0.86)';
        ctx.beginPath();
        ctx.ellipse(vicX, vicY + 8, poolW, 18, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(185, 28, 28, 0.68)';
        ctx.beginPath();
        ctx.ellipse(vicX + 6, vicY + 10, poolW * 0.65, 11, 0, 0, Math.PI * 2);
        ctx.fill();
        for (let d = 0; d < 12; d++) {
          const dx = vicX + (d - 5.5) * 12;
          const dripLen = 14 + ((t * 58 + d * 17) % 62);
          ctx.fillStyle = d % 3 === 0 ? '#dc2626' : '#84cc16';
          ctx.fillRect(dx - 3, vicY - 68, 6, dripLen);
          // Rising acid steam bubbles
          const by = vicY + 4 - ((t * 48 + d * 19) % 52);
          ctx.fillStyle = '#d9f99d';
          ctx.beginPath();
          ctx.arc(dx, by, 3 + (d % 3), 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else if (fc.variant === 'bisect_slash') {
      // Kung Lao / Scorpion-style Bisection: blinding crimson blade slash straight across the torso!
      const slashP = Math.min(1, (t - 2.15) / 0.55);
      const cutY = vicY - 46;
      if (t >= 2.15 && t <= 3.15) {
        ctx.save();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 10 * (1 - Math.max(0, t - 2.75) / 0.4);
        ctx.shadowColor = '#ef4444';
        ctx.shadowBlur = 18;
        ctx.beginPath();
        ctx.moveTo(vicX - 150, cutY - 22);
        ctx.lineTo(vicX - 150 + 300 * slashP, cutY + 14 * slashP);
        ctx.stroke();
        ctx.strokeStyle = '#dc2626';
        ctx.lineWidth = 4;
        ctx.stroke();
        ctx.restore();
      }
      if (bloodImg && t >= 2.8) {
        ctx.globalAlpha = 0.85 * bFade;
        ctx.drawImage(bloodImg, vicX - 58, vicY - 88, 116, 132);
      }
    } else if (fc.variant === 'abyss_drown') {
      // Rain-style Drowning: swirling high-pressure water sphere traps & crushes the victim!
      const sphereR = 24 + Math.min(1, (t - 2.1) / 0.85) * 68;
      const crushP = t > 4.2 ? Math.min(1, (t - 4.2) / 0.65) : 0;
      const rNow = sphereR * (1 - crushP * 0.45);
      const cy = vicY - 46;
      const wGrad = ctx.createRadialGradient(vicX - 16, cy - 18, 8, vicX, cy, rNow);
      wGrad.addColorStop(0, 'rgba(125, 211, 252, 0.55)');
      wGrad.addColorStop(0.65, crushP > 0.2 ? 'rgba(153, 27, 27, 0.72)' : 'rgba(14, 116, 144, 0.76)');
      wGrad.addColorStop(1, 'rgba(8, 47, 73, 0.92)');
      ctx.fillStyle = wGrad;
      ctx.beginPath();
      ctx.arc(vicX, cy, rNow, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#bae6fd';
      ctx.lineWidth = 3;
      ctx.stroke();
      // Frantic rising oxygen bubbles inside the water sphere
      for (let b = 0; b < 14; b++) {
        const bx = vicX + Math.sin(t * 5 + b * 1.7) * (rNow * 0.58);
        const by = cy + rNow * 0.6 - ((t * 68 + b * 23) % (rNow * 1.25));
        ctx.strokeStyle = '#e0f2fe';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(bx, by, 3 + (b % 4) * 1.5, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else if (fc.variant === 'high_voltage') {
      // Raiden-style Electrocution: jagged lightning bolts crashing from the sky through the victim!
      for (let bolt = 0; bolt < 3; bolt++) {
        ctx.save();
        ctx.strokeStyle = bolt === 0 ? '#ffffff' : bolt === 1 ? '#fde047' : '#38bdf8';
        ctx.lineWidth = bolt === 0 ? 5 : 3;
        ctx.shadowColor = '#38bdf8';
        ctx.shadowBlur = 14;
        ctx.beginPath();
        let lx = vicX + (bolt - 1) * 32;
        let ly = 0;
        ctx.moveTo(lx, ly);
        const steps = 10;
        for (let s = 1; s <= steps; s++) {
          const frac = s / steps;
          const jitter = s === steps ? 0 : Math.sin(t * 48 + s * 3.1 + bolt * 2) * 26;
          lx = vicX + (bolt - 1) * 28 * (1 - frac) + jitter;
          ly = (vicY - 24) * frac;
          ctx.lineTo(lx, ly);
        }
        ctx.stroke();
        ctx.restore();
      }
      // Crackling electric sparks around the fried body
      for (let sp = 0; sp < 14; sp++) {
        const ang = t * 14 + sp * 0.9;
        const rad = 24 + ((sp * 17 + t * 80) % 62);
        ctx.fillStyle = sp % 2 === 0 ? '#fef08a' : '#38bdf8';
        ctx.fillRect(vicX + Math.cos(ang) * rad - 3, vicY - 46 + Math.sin(ang) * rad - 3, 6, 6);
      }
    } else if (fc.variant === 'detonate_gibs') {
      // Sektor/Cyrax-style Overload Explosion: glowing red fracture cracks building to detonation!
      const buildP = Math.min(1, (t - 2.1) / 2.6);
      const glowR = 32 + buildP * 92;
      const g = ctx.createRadialGradient(vicX, vicY - 44, 6, vicX, vicY - 44, glowR);
      g.addColorStop(0, `rgba(255, 255, 255, ${0.4 + buildP * 0.5})`);
      g.addColorStop(0.45, `rgba(239, 68, 68, ${0.35 + buildP * 0.5})`);
      g.addColorStop(1, 'rgba(153, 27, 27, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(vicX, vicY - 44, glowR, 0, Math.PI * 2);
      ctx.fill();
      // Glowing crack rays radiating from the swelling victim
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 2 + buildP * 3;
      for (let r = 0; r < 8; r++) {
        const ang = (Math.PI * 2 * r) / 8 + Math.sin(t * 16 + r) * 0.08;
        ctx.beginPath();
        ctx.moveTo(vicX, vicY - 44);
        ctx.lineTo(vicX + Math.cos(ang) * (24 + buildP * 76), vicY - 44 + Math.sin(ang) * (24 + buildP * 76));
        ctx.stroke();
      }
    } else if (fc.variant === 'devour_chomp') {
      // Giant snapping pixel jaws chomping down 3 times on the victim with crimson splashes!
      const chompCycle = ((t - 2.1) * 1.45) % 1;
      const jawGap = Math.abs(Math.cos(chompCycle * Math.PI)) * 52;
      const jx = vicX;
      const jy = vicY - 46;

      // Upper jaw & jagged white fangs
      ctx.save();
      ctx.fillStyle = '#450a0a';
      ctx.fillRect(jx - 68, jy - jawGap - 22, 136, 22);
      ctx.fillStyle = '#f8fafc';
      for (let tooth = 0; tooth < 6; tooth++) {
        const tx = jx - 56 + tooth * 22;
        ctx.beginPath();
        ctx.moveTo(tx, jy - jawGap);
        ctx.lineTo(tx + 10, jy - jawGap + 24);
        ctx.lineTo(tx + 20, jy - jawGap);
        ctx.closePath();
        ctx.fill();
      }
      // Lower jaw & jagged white fangs
      ctx.fillStyle = '#450a0a';
      ctx.fillRect(jx - 68, jy + jawGap, 136, 22);
      ctx.fillStyle = '#f8fafc';
      for (let tooth = 0; tooth < 6; tooth++) {
        const tx = jx - 56 + tooth * 22;
        ctx.beginPath();
        ctx.moveTo(tx, jy + jawGap);
        ctx.lineTo(tx + 10, jy + jawGap - 24);
        ctx.lineTo(tx + 20, jy + jawGap);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // Crimson chomp splash whenever jaws snap shut!
      if (jawGap < 18 || t >= 3.2) {
        for (let b = 0; b < 14; b++) {
          const ang = (Math.PI * 2 * b) / 14 + t * 2;
          const dist = 24 + ((t * 140 + b * 29) % 72);
          ctx.fillStyle = b % 2 === 0 ? '#dc2626' : '#ef4444';
          ctx.fillRect(jx + Math.cos(ang) * dist - 4, jy + Math.sin(ang) * dist * 0.7 - 4, 8, 8);
        }
      }
      if (bloodImg && t >= 2.75) {
        ctx.globalAlpha = 0.85 * bFade;
        ctx.drawImage(bloodImg, vicX - 58, vicY - 88, 116, 130);
      }
    } else if (fc.variant === 'boulder_crush') {
      // Giant jagged pixel boulder drops from the sky, bounces, and SLAMS down again!
      let rockY = -120;
      if (t < 2.85) {
        const dropP = Math.min(1, (t - 2.1) / 0.75);
        rockY = -110 + (vicY - 44 - -110) * (dropP * dropP);
      } else if (t < 3.65) {
        const bounceP = (t - 2.85) / 0.8;
        rockY = vicY - 44 - Math.sin(bounceP * Math.PI) * 145;
      } else {
        rockY = vicY - 44;
      }

      // Crimson blood pool oozing out from underneath the giant rock!
      if (t >= 2.8) {
        const oozeW = 48 + Math.min(1, (t - 2.8) / 1.4) * 115;
        ctx.fillStyle = '#991b1b';
        ctx.beginPath();
        ctx.ellipse(vicX, vicY + 8, oozeW, 18, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#dc2626';
        ctx.beginPath();
        ctx.ellipse(vicX, vicY + 6, oozeW * 0.75, 11, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Massive multi-tone pixel boulder
      ctx.save();
      ctx.translate(vicX, rockY);
      ctx.fillStyle = '#44403c';
      ctx.beginPath();
      ctx.moveTo(-88, -14);
      ctx.lineTo(-64, -74);
      ctx.lineTo(10, -86);
      ctx.lineTo(74, -56);
      ctx.lineTo(92, 6);
      ctx.lineTo(66, 54);
      ctx.lineTo(-56, 56);
      ctx.lineTo(-86, 30);
      ctx.closePath();
      ctx.fill();
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#1c1917';
      ctx.stroke();

      // Lighter rock facet highlight & dark cracks
      ctx.fillStyle = '#78716c';
      ctx.beginPath();
      ctx.moveTo(-54, -62);
      ctx.lineTo(8, -74);
      ctx.lineTo(48, -44);
      ctx.lineTo(14, -18);
      ctx.lineTo(-44, -22);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#292524';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-36, -10);
      ctx.lineTo(12, 8);
      ctx.lineTo(46, -12);
      ctx.moveTo(12, 8);
      ctx.lineTo(4, 40);
      ctx.stroke();
      // Blood smear on bottom of boulder after first slam
      if (t >= 2.85) {
        ctx.fillStyle = '#b91c1c';
        ctx.fillRect(-54, 42, 114, 12);
      }
      ctx.restore();
    } else if (fc.variant === 'gun_execute') {
      // Winner pulls out a retro pixel heavy pistol and unloads 5 rapid-fire rounds!
      const gunX = winX + 46;
      const gunY = winY - 46;
      const shotTimes = [2.32, 2.74, 3.16, 3.58, 4.18];
      let recoil = 0;
      let flashAlpha = 0;
      for (const st of shotTimes) {
        const dtShot = t - st;
        if (dtShot >= 0 && dtShot < 0.16) {
          recoil = Math.max(recoil, (1 - dtShot / 0.16) * 10);
          flashAlpha = Math.max(flashAlpha, 1 - dtShot / 0.16);
        }
      }

      // Draw retro pixel handgun (barrel, slide, grip, trigger guard)
      ctx.save();
      ctx.translate(gunX - recoil, gunY);
      ctx.rotate(-recoil * 0.025);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(-6, -10, 48, 16); // outline barrel
      ctx.fillRect(-6, 4, 18, 22); // outline grip
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(-2, -7, 41, 10); // metallic silver slide
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(0, -6, 38, 4); // top shine
      ctx.fillStyle = '#334155';
      ctx.fillRect(-2, 5, 12, 18); // dark grip
      ctx.fillStyle = '#475569';
      ctx.fillRect(10, 5, 10, 8); // trigger guard
      ctx.restore();

      // Bright muzzle flash & bullet tracer streak across the arena!
      if (flashAlpha > 0) {
        ctx.save();
        ctx.globalAlpha = flashAlpha;
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(gunX + 46, gunY - 2, 18 * flashAlpha, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(gunX + 46, gunY - 2, 9 * flashAlpha, 0, Math.PI * 2);
        ctx.fill();
        // Bullet tracer line to victim
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(gunX + 52, gunY - 2);
        ctx.lineTo(vicX + 18, vicY - 46 + (Math.random() - 0.5) * 18);
        ctx.stroke();
        ctx.restore();
      }

      // Arcing golden brass shell casings ejecting from the slide + crimson blood exit bursts!
      for (let i = 0; i < shotTimes.length; i++) {
        const dtShot = t - shotTimes[i];
        if (dtShot <= 0) continue;
        // Ejected brass shell casing
        const cx = gunX + 12 - dtShot * 55;
        const cy = gunY - 12 - dtShot * 95 + 0.5 * 360 * dtShot * dtShot;
        if (cy < height * 0.78) {
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(dtShot * 14);
          ctx.fillStyle = '#facc15';
          ctx.fillRect(-4, -2, 8, 4);
          ctx.restore();
        }
        // Exit blood spray punching out behind the victim!
        if (dtShot < 0.42) {
          const sp = dtShot / 0.42;
          for (let b = 0; b < 7; b++) {
            const bx = vicX + 18 + sp * (46 + (b % 3) * 28);
            const by = vicY - 52 + (b - 3) * 9 + sp * sp * 28;
            ctx.fillStyle = b % 2 === 0 ? '#dc2626' : '#991b1b';
            ctx.fillRect(bx - 3, by - 3, 6, 6);
          }
        }
      }
      if (bloodImg && t >= 2.75) {
        ctx.globalAlpha = 0.85 * bFade;
        ctx.drawImage(bloodImg, vicX - 42, vicY - 88, 120, 134);
      }
    }

    ctx.restore();
  }

  // Heavy white-crimson impact flash (4.82s - 5.34s)
  if (t >= 4.82 && t <= 5.34) {
    const fAlpha = 1 - Math.abs(t - 5.05) / 0.28;
    if (fAlpha > 0) {
      ctx.fillStyle =
        fc.variant === 'acid_melt'
          ? `rgba(190, 242, 100, ${Math.min(0.88, fAlpha)})`
          : fc.variant === 'high_voltage'
            ? `rgba(186, 230, 253, ${Math.min(0.92, fAlpha)})`
            : `rgba(255, 210, 210, ${Math.min(0.88, fAlpha)})`;
      ctx.fillRect(-20, -20, width + 40, height + 40);
    }
  }

  // 6. Phase 3 (4.92s - 8.20s): Flying Pixel Bones/Gibs + Lingering Blood Splatter & Slow-Oozing Blood Curtains!
  if (t >= 4.92) {
    const bt = t - 4.92;
    const splatPop = Math.min(1, bt / 0.22);
    const slowSlide = bt * 15; // Slow dramatic ooze down the screen over 3+ seconds!

    ctx.save();
    ctx.imageSmoothingEnabled = false;

    // MK-style exploding pixelated ribs, bones & crimson chunks arcing across the arena!
    const gibCount = fc.variant === 'detonate_gibs' ? 26 : 14;
    for (let gIdx = 0; gIdx < gibCount; gIdx++) {
      const seedAngle = -Math.PI * 0.88 + (gIdx / Math.max(1, gibCount - 1)) * Math.PI * 0.76;
      const speed = 130 + ((gIdx * 53) % 210);
      const vx = Math.cos(seedAngle) * speed;
      const vy = Math.sin(seedAngle) * speed - 90;
      const gx = vicX + vx * bt;
      const rawGy = vicY - 40 + vy * bt + 0.5 * 520 * bt * bt;
      const floorY = height * 0.72 + ((gIdx * 19) % 44);
      const gy = Math.min(floorY, rawGy);
      const isBone = gIdx % 3 === 0;
      ctx.save();
      ctx.translate(gx, gy);
      ctx.rotate(rawGy < floorY ? bt * (4 + (gIdx % 5)) : (gIdx % 4) * 0.7);
      if (isBone) {
        // Pixel bone / rib fragment
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(-7, -2.5, 14, 5);
        ctx.fillRect(-8, -4.5, 4, 9);
        ctx.fillRect(4, -4.5, 4, 9);
      } else {
        // Pixel crimson/acid chunk
        ctx.fillStyle =
          fc.variant === 'acid_melt' && gIdx % 2 === 0
            ? '#84cc16'
            : gIdx % 2 === 0
              ? '#dc2626'
              : '#7f1d1d';
        const sz = 7 + (gIdx % 4) * 2;
        ctx.fillRect(-sz / 2, -sz / 2, sz, sz);
      }
      ctx.restore();
    }

    const curtainBase = Math.min(28, bt * 15);
    ctx.fillStyle = fc.variant === 'acid_melt' ? 'rgba(77, 124, 15, 0.88)' : 'rgba(153, 27, 27, 0.88)';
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
