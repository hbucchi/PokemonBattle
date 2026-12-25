import { ArenaDef, ArenaId, ArenaObstacle } from './types';

const arenaSpriteCache = new Map<string, HTMLImageElement | 'loading' | 'missing'>();

export function getArenaSprite(spriteId: string): HTMLImageElement | null {
  const cached = arenaSpriteCache.get(spriteId);
  if (cached instanceof HTMLImageElement) return cached.naturalWidth > 0 ? cached : null;
  if (cached === 'loading' || cached === 'missing') return null;

  arenaSpriteCache.set(spriteId, 'loading');
  const img = new Image();
  img.onload = () => arenaSpriteCache.set(spriteId, img);
  img.onerror = () => arenaSpriteCache.set(spriteId, 'missing');
  img.src = `./sprites/${spriteId}.png`;
  return null;
}

export function preloadArenaSprites(): void {
  const ids = [
    'bf_grass_floor',
    'tile_floor_lab',
    'bf_tree',
    'bf_bush',
    'bf_block',
    'bf_fence',
    'bf_lake',
    'bf_lake_1',
    'bf_lake_2',
    'bf_lake_3',
    'bf_lake_4',
  ];
  for (const id of ids) {
    getArenaSprite(id);
  }
}

export const ARENA_CENTER = { x: 420, y: 270 };
export const ARENA_RADIUS = 380;

function makeObs(
  id: number,
  kind: ArenaObstacle['kind'],
  spriteId: string,
  x: number,
  y: number,
  rx: number,
  ry: number,
  blocksMovement: boolean,
  blocksProjectiles: boolean,
): ArenaObstacle {
  return { id, kind, spriteId, x, y, rx, ry, blocksMovement, blocksProjectiles };
}

export const ARENAS: Record<ArenaId, ArenaDef> = {
  meadow: {
    id: 'meadow',
    name: 'Meadow Stadium',
    subtitle: 'Open grass ring with light cover',
    theme: 'grass',
    floorSprite: 'bf_grass_floor',
    radius: ARENA_RADIUS,
    outerColors: ['#1a4026', '#0d2616', '#06130b'],
    fallbackFloorColor: '#3b7a44',
    rimOuterColor: 'rgba(134, 239, 172, 0.32)',
    rimInnerColor: 'rgba(220, 252, 231, 0.85)',
    lineColor: 'rgba(240, 253, 244, 0.22)',
    accentColor: '#4ade80',
    buildObstacles: (cx, cy) => [
      makeObs(1, 'bush', 'bf_bush', cx - 125, cy - 165, 24, 18, false, false),
      makeObs(2, 'bush', 'bf_bush', cx + 125, cy + 165, 24, 18, false, false),
      makeObs(3, 'tree', 'bf_tree', cx, cy - 220, 26, 20, true, true),
      makeObs(4, 'tree', 'bf_tree', cx, cy + 220, 26, 20, true, true),
    ],
  },
  forest: {
    id: 'forest',
    name: 'Emerald Woods',
    subtitle: 'Tactical timber cover & dense sightlines',
    theme: 'forest',
    floorSprite: 'bf_grass_floor',
    radius: ARENA_RADIUS,
    outerColors: ['#143321', '#0b1f14', '#050e09'],
    fallbackFloorColor: '#244a32',
    rimOuterColor: 'rgba(74, 222, 128, 0.28)',
    rimInnerColor: 'rgba(187, 247, 208, 0.78)',
    lineColor: 'rgba(187, 247, 208, 0.18)',
    accentColor: '#22c55e',
    buildObstacles: (cx, cy) => [
      makeObs(1, 'tree', 'bf_tree', cx - 140, cy - 125, 28, 22, true, true),
      makeObs(2, 'tree', 'bf_tree', cx + 140, cy - 125, 28, 22, true, true),
      makeObs(3, 'tree', 'bf_tree', cx - 140, cy + 125, 28, 22, true, true),
      makeObs(4, 'tree', 'bf_tree', cx + 140, cy + 125, 28, 22, true, true),
      makeObs(5, 'bush', 'bf_bush', cx, cy - 195, 24, 18, false, false),
      makeObs(6, 'bush', 'bf_bush', cx, cy + 195, 24, 18, false, false),
    ],
  },
  gym: {
    id: 'gym',
    name: 'Indigo Gym',
    subtitle: 'Competitive stone court with arena pillars',
    theme: 'gym',
    floorSprite: 'tile_floor_lab',
    radius: ARENA_RADIUS,
    outerColors: ['#1e293b', '#0f172a', '#060a14'],
    fallbackFloorColor: '#475569',
    rimOuterColor: 'rgba(56, 189, 248, 0.35)',
    rimInnerColor: '#e2e8f0',
    lineColor: 'rgba(224, 242, 254, 0.24)',
    accentColor: '#38bdf8',
    buildObstacles: (cx, cy) => [
      makeObs(1, 'block', 'bf_block', cx - 115, cy - 135, 26, 22, true, true),
      makeObs(2, 'block', 'bf_block', cx + 115, cy - 135, 26, 22, true, true),
      makeObs(3, 'block', 'bf_block', cx - 115, cy + 135, 26, 22, true, true),
      makeObs(4, 'block', 'bf_block', cx + 115, cy + 135, 26, 22, true, true),
    ],
  },
  lakeside: {
    id: 'lakeside',
    name: 'Lakeside Ring',
    subtitle: 'Water hazards & flanking bridges',
    theme: 'lakeside',
    floorSprite: 'bf_grass_floor',
    radius: ARENA_RADIUS,
    outerColors: ['#103545', '#091f2b', '#041018'],
    fallbackFloorColor: '#2d6a4f',
    rimOuterColor: 'rgba(56, 189, 248, 0.32)',
    rimInnerColor: 'rgba(186, 230, 253, 0.85)',
    lineColor: 'rgba(186, 230, 253, 0.2)',
    accentColor: '#0ea5e9',
    buildObstacles: (cx, cy) => [
      makeObs(1, 'lake', 'bf_lake_1', cx, cy - 145, 58, 38, true, false),
      makeObs(2, 'lake', 'bf_lake_2', cx, cy + 145, 58, 38, true, false),
      makeObs(3, 'fence', 'bf_fence', cx - 185, cy, 24, 18, true, false),
      makeObs(4, 'fence', 'bf_fence', cx + 185, cy, 24, 18, true, false),
    ],
  },
};

export const ARENA_LIST: ArenaDef[] = Object.values(ARENAS);

export function clampToRoundArena(
  x: number,
  y: number,
  cx: number,
  cy: number,
  radius: number,
  margin = 0,
): { x: number; y: number } {
  const maxR = Math.max(24, radius - margin);
  const dx = x - cx;
  const dy = y - cy;
  const dist = Math.hypot(dx, dy);
  if (dist <= maxR) return { x, y };
  const s = maxR / (dist || 1);
  return { x: cx + dx * s, y: cy + dy * s };
}
