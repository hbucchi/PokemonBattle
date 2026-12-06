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

export interface FatalityTrainerDespair {
  trainerName: string;
  trainerSpriteId: string;
  cryLine: string;
  trainerGender: 'male' | 'female';
}

export interface FatalityCutsceneState {
  winner: PokemonSpecies;
  victim: PokemonSpecies;
  variant: FatalityVariant;
  screamId: string;
  elapsed: number;
  duration: number;
  trainerDespair?: FatalityTrainerDespair;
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
  for (const id of [
    'vfx_fire',
    'vfx_water',
    'vfx_grass',
    'vfx_psychic',
    'vfx_drop_electric',
    'vfx_orb_electric',
    'vfx_drop_poison',
    'vfx_orb_poison',
    'vfx_drop_water',
    'vfx_orb_water',
    'vfx_drop_fire',
    'vfx_orb_fire',
    'skeleton_pidgey',
    'skeleton_rattata',
    'skeleton_charmander',
    'skeleton_quadruped',
    'fatality_blood_splatter',
    'fatality_skull',
    'fatality_jaws',
    'fatality_boulder',
    'fatality_gun',
    'fatality_jaws_anim',
    'fatality_gun_anim',
    'fatality_acid_anim',
    'fatality_lightning_anim',
    'fatality_explosion_anim',
  ]) {
    getFatalitySprite(id);
  }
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
  const jawsImg = getFatalitySprite('fatality_jaws');
  const boulderImg = getFatalitySprite('fatality_boulder');
  const gunImg = getFatalitySprite('fatality_gun');
  const jawsAnim = getFatalitySprite('fatality_jaws_anim');
  const gunAnim = getFatalitySprite('fatality_gun_anim');
  const acidAnim = getFatalitySprite('fatality_acid_anim');
  const lightningAnim = getFatalitySprite('fatality_lightning_anim');
  const explosionAnim = getFatalitySprite('fatality_explosion_anim');
  const poisonDropImg = getFatalitySprite('vfx_drop_poison');
  const poisonOrbImg = getFatalitySprite('vfx_orb_poison');
  const elecDropImg = getFatalitySprite('vfx_drop_electric');
  const elecOrbImg = getFatalitySprite('vfx_orb_electric');
  const waterDropImg = getFatalitySprite('vfx_drop_water');
  const fireOrbImg = getFatalitySprite('vfx_orb_fire');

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
      // Animated 4-frame Gemini pixel-art Acid Melt!
      const startX = winX + 34;
      const startY = winY - 38;
      for (let i = 0; i < 10; i++) {
        const frac = (i / 9) * bp;
        const ax = startX + (vicX - startX) * frac;
        const ay = startY + (vicY - 42 - startY) * frac + Math.sin(t * 14 + i) * 9;
        const sz = 28 + frac * 30;
        if (poisonOrbImg) {
          ctx.drawImage(poisonOrbImg, ax - sz / 2, ay - sz / 2, sz, sz);
        }
      }
      if (bp >= 0.45 && acidAnim) {
        const frame = Math.min(3, Math.floor(((t - 2.35) / 2.2) * 4));
        const fw = Math.floor(acidAnim.naturalWidth / 4);
        const fh = acidAnim.naturalHeight;
        ctx.save();
        ctx.globalAlpha = 0.96 * bFade;
        ctx.drawImage(acidAnim, frame * fw, 0, fw, fh, vicX - 102, vicY - 118, 204, 152);
        ctx.restore();
      } else if (bp >= 0.55 && poisonDropImg) {
        for (let d = 0; d < 5; d++) {
          const dx = vicX + (d - 2) * 28;
          const dy = vicY - 70 + ((t * 95 + d * 24) % 68);
          ctx.drawImage(poisonDropImg, dx - 24, dy - 24, 48, 48);
        }
      }
    } else if (fc.variant === 'bisect_slash') {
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
      const sphereR = 24 + Math.min(1, (t - 2.1) / 0.85) * 68;
      const crushP = t > 4.2 ? Math.min(1, (t - 4.2) / 0.65) : 0;
      const rNow = sphereR * (1 - crushP * 0.45);
      const cy = vicY - 46;
      if (waterDropImg) {
        ctx.save();
        ctx.globalAlpha = 0.72 * bFade;
        ctx.drawImage(waterDropImg, vicX - rNow * 1.15, cy - rNow * 1.15, rNow * 2.3, rNow * 2.3);
        ctx.restore();
      }
      const wGrad = ctx.createRadialGradient(vicX - 16, cy - 18, 8, vicX, cy, rNow);
      wGrad.addColorStop(0, 'rgba(125, 211, 252, 0.45)');
      wGrad.addColorStop(0.65, crushP > 0.2 ? 'rgba(153, 27, 27, 0.68)' : 'rgba(14, 116, 144, 0.65)');
      wGrad.addColorStop(1, 'rgba(8, 47, 73, 0.86)');
      ctx.fillStyle = wGrad;
      ctx.beginPath();
      ctx.arc(vicX, cy, rNow, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#bae6fd';
      ctx.lineWidth = 3;
      ctx.stroke();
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
      // Animated 4-frame Gemini pixel-art High-Voltage Electrocution!
      if (lightningAnim) {
        const frame = Math.floor((t - 2.1) * 10) % 4;
        const fw = Math.floor(lightningAnim.naturalWidth / 4);
        const fh = lightningAnim.naturalHeight;
        ctx.save();
        ctx.globalAlpha = 0.96 * bFade;
        ctx.drawImage(lightningAnim, frame * fw, 0, fw, fh, vicX - 110, 0, 220, vicY + 28);
        ctx.restore();
      } else if (elecDropImg) {
        for (let col = -1; col <= 1; col++) {
          const jitter = Math.sin(t * 42 + col * 3) * 10;
          ctx.drawImage(elecDropImg, vicX + col * 28 + jitter - 42, 0, 84, vicY + 12);
        }
      }
      if (elecOrbImg) {
        for (let sp = 0; sp < 6; sp++) {
          const ang = t * 10 + (Math.PI * 2 * sp) / 6;
          const rad = 32 + Math.sin(t * 14 + sp) * 20;
          ctx.drawImage(elecOrbImg, vicX + Math.cos(ang) * rad - 24, vicY - 46 + Math.sin(ang) * rad - 24, 48, 48);
        }
      }
    } else if (fc.variant === 'detonate_gibs') {
      // Animated 4-frame Gemini pixel-art Gore Explosion!
      const buildP = Math.min(1, (t - 2.1) / 2.6);
      if (explosionAnim) {
        const frame = Math.min(3, Math.floor(buildP * 4));
        const fw = Math.floor(explosionAnim.naturalWidth / 4);
        const fh = explosionAnim.naturalHeight;
        const sz = 140 + buildP * 110;
        ctx.save();
        ctx.globalAlpha = 0.96 * bFade;
        ctx.drawImage(explosionAnim, frame * fw, 0, fw, fh, vicX - sz / 2, vicY - 48 - sz / 2, sz, sz);
        ctx.restore();
      } else if (fireOrbImg) {
        const sz = 68 + buildP * 120;
        ctx.save();
        ctx.globalAlpha = 0.72 * bFade;
        ctx.translate(vicX, vicY - 44);
        ctx.rotate(t * 5);
        ctx.drawImage(fireOrbImg, -sz / 2, -sz / 2, sz, sz);
        ctx.restore();
      }
    } else if (fc.variant === 'devour_chomp') {
      // Animated 4-frame Gemini pixel-art Monster Jaws chomping down!
      const chompCycle = ((t - 2.1) * 1.65) % 1;
      const frame = Math.min(3, Math.floor(chompCycle * 4));
      const snap = Math.abs(Math.cos(chompCycle * Math.PI));
      const crunchShake = frame >= 2 ? Math.sin(t * 75) * 6 : 0;
      const jx = vicX - 10 + crunchShake;
      const jy = vicY - 56 + (frame >= 2 ? Math.cos(t * 68) * 4 : 0);
      if (jawsAnim) {
        const fw = Math.floor(jawsAnim.naturalWidth / 4);
        const fh = jawsAnim.naturalHeight;
        ctx.save();
        ctx.translate(jx, jy);
        ctx.drawImage(jawsAnim, frame * fw, 0, fw, fh, -106, -106, 212, 212);
        ctx.restore();
      } else if (jawsImg) {
        ctx.save();
        ctx.translate(jx, jy);
        ctx.rotate((1 - snap) * -0.14);
        ctx.scale(0.86 + (1 - snap) * 0.3, 0.64 + snap * 0.56);
        ctx.drawImage(jawsImg, -98, -103, 196, 206);
        ctx.restore();
      }
      if (bloodImg && (frame >= 2 || t >= 2.65)) {
        ctx.save();
        ctx.globalAlpha = 0.9 * bFade;
        ctx.translate(vicX, vicY - 32);
        ctx.drawImage(bloodImg, -64, -68, 128, 142);
        ctx.restore();
      }
    } else if (fc.variant === 'boulder_crush') {
      // Animated tumbling giant boulder dropping from the sky, squashing on impact with shockwave rings!
      let rockY = -120;
      let rockRot = (t - 2.1) * 4.5;
      let squashX = 1;
      let squashY = 1;
      let impactWave = 0;
      if (t < 2.82) {
        const dropP = Math.min(1, (t - 2.1) / 0.72);
        rockY = -110 + (vicY - 56 - -110) * (dropP * dropP);
        squashX = 0.92;
        squashY = 1.12;
      } else if (t < 3.6) {
        const bounceP = (t - 2.82) / 0.78;
        rockY = vicY - 56 - Math.sin(bounceP * Math.PI) * 155;
        if (bounceP < 0.16) {
          squashX = 1.24;
          squashY = 0.78;
          impactWave = bounceP / 0.16;
        }
      } else {
        const settle = Math.min(1, (t - 3.6) / 0.22);
        rockY = vicY - 56;
        rockRot = 3.2;
        squashX = 1 + (1 - settle) * 0.22;
        squashY = 1 - (1 - settle) * 0.18;
        impactWave = settle < 1 ? settle : 0;
      }

      if (impactWave > 0) {
        ctx.save();
        ctx.strokeStyle = `rgba(248, 250, 252, ${1 - impactWave})`;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.ellipse(vicX, vicY + 6, 40 + impactWave * 140, 12 + impactWave * 36, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      if (t >= 2.8) {
        const oozeW = 48 + Math.min(1, (t - 2.8) / 1.4) * 124;
        ctx.fillStyle = '#991b1b';
        ctx.beginPath();
        ctx.ellipse(vicX, vicY + 8, oozeW, 19, 0, 0, Math.PI * 2);
        ctx.fill();
        if (bloodImg) {
          ctx.drawImage(bloodImg, vicX - 92, vicY - 40, 184, 90);
        }
      }

      if (boulderImg) {
        ctx.save();
        ctx.translate(vicX, rockY);
        ctx.scale(squashX, squashY);
        ctx.rotate(rockRot);
        ctx.drawImage(boulderImg, -96, -96, 192, 192);
        ctx.restore();
      }
    } else if (fc.variant === 'gun_execute') {
      // Animated 4-frame Gemini pixel-art Gun Execution!
      const gunX = winX + 46;
      const gunY = winY - 46;
      const shotTimes = [2.32, 2.74, 3.16, 3.58, 4.18];
      let recoil = 0;
      let flashAlpha = 0;
      let gunFrame = 0;
      for (const st of shotTimes) {
        const dtShot = t - st;
        if (dtShot >= 0 && dtShot < 0.34) {
          if (dtShot < 0.08) {
            gunFrame = 1; // Muzzle flash frame!
            recoil = 10;
            flashAlpha = 1;
          } else if (dtShot < 0.18) {
            gunFrame = 2; // Recoil + shell eject frame!
            recoil = 13 * (1 - (dtShot - 0.08) / 0.1);
            flashAlpha = 0.4;
          } else {
            gunFrame = 3; // Smoking barrel frame!
            recoil = 2;
          }
        }
      }

      ctx.save();
      ctx.translate(gunX - recoil, gunY - recoil * 0.22);
      ctx.rotate(-recoil * 0.025);
      if (gunAnim) {
        const fw = Math.floor(gunAnim.naturalWidth / 4);
        const fh = gunAnim.naturalHeight;
        ctx.drawImage(gunAnim, gunFrame * fw, 0, fw, fh, -24, -46, 112, 92);
      } else if (gunImg) {
        ctx.drawImage(gunImg, -14, -22, 86, 49);
      }
      ctx.restore();

      if (flashAlpha > 0) {
        ctx.save();
        ctx.globalAlpha = flashAlpha;
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 4.5;
        ctx.beginPath();
        ctx.moveTo(gunX + 70, gunY - 10);
        ctx.lineTo(vicX + 18, vicY - 46 + (Math.random() - 0.5) * 18);
        ctx.stroke();
        ctx.restore();
      }

      for (let i = 0; i < shotTimes.length; i++) {
        const dtShot = t - shotTimes[i];
        if (dtShot <= 0) continue;
        if (dtShot < 0.42) {
          const sp = dtShot / 0.42;
          for (let b = 0; b < 7; b++) {
            const bx = vicX + 18 + sp * (48 + (b % 3) * 28);
            const by = vicY - 52 + (b - 3) * 9 + sp * sp * 28;
            ctx.fillStyle = b % 2 === 0 ? '#dc2626' : '#991b1b';
            ctx.fillRect(bx - 3, by - 3, 6, 6);
          }
        }
      }
      if (bloodImg && t >= 2.75) {
        ctx.globalAlpha = 0.88 * bFade;
        ctx.drawImage(bloodImg, vicX - 42, vicY - 88, 124, 138);
      }
    }

    ctx.restore();
  }

  // 5B. Trainer crying in despair ("NOOOOOOOO!! PLEASE DON'T!!") when executing a trainer's Pokémon!
  if (fc.trainerDespair && t < 5.3) {
    const td = fc.trainerDespair;
    const trImg = getFatalitySprite(td.trainerSpriteId);
    const shakeX = Math.sin(t * 36) * 3.5;
    const shakeY = Math.cos(t * 28) * 2.2;
    const boxW = Math.min(350, width - 160);
    const boxX = width - boxW - 118;
    const boxY = 18;

    ctx.save();
    // Dramatic despair comic speech bubble
    ctx.fillStyle = '#fef2f2';
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 4;
    ctx.fillRect(boxX + shakeX * 0.5, boxY, boxW, 64);
    ctx.strokeRect(boxX + shakeX * 0.5, boxY, boxW, 64);
    ctx.fillStyle = '#991b1b';
    ctx.font = '900 11px ui-monospace, monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`${td.trainerName.toUpperCase()} (IN DESPAIR):`, boxX + 12 + shakeX * 0.5, boxY + 20);
    ctx.fillStyle = '#0f172a';
    ctx.font = '900 15px Impact, "Arial Black", sans-serif';
    ctx.fillText(td.cryLine, boxX + 12 + shakeX * 0.5, boxY + 46);

    // Shaking horrified trainer portrait on top-right
    if (trImg) {
      ctx.imageSmoothingEnabled = false;
      const isStrip = trImg.naturalWidth === 96 && trImg.naturalHeight === 48;
      if (isStrip) {
        ctx.drawImage(trImg, 0, 0, 32, 48, width - 98 + shakeX, 12 + shakeY, 64, 96);
      } else {
        const fit = Math.min(92 / Math.max(1, trImg.width), 92 / Math.max(1, trImg.height));
        const dw = Math.round(trImg.width * fit);
        const dh = Math.round(trImg.height * fit);
        ctx.drawImage(trImg, width - 58 - dw / 2 + shakeX, 14 + shakeY, dw, dh);
      }
    }
    // Flying blue pixel tear drops!
    ctx.fillStyle = '#38bdf8';
    for (let tear = 0; tear < 6; tear++) {
      const tp = (t * 2.2 + tear * 0.31) % 1;
      const side = tear % 2 === 0 ? -1 : 1;
      const tx = width - 62 + side * (16 + tp * 34);
      const ty = 38 - Math.sin(tp * Math.PI) * 16 + tp * 32;
      ctx.fillRect(tx, ty, 5, 5);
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
