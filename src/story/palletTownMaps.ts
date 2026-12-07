import { buildKantoExpansionMaps } from './kantoMaps';

export type StoryMapId =
  | 'pallet_town'
  | 'route_1'
  | 'route1_house'
  | 'viridian_city'
  | 'viridian_mart'
  | 'viridian_gym'
  | 'route_2'
  | 'viridian_forest'
  | 'pewter_city'
  | 'pewter_pokecenter'
  | 'pewter_gym'
  | 'route_3'
  | 'mt_moon'
  | 'route_4'
  | 'cerulean_city'
  | 'cerulean_gym'
  | 'route_24_25'
  | 'route_5_6'
  | 'vermilion_city'
  | 'ss_anne'
  | 'vermilion_gym'
  | 'route_9_10'
  | 'rock_tunnel'
  | 'lavender_town'
  | 'pokemon_tower'
  | 'route_8_7'
  | 'celadon_city'
  | 'celadon_gym'
  | 'rocket_hideout'
  | 'saffron_city'
  | 'silph_co'
  | 'saffron_gym'
  | 'route_12_15'
  | 'fuchsia_city'
  | 'safari_zone'
  | 'fuchsia_gym'
  | 'route_21_sea'
  | 'cinnabar_island'
  | 'pokemon_mansion'
  | 'cinnabar_gym'
  | 'route_22_23'
  | 'victory_road'
  | 'indigo_plateau'
  | 'league_lorelei'
  | 'league_bruno'
  | 'league_agatha'
  | 'league_lance'
  | 'league_champion'
  | 'reds_house_1f'
  | 'reds_house_2f'
  | 'blues_house'
  | 'oaks_lab';

export type TileKind =
  | 'grass'
  | 'path'
  | 'tree'
  | 'water'
  | 'flower'
  | 'fence'
  | 'sign'
  | 'mailbox'
  | 'tall_grass'
  | 'roof_red'
  | 'wall_house'
  | 'window_house'
  | 'door'
  | 'roof_lab'
  | 'wall_lab'
  | 'window_lab'
  | 'floor_wood'
  | 'floor_lab'
  | 'wall_in'
  | 'rug_exit'
  | 'stairs_up'
  | 'stairs_down'
  | 'table'
  | 'bed'
  | 'pc'
  | 'tv'
  | 'bookshelf'
  | 'plant'
  | 'nes'
  | 'pokeball_table'
  | 'map_table'
  | 'machine';

export interface WarpDef {
  x: number;
  y: number;
  toMap: StoryMapId;
  toX: number;
  toY: number;
  facing: 'up' | 'down' | 'left' | 'right';
}

export interface InteractableDef {
  x: number;
  y: number;
  lines: string[];
}

export interface NpcDef {
  id: string;
  name: string;
  x: number;
  y: number;
  facing: 'up' | 'down' | 'left' | 'right';
  shirtColor: string;
  hairColor: string;
  isLabCoat?: boolean;
  lines: string[];
}

export type BuildingSpriteId =
  | 'bldg_house'
  | 'bldg_house_blue'
  | 'bldg_house_green'
  | 'bldg_lab'
  | 'bldg_pokecenter'
  | 'bldg_pokemart'
  | 'bldg_gym'
  | 'bldg_landmark';

export interface BuildingPlacement {
  spriteId: BuildingSpriteId;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface StoryMapDef {
  id: StoryMapId;
  title: string;
  width: number;
  height: number;
  isOutdoor: boolean;
  tiles: TileKind[][];
  warps: WarpDef[];
  interactables: InteractableDef[];
  npcs: NpcDef[];
  buildings?: BuildingPlacement[];
  blockedTriggers?: Array<{ x: number; y: number; lines: string[] }>;
}

const SOLID_TILES = new Set<TileKind>([
  'tree',
  'water',
  'fence',
  'sign',
  'mailbox',
  'roof_red',
  'wall_house',
  'window_house',
  'roof_lab',
  'wall_lab',
  'window_lab',
  'wall_in',
  'table',
  'bed',
  'pc',
  'tv',
  'bookshelf',
  'plant',
  'nes',
  'pokeball_table',
  'map_table',
  'machine',
]);

export function isTileSolid(tile: TileKind): boolean {
  return SOLID_TILES.has(tile);
}

function makeGrid(w: number, h: number, fill: TileKind): TileKind[][] {
  return Array.from({ length: h }, () => Array.from({ length: w }, () => fill));
}

function fillRect(grid: TileKind[][], x: number, y: number, w: number, h: number, tile: TileKind): void {
  for (let row = y; row < y + h; row++) {
    for (let col = x; col < x + w; col++) {
      if (grid[row]?.[col] !== undefined) grid[row][col] = tile;
    }
  }
}

/**
 * Builds the exact Pokémon FireRed Pallet Town exterior (24×20 tiles):
 * - North trees with Route 1 tall grass opening (blocked with Prof. Oak warning)
 * - Red's House (NW), Blue's House (NE), Prof. Oak's Lab (SE)
 * - White picket fences, town sign, lab sign, swaying flowers, Route 21 water bay (SW)
 * - Authentic FireRed Pallet Town NPCs
 */
function buildPalletTown(): StoryMapDef {
  const w = 24;
  const h = 20;
  const g = makeGrid(w, h, 'grass');

  // Outer evergreen tree border
  fillRect(g, 0, 0, w, 2, 'tree');
  fillRect(g, 0, 0, 2, h, 'tree');
  fillRect(g, w - 2, 0, 2, h, 'tree');
  fillRect(g, 0, h - 2, w, 2, 'tree');

  // North Route 1 exit opening (cols 11-12, row 0) + reachable tall grass patch inside Pallet Town!
  g[0][11] = 'tall_grass';
  g[0][12] = 'tall_grass';
  g[1][10] = 'tall_grass';
  g[1][11] = 'tall_grass';
  g[1][12] = 'tall_grass';
  g[1][13] = 'tall_grass';
  g[2][9] = 'tall_grass';
  g[2][10] = 'tall_grass';
  g[2][13] = 'tall_grass';
  g[2][14] = 'tall_grass';

  // Light dirt/sand walking paths matching FireRed Pallet Town layout
  fillRect(g, 11, 2, 2, 14, 'path'); // Central north-south road
  fillRect(g, 4, 7, 15, 2, 'path'); // Upper east-west lane in front of Red's & Blue's houses
  fillRect(g, 10, 15, 9, 1, 'path'); // Path in front of Oak's Lab

  // RED'S HOUSE (NW: cols 3..7, rows 3..6)
  fillRect(g, 3, 3, 5, 2, 'roof_red');
  fillRect(g, 3, 5, 5, 2, 'wall_house');
  g[5][4] = 'window_house';
  g[5][6] = 'window_house';
  g[6][5] = 'door';
  g[6][3] = 'mailbox';

  // BLUE'S HOUSE (NE: cols 14..18, rows 3..6)
  fillRect(g, 14, 3, 5, 2, 'roof_red');
  fillRect(g, 14, 5, 5, 2, 'wall_house');
  g[5][15] = 'window_house';
  g[5][17] = 'window_house';
  g[6][16] = 'door';
  g[6][14] = 'mailbox';

  // Center-Left White Picket Fence + Pallet Town Sign (row 9)
  fillRect(g, 4, 9, 5, 1, 'fence');
  g[9][9] = 'sign';

  // PROF. OAK'S RESEARCH LAB (SE: cols 12..19, rows 10..14)
  fillRect(g, 12, 10, 8, 2, 'roof_lab');
  fillRect(g, 12, 12, 8, 3, 'wall_lab');
  g[12][13] = 'window_lab';
  g[12][14] = 'window_lab';
  g[12][17] = 'window_lab';
  g[12][18] = 'window_lab';
  g[13][13] = 'window_lab';
  g[13][18] = 'window_lab';
  g[14][15] = 'door';

  // Lower-Right White Picket Fence + Oak's Lab Sign (row 16)
  fillRect(g, 13, 16, 3, 1, 'fence');
  g[16][16] = 'sign';
  fillRect(g, 17, 16, 2, 1, 'fence');

  // Lower-Left FireRed Flower Patches (cols 4..7, rows 13..14)
  fillRect(g, 4, 13, 4, 2, 'flower');

  // South Water Bay (Route 21 shoreline: cols 4..8, rows 16..19)
  fillRect(g, 4, 16, 5, 4, 'water');

  return {
    id: 'pallet_town',
    title: 'PALLET TOWN',
    width: w,
    height: h,
    isOutdoor: true,
    tiles: g,
    warps: [
      { x: 5, y: 6, toMap: 'reds_house_1f', toX: 4, toY: 7, facing: 'up' },
      { x: 16, y: 6, toMap: 'blues_house', toX: 4, toY: 7, facing: 'up' },
      { x: 15, y: 14, toMap: 'oaks_lab', toX: 6, toY: 10, facing: 'up' },
      { x: 11, y: 0, toMap: 'route_1', toX: 14, toY: 44, facing: 'up' },
      { x: 12, y: 0, toMap: 'route_1', toX: 15, toY: 44, facing: 'up' },
    ],
    interactables: [
      { x: 3, y: 6, lines: ["RED's house."] },
      { x: 14, y: 6, lines: ["BLUE's house."] },
      { x: 9, y: 9, lines: ['PALLET TOWN', 'Shades of your journey await!'] },
      { x: 16, y: 16, lines: ['OAK POKéMON RESEARCH LAB'] },
    ],
    npcs: [
      {
        id: 'pallet_girl',
        name: 'GIRL',
        x: 6,
        y: 11,
        facing: 'down',
        shirtColor: '#ec4899',
        hairColor: '#92400e',
        lines: [
          "I'm raising POKéMON, too!",
          'When they get strong, they can protect me!',
        ],
      },
      {
        id: 'tech_guy',
        name: 'AIDE',
        x: 11,
        y: 16,
        facing: 'right',
        shirtColor: '#16a34a',
        hairColor: '#1e293b',
        lines: [
          'Technology is incredible!',
          'You can now store and recall items and POKéMON as data via PC!',
        ],
      },
      {
        id: 'trainer_pallet_dancer',
        name: 'DANCER CARMEN',
        x: 10,
        y: 11,
        facing: 'right',
        shirtColor: '#be123c',
        hairColor: '#7c2d12',
        lines: [
          'DANCER CARMEN: Care for a graceful dance battle right here in PALLET TOWN, darling?',
        ],
      },
      {
        id: 'trainer_pallet_joey',
        name: 'YOUNGSTER JOEY',
        x: 13,
        y: 9,
        facing: 'down',
        shirtColor: '#eab308',
        hairColor: '#1e293b',
        lines: [
          'YOUNGSTER JOEY: My RATTATA and PIDGEY are in the top percentage! Wanna battle?!',
        ],
      },
    ],
  };
}

function buildRedsHouse1F(): StoryMapDef {
  const w = 11;
  const h = 9;
  const g = makeGrid(w, h, 'floor_wood');
  fillRect(g, 0, 0, w, 2, 'wall_in');
  fillRect(g, 0, 0, 1, h, 'wall_in');
  fillRect(g, w - 1, 0, 1, h, 'wall_in');
  fillRect(g, 0, h - 1, w, 1, 'wall_in');

  // Interior furniture
  g[1][2] = 'bookshelf';
  g[1][3] = 'bookshelf';
  g[1][5] = 'tv';
  g[2][9] = 'stairs_up';
  fillRect(g, 5, 4, 2, 2, 'table');
  g[7][1] = 'plant';
  g[7][9] = 'plant';

  // Exit mat
  g[8][4] = 'rug_exit';
  g[8][5] = 'rug_exit';

  return {
    id: 'reds_house_1f',
    title: "RED'S HOUSE 1F",
    width: w,
    height: h,
    isOutdoor: false,
    tiles: g,
    warps: [
      { x: 4, y: 8, toMap: 'pallet_town', toX: 5, toY: 7, facing: 'down' },
      { x: 5, y: 8, toMap: 'pallet_town', toX: 5, toY: 7, facing: 'down' },
      { x: 9, y: 2, toMap: 'reds_house_2f', toX: 8, toY: 2, facing: 'left' },
    ],
    interactables: [
      {
        x: 5,
        y: 1,
        lines: [
          "There's a movie on TV. Four boys are walking on railroad tracks.",
          '...I better go, too.',
        ],
      },
      { x: 2, y: 1, lines: ['Crammed full of POKéMON books!'] },
      { x: 3, y: 1, lines: ['Crammed full of POKéMON books!'] },
    ],
    npcs: [
      {
        id: 'mom',
        name: 'MOM',
        x: 7,
        y: 4,
        facing: 'left',
        shirtColor: '#f43f5e',
        hairColor: '#78350f',
        lines: [
          'MOM: Right. All boys leave home someday. It said so on TV.',
          'PROF. OAK, next door, is looking for you!',
        ],
      },
    ],
  };
}

function buildRedsHouse2F(): StoryMapDef {
  const w = 11;
  const h = 9;
  const g = makeGrid(w, h, 'floor_wood');
  fillRect(g, 0, 0, w, 2, 'wall_in');
  fillRect(g, 0, 0, 1, h, 'wall_in');
  fillRect(g, w - 1, 0, 1, h, 'wall_in');
  fillRect(g, 0, h - 1, w, 1, 'wall_in');

  g[2][1] = 'pc';
  g[1][2] = 'bookshelf';
  g[1][5] = 'tv';
  g[4][5] = 'nes';
  g[6][1] = 'bed';
  g[7][1] = 'bed';
  g[2][9] = 'stairs_down';
  g[7][9] = 'plant';

  return {
    id: 'reds_house_2f',
    title: "RED'S HOUSE 2F",
    width: w,
    height: h,
    isOutdoor: false,
    tiles: g,
    warps: [{ x: 9, y: 2, toMap: 'reds_house_1f', toX: 8, toY: 2, facing: 'left' }],
    interactables: [
      {
        x: 1,
        y: 2,
        lines: [
          'RED booted up the PC!',
          "New mail from PROF. OAK: 'Come visit my Research Lab in PALLET TOWN!'",
        ],
      },
      {
        x: 5,
        y: 4,
        lines: ['RED is playing the SNES!', "...Okay! It's time to go!"],
      },
      {
        x: 1,
        y: 6,
        lines: ["It's RED's bed. No time to sleep — adventure awaits!"],
      },
      {
        x: 1,
        y: 7,
        lines: ["It's RED's bed. No time to sleep — adventure awaits!"],
      },
    ],
    npcs: [],
  };
}

function buildBluesHouse(): StoryMapDef {
  const w = 11;
  const h = 9;
  const g = makeGrid(w, h, 'floor_wood');
  fillRect(g, 0, 0, w, 2, 'wall_in');
  fillRect(g, 0, 0, 1, h, 'wall_in');
  fillRect(g, w - 1, 0, 1, h, 'wall_in');
  fillRect(g, 0, h - 1, w, 1, 'wall_in');

  g[1][2] = 'bookshelf';
  g[1][3] = 'bookshelf';
  g[1][8] = 'bookshelf';
  fillRect(g, 4, 4, 2, 2, 'table');
  g[4][5] = 'map_table';
  g[7][1] = 'plant';
  g[7][9] = 'plant';

  g[8][4] = 'rug_exit';
  g[8][5] = 'rug_exit';

  return {
    id: 'blues_house',
    title: "BLUE'S HOUSE",
    width: w,
    height: h,
    isOutdoor: false,
    tiles: g,
    warps: [
      { x: 4, y: 8, toMap: 'pallet_town', toX: 16, toY: 7, facing: 'down' },
      { x: 5, y: 8, toMap: 'pallet_town', toX: 16, toY: 7, facing: 'down' },
    ],
    interactables: [
      {
        x: 5,
        y: 4,
        lines: [
          "It's a big TOWN MAP of the KANTO region!",
          'PALLET TOWN sits right at the southwest coast.',
        ],
      },
    ],
    npcs: [
      {
        id: 'daisy',
        name: 'DAISY',
        x: 6,
        y: 4,
        facing: 'left',
        shirtColor: '#f59e0b',
        hairColor: '#92400e',
        lines: [
          'DAISY: Hi RED! BLUE is out at Grandpa\'s lab right now.',
          'Feel free to check out the TOWN MAP on the table!',
        ],
      },
    ],
  };
}

function buildOaksLab(): StoryMapDef {
  const w = 13;
  const h = 12;
  const g = makeGrid(w, h, 'floor_lab');
  fillRect(g, 0, 0, w, 2, 'wall_in');
  fillRect(g, 0, 0, 1, h, 'wall_in');
  fillRect(g, w - 1, 0, 1, h, 'wall_in');
  fillRect(g, 0, h - 1, w, 1, 'wall_in');

  // Research machines & PC on upper-left
  g[2][1] = 'pc';
  g[2][2] = 'machine';
  g[2][3] = 'machine';

  // Bookshelves along side walls
  fillRect(g, 1, 6, 4, 1, 'bookshelf');
  fillRect(g, 8, 6, 4, 1, 'bookshelf');

  // Oak's Table with 3 Starter Poké Balls (upper-right)
  g[3][8] = 'pokeball_table';
  g[3][9] = 'pokeball_table';
  g[3][10] = 'pokeball_table';

  g[10][1] = 'plant';
  g[10][11] = 'plant';

  // Exit mat
  g[11][5] = 'rug_exit';
  g[11][6] = 'rug_exit';
  g[11][7] = 'rug_exit';

  return {
    id: 'oaks_lab',
    title: "PROF. OAK'S LAB",
    width: w,
    height: h,
    isOutdoor: false,
    tiles: g,
    warps: [
      { x: 5, y: 11, toMap: 'pallet_town', toX: 15, toY: 15, facing: 'down' },
      { x: 6, y: 11, toMap: 'pallet_town', toX: 15, toY: 15, facing: 'down' },
      { x: 7, y: 11, toMap: 'pallet_town', toX: 15, toY: 15, facing: 'down' },
    ],
    interactables: [
      {
        x: 8,
        y: 3,
        lines: [
          'A POKé BALL sits on the table!',
          'Inside is BULBASAUR, the Grass/Poison POKéMON!',
        ],
      },
      {
        x: 9,
        y: 3,
        lines: [
          'A POKé BALL sits on the table!',
          'Inside is CHARMANDER, the Fire POKéMON!',
        ],
      },
      {
        x: 10,
        y: 3,
        lines: [
          'A POKé BALL sits on the table!',
          'Inside is SQUIRTLE, the Water POKéMON!',
        ],
      },
      {
        x: 1,
        y: 2,
        lines: [
          "PROF. OAK's PC: 'POKéMON RESEARCH LOG — 151 KANTO SPECIES CATALOGED!'",
        ],
      },
    ],
    npcs: [
      {
        id: 'prof_oak',
        name: 'PROF. OAK',
        x: 6,
        y: 3,
        facing: 'down',
        shirtColor: '#e2e8f0',
        hairColor: '#94a3b8',
        isLabCoat: true,
        lines: [
          'OAK: Welcome, RED! This is my POKéMON Research Lab.',
          'Step over to the table on my right and choose one of the 3 POKé BALLS: BULBASAUR, CHARMANDER, or SQUIRTLE!',
        ],
      },
      {
        id: 'rival_blue',
        name: 'GARY',
        x: 4,
        y: 4,
        facing: 'down',
        shirtColor: '#2563eb',
        hairColor: '#92400e',
        lines: [
          'GARY: Yo, RED! Pick your starter from Gramps\' table and then battle me!',
        ],
      },
      {
        id: 'aide_1',
        name: 'AIDE',
        x: 2,
        y: 8,
        facing: 'right',
        shirtColor: '#f8fafc',
        hairColor: '#334155',
        isLabCoat: true,
        lines: ["I study POKéMON as PROF. OAK's AIDE."],
      },
      {
        id: 'aide_2',
        name: 'AIDE',
        x: 10,
        y: 8,
        facing: 'left',
        shirtColor: '#f8fafc',
        hairColor: '#475569',
        isLabCoat: true,
        lines: [
          'PROF. OAK is the authority on POKéMON!',
          'Many POKéMON trainers hold him in high regard.',
        ],
      },
    ],
  };
}

/**
 * Builds a huge Route 1 forest labyrinth (30×46 tiles) right above Pallet Town:
 * - Impassable evergreen tree maze walls & groves
 * - Short grass (safe) & tall grass (wild Pokémon encounters) corridors
 * - 4 scenic animated lakes scattered across the labyrinth
 * - At the very top, a secluded house circled tightly by trees with an enterable door!
 */
function buildRoute1(): StoryMapDef {
  const w = 30;
  const h = 46;
  // Start with solid evergreen forest and carve guaranteed-connected labyrinth chambers!
  const g = makeGrid(w, h, 'tree');

  // 1. South Entrance Clearing (connects to Pallet Town at cols 14..15, row 45)
  fillRect(g, 11, 39, 8, 5, 'grass');
  fillRect(g, 14, 39, 2, 7, 'path'); // South exit road to Pallet Town
  fillRect(g, 11, 40, 3, 3, 'tall_grass');
  fillRect(g, 16, 40, 3, 3, 'tall_grass');

  // 2. Lower Labyrinth — West & East Wings (rows 30..40)
  // West Wing
  fillRect(g, 3, 38, 9, 2, 'grass');
  fillRect(g, 3, 31, 9, 8, 'grass');
  fillRect(g, 4, 35, 4, 3, 'water'); // Lake 1: Southwest Pond
  fillRect(g, 9, 32, 3, 6, 'tall_grass');
  fillRect(g, 3, 31, 5, 3, 'tall_grass');
  fillRect(g, 5, 34, 2, 1, 'tree'); // Maze pillar

  // East Wing
  fillRect(g, 18, 38, 9, 2, 'grass');
  fillRect(g, 18, 31, 9, 8, 'grass');
  fillRect(g, 22, 34, 4, 3, 'water'); // Lake 2: Southeast Pond
  fillRect(g, 18, 32, 3, 5, 'tall_grass');
  fillRect(g, 21, 31, 6, 2, 'tall_grass');
  fillRect(g, 20, 37, 2, 1, 'tree');

  // Horizontal Connector (rows 29..31) bridging West & East wings
  fillRect(g, 3, 29, 24, 2, 'grass');
  fillRect(g, 11, 29, 8, 2, 'tall_grass');
  fillRect(g, 14, 30, 2, 1, 'path');

  // 3. Mid-Route Labyrinth & Central Oasis Lake (rows 20..29)
  // West & East outer corridors
  fillRect(g, 3, 20, 5, 10, 'grass');
  fillRect(g, 3, 22, 4, 6, 'tall_grass');
  fillRect(g, 22, 20, 5, 10, 'grass');
  fillRect(g, 23, 22, 4, 6, 'tall_grass');

  // Central Oasis Clearing + Boardwalk around Lake 3
  fillRect(g, 10, 21, 10, 8, 'grass');
  fillRect(g, 12, 23, 6, 4, 'water'); // Lake 3: Central Oasis Lake
  fillRect(g, 8, 24, 2, 2, 'grass'); // West bridge into Oasis
  fillRect(g, 20, 24, 2, 2, 'grass'); // East bridge into Oasis
  fillRect(g, 11, 21, 8, 1, 'flower');

  // 4. Upper Labyrinth (rows 10..20)
  // West-to-Center winding maze
  fillRect(g, 3, 18, 12, 2, 'grass');
  fillRect(g, 3, 11, 10, 7, 'grass');
  fillRect(g, 5, 13, 4, 3, 'water'); // Lake 4: Northwest Forest Lake
  fillRect(g, 9, 12, 4, 5, 'tall_grass');
  fillRect(g, 3, 11, 3, 4, 'tall_grass');

  // East-to-Center winding maze
  fillRect(g, 16, 18, 11, 2, 'grass');
  fillRect(g, 17, 11, 10, 7, 'grass');
  fillRect(g, 19, 14, 3, 2, 'tree'); // Internal grove obstacle
  fillRect(g, 23, 12, 4, 6, 'tall_grass');
  fillRect(g, 17, 11, 5, 3, 'tall_grass');

  // Upper Labyrinth Bridge (rows 10..12) converging to the secluded North Forest Trail
  fillRect(g, 10, 10, 10, 2, 'grass');
  fillRect(g, 12, 10, 6, 2, 'tall_grass');

  // Narrow tree-lined forest path leading up to the secluded House!
  fillRect(g, 13, 7, 3, 4, 'path');

  // Northeast Forest Road leading north out of Route 1 into Route 2 (cols 23..24, rows 0..11)
  fillRect(g, 23, 0, 2, 12, 'path');
  fillRect(g, 22, 2, 1, 8, 'grass');
  fillRect(g, 25, 2, 1, 8, 'grass');
  g[9][22] = 'sign';

  // 5. Top Clearing: House Circled Tightly by Trees (cols 12..16, rows 3..6)
  // Clear only the exact footprint of the house + small front yard so trees wrap right around it!
  fillRect(g, 12, 7, 5, 1, 'grass');
  g[7][12] = 'flower';
  g[7][16] = 'flower';
  g[7][14] = 'path';

  fillRect(g, 12, 3, 5, 2, 'roof_red');
  fillRect(g, 12, 5, 5, 2, 'wall_house');
  g[5][13] = 'window_house';
  g[5][15] = 'window_house';
  g[6][14] = 'door';
  g[6][12] = 'mailbox';

  // Scenic Route 1 Signs
  g[41][13] = 'sign';
  g[28][14] = 'sign';

  return {
    id: 'route_1',
    title: 'ROUTE 1',
    width: w,
    height: h,
    isOutdoor: true,
    tiles: g,
    warps: [
      { x: 14, y: 45, toMap: 'pallet_town', toX: 11, toY: 1, facing: 'down' },
      { x: 15, y: 45, toMap: 'pallet_town', toX: 12, toY: 1, facing: 'down' },
      { x: 14, y: 6, toMap: 'route1_house', toX: 4, toY: 7, facing: 'up' },
      { x: 23, y: 0, toMap: 'viridian_city', toX: 11, toY: 20, facing: 'up' },
      { x: 24, y: 0, toMap: 'viridian_city', toX: 12, toY: 20, facing: 'up' },
    ],
    interactables: [
      { x: 13, y: 41, lines: ['ROUTE 1 — NORTH LABYRINTH', 'Stay on short grass to avoid wild POKéMON, or search tall grass to train!'] },
      { x: 14, y: 28, lines: ['OASIS LAKE — Rumor says a hidden cabin lies deep in the northern trees!'] },
      { x: 12, y: 6, lines: ['ROUTE 1 FOREST CABIN'] },
      { x: 22, y: 9, lines: ['NORTH: VIRIDIAN CITY → ROUTE 2 → PEWTER CITY', 'Stop by the VIRIDIAN POKé MART! The clerk has a parcel for PROF. OAK!'] },
    ],
    npcs: [
      {
        id: 'route1_scout',
        name: 'SCOUT',
        x: 15,
        y: 39,
        facing: 'left',
        shirtColor: '#16a34a',
        hairColor: '#78350f',
        lines: [
          'This forest labyrinth is huge!',
          'Short grass is safe, while tall grass hides wild PIDGEY and RATTATA.',
          'Watch out for MRS. CHARMING up ahead near the Oasis Lake — her PIDGEY and ODDISH are fierce!',
        ],
      },
      {
        id: 'trainer_route1_charming',
        name: 'MRS. CHARMING',
        x: 15,
        y: 30,
        facing: 'left',
        shirtColor: '#a16207',
        hairColor: '#ca8a04',
        lines: [
          'MRS. CHARMING: Ooh, look who wandered into ROUTE 1! Ready for a wild battle with my PIDGEY and ODDISH?',
        ],
      },
    ],
  };
}

function buildRoute1House(): StoryMapDef {
  const w = 10;
  const h = 9;
  const g = makeGrid(w, h, 'floor_wood');
  fillRect(g, 0, 0, w, 2, 'wall_in');
  fillRect(g, 0, 0, 1, h, 'wall_in');
  fillRect(g, w - 1, 0, 1, h, 'wall_in');

  g[2][1] = 'bookshelf';
  g[2][2] = 'bookshelf';
  g[2][5] = 'tv';
  g[2][7] = 'bed';
  g[2][8] = 'plant';
  fillRect(g, 4, 4, 2, 2, 'table');
  g[7][1] = 'plant';
  g[7][8] = 'plant';
  g[8][4] = 'rug_exit';
  g[8][5] = 'rug_exit';

  return {
    id: 'route1_house',
    title: 'FOREST CABIN',
    width: w,
    height: h,
    isOutdoor: false,
    tiles: g,
    warps: [
      { x: 4, y: 8, toMap: 'route_1', toX: 14, toY: 7, facing: 'down' },
      { x: 5, y: 8, toMap: 'route_1', toX: 14, toY: 7, facing: 'down' },
    ],
    interactables: [
      { x: 1, y: 2, lines: ['Field notes on Route 1 wildlife: PIDGEY and RATTATA thrive in the tall grass!'] },
      { x: 5, y: 2, lines: ['A cozy woodland cabin TV showing a POKéMON battle tournament!'] },
      { x: 7, y: 2, lines: ['A warm cabin bed for weary travelers.'] },
    ],
    npcs: [
      {
        id: 'forest_hermit',
        name: 'RANGER',
        x: 6,
        y: 5,
        facing: 'left',
        shirtColor: '#2563eb',
        hairColor: '#475569',
        lines: [
          'RANGER: Incredible! You made it all the way through the Route 1 labyrinth!',
          'Head east from the clearing to take the trail north into ROUTE 2 and PEWTER CITY!',
        ],
      },
    ],
  };
}

/**
 * Builds Route 2 (28×40 tiles) — Viridian Forest approach leading straight north into Pewter City!
 */
function buildRoute2(): StoryMapDef {
  const w = 28;
  const h = 40;
  const g = makeGrid(w, h, 'tree');

  // South entrance from Route 1 (cols 13..14, row 39)
  fillRect(g, 11, 33, 6, 6, 'grass');
  fillRect(g, 13, 33, 2, 7, 'path');
  fillRect(g, 11, 34, 2, 3, 'tall_grass');
  fillRect(g, 15, 34, 2, 3, 'tall_grass');

  // Lower Viridian Woods Maze (rows 24..33)
  fillRect(g, 3, 31, 22, 2, 'grass');
  fillRect(g, 3, 24, 8, 8, 'grass');
  fillRect(g, 4, 26, 4, 4, 'water'); // Route 2 West Lake
  fillRect(g, 9, 25, 2, 6, 'tall_grass');

  fillRect(g, 17, 24, 8, 8, 'grass');
  fillRect(g, 20, 26, 4, 3, 'water'); // Route 2 East Lake
  fillRect(g, 17, 25, 3, 5, 'tall_grass');

  // Mid Forest Clearing & Crosswalk (rows 15..24)
  fillRect(g, 3, 22, 22, 2, 'grass');
  fillRect(g, 10, 22, 8, 2, 'tall_grass');
  fillRect(g, 10, 15, 8, 7, 'grass');
  fillRect(g, 12, 17, 4, 3, 'water'); // Twin Grove Pond
  fillRect(g, 3, 15, 7, 7, 'grass');
  fillRect(g, 3, 16, 4, 5, 'tall_grass');
  fillRect(g, 18, 15, 7, 7, 'grass');
  fillRect(g, 21, 16, 4, 5, 'tall_grass');

  // Upper Approach to Pewter City (rows 0..15)
  fillRect(g, 3, 13, 22, 2, 'grass');
  fillRect(g, 6, 6, 16, 7, 'grass');
  fillRect(g, 7, 7, 4, 5, 'tall_grass');
  fillRect(g, 17, 7, 4, 5, 'tall_grass');
  fillRect(g, 12, 6, 4, 7, 'path');
  fillRect(g, 13, 0, 2, 7, 'path'); // North exit straight into Pewter City!
  fillRect(g, 11, 2, 2, 4, 'flower');
  fillRect(g, 15, 2, 2, 4, 'flower');

  g[35][12] = 'sign';
  g[4][12] = 'sign';

  return {
    id: 'route_2',
    title: 'ROUTE 2',
    width: w,
    height: h,
    isOutdoor: true,
    tiles: g,
    warps: [
      { x: 13, y: 39, toMap: 'viridian_city', toX: 11, toY: 1, facing: 'down' },
      { x: 14, y: 39, toMap: 'viridian_city', toX: 12, toY: 1, facing: 'down' },
      { x: 13, y: 0, toMap: 'viridian_forest', toX: 11, toY: 20, facing: 'up' },
      { x: 14, y: 0, toMap: 'viridian_forest', toX: 12, toY: 20, facing: 'up' },
    ],
    interactables: [
      { x: 12, y: 35, lines: ['ROUTE 2 — VIRIDIAN FOREST TRAIL', 'Wild CATERPIE, WEEDLE, PIKACHU, PIDGEY & RATTATA live here!'] },
      { x: 12, y: 4, lines: ['PEWTER CITY AHEAD!', 'Challenge BROCK at the PEWTER POKéMON GYM!'] },
    ],
    npcs: [
      {
        id: 'trainer_route2',
        name: 'ACE TRAINER ARIA',
        x: 15,
        y: 31,
        facing: 'left',
        shirtColor: '#dc2626',
        hairColor: '#1e1b4b',
        lines: [
          'ARIA: Looking for a real challenge on ROUTE 2? Talk to me anytime for a 3-on-3 battle!',
        ],
      },
      {
        id: 'route2_guide',
        name: 'CAMPER',
        x: 15,
        y: 12,
        facing: 'left',
        shirtColor: '#f59e0b',
        hairColor: '#78350f',
        lines: [
          'PEWTER CITY is just ahead!',
          'BROCK uses tough ROCK-type POKéMON like GEODUDE and ONIX. Train up in the tall grass first!',
        ],
      },
    ],
  };
}

/**
 * Builds Pewter City (26×22 tiles) — The first major city featuring:
 * - Brock's Pewter City Gym (NW, enterable!)
 * - Pewter City Pokémon Center (SE, enterable!)
 * - Town plaza, museum house, fences, flowers & NPCs
 */
function buildPewterCity(): StoryMapDef {
  const w = 26;
  const h = 22;
  const g = makeGrid(w, h, 'grass');

  // Evergreen tree borders
  fillRect(g, 0, 0, w, 2, 'tree');
  fillRect(g, 0, 0, 2, h, 'tree');
  fillRect(g, w - 2, 0, 2, h, 'tree');
  fillRect(g, 0, h - 2, w, 2, 'tree');

  // South entrance from Route 2 (cols 12..13, rows 19..21) & East Road to Cerulean City!
  fillRect(g, 12, 11, 2, 11, 'path'); // Main North-South Avenue
  fillRect(g, 5, 11, 21, 2, 'path'); // Central City Boulevard extending east to Cerulean City
  fillRect(g, 5, 16, 16, 2, 'path'); // South Plaza Street

  // BROCK'S PEWTER CITY GYM (NW: cols 5..12, rows 6..10)
  fillRect(g, 5, 6, 8, 2, 'roof_lab');
  fillRect(g, 5, 8, 8, 3, 'wall_lab');
  g[8][6] = 'window_lab';
  g[8][7] = 'window_lab';
  g[8][10] = 'window_lab';
  g[8][11] = 'window_lab';
  g[10][8] = 'door';

  // PEWTER MUSEUM / TOWN HOUSE (NE: cols 15..19, rows 4..7)
  fillRect(g, 15, 4, 5, 2, 'roof_red');
  fillRect(g, 15, 6, 5, 2, 'wall_house');
  g[6][16] = 'window_house';
  g[6][18] = 'window_house';
  g[7][17] = 'door';

  // PEWTER POKéMON CENTER (SE: cols 16..20, rows 12..15)
  fillRect(g, 16, 12, 5, 2, 'roof_red');
  fillRect(g, 16, 14, 5, 2, 'wall_house');
  g[14][17] = 'window_house';
  g[14][19] = 'window_house';
  g[15][18] = 'door';

  // City Park Pond, Flowers, Fences & Signs
  fillRect(g, 4, 14, 4, 2, 'flower');
  fillRect(g, 4, 18, 4, 2, 'water');
  fillRect(g, 15, 18, 5, 1, 'fence');
  g[10][11] = 'sign';
  g[15][15] = 'sign';
  g[18][11] = 'sign';
  g[10][22] = 'sign';

  return {
    id: 'pewter_city',
    title: 'PEWTER CITY',
    width: w,
    height: h,
    isOutdoor: true,
    tiles: g,
    warps: [
      { x: 12, y: 21, toMap: 'viridian_forest', toX: 11, toY: 1, facing: 'down' },
      { x: 13, y: 21, toMap: 'viridian_forest', toX: 12, toY: 1, facing: 'down' },
      { x: 8, y: 10, toMap: 'pewter_gym', toX: 6, toY: 10, facing: 'up' },
      { x: 18, y: 15, toMap: 'pewter_pokecenter', toX: 6, toY: 9, facing: 'up' },
      { x: 17, y: 7, toMap: 'route1_house', toX: 4, toY: 7, facing: 'up' },
      { x: 25, y: 11, toMap: 'route_3', toX: 1, toY: 10, facing: 'right' },
      { x: 25, y: 12, toMap: 'route_3', toX: 1, toY: 11, facing: 'right' },
    ],
    interactables: [
      { x: 11, y: 10, lines: ['PEWTER CITY POKéMON GYM', 'LEADER: BROCK — Rematches always welcome!'] },
      { x: 15, y: 15, lines: ['PEWTER POKéMON CENTER', 'Heal your tired POKéMON inside!'] },
      { x: 11, y: 18, lines: ['PEWTER CITY — A Stone Gray City'] },
      { x: 22, y: 10, lines: ['EAST: ROUTE 3 → MT. MOON → CERULEAN CITY', 'Home of MISTY, the Water-type GYM LEADER!'] },
    ],
    npcs: [
      {
        id: 'pewter_girl',
        name: 'LASS',
        x: 10,
        y: 13,
        facing: 'down',
        shirtColor: '#ec4899',
        hairColor: '#92400e',
        lines: [
          'Welcome to PEWTER CITY!',
          'BROCK is waiting inside the big GYM to the northwest!',
        ],
      },
      {
        id: 'pewter_guide',
        name: 'MAN',
        x: 15,
        y: 11,
        facing: 'left',
        shirtColor: '#3b82f6',
        hairColor: '#1e293b',
        lines: [
          'Have you visited the POKéMON CENTER yet?',
          'Talk to NURSE JOY across the counter inside to heal your team and set your checkpoint!',
        ],
      },
      {
        id: 'trainer_pewter_hiker',
        name: 'HIKER BRUNO',
        x: 7,
        y: 15,
        facing: 'right',
        shirtColor: '#78350f',
        hairColor: '#1e293b',
        lines: [
          'HIKER BRUNO: Bwahaha! Test your squad against my rock-solid GEODUDE and MACHOP!',
        ],
      },
      {
        id: 'trainer_pewter_camper',
        name: 'CAMPER LEO',
        x: 14,
        y: 12,
        facing: 'down',
        shirtColor: '#15803d',
        hairColor: '#92400e',
        lines: [
          'CAMPER LEO: Ready for a real PEWTER CITY warm-up before BROCK?! Let\'s battle!',
        ],
      },
    ],
  };
}

function buildPewterPokecenter(): StoryMapDef {
  const w = 14;
  const h = 11;
  const g = makeGrid(w, h, 'floor_lab');
  fillRect(g, 0, 0, w, 2, 'wall_in');
  fillRect(g, 0, 0, 1, h, 'wall_in');
  fillRect(g, w - 1, 0, 1, h, 'wall_in');

  // Main Healing Bay & Medical Machines along north wall
  g[2][1] = 'machine';
  g[2][2] = 'machine';
  g[2][4] = 'machine';
  g[2][5] = 'pokeball_table'; // Glowing Poké Ball healing bay right beside Nurse Joy!
  g[2][9] = 'machine';
  g[2][11] = 'pc';
  g[2][12] = 'bookshelf';

  // Long Nurse Counter (players can talk to Nurse Joy & Assistant right across the counter!)
  fillRect(g, 4, 3, 6, 1, 'table');

  // West Wing: Pokémon Nursery & Care Bay
  g[5][1] = 'bed';
  g[6][1] = 'bed';
  g[7][1] = 'bed';
  g[5][3] = 'plant';
  g[8][1] = 'plant';
  g[8][2] = 'pokeball_table';

  // East Wing: Trainer Lounge & Medical Diagnostics
  g[5][11] = 'tv';
  g[5][12] = 'plant';
  g[7][11] = 'table';
  g[7][12] = 'machine';
  g[9][1] = 'plant';
  g[9][12] = 'plant';

  // Exit mats
  g[10][6] = 'rug_exit';
  g[10][7] = 'rug_exit';

  return {
    id: 'pewter_pokecenter',
    title: 'PEWTER POKéMON CENTER',
    width: w,
    height: h,
    isOutdoor: false,
    tiles: g,
    warps: [
      { x: 6, y: 10, toMap: 'pewter_city', toX: 18, toY: 16, facing: 'down' },
      { x: 7, y: 10, toMap: 'pewter_city', toX: 18, toY: 16, facing: 'down' },
    ],
    interactables: [
      { x: 1, y: 2, lines: ['Medical vitals scanner — running diagnostics on recovering POKéMON!'] },
      { x: 2, y: 2, lines: ['Poké Ball regeneration chamber humming softly!'] },
      { x: 11, y: 2, lines: ['RED booted up the POKéMON Storage PC!'] },
      { x: 12, y: 2, lines: ['POKéMON Care Manuals & First-Aid Guides.'] },
      { x: 1, y: 5, lines: ['POKéMON NURSERY BED — Warm, cozy cushions for resting baby POKéMON!'] },
      { x: 1, y: 7, lines: ['POKéMON NURSERY BED — A small nest warmed by gentle healing lamps.'] },
      { x: 2, y: 8, lines: ['NURSERY INCUBATION BAY — Special Poké Balls resting safely here.'] },
      { x: 11, y: 5, lines: ['POKéMON CENTER TV: "Tip: Visiting NURSE JOY saves your respawn checkpoint!"'] },
    ],
    npcs: [
      {
        id: 'nurse_joy',
        name: 'NURSE JOY',
        x: 6,
        y: 2,
        facing: 'down',
        shirtColor: '#f472b6',
        hairColor: '#ec4899',
        lines: [
          'NURSE JOY: Welcome to the PEWTER POKéMON CENTER!',
          'We restored your POKéMON to full health, energy, and stamina — and saved your checkpoint here!',
          'We hope to see you again!',
        ],
      },
      {
        id: 'nurse_assistant',
        name: 'NURSE',
        x: 8,
        y: 2,
        facing: 'down',
        shirtColor: '#f472b6',
        hairColor: '#ec4899',
        lines: [
          'NURSE: All our healing machines are calibrated for quick recovery!',
          'Check out the POKéMON NURSERY on the west side too!',
        ],
      },
      {
        id: 'nursery_nurse',
        name: 'NURSERY CARE',
        x: 2,
        y: 6,
        facing: 'right',
        shirtColor: '#f472b6',
        hairColor: '#ec4899',
        lines: [
          'NURSERY NURSE: Welcome to the POKéMON NURSERY!',
          'Young and exhausted POKéMON rest in these warm beds until they are full of energy again!',
        ],
      },
    ],
  };
}

function buildPewterGym(): StoryMapDef {
  const w = 13;
  const h = 12;
  const g = makeGrid(w, h, 'floor_lab');
  fillRect(g, 0, 0, w, 2, 'wall_in');
  fillRect(g, 0, 0, 1, h, 'wall_in');
  fillRect(g, w - 1, 0, 1, h, 'wall_in');

  // Rock-Gym Arena Pillars & Statues
  g[3][2] = 'machine';
  g[3][10] = 'machine';
  g[6][2] = 'plant';
  g[6][10] = 'plant';
  g[9][4] = 'plant';
  g[9][8] = 'plant';
  g[11][6] = 'rug_exit';
  g[11][7] = 'rug_exit';

  return {
    id: 'pewter_gym',
    title: "BROCK'S PEWTER GYM",
    width: w,
    height: h,
    isOutdoor: false,
    tiles: g,
    warps: [
      { x: 6, y: 11, toMap: 'pewter_city', toX: 8, toY: 11, facing: 'down' },
      { x: 7, y: 11, toMap: 'pewter_city', toX: 8, toY: 11, facing: 'down' },
    ],
    interactables: [
      { x: 4, y: 9, lines: ['PEWTER CITY POKéMON GYM — LEADER: BROCK', 'CERTIFIED WINNERS: BLUE'] },
    ],
    npcs: [
      {
        id: 'gym_brock',
        name: 'BROCK',
        x: 6,
        y: 3,
        facing: 'down',
        shirtColor: '#78350f',
        hairColor: '#1e293b',
        lines: [
          "BROCK: I'm BROCK! I'm PEWTER's GYM LEADER!",
          'My rock-hard willpower is evident in my POKéMON!',
          'Show me your best! ONIX, let’s battle!',
        ],
      },
      {
        id: 'gym_guide',
        name: 'GUIDE',
        x: 9,
        y: 9,
        facing: 'left',
        shirtColor: '#2563eb',
        hairColor: '#334155',
        lines: [
          'Yo, Champ in the making!',
          'BROCK specializes in ROCK-type POKéMON. Watch out for his giant ONIX!',
        ],
      },
    ],
  };
}

function buildCeruleanCity(): StoryMapDef {
  const w = 26;
  const h = 22;
  const g = makeGrid(w, h, 'grass');

  // Evergreen tree borders
  fillRect(g, 0, 0, w, 2, 'tree');
  fillRect(g, 0, 0, 2, h, 'tree');
  fillRect(g, w - 2, 0, 2, h, 'tree');
  fillRect(g, 0, h - 2, w, 2, 'tree');

  // West-East & North-South Cerulean roads (connects Route 4, Route 24/25, Route 9/10, Route 5/6)
  fillRect(g, 0, 11, w, 2, 'path');
  fillRect(g, 12, 0, 2, h, 'path');
  fillRect(g, 11, 0, 2, 4, 'path');
  fillRect(g, 11, 18, 2, 4, 'path');
  fillRect(g, 6, 16, 14, 2, 'path');

  // MISTY'S CERULEAN CITY GYM (NW: cols 4..11, rows 5..9)
  fillRect(g, 4, 5, 8, 2, 'roof_lab');
  fillRect(g, 4, 7, 8, 3, 'wall_lab');
  g[7][5] = 'window_lab';
  g[7][6] = 'window_lab';
  g[7][9] = 'window_lab';
  g[7][10] = 'window_lab';
  g[9][7] = 'door';

  // CERULEAN WATERFRONT HOUSE (SE: cols 16..20, rows 13..16)
  fillRect(g, 16, 13, 5, 2, 'roof_red');
  fillRect(g, 16, 15, 5, 2, 'wall_house');
  g[15][17] = 'window_house';
  g[15][19] = 'window_house';
  g[16][18] = 'door';

  // Scenic Cerulean City Lakes, Flowers & Fences
  fillRect(g, 16, 4, 6, 4, 'water'); // Northeast Cerulean Lagoon
  fillRect(g, 4, 15, 4, 3, 'water'); // Southwest Reflection Pond
  fillRect(g, 15, 9, 5, 1, 'flower');
  fillRect(g, 9, 18, 2, 1, 'fence');
  fillRect(g, 14, 18, 2, 1, 'fence');
  g[10][10] = 'sign';
  g[10][3] = 'sign';

  return {
    id: 'cerulean_city',
    title: 'CERULEAN CITY',
    width: w,
    height: h,
    isOutdoor: true,
    tiles: g,
    warps: [
      { x: 0, y: 11, toMap: 'route_4', toX: 22, toY: 10, facing: 'left' },
      { x: 0, y: 12, toMap: 'route_4', toX: 22, toY: 11, facing: 'left' },
      { x: 11, y: 0, toMap: 'route_24_25', toX: 11, toY: 20, facing: 'up' },
      { x: 12, y: 0, toMap: 'route_24_25', toX: 12, toY: 20, facing: 'up' },
      { x: 13, y: 0, toMap: 'route_24_25', toX: 12, toY: 20, facing: 'up' },
      { x: 25, y: 11, toMap: 'route_9_10', toX: 1, toY: 10, facing: 'right' },
      { x: 25, y: 12, toMap: 'route_9_10', toX: 1, toY: 11, facing: 'right' },
      { x: 11, y: 21, toMap: 'route_5_6', toX: 11, toY: 1, facing: 'down' },
      { x: 12, y: 21, toMap: 'route_5_6', toX: 12, toY: 1, facing: 'down' },
      { x: 13, y: 21, toMap: 'route_5_6', toX: 12, toY: 1, facing: 'down' },
      { x: 7, y: 9, toMap: 'cerulean_gym', toX: 6, toY: 10, facing: 'up' },
      { x: 18, y: 16, toMap: 'pewter_pokecenter', toX: 6, toY: 9, facing: 'up' },
    ],
    interactables: [
      { x: 10, y: 10, lines: ['CERULEAN CITY POKéMON GYM', 'LEADER: MISTY — The Tomboyish Mermaid!'] },
      { x: 3, y: 10, lines: ['CERULEAN CITY — North: NUGGET BRIDGE & BILL • South: VERMILION • East: ROCK TUNNEL!'] },
    ],
    npcs: [
      {
        id: 'cerulean_swimmer',
        name: 'LASS',
        x: 14,
        y: 10,
        facing: 'down',
        shirtColor: '#06b6d4',
        hairColor: '#92400e',
        lines: [
          'Welcome to CERULEAN CITY!',
          'MISTY is waiting inside the CERULEAN GYM just to the west — her STARYU, PSYDUCK, and HORSEA are super fast!',
          'Head north across NUGGET BRIDGE to meet BILL and get an S.S. TICKET!',
        ],
      },
      {
        id: 'mart_cerulean',
        name: 'Mart Clerk',
        x: 20,
        y: 10,
        facing: 'down',
        shirtColor: '#2563eb',
        hairColor: '#1e293b',
        lines: ['CLERK: Welcome to the CERULEAN POKé MART!'],
      },
      {
        id: 'trainer_cerulean_swimmer',
        name: 'SWIMMER MARINA',
        x: 7,
        y: 13,
        facing: 'right',
        shirtColor: '#0284c7',
        hairColor: '#f59e0b',
        lines: [
          'SWIMMER MARINA: Think you can handle CERULEAN CITY\'s waves?! Battle my Water team!',
        ],
      },
      {
        id: 'trainer_cerulean_psychic',
        name: 'PSYCHIC LUNA',
        x: 14,
        y: 14,
        facing: 'left',
        shirtColor: '#7e22ce',
        hairColor: '#1e293b',
        lines: [
          'PSYCHIC LUNA: I foresaw our clash in CERULEAN CITY! Let\'s test your mind and team!',
        ],
      },
    ],
  };
}

function buildCeruleanGym(): StoryMapDef {
  const w = 13;
  const h = 12;
  const g = makeGrid(w, h, 'floor_lab');
  fillRect(g, 0, 0, w, 2, 'wall_in');
  fillRect(g, 0, 0, 1, h, 'wall_in');
  fillRect(g, w - 1, 0, 1, h, 'wall_in');

  // Indoor Swimming Pools flanking the central walkway!
  fillRect(g, 1, 3, 3, 6, 'water');
  fillRect(g, 9, 3, 3, 6, 'water');
  g[9][4] = 'plant';
  g[9][8] = 'plant';
  g[11][6] = 'rug_exit';
  g[11][7] = 'rug_exit';

  return {
    id: 'cerulean_gym',
    title: "MISTY'S CERULEAN GYM",
    width: w,
    height: h,
    isOutdoor: false,
    tiles: g,
    warps: [
      { x: 6, y: 11, toMap: 'cerulean_city', toX: 7, toY: 10, facing: 'down' },
      { x: 7, y: 11, toMap: 'cerulean_city', toX: 7, toY: 10, facing: 'down' },
    ],
    interactables: [
      { x: 4, y: 9, lines: ['CERULEAN CITY POKéMON GYM — LEADER: MISTY', 'REWARD: CASCADE BADGE'] },
    ],
    npcs: [
      {
        id: 'gym_misty',
        name: 'MISTY',
        x: 6,
        y: 3,
        facing: 'down',
        shirtColor: '#facc15',
        hairColor: '#ea580c',
        lines: [
          "MISTY: Hi, you're a new face! Ready to make a splash against my all-out Water-type offense?!",
        ],
      },
      {
        id: 'cerulean_gym_guide',
        name: 'GUIDE',
        x: 8,
        y: 10,
        facing: 'left',
        shirtColor: '#0284c7',
        hairColor: '#334155',
        lines: [
          'Yo, Champ in the making!',
          'MISTY specializes in WATER-type POKéMON: STARYU, PSYDUCK, and HORSEA!',
        ],
      },
    ],
  };
}

export const STORY_MAPS: Record<StoryMapId, StoryMapDef> = {
  ...buildKantoExpansionMaps(),
  pallet_town: buildPalletTown(),
  route_1: buildRoute1(),
  route1_house: buildRoute1House(),
  route_2: buildRoute2(),
  pewter_city: buildPewterCity(),
  pewter_pokecenter: buildPewterPokecenter(),
  pewter_gym: buildPewterGym(),
  cerulean_city: buildCeruleanCity(),
  cerulean_gym: buildCeruleanGym(),
  reds_house_1f: buildRedsHouse1F(),
  reds_house_2f: buildRedsHouse2F(),
  blues_house: buildBluesHouse(),
  oaks_lab: buildOaksLab(),
};
