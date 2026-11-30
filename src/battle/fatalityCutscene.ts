import { PokemonSpecies } from '../data/pokemon';
import { TYPE_COLORS } from '../data/types';
import { drawPokemonSprite } from '../sprites/spriteRenderer';

export interface FatalityCutsceneState {
  winner: PokemonSpecies;
  victim: PokemonSpecies;
  elapsed: number;
  duration: number;
}

export const FATALITY_CUTSCENE_DURATION = 4.8;

const FIRE_FRAME_SIZE = 64;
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
 * Slower, cinematic Mortal Kombat-style arcade Fatality execution sequence (4.8s):
 *  - Phase 1 (0.00 - 1.25s): Crimson eclipse + deep reverb "FINISH HIM!" + fiery charge
 *  - Phase 2 (1.25 - 2.75s): Animated vfx_fire.png inferno blast + victim flashing into
 *                             species-matched Pokémon X-ray skeleton
 *  - Phase 3 (2.70 - 4.80s): Obliteration flash + fatality_blood_splatter.png & lingering
 *                             slow-dripping crimson blood + fatality_skull.png + "FATALITY"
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
  const skeletonImg = getFatalitySprite(getSkeletonIdForPokemon(fc.victim));
  const bloodImg = getFatalitySprite('fatality_blood_splatter');
  const skullImg = getFatalitySprite('fatality_skull');

  ctx.save();

  // Camera shake during inferno & obliteration!
  if (t >= 1.25 && t <= 2.95) {
    const intensity = t > 2.45 ? 11 : 5.5;
    ctx.translate((Math.random() - 0.5) * intensity * 2, (Math.random() - 0.5) * intensity * 2);
  }

  // 1. Dark Eclipse Background with Crimson Vignette
  const bg = ctx.createRadialGradient(
    width * 0.5,
    height * 0.52,
    40,
    width * 0.5,
    height * 0.52,
    width * 0.72,
  );
  bg.addColorStop(0, '#2a080d');
  bg.addColorStop(0.55, '#120306');
  bg.addColorStop(1, '#040102');
  ctx.fillStyle = bg;
  ctx.fillRect(-20, -20, width + 40, height + 40);

  // Dark stone battle floor
  ctx.fillStyle = '#1c1917';
  ctx.fillRect(0, height * 0.68, width, height * 0.32);
  ctx.fillStyle = '#7f1d1d';
  ctx.fillRect(0, height * 0.68, width, 3);

  const winX = width * 0.23;
  const winY = height * 0.66;
  const vicX = width * 0.75;
  const vicY = height * 0.66;

  // 2. Winner Pokémon (charging in Phase 1, unleashing fire in Phase 2, victory pose in Phase 3)
  ctx.save();
  ctx.translate(winX, winY);
  const winZoom = Math.min(2.1, Math.max(1.15, 95 / Math.max(32, fc.winner.radius * 3.0)));
  ctx.scale(winZoom, winZoom);
  drawPokemonSprite(ctx, {
    species: fc.winner,
    x: 0,
    y: 0,
    z: 0,
    facingX: t >= 3.05 ? 0 : 1,
    facingY: t >= 3.05 ? 1 : 0,
    animTime: t * 1.3,
    isMoving: false,
    isCharging: t < 1.35,
    isCasting: t >= 1.15 && t <= 2.75,
    castColor: primaryColor,
    hitFlashTimer: 0,
    invulnTimer: 0,
    isEnemy: false,
  });
  ctx.restore();

  // 3. Victim Pokémon -> Flashing X-Ray Skeleton while burned/electrocuted!
  if (t < 2.76) {
    const isBurning = t >= 1.42;
    const dazeSway = !isBurning ? Math.sin(t * 10) * 5 : (Math.random() - 0.5) * 9;
    const dissolveAlpha = t > 2.48 ? Math.max(0, 1 - (t - 2.48) / 0.28) : 1;

    // Alternate rapidly between victim sprite and charred/electrocuted skeleton (then lock skeleton at end!)
    const showSkeleton =
      isBurning &&
      skeletonImg !== null &&
      (t >= 2.28 || Math.floor((t - 1.42) / 0.11) % 2 === 0);

    ctx.save();
    ctx.globalAlpha = dissolveAlpha;
    ctx.translate(vicX + dazeSway, vicY);

    if (showSkeleton && skeletonImg) {
      // Electric/fire X-ray glow behind skeleton
      const glowGrad = ctx.createRadialGradient(0, -48, 8, 0, -48, 72);
      glowGrad.addColorStop(0, 'rgba(186, 230, 253, 0.72)');
      glowGrad.addColorStop(0.55, 'rgba(251, 146, 60, 0.35)');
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
        hitFlashTimer: isBurning ? 0.14 : 0,
        invulnTimer: 0,
        isEnemy: true,
      });
    }
    ctx.restore();
  }

  // 4. Phase 1 Header: "FINISH HIM!" (lingers while deep reverb voice speaks!)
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

  // 5. Phase 2 (1.25s - 2.80s): Animated vfx_fire.png Inferno Stream & Engulfing Flames!
  if (t >= 1.25 && t <= 2.82) {
    const bp = Math.min(1, (t - 1.25) / 0.32);
    const bFade = t > 2.52 ? Math.max(0, 1 - (t - 2.52) / 0.3) : 1;
    const startX = winX + 38;
    const startY = winY - 36;
    const endX = startX + (vicX - startX + 36) * bp;
    const endY = vicY - 40;

    ctx.save();
    ctx.globalAlpha = bFade;
    ctx.imageSmoothingEnabled = false;

    // Subtle fiery energy core behind the fire sprites
    ctx.strokeStyle = 'rgba(249, 115, 22, 0.55)';
    ctx.lineWidth = 52 * bFade;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.lineTo(endX, endY);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(254, 240, 138, 0.78)';
    ctx.lineWidth = 18 * bFade;
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.lineTo(endX, endY);
    ctx.stroke();

    // Stream of animated vfx_fire.png sprites shooting from winner to victim!
    if (fireSheet) {
      const count = 9;
      for (let i = 0; i < count; i++) {
        const frac = (i / (count - 1)) * bp;
        const fx = startX + (vicX - startX) * frac;
        const fy = startY + (endY - startY) * frac + Math.sin(t * 18 + i * 1.4) * 10;
        const frame = Math.floor(t * 14 + i) % 3;
        const size = 62 + frac * 52;
        ctx.drawImage(
          fireSheet,
          frame * FIRE_FRAME_SIZE,
          0,
          FIRE_FRAME_SIZE,
          FIRE_FRAME_SIZE,
          fx - size / 2,
          fy - size / 2,
          size,
          size,
        );
      }

      // Massive engulfing fire pillar around the victim once stream arrives!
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
          ctx.drawImage(
            fireSheet,
            frame * FIRE_FRAME_SIZE,
            0,
            FIRE_FRAME_SIZE,
            FIRE_FRAME_SIZE,
            vicX + p.dx + wobbleX - p.sz / 2,
            vicY + p.dy - p.sz / 2,
            p.sz,
            p.sz,
          );
        }
      }
    }

    ctx.restore();
  }

  // Obliteration ember & crimson burst (2.62s - 3.95s)
  if (t >= 2.62 && t <= 4.1) {
    const ep = (t - 2.62) / 1.48;
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - ep);
    for (let i = 0; i < 34; i++) {
      const ang = (Math.PI * 2 * i) / 34 + (i % 3) * 0.18;
      const dist = ep * (80 + (i % 5) * 48);
      const px = vicX + Math.cos(ang) * dist;
      const py = vicY - 34 + Math.sin(ang) * dist + ep * ep * 42;
      ctx.fillStyle = i % 3 === 0 ? '#dc2626' : i % 3 === 1 ? '#f97316' : '#fde047';
      ctx.beginPath();
      ctx.arc(px, py, 6 * (1 - ep * 0.55), 0, Math.PI * 2);
      ctx.fill();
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
    const slowSlide = bt * 20; // Slow oozing drip down the screen!

    ctx.save();
    ctx.imageSmoothingEnabled = false;

    // Top-screen crimson blood curtain slowly oozing downward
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

    // AI-generated fatality_blood_splatter.png splashed across impact & screen edges!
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

    // Pulsing burning crimson skull wreath behind the emblem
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

    // Long, slow crimson blood drips hanging from the FATALITY letters!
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
