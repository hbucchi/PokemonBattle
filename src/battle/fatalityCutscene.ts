import { PokemonSpecies } from '../data/pokemon';
import { computePokemonScale } from '../data/scale';
import { TYPE_COLORS } from '../data/types';
import { drawPokemonSprite } from '../sprites/spriteRenderer';

export type FatalityVariant =
  | 'fire_inferno'
  | 'bonfire_roast'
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
  { id: 'devour_chomp', icon: '🦷', name: 'DEVOUR ALIVE', desc: 'Winner lunges in and eats the foe little by little' },
  { id: 'bonfire_roast', icon: '🏕️', name: 'BONFIRE ROAST', desc: 'Roast the foe over a crackling bonfire to charred bones' },
  { id: 'boulder_crush', icon: '🪨', name: 'BOULDER CRUSH', desc: 'Smash the foe flat under a giant rock' },
  { id: 'bisect_slash', icon: '⚔️', name: 'CUT IN HALF', desc: 'Slice the enemy cleanly into two halves' },
  { id: 'acid_melt', icon: '🧪', name: 'ACID MELT', desc: 'Melt skin into a bubbling pool of acid' },
  { id: 'detonate_gibs', icon: '💥', name: 'EXPLODE', desc: 'Overload and blast ribs & gibs everywhere' },
  { id: 'fire_inferno', icon: '🔥', name: 'BURN ALIVE', desc: 'Incinerate down to a charred skeleton' },
  { id: 'high_voltage', icon: '⚡', name: 'ELECTROCUTE', desc: 'Sky lightning bolts leaving a charred skeleton' },
  { id: 'abyss_drown', icon: '🌊', name: 'DROWN', desc: 'Trap inside a crushing water orb until they vanish' },
  { id: 'dash_shred', icon: '💨', name: 'BLITZ SHRED', desc: 'Triple high-speed tearing slash passes' },
  { id: 'razor_storm', icon: '🍃', name: 'RAZOR STORM', desc: 'Vortex of spinning razor blades' },
  { id: 'psychic_crush', icon: '🔮', name: 'PSYCHIC CRUSH', desc: 'Telekinetically crush the foe out of existence' },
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
  const pool = new Set<FatalityVariant>(['gun_execute', 'devour_chomp', 'boulder_crush', 'bonfire_roast']);
  for (const t of winner.types) {
    if (t === 'fire') {
      pool.add('fire_inferno');
      pool.add('bonfire_roast');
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
  actorSlot: 1 | 2;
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

function getFatalityVfx(id: string): HTMLImageElement | null {
  const key = `vfx_file:${id}`;
  const cached = spriteCache.get(key);
  if (cached instanceof HTMLImageElement) return cached.naturalWidth > 0 ? cached : null;
  if (cached === 'loading' || cached === 'missing') return null;

  spriteCache.set(key, 'loading');
  const img = new Image();
  img.onload = () => spriteCache.set(key, img);
  img.onerror = () => spriteCache.set(key, 'missing');
  img.src = `./vfx/${id}.jpg`;
  return null;
}

function getPokemonSkeletonSheet(speciesId: string): HTMLImageElement | null {
  const key = `skel_151:${speciesId}`;
  const cached = spriteCache.get(key);
  if (cached instanceof HTMLImageElement) return cached.naturalWidth > 0 ? cached : null;
  if (cached === 'loading' || cached === 'missing') return null;

  spriteCache.set(key, 'loading');
  const img = new Image();
  img.onload = () => spriteCache.set(key, img);
  img.onerror = () => spriteCache.set(key, 'missing');
  img.src = `./sprites/skeletons/${speciesId}.png`;
  return null;
}

/**
 * Draws the exact per-Pokémon skeleton sprite in the EXACT same format, pose, shape, and size
 * as drawPokemonSprite (using column 2 side-view frame from public/sprites/skeletons/<id>.png).
 */
function drawExactPokemonSkeleton(
  ctx: CanvasRenderingContext2D,
  species: PokemonSpecies,
  x: number,
  y: number,
  zoom: number,
  facingX = -1,
  filter?: string,
): boolean {
  const sheet = getPokemonSkeletonSheet(species.id);
  if (!sheet) return false;
  const metrics = computePokemonScale(species.heightM, species.widthRatio);
  const fw = sheet.naturalWidth >= sheet.naturalHeight * 2 ? Math.floor(sheet.naturalWidth / 3) : sheet.naturalWidth;
  const sx = sheet.naturalWidth >= sheet.naturalHeight * 2 ? fw * 2 : 0;
  const drawW = metrics.drawWidth * zoom;
  const drawH = metrics.drawHeight * zoom;
  ctx.save();
  ctx.translate(x, y);
  if (facingX < 0) ctx.scale(-1, 1);
  if (filter) ctx.filter = filter;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(sheet, sx, 0, fw, sheet.naturalHeight, -drawW * 0.5, -drawH + 6 * zoom, drawW, drawH);
  ctx.restore();
  return true;
}

export function preloadFatalitySprites(): void {
  for (const id of [
    'fatality_slash_arc',
    'fatality_slash_bg',
    'fatality_inferno_pillar',
    'fatality_inferno_bg',
  ]) {
    getFatalityVfx(id);
  }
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

function drawCinematicLetterboxAndBanner(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  t: number,
  bannerStartT: number,
  winnerName: string,
  subtitle: string,
): void {
  // Crisp anime letterbox bars
  ctx.fillStyle = 'rgba(0, 0, 0, 0.92)';
  ctx.fillRect(0, 0, width, 36);
  ctx.fillRect(0, height - 36, width, 36);

  if (t >= bannerStartT) {
    const p = Math.min(1, (t - bannerStartT) / 0.24);
    const scale = 1.35 - p * 0.35;
    ctx.save();
    ctx.translate(width * 0.5, 86);
    ctx.scale(scale, scale);
    ctx.textAlign = 'center';
    ctx.font = '900 54px Impact, "Arial Black", sans-serif';
    ctx.lineWidth = 9;
    ctx.strokeStyle = '#090204';
    ctx.strokeText('FATALITY', 0, 0);
    ctx.fillStyle = '#ef4444';
    ctx.fillText('FATALITY', 0, 0);

    ctx.font = '800 17px system-ui, -apple-system, sans-serif';
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#090204';
    const sub = `${winnerName.toUpperCase()} WINS — ${subtitle}`;
    ctx.strokeText(sub, 0, 28);
    ctx.fillStyle = '#fef08a';
    ctx.fillText(sub, 0, 28);
    ctx.restore();
  }
}

/**
 * Pure Gemini-VFX Anime Cut-in-Half Fatality (zero legacy animation overlap!).
 */
function renderAnimeBisectFatality(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  fc: FatalityCutsceneState,
): void {
  const t = fc.elapsed;
  const slashArcImg = getFatalityVfx('fatality_slash_arc');
  const slashBgImg = getFatalityVfx('fatality_slash_bg');

  ctx.save();

  // Punchy camera shake on strike (1.60-1.95s) and on bisection split (3.15-3.45s)
  if (t >= 1.6 && t <= 1.95) {
    const mag = 13 * (1 - (t - 1.6) / 0.35);
    ctx.translate(Math.sin(t * 145) * mag, Math.cos(t * 120) * mag * 0.7);
  } else if (t >= 3.15 && t <= 3.45) {
    const mag = 9 * (1 - (t - 3.15) / 0.3);
    ctx.translate(Math.sin(t * 135) * mag, Math.cos(t * 110) * mag * 0.7);
  }

  // Dark base + Gemini crimson anime speed-lines backdrop
  ctx.fillStyle = '#0b0408';
  ctx.fillRect(-24, -24, width + 48, height + 48);
  if (slashBgImg) {
    const bgAlpha = t < 1.55 ? Math.min(0.65, (t / 1.55) * 0.65) : t < 3.5 ? 0.94 : Math.max(0.48, 0.94 - (t - 3.5) * 0.14);
    const pulse = 1.03 + Math.sin(t * 10) * 0.035;
    ctx.save();
    ctx.globalAlpha = bgAlpha;
    ctx.drawImage(slashBgImg, (width * (1 - pulse)) / 2, (height * (1 - pulse)) / 2, width * pulse, height * pulse);
    ctx.restore();
  }

  // Subtle dark ground plane so fighters stay grounded without hiding the anime backdrop
  ctx.fillStyle = 'rgba(10, 6, 12, 0.52)';
  ctx.fillRect(-20, height * 0.68, width + 40, height * 0.34);

  const vicX = width * 0.56;
  const vicY = height * 0.66;
  const winZoom = Math.min(2.1, Math.max(1.25, 98 / Math.max(32, fc.winner.radius * 3.0)));
  const vicZoom = Math.min(2.0, Math.max(1.2, 92 / Math.max(32, fc.victim.radius * 3.0)));
  const vicMetrics = computePokemonScale(fc.victim.heightM, fc.victim.widthRatio);

  // Winner choreography: crouch & glint -> supersonic dash-through -> cool landing on right
  let winX = width * 0.22;
  let winY = height * 0.66;
  let winFace = 1;
  if (t < 1.55) {
    winX = width * 0.22 - (t / 1.55) * 20;
  } else if (t < 1.92) {
    const p = (t - 1.55) / 0.37;
    const ease = 1 - Math.pow(1 - p, 3);
    winX = width * 0.2 + ease * (width * 0.62);
    winY = height * 0.66 - Math.sin(p * Math.PI) * 34;
    // 4 blazing afterimages during dash-through
    for (let g = 1; g <= 4; g++) {
      const gp = Math.max(0, p - g * 0.055);
      const ge = 1 - Math.pow(1 - gp, 3);
      const gx = width * 0.2 + ge * (width * 0.62);
      const gy = height * 0.66 - Math.sin(gp * Math.PI) * 34;
      ctx.save();
      ctx.globalAlpha = 0.42 - g * 0.08;
      ctx.translate(gx, gy);
      ctx.scale(winZoom, winZoom);
      drawPokemonSprite(ctx, {
        species: fc.winner, x: 0, y: 0, z: 0, facingX: 1, facingY: 0,
        animTime: t * 2, isMoving: true, isCharging: false, isCasting: false,
        hitFlashTimer: 0, invulnTimer: 0, isEnemy: false,
      });
      ctx.restore();
    }
  } else {
    winX = width * 0.82;
    winY = height * 0.66;
    winFace = -1;
  }

  // Ground shadow + Winner sprite
  ctx.fillStyle = 'rgba(0,0,0,0.48)';
  ctx.beginPath();
  ctx.ellipse(winX, winY + 8, 46, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(winX, winY);
  ctx.scale(winZoom, winZoom);
  drawPokemonSprite(ctx, {
    species: fc.winner, x: 0, y: 0, z: 0, facingX: winFace, facingY: 0,
    animTime: t < 1.92 ? t * 2.4 : 0, isMoving: t >= 1.55 && t < 1.92, isCharging: t < 1.55, isCasting: false,
    hitFlashTimer: 0, invulnTimer: 0, isEnemy: false,
  });
  ctx.restore();

  // Blinding anime eye/claw glint star right before dash!
  if (t >= 0.4 && t < 1.55) {
    const gp = (t - 0.4) / 1.15;
    const gRad = 12 + Math.sin(gp * Math.PI) * 48;
    const gx = winX + 26;
    const gy = winY - 56;
    ctx.save();
    ctx.fillStyle = 'rgba(255,255,255,0.96)';
    ctx.shadowColor = '#ef4444';
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.moveTo(gx, gy - gRad);
    ctx.lineTo(gx + 5, gy - 5);
    ctx.lineTo(gx + gRad, gy);
    ctx.lineTo(gx + 5, gy + 5);
    ctx.lineTo(gx, gy + gRad);
    ctx.lineTo(gx - 5, gy + 5);
    ctx.lineTo(gx - gRad, gy);
    ctx.lineTo(gx - 5, gy - 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Victim rendering: intact -> anime frozen-beat silhouette + burning seam -> violent diagonal bisection!
  const cutY = -Math.round(vicMetrics.drawHeight * vicZoom * 0.48);
  if (t < 1.95) {
    ctx.fillStyle = 'rgba(0,0,0,0.48)';
    ctx.beginPath();
    ctx.ellipse(vicX, vicY + 8, 40, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.translate(vicX, vicY);
    ctx.scale(vicZoom, vicZoom);
    drawPokemonSprite(ctx, {
      species: fc.victim, x: 0, y: 0, z: 0, facingX: -1, facingY: 0,
      animTime: t, isMoving: false, isCharging: false, isCasting: false,
      hitFlashTimer: t >= 1.62 && t <= 1.85 ? 0.16 : 0, invulnTimer: 0, isEnemy: true,
    });
    ctx.restore();
  } else if (t < 3.15) {
    // ANIME FROZEN BEAT: high-contrast dark silhouette + burning diagonal cut seam!
    ctx.fillStyle = 'rgba(0,0,0,0.58)';
    ctx.beginPath();
    ctx.ellipse(vicX, vicY + 8, 40, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.translate(vicX, vicY);
    ctx.filter = 'brightness(0.22) contrast(1.4)';
    ctx.scale(vicZoom, vicZoom);
    drawPokemonSprite(ctx, {
      species: fc.victim, x: 0, y: 0, z: 0, facingX: -1, facingY: 0,
      animTime: 0, isMoving: false, isCharging: false, isCasting: false,
      hitFlashTimer: 0, invulnTimer: 0, isEnemy: true,
    });
    ctx.restore();

    const pSeam = (t - 1.95) / 1.2;
    const lineLen = 78 + pSeam * 115;
    const dxL = Math.cos(-0.38) * lineLen;
    const dyL = Math.sin(-0.38) * lineLen;
    ctx.save();
    ctx.strokeStyle = '#ef4444';
    ctx.shadowColor = '#ef4444';
    ctx.shadowBlur = 18;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(vicX - dxL, vicY + cutY - dyL);
    ctx.lineTo(vicX + dxL, vicY + cutY + dyL);
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
  } else {
    // VIOLENT CLEAN DIAGONAL BISECTION!
    const dtSplit = t - 3.15;
    const slideP = Math.min(1, dtSplit / 0.65);
    const fallP = Math.max(0, dtSplit - 0.18);

    // Expanding dark-crimson blood pool beneath the severed halves
    ctx.fillStyle = '#7f1d1d';
    ctx.beginPath();
    ctx.ellipse(vicX + 18, vicY + 10, 44 + slideP * 68, 13 + slideP * 6, 0, 0, Math.PI * 2);
    ctx.fill();

    // Pressurized crimson blood fountain & glowing embers erupting from the diagonal cut!
    for (let i = 0; i < 36; i++) {
      const ang = -Math.PI * 0.85 + (i / 36) * Math.PI * 0.7;
      const spd = 75 + (i % 7) * 28;
      const life = (dtSplit * 1.4 + (i % 5) * 0.08) % 1.25;
      const bx = vicX + Math.cos(ang) * spd * life;
      const by = vicY + cutY + Math.sin(ang) * spd * life + 180 * life * life;
      const alpha = Math.max(0, 1 - life / 1.25) * (t > 6.2 ? Math.max(0.2, 1 - (t - 6.2) / 1.8) : 1);
      ctx.fillStyle = i % 4 === 0 ? `rgba(254, 240, 138, ${alpha})` : i % 2 === 0 ? `rgba(220, 38, 38, ${alpha})` : `rgba(127, 29, 29, ${alpha})`;
      ctx.fillRect(bx - 3, by - 3, 6, 6);
    }

    // Lower half (recoils slightly left & stays grounded)
    const lowX = vicX - Math.min(16, dtSplit * 30);
    ctx.save();
    ctx.translate(lowX, vicY);
    ctx.beginPath();
    ctx.moveTo(-200, cutY + 72);
    ctx.lineTo(200, cutY - 72);
    ctx.lineTo(200, 220);
    ctx.lineTo(-200, 220);
    ctx.closePath();
    ctx.clip();
    ctx.scale(vicZoom, vicZoom);
    drawPokemonSprite(ctx, {
      species: fc.victim, x: 0, y: 0, z: 0, facingX: -1, facingY: 0,
      animTime: 0, isMoving: false, isCharging: false, isCasting: false,
      hitFlashTimer: dtSplit < 0.14 ? 0.14 : 0, invulnTimer: 0, isEnemy: true,
    });
    ctx.restore();

    // Upper half (slides diagonally up-right, rotates & tumbles onto the ground!)
    const upX = vicX + slideP * 44 + Math.min(1.1, fallP) * 44;
    const upY = Math.min(vicY + 34, vicY - slideP * 20 + 0.5 * 340 * fallP * fallP);
    const rot = Math.min(1.22, fallP * 1.55);
    ctx.save();
    ctx.translate(upX, upY);
    ctx.rotate(rot);
    ctx.beginPath();
    ctx.moveTo(-200, -260);
    ctx.lineTo(200, -260);
    ctx.lineTo(200, cutY - 72);
    ctx.lineTo(-200, cutY + 72);
    ctx.closePath();
    ctx.clip();
    ctx.scale(vicZoom, vicZoom);
    drawPokemonSprite(ctx, {
      species: fc.victim, x: 0, y: 0, z: 0, facingX: -1, facingY: 0,
      animTime: 0, isMoving: false, isCharging: false, isCasting: false,
      hitFlashTimer: dtSplit < 0.14 ? 0.14 : 0, invulnTimer: 0, isEnemy: true,
    });
    ctx.restore();
  }

  // GEMINI CRIMSON-WHITE SLASH ARC SWEEP (1.58s -> 2.35s)
  if (slashArcImg && t >= 1.58 && t <= 2.35) {
    const sp = (t - 1.58) / 0.77;
    const fade = sp < 0.52 ? 1 : Math.max(0, 1 - (sp - 0.52) / 0.48);
    const arcW = 480;
    const arcH = 350;
    const revealFrac = Math.min(1, sp * 3.4);
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = fade;
    ctx.imageSmoothingEnabled = true;
    ctx.beginPath();
    ctx.rect(vicX - arcW * 0.52, vicY + cutY - arcH * 0.52, arcW * revealFrac, arcH);
    ctx.clip();
    ctx.drawImage(slashArcImg, vicX - arcW * 0.52, vicY + cutY - arcH * 0.52, arcW, arcH);
    ctx.restore();
  }

  // Crisp brief white impact snaps on strike (1.60s) and split (3.15s)
  let flashA = 0;
  if (t >= 1.6 && t <= 1.7) flashA = 0.72 * (1 - (t - 1.6) / 0.1);
  else if (t >= 3.15 && t <= 3.25) flashA = 0.58 * (1 - (t - 3.15) / 0.1);
  if (flashA > 0) {
    ctx.fillStyle = `rgba(255, 255, 255, ${flashA})`;
    ctx.fillRect(-24, -24, width + 48, height + 48);
  }

  ctx.restore();
  drawCinematicLetterboxAndBanner(ctx, width, height, t, 4.15, fc.winner.name, 'CUT IN HALF');
}

/**
 * Pure Gemini-VFX Anime Burning Alive / Bonfire Roast Fatality (zero legacy animation overlap!).
 */
function renderAnimeInfernoFatality(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  fc: FatalityCutsceneState,
): void {
  const t = fc.elapsed;
  const isBonfire = fc.variant === 'bonfire_roast';
  const infernoPillarImg = getFatalityVfx('fatality_inferno_pillar');
  const infernoBgImg = getFatalityVfx('fatality_inferno_bg');
  const skeletonImg = getFatalitySprite(getSkeletonIdForPokemon(fc.victim));

  ctx.save();

  // Intense volcanic camera shake during the blaze (1.45s -> 4.8s)
  if (t >= 1.45 && t <= 4.8) {
    const mag = t > 4.1 ? 11 * (1 - (t - 4.1) / 0.7) : 6.5;
    ctx.translate(Math.sin(t * 130) * mag, Math.cos(t * 105) * mag * 0.7);
  }

  // Dark base + Gemini blazing inferno speed-lines backdrop
  ctx.fillStyle = '#0d0402';
  ctx.fillRect(-24, -24, width + 48, height + 48);
  if (infernoBgImg) {
    const bgAlpha = t < 1.4 ? Math.min(0.62, (t / 1.4) * 0.62) : t < 4.7 ? 0.94 : Math.max(0.45, 0.94 - (t - 4.7) * 0.18);
    const pulse = 1.03 + Math.sin(t * 9) * 0.035;
    ctx.save();
    ctx.globalAlpha = bgAlpha;
    ctx.drawImage(infernoBgImg, (width * (1 - pulse)) / 2, (height * (1 - pulse)) / 2, width * pulse, height * pulse);
    ctx.restore();
  }

  ctx.fillStyle = 'rgba(18, 8, 4, 0.56)';
  ctx.fillRect(-20, height * 0.68, width + 40, height * 0.34);

  const winX = width * 0.23;
  const winY = height * 0.66;
  const vicX = width * 0.68;
  const vicY = height * 0.66;
  const winZoom = Math.min(2.1, Math.max(1.25, 98 / Math.max(32, fc.winner.radius * 3.0)));
  const vicZoom = Math.min(2.0, Math.max(1.2, 92 / Math.max(32, fc.victim.radius * 3.0)));

  // Winner sprite (casting forward during the inferno!)
  ctx.fillStyle = 'rgba(0,0,0,0.48)';
  ctx.beginPath();
  ctx.ellipse(winX, winY + 8, 46, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(winX + (t >= 1.45 && t <= 4.4 ? 16 : 0), winY);
  ctx.scale(winZoom, winZoom);
  drawPokemonSprite(ctx, {
    species: fc.winner, x: 0, y: 0, z: 0, facingX: 1, facingY: 0,
    animTime: t * 2.2, isMoving: false, isCharging: t < 1.45, isCasting: t >= 1.45 && t <= 4.4,
    castColor: '#f97316', hitFlashTimer: 0, invulnTimer: 0, isEnemy: false,
  });
  ctx.restore();

  // Glowing ember bed + wooden bonfire pyre logs under victim
  const coalP = Math.min(1, Math.max(0, (t - 0.9) / 0.65));
  if (coalP > 0) {
    ctx.fillStyle = `rgba(234, 88, 12, ${0.78 * coalP})`;
    ctx.beginPath();
    ctx.ellipse(vicX, vicY + 12, 82 * coalP, 18 * coalP, 0, 0, Math.PI * 2);
    ctx.fill();
    if (isBonfire) {
      ctx.save();
      ctx.strokeStyle = t > 4.4 ? '#29150b' : '#78350f';
      ctx.lineWidth = 11;
      ctx.lineCap = 'round';
      for (const [x1, y1, x2, y2] of [
        [-62, 16, 60, 2],
        [-56, 2, 64, 16],
        [-44, 18, 46, 18],
      ]) {
        ctx.beginPath();
        ctx.moveTo(vicX + x1 * coalP, vicY + y1);
        ctx.lineTo(vicX + x2 * coalP, vicY + y2);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  // Victim: intact -> violent convulsion & exact per-Pokémon X-ray skeleton flash -> charred smoking skeleton!
  if (t < 4.55) {
    const burning = t >= 1.45;
    const convulseX = burning ? Math.sin(t * 48) * 7 : 0;
    const convulseY = burning ? Math.cos(t * 40) * 4 : 0;
    const showXray = burning && (t >= 3.55 || Math.floor((t - 1.45) / 0.14) % 2 === 0);

    if (showXray && drawExactPokemonSkeleton(ctx, fc.victim, vicX + convulseX, vicY + convulseY, vicZoom, -1, 'brightness(1.35) drop-shadow(0 0 12px #f97316)')) {
      // Drawn exact per-Pokémon X-ray skeleton aligned 1:1 with victim!
    } else if (showXray && skeletonImg) {
      ctx.save();
      ctx.translate(vicX + convulseX, vicY + convulseY);
      const skSz = 128;
      ctx.filter = 'brightness(1.35) drop-shadow(0 0 12px #f97316)';
      ctx.drawImage(skeletonImg, -skSz / 2, -skSz + 14, skSz, skSz);
      ctx.restore();
    } else {
      ctx.save();
      ctx.translate(vicX + convulseX, vicY + convulseY);
      if (burning) {
        const charAmt = Math.max(0.12, 1 - (t - 1.45) / 2.2);
        ctx.filter = `brightness(${charAmt.toFixed(2)}) contrast(1.45)`;
      }
      ctx.scale(vicZoom, vicZoom);
      drawPokemonSprite(ctx, {
        species: fc.victim, x: 0, y: 0, z: 0, facingX: -1, facingY: 0,
        animTime: burning ? t * 3 : 0, isMoving: false, isCharging: false, isCasting: false,
        hitFlashTimer: burning && Math.floor(t * 14) % 2 === 0 ? 0.1 : 0, invulnTimer: 0, isEnemy: true,
      });
      ctx.restore();
    }
  } else {
    // Charred smoking exact per-Pokémon skeleton resting on the glowing coals!
    if (!drawExactPokemonSkeleton(ctx, fc.victim, vicX, vicY + 4, vicZoom, -1, 'brightness(0.45) contrast(1.35)') && skeletonImg) {
      ctx.save();
      ctx.translate(vicX, vicY + 4);
      ctx.filter = 'brightness(0.42) contrast(1.3)';
      ctx.drawImage(skeletonImg, -62, -108, 124, 124);
      ctx.restore();
    }
    // Rising dark smoke plumes & lingering embers off the charred remains
    for (let s = 0; s < 14; s++) {
      const sp = ((t - 4.55) * 0.7 + s * 0.17) % 1.4;
      const sx = vicX + Math.sin(t * 2 + s * 1.9) * 32;
      const sy = vicY - 22 - sp * 115;
      const sa = Math.max(0, 0.55 * (1 - sp / 1.4));
      ctx.fillStyle = s % 3 === 0 ? `rgba(251, 146, 60, ${sa})` : `rgba(40, 32, 32, ${sa})`;
      ctx.beginPath();
      ctx.arc(sx, sy, 6 + sp * 14, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // GEMINI TOWERING ROARING INFERNO FLAME PILLAR (1.42s -> 4.95s)
  if (infernoPillarImg && t >= 1.42 && t <= 4.95) {
    const ramp = Math.min(1, (t - 1.42) / 0.45);
    const fade = t > 4.2 ? Math.max(0, 1 - (t - 4.2) / 0.75) : 1;
    const flipX = Math.floor(t * 12) % 2 === 0 ? 1 : -1;
    const wNow = (265 + Math.sin(t * 24) * 20) * (0.45 + ramp * 0.65);
    const hNow = (310 + Math.cos(t * 20) * 24) * (0.45 + ramp * 0.65);
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = 0.98 * fade;
    ctx.imageSmoothingEnabled = true;
    ctx.translate(vicX, vicY + 24);
    ctx.scale(flipX, 1);
    ctx.drawImage(infernoPillarImg, -wNow / 2, -hNow, wNow, hNow);
    ctx.restore();

    // Flying fire embers & sparks exploding outward!
    for (let e = 0; e < 28; e++) {
      const ep = ((t - 1.42) * 1.8 + e * 0.11) % 1.0;
      const ex = vicX + Math.sin(e * 2.7 + t * 4) * (35 + ep * 125);
      const ey = vicY - ep * 260;
      ctx.fillStyle = e % 2 === 0 ? `rgba(254, 240, 138, ${1 - ep})` : `rgba(249, 115, 22, ${1 - ep})`;
      ctx.fillRect(ex - 2.5, ey - 2.5, 5, 5);
    }
  }

  // Blinding heat-flash on ignition (1.45s) and incineration climax (4.45s)
  let flashA = 0;
  if (t >= 1.45 && t <= 1.56) flashA = 0.68 * (1 - (t - 1.45) / 0.11);
  else if (t >= 4.45 && t <= 4.6) flashA = 0.62 * (1 - (t - 4.45) / 0.15);
  if (flashA > 0) {
    ctx.fillStyle = `rgba(255, 230, 170, ${flashA})`;
    ctx.fillRect(-24, -24, width + 48, height + 48);
  }

  ctx.restore();
  drawCinematicLetterboxAndBanner(
    ctx,
    width,
    height,
    t,
    4.65,
    fc.winner.name,
    isBonfire ? 'BONFIRE ROAST' : 'BURNED ALIVE',
  );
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
  // Pure Gemini-VFX Anime Cutscenes (completely replaces old overlapping animations!)
  const animeKind: string = fc.variant;
  if (animeKind === 'bisect_slash') {
    renderAnimeBisectFatality(ctx, width, height, fc);
    return;
  }
  if (animeKind === 'fire_inferno' || animeKind === 'bonfire_roast') {
    renderAnimeInfernoFatality(ctx, width, height, fc);
    return;
  }

  const t = fc.elapsed;
  const primaryColor = TYPE_COLORS[fc.winner.types[0]] ?? '#ef4444';
  const fireSheet = getFatalitySprite('vfx_fire');
  const waterSheet = getFatalitySprite('vfx_water');
  const grassSheet = getFatalitySprite('vfx_grass');
  const psychicSheet = getFatalitySprite('vfx_psychic');
  const skeletonImg = getFatalitySprite(getSkeletonIdForPokemon(fc.victim));
  const bloodImg = getFatalitySprite('fatality_blood_splatter');
  const skullImg = getFatalitySprite('fatality_skull');
  const boulderImg = getFatalitySprite('fatality_boulder');
  const gunImg = getFatalitySprite('fatality_gun');
  const acidAnim = getFatalitySprite('fatality_acid_anim');
  const lightningAnim = getFatalitySprite('fatality_lightning_anim');
  const explosionAnim = getFatalitySprite('fatality_explosion_anim');
  const poisonDropImg = getFatalitySprite('vfx_drop_poison');
  const poisonOrbImg = getFatalitySprite('vfx_orb_poison');
  const elecDropImg = getFatalitySprite('vfx_drop_electric');
  const elecOrbImg = getFatalitySprite('vfx_orb_electric');
  const waterDropImg = getFatalitySprite('vfx_drop_water');
  const fireOrbImg = getFatalitySprite('vfx_orb_fire');
  const slashArcImg = getFatalityVfx('fatality_slash_arc');
  const slashBgImg = getFatalityVfx('fatality_slash_bg');
  const infernoPillarImg = getFatalityVfx('fatality_inferno_pillar');
  const infernoBgImg = getFatalityVfx('fatality_inferno_bg');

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

  // Gemini Anime Finisher Backdrops for Cut-in-Half and Burning-Alive fatalities!
  if (fc.variant === 'bisect_slash' && slashBgImg) {
    const bgAlpha =
      t < 2.1 ? Math.min(0.62, (t / 2.1) * 0.62) : t < 5.0 ? 0.9 : Math.max(0.45, 0.9 - (t - 5.0) * 0.25);
    const pulse = 1.02 + Math.sin(t * 9) * 0.03;
    ctx.save();
    ctx.globalAlpha = bgAlpha;
    ctx.drawImage(
      slashBgImg,
      (width * (1 - pulse)) / 2,
      (height * (1 - pulse)) / 2,
      width * pulse,
      height * pulse,
    );
    ctx.restore();
  } else if ((fc.variant === 'fire_inferno' || fc.variant === 'bonfire_roast') && infernoBgImg) {
    const bgAlpha =
      t < 2.0 ? Math.min(0.58, (t / 2.0) * 0.58) : t < 5.2 ? 0.88 : Math.max(0.42, 0.88 - (t - 5.2) * 0.22);
    const pulse = 1.03 + Math.sin(t * 8) * 0.035;
    ctx.save();
    ctx.globalAlpha = bgAlpha;
    ctx.drawImage(
      infernoBgImg,
      (width * (1 - pulse)) / 2,
      (height * (1 - pulse)) / 2,
      width * pulse,
      height * pulse,
    );
    ctx.restore();
  }

  // Dark stone battle floor (translucent for Gemini anime backdrops so speed-lines & inferno fill the whole screen!)
  const hasAnimeBg =
    (fc.variant === 'bisect_slash' && Boolean(slashBgImg)) ||
    ((fc.variant === 'fire_inferno' || fc.variant === 'bonfire_roast') && Boolean(infernoBgImg));
  ctx.fillStyle = hasAnimeBg ? 'rgba(18, 12, 16, 0.52)' : '#1c1917';
  ctx.fillRect(0, height * 0.68, width, height * 0.32);
  ctx.fillStyle = hasAnimeBg ? 'rgba(239, 68, 68, 0.55)' : '#7f1d1d';
  ctx.fillRect(0, height * 0.68, width, 3);

  let winX = width * 0.23;
  let winY = height * 0.66;
  const vicX = fc.variant === 'bisect_slash' ? width * 0.58 : width * 0.75;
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
  } else if (fc.variant === 'bisect_slash') {
    // Exact anime sword-dash choreography: wind-up crouch -> supersonic dash-through -> cool landing on right!
    if (t < 2.1) {
      winX = width * 0.22 - Math.min(1, t / 2.1) * 18;
      winY = height * 0.66;
      dashFacing = 1;
    } else if (t < 2.48) {
      const p = (t - 2.1) / 0.38;
      const ease = 1 - (1 - p) * (1 - p) * (1 - p);
      winX = width * 0.20 + ease * (width * 0.64);
      winY = height * 0.66 - Math.sin(p * Math.PI) * 32;
      dashFacing = 1;
    } else {
      winX = width * 0.84;
      winY = height * 0.66;
      dashFacing = -1;
    }
  }

  // Devour Chomp: the winning Pokémon itself lunges right up and eats the victim little by little in 5 chomps!
  let devourSwell = 1;
  if (fc.variant === 'devour_chomp' && t >= 2.1) {
    const approachP = Math.min(1, (t - 2.1) / 0.45);
    const biteTime = Math.max(0, t - 2.55);
    const biteSub = (biteTime % 0.45) / 0.45;
    const chompLunge = t >= 2.55 && t < 4.8 ? Math.sin(biteSub * Math.PI) * 26 : 0;
    const backP = t > 4.9 ? Math.min(1, (t - 4.9) / 0.55) : 0;
    winX = width * 0.23 + (vicX - 58 - width * 0.23) * approachP * (1 - backP * 0.45) + chompLunge;
    winY = height * 0.66 - Math.sin(approachP * Math.PI) * 18 - (chompLunge > 10 ? 8 : 0);
    devourSwell = 1 + Math.min(5, biteTime / 0.45) * 0.048;
  }

  // Psychic Crush slowly levitates the victim high into the air before slamming them down!
  if (fc.variant === 'psychic_crush' && t >= 2.1 && t < 4.9) {
    const liftP = Math.min(1, (t - 2.1) / 0.95);
    const slamP = t > 4.35 ? Math.min(1, (t - 4.35) / 0.45) : 0;
    vicY = height * 0.66 - liftP * 96 * (1 - slamP) + Math.sin(t * 9) * 6 * (1 - slamP);
  }

  // 2. Winner Pokémon Sprite (with dash afterimages for dash_shred & bisect_slash!)
  const winZoom = Math.min(2.1, Math.max(1.15, 95 / Math.max(32, fc.winner.radius * 3.0)));
  if (
    (fc.variant === 'dash_shred' && t >= 2.1 && t <= 4.9) ||
    (fc.variant === 'bisect_slash' && t >= 2.1 && t <= 2.52)
  ) {
    for (let g = 1; g <= 4; g++) {
      ctx.save();
      ctx.globalAlpha = 0.34 - g * 0.07;
      ctx.translate(winX - dashFacing * g * 34, winY);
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
  // Anime eye/claw glint star right before bisect_slash dashes!
  if (fc.variant === 'bisect_slash' && t >= 0.7 && t < 2.1) {
    const gp = (t - 0.7) / 1.4;
    const gRad = 12 + Math.sin(gp * Math.PI) * 44;
    const gx = winX + 26;
    const gy = winY - 56;
    ctx.save();
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.shadowColor = '#ef4444';
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.moveTo(gx, gy - gRad);
    ctx.lineTo(gx + 5, gy - 5);
    ctx.lineTo(gx + gRad, gy);
    ctx.lineTo(gx + 5, gy + 5);
    ctx.lineTo(gx, gy + gRad);
    ctx.lineTo(gx - 5, gy + 5);
    ctx.lineTo(gx - gRad, gy);
    ctx.lineTo(gx - 5, gy - 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  ctx.save();
  ctx.translate(winX, winY);
  ctx.scale(winZoom * devourSwell, winZoom * devourSwell);
  drawPokemonSprite(ctx, {
    species: fc.winner,
    x: 0,
    y: 0,
    z: 0,
    facingX: t >= 5.35 ? 0 : dashFacing,
    facingY: t >= 5.35 ? 1 : 0,
    animTime: t * 0.95,
    isMoving:
      (fc.variant === 'dash_shred' && t >= 2.1 && t <= 4.9) ||
      (fc.variant === 'devour_chomp' && t >= 2.1 && t <= 4.85),
    isCharging: false,
    isCasting: false,
    castColor: primaryColor,
    hitFlashTimer: 0,
    invulnTimer: 0,
    isEnemy: false,
  });
  ctx.restore();

  const isExplosiveFatality =
    fc.variant === 'detonate_gibs' ||
    fc.variant === 'dash_shred' ||
    fc.variant === 'razor_storm' ||
    fc.variant === 'hydro_obliterate';
  const isDisappearFatality =
    fc.variant === 'devour_chomp' ||
    fc.variant === 'abyss_drown' ||
    fc.variant === 'psychic_crush';
  const isSkeletonAftermath =
    fc.variant === 'fire_inferno' ||
    fc.variant === 'bonfire_roast' ||
    fc.variant === 'high_voltage' ||
    fc.variant === 'acid_melt';

  // 3. Victim Pokémon -> Variant-specific MK execution & authentic aftermath!
  const keepVictimInPhase3 =
    isSkeletonAftermath ||
    fc.variant === 'bisect_slash' ||
    fc.variant === 'boulder_crush' ||
    fc.variant === 'gun_execute';

  if (t < 4.92 || keepVictimInPhase3) {
    const isHitPhase = t >= 2.38 && t < 4.92;
    const dazeSway =
      t >= 4.92 ? 0 : !isHitPhase ? Math.sin(t * 7) * 5 : (Math.random() - 0.5) * 9;
    const dissolveAlpha =
      keepVictimInPhase3
        ? 1
        : t > 4.45
          ? Math.max(0, 1 - (t - 4.45) / 0.47)
          : 1;

    const usesSkeleton =
      isSkeletonAftermath ||
      fc.variant === 'psychic_crush' ||
      fc.variant === 'hydro_obliterate' ||
      fc.variant === 'abyss_drown';

    const showSkeleton =
      (t >= 4.92 && isSkeletonAftermath && skeletonImg !== null) ||
      (isHitPhase &&
        usesSkeleton &&
        skeletonImg !== null &&
        (fc.variant === 'high_voltage'
          ? Math.floor((t - 2.38) / 0.08) % 2 === 0 || t >= 4.15
          : fc.variant === 'acid_melt' || fc.variant === 'bonfire_roast'
            ? t >= 3.45
            : t >= 4.05 || Math.floor((t - 2.38) / 0.16) % 2 === 0));

    const vicZoom = Math.min(2.0, Math.max(1.1, 90 / Math.max(32, fc.victim.radius * 3.0)));
    const vicMetrics = computePokemonScale(fc.victim.heightM, fc.victim.widthRatio);

    // Special Case A: BISECT SLASH — literally slice the victim sprite in half and slide the top half off!
    if (fc.variant === 'bisect_slash' && t >= 2.6) {
      const slideP = Math.max(0, Math.min(1, (t - 2.85) / 1.35));
      const cutY = -Math.round(vicMetrics.drawHeight * vicZoom * 0.45);

      // Pressurized crimson pixel blood fountain from the sliced torso!
      if (t >= 2.7) {
        ctx.save();
        for (let b = 0; b < 18; b++) {
          const bPhase = ((t - 2.7) * 2.5 + b * 0.19) % 1;
          const fadeFountain = t > 5.4 ? Math.max(0.15, 1 - (t - 5.4) / 2.2) : 1;
          ctx.globalAlpha = fadeFountain;
          const bx = vicX + Math.sin(b * 2.3) * (12 + bPhase * 52);
          const by = vicY + cutY - Math.sin(bPhase * Math.PI) * (54 + (b % 4) * 18) + bPhase * 46;
          ctx.fillStyle = b % 3 === 0 ? '#7f1d1d' : b % 2 === 0 ? '#dc2626' : '#ef4444';
          ctx.fillRect(bx - 3, by - 3, 6, 6);
        }
        ctx.restore();
      }

      // Pool of crimson blood under the split body
      ctx.save();
      ctx.fillStyle = '#7f1d1d';
      ctx.beginPath();
      ctx.ellipse(vicX + 24, vicY + 8, 52 + slideP * 58, 15, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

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
        hitFlashTimer: t < 2.95 ? 0.14 : 0, invulnTimer: 0, isEnemy: true,
      });
      ctx.restore();

      // Top half (slides off diagonally and topples onto the ground beside it!)
      ctx.save();
      ctx.globalAlpha = dissolveAlpha;
      const topOffX = slideP * 68;
      const topOffY = slideP * slideP * 56;
      const topRot = slideP * 1.15;
      ctx.translate(vicX + topOffX, vicY + topOffY);
      ctx.rotate(topRot);
      ctx.beginPath();
      ctx.rect(-180, -260, 360, 260 + cutY);
      ctx.clip();
      ctx.scale(vicZoom, vicZoom);
      drawPokemonSprite(ctx, {
        species: fc.victim, x: 0, y: 0, z: 0, facingX: -1, facingY: 0,
        animTime: 0, isMoving: false, isCharging: false, isCasting: false,
        hitFlashTimer: t < 2.95 ? 0.14 : 0, invulnTimer: 0, isEnemy: true,
      });
      ctx.restore();
    } else if (fc.variant === 'devour_chomp' && t >= 2.55) {
      // Special Case B: DEVOUR CHOMP — victim is literally eaten piece-by-piece by the winning Pokémon!
      const biteTime = t - 2.55;
      const stepBites = Math.floor(biteTime / 0.45); // 0, 1, 2, 3, 4, 5
      const eatenFrac = Math.min(1, stepBites * 0.22);
      if (eatenFrac < 0.99) {
        const spriteW = Math.max(76, vicMetrics.drawWidth * vicZoom);
        const leftEdge = -spriteW * 0.55 + eatenFrac * spriteW * 1.1;
        ctx.save();
        ctx.translate(vicX + (Math.random() - 0.5) * 6, vicY);
        ctx.beginPath();
        ctx.rect(leftEdge, -220, 260, 280);
        ctx.clip();
        ctx.scale(vicZoom, vicZoom);
        drawPokemonSprite(ctx, {
          species: fc.victim,
          x: 0,
          y: 0,
          z: 0,
          facingX: -1,
          facingY: 0,
          animTime: 0,
          isMoving: false,
          isCharging: false,
          isCasting: false,
          hitFlashTimer: (biteTime % 0.45) < 0.14 ? 0.14 : 0,
          invulnTimer: 0,
          isEnemy: true,
        });
        ctx.restore();
      }
    } else {
      ctx.save();
      ctx.globalAlpha = dissolveAlpha;
      ctx.translate(vicX + dazeSway, vicY);

      // Acid melt squashes, Detonate swells, Boulder Crush pancakes flat, Gun Execute collapses on side!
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
        const flatP = Math.min(1, (t - 2.75) / 0.16);
        sx = 1 + flatP * 1.15;
        sy = Math.max(0.08, 1 - flatP * 0.92);
      } else if (fc.variant === 'gun_execute' && t >= 4.25) {
        const fallP = Math.min(1, (t - 4.25) / 0.45);
        ctx.rotate(fallP * 1.48);
        ctx.translate(fallP * 22, fallP * 14);
      }
      ctx.scale(sx, sy);

      if (showSkeleton && skeletonImg) {
        const skH = Math.round(vicMetrics.drawHeight * vicZoom);
        const skW = Math.round((skeletonImg.width / Math.max(1, skeletonImg.height)) * skH);
        const glowR = Math.max(36, Math.round(skH * 0.78));
        const glowGrad = ctx.createRadialGradient(0, -skH * 0.45, 6, 0, -skH * 0.45, glowR);
        if (fc.variant === 'high_voltage') {
          glowGrad.addColorStop(0, 'rgba(254, 240, 138, 0.72)');
          glowGrad.addColorStop(0.5, 'rgba(56, 189, 248, 0.38)');
          glowGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
        } else if (fc.variant === 'acid_melt') {
          glowGrad.addColorStop(0, 'rgba(163, 230, 53, 0.68)');
          glowGrad.addColorStop(0.55, 'rgba(22, 163, 74, 0.35)');
          glowGrad.addColorStop(1, 'rgba(22, 163, 74, 0)');
        } else {
          glowGrad.addColorStop(0, 'rgba(251, 146, 60, 0.62)');
          glowGrad.addColorStop(0.55, 'rgba(239, 68, 68, 0.3)');
          glowGrad.addColorStop(1, 'rgba(239, 68, 68, 0)');
        }
        ctx.fillStyle = glowGrad;
        ctx.beginPath();
        ctx.arc(0, -skH * 0.45, glowR, 0, Math.PI * 2);
        ctx.fill();

        ctx.imageSmoothingEnabled = false;
        if (!drawExactPokemonSkeleton(ctx, fc.victim, 0, 0, vicZoom, -1)) {
          ctx.drawImage(skeletonImg, -skW / 2, -skH + 6, skW, skH);
        }

        // Rising smoke wisps off the burnt/charred skeleton in Phase 3!
        if (t >= 4.2) {
          for (let sm = 0; sm < 4; sm++) {
            const sp = ((t * 0.9 + sm * 0.27) % 1);
            ctx.fillStyle = `rgba(148, 163, 184, ${(1 - sp) * 0.42})`;
            ctx.beginPath();
            ctx.arc((sm - 1.5) * 14 + Math.sin(t * 3 + sm) * 6, -skH * 0.5 - sp * 65, 5 + sp * 11, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      } else {
        ctx.scale(vicZoom, vicZoom);
        drawPokemonSprite(ctx, {
          species: fc.victim,
          x: 0,
          y: 0,
          z: 0,
          facingX: -1,
          facingY: 0,
          animTime: t >= 4.92 ? 0 : t * 0.85,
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

    if (fc.variant === 'fire_inferno') {
      if (fireSheet) {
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
      }
      if (bp >= 0.25) {
        if (infernoPillarImg) {
          const roar = Math.min(1, (bp - 0.25) / 0.55);
          const flipX = Math.floor(t * 11) % 2 === 0 ? 1 : -1;
          const wobbleW = (240 + Math.sin(t * 22) * 18) * (0.55 + roar * 0.55);
          const wobbleH = (275 + Math.cos(t * 19) * 20) * (0.55 + roar * 0.55);
          ctx.save();
          ctx.globalCompositeOperation = 'screen';
          ctx.globalAlpha = 0.96 * bFade;
          ctx.imageSmoothingEnabled = true;
          ctx.translate(vicX, vicY + 20);
          ctx.scale(flipX, 1);
          ctx.drawImage(infernoPillarImg, -wobbleW / 2, -wobbleH, wobbleW, wobbleH);
          ctx.restore();
        } else if (fireSheet) {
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
      if (slashArcImg && t >= 2.12 && t <= 3.35) {
        const arcP = (t - 2.12) / 1.23;
        const arcFade = arcP < 0.55 ? 1 : Math.max(0, 1 - (arcP - 0.55) / 0.45);
        const arcW = 440;
        const arcH = 310;
        const revealFrac = Math.min(1, arcP * 3.1);
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        ctx.globalAlpha = arcFade * bFade;
        ctx.imageSmoothingEnabled = true;
        ctx.beginPath();
        ctx.rect(vicX - arcW * 0.52, cutY - arcH * 0.52, arcW * revealFrac, arcH);
        ctx.clip();
        ctx.drawImage(slashArcImg, vicX - arcW * 0.52, cutY - arcH * 0.52, arcW, arcH);
        ctx.restore();
      }
      if (t >= 2.15 && t <= 3.15) {
        ctx.save();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 8 * (1 - Math.max(0, t - 2.75) / 0.4);
        ctx.shadowColor = '#ef4444';
        ctx.shadowBlur = 18;
        ctx.beginPath();
        ctx.moveTo(vicX - 150, cutY + 26);
        ctx.lineTo(vicX - 150 + 300 * slashP, cutY + 26 - 52 * slashP);
        ctx.stroke();
        ctx.strokeStyle = '#dc2626';
        ctx.lineWidth = 3.5;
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
    } else if (fc.variant === 'bonfire_roast') {
      // Wooden pyre logs + glowing coals + roaring crackling bonfire roasting the foe!
      const fireBuild = Math.min(1, (t - 2.1) / 0.65);
      // Glowing ember bed
      ctx.fillStyle = `rgba(234, 88, 12, ${0.75 * fireBuild})`;
      ctx.beginPath();
      ctx.ellipse(vicX, vicY + 12, 76 * fireBuild, 16 * fireBuild, 0, 0, Math.PI * 2);
      ctx.fill();
      // Crossed stacked campfire logs
      ctx.save();
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 11;
      ctx.lineCap = 'round';
      for (const [x1, y1, x2, y2] of [
        [-58, 16, 56, 2],
        [-52, 2, 60, 16],
        [-40, 18, 42, 18],
      ]) {
        ctx.beginPath();
        ctx.moveTo(vicX + x1 * fireBuild, vicY + y1);
        ctx.lineTo(vicX + x2 * fireBuild, vicY + y2);
        ctx.stroke();
      }
      ctx.restore();
      // Roaring Gemini anime fire pillar engulfing the victim over the bonfire logs!
      if (infernoPillarImg) {
        const flipX = Math.floor(t * 10) % 2 === 0 ? 1 : -1;
        const wobbleW = (230 + Math.sin(t * 20) * 16) * (0.45 + fireBuild * 0.65);
        const wobbleH = (265 + Math.cos(t * 17) * 18) * (0.45 + fireBuild * 0.65);
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        ctx.globalAlpha = 0.96 * bFade;
        ctx.imageSmoothingEnabled = true;
        ctx.translate(vicX, vicY + 22);
        ctx.scale(flipX, 1);
        ctx.drawImage(infernoPillarImg, -wobbleW / 2, -wobbleH, wobbleW, wobbleH);
        ctx.restore();
      } else if (fireSheet) {
        const flames = [
          { dx: -40, dy: -26, sz: 96, phase: 0 },
          { dx: 40, dy: -24, sz: 96, phase: 1 },
          { dx: 0, dy: -56, sz: 144, phase: 2 },
          { dx: -18, dy: -74, sz: 102, phase: 1 },
          { dx: 18, dy: -72, sz: 102, phase: 0 },
        ];
        for (const fl of flames) {
          const frame = Math.floor(t * 11 + fl.phase) % 3;
          const sz = fl.sz * fireBuild;
          ctx.drawImage(
            fireSheet,
            frame * VFX_FRAME,
            0,
            VFX_FRAME,
            VFX_FRAME,
            vicX + fl.dx - sz / 2,
            vicY + fl.dy - sz / 2,
            sz,
            sz,
          );
        }
      }
      // Rising glowing sparks & embers
      for (let sp = 0; sp < 14; sp++) {
        const ep = ((t * 1.4 + sp * 0.17) % 1);
        const ex = vicX + Math.sin(t * 5 + sp * 2.1) * (24 + ep * 40);
        const ey = vicY - 12 - ep * 165;
        ctx.fillStyle = sp % 2 === 0 ? '#fde047' : '#fb923c';
        ctx.fillRect(ex - 2.5, ey - 2.5, 5, 5);
      }
    } else if (fc.variant === 'devour_chomp') {
      // No external monsters — just crimson bite droplets bursting at the winning Pokémon's mouth each chomp!
      const biteTime = Math.max(0, t - 2.55);
      const biteSub = (biteTime % 0.45) / 0.45;
      if (t >= 2.55 && t < 4.8 && biteSub < 0.65) {
        for (let b = 0; b < 9; b++) {
          const ang = -Math.PI * 0.65 + (b / 8) * Math.PI * 1.1;
          const dist = 16 + biteSub * (52 + (b % 3) * 18);
          const bx = winX + 26 + Math.cos(ang) * dist;
          const by = winY - 28 + Math.sin(ang) * dist + biteSub * biteSub * 32;
          ctx.fillStyle = b % 2 === 0 ? '#dc2626' : '#991b1b';
          ctx.fillRect(bx - 3, by - 3, 6, 6);
        }
      }
      if (bloodImg && t >= 2.8) {
        ctx.save();
        ctx.globalAlpha = 0.72 * bFade;
        ctx.drawImage(bloodImg, vicX - 52, vicY - 46, 108, 66);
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
      // Crisp handgun held by the winning Pokémon firing rapid recoil rounds!
      const gunX = winX + 42;
      const gunY = winY - 40;
      const shotTimes = [2.32, 2.74, 3.16, 3.58, 4.18];
      let recoil = 0;
      let flashAlpha = 0;
      for (const st of shotTimes) {
        const dtShot = t - st;
        if (dtShot >= 0 && dtShot < 0.18) {
          const kick = 1 - dtShot / 0.18;
          recoil = Math.max(recoil, kick * 12);
          flashAlpha = Math.max(flashAlpha, kick);
        }
      }

      ctx.save();
      ctx.translate(gunX - recoil, gunY - recoil * 0.22);
      ctx.rotate(-recoil * 0.03);
      if (gunImg) {
        ctx.drawImage(gunImg, -12, -22, 84, 48);
      }
      ctx.restore();

      if (flashAlpha > 0) {
        ctx.save();
        ctx.globalAlpha = flashAlpha;
        if (fireOrbImg) {
          const fSz = 42 + flashAlpha * 24;
          ctx.drawImage(fireOrbImg, gunX + 60 - fSz * 0.35, gunY - 12 - fSz * 0.5, fSz, fSz);
        }
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(gunX + 68, gunY - 10);
        ctx.lineTo(vicX + 12, vicY - 44 + (Math.random() - 0.5) * 16);
        ctx.stroke();
        ctx.restore();
      }

      for (let i = 0; i < shotTimes.length; i++) {
        const dtShot = t - shotTimes[i];
        if (dtShot <= 0) continue;
        // Spinning brass shell casing
        const cx = gunX + 10 - dtShot * 55;
        const cy = gunY - 12 - dtShot * 96 + 0.5 * 360 * dtShot * dtShot;
        if (cy < height * 0.78) {
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(dtShot * 15);
          ctx.fillStyle = '#facc15';
          ctx.fillRect(-4, -2, 8, 4);
          ctx.restore();
        }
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

  // Heavy white-crimson impact flash (4.82s - 5.34s) — ONLY for explosive fatalities!
  if (isExplosiveFatality && t >= 4.82 && t <= 5.34) {
    const fAlpha = 1 - Math.abs(t - 5.05) / 0.28;
    if (fAlpha > 0) {
      ctx.fillStyle = `rgba(255, 210, 210, ${Math.min(0.88, fAlpha)})`;
      ctx.fillRect(-20, -20, width + 40, height + 40);
    }
  }

  // Persistent smoldering bonfire coals & boulder resting on victim in Phase 3
  if (t >= 4.92 && fc.variant === 'bonfire_roast') {
    ctx.save();
    ctx.fillStyle = 'rgba(234, 88, 12, 0.55)';
    ctx.beginPath();
    ctx.ellipse(vicX, vicY + 12, 68, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#451a03';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    for (const [x1, y1, x2, y2] of [[-52, 15, 52, 3], [-48, 3, 54, 15]]) {
      ctx.beginPath();
      ctx.moveTo(vicX + x1, vicY + y1);
      ctx.lineTo(vicX + x2, vicY + y2);
      ctx.stroke();
    }
    ctx.restore();
  }
  if (t >= 4.92 && fc.variant === 'boulder_crush' && boulderImg) {
    ctx.save();
    ctx.fillStyle = '#991b1b';
    ctx.beginPath();
    ctx.ellipse(vicX, vicY + 8, 156, 19, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.translate(vicX, vicY - 56);
    ctx.rotate(3.2);
    ctx.drawImage(boulderImg, -96, -96, 192, 192);
    ctx.restore();
  }

  // 6. Phase 3 (4.92s - 8.20s): Explosive Gibs (only for explosive fatalities) + Blood Curtains!
  if (t >= 4.92) {
    const bt = t - 4.92;
    const splatPop = Math.min(1, bt / 0.22);
    const slowSlide = bt * 15; // Slow dramatic ooze down the screen over 3+ seconds!

    ctx.save();
    ctx.imageSmoothingEnabled = false;

    // MK-style exploding pixelated ribs, bones & crimson chunks ONLY for explosive fatalities!
    if (isExplosiveFatality) {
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
          ctx.fillStyle = '#f8fafc';
          ctx.fillRect(-7, -2.5, 14, 5);
          ctx.fillRect(-8, -4.5, 4, 9);
          ctx.fillRect(4, -4.5, 4, 9);
        } else {
          ctx.fillStyle = gIdx % 2 === 0 ? '#dc2626' : '#7f1d1d';
          const sz = 7 + (gIdx % 4) * 2;
          ctx.fillRect(-sz / 2, -sz / 2, sz, sz);
        }
        ctx.restore();
      }
    }

    if (!isDisappearFatality) {
      const curtainBase = Math.min(28, bt * 15);
      ctx.fillStyle = fc.variant === 'acid_melt' ? 'rgba(77, 124, 15, 0.88)' : 'rgba(153, 27, 27, 0.88)';
      ctx.fillRect(0, 0, width, curtainBase);
    }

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
