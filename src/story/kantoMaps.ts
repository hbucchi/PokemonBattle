import type {
  BuildingPlacement,
  BuildingSpriteId,
  InteractableDef,
  NpcDef,
  StoryMapDef,
  StoryMapId,
  TileKind,
  WarpDef,
} from './palletTownMaps';

function makeGrid(w: number, h: number, fill: TileKind): TileKind[][] {
  return Array.from({ length: h }, () => Array.from({ length: w }, () => fill));
}

function fillRect(
  g: TileKind[][],
  x: number,
  y: number,
  w: number,
  h: number,
  tile: TileKind,
): void {
  for (let yy = y; yy < y + h; yy++) {
    if (yy < 0 || yy >= g.length) continue;
    for (let xx = x; xx < x + w; xx++) {
      if (xx < 0 || xx >= g[yy].length) continue;
      g[yy][xx] = tile;
    }
  }
}

function drawHouse(
  g: TileKind[][],
  x: number,
  y: number,
  w: number,
  h: number,
  doorOffsetX: number,
  isLab = false,
): void {
  const roof: TileKind = isLab ? 'roof_lab' : 'roof_red';
  const wall: TileKind = isLab ? 'wall_lab' : 'wall_house';
  const win: TileKind = isLab ? 'window_lab' : 'window_house';
  fillRect(g, x, y, w, 2, roof);
  fillRect(g, x, y + 2, w, Math.max(1, h - 2), wall);
  if (w >= 4) {
    g[y + 2][x + 1] = win;
    g[y + 2][x + w - 2] = win;
  }
  g[y + h - 1][x + doorOffsetX] = 'door';
}

function addBorder(g: TileKind[][], tile: TileKind = 'tree'): void {
  const h = g.length;
  const w = g[0].length;
  for (let x = 0; x < w; x++) {
    g[0][x] = tile;
    g[h - 1][x] = tile;
  }
  for (let y = 0; y < h; y++) {
    g[y][0] = tile;
    g[y][w - 1] = tile;
  }
}

/**
 * Helper to build an authentic FireRed indoor Gym chamber (14×12) with Gym Guide,
 * optional Gym Trainer, and the Gym Leader standing on the back dais!
 */
function buildGymChamber(opts: {
  id: StoryMapId;
  title: string;
  exitMap: StoryMapId;
  exitX: number;
  exitY: number;
  accentTile?: TileKind;
  npcs: NpcDef[];
  interactables?: InteractableDef[];
}): StoryMapDef {
  const w = 14;
  const h = 12;
  const g = makeGrid(w, h, 'floor_lab');
  addBorder(g, 'wall_in');
  fillRect(g, 1, 1, w - 2, 1, 'wall_in');
  // Decorative side pillars / accent tiles
  const acc = opts.accentTile ?? 'plant';
  g[2][2] = acc;
  g[2][11] = acc;
  g[6][2] = acc;
  g[6][11] = acc;
  g[9][2] = 'sign';
  g[9][11] = 'sign';
  // Center red-carpet runner leading to Gym Leader
  fillRect(g, 6, 3, 2, 8, 'path');
  g[11][6] = 'rug_exit';
  g[11][7] = 'rug_exit';

  return {
    id: opts.id,
    title: opts.title,
    width: w,
    height: h,
    isOutdoor: false,
    tiles: g,
    warps: [
      { x: 6, y: 11, toMap: opts.exitMap, toX: opts.exitX, toY: opts.exitY, facing: 'down' },
      { x: 7, y: 11, toMap: opts.exitMap, toX: opts.exitX, toY: opts.exitY, facing: 'down' },
    ],
    interactables: opts.interactables ?? [
      { x: 2, y: 9, lines: [`${opts.title} — CERTIFIED TRAINERS: BLUE`] },
      { x: 11, y: 9, lines: [`${opts.title} — CHALLENGE THE LEADER FOR AN OFFICIAL KANTO BADGE!`] },
    ],
    npcs: opts.npcs,
  };
}

/**
 * Helper to build a FireRed Pokémon League Chamber (14×12) with one-way north door to the next Elite Four / Champion!
 */
function buildLeagueChamber(opts: {
  id: StoryMapId;
  title: string;
  prevMap: StoryMapId;
  prevX: number;
  prevY: number;
  nextMap?: StoryMapId;
  accentTile?: TileKind;
  npcs: NpcDef[];
}): StoryMapDef {
  const w = 14;
  const h = 12;
  const g = makeGrid(w, h, 'floor_lab');
  addBorder(g, 'wall_in');
  fillRect(g, 1, 1, w - 2, 1, 'wall_in');
  fillRect(g, 6, 2, 2, 9, 'path');
  const acc = opts.accentTile ?? 'machine';
  g[3][2] = acc;
  g[3][11] = acc;
  g[7][2] = acc;
  g[7][11] = acc;
  g[11][6] = 'rug_exit';
  g[11][7] = 'rug_exit';

  const warps: WarpDef[] = [
    { x: 6, y: 11, toMap: opts.prevMap, toX: opts.prevX, toY: opts.prevY, facing: 'down' },
    { x: 7, y: 11, toMap: opts.prevMap, toX: opts.prevX, toY: opts.prevY, facing: 'down' },
  ];
  if (opts.nextMap) {
    g[1][6] = 'door';
    g[1][7] = 'door';
    warps.push(
      { x: 6, y: 1, toMap: opts.nextMap, toX: 6, toY: 10, facing: 'up' },
      { x: 7, y: 1, toMap: opts.nextMap, toX: 7, toY: 10, facing: 'up' },
    );
  }

  return {
    id: opts.id,
    title: opts.title,
    width: w,
    height: h,
    isOutdoor: false,
    tiles: g,
    warps,
    interactables: [],
    npcs: opts.npcs,
  };
}

/**
 * Helper to build a FireRed outdoor Route / Forest / Cave / Sea map (24×22) with clear roads,
 * tall grass patches, signs, NPCs, and cardinal exits.
 */
function buildRouteMap(opts: {
  id: StoryMapId;
  title: string;
  baseTile?: TileKind;
  borderTile?: TileKind;
  isOutdoor?: boolean;
  exits: {
    north?: { toMap: StoryMapId; toX: number; toY: number };
    south?: { toMap: StoryMapId; toX: number; toY: number };
    west?: { toMap: StoryMapId; toX: number; toY: number };
    east?: { toMap: StoryMapId; toX: number; toY: number };
  };
  grassRects?: Array<[number, number, number, number]>;
  npcs: NpcDef[];
  interactables?: InteractableDef[];
  extraBuildings?: Array<{ x: number; y: number; w: number; h: number; doorX: number; toMap: StoryMapId; toX: number; toY: number; isLab?: boolean }>;
}): StoryMapDef {
  const w = 24;
  const h = 22;
  const g = makeGrid(w, h, opts.baseTile ?? 'grass');
  addBorder(g, opts.borderTile ?? 'tree');

  // Main crossroad paths connecting all active exits cleanly
  if (opts.exits.north || opts.exits.south) {
    fillRect(g, 11, 1, 2, h - 2, 'path');
  }
  if (opts.exits.west || opts.exits.east) {
    fillRect(g, 1, 10, w - 2, 2, 'path');
  }

  // Tall grass / encounter patches
  for (const [gx, gy, gw, gh] of opts.grassRects ?? [
    [3, 4, 6, 4],
    [15, 4, 6, 4],
    [3, 14, 6, 4],
    [15, 14, 6, 4],
  ]) {
    fillRect(g, gx, gy, gw, gh, 'tall_grass');
  }

  const warps: WarpDef[] = [];
  if (opts.exits.north) {
    g[0][11] = 'path';
    g[0][12] = 'path';
    warps.push(
      { x: 11, y: 0, toMap: opts.exits.north.toMap, toX: opts.exits.north.toX, toY: opts.exits.north.toY, facing: 'up' },
      { x: 12, y: 0, toMap: opts.exits.north.toMap, toX: opts.exits.north.toX + 1, toY: opts.exits.north.toY, facing: 'up' },
    );
  }
  if (opts.exits.south) {
    g[h - 1][11] = 'path';
    g[h - 1][12] = 'path';
    warps.push(
      { x: 11, y: h - 1, toMap: opts.exits.south.toMap, toX: opts.exits.south.toX, toY: opts.exits.south.toY, facing: 'down' },
      { x: 12, y: h - 1, toMap: opts.exits.south.toMap, toX: opts.exits.south.toX + 1, toY: opts.exits.south.toY, facing: 'down' },
    );
  }
  if (opts.exits.west) {
    g[10][0] = 'path';
    g[11][0] = 'path';
    warps.push(
      { x: 0, y: 10, toMap: opts.exits.west.toMap, toX: opts.exits.west.toX, toY: opts.exits.west.toY, facing: 'left' },
      { x: 0, y: 11, toMap: opts.exits.west.toMap, toX: opts.exits.west.toX, toY: opts.exits.west.toY + 1, facing: 'left' },
    );
  }
  if (opts.exits.east) {
    g[10][w - 1] = 'path';
    g[11][w - 1] = 'path';
    warps.push(
      { x: w - 1, y: 10, toMap: opts.exits.east.toMap, toX: opts.exits.east.toX, toY: opts.exits.east.toY, facing: 'right' },
      { x: w - 1, y: 11, toMap: opts.exits.east.toMap, toX: opts.exits.east.toX, toY: opts.exits.east.toY + 1, facing: 'right' },
    );
  }

  const buildings: BuildingPlacement[] = [];
  for (const b of opts.extraBuildings ?? []) {
    drawHouse(g, b.x, b.y, b.w, b.h, b.doorX, b.isLab);
    const spriteId: BuildingSpriteId = b.toMap.endsWith('_gym')
      ? 'bldg_gym'
      : b.toMap.endsWith('_mart')
        ? 'bldg_pokemart'
        : b.isLab
          ? 'bldg_landmark'
          : 'bldg_house';
    buildings.push({ spriteId, x: b.x, y: b.y, w: b.w, h: b.h });
    warps.push({
      x: b.x + b.doorX,
      y: b.y + b.h - 1,
      toMap: b.toMap,
      toX: b.toX,
      toY: b.toY,
      facing: 'up',
    });
  }

  // Place a route sign next to the center crossroads
  g[9][10] = 'sign';

  return {
    id: opts.id,
    title: opts.title,
    width: w,
    height: h,
    isOutdoor: opts.isOutdoor ?? true,
    tiles: g,
    warps,
    interactables: opts.interactables ?? [{ x: 10, y: 9, lines: [opts.title] }],
    npcs: opts.npcs,
    buildings,
  };
}

/**
 * Helper to build a FireRed City / Town (24×22) with paved streets, flowers,
 * Poké Center, Poké Mart, Town Houses, Gym/Landmark buildings, and cardinal exits.
 */
function buildCityMap(opts: {
  id: StoryMapId;
  title: string;
  exits: {
    north?: { toMap: StoryMapId; toX: number; toY: number };
    south?: { toMap: StoryMapId; toX: number; toY: number };
    west?: { toMap: StoryMapId; toX: number; toY: number };
    east?: { toMap: StoryMapId; toX: number; toY: number };
  };
  buildings: Array<{
    x: number;
    y: number;
    w: number;
    h: number;
    doorX: number;
    isLab?: boolean;
    toMap?: StoryMapId;
    toX?: number;
    toY?: number;
  }>;
  npcs: NpcDef[];
  interactables?: InteractableDef[];
  waterSouth?: boolean;
}): StoryMapDef {
  const w = 24;
  const h = 22;
  const g = makeGrid(w, h, 'grass');
  addBorder(g, 'tree');
  if (opts.waterSouth) {
    fillRect(g, 1, h - 2, w - 2, 2, 'water');
  }

  // Main city avenues
  fillRect(g, 11, 1, 2, h - 2, 'path');
  fillRect(g, 1, 10, w - 2, 2, 'path');
  fillRect(g, 4, 15, 16, 2, 'path');
  fillRect(g, 4, 6, 16, 2, 'path');

  // Decorative flowers
  g[12][3] = 'flower';
  g[12][4] = 'flower';
  g[12][19] = 'flower';
  g[12][20] = 'flower';

  const warps: WarpDef[] = [];
  if (opts.exits.north) {
    g[0][11] = 'path';
    g[0][12] = 'path';
    warps.push(
      { x: 11, y: 0, toMap: opts.exits.north.toMap, toX: opts.exits.north.toX, toY: opts.exits.north.toY, facing: 'up' },
      { x: 12, y: 0, toMap: opts.exits.north.toMap, toX: opts.exits.north.toX + 1, toY: opts.exits.north.toY, facing: 'up' },
    );
  }
  if (opts.exits.south) {
    g[h - 1][11] = 'path';
    g[h - 1][12] = 'path';
    warps.push(
      { x: 11, y: h - 1, toMap: opts.exits.south.toMap, toX: opts.exits.south.toX, toY: opts.exits.south.toY, facing: 'down' },
      { x: 12, y: h - 1, toMap: opts.exits.south.toMap, toX: opts.exits.south.toX + 1, toY: opts.exits.south.toY, facing: 'down' },
    );
  }
  if (opts.exits.west) {
    g[10][0] = 'path';
    g[11][0] = 'path';
    warps.push(
      { x: 0, y: 10, toMap: opts.exits.west.toMap, toX: opts.exits.west.toX, toY: opts.exits.west.toY, facing: 'left' },
      { x: 0, y: 11, toMap: opts.exits.west.toMap, toX: opts.exits.west.toX, toY: opts.exits.west.toY + 1, facing: 'left' },
    );
  }
  if (opts.exits.east) {
    g[10][w - 1] = 'path';
    g[11][w - 1] = 'path';
    warps.push(
      { x: w - 1, y: 10, toMap: opts.exits.east.toMap, toX: opts.exits.east.toX, toY: opts.exits.east.toY, facing: 'right' },
      { x: w - 1, y: 11, toMap: opts.exits.east.toMap, toX: opts.exits.east.toX, toY: opts.exits.east.toY + 1, facing: 'right' },
    );
  }

  const nurseNpc = opts.npcs.find((n) => n.id.includes('nurse'));
  const buildings: BuildingPlacement[] = [];
  const placedRects: Array<{ x: number; y: number; w: number; h: number }> = [];

  for (const b of opts.buildings) {
    drawHouse(g, b.x, b.y, b.w, b.h, b.doorX, b.isLab);
    const isBehindNurse =
      !b.toMap &&
      nurseNpc !== undefined &&
      nurseNpc.y === b.y + b.h &&
      nurseNpc.x >= b.x &&
      nurseNpc.x < b.x + b.w;
    const spriteId: BuildingSpriteId = b.toMap?.endsWith('_gym')
      ? 'bldg_gym'
      : b.toMap?.endsWith('_mart')
        ? 'bldg_pokemart'
        : isBehindNurse
          ? 'bldg_pokecenter'
          : b.isLab
            ? 'bldg_landmark'
            : 'bldg_house';
    buildings.push({ spriteId, x: b.x, y: b.y, w: b.w, h: b.h });
    placedRects.push({ x: b.x, y: b.y, w: b.w, h: b.h });
    if (b.toMap && b.toX !== undefined && b.toY !== undefined) {
      warps.push({
        x: b.x + b.doorX,
        y: b.y + b.h - 1,
        toMap: b.toMap,
        toX: b.toX,
        toY: b.toY,
        facing: 'up',
      });
    } else if (spriteId === 'bldg_pokecenter') {
      warps.push({
        x: b.x + b.doorX,
        y: b.y + b.h - 1,
        toMap: 'pewter_pokecenter',
        toX: 6,
        toY: 9,
        facing: 'up',
      });
    } else if (spriteId === 'bldg_pokemart') {
      warps.push({
        x: b.x + b.doorX,
        y: b.y + b.h - 1,
        toMap: 'viridian_mart',
        toX: 5,
        toY: 7,
        facing: 'up',
      });
    } else if (spriteId.startsWith('bldg_house')) {
      warps.push({
        x: b.x + b.doorX,
        y: b.y + b.h - 1,
        toMap: 'route1_house',
        toX: 4,
        toY: 7,
        facing: 'up',
      });
    }
  }

  // Auto-populate essential city buildings (Pokémon Center, Poké Mart, Town Houses)
  // in every clear city plot so no Kanto city feels empty!
  const canPlacePlot = (px: number, py: number, pw: number, ph: number): boolean => {
    if (px < 2 || py < 2 || px + pw > w - 2 || py + ph > h - 2) return false;
    if (opts.waterSouth && py + ph > h - 3) return false;
    for (const r of placedRects) {
      if (px < r.x + r.w && px + pw > r.x && py < r.y + r.h && py + ph > r.y) return false;
    }
    for (const n of opts.npcs) {
      if (n.x >= px && n.x < px + pw && n.y >= py && n.y < py + ph) return false;
    }
    for (const wp of warps) {
      if (wp.x >= px && wp.x < px + pw && wp.y >= py && wp.y < py + ph) return false;
    }
    if (px < 13 && px + pw > 11) return false;
    if (py < 12 && py + ph > 10) return false;
    if (10 >= px && 10 < px + pw && 9 >= py && 9 < py + ph) return false;
    for (let yy = py; yy < py + ph; yy++) {
      for (let xx = px; xx < px + pw; xx++) {
        if (g[yy][xx] === 'water') return false;
      }
    }
    return true;
  };

  const tryPlaceCityBuilding = (
    px: number,
    py: number,
    pw: number,
    ph: number,
    spriteId: BuildingSpriteId,
  ): boolean => {
    if (!canPlacePlot(px, py, pw, ph)) return false;
    const doorX = Math.floor(pw / 2);
    drawHouse(g, px, py, pw, ph, doorX, spriteId === 'bldg_landmark' || spriteId === 'bldg_gym');
    buildings.push({ spriteId, x: px, y: py, w: pw, h: ph });
    placedRects.push({ x: px, y: py, w: pw, h: ph });
    // Connect every auto-placed Pokémon Center, Poké Mart, and Town House door to a real interior!
    const dest =
      spriteId === 'bldg_pokecenter'
        ? { toMap: 'pewter_pokecenter' as StoryMapId, toX: 6, toY: 9 }
        : spriteId === 'bldg_pokemart'
          ? { toMap: 'viridian_mart' as StoryMapId, toX: 5, toY: 7 }
          : { toMap: 'route1_house' as StoryMapId, toX: 4, toY: 7 };
    warps.push({
      x: px + doorX,
      y: py + ph - 1,
      toMap: dest.toMap,
      toX: dest.toX,
      toY: dest.toY,
      facing: 'up',
    });
    return true;
  };

  // 1. Ensure a Pokémon Center stands behind Nurse Joy (or in the first free primary quadrant)
  const hasPokeCenter = buildings.some((b) => b.spriteId === 'bldg_pokecenter');
  if (!hasPokeCenter) {
    const pcCandidates: Array<[number, number]> = [];
    if (nurseNpc) {
      const alignedX = Math.max(2, Math.min(w - 7, nurseNpc.x - 2));
      pcCandidates.push([alignedX, nurseNpc.y - 3]);
    }
    pcCandidates.push([4, 12], [4, 2], [15, 12], [15, 2]);
    for (const [cx, cy] of pcCandidates) {
      if (tryPlaceCityBuilding(cx, cy, 5, 3, 'bldg_pokecenter')) break;
    }
  }

  // 2. Ensure a Poké Mart stands in every city
  const hasPokeMart = buildings.some((b) => b.spriteId === 'bldg_pokemart');
  if (!hasPokeMart) {
    const martCandidates: Array<[number, number]> = [
      [15, 12],
      [15, 2],
      [4, 12],
      [4, 2],
      [16, 17],
    ];
    for (const [mx, my] of martCandidates) {
      if (tryPlaceCityBuilding(mx, my, 5, 3, 'bldg_pokemart')) break;
    }
  }

  // 3. Populate remaining open residential plots with colorful Kanto Town Houses
  const housePlots: Array<{ x: number; y: number; w: number; h: number; sprite: BuildingSpriteId }> = [
    { x: 4, y: 2, w: 5, h: 3, sprite: 'bldg_house' },
    { x: 15, y: 2, w: 5, h: 3, sprite: 'bldg_house_blue' },
    { x: 4, y: 12, w: 5, h: 3, sprite: 'bldg_house_green' },
    { x: 15, y: 12, w: 5, h: 3, sprite: 'bldg_house_blue' },
    { x: 3, y: 17, w: 5, h: 3, sprite: 'bldg_house' },
    { x: 16, y: 17, w: 5, h: 3, sprite: 'bldg_house_green' },
  ];
  for (const hp of housePlots) {
    tryPlaceCityBuilding(hp.x, hp.y, hp.w, hp.h, hp.sprite);
  }

  // Never let an NPC stand directly on the tile immediately in front of a building door!
  const doorFronts = new Set(
    warps
      .filter((wp) => g[wp.y]?.[wp.x] === 'door')
      .map((wp) => `${wp.x},${wp.y + 1}`),
  );
  const adjustedNpcs = opts.npcs.map((n) => {
    if (!doorFronts.has(`${n.x},${n.y}`)) return n;
    // Nudge 1 tile left or right beside the doorway so the door is 100% clear to walk into!
    const leftOk = n.x - 1 >= 1 && g[n.y]?.[n.x - 1] !== 'tree' && g[n.y]?.[n.x - 1] !== 'water' && !doorFronts.has(`${n.x - 1},${n.y}`);
    const rightOk = n.x + 1 < w - 1 && g[n.y]?.[n.x + 1] !== 'tree' && g[n.y]?.[n.x + 1] !== 'water' && !doorFronts.has(`${n.x + 1},${n.y}`);
    if (leftOk) return { ...n, x: n.x - 1 };
    if (rightOk) return { ...n, x: n.x + 1 };
    return n;
  });

  g[9][10] = 'sign';
  return {
    id: opts.id,
    title: opts.title,
    width: w,
    height: h,
    isOutdoor: true,
    tiles: g,
    warps,
    interactables: opts.interactables ?? [{ x: 10, y: 9, lines: [opts.title] }],
    npcs: adjustedNpcs,
    buildings,
  };
}

export function buildKantoExpansionMaps(): Record<
  Exclude<
    StoryMapId,
    | 'pallet_town'
    | 'route_1'
    | 'route1_house'
    | 'route_2'
    | 'pewter_city'
    | 'pewter_pokecenter'
    | 'pewter_gym'
    | 'cerulean_city'
    | 'cerulean_gym'
    | 'reds_house_1f'
    | 'reds_house_2f'
    | 'blues_house'
    | 'oaks_lab'
  >,
  StoryMapDef
> {
  return {
    // ================= ACT 1: VIRIDIAN CITY & VIRIDIAN FOREST =================
    viridian_city: buildCityMap({
      id: 'viridian_city',
      title: 'VIRIDIAN CITY — The Eternally Green Paradise',
      exits: {
        south: { toMap: 'route_1', toX: 23, toY: 1 },
        north: { toMap: 'route_2', toX: 13, toY: 38 },
        west: { toMap: 'route_22_23', toX: 22, toY: 10 },
      },
      buildings: [
        { x: 15, y: 2, w: 6, h: 4, doorX: 3, isLab: true, toMap: 'viridian_gym', toX: 6, toY: 10 },
        { x: 15, y: 12, w: 5, h: 3, doorX: 2, toMap: 'viridian_mart', toX: 5, toY: 7 },
        { x: 4, y: 12, w: 5, h: 3, doorX: 2 },
      ],
      interactables: [
        { x: 10, y: 9, lines: ['VIRIDIAN CITY — The Eternally Green Paradise.', 'North: ROUTE 2 & VIRIDIAN FOREST • West: ROUTE 22 (POKéMON LEAGUE).'] },
      ],
      npcs: [
        {
          id: 'viridian_nurse',
          name: 'Nurse Joy',
          x: 6,
          y: 15,
          facing: 'down',
          shirtColor: '#f472b6',
          hairColor: '#f472b6',
          lines: ['NURSE JOY: Welcome to the VIRIDIAN POKéMON CENTER! Your POKéMON are fully restored!'],
        },
        {
          id: 'viridian_old_man',
          name: 'Old Man',
          x: 10,
          y: 4,
          facing: 'down',
          shirtColor: '#64748b',
          hairColor: '#e2e8f0',
          lines: [
            'OLD MAN: Ahh, I\'ve had my coffee now, and I feel great!',
            'You can go right through to ROUTE 2 and VIRIDIAN FOREST. Don\'t forget to stock up at the POKé MART!',
          ],
        },
        {
          id: 'viridian_gym_guide',
          name: 'Gym Watchman',
          x: 18,
          y: 7,
          facing: 'down',
          shirtColor: '#475569',
          hairColor: '#1e293b',
          lines: [
            'The VIRIDIAN GYM\'s doors are locked... Rumor has it the LEADER is away on secret business.',
            'Come back once you have earned 7 KANTO BADGES!',
          ],
        },
      ],
    }),

    viridian_mart: (() => {
      const g = makeGrid(12, 9, 'floor_wood');
      addBorder(g, 'wall_in');
      fillRect(g, 1, 1, 10, 1, 'wall_in');
      fillRect(g, 2, 3, 2, 3, 'table');
      fillRect(g, 7, 3, 3, 1, 'bookshelf');
      fillRect(g, 7, 5, 3, 1, 'bookshelf');
      g[8][5] = 'rug_exit';
      g[8][6] = 'rug_exit';
      return {
        id: 'viridian_mart',
        title: 'VIRIDIAN CITY POKé MART',
        width: 12,
        height: 9,
        isOutdoor: false,
        tiles: g,
        warps: [
          { x: 5, y: 8, toMap: 'viridian_city', toX: 17, toY: 15, facing: 'down' },
          { x: 6, y: 8, toMap: 'viridian_city', toX: 17, toY: 15, facing: 'down' },
        ],
        interactables: [],
        npcs: [
          {
            id: 'mart_viridian',
            name: 'Mart Clerk',
            x: 4,
            y: 4,
            facing: 'right',
            shirtColor: '#2563eb',
            hairColor: '#1e293b',
            lines: ['CLERK: Welcome to the VIRIDIAN POKé MART! How may I serve you?'],
          },
        ],
      };
    })(),

    viridian_gym: buildGymChamber({
      id: 'viridian_gym',
      title: 'VIRIDIAN CITY POKéMON GYM',
      exitMap: 'viridian_city',
      exitX: 18,
      exitY: 6,
      accentTile: 'machine',
      npcs: [
        {
          id: 'gym_giovanni',
          name: 'Giovanni',
          x: 6,
          y: 3,
          facing: 'down',
          shirtColor: '#1e293b',
          hairColor: '#0f172a',
          lines: ['GIOVANNI: Fwahahaha! Welcome to my hideout!'],
        },
        {
          id: 'viridian_gym_guide_in',
          name: 'Gym Guide',
          x: 4,
          y: 9,
          facing: 'right',
          shirtColor: '#eab308',
          hairColor: '#713f12',
          lines: [
            'Yo, Champ in the making! Even I didn\'t know who VIRIDIAN GYM\'s Leader was!',
            'This will be the toughest battle yet! Ground-type moves hit hard — bring Water, Grass, or Ice!',
          ],
        },
      ],
    }),

    viridian_forest: buildRouteMap({
      id: 'viridian_forest',
      title: 'VIRIDIAN FOREST',
      exits: {
        south: { toMap: 'route_2', toX: 13, toY: 1 },
        north: { toMap: 'pewter_city', toX: 12, toY: 20 },
      },
      grassRects: [
        [2, 3, 7, 5],
        [15, 3, 7, 5],
        [2, 13, 7, 6],
        [15, 13, 7, 6],
      ],
      interactables: [
        { x: 10, y: 9, lines: ['TRAINER TIPS: Watch out for PIKACHU in the tall grass of VIRIDIAN FOREST!'] },
      ],
      npcs: [
        {
          id: 'trainer_forest_sammy',
          name: 'Bug Catcher Sammy',
          x: 9,
          y: 14,
          facing: 'right',
          shirtColor: '#65a30d',
          hairColor: '#713f12',
          lines: ['BUG CATCHER SAMMY: Hey, wait up! What\'s the hurry? Let\'s battle!'],
        },
        {
          id: 'trainer_forest_rick',
          name: 'Bug Catcher Rick',
          x: 14,
          y: 6,
          facing: 'left',
          shirtColor: '#16a34a',
          hairColor: '#451a03',
          lines: ['BUG CATCHER RICK: Hey! You have POKéMON! Come on, let\'s battle \'em!'],
        },
      ],
    }),

    // ================= ACT 2: ROUTE 3, MT. MOON, ROUTE 4, ROUTE 24-25 =================
    route_3: buildRouteMap({
      id: 'route_3',
      title: 'ROUTE 3 — Mountain Path to MT. MOON',
      exits: {
        west: { toMap: 'pewter_city', toX: 24, toY: 11 },
        east: { toMap: 'mt_moon', toX: 1, toY: 10 },
      },
      interactables: [
        { x: 10, y: 9, lines: ['ROUTE 3 — East to MT. MOON! Watch out for JIGGLYPUFF and SPEAROW in the grass.'] },
      ],
      npcs: [
        {
          id: 'trainer_route3_lass',
          name: 'Lass Janice',
          x: 13,
          y: 8,
          facing: 'down',
          shirtColor: '#ec4899',
          hairColor: '#92400e',
          lines: ['LASS JANICE: Excuse me! You looked at me, didn\'t you?!'],
        },
      ],
    }),

    mt_moon: buildRouteMap({
      id: 'mt_moon',
      title: 'MT. MOON — Cavern of Fossils',
      baseTile: 'floor_lab',
      borderTile: 'wall_in',
      isOutdoor: false,
      exits: {
        west: { toMap: 'route_3', toX: 22, toY: 10 },
        east: { toMap: 'route_4', toX: 1, toY: 10 },
      },
      interactables: [
        { x: 10, y: 9, lines: ['MT. MOON — Beware! ZUBAT are bloodsuckers and TEAM ROCKET is searching for rare fossils!'] },
      ],
      npcs: [
        {
          id: 'trainer_mtmoon_rocket',
          name: 'Team Rocket Grunt',
          x: 8,
          y: 9,
          facing: 'down',
          shirtColor: '#1e293b',
          hairColor: '#0f172a',
          lines: ['TEAM ROCKET GRUNT: We, TEAM ROCKET, shall find the fossils, revive and sell them for cash!'],
        },
        {
          id: 'trainer_mtmoon_miguel',
          name: 'Super Nerd Miguel',
          x: 16,
          y: 9,
          facing: 'left',
          shirtColor: '#7c3aed',
          hairColor: '#1e293b',
          lines: ['SUPER NERD MIGUEL: Hey, stop! I found these fossils! They\'re both mine!'],
        },
      ],
    }),

    route_4: buildRouteMap({
      id: 'route_4',
      title: 'ROUTE 4 — Descent to CERULEAN CITY',
      exits: {
        west: { toMap: 'mt_moon', toX: 22, toY: 10 },
        east: { toMap: 'cerulean_city', toX: 1, toY: 11 },
      },
      interactables: [
        { x: 10, y: 9, lines: ['ROUTE 4 — East to CERULEAN CITY, the Mysterious Blue Aura!'] },
      ],
      npcs: [],
    }),

    route_24_25: buildRouteMap({
      id: 'route_24_25',
      title: 'ROUTE 24 & 25 — NUGGET BRIDGE & SEA COTTAGE',
      exits: {
        south: { toMap: 'cerulean_city', toX: 11, toY: 1 },
      },
      interactables: [
        { x: 10, y: 9, lines: ['NUGGET BRIDGE — Beat the trainers here and visit BILL\'S SEA COTTAGE at the north end!'] },
      ],
      npcs: [
        {
          id: 'trainer_nugget_rocket',
          name: 'Team Rocket Recruiter',
          x: 12,
          y: 12,
          facing: 'down',
          shirtColor: '#1e293b',
          hairColor: '#0f172a',
          lines: [
            'Congratulations! You beat our five contest trainers! You just earned a fabulous prize!',
            'By the way, how would you like to join TEAM ROCKET? No? Then I\'ll make you!',
          ],
        },
        {
          id: 'npc_bill',
          name: 'Bill',
          x: 11,
          y: 4,
          facing: 'down',
          shirtColor: '#2563eb',
          hairColor: '#16a34a',
          isLabCoat: true,
          lines: ['BILL: Hiya! I\'m a POKéMANIAC! Call me BILL!'],
        },
      ],
    }),

    // ================= ACT 3: ROUTE 5-6, VERMILION CITY, S.S. ANNE, LT. SURGE =================
    route_5_6: buildRouteMap({
      id: 'route_5_6',
      title: 'ROUTE 5 & 6 — UNDERGROUND PATH TO VERMILION',
      exits: {
        north: { toMap: 'cerulean_city', toX: 11, toY: 20 },
        south: { toMap: 'vermilion_city', toX: 11, toY: 1 },
        east: { toMap: 'saffron_city', toX: 1, toY: 10 },
      },
      interactables: [
        { x: 10, y: 9, lines: ['ROUTE 5 & 6 — South: VERMILION CITY • East: SAFFRON CITY GATE (Guards are thirsty for TEA!).'] },
      ],
      npcs: [
        {
          id: 'saffron_guard_west',
          name: 'Saffron Guard',
          x: 21,
          y: 10,
          facing: 'left',
          shirtColor: '#1d4ed8',
          hairColor: '#0f172a',
          lines: ['GUARD: Gee, I\'m awfully thirsty... Oh, wait there, the road\'s closed until I get some TEA from CELADON!'],
        },
      ],
    }),

    vermilion_city: buildCityMap({
      id: 'vermilion_city',
      title: 'VERMILION CITY — The Port of Exquisite Sunsets',
      exits: {
        north: { toMap: 'route_5_6', toX: 11, toY: 20 },
        east: { toMap: 'route_12_15', toX: 1, toY: 10 },
      },
      waterSouth: true,
      buildings: [
        { x: 4, y: 2, w: 6, h: 4, doorX: 3, isLab: true, toMap: 'vermilion_gym', toX: 6, toY: 10 },
        { x: 15, y: 2, w: 6, h: 4, doorX: 3, toMap: 'ss_anne', toX: 6, toY: 10 },
      ],
      interactables: [
        { x: 10, y: 9, lines: ['VERMILION CITY — West: VERMILION GYM (LT. SURGE) • Northeast: S.S. ANNE HARBOR!'] },
      ],
      npcs: [
        {
          id: 'vermilion_nurse',
          name: 'Nurse Joy',
          x: 6,
          y: 15,
          facing: 'down',
          shirtColor: '#f472b6',
          hairColor: '#f472b6',
          lines: ['NURSE JOY: Welcome to the VERMILION POKéMON CENTER! Your team is fully healed!'],
        },
        {
          id: 'mart_vermilion',
          name: 'Mart Clerk',
          x: 17,
          y: 15,
          facing: 'down',
          shirtColor: '#2563eb',
          hairColor: '#1e293b',
          lines: ['CLERK: Welcome to the VERMILION POKé MART!'],
        },
        {
          id: 'npc_fan_club_chairman',
          name: 'Fan Club Chairman',
          x: 13,
          y: 12,
          facing: 'down',
          shirtColor: '#d97706',
          hairColor: '#e2e8f0',
          lines: ['CHAIRMAN: I\'m the Chairman of the POKéMON FAN CLUB! Take this BICYCLE so you can zip across KANTO!'],
        },
      ],
    }),

    ss_anne: buildGymChamber({
      id: 'ss_anne',
      title: 'S.S. ANNE — LUXURY CRUISE LINER',
      exitMap: 'vermilion_city',
      exitX: 18,
      exitY: 6,
      accentTile: 'table',
      npcs: [
        {
          id: 'npc_ss_captain',
          name: 'S.S. Anne Captain',
          x: 6,
          y: 3,
          facing: 'down',
          shirtColor: '#f8fafc',
          hairColor: '#94a3b8',
          lines: ['CAPTAIN: Ooargh... I feel hideous... Urrp! Seasick...'],
        },
        {
          id: 'trainer_ssanne_sailor',
          name: 'Sailor Huey',
          x: 8,
          y: 7,
          facing: 'left',
          shirtColor: '#1d4ed8',
          hairColor: '#713f12',
          lines: ['SAILOR HUEY: Matey! You\'re walking the plank if you lose to my crew!'],
        },
      ],
    }),

    vermilion_gym: buildGymChamber({
      id: 'vermilion_gym',
      title: 'VERMILION CITY POKéMON GYM',
      exitMap: 'vermilion_city',
      exitX: 7,
      exitY: 6,
      accentTile: 'machine',
      npcs: [
        {
          id: 'gym_surge',
          name: 'Lt. Surge',
          x: 6,
          y: 3,
          facing: 'down',
          shirtColor: '#3f6212',
          hairColor: '#facc15',
          lines: ['LT. SURGE: Hey, kid! What do you think you\'re doing here?'],
        },
        {
          id: 'vermilion_gym_guide',
          name: 'Gym Guide',
          x: 4,
          y: 9,
          facing: 'right',
          shirtColor: '#eab308',
          hairColor: '#713f12',
          lines: ['Yo, Champ in the making! LT. SURGE is nicknamed the Lightning American! Ground-types neutralize Electric moves!'],
        },
      ],
    }),

    // ================= ACT 4: ROUTE 9-10, ROCK TUNNEL, LAVENDER TOWN, POKÉMON TOWER =================
    route_9_10: buildRouteMap({
      id: 'route_9_10',
      title: 'ROUTE 9 & 10 — PATH TO ROCK TUNNEL',
      exits: {
        west: { toMap: 'cerulean_city', toX: 24, toY: 11 },
        east: { toMap: 'rock_tunnel', toX: 1, toY: 10 },
      },
      interactables: [
        { x: 10, y: 9, lines: ['ROUTE 9 & 10 — East to ROCK TUNNEL & LAVENDER TOWN!'] },
      ],
      npcs: [
        {
          id: 'trainer_route9_hiker',
          name: 'Hiker Alan',
          x: 12,
          y: 8,
          facing: 'down',
          shirtColor: '#92400e',
          hairColor: '#451a03',
          lines: ['HIKER ALAN: Hahaha! You\'re headed for ROCK TUNNEL? Show me your grit first!'],
        },
      ],
    }),

    rock_tunnel: buildRouteMap({
      id: 'rock_tunnel',
      title: 'ROCK TUNNEL — Dark Mountain Passage',
      baseTile: 'floor_lab',
      borderTile: 'wall_in',
      isOutdoor: false,
      exits: {
        west: { toMap: 'route_9_10', toX: 22, toY: 10 },
        south: { toMap: 'lavender_town', toX: 11, toY: 1 },
      },
      interactables: [
        { x: 10, y: 9, lines: ['ROCK TUNNEL — South leads to LAVENDER TOWN!'] },
      ],
      npcs: [
        {
          id: 'trainer_rocktunnel_maniac',
          name: 'PokéManiac Ashton',
          x: 13,
          y: 13,
          facing: 'left',
          shirtColor: '#4c1d95',
          hairColor: '#1e293b',
          lines: ['POKéMANIAC ASHTON: Hey! My rare POKéMON love the dark! Let\'s battle!'],
        },
      ],
    }),

    lavender_town: buildCityMap({
      id: 'lavender_town',
      title: 'LAVENDER TOWN — The Noble Purple Town',
      exits: {
        north: { toMap: 'rock_tunnel', toX: 11, toY: 20 },
        west: { toMap: 'route_8_7', toX: 22, toY: 10 },
        south: { toMap: 'route_12_15', toX: 11, toY: 1 },
      },
      buildings: [
        { x: 15, y: 2, w: 6, h: 4, doorX: 3, isLab: true, toMap: 'pokemon_tower', toX: 6, toY: 10 },
      ],
      interactables: [
        { x: 10, y: 9, lines: ['LAVENDER TOWN — Northeast: POKéMON TOWER • West: ROUTE 8 to CELADON & SAFFRON • South: ROUTE 12.'] },
      ],
      npcs: [
        {
          id: 'lavender_nurse',
          name: 'Nurse Joy',
          x: 6,
          y: 15,
          facing: 'down',
          shirtColor: '#f472b6',
          hairColor: '#f472b6',
          lines: ['NURSE JOY: Welcome to the LAVENDER POKéMON CENTER! Rest well!'],
        },
        {
          id: 'mart_lavender',
          name: 'Mart Clerk',
          x: 17,
          y: 15,
          facing: 'down',
          shirtColor: '#2563eb',
          hairColor: '#1e293b',
          lines: ['CLERK: Welcome to the LAVENDER POKé MART!'],
        },
      ],
    }),

    pokemon_tower: buildGymChamber({
      id: 'pokemon_tower',
      title: 'POKéMON TOWER — Top Floor',
      exitMap: 'lavender_town',
      exitX: 18,
      exitY: 6,
      accentTile: 'sign',
      npcs: [
        {
          id: 'npc_mr_fuji',
          name: 'Mr. Fuji',
          x: 6,
          y: 3,
          facing: 'down',
          shirtColor: '#6b7280',
          hairColor: '#f8fafc',
          lines: ['MR. FUJI: Heh? You came to save me?'],
        },
        {
          id: 'trainer_tower_rocket',
          name: 'Team Rocket Grunt',
          x: 6,
          y: 6,
          facing: 'down',
          shirtColor: '#1e293b',
          hairColor: '#0f172a',
          lines: ['TEAM ROCKET GRUNT: We\'re not letting anyone near MR. FUJI! Scram, kid!'],
        },
      ],
    }),

    // ================= ACT 5: ROUTE 8-7, CELADON CITY, ROCKET HIDEOUT, ERIKA =================
    route_8_7: buildRouteMap({
      id: 'route_8_7',
      title: 'ROUTE 8 & 7 — ROAD TO CELADON CITY',
      exits: {
        east: { toMap: 'lavender_town', toX: 1, toY: 10 },
        west: { toMap: 'celadon_city', toX: 22, toY: 10 },
        north: { toMap: 'saffron_city', toX: 11, toY: 20 },
      },
      interactables: [
        { x: 10, y: 9, lines: ['ROUTE 8 & 7 — West: CELADON CITY • North: SAFFRON CITY • East: LAVENDER TOWN.'] },
      ],
      npcs: [
        {
          id: 'trainer_route8_gambler',
          name: 'Gambler Rich',
          x: 15,
          y: 12,
          facing: 'up',
          shirtColor: '#ca8a04',
          hairColor: '#1e293b',
          lines: ['GAMBLER RICH: All right! Roll the dice — let\'s have a high-stakes battle!'],
        },
      ],
    }),

    celadon_city: buildCityMap({
      id: 'celadon_city',
      title: 'CELADON CITY — City of Rainbow Dreams',
      exits: {
        east: { toMap: 'route_8_7', toX: 1, toY: 10 },
        south: { toMap: 'route_12_15', toX: 11, toY: 1 },
      },
      buildings: [
        { x: 4, y: 12, w: 6, h: 4, doorX: 3, isLab: true, toMap: 'celadon_gym', toX: 6, toY: 10 },
        { x: 15, y: 2, w: 6, h: 4, doorX: 3, toMap: 'rocket_hideout', toX: 6, toY: 10 },
      ],
      interactables: [
        { x: 10, y: 9, lines: ['CELADON CITY — Southwest: CELADON GYM (ERIKA) • Northeast: ROCKET GAME CORNER & HIDEOUT!'] },
      ],
      npcs: [
        {
          id: 'celadon_nurse',
          name: 'Nurse Joy',
          x: 6,
          y: 6,
          facing: 'down',
          shirtColor: '#f472b6',
          hairColor: '#f472b6',
          lines: ['NURSE JOY: Welcome to the CELADON POKéMON CENTER! Your party is fully restored!'],
        },
        {
          id: 'mart_celadon',
          name: 'Dept. Store Clerk',
          x: 13,
          y: 6,
          facing: 'down',
          shirtColor: '#2563eb',
          hairColor: '#1e293b',
          lines: ['CLERK: Welcome to CELADON DEPT. STORE! We carry ULTRA BALLS and HYPER POTIONS!'],
        },
        {
          id: 'npc_tea_lady',
          name: 'Old Lady',
          x: 18,
          y: 14,
          facing: 'down',
          shirtColor: '#a855f7',
          hairColor: '#e2e8f0',
          lines: ['OLD LADY: Oh, dear, you look parched! Here, take this freshly brewed TEA — the SAFFRON GUARDS adore it!'],
        },
      ],
    }),

    celadon_gym: buildGymChamber({
      id: 'celadon_gym',
      title: 'CELADON CITY POKéMON GYM',
      exitMap: 'celadon_city',
      exitX: 7,
      exitY: 16,
      accentTile: 'flower',
      npcs: [
        {
          id: 'gym_erika',
          name: 'Erika',
          x: 6,
          y: 3,
          facing: 'down',
          shirtColor: '#16a34a',
          hairColor: '#1e293b',
          lines: ['ERIKA: Hello... Lovely weather, isn\'t it? It\'s so pleasant...'],
        },
        {
          id: 'celadon_gym_guide',
          name: 'Gym Guide',
          x: 4,
          y: 9,
          facing: 'right',
          shirtColor: '#eab308',
          hairColor: '#713f12',
          lines: ['ERIKA is a master of Grass-type POKéMON! Fire, Ice, and Flying moves will sweep her garden!'],
        },
      ],
    }),

    rocket_hideout: buildGymChamber({
      id: 'rocket_hideout',
      title: 'TEAM ROCKET HIDEOUT — B4F',
      exitMap: 'celadon_city',
      exitX: 18,
      exitY: 6,
      accentTile: 'machine',
      npcs: [
        {
          id: 'boss_giovanni_hideout',
          name: 'Boss Giovanni',
          x: 6,
          y: 3,
          facing: 'down',
          shirtColor: '#1e293b',
          hairColor: '#0f172a',
          lines: ['GIOVANNI: So! I must say, I am impressed you got here!'],
        },
        {
          id: 'trainer_hideout_grunt',
          name: 'Team Rocket Grunt',
          x: 8,
          y: 7,
          facing: 'left',
          shirtColor: '#1e293b',
          hairColor: '#0f172a',
          lines: ['TEAM ROCKET GRUNT: Intruder alert! Nobody sees BOSS GIOVANNI without getting through me!'],
        },
      ],
    }),

    // ================= ACT 6: SAFFRON CITY, SILPH CO., SABRINA =================
    saffron_city: buildCityMap({
      id: 'saffron_city',
      title: 'SAFFRON CITY — Shining, Golden Land of Commerce',
      exits: {
        west: { toMap: 'route_5_6', toX: 22, toY: 10 },
        south: { toMap: 'route_8_7', toX: 11, toY: 1 },
      },
      buildings: [
        { x: 15, y: 2, w: 6, h: 4, doorX: 3, isLab: true, toMap: 'saffron_gym', toX: 6, toY: 10 },
        { x: 4, y: 2, w: 6, h: 4, doorX: 3, isLab: true, toMap: 'silph_co', toX: 6, toY: 10 },
      ],
      interactables: [
        { x: 10, y: 9, lines: ['SAFFRON CITY — Northwest: SILPH CO. HQ • Northeast: SAFFRON GYM (SABRINA).'] },
      ],
      npcs: [
        {
          id: 'saffron_nurse',
          name: 'Nurse Joy',
          x: 6,
          y: 15,
          facing: 'down',
          shirtColor: '#f472b6',
          hairColor: '#f472b6',
          lines: ['NURSE JOY: Welcome to the SAFFRON POKéMON CENTER! Your POKéMON are healed!'],
        },
        {
          id: 'mart_saffron',
          name: 'Mart Clerk',
          x: 17,
          y: 15,
          facing: 'down',
          shirtColor: '#2563eb',
          hairColor: '#1e293b',
          lines: ['CLERK: Welcome to the SAFFRON POKé MART!'],
        },
      ],
    }),

    silph_co: buildGymChamber({
      id: 'silph_co',
      title: 'SILPH CO. — 11F PRESIDENT\'S OFFICE',
      exitMap: 'saffron_city',
      exitX: 7,
      exitY: 6,
      accentTile: 'machine',
      npcs: [
        {
          id: 'boss_giovanni_silph',
          name: 'Boss Giovanni',
          x: 6,
          y: 5,
          facing: 'down',
          shirtColor: '#1e293b',
          hairColor: '#0f172a',
          lines: ['GIOVANNI: Ah, RED! We meet again!'],
        },
        {
          id: 'npc_silph_president',
          name: 'Silph President',
          x: 6,
          y: 2,
          facing: 'down',
          shirtColor: '#334155',
          hairColor: '#cbd5e1',
          lines: ['PRESIDENT: Thank you for saving SILPH CO.! Please accept our secret prototype — the MASTER BALL!'],
        },
      ],
    }),

    saffron_gym: buildGymChamber({
      id: 'saffron_gym',
      title: 'SAFFRON CITY POKéMON GYM',
      exitMap: 'saffron_city',
      exitX: 18,
      exitY: 6,
      accentTile: 'machine',
      npcs: [
        {
          id: 'gym_sabrina',
          name: 'Sabrina',
          x: 6,
          y: 3,
          facing: 'down',
          shirtColor: '#9333ea',
          hairColor: '#1e293b',
          lines: ['SABRINA: I had a vision of your arrival!'],
        },
        {
          id: 'saffron_gym_guide',
          name: 'Gym Guide',
          x: 4,
          y: 9,
          facing: 'right',
          shirtColor: '#eab308',
          hairColor: '#713f12',
          lines: ['SABRINA\'s Psychic POKéMON are terrifyingly strong! Hit them fast with Bug or Ghost attacks!'],
        },
      ],
    }),

    // ================= ACT 7: ROUTE 12-15, FUCHSIA CITY, SAFARI ZONE, KOGA =================
    route_12_15: buildRouteMap({
      id: 'route_12_15',
      title: 'ROUTE 12–15 — SILENCE BRIDGE TO FUCHSIA CITY',
      exits: {
        north: { toMap: 'lavender_town', toX: 11, toY: 20 },
        west: { toMap: 'vermilion_city', toX: 22, toY: 10 },
        south: { toMap: 'fuchsia_city', toX: 11, toY: 1 },
      },
      interactables: [
        { x: 10, y: 9, lines: ['SILENCE BRIDGE — A giant sleeping SNORLAX naps on the bridge! Play the POKé FLUTE to wake it!'] },
      ],
      npcs: [
        {
          id: 'npc_snorlax',
          name: 'Sleeping Snorlax',
          x: 11,
          y: 13,
          facing: 'down',
          shirtColor: '#1e3a8a',
          hairColor: '#fef3c7',
          lines: ['A sleeping SNORLAX blocks the path! Zzz...'],
        },
      ],
    }),

    fuchsia_city: buildCityMap({
      id: 'fuchsia_city',
      title: 'FUCHSIA CITY — Behold! It\'s Passion Pink!',
      exits: {
        north: { toMap: 'route_12_15', toX: 11, toY: 20 },
        south: { toMap: 'route_21_sea', toX: 11, toY: 1 },
      },
      waterSouth: true,
      buildings: [
        { x: 4, y: 12, w: 6, h: 4, doorX: 3, isLab: true, toMap: 'fuchsia_gym', toX: 6, toY: 10 },
        { x: 15, y: 2, w: 6, h: 4, doorX: 3, toMap: 'safari_zone', toX: 11, toY: 20 },
      ],
      interactables: [
        { x: 10, y: 9, lines: ['FUCHSIA CITY — Northeast: SAFARI ZONE (HM03 SURF) • Southwest: FUCHSIA GYM (KOGA) • South: SEA ROUTE TO CINNABAR!'] },
      ],
      npcs: [
        {
          id: 'fuchsia_nurse',
          name: 'Nurse Joy',
          x: 6,
          y: 6,
          facing: 'down',
          shirtColor: '#f472b6',
          hairColor: '#f472b6',
          lines: ['NURSE JOY: Welcome to the FUCHSIA POKéMON CENTER! Your team is fully healed!'],
        },
        {
          id: 'mart_fuchsia',
          name: 'Mart Clerk',
          x: 17,
          y: 15,
          facing: 'down',
          shirtColor: '#2563eb',
          hairColor: '#1e293b',
          lines: ['CLERK: Welcome to the FUCHSIA POKé MART!'],
        },
      ],
    }),

    safari_zone: buildRouteMap({
      id: 'safari_zone',
      title: 'SAFARI ZONE — Rare Pokémon Preserve',
      exits: {
        south: { toMap: 'fuchsia_city', toX: 18, toY: 6 },
      },
      grassRects: [
        [2, 3, 8, 6],
        [14, 3, 8, 6],
        [2, 13, 8, 6],
        [14, 13, 8, 6],
      ],
      interactables: [
        { x: 10, y: 9, lines: ['SAFARI ZONE — Reach the SECRET HOUSE guide at the north end to win HM03 SURF!'] },
      ],
      npcs: [
        {
          id: 'npc_safari_warden',
          name: 'Secret House Guide',
          x: 11,
          y: 3,
          facing: 'down',
          shirtColor: '#15803d',
          hairColor: '#713f12',
          lines: ['SECRET HOUSE GUIDE: Ah, finally! You\'re the first person to reach the SECRET HOUSE! Take HM03 SURF!'],
        },
      ],
    }),

    fuchsia_gym: buildGymChamber({
      id: 'fuchsia_gym',
      title: 'FUCHSIA CITY POKéMON GYM',
      exitMap: 'fuchsia_city',
      exitX: 7,
      exitY: 16,
      accentTile: 'plant',
      npcs: [
        {
          id: 'gym_koga',
          name: 'Koga',
          x: 6,
          y: 3,
          facing: 'down',
          shirtColor: '#581c87',
          hairColor: '#0f172a',
          lines: ['KOGA: Fwahahaha! A mere child like you dares to challenge me?'],
        },
        {
          id: 'fuchsia_gym_guide',
          name: 'Gym Guide',
          x: 4,
          y: 9,
          facing: 'right',
          shirtColor: '#eab308',
          hairColor: '#713f12',
          lines: ['KOGA uses deadly Poison ninja techniques! Psychic and Ground moves slice right through his team!'],
        },
      ],
    }),

    // ================= ACT 8: ROUTE 21 SEA, CINNABAR ISLAND, POKÉMON MANSION, BLAINE =================
    route_21_sea: buildRouteMap({
      id: 'route_21_sea',
      title: 'ROUTE 20 & 21 — SEAFOAM OCEAN ROUTE',
      baseTile: 'path',
      borderTile: 'water',
      exits: {
        north: { toMap: 'fuchsia_city', toX: 11, toY: 20 },
        south: { toMap: 'cinnabar_island', toX: 11, toY: 1 },
      },
      interactables: [
        { x: 10, y: 9, lines: ['SEA ROUTE 20–21 — South to CINNABAR ISLAND! Wild TENTACOOL and SEEL swim these waves.'] },
      ],
      npcs: [
        {
          id: 'trainer_sea_swimmer',
          name: 'Swimmer Spencer',
          x: 13,
          y: 11,
          facing: 'left',
          shirtColor: '#0284c7',
          hairColor: '#f59e0b',
          lines: ['SWIMMER SPENCER: Surfing all the way to CINNABAR ISLAND? Let\'s race and battle!'],
        },
      ],
    }),

    cinnabar_island: buildCityMap({
      id: 'cinnabar_island',
      title: 'CINNABAR ISLAND — The Fiery Town of Burning Desire',
      exits: {
        north: { toMap: 'route_21_sea', toX: 11, toY: 20 },
      },
      waterSouth: true,
      buildings: [
        { x: 4, y: 2, w: 6, h: 4, doorX: 3, isLab: true, toMap: 'pokemon_mansion', toX: 6, toY: 10 },
        { x: 15, y: 2, w: 6, h: 4, doorX: 3, isLab: true, toMap: 'cinnabar_gym', toX: 6, toY: 10 },
      ],
      interactables: [
        { x: 10, y: 9, lines: ['CINNABAR ISLAND — Northwest: POKéMON MANSION (SECRET KEY) • Northeast: CINNABAR GYM (BLAINE).'] },
      ],
      npcs: [
        {
          id: 'cinnabar_nurse',
          name: 'Nurse Joy',
          x: 6,
          y: 15,
          facing: 'down',
          shirtColor: '#f472b6',
          hairColor: '#f472b6',
          lines: ['NURSE JOY: Welcome to the CINNABAR POKéMON CENTER! Your party is fully healed!'],
        },
        {
          id: 'mart_cinnabar',
          name: 'Mart Clerk',
          x: 17,
          y: 15,
          facing: 'down',
          shirtColor: '#2563eb',
          hairColor: '#1e293b',
          lines: ['CLERK: Welcome to the CINNABAR POKé MART!'],
        },
      ],
    }),

    pokemon_mansion: buildGymChamber({
      id: 'pokemon_mansion',
      title: 'POKéMON MANSION — Ruined Lab',
      exitMap: 'cinnabar_island',
      exitX: 7,
      exitY: 6,
      accentTile: 'bookshelf',
      interactables: [
        {
          x: 2,
          y: 9,
          lines: ['DIARY: July 5. Guyana, South America. A new POKéMON was discovered deep in the jungle... We named it MEW.'],
        },
        {
          x: 11,
          y: 9,
          lines: ['DIARY: Feb. 6. MEW gave birth. We named the newborn MEWTWO. It is far too powerful...'],
        },
      ],
      npcs: [
        {
          id: 'npc_secret_key',
          name: 'Secret Key',
          x: 6,
          y: 3,
          facing: 'down',
          shirtColor: '#facc15',
          hairColor: '#eab308',
          lines: ['You found the SECRET KEY on the lab table! Now you can unlock BLAINE\'s CINNABAR GYM!'],
        },
        {
          id: 'trainer_mansion_burglar',
          name: 'Burglar Quinn',
          x: 8,
          y: 6,
          facing: 'left',
          shirtColor: '#334155',
          hairColor: '#0f172a',
          lines: ['BURGLAR QUINN: Whoa! Who are you?! Looking for the SECRET KEY too?!'],
        },
      ],
    }),

    cinnabar_gym: buildGymChamber({
      id: 'cinnabar_gym',
      title: 'CINNABAR ISLAND POKéMON GYM',
      exitMap: 'cinnabar_island',
      exitX: 18,
      exitY: 6,
      accentTile: 'machine',
      npcs: [
        {
          id: 'gym_blaine',
          name: 'Blaine',
          x: 6,
          y: 3,
          facing: 'down',
          shirtColor: '#dc2626',
          hairColor: '#f8fafc',
          isLabCoat: true,
          lines: ['BLAINE: Hah! I am BLAINE, the red-hot Leader of CINNABAR GYM!'],
        },
        {
          id: 'cinnabar_gym_guide',
          name: 'Gym Guide',
          x: 4,
          y: 9,
          facing: 'right',
          shirtColor: '#eab308',
          hairColor: '#713f12',
          lines: ['BLAINE\'s Fire POKéMON will incinerate anything in their path! Bring Water, Ground, or Rock moves!'],
        },
      ],
    }),

    // ================= ACT 9: ROUTE 22-23, VICTORY ROAD, INDIGO PLATEAU & POKÉMON LEAGUE =================
    route_22_23: buildRouteMap({
      id: 'route_22_23',
      title: 'ROUTE 22 & 23 — BADGE CHECK GATE TO VICTORY ROAD',
      exits: {
        east: { toMap: 'viridian_city', toX: 1, toY: 10 },
        north: { toMap: 'victory_road', toX: 11, toY: 20 },
      },
      interactables: [
        { x: 10, y: 9, lines: ['ROUTE 23 — POKéMON LEAGUE RECEPTION GATE. Only Trainers with all 8 KANTO BADGES may pass!'] },
      ],
      npcs: [
        {
          id: 'npc_badge_guard',
          name: 'League Gate Officer',
          x: 10,
          y: 4,
          facing: 'right',
          shirtColor: '#1d4ed8',
          hairColor: '#0f172a',
          lines: ['OFFICER: Halt! Only Trainers carrying all 8 KANTO BADGES may enter VICTORY ROAD!'],
        },
      ],
    }),

    victory_road: buildRouteMap({
      id: 'victory_road',
      title: 'VICTORY ROAD — Final Trial',
      baseTile: 'floor_lab',
      borderTile: 'wall_in',
      isOutdoor: false,
      exits: {
        south: { toMap: 'route_22_23', toX: 11, toY: 1 },
        north: { toMap: 'indigo_plateau', toX: 6, toY: 10 },
      },
      interactables: [
        { x: 10, y: 9, lines: ['VICTORY ROAD — North leads to the INDIGO PLATEAU POKéMON LEAGUE!'] },
      ],
      npcs: [
        {
          id: 'trainer_vr_cooltrainer',
          name: 'Cooltrainer Naomi',
          x: 13,
          y: 12,
          facing: 'left',
          shirtColor: '#dc2626',
          hairColor: '#7c2d12',
          lines: ['COOLTRAINER NAOMI: Only the strongest reach INDIGO PLATEAU! Show me if you\'re League material!'],
        },
      ],
    }),

    indigo_plateau: buildLeagueChamber({
      id: 'indigo_plateau',
      title: 'INDIGO PLATEAU — POKéMON LEAGUE HQ',
      prevMap: 'victory_road',
      prevX: 11,
      prevY: 1,
      nextMap: 'league_lorelei',
      accentTile: 'plant',
      npcs: [
        {
          id: 'indigo_nurse',
          name: 'Nurse Joy',
          x: 3,
          y: 6,
          facing: 'right',
          shirtColor: '#f472b6',
          hairColor: '#f472b6',
          lines: ['NURSE JOY: Welcome to INDIGO PLATEAU! We\'ve restored your POKéMON to peak condition for the ELITE FOUR!'],
        },
        {
          id: 'mart_league',
          name: 'League Mart Clerk',
          x: 10,
          y: 6,
          facing: 'left',
          shirtColor: '#2563eb',
          hairColor: '#1e293b',
          lines: ['CLERK: Stock up on FULL RESTORES, MAX POTIONS, and REVIVES before facing the ELITE FOUR!'],
        },
      ],
    }),

    league_lorelei: buildLeagueChamber({
      id: 'league_lorelei',
      title: 'ELITE FOUR ROOM 1 — LORELEI (ICE)',
      prevMap: 'indigo_plateau',
      prevX: 6,
      prevY: 3,
      nextMap: 'league_bruno',
      accentTile: 'water',
      npcs: [
        {
          id: 'e4_lorelei',
          name: 'Lorelei',
          x: 6,
          y: 4,
          facing: 'down',
          shirtColor: '#dc2626',
          hairColor: '#be123c',
          lines: ['LORELEI: Welcome to the POKéMON LEAGUE! I am LORELEI of the ELITE FOUR!'],
        },
      ],
    }),

    league_bruno: buildLeagueChamber({
      id: 'league_bruno',
      title: 'ELITE FOUR ROOM 2 — BRUNO (FIGHTING)',
      prevMap: 'league_lorelei',
      prevX: 6,
      prevY: 3,
      nextMap: 'league_agatha',
      accentTile: 'machine',
      npcs: [
        {
          id: 'e4_bruno',
          name: 'Bruno',
          x: 6,
          y: 4,
          facing: 'down',
          shirtColor: '#92400e',
          hairColor: '#0f172a',
          lines: ['BRUNO: I am BRUNO of the ELITE FOUR! Through rigorous training, people and POKéMON can become stronger without limit!'],
        },
      ],
    }),

    league_agatha: buildLeagueChamber({
      id: 'league_agatha',
      title: 'ELITE FOUR ROOM 3 — AGATHA (GHOST)',
      prevMap: 'league_bruno',
      prevX: 6,
      prevY: 3,
      nextMap: 'league_lance',
      accentTile: 'sign',
      npcs: [
        {
          id: 'e4_agatha',
          name: 'Agatha',
          x: 6,
          y: 4,
          facing: 'down',
          shirtColor: '#581c87',
          hairColor: '#e2e8f0',
          lines: ['AGATHA: I am AGATHA of the ELITE FOUR! I hear OAK\'s taken a lot of interest in you, child!'],
        },
      ],
    }),

    league_lance: buildLeagueChamber({
      id: 'league_lance',
      title: 'ELITE FOUR ROOM 4 — LANCE (DRAGON)',
      prevMap: 'league_agatha',
      prevX: 6,
      prevY: 3,
      nextMap: 'league_champion',
      accentTile: 'machine',
      npcs: [
        {
          id: 'e4_lance',
          name: 'Lance',
          x: 6,
          y: 4,
          facing: 'down',
          shirtColor: '#1e3a8a',
          hairColor: '#dc2626',
          lines: ['LANCE: Ah! I\'ve heard about you, RED! I lead the ELITE FOUR! You can call me LANCE the Dragon Trainer!'],
        },
      ],
    }),

    league_champion: buildLeagueChamber({
      id: 'league_champion',
      title: 'CHAMPION\'S ROOM — HALL OF FAME FINALS',
      prevMap: 'league_lance',
      prevX: 6,
      prevY: 3,
      accentTile: 'flower',
      npcs: [
        {
          id: 'e4_champion_blue',
          name: 'Champion Blue',
          x: 6,
          y: 4,
          facing: 'down',
          shirtColor: '#1d4ed8',
          hairColor: '#92400e',
          lines: ['BLUE: Hey, RED! I was looking forward to seeing you here! My rival should be strong to keep me sharp!'],
        },
      ],
    }),
  };
}
