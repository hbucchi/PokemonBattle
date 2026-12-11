import { PokemonSpecies } from '../data/pokemon';
import { computePokemonScale } from '../data/scale';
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
  | 'gun_execute'
  | 'black_hole'
  | 'frost_shatter'
  | 'orbital_laser'
  | 'meteor_cataclysm';

export interface FatalityCatalogItem {
  id: FatalityVariant;
  icon: string;
  name: string;
  desc: string;
}

export const FATALITY_CATALOG: FatalityCatalogItem[] = [
  { id: 'black_hole', icon: '🌌', name: 'VOID SINGULARITY', desc: 'Tear open a cosmic black hole that devours the foe' },
  { id: 'frost_shatter', icon: '❄️', name: 'GLACIAL SHATTER', desc: 'Encase the foe in crystal ice and shatter them into shards' },
  { id: 'orbital_laser', icon: '🛰️', name: 'ORBITAL LASER', desc: 'Call down a sky-splitting plasma beam from orbit' },
  { id: 'meteor_cataclysm', icon: '☄️', name: 'METEOR CATACLYSM', desc: 'Drop a blazing volcanic meteor straight onto the foe' },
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
  const pool = new Set<FatalityVariant>([
    'gun_execute',
    'devour_chomp',
    'boulder_crush',
    'bonfire_roast',
    'orbital_laser',
    'meteor_cataclysm',
  ]);
  for (const t of winner.types) {
    if (t === 'fire') {
      pool.add('fire_inferno');
      pool.add('bonfire_roast');
      pool.add('meteor_cataclysm');
      pool.add('detonate_gibs');
    } else if (t === 'ice') {
      pool.add('frost_shatter');
      pool.add('abyss_drown');
    } else if (t === 'water') {
      pool.add('frost_shatter');
      pool.add('abyss_drown');
      pool.add('hydro_obliterate');
    } else if (t === 'electric') {
      pool.add('orbital_laser');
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
      pool.add('black_hole');
      pool.add('orbital_laser');
      pool.add('psychic_crush');
    } else if (t === 'rock' || t === 'ground') {
      pool.add('meteor_cataclysm');
      pool.add('boulder_crush');
    } else {
      pool.add('bisect_slash');
      pool.add('dash_shred');
      pool.add('black_hole');
    }
  }
  const choices = Array.from(pool);
  return choices[Math.floor(Math.random() * choices.length)] ?? 'black_hole';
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

export function preloadPokemonSkeleton(speciesId: string): void {
  getPokemonSkeletonSheet(speciesId);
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
    'fatality_singularity',
    'fatality_ice_prison',
    'fatality_orbital_beam',
    'fatality_meteor_impact',
  ]) {
    getFatalityVfx(id);
  }
  for (const id of [
    'vfx_fire',
    'vfx_water',
    'vfx_grass',
    'vfx_psychic',
    'fatality_blood_splatter',
    'fatality_skull',
    'fatality_jaws',
    'fatality_boulder',
    'fatality_gun',
    'fatality_aftermath_ashes',
    'fatality_aftermath_acid',
    'fatality_aftermath_crater',
    'fatality_aftermath_scorch',
    'fatality_aftermath_puddle',
    'fatality_aftermath_crimson',
  ]) {
    getFatalitySprite(id);
  }
}

/**
 * Draws a high-resolution fatality aftermath prop (smoldering ashes, bubbling acid pool,
 * scorched lightning crater, shattered rock crater, abyssal water puddle, or crimson slash floor)
 * anchored cleanly onto the dark grey fatality floor.
 */
function drawAftermathProp(
  ctx: CanvasRenderingContext2D,
  spriteId: string,
  cx: number,
  groundY: number,
  targetW: number,
  alpha = 1,
): boolean {
  const img = getFatalitySprite(spriteId);
  if (!img || img.naturalWidth === 0 || img.naturalHeight === 0) return false;
  const aspect = img.naturalHeight / Math.max(1, img.naturalWidth);
  const drawW = targetW;
  const drawH = drawW * aspect;
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  // Anchor bottom ~78% of sprite onto groundY so perspective floor sits naturally under feet
  ctx.drawImage(img, cx - drawW * 0.5, groundY - drawH * 0.66, drawW, drawH);
  ctx.restore();
  return true;
}

/**
 * Unified sombre dark stage for ALL fatalities:
 * Deep obsidian/charcoal backdrop + muted dark grey floor so every finisher shares
 * the same heavy, moody Mortal Kombat atmosphere.
 */
function drawSombreFatalityStage(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  floorY: number,
): void {
  // Deep sombre charcoal-black backdrop
  const skyGrad = ctx.createLinearGradient(0, -30, 0, floorY + 12);
  skyGrad.addColorStop(0, '#050608');
  skyGrad.addColorStop(0.55, '#0c0d12');
  skyGrad.addColorStop(1, '#161820');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(-30, -30, width + 60, height + 60);

  // Subtle sombre mist glow near center horizon
  const mist = ctx.createRadialGradient(width * 0.5, floorY - 24, 10, width * 0.5, floorY - 24, width * 0.65);
  mist.addColorStop(0, 'rgba(64, 68, 82, 0.22)');
  mist.addColorStop(0.65, 'rgba(20, 22, 28, 0.08)');
  mist.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = mist;
  ctx.fillRect(-30, -30, width + 60, floorY + 40);

  // Matte dark grey floor
  const floorGrad = ctx.createLinearGradient(0, floorY - 22, 0, height + 30);
  floorGrad.addColorStop(0, '#2c2f38');
  floorGrad.addColorStop(0.35, '#22242c');
  floorGrad.addColorStop(1, '#14161b');
  ctx.fillStyle = floorGrad;
  ctx.fillRect(-30, floorY - 22, width + 60, height - floorY + 56);

  // Crisp dark horizon seam + subtle perspective floor lines
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.72)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-30, floorY - 22);
  ctx.lineTo(width + 30, floorY - 22);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.045)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-30, floorY - 20);
  ctx.lineTo(width + 30, floorY - 20);
  ctx.stroke();

  // Sombre edge vignette
  const vig = ctx.createRadialGradient(width * 0.5, height * 0.5, width * 0.25, width * 0.5, height * 0.5, width * 0.75);
  vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vig.addColorStop(1, 'rgba(0, 0, 0, 0.55)');
  ctx.fillStyle = vig;
  ctx.fillRect(-30, -30, width + 60, height + 60);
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
    ctx.font = '900 54px "Chakra Petch", Impact, sans-serif';
    ctx.lineWidth = 9;
    ctx.strokeStyle = '#090204';
    ctx.strokeText('FATALITY', 0, 0);
    ctx.fillStyle = '#ef4444';
    ctx.fillText('FATALITY', 0, 0);

    ctx.font = '800 17px "Space Grotesk", "Outfit", sans-serif';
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

  ctx.save();

  // Punchy camera shake on strike (1.60-1.95s) and on bisection split (3.15-3.45s)
  if (t >= 1.6 && t <= 1.95) {
    const mag = 13 * (1 - (t - 1.6) / 0.35);
    ctx.translate(Math.sin(t * 145) * mag, Math.cos(t * 120) * mag * 0.7);
  } else if (t >= 3.15 && t <= 3.45) {
    const mag = 9 * (1 - (t - 3.15) / 0.3);
    ctx.translate(Math.sin(t * 135) * mag, Math.cos(t * 110) * mag * 0.7);
  }

  // Unified sombre dark stage + dark grey floor
  drawSombreFatalityStage(ctx, width, height, height * 0.68);

  const vicX = width * 0.56;
  const vicY = height * 0.66;
  if (t >= 3.05) {
    const aftA = Math.min(1, (t - 3.05) / 0.45);
    drawAftermathProp(ctx, 'fatality_aftermath_crimson', vicX, vicY + 12, 230, aftA * 0.96);
  }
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

  ctx.save();

  // Intense volcanic camera shake during the blaze (1.45s -> 4.8s)
  if (t >= 1.45 && t <= 4.8) {
    const mag = t > 4.1 ? 11 * (1 - (t - 4.1) / 0.7) : 6.5;
    ctx.translate(Math.sin(t * 130) * mag, Math.cos(t * 105) * mag * 0.7);
  }

  // Unified sombre dark stage + dark grey floor
  drawSombreFatalityStage(ctx, width, height, height * 0.68);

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
    // Burnt Pokemon body completely incinerated into a smoldering pile of BURNING ASHES!
    const ashAge = t - 4.55;
    const ashIn = Math.min(1, Math.max(0, ashAge / 0.35));
    const pulse = 0.7 + 0.3 * Math.sin(t * 7.5);
    ctx.save();
    // Base scorched ash ring
    ctx.fillStyle = 'rgba(20, 16, 16, 0.88)';
    ctx.beginPath();
    ctx.ellipse(vicX, vicY + 12, 86, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    // High-resolution smoldering burning ashes aftermath sprite!
    if (!drawAftermathProp(ctx, 'fatality_aftermath_ashes', vicX, vicY + 8, 224, ashIn)) {
      const moundGrad = ctx.createRadialGradient(vicX, vicY - 2, 8, vicX, vicY + 8, 74);
      moundGrad.addColorStop(0, '#57534e');
      moundGrad.addColorStop(0.55, '#292524');
      moundGrad.addColorStop(1, '#0c0a09');
      ctx.fillStyle = moundGrad;
      ctx.beginPath();
      ctx.ellipse(vicX, vicY + 6, 72, 22, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Subtle pulsing ember glow over the smoldering ashes
    ctx.fillStyle = `rgba(249, 115, 22, ${(0.22 * pulse).toFixed(2)})`;
    ctx.beginPath();
    ctx.ellipse(vicX, vicY + 2, 54, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Rising dark smoke plumes, drifting gray ash flakes & glowing orange sparks
    for (let s = 0; s < 22; s++) {
      const sp = (ashAge * 0.65 + s * 0.13) % 1.4;
      const sx = vicX + Math.sin(t * 2.2 + s * 1.9) * (26 + sp * 28);
      const sy = vicY - 14 - sp * 135;
      const sa = Math.max(0, 0.62 * (1 - sp / 1.4));
      if (s % 3 === 0) {
        ctx.fillStyle = `rgba(251, 146, 60, ${sa})`;
        ctx.fillRect(sx - 2, sy - 2, 4, 4);
      } else if (s % 3 === 1) {
        ctx.fillStyle = `rgba(168, 162, 158, ${sa})`;
        ctx.fillRect(sx - 2.5, sy - 1.5, 5, 3);
      } else {
        ctx.fillStyle = `rgba(38, 32, 32, ${sa * 0.85})`;
        ctx.beginPath();
        ctx.arc(sx, sy, 7 + sp * 16, 0, Math.PI * 2);
        ctx.fill();
      }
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

function drawAnimeActor(
  ctx: CanvasRenderingContext2D,
  species: PokemonSpecies,
  x: number,
  y: number,
  zoom: number,
  facingX: number,
  animTime: number,
  isEnemy: boolean,
  castColor?: string,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(zoom, zoom);
  drawPokemonSprite(ctx, {
    species,
    x: 0,
    y: 0,
    z: 0,
    facingX,
    facingY: 0,
    animTime,
    isMoving: false,
    isCharging: false,
    isCasting: Boolean(castColor),
    castColor: castColor ?? '#ef4444',
    hitFlashTimer: 0,
    invulnTimer: 0,
    isEnemy,
  });
  ctx.restore();
}

/**
 * Anime Cinema Cutscene: HIGH VOLTAGE / PSYCHIC CRUSH —
 * Dark storm stage, sky-splitting jagged lightning/psychic pillars,
 * strobing exact per-Pokémon anatomical skeleton X-ray flashes, and smoking collapse!
 */
function renderAnimeElectrocuteFatality(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  fc: FatalityCutsceneState,
): void {
  const t = fc.elapsed;
  const isPsychic = fc.variant === 'psychic_crush';
  const mainCol = isPsychic ? '#e879f9' : '#38bdf8';
  const glowCol = isPsychic ? '#c026d3' : '#fde047';
  const stageY = height * 0.68;
  const winX = width * 0.24;
  const vicX = width * 0.68;

  ctx.save();
  // Violent camera shake during electrocution/crush climax (1.6s–3.4s)
  if (t >= 1.6 && t <= 3.5) {
    const amp = t < 2.9 ? 11 : 5;
    ctx.translate((Math.random() - 0.5) * amp * 2, (Math.random() - 0.5) * amp * 2);
  }

  // 1. Unified sombre dark stage + dark grey floor
  drawSombreFatalityStage(ctx, width, height, stageY);

  // Anime radial speedlines during climax
  if (t >= 1.55 && t <= 3.6) {
    ctx.save();
    ctx.strokeStyle = isPsychic ? 'rgba(232,121,249,0.22)' : 'rgba(253,224,71,0.22)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 28; i++) {
      const ang = (i / 28) * Math.PI * 2 + t * 0.6;
      ctx.beginPath();
      ctx.moveTo(vicX + Math.cos(ang) * 95, stageY - 65 + Math.sin(ang) * 95);
      ctx.lineTo(vicX + Math.cos(ang) * width, stageY - 65 + Math.sin(ang) * width);
      ctx.stroke();
    }
    ctx.restore();
  }

  // High-resolution lightning scorch crater aftermath
  if (t >= 1.65) {
    const scorchA = Math.min(1, (t - 1.65) / 0.45);
    drawAftermathProp(ctx, 'fatality_aftermath_scorch', vicX, stageY + 14, 240, scorchA * 0.96);
  }

  // 2. Attacker charging on the left (no circles around Pokémon!)
  drawAnimeActor(ctx, fc.winner, winX, stageY - 12, 2.25, 1, t * 2, false, t >= 1.5 ? glowCol : undefined);

  // 3. Victim: trembling -> strobing exact per-Pokémon X-ray skeleton -> charred collapse!
  const shockActive = t >= 1.6 && t <= 3.25;
  const xrayOn = shockActive && Math.floor((t - 1.6) * 14) % 2 === 0;
  const vicJitX = t < 1.6 ? Math.sin(t * 36) * 2.5 : shockActive ? (Math.random() - 0.5) * 18 : 0;
  const vicJitY = shockActive ? (Math.random() - 0.5) * 12 - (isPsychic ? 24 : 0) : 0;

  if (t < 3.25) {
    if (xrayOn) {
      // High-contrast inverted X-ray frame with exact per-Pokémon anatomical skeleton (no circle!)
      ctx.save();
      drawExactPokemonSkeleton(
        ctx,
        fc.victim,
        vicX + vicJitX,
        stageY - 12 + vicJitY,
        2.35,
        -1,
        isPsychic
          ? 'brightness(1.35) drop-shadow(0 0 12px #e879f9)'
          : 'brightness(1.45) drop-shadow(0 0 12px #38bdf8)',
      );
      ctx.restore();
    } else {
      drawAnimeActor(ctx, fc.victim, vicX + vicJitX, stageY - 12 + vicJitY, 2.3, -1, t * 2, true);
    }
  } else {
    // Collapsed charred corpse with rising smoke plumes
    const fallP = Math.min(1, (t - 3.25) / 0.45);
    ctx.save();
    ctx.translate(vicX, stageY - 24 + fallP * 18);
    ctx.rotate(fallP * 1.48);
    ctx.filter = 'brightness(0.28) contrast(1.4)';
    drawAnimeActor(ctx, fc.victim, 0, 0, 2.2, -1, 0, true);
    ctx.restore();

    // Rising dark smoke & residual static sparks
    for (let s = 0; s < 14; s++) {
      const sp = ((t - 3.25) * 0.75 + s * 0.13) % 1;
      const sx = vicX + Math.sin(s * 2.1 + t * 2) * (24 + sp * 45);
      const sy = stageY - 12 - sp * 165;
      ctx.fillStyle = `rgba(30, 41, 59, ${(1 - sp) * 0.55})`;
      ctx.beginPath();
      ctx.arc(sx, sy, 12 + sp * 26, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 4. Giant jagged sky-to-ground anime lightning bolts / psychic crush beams
  if (shockActive) {
    for (let b = 0; b < 4; b++) {
      ctx.save();
      ctx.strokeStyle = b === 0 ? '#ffffff' : b % 2 === 0 ? glowCol : mainCol;
      ctx.lineWidth = b === 0 ? 11 : 5;
      ctx.shadowColor = glowCol;
      ctx.shadowBlur = 22;
      ctx.beginPath();
      let bx = vicX + (b - 1.5) * 28;
      ctx.moveTo(bx, -20);
      for (let seg = 1; seg <= 9; seg++) {
        bx += (Math.random() - 0.5) * 58;
        const by = (seg / 9) * (stageY + 10);
        ctx.lineTo(bx, by);
      }
      ctx.stroke();
      ctx.restore();
    }

    // Impact ring at ground
    const ringR = 55 + ((t * 220) % 130);
    ctx.strokeStyle = glowCol;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(vicX, stageY + 6, ringR, ringR * 0.28, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Blinding strobe impact flash
  if ((t >= 1.6 && t <= 1.72) || (t >= 2.25 && t <= 2.34) || (t >= 3.18 && t <= 3.28)) {
    ctx.fillStyle = isPsychic ? 'rgba(245, 208, 254, 0.65)' : 'rgba(254, 249, 195, 0.72)';
    ctx.fillRect(-30, -30, width + 60, height + 60);
  }

  ctx.restore();
  drawCinematicLetterboxAndBanner(
    ctx,
    width,
    height,
    t,
    4.65,
    fc.winner.name,
    isPsychic ? 'PSYCHIC OBLITERATION' : 'HIGH-VOLTAGE EXECUTION',
  );
}

/**
 * Anime Cinema Cutscene: GUN EXECUTE / DETONATE —
 * Crimson noir anime spotlight, laser sight lock-on, 4 synced muzzle-flash
 * impact frames (1.65s, 1.98s, 2.30s, 2.65s) with flying brass casings & crimson splatter!
 */
function renderAnimeGunExecuteFatality(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  fc: FatalityCutsceneState,
): void {
  const t = fc.elapsed;
  const stageY = height * 0.68;
  const winX = width * 0.23;
  const vicX = width * 0.69;
  const shotTimes = [1.65, 1.98, 2.30, 2.65];

  let activeShotIdx = -1;
  let shotLocalT = 99;
  let shotsFired = 0;
  for (let i = 0; i < shotTimes.length; i++) {
    if (t >= shotTimes[i]) {
      shotsFired = i + 1;
      const dtShot = t - shotTimes[i];
      if (dtShot < 0.24) {
        activeShotIdx = i;
        shotLocalT = dtShot;
      }
    }
  }

  ctx.save();
  if (activeShotIdx >= 0) {
    const shake = (1 - shotLocalT / 0.24) * 16;
    ctx.translate((Math.random() - 0.5) * shake * 2, (Math.random() - 0.5) * shake * 2);
  }

  // 1. Unified sombre dark stage + dark grey floor
  drawSombreFatalityStage(ctx, width, height, stageY);

  // Expanding HD crimson aftermath under victim after shots
  if (shotsFired > 0) {
    const aftScale = Math.min(1, 0.45 + shotsFired * 0.16);
    drawAftermathProp(ctx, 'fatality_aftermath_crimson', vicX + 6, stageY + 14, 236 * aftScale, Math.min(0.96, 0.4 + shotsFired * 0.18));
  }

  // 2. Attacker + weapon silhouette recoil
  const recoilX = activeShotIdx >= 0 ? -14 * (1 - shotLocalT / 0.24) : 0;
  drawAnimeActor(ctx, fc.winner, winX + recoilX, stageY - 12, 2.25, 1, t * 2, false);
  const gunImg = getFatalitySprite('fatality_gun');
  if (gunImg) {
    ctx.save();
    ctx.translate(winX + 54 + recoilX, stageY - 68);
    if (activeShotIdx >= 0) ctx.rotate(-0.18 * (1 - shotLocalT / 0.24));
    ctx.drawImage(gunImg, -22, -24, 68, 48);
    ctx.restore();
  }

  // 3. Laser sight targeting reticle before shots (0.35s–1.65s)
  if (t >= 0.35 && t < 1.65) {
    const lockP = Math.min(1, (t - 0.35) / 0.9);
    ctx.save();
    ctx.strokeStyle = 'rgba(239, 68, 68, 0.82)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(winX + 86, stageY - 72);
    ctx.lineTo(vicX, stageY - 68);
    ctx.stroke();
    const r = 56 - lockP * 30;
    ctx.beginPath();
    ctx.arc(vicX, stageY - 68, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(vicX - r - 10, stageY - 68);
    ctx.lineTo(vicX + r + 10, stageY - 68);
    ctx.moveTo(vicX, stageY - 68 - r - 10);
    ctx.lineTo(vicX, stageY - 68 + r + 10);
    ctx.stroke();
    ctx.restore();
  }

  // 4. Victim: hit recoil per shot -> dramatic collapse after 4th shot!
  const hitKickX = activeShotIdx >= 0 ? 22 * (1 - shotLocalT / 0.24) : 0;
  if (t < 2.85) {
    const tremble = t < 1.65 ? Math.sin(t * 34) * 2.5 : 0;
    drawAnimeActor(ctx, fc.victim, vicX + hitKickX + tremble, stageY - 12, 2.3, -1, t * 2, true);
  } else {
    const fallP = Math.min(1, (t - 2.85) / 0.42);
    ctx.save();
    ctx.translate(vicX + 18, stageY - 22 + fallP * 18);
    ctx.rotate(fallP * 1.52);
    ctx.filter = 'brightness(0.55) saturate(0.7)';
    drawAnimeActor(ctx, fc.victim, 0, 0, 2.2, -1, 0, true);
    ctx.restore();
  }

  // 5. Muzzle flash, tracer streak, blood spray & flying brass shell casings on each shot!
  for (let i = 0; i < shotTimes.length; i++) {
    const dtS = t - shotTimes[i];
    if (dtS < 0 || dtS > 0.65) continue;
    if (dtS < 0.12) {
      const fp = 1 - dtS / 0.12;
      ctx.save();
      ctx.fillStyle = `rgba(254, 240, 138, ${fp})`;
      ctx.beginPath();
      ctx.arc(winX + 92, stageY - 72, 34 * fp, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = `rgba(255, 255, 255, ${fp})`;
      ctx.lineWidth = 5 * fp;
      ctx.beginPath();
      ctx.moveTo(winX + 92, stageY - 72);
      ctx.lineTo(vicX + 20, stageY - 68 + (i - 1.5) * 14);
      ctx.stroke();
      ctx.restore();
    }
    for (let p = 0; p < 12; p++) {
      const ang = -0.55 + (p / 12) * 1.1 + (i % 2) * 0.15;
      const dist = dtS * (240 + (p % 4) * 85);
      const px = vicX + Math.cos(ang) * dist;
      const py = stageY - 68 + Math.sin(ang) * dist + dtS * dtS * 210;
      ctx.fillStyle = `rgba(220, 38, 38, ${Math.max(0, 1 - dtS / 0.65)})`;
      ctx.beginPath();
      ctx.arc(px, py, 4 + (p % 3) * 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    const sx = winX + 60 - dtS * 95;
    const sy = stageY - 82 - dtS * 140 + dtS * dtS * 380;
    ctx.fillStyle = '#facc15';
    ctx.fillRect(sx, sy, 6, 3);
  }

  if (activeShotIdx >= 0 && shotLocalT < 0.06) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.fillRect(-30, -30, width + 60, height + 60);
  }

  ctx.restore();
  drawCinematicLetterboxAndBanner(
    ctx,
    width,
    height,
    t,
    4.65,
    fc.winner.name,
    fc.variant === 'detonate_gibs' ? 'POINT-BLANK DETONATION' : 'EXECUTION SQUAD',
  );
}

/**
 * Anime Cinema Cutscene: HYDRO OBLITERATE / ABYSS DROWN / ACID MELT / DEVOUR —
 * Deep ocean/toxic anime stage, pressurized hydro/acid surge beam,
 * X-ray skeleton flash, and swirling abyssal whirlpool drag-down!
 */
function renderAnimeHydroFatality(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  fc: FatalityCutsceneState,
): void {
  const t = fc.elapsed;
  const isAcid = fc.variant === 'acid_melt';
  const stageY = height * 0.68;
  const winX = width * 0.22;
  const vicX = width * 0.68;

  ctx.save();
  if (t >= 1.6 && t <= 3.3) {
    const amp = 9;
    ctx.translate((Math.random() - 0.5) * amp * 2, (Math.random() - 0.5) * amp * 2);
  }

  // 1. Unified sombre dark stage + dark grey floor
  drawSombreFatalityStage(ctx, width, height, stageY);

  if (t >= 1.55) {
    const aftA = Math.min(1, (t - 1.55) / 0.55);
    drawAftermathProp(
      ctx,
      isAcid ? 'fatality_aftermath_acid' : 'fatality_aftermath_puddle',
      vicX,
      stageY + 14,
      244,
      aftA * 0.96,
    );
    for (let r = 0; r < 4; r++) {
      const rr = ((t * 110 + r * 38) % 155) + 24;
      ctx.strokeStyle = isAcid
        ? `rgba(132, 204, 22, ${(1 - rr / 180) * 0.55})`
        : `rgba(56, 189, 248, ${(1 - rr / 180) * 0.55})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(vicX, stageY + 12, rr, rr * 0.25, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // 2. Attacker
  drawAnimeActor(ctx, fc.winner, winX, stageY - 12, 2.25, 1, t * 2, false, t >= 1.6 ? (isAcid ? '#84cc16' : '#38bdf8') : undefined);

  // 3. Victim: blasted -> exact skeleton flash -> dragged into vortex!
  if (t < 1.6) {
    drawAnimeActor(ctx, fc.victim, vicX + Math.sin(t * 32) * 3, stageY - 12, 2.3, -1, t * 2, true);
  } else if (t < 3.25) {
    const p = (t - 1.6) / 1.65;
    const spin = p * 9;
    const sinkY = p * 46;
    const sc = 1 - p * 0.35;
    ctx.save();
    ctx.translate(vicX + Math.sin(spin) * 14, stageY - 12 + sinkY);
    ctx.scale(sc, sc);
    if (Math.floor((t - 1.6) * 10) % 2 === 0) {
      drawExactPokemonSkeleton(
        ctx,
        fc.victim,
        0,
        0,
        2.3,
        -1,
        isAcid
          ? 'brightness(1.3) drop-shadow(0 0 10px #84cc16)'
          : 'brightness(1.35) drop-shadow(0 0 10px #38bdf8)',
      );
    } else {
      drawAnimeActor(ctx, fc.victim, 0, 0, 2.3, -1, t * 2, true);
    }
    ctx.restore();
  } else {
    for (let b = 0; b < 18; b++) {
      const bp = ((t - 3.25) * 0.9 + b * 0.09) % 1;
      const bx = vicX + Math.sin(b * 3.1 + t * 3) * 58;
      const by = stageY + 10 - bp * 190;
      ctx.strokeStyle = isAcid ? `rgba(163, 230, 53, ${1 - bp})` : `rgba(125, 211, 252, ${1 - bp})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(bx, by, 5 + (b % 4) * 3, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // 4. Massive pressurized hydro cannon / acid torrent beam (1.60s–3.15s)
  if (t >= 1.6 && t <= 3.15) {
    const bp = Math.min(1, (t - 1.6) / 0.16);
    const endX = winX + 44 + (vicX - winX + 80) * bp;
    const beamH = 66 + Math.sin(t * 28) * 10;
    const grad = ctx.createLinearGradient(0, stageY - 68 - beamH / 2, 0, stageY - 68 + beamH / 2);
    grad.addColorStop(0, isAcid ? 'rgba(77,124,15,0.1)' : 'rgba(14,165,233,0.15)');
    grad.addColorStop(0.5, isAcid ? 'rgba(217,249,157,0.95)' : 'rgba(224,242,254,0.96)');
    grad.addColorStop(1, isAcid ? 'rgba(77,124,15,0.1)' : 'rgba(14,165,233,0.15)');
    ctx.fillStyle = grad;
    ctx.fillRect(winX + 44, stageY - 68 - beamH / 2, endX - (winX + 44), beamH);

    for (let d = 0; d < 22; d++) {
      const ang = (d / 22) * Math.PI * 2 + t * 4;
      const rad = 28 + ((t * 240 + d * 19) % 115);
      ctx.fillStyle = isAcid ? 'rgba(163, 230, 53, 0.82)' : 'rgba(186, 230, 253, 0.85)';
      ctx.beginPath();
      ctx.arc(vicX + Math.cos(ang) * rad, stageY - 64 + Math.sin(ang) * rad * 0.7, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  if (t >= 1.6 && t <= 1.72) {
    ctx.fillStyle = isAcid ? 'rgba(217, 249, 157, 0.65)' : 'rgba(224, 242, 254, 0.72)';
    ctx.fillRect(-30, -30, width + 60, height + 60);
  }

  ctx.restore();
  drawCinematicLetterboxAndBanner(
    ctx,
    width,
    height,
    t,
    4.65,
    fc.winner.name,
    isAcid ? 'ACID DISSOLUTION' : 'ABYSSAL OBLITERATION',
  );
}

/**
 * Anime Cinema Cutscene: BOULDER CRUSH —
 * Looming meteor shadow over trembling victim -> colossal boulder slam at 1.60s
 * with white-hot impact frame, seismic shockwaves, rock shards, and crimson burst!
 */
function renderAnimeBoulderCrushFatality(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  fc: FatalityCutsceneState,
): void {
  const t = fc.elapsed;
  const stageY = height * 0.68;
  const winX = width * 0.22;
  const vicX = width * 0.66;

  ctx.save();
  if (t >= 1.6 && t <= 2.35) {
    const amp = (1 - (t - 1.6) / 0.75) * 20;
    ctx.translate((Math.random() - 0.5) * amp * 2, (Math.random() - 0.5) * amp * 2);
  }

  // 1. Unified sombre dark stage + dark grey floor
  drawSombreFatalityStage(ctx, width, height, stageY);

  const shadowP = Math.min(1, t / 1.6);
  ctx.fillStyle = `rgba(0, 0, 0, ${0.35 + shadowP * 0.55})`;
  ctx.beginPath();
  ctx.ellipse(vicX, stageY + 12, 48 + shadowP * 98, 14 + shadowP * 24, 0, 0, Math.PI * 2);
  ctx.fill();

  // Attacker
  drawAnimeActor(ctx, fc.winner, winX, stageY - 12, 2.25, 1, t * 2, false);

  // Victim trembling until slammed flat at 1.60s
  if (t < 1.64) {
    drawAnimeActor(ctx, fc.victim, vicX + Math.sin(t * 40) * 4, stageY - 12, 2.3, -1, t * 2, true);
  } else {
    const splatP = Math.min(1, (t - 1.6) / 0.38);
    drawAftermathProp(ctx, 'fatality_aftermath_crater', vicX, stageY + 16, 260 * (0.75 + 0.25 * splatP), splatP * 0.98);
  }

  // Colossal shaded boulder falling (1.15s–1.60s) and resting on crushed crater (1.60s+)
  if (t >= 1.15) {
    const dropP = Math.min(1, (t - 1.15) / 0.45);
    const by = -140 + dropP * dropP * (stageY - 40 + 140);
    const boulderImg = getFatalitySprite('fatality_boulder');
    if (boulderImg) {
      ctx.drawImage(boulderImg, vicX - 118, by - 110, 236, 195);
    } else {
      ctx.fillStyle = '#57534e';
      ctx.beginPath();
      ctx.arc(vicX, by - 20, 96, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Seismic shockwave & flying rock shards on slam
  if (t >= 1.6 && t <= 2.6) {
    const sp = (t - 1.6) / 1.0;
    ctx.strokeStyle = `rgba(251, 191, 36, ${1 - sp})`;
    ctx.lineWidth = 7 * (1 - sp);
    ctx.beginPath();
    ctx.ellipse(vicX, stageY + 12, 85 + sp * 240, 22 + sp * 58, 0, 0, Math.PI * 2);
    ctx.stroke();

    for (let r = 0; r < 16; r++) {
      const ang = -Math.PI + (r / 15) * Math.PI;
      const dist = sp * (160 + (r % 4) * 65);
      const rx = vicX + Math.cos(ang) * dist;
      const ry = stageY + Math.sin(ang) * dist * 0.65 + sp * sp * 140;
      ctx.fillStyle = r % 3 === 0 ? '#dc2626' : '#78716c';
      ctx.fillRect(rx - 6, ry - 6, 12, 12);
    }
  }

  if (t >= 1.6 && t <= 1.72) {
    ctx.fillStyle = 'rgba(255, 245, 220, 0.78)';
    ctx.fillRect(-30, -30, width + 60, height + 60);
  }

  ctx.restore();
  drawCinematicLetterboxAndBanner(ctx, width, height, t, 4.65, fc.winner.name, 'CRUSHED FLAT');
}

/**
 * Anime Cinema Cutscene: DEVOUR CHOMP —
 * Dark predator spotlight -> colossal razor-fanged jaws open wide around the trembling victim
 * -> savage bite SLAM at 1.60s + bone-crunching second chew at 2.25s -> swallowed whole!
 */
function renderAnimeDevourFatality(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  fc: FatalityCutsceneState,
): void {
  const t = fc.elapsed;
  const stageY = height * 0.68;
  const winX = width * 0.22;
  const vicX = width * 0.66;

  ctx.save();
  const bite1 = t >= 1.6 && t <= 1.95;
  const bite2 = t >= 2.25 && t <= 2.6;
  if (bite1 || bite2) {
    const amp = bite1 ? 18 : 14;
    ctx.translate((Math.random() - 0.5) * amp * 2, (Math.random() - 0.5) * amp * 2);
  }

  // 1. Unified sombre dark stage + dark grey floor
  drawSombreFatalityStage(ctx, width, height, stageY);

  // High-resolution crimson aftermath left behind after devouring
  if (t >= 1.6) {
    const poolP = Math.min(1, (t - 1.6) / 0.55);
    drawAftermathProp(ctx, 'fatality_aftermath_crimson', vicX, stageY + 14, 232 * (0.65 + 0.35 * poolP), poolP * 0.96);
  }

  // 2. Attacker lunging forward to devour
  const lungeX = t >= 1.25 && t < 3.1 ? Math.min(95, (t - 1.25) * 260) : 0;
  drawAnimeActor(ctx, fc.winner, winX + lungeX, stageY - 12, 2.3, 1, t * 2.4, false, t >= 1.4 && t < 2.8 ? '#ef4444' : undefined);

  // 3. Victim: trembling -> violently bitten & dragged into the jaws -> completely GONE after 2.45s!
  if (t < 1.6) {
    drawAnimeActor(ctx, fc.victim, vicX + Math.sin(t * 42) * 4, stageY - 12, 2.3, -1, t * 2, true);
  } else if (t < 2.45) {
    const gulpP = (t - 1.6) / 0.85;
    const sc = Math.max(0.15, 1 - gulpP * 0.85);
    ctx.save();
    ctx.translate(vicX, stageY - 52);
    ctx.scale(sc, sc * (1 - gulpP * 0.4));
    ctx.filter = 'brightness(0.7) saturate(1.4)';
    drawAnimeActor(ctx, fc.victim, 0, 40, 2.3, -1, t * 5, true);
    ctx.restore();
  } else {
    // Stray chewed bone resting in the crimson puddle
    ctx.save();
    ctx.strokeStyle = '#f5f5f4';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(vicX - 18, stageY + 10);
    ctx.lineTo(vicX + 20, stageY + 18);
    ctx.stroke();
    ctx.fillStyle = '#f5f5f4';
    ctx.beginPath();
    ctx.arc(vicX - 20, stageY + 8, 4.5, 0, Math.PI * 2);
    ctx.arc(vicX - 18, stageY + 13, 4.5, 0, Math.PI * 2);
    ctx.arc(vicX + 22, stageY + 16, 4.5, 0, Math.PI * 2);
    ctx.arc(vicX + 20, stageY + 21, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 4. Colossal Razor-Fanged Anime Jaws slamming shut around the victim (1.05s–2.95s)!
  if (t >= 1.05 && t <= 2.95) {
    let gap = 92;
    if (t < 1.52) {
      gap = 125 - Math.min(1, (t - 1.05) / 0.47) * 28;
    } else if (t < 1.92) {
      // SLAM SHUT!
      gap = Math.max(0, 97 * (1 - (t - 1.52) / 0.1));
    } else if (t < 2.2) {
      // Re-open slightly for second savage chew
      gap = ((t - 1.92) / 0.28) * 58;
    } else if (t < 2.55) {
      // SECOND CRUNCH SLAM!
      gap = Math.max(0, 58 * (1 - (t - 2.2) / 0.08));
    } else {
      gap = 0;
    }

    const fadeOut = t > 2.6 ? Math.max(0, 1 - (t - 2.6) / 0.35) : 1;
    const drawJawRow = (isTop: boolean) => {
      ctx.save();
      ctx.globalAlpha = fadeOut;
      const baseY = stageY - 62 + (isTop ? -gap - 38 : gap + 38);
      const dir = isTop ? 1 : -1;
      // Dark crimson gums
      ctx.fillStyle = '#7f1d1d';
      ctx.strokeStyle = '#090204';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(vicX, baseY - dir * 18, 128, 34, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Razor-sharp curved ivory fangs
      const fangXs = [-92, -62, -32, 0, 32, 62, 92];
      for (let i = 0; i < fangXs.length; i++) {
        const fx = vicX + fangXs[i];
        const fLen = i === 1 || i === 5 ? 56 : i === 0 || i === 6 ? 42 : 46;
        ctx.fillStyle = '#fefce8';
        ctx.beginPath();
        ctx.moveTo(fx - 13, baseY);
        ctx.lineTo(fx, baseY + dir * fLen);
        ctx.lineTo(fx + 13, baseY);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    };
    drawJawRow(true);
    drawJawRow(false);
  }

  // Crimson crunch spray bursts on both bites (1.60s & 2.25s)
  for (const bt of [1.6, 2.25]) {
    const dtB = t - bt;
    if (dtB < 0 || dtB > 0.65) continue;
    for (let p = 0; p < 18; p++) {
      const ang = (p / 18) * Math.PI * 2 + bt;
      const dist = dtB * (180 + (p % 4) * 75);
      const px = vicX + Math.cos(ang) * dist;
      const py = stageY - 58 + Math.sin(ang) * dist + dtB * dtB * 190;
      ctx.fillStyle = p % 4 === 0 ? `rgba(254, 249, 195, ${1 - dtB / 0.65})` : `rgba(220, 38, 38, ${1 - dtB / 0.65})`;
      ctx.beginPath();
      ctx.arc(px, py, 4 + (p % 3) * 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  if ((t >= 1.6 && t <= 1.7) || (t >= 2.25 && t <= 2.34)) {
    ctx.fillStyle = 'rgba(255, 225, 225, 0.72)';
    ctx.fillRect(-30, -30, width + 60, height + 60);
  }

  ctx.restore();
  drawCinematicLetterboxAndBanner(ctx, width, height, t, 4.65, fc.winner.name, 'DEVOURED ALIVE');
}

/**
 * 1) VOID SINGULARITY: Cosmic black hole rips open, pulls & stretches the victim inward, and implodes!
 */
function renderAnimeBlackHoleFatality(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  fc: FatalityCutsceneState,
): void {
  const t = fc.elapsed;
  const singImg = getFatalityVfx('fatality_singularity');
  const stageY = height * 0.67;
  const winX = width * 0.22;
  const vicX = width * 0.62;
  const winZoom = Math.min(2.1, Math.max(1.25, 98 / Math.max(32, fc.winner.radius * 3.0)));
  const vicZoom = Math.min(2.0, Math.max(1.2, 92 / Math.max(32, fc.victim.radius * 3.0)));

  ctx.save();
  if (t >= 1.55 && t <= 3.1) {
    const mag = 11 * Math.sin(((t - 1.55) / 1.55) * Math.PI);
    ctx.translate(Math.sin(t * 140) * mag, Math.cos(t * 115) * mag * 0.7);
  }

  drawSombreFatalityStage(ctx, width, height, stageY);

  // Winner channeling the cosmic void
  ctx.save();
  ctx.translate(winX, stageY);
  ctx.scale(winZoom, winZoom);
  drawPokemonSprite(ctx, {
    species: fc.winner, x: 0, y: 0, z: 0, facingX: 1, facingY: 0,
    animTime: t * 2.2, isMoving: false, isCharging: t < 2.4, isCasting: t >= 1.4 && t < 3.0,
    hitFlashTimer: 0, invulnTimer: 0, isEnemy: false,
  });
  ctx.restore();

  // Cosmic singularity image spinning & expanding above the victim
  if (t >= 0.9 && t < 4.2 && singImg) {
    const p = t < 2.8 ? Math.min(1, (t - 0.9) / 1.4) : Math.max(0, 1 - (t - 2.8) / 1.4);
    const sz = (120 + p * 210) * (t > 2.75 && t < 3.2 ? 1.25 : 1);
    ctx.save();
    ctx.translate(vicX, stageY - 56);
    ctx.rotate(t * 2.4);
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = Math.min(1, p * 1.15);
    ctx.drawImage(singImg, -sz / 2, -sz / 2, sz, sz);
    ctx.restore();
  }

  // Victim pulled upward, spiraling, and stretched into the singularity!
  if (t < 2.95) {
    const pullP = t < 1.5 ? 0 : Math.min(1, (t - 1.5) / 1.45);
    const curY = stageY - pullP * 54;
    const stretchX = Math.max(0.06, 1 - pullP * 0.92);
    const stretchY = 1 + Math.sin(pullP * Math.PI) * 0.85 - pullP * 0.85;
    ctx.save();
    ctx.translate(vicX + Math.sin(t * 32) * (1 - pullP) * 4, curY);
    ctx.rotate(pullP * 6.5);
    ctx.scale(vicZoom * stretchX, vicZoom * Math.max(0.06, stretchY));
    ctx.globalAlpha = Math.max(0, 1 - Math.max(0, (pullP - 0.72) / 0.28));
    drawPokemonSprite(ctx, {
      species: fc.victim, x: 0, y: 0, z: 0, facingX: -1, facingY: 0,
      animTime: t * 3, isMoving: false, isCharging: false, isCasting: false,
      hitFlashTimer: pullP > 0.2 ? 0.2 : 0, invulnTimer: 0, isEnemy: true,
    });
    ctx.restore();
  } else {
    // Stardust implosion shards bursting outward
    const burstP = Math.min(1, (t - 2.95) / 1.1);
    if (burstP < 1) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 18; i++) {
        const ang = (Math.PI * 2 * i) / 18 + 0.3;
        const dist = burstP * (90 + (i % 3) * 55);
        const px = vicX + Math.cos(ang) * dist;
        const py = stageY - 56 + Math.sin(ang) * dist;
        ctx.globalAlpha = 1 - burstP;
        ctx.strokeStyle = i % 2 === 0 ? '#e879f9' : '#38bdf8';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px - Math.cos(ang) * 18, py - Math.sin(ang) * 18);
        ctx.stroke();
      }
      ctx.restore();
    }
    const aftA = Math.min(1, (t - 2.95) / 0.5);
    drawAftermathProp(ctx, 'fatality_aftermath_scorch', vicX, stageY + 10, 210, aftA * 0.9);
  }

  ctx.restore();
  drawCinematicLetterboxAndBanner(ctx, width, height, t, 4.35, fc.winner.name, 'VOID SINGULARITY');
}

/**
 * 2) GLACIAL SHATTER: Flash-freezes victim inside crystal ice monolith, then shatters into flying diamond shards!
 */
function renderAnimeFrostShatterFatality(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  fc: FatalityCutsceneState,
): void {
  const t = fc.elapsed;
  const iceImg = getFatalityVfx('fatality_ice_prison');
  const stageY = height * 0.67;
  const winX = width * 0.22;
  const vicX = width * 0.62;
  const winZoom = Math.min(2.1, Math.max(1.25, 98 / Math.max(32, fc.winner.radius * 3.0)));
  const vicZoom = Math.min(2.0, Math.max(1.2, 92 / Math.max(32, fc.victim.radius * 3.0)));

  ctx.save();
  if (t >= 2.75 && t <= 3.2) {
    const mag = 14 * (1 - (t - 2.75) / 0.45);
    ctx.translate(Math.sin(t * 155) * mag, Math.cos(t * 125) * mag * 0.7);
  }

  drawSombreFatalityStage(ctx, width, height, stageY);

  // Winner
  ctx.save();
  ctx.translate(winX, stageY);
  ctx.scale(winZoom, winZoom);
  drawPokemonSprite(ctx, {
    species: fc.winner, x: 0, y: 0, z: 0, facingX: 1, facingY: 0,
    animTime: t < 2.9 ? t * 2 : 0, isMoving: false, isCharging: t < 1.6, isCasting: t >= 1.5 && t < 2.8,
    hitFlashTimer: 0, invulnTimer: 0, isEnemy: false,
  });
  ctx.restore();

  // Victim frozen solid then shattered at t = 2.78s
  if (t < 2.78) {
    const freezeP = t < 1.35 ? 0 : Math.min(1, (t - 1.35) / 0.65);
    ctx.save();
    ctx.translate(vicX + (t > 2.2 ? Math.sin(t * 95) * 3 : 0), stageY);
    ctx.scale(vicZoom, vicZoom);
    if (freezeP > 0.2) {
      ctx.filter = `hue-rotate(155deg) saturate(1.4) brightness(${1 + freezeP * 0.25})`;
    }
    drawPokemonSprite(ctx, {
      species: fc.victim, x: 0, y: 0, z: 0, facingX: -1, facingY: 0,
      animTime: freezeP > 0.5 ? 0 : t * 2, isMoving: false, isCharging: false, isCasting: false,
      hitFlashTimer: t > 2.6 ? 0.2 : 0, invulnTimer: 0, isEnemy: true,
    });
    ctx.restore();

    if (t >= 1.35 && iceImg) {
      const growP = Math.min(1, (t - 1.35) / 0.55);
      const sz = 165 + growP * 85;
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      ctx.globalAlpha = 0.88 * growP;
      ctx.drawImage(iceImg, vicX - sz / 2, stageY - sz + 38, sz, sz);
      ctx.restore();
    }
  } else {
    // Shattered diamond ice shards exploding across the stage!
    const shP = Math.min(1, (t - 2.78) / 1.15);
    if (shP < 1) {
      ctx.save();
      for (let i = 0; i < 24; i++) {
        const ang = (Math.PI * 2 * i) / 24 + (i % 3) * 0.12;
        const spd = 110 + (i % 4) * 55;
        const sx = vicX + Math.cos(ang) * spd * shP;
        const sy = stageY - 46 + Math.sin(ang) * spd * shP * 0.72 + shP * shP * 110;
        const sz = (12 - (i % 3) * 3) * (1 - shP * 0.55);
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(ang + shP * 8);
        ctx.globalAlpha = 1 - shP;
        ctx.fillStyle = i % 2 === 0 ? '#bae6fd' : '#ffffff';
        ctx.beginPath();
        ctx.moveTo(0, -sz);
        ctx.lineTo(sz * 0.45, 0);
        ctx.lineTo(0, sz);
        ctx.lineTo(-sz * 0.45, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    }
    const aftA = Math.min(1, (t - 2.8) / 0.45);
    drawAftermathProp(ctx, 'fatality_aftermath_puddle', vicX, stageY + 12, 220, aftA * 0.92);
  }

  ctx.restore();
  drawCinematicLetterboxAndBanner(ctx, width, height, t, 4.35, fc.winner.name, 'GLACIAL SHATTER');
}

/**
 * 3) ORBITAL LASER: Vertical sky-splitting plasma beam obliterates the victim into a charred skeleton!
 */
function renderAnimeOrbitalLaserFatality(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  fc: FatalityCutsceneState,
): void {
  const t = fc.elapsed;
  const beamImg = getFatalityVfx('fatality_orbital_beam');
  const stageY = height * 0.67;
  const winX = width * 0.2;
  const vicX = width * 0.63;
  const winZoom = Math.min(2.1, Math.max(1.25, 98 / Math.max(32, fc.winner.radius * 3.0)));
  const vicZoom = Math.min(2.0, Math.max(1.2, 92 / Math.max(32, fc.victim.radius * 3.0)));

  ctx.save();
  if (t >= 1.6 && t <= 3.15) {
    const mag = 13 * Math.min(1, (3.15 - t) / 0.5);
    ctx.translate(Math.sin(t * 150) * mag, Math.cos(t * 130) * mag * 0.7);
  }

  drawSombreFatalityStage(ctx, width, height, stageY);

  // Winner
  ctx.save();
  ctx.translate(winX, stageY);
  ctx.scale(winZoom, winZoom);
  drawPokemonSprite(ctx, {
    species: fc.winner, x: 0, y: 0, z: 0, facingX: 1, facingY: 0,
    animTime: t * 2, isMoving: false, isCharging: t < 1.6, isCasting: t >= 1.6 && t < 3.1,
    hitFlashTimer: 0, invulnTimer: 0, isEnemy: false,
  });
  ctx.restore();

  // Target laser sight vertical beam before impact (0.7s..1.6s)
  if (t >= 0.65 && t < 1.6) {
    const lockP = (t - 0.65) / 0.95;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = `rgba(56, 189, 248, ${0.4 + lockP * 0.6})`;
    ctx.lineWidth = 2 + lockP * 4;
    ctx.beginPath();
    ctx.moveTo(vicX, 0);
    ctx.lineTo(vicX, stageY + 10);
    ctx.stroke();
    ctx.restore();
  }

  // Victim -> incinerated skeleton after orbital laser
  if (t < 2.65) {
    ctx.save();
    ctx.translate(vicX + (t >= 1.6 ? Math.sin(t * 110) * 6 : 0), stageY);
    ctx.scale(vicZoom, vicZoom);
    drawPokemonSprite(ctx, {
      species: fc.victim, x: 0, y: 0, z: 0, facingX: -1, facingY: 0,
      animTime: t * 2.5, isMoving: false, isCharging: false, isCasting: false,
      hitFlashTimer: t >= 1.6 ? 0.3 : 0, invulnTimer: 0, isEnemy: true,
    });
    ctx.restore();
  } else {
    const aftA = Math.min(1, (t - 2.65) / 0.4);
    drawAftermathProp(ctx, 'fatality_aftermath_scorch', vicX, stageY + 12, 235, aftA * 0.95);
    drawExactPokemonSkeleton(ctx, fc.victim, vicX, stageY, vicZoom, -1, 'brightness(0.42) contrast(1.4)');
  }

  // Colossal orbital laser pillar (1.58s..3.35s)
  if (t >= 1.58 && t < 3.35 && beamImg) {
    const fade = t < 2.85 ? 1 : Math.max(0, 1 - (t - 2.85) / 0.5);
    const beamW = 240 + Math.sin(t * 48) * 18;
    const beamH = stageY + 60;
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = fade;
    ctx.drawImage(beamImg, vicX - beamW / 2, -20, beamW, beamH);
    ctx.restore();
  }

  ctx.restore();
  drawCinematicLetterboxAndBanner(ctx, width, height, t, 4.35, fc.winner.name, 'ORBITAL LASER');
}

/**
 * 4) METEOR CATACLYSM: Blazing molten meteor plummets from the heavens into a fiery crater explosion!
 */
function renderAnimeMeteorCataclysmFatality(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  fc: FatalityCutsceneState,
): void {
  const t = fc.elapsed;
  const meteorImg = getFatalityVfx('fatality_meteor_impact');
  const stageY = height * 0.67;
  const winX = width * 0.2;
  const vicX = width * 0.62;
  const winZoom = Math.min(2.1, Math.max(1.25, 98 / Math.max(32, fc.winner.radius * 3.0)));
  const vicZoom = Math.min(2.0, Math.max(1.2, 92 / Math.max(32, fc.victim.radius * 3.0)));

  ctx.save();
  if (t >= 2.25 && t <= 2.9) {
    const mag = 16 * (1 - (t - 2.25) / 0.65);
    ctx.translate(Math.sin(t * 140) * mag, Math.cos(t * 115) * mag * 0.8);
  }

  drawSombreFatalityStage(ctx, width, height, stageY);

  // Winner
  ctx.save();
  ctx.translate(winX, stageY);
  ctx.scale(winZoom, winZoom);
  drawPokemonSprite(ctx, {
    species: fc.winner, x: 0, y: 0, z: 0, facingX: 1, facingY: 0,
    animTime: t * 2, isMoving: false, isCharging: t < 1.5, isCasting: t >= 1.4 && t < 2.4,
    hitFlashTimer: 0, invulnTimer: 0, isEnemy: false,
  });
  ctx.restore();

  // Victim before meteor impact at t = 2.25s
  if (t < 2.28) {
    ctx.save();
    ctx.translate(vicX + (t > 1.7 ? Math.sin(t * 65) * 4 : 0), stageY);
    ctx.scale(vicZoom, vicZoom);
    drawPokemonSprite(ctx, {
      species: fc.victim, x: 0, y: 0, z: 0, facingX: -1, facingY: 0,
      animTime: t * 2.5, isMoving: false, isCharging: false, isCasting: false,
      hitFlashTimer: t > 2.1 ? 0.2 : 0, invulnTimer: 0, isEnemy: true,
    });
    ctx.restore();
  } else {
    const aftA = Math.min(1, (t - 2.28) / 0.35);
    drawAftermathProp(ctx, 'fatality_aftermath_crater', vicX, stageY + 14, 260, aftA * 0.96);
    drawAftermathProp(ctx, 'fatality_aftermath_ashes', vicX, stageY + 8, 210, aftA * 0.85);
  }

  // Blazing meteor plunging diagonally from top-right to vicX, stageY (1.25s..2.65s)
  if (t >= 1.25 && t < 2.85 && meteorImg) {
    const fallP = Math.min(1, (t - 1.25) / 1.0);
    const ease = fallP * fallP;
    const mx = vicX + (1 - ease) * 260;
    const my = stageY - 26 - (1 - ease) * 340;
    const sz = 180 + ease * 110;
    const fade = t < 2.3 ? 1 : Math.max(0, 1 - (t - 2.3) / 0.55);
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = fade;
    ctx.drawImage(meteorImg, mx - sz / 2, my - sz / 2, sz, sz);
    ctx.restore();
  }

  // White-orange impact flash
  if (t >= 2.22 && t < 2.65) {
    const flashA = Math.max(0, 1 - (t - 2.22) / 0.43);
    ctx.fillStyle = `rgba(255, 237, 213, ${flashA * 0.82})`;
    ctx.fillRect(0, 0, width, height);
  }

  ctx.restore();
  drawCinematicLetterboxAndBanner(ctx, width, height, t, 4.35, fc.winner.name, 'METEOR CATACLYSM');
}

/**
 * Slow, cinematic, type-matched Mortal Kombat-style Fatalities (8.2s):
 * Every variant routes to a dedicated, clutter-free anime cinema cutscene!
 */
export function renderFatalityCutscene(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  fc: FatalityCutsceneState,
): void {
  const animeKind: string = fc.variant;
  if (animeKind === 'black_hole') {
    renderAnimeBlackHoleFatality(ctx, width, height, fc);
    return;
  }
  if (animeKind === 'frost_shatter') {
    renderAnimeFrostShatterFatality(ctx, width, height, fc);
    return;
  }
  if (animeKind === 'orbital_laser') {
    renderAnimeOrbitalLaserFatality(ctx, width, height, fc);
    return;
  }
  if (animeKind === 'meteor_cataclysm') {
    renderAnimeMeteorCataclysmFatality(ctx, width, height, fc);
    return;
  }
  if (animeKind === 'bisect_slash' || animeKind === 'dash_shred' || animeKind === 'razor_storm') {
    renderAnimeBisectFatality(ctx, width, height, fc);
    return;
  }
  if (animeKind === 'fire_inferno' || animeKind === 'bonfire_roast') {
    renderAnimeInfernoFatality(ctx, width, height, fc);
    return;
  }
  if (animeKind === 'high_voltage' || animeKind === 'psychic_crush') {
    renderAnimeElectrocuteFatality(ctx, width, height, fc);
    return;
  }
  if (animeKind === 'gun_execute' || animeKind === 'detonate_gibs') {
    renderAnimeGunExecuteFatality(ctx, width, height, fc);
    return;
  }
  if (animeKind === 'boulder_crush') {
    renderAnimeBoulderCrushFatality(ctx, width, height, fc);
    return;
  }
  if (animeKind === 'devour_chomp') {
    renderAnimeDevourFatality(ctx, width, height, fc);
    return;
  }
  renderAnimeHydroFatality(ctx, width, height, fc);
  return;
}
