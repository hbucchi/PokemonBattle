/**
 * Animated pixel-art VFX sprite sheet loader & renderer for MIT-licensed
 * patch-gg/pixelfx sheets exported into `public/vfx/<id>.{png,json}`.
 */

export type PixelFxId =
  | 'fireball'
  | 'water-orb'
  | 'ball-lightning'
  | 'ice-lance'
  | 'leaf-storm'
  | 'boulder'
  | 'arcane-orb'
  | 'void-orb'
  | 'energy-disc'
  | 'flamethrower'
  | 'water-jet'
  | 'arcane-beam'
  | 'chain-lightning'
  | 'frost-breath'
  | 'plasma-explosion'
  | 'big-explosion'
  | 'lightning-strike'
  | 'flame-pillar'
  | 'frost-nova'
  | 'quake'
  | 'crit-hit'
  | 'claw-swipe'
  | 'charge-up'
  | 'time-stop'
  | 'black-hole'
  | 'rune-circle'
  | 'divine-shield'
  | 'force-field'
  | 'parry'
  | 'double-slash'
  | 'sword-slash'
  | 'ground-slam'
  | 'nuke'
  | 'dark-explosion'
  | 'sunburst'
  | 'impact-frame'
  | 'rage';

export interface PixelFxMeta {
  fps: number;
  loop: boolean;
  frames: number;
  frameWidth: number;
  frameHeight: number;
  pivotX: number;
  pivotY: number;
  columns: number;
}

interface PixelFxAsset {
  status: 'loading' | 'ready' | 'missing';
  img: HTMLImageElement | null;
  meta: PixelFxMeta | null;
}

export interface WorldVfxBurst {
  fxId: PixelFxId;
  x: number;
  y: number;
  angle: number;
  scale: number;
  elapsed: number;
  duration: number;
  additive?: boolean;
}

const cache = new Map<PixelFxId, PixelFxAsset>();

const CORE_FX_IDS: PixelFxId[] = ['charge-up', 'crit-hit', 'claw-swipe', 'plasma-explosion'];

const TYPE_TO_FX: Record<string, PixelFxId[]> = {
  fire: ['fireball', 'flamethrower', 'flame-pillar'],
  water: ['water-orb', 'water-jet'],
  electric: ['ball-lightning', 'chain-lightning', 'lightning-strike'],
  ice: ['ice-lance', 'frost-breath', 'frost-nova'],
  grass: ['leaf-storm'],
  bug: ['leaf-storm'],
  rock: ['boulder', 'quake'],
  ground: ['boulder', 'quake'],
  psychic: ['arcane-orb', 'arcane-beam'],
  dragon: ['arcane-orb', 'arcane-beam'],
  fairy: ['arcane-orb'],
  poison: ['void-orb'],
  ghost: ['void-orb'],
  normal: ['energy-disc'],
  flying: ['energy-disc'],
  fighting: ['energy-disc'],
};

function ensureLoaded(id: PixelFxId): PixelFxAsset {
  const existing = cache.get(id);
  if (existing) return existing;

  const asset: PixelFxAsset = { status: 'loading', img: null, meta: null };
  cache.set(id, asset);

  void (async () => {
    try {
      const res = await fetch(`./vfx/${id}.json`);
      if (!res.ok) {
        asset.status = 'missing';
        return;
      }
      const json = (await res.json()) as {
        meta?: {
          pixelfx?: {
            fps?: number;
            loop?: boolean;
            frames?: number;
            frameSize?: [number, number];
            pivot?: [number, number];
            columns?: number;
          };
        };
        frames?: Array<{ frame: { w: number; h: number } }>;
      };

      const pfx = json.meta?.pixelfx;
      const firstW = pfx?.frameSize?.[0] ?? json.frames?.[0]?.frame.w ?? 64;
      const firstH = pfx?.frameSize?.[1] ?? json.frames?.[0]?.frame.h ?? 64;
      asset.meta = {
        fps: pfx?.fps ?? 15,
        loop: pfx?.loop ?? true,
        frames: pfx?.frames ?? json.frames?.length ?? 1,
        frameWidth: firstW,
        frameHeight: firstH,
        pivotX: pfx?.pivot?.[0] ?? firstW / 2,
        pivotY: pfx?.pivot?.[1] ?? firstH / 2,
        columns: pfx?.columns ?? 4,
      };

      const img = new Image();
      img.onload = () => {
        asset.img = img;
        asset.status = 'ready';
      };
      img.onerror = () => {
        asset.status = 'missing';
      };
      img.src = `./vfx/${id}.png`;
    } catch {
      asset.status = 'missing';
    }
  })();

  return asset;
}

export function preloadPixelFx(types?: string[]): void {
  for (const id of CORE_FX_IDS) {
    ensureLoaded(id);
  }
  if (types) {
    const seen = new Set<PixelFxId>();
    for (const t of types) {
      for (const id of TYPE_TO_FX[t] ?? []) {
        if (!seen.has(id)) {
          seen.add(id);
          ensureLoaded(id);
        }
      }
    }
  }
}

export function getPixelFxDuration(id: PixelFxId, speedMult = 0.8): number {
  const asset = ensureLoaded(id);
  if (asset.meta) {
    return asset.meta.frames / Math.max(6, asset.meta.fps * speedMult);
  }
  return 0.45;
}

/**
 * Draws a frame of a PixelFX animated sprite sheet at (x, y) rotated by `angle`
 * and anchored at its authored `pivot` point. Returns true if drawn.
 */
export function drawPixelFxFrame(
  ctx: CanvasRenderingContext2D,
  id: PixelFxId,
  x: number,
  y: number,
  elapsedSec: number,
  opts?: {
    angle?: number;
    scale?: number;
    alpha?: number;
    loop?: boolean;
    speedMult?: number;
    additive?: boolean;
  },
): boolean {
  const asset = ensureLoaded(id);
  if (asset.status !== 'ready' || !asset.img || !asset.meta) return false;

  const meta = asset.meta;
  const speedMult = opts?.speedMult ?? 0.8; // Slightly slower, punchier GBA Dragon Ball timing
  const shouldLoop = opts?.loop ?? meta.loop;
  const rawFrame = Math.floor(Math.max(0, elapsedSec) * meta.fps * speedMult);
  const frameIdx = shouldLoop
    ? rawFrame % Math.max(1, meta.frames)
    : Math.min(meta.frames - 1, rawFrame);

  const col = frameIdx % Math.max(1, meta.columns);
  const row = Math.floor(frameIdx / Math.max(1, meta.columns));
  const sx = col * meta.frameWidth;
  const sy = row * meta.frameHeight;

  const scale = opts?.scale ?? 1;
  ctx.save();
  ctx.translate(x, y);
  if (opts?.angle) ctx.rotate(opts.angle);
  if (opts?.additive) ctx.globalCompositeOperation = 'lighter';
  if (opts?.alpha !== undefined) ctx.globalAlpha = Math.max(0, Math.min(1, opts.alpha));
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(
    asset.img,
    sx,
    sy,
    meta.frameWidth,
    meta.frameHeight,
    -meta.pivotX * scale,
    -meta.pivotY * scale,
    meta.frameWidth * scale,
    meta.frameHeight * scale,
  );
  ctx.restore();
  return true;
}
