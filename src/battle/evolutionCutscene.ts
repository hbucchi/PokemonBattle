import { PokemonSpecies } from '../data/pokemon';
import { drawPokemonSprite } from '../sprites/spriteRenderer';

export interface EvolutionCutsceneState {
  fromSpecies: PokemonSpecies;
  toSpecies: PokemonSpecies;
  elapsed: number;
  duration: number;
}

export const EVOLUTION_CUTSCENE_DURATION = 4.2;

const VFX_FRAME = 64;
const evoSpriteCache = new Map<string, HTMLImageElement | 'loading' | 'missing'>();
let silhouetteCanvas: HTMLCanvasElement | null = null;

function getEvoSprite(id: string): HTMLImageElement | null {
  const cached = evoSpriteCache.get(id);
  if (cached instanceof HTMLImageElement) return cached.naturalWidth > 0 ? cached : null;
  if (cached === 'loading' || cached === 'missing') return null;

  evoSpriteCache.set(id, 'loading');
  const img = new Image();
  img.onload = () => evoSpriteCache.set(id, img);
  img.onerror = () => evoSpriteCache.set(id, 'missing');

  const embedded = (window as unknown as { __EMBEDDED_SPRITES__?: Record<string, string> })
    .__EMBEDDED_SPRITES__?.[id];
  img.src = embedded ? `data:image/png;base64,${embedded}` : `./sprites/${id}.png`;
  return null;
}

function drawGlowingPokemon(
  ctx: CanvasRenderingContext2D,
  species: PokemonSpecies,
  cx: number,
  cy: number,
  zoom: number,
  whiteGlow: number,
  animTime: number,
): void {
  // Draw normal Pokémon sprite
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(zoom, zoom);
  drawPokemonSprite(ctx, {
    species,
    x: 0,
    y: 0,
    z: 0,
    facingX: 0,
    facingY: 1,
    animTime,
    isMoving: false,
    isCharging: false,
    isCasting: false,
    castColor: '#ffffff',
    hitFlashTimer: 0,
    invulnTimer: 0,
    isEnemy: false,
  });
  ctx.restore();

  // Overlay pure radiant white silhouette of the Pokémon sprite so it shines brighter & brighter!
  if (whiteGlow > 0.02) {
    if (!silhouetteCanvas && typeof document !== 'undefined') {
      silhouetteCanvas = document.createElement('canvas');
      silhouetteCanvas.width = 240;
      silhouetteCanvas.height = 240;
    }
    if (silhouetteCanvas) {
      const sctx = silhouetteCanvas.getContext('2d');
      if (sctx) {
        sctx.clearRect(0, 0, 240, 240);
        sctx.save();
        sctx.translate(120, 170);
        sctx.scale(zoom, zoom);
        drawPokemonSprite(sctx, {
          species,
          x: 0,
          y: 0,
          z: 0,
          facingX: 0,
          facingY: 1,
          animTime,
          isMoving: false,
          isCharging: false,
          isCasting: false,
          castColor: '#ffffff',
          hitFlashTimer: 0,
          invulnTimer: 0,
          isEnemy: false,
        });
        sctx.restore();
        sctx.save();
        sctx.globalCompositeOperation = 'source-in';
        sctx.fillStyle = '#ffffff';
        sctx.fillRect(0, 0, 240, 240);
        sctx.restore();

        ctx.save();
        ctx.globalAlpha = Math.min(1, whiteGlow);
        ctx.drawImage(silhouetteCanvas, cx - 120, cy - 170);
        ctx.restore();
      }
    }
  }
}

/**
 * Classic Game Boy / Anime Pokémon Evolution Cutscene (4.2s):
 *  - Phase 1 (0.00 - 1.05s): Starry evolution backdrop + "What? X is evolving!" + orbiting light sprites
 *  - Phase 2 (1.05 - 2.95s): Sprite shines brighter & brighter into pure glowing white while
 *                             rapidly morphing between pre-evolution and evolved form!
 *  - Phase 3 (2.95 - 4.20s): Blinding white flash reveals the newly evolved Pokémon + celebration!
 */
export function renderEvolutionCutscene(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  ev: EvolutionCutsceneState,
): void {
  const t = ev.elapsed;
  const cx = width / 2;
  const cy = height * 0.56;
  const starSheet = getEvoSprite('vfx_psychic');

  ctx.save();

  // 1. Deep Starry Indigo/Gold Anime Evolution Backdrop
  const bg = ctx.createRadialGradient(cx, cy - 26, 20, cx, cy - 26, width * 0.72);
  const brightBoost = t >= 1.05 && t < 3.05 ? Math.min(1, (t - 1.05) / 1.8) : 0;
  bg.addColorStop(0, brightBoost > 0.5 ? '#1e3a8a' : '#0f172a');
  bg.addColorStop(0.55, '#090d1f');
  bg.addColorStop(1, '#020617');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Expanding golden-white radiant aura behind the evolving Pokémon
  if (t >= 0.4) {
    const auraR = 64 + Math.min(1, t / 2.8) * 165 + Math.sin(t * 14) * 12;
    const aura = ctx.createRadialGradient(cx, cy - 30, 10, cx, cy - 30, auraR);
    aura.addColorStop(0, `rgba(255, 255, 255, ${0.35 + brightBoost * 0.55})`);
    aura.addColorStop(0.45, `rgba(254, 240, 138, ${0.22 + brightBoost * 0.35})`);
    aura.addColorStop(0.75, `rgba(56, 189, 248, ${0.12 + brightBoost * 0.2})`);
    aura.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(cx, cy - 30, auraR, 0, Math.PI * 2);
    ctx.fill();
  }

  // Spiraling light starburst sprites (using vfx_psychic frame 3 in additive glow mode!)
  if (starSheet && t >= 0.25 && t < 3.85) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.imageSmoothingEnabled = false;
    const orbCount = 10;
    for (let i = 0; i < orbCount; i++) {
      const ang = t * (2.6 + brightBoost * 4.2) + (Math.PI * 2 * i) / orbCount;
      const dist =
        t < 2.95
          ? Math.max(24, 155 - Math.min(1, t / 2.6) * 115) + Math.sin(t * 8 + i) * 12
          : 40 + (t - 2.95) * 210;
      const ox = cx + Math.cos(ang) * dist;
      const oy = cy - 34 + Math.sin(ang) * (dist * 0.64);
      const sz = 44 + brightBoost * 24;
      ctx.globalAlpha = t >= 2.95 ? Math.max(0, 1 - (t - 2.95) / 0.85) : 0.72;
      ctx.drawImage(starSheet, 3 * VFX_FRAME, 0, VFX_FRAME, VFX_FRAME, ox - sz / 2, oy - sz / 2, sz, sz);
    }
    ctx.restore();
  }

  // 2. Evolving Pokémon Sprite (shining brighter and brighter, morphing into evolved species!)
  const fromZoom = Math.min(2.2, Math.max(1.25, 110 / Math.max(32, ev.fromSpecies.radius * 3.0)));
  const toZoom = Math.min(2.2, Math.max(1.25, 116 / Math.max(32, ev.toSpecies.radius * 3.0)));

  if (t < 1.05) {
    // Phase 1: Pre-evolution begins glowing gently
    const glow = Math.max(0, (t - 0.35) / 0.7) * 0.45;
    drawGlowingPokemon(ctx, ev.fromSpecies, cx, cy, fromZoom, glow, t);
  } else if (t < 2.95) {
    // Phase 2: Accelerating strobe morph between glowing silhouettes!
    const mp = (t - 1.05) / 1.9; // 0..1
    const freq = 4 + mp * 22;
    const showEvolved = Math.sin(t * freq * Math.PI * 0.65) > (0.35 - mp * 0.65);
    const activeSpecies = showEvolved ? ev.toSpecies : ev.fromSpecies;
    const baseZoom = showEvolved ? toZoom : fromZoom;
    const pulseZoom = baseZoom * (1 + Math.sin(t * 24) * 0.06 * mp);
    const whiteGlow = Math.min(1, 0.45 + mp * 0.75);
    drawGlowingPokemon(ctx, activeSpecies, cx, cy, pulseZoom, whiteGlow, t * 1.6);
  } else {
    // Phase 3: Evolved Pokémon revealed, glow fading away to full crisp color!
    const revealP = Math.min(1, (t - 2.95) / 0.45);
    const whiteGlow = Math.max(0, 1 - revealP);
    const popScale = toZoom * (1.16 - revealP * 0.16);
    drawGlowingPokemon(ctx, ev.toSpecies, cx, cy, popScale, whiteGlow, t);
  }

  // 3. Blinding Pure-White Transformation Flash at 2.82s - 3.25s
  if (t >= 2.82 && t <= 3.28) {
    const fAlpha = 1 - Math.abs(t - 2.98) / 0.24;
    if (fAlpha > 0) {
      ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(0.96, fAlpha)})`;
      ctx.fillRect(0, 0, width, height);
    }
  }

  // 4. Classic GBA Evolution Dialog Box at bottom
  const boxH = 74;
  const boxY = height - boxH - 14;
  ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(24, boxY, width - 48, boxH, 10);
  ctx.fill();
  ctx.stroke();

  ctx.font = '900 18px ui-monospace, monospace';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f8fafc';
  const msg =
    t < 2.95
      ? `What? ${ev.fromSpecies.name.toUpperCase()} is evolving!`
      : `Congratulations! ${ev.fromSpecies.name.toUpperCase()} evolved into ${ev.toSpecies.name.toUpperCase()}!`;
  ctx.fillText(msg, width / 2, boxY + 44);

  ctx.restore();
}
