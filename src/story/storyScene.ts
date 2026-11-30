import { AudioManager } from '../engine/audio';
import { InputManager } from '../engine/input';
import {
  isTileSolid,
  STORY_MAPS,
  StoryMapDef,
  StoryMapId,
  TileKind,
  WarpDef,
} from './palletTownMaps';

const TILE = 32;
const PLAYER_SPEED = 196; // Crisp GBA Running Shoes walking speed (px/sec)
const WILD_GRASS_CHANCE_PER_STEP = 0.10; // 10% chance per tall-grass tile step

const STORY_SPRITE_IDS = [
  'tile_grass',
  'tile_path',
  'tile_tree',
  'tile_water',
  'tile_floor_wood',
  'tile_floor_lab',
  'tile_wall_in',
  'bldg_house',
  'bldg_lab',
  'prop_tall_grass',
  'prop_flower',
  'prop_fence',
  'prop_sign',
  'prop_mailbox',
  'prop_rug_exit',
  'prop_stairs',
  'prop_plant',
  'prop_table',
  'prop_bed',
  'prop_pc',
  'prop_tv',
  'prop_bookshelf',
  'prop_pokeball_table',
  'prop_nes',
  'prop_map_table',
  'prop_machine',
  'npc_red',
  'npc_red_run',
  'npc_oak',
  'npc_blue',
  'npc_mom',
  'npc_daisy',
  'npc_aide',
  'npc_nurse',
  'npc_trainer_female',
] as const;

const storySpriteCache = new Map<string, HTMLImageElement | 'loading' | 'missing'>();

function getStorySprite(id: string): HTMLImageElement | null {
  const cached = storySpriteCache.get(id);
  if (cached instanceof HTMLImageElement) return cached;
  if (cached === 'loading' || cached === 'missing') return null;

  storySpriteCache.set(id, 'loading');
  const img = new Image();
  img.onload = () => storySpriteCache.set(id, img);
  img.onerror = () => storySpriteCache.set(id, 'missing');

  const embedded = (window as unknown as { __EMBEDDED_SPRITES__?: Record<string, string> })
    .__EMBEDDED_SPRITES__?.[id];
  img.src = embedded ? `data:image/png;base64,${embedded}` : `./sprites/${id}.png`;
  return null;
}

const PROP_SPRITE_MAP: Partial<Record<TileKind, string>> = {
  tree: 'tile_tree',
  fence: 'prop_fence',
  sign: 'prop_sign',
  mailbox: 'prop_mailbox',
  plant: 'prop_plant',
  table: 'prop_table',
  bed: 'prop_bed',
  pc: 'prop_pc',
  tv: 'prop_tv',
  bookshelf: 'prop_bookshelf',
  pokeball_table: 'prop_pokeball_table',
  nes: 'prop_nes',
  map_table: 'prop_map_table',
  machine: 'prop_machine',
};

export class StoryScene {
  private mapId: StoryMapId = 'pallet_town';
  private px = 5 * TILE + TILE / 2;
  private py = 7 * TILE + TILE / 2;
  private lastStepTx = 5;
  private lastStepTy = 7;
  private facing: 'up' | 'down' | 'left' | 'right' = 'down';
  private walkAnim = 0;
  private isMoving = false;
  private worldTime = 0;

  // Dialog state
  private dialogLines: string[] = [];
  private dialogIndex = 0;

  // Quick GBA black fade warp transition
  private pendingWarp: WarpDef | null = null;
  private fadeAlpha = 0;
  private fadeDir: 'none' | 'out' | 'in' = 'none';
  private warpCooldown = 0;
  private lastCamX = 0;
  private lastCamY = 0;

  private menuOpen = false;
  private onMenuToggle?: (open: boolean) => void;
  private onWildEncounter?: (speciesId: string, level: number, isGymBattle?: boolean) => void;
  private onGymChallenge?: (
    leaderInfo: {
      leaderName: string;
      leaderSpriteId: string;
      badgeName?: string;
      isGym: boolean;
      voiceGroup?: 'brock' | 'trainer_female';
      victoryLines: string[];
    },
    roster: Array<{ speciesId: string; level: number }>,
    randomTeamCount?: number,
  ) => void;
  private hasBadgeCheck?: (badgeName: string) => boolean;
  private onHealParty?: () => void;

  constructor(
    private readonly input: InputManager,
    private readonly audio: AudioManager,
  ) {
    for (const id of STORY_SPRITE_IDS) getStorySprite(id);
    this.syncMusic();
  }

  public setHealPartyListener(cb: () => void): void {
    this.onHealParty = cb;
  }

  public setBadgeChecker(cb: (badgeName: string) => boolean): void {
    this.hasBadgeCheck = cb;
  }

  public setGymChallengeListener(
    cb: (
      leaderInfo: {
        leaderName: string;
        leaderSpriteId: string;
        badgeName?: string;
        isGym: boolean;
        voiceGroup?: 'brock' | 'trainer_female';
        victoryLines: string[];
      },
      roster: Array<{ speciesId: string; level: number }>,
      randomTeamCount?: number,
    ) => void,
  ): void {
    this.onGymChallenge = cb;
  }

  public syncMusic(): void {
    this.audio.setMusicDuck(false);
    if (
      this.mapId === 'pewter_city' ||
      this.mapId === 'pewter_pokecenter' ||
      this.mapId === 'pewter_gym'
    ) {
      this.audio.playMusic('bgm_pewter_city', 0.22);
    } else if (
      this.mapId === 'route_1' ||
      this.mapId === 'route1_house' ||
      this.mapId === 'route_2'
    ) {
      this.audio.playMusic('bgm_route', 0.22);
    } else {
      this.audio.playMusic('bgm_pallet_town', 0.22);
    }
  }

  public setMenuToggleListener(cb: (open: boolean) => void): void {
    this.onMenuToggle = cb;
  }

  public setWildEncounterListener(
    cb: (speciesId: string, level: number, isGymBattle?: boolean) => void,
  ): void {
    this.onWildEncounter = cb;
  }

  public closeMenu(): void {
    if (!this.menuOpen) return;
    this.menuOpen = false;
    this.onMenuToggle?.(false);
  }

  public isMenuOpen(): boolean {
    return this.menuOpen;
  }

  public resetToPalletTown(): void {
    this.mapId = 'pallet_town';
    this.px = 5 * TILE + TILE / 2;
    this.py = 7 * TILE + TILE / 2;
    this.lastStepTx = 5;
    this.lastStepTy = 7;
    this.facing = 'down';
    this.dialogLines = [
      'Welcome to PALLET TOWN!',
      'Explore the houses, visit PROF. OAK\'S LAB, or walk into the tall grass up north to battle wild POKéMON!',
    ];
    this.dialogIndex = 0;
    this.pendingWarp = null;
    this.fadeAlpha = 0;
    this.fadeDir = 'none';
    this.syncMusic();
  }

  private lastSafePoint: { mapId: StoryMapId; x: number; y: number; label: string } = {
    mapId: 'pallet_town',
    x: 5,
    y: 7,
    label: 'home',
  };
  private pendingNpcBattle: { speciesId: string; level: number; isGymBattle?: boolean } | null = null;
  private pendingGymChallenge: {
    leaderInfo: {
      leaderName: string;
      leaderSpriteId: string;
      badgeName?: string;
      isGym: boolean;
      voiceGroup?: 'brock' | 'trainer_female';
      victoryLines: string[];
    };
    roster: Array<{ speciesId: string; level: number }>;
    randomTeamCount?: number;
  } | null = null;

  public respawnAtSafePoint(revertedEvolution?: boolean): void {
    // Return to last visited Pokémon Center OR right in front of Red's House!
    this.mapId = this.lastSafePoint.mapId;
    this.px = this.lastSafePoint.x * TILE + TILE / 2;
    this.py = this.lastSafePoint.y * TILE + TILE / 2;
    this.lastStepTx = this.lastSafePoint.x;
    this.lastStepTy = this.lastSafePoint.y;
    this.facing = 'down';
    this.pendingWarp = null;
    this.pendingNpcBattle = null;
    this.pendingGymChallenge = null;
    this.fadeAlpha = 0.9;
    this.fadeDir = 'in';
    this.dialogLines = [
      `You scurried back to ${this.lastSafePoint.label} to protect your exhausted POKéMON...`,
      revertedEvolution
        ? 'All XP and evolutions gained during that battle were lost. Your team was healed!'
        : 'All XP gained during that battle was lost. Your team has been healed!',
    ];
    this.dialogIndex = 0;
    this.syncMusic();
  }

  public getCurrentMapTitle(): string {
    return STORY_MAPS[this.mapId].title;
  }

  public hasActiveDialog(): boolean {
    return this.dialogLines.length > 0;
  }

  private triggerWildGrassEncounter(): void {
    const isRoute2 = this.mapId === 'route_2';
    const wildPool = isRoute2
      ? ['pidgey', 'rattata', 'caterpie', 'weedle', 'pikachu']
      : ['pidgey', 'rattata'];
    const speciesId = wildPool[Math.floor(Math.random() * wildPool.length)];
    const level = isRoute2
      ? 4 + Math.floor(Math.random() * 4) // Lv. 4–7 on Route 2
      : 2 + Math.floor(Math.random() * 4); // Lv. 2–5 on Pallet Town / Route 1
    this.audio.play('grass_cast', 0.28);
    this.onWildEncounter?.(speciesId, level, false);
  }

  public update(dt: number): void {
    this.worldTime += dt;
    if (this.warpCooldown > 0) this.warpCooldown = Math.max(0, this.warpCooldown - dt);

    if (this.input.wasPressed('select')) {
      this.menuOpen = !this.menuOpen;
      this.onMenuToggle?.(this.menuOpen);
      return;
    }

    if (this.menuOpen) return;

    // Handle quick GBA warp fade transition
    if (this.fadeDir === 'out') {
      this.fadeAlpha = Math.min(1, this.fadeAlpha + dt * 5.2);
      if (this.fadeAlpha >= 1 && this.pendingWarp) {
        this.mapId = this.pendingWarp.toMap;
        this.px = this.pendingWarp.toX * TILE + TILE / 2;
        this.py = this.pendingWarp.toY * TILE + TILE / 2;
        this.lastStepTx = this.pendingWarp.toX;
        this.lastStepTy = this.pendingWarp.toY;
        this.facing = this.pendingWarp.facing;
        this.pendingWarp = null;
        this.fadeDir = 'in';
        this.warpCooldown = 0.4;
        this.syncMusic();
      }
      return;
    }
    if (this.fadeDir === 'in') {
      this.fadeAlpha = Math.max(0, this.fadeAlpha - dt * 5.2);
      if (this.fadeAlpha <= 0) this.fadeDir = 'none';
      return;
    }

    const interactPressed =
      this.input.wasPressed('basicAttack') ||
      this.input.wasPressed('attack') ||
      this.input.wasPressed('confirm') ||
      this.input.wasPressed('jump') ||
      (this.input.canvasTap.pending && this.dialogLines.length > 0);

    if (this.dialogLines.length > 0) {
      if (interactPressed) {
        this.audio.play('switch_pokemon', 0.16);
        this.dialogIndex += 1;
        if (this.dialogIndex >= this.dialogLines.length) {
          this.dialogLines = [];
          this.dialogIndex = 0;
          if (this.pendingGymChallenge) {
            const g = this.pendingGymChallenge;
            this.pendingGymChallenge = null;
            this.onGymChallenge?.(g.leaderInfo, g.roster, g.randomTeamCount);
          } else if (this.pendingNpcBattle) {
            const b = this.pendingNpcBattle;
            this.pendingNpcBattle = null;
            this.onWildEncounter?.(b.speciesId, b.level, b.isGymBattle);
          }
        }
      }
      return;
    }

    const map = STORY_MAPS[this.mapId];

    // Clicking / tapping directly on any rustling tall grass tile triggers an encounter!
    if (this.input.canvasTap.pending) {
      const worldX = this.input.canvasTap.x + this.lastCamX;
      const worldY = this.input.canvasTap.y + this.lastCamY;
      const tx = Math.floor(worldX / TILE);
      const ty = Math.floor(worldY / TILE);
      if (map.tiles[ty]?.[tx] === 'tall_grass') {
        this.triggerWildGrassEncounter();
        return;
      }
    }

    // Interaction check (NPCs, signs, mailboxes, TV, PC, Poké Balls, Tall Grass)
    if (interactPressed) {
      const target = this.getFacingTile();
      const curTx = Math.floor(this.px / TILE);
      const curTy = Math.floor(this.py / TILE);
      if (map.tiles[target.ty]?.[target.tx] === 'tall_grass' || map.tiles[curTy]?.[curTx] === 'tall_grass') {
        this.triggerWildGrassEncounter();
        return;
      }
      const npc = this.findInteractableNpc(map);
      if (npc) {
        npc.facing =
          this.facing === 'up'
            ? 'down'
            : this.facing === 'down'
              ? 'up'
              : this.facing === 'left'
                ? 'right'
                : 'left';
        if (npc.id === 'nurse_joy') {
          this.lastSafePoint = {
            mapId: 'pewter_city',
            x: 18,
            y: 16,
            label: 'the PEWTER POKéMON CENTER',
          };
          this.onHealParty?.();
          this.audio.play('catch_success', 0.25);
          this.openDialog(npc.lines);
          return;
        }
        if (npc.id === 'trainer_route2') {
          this.pendingGymChallenge = {
            leaderInfo: {
              leaderName: 'Ace Trainer Aria',
              leaderSpriteId: 'npc_trainer_female',
              isGym: false,
              voiceGroup: 'trainer_female',
              victoryLines: [
                'ARIA: Mmm, impressive! You really know how to handle your POKéMON, trainer.',
                'ARIA: Talk to me anytime on ROUTE 2 if you want another round!',
              ],
            },
            roster: [],
            randomTeamCount: 3,
          };
          this.openDialog([
            'ACE TRAINER ARIA: Oh, hello trainer... Care for a thrilling 3-on-3 battle right here on ROUTE 2?',
          ]);
          return;
        }
        if (npc.id === 'gym_brock') {
          if (this.hasBadgeCheck?.('Boulder Badge')) {
            this.openDialog([
              'BROCK: You already earned the BOULDER BADGE! Your bond with your POKéMON is rock-solid!',
              'There are 7 more Gym Leaders waiting across Kanto. Keep training hard, Trainer!',
            ]);
            return;
          }
          this.pendingGymChallenge = {
            leaderInfo: {
              leaderName: 'Brock',
              leaderSpriteId: 'npc_blue',
              badgeName: 'Boulder Badge',
              isGym: true,
              voiceGroup: 'brock',
              victoryLines: [
                'BROCK: I took you for granted! As proof of your victory, here is the BOULDER BADGE!',
                'You received the BOULDER BADGE! (1 / 8 INSIGNIAS)',
                'BROCK: The world is huge, Trainer. Keep pushing your POKéMON to new heights!',
              ],
            },
            roster: [
              { speciesId: 'geodude', level: 10 },
              { speciesId: 'machop', level: 12 },
              { speciesId: 'onix', level: 14 },
            ],
          };
          this.openDialog([
            'BROCK: I\'m BROCK! I\'m PEWTER\'s GYM LEADER! My rock-hard willpower is evident even in my POKéMON!',
            'BROCK: Show me your best against my GEODUDE, MACHOP, and ONIX!',
          ]);
          return;
        }
        this.openDialog(npc.lines);
        return;
      }
      const inter = map.interactables.find((it) => it.x === target.tx && it.y === target.ty);
      if (inter) {
        this.openDialog(inter.lines);
        return;
      }
    }

    // Smooth responsive walking with joystick or WASD/Arrows
    const mv = this.input.getMoveVector();
    this.isMoving = Math.hypot(mv.x, mv.y) > 0.12;
    if (this.isMoving) {
      this.walkAnim += dt * 11;
      if (Math.abs(mv.x) > Math.abs(mv.y)) {
        this.facing = mv.x > 0 ? 'right' : 'left';
      } else {
        this.facing = mv.y > 0 ? 'down' : 'up';
      }

      const nextX = this.px + mv.x * PLAYER_SPEED * dt;
      const nextY = this.py + mv.y * PLAYER_SPEED * dt;

      if (!this.isBlockedAt(map, nextX, this.py)) {
        this.px = nextX;
      }
      if (!this.isBlockedAt(map, this.px, nextY)) {
        this.py = nextY;
      }

      const tx = Math.floor(this.px / TILE);
      const ty = Math.floor(this.py / TILE);

      // Check Route 1 exit block trigger (keep player inside Pallet Town!)
      const blocked = map.blockedTriggers?.find((b) => b.x === tx && b.y === ty);
      if (blocked) {
        this.py = (ty + 1) * TILE + TILE * 0.55;
        this.facing = 'down';
        this.lastStepTx = tx;
        this.lastStepTy = ty + 1;
        this.openDialog(blocked.lines);
        return;
      }

      // 10% wild Pokémon encounter chance every time Red steps onto a new tall_grass tile!
      if (tx !== this.lastStepTx || ty !== this.lastStepTy) {
        this.lastStepTx = tx;
        this.lastStepTy = ty;
        if (map.tiles[ty]?.[tx] === 'tall_grass') {
          if (Math.random() < WILD_GRASS_CHANCE_PER_STEP) {
            this.triggerWildGrassEncounter();
            return;
          }
        }
      }

      // Check door / stair / exit mat warps
      if (this.warpCooldown <= 0) {
        const warp = map.warps.find((w) => w.x === tx && w.y === ty);
        if (warp) {
          this.audio.play('switch_pokemon', 0.2);
          this.pendingWarp = warp;
          this.fadeDir = 'out';
        }
      }
    }
  }

  private openDialog(lines: string[]): void {
    this.audio.play('switch_pokemon', 0.16);
    this.dialogLines = lines;
    this.dialogIndex = 0;
  }

  private getFacingTile(): { tx: number; ty: number } {
    const cx = Math.floor(this.px / TILE);
    const cy = Math.floor(this.py / TILE);
    if (this.facing === 'up') return { tx: cx, ty: cy - 1 };
    if (this.facing === 'down') return { tx: cx, ty: cy + 1 };
    if (this.facing === 'left') return { tx: cx - 1, ty: cy };
    return { tx: cx + 1, ty: cy };
  }

  private findInteractableNpc(map: StoryMapDef) {
    const target = this.getFacingTile();
    const direct = map.npcs.find((n) => n.x === target.tx && n.y === target.ty);
    if (direct) return direct;

    // Allow talking to Nurse Joy & receptionists directly across a counter ('table') tile!
    if (map.tiles[target.ty]?.[target.tx] === 'table') {
      const dx = this.facing === 'left' ? -1 : this.facing === 'right' ? 1 : 0;
      const dy = this.facing === 'up' ? -1 : this.facing === 'down' ? 1 : 0;
      const across = map.npcs.find((n) => n.x === target.tx + dx && n.y === target.ty + dy);
      if (across) return across;
    }
    return undefined;
  }

  private isBlockedAt(map: StoryMapDef, x: number, y: number): boolean {
    const r = 9;
    const pts = [
      { x: x - r, y: y - r },
      { x: x + r, y: y - r },
      { x: x - r, y: y + r },
      { x: x + r, y: y + r },
    ];
    for (const p of pts) {
      const tx = Math.floor(p.x / TILE);
      const ty = Math.floor(p.y / TILE);
      if (tx < 0 || ty < 0 || tx >= map.width || ty >= map.height) return true;
      const tile = map.tiles[ty][tx];
      if (isTileSolid(tile)) return true;
      if (map.npcs.some((n) => n.x === tx && n.y === ty)) return true;
    }
    return false;
  }

  public render(ctx: CanvasRenderingContext2D, width: number, height: number): void {
    const map = STORY_MAPS[this.mapId];
    const worldW = map.width * TILE;
    const worldH = map.height * TILE;

    ctx.fillStyle = map.isOutdoor ? '#14331b' : '#0f172a';
    ctx.fillRect(0, 0, width, height);

    let camX = this.px - width / 2;
    let camY = this.py - height / 2;
    if (worldW <= width) {
      camX = -(width - worldW) / 2;
    } else {
      camX = Math.max(0, Math.min(worldW - width, camX));
    }
    if (worldH <= height) {
      camY = -(height - worldH) / 2;
    } else {
      camY = Math.max(0, Math.min(worldH - height, camY));
    }

    this.lastCamX = Math.round(camX);
    this.lastCamY = Math.round(camY);

    ctx.save();
    ctx.translate(-this.lastCamX, -this.lastCamY);
    ctx.imageSmoothingEnabled = false;

    // LAYER 1: Seamless Base Ground (never cut out by props or buildings!)
    for (let row = 0; row < map.height; row++) {
      for (let col = 0; col < map.width; col++) {
        const tile = map.tiles[row][col];
        this.drawGroundLayer(ctx, map, tile, col * TILE, row * TILE);
      }
    }

    // LAYER 1B: Unified Seamless Water Bodies (one single continuous lake surface + shoreline banks!)
    if (map.isOutdoor) {
      this.drawUnifiedWaterLayer(ctx, map);
    }

    // LAYER 2: Walkable Ground Overlays (Flowers, Tall Grass, Rugs, Stairs)
    for (let row = 0; row < map.height; row++) {
      for (let col = 0; col < map.width; col++) {
        const tile = map.tiles[row][col];
        this.drawGroundOverlay(ctx, tile, col * TILE, row * TILE, col, row);
      }
    }

    // LAYER 3: Y-Sorted Transparent Objects (Buildings, Props, Trees, Signs, Mailboxes, NPCs, Red)
    // Overlapping sprites NEVER replace or erase what is behind them!
    type DepthItem = { sortY: number; draw: () => void };
    const depthItems: DepthItem[] = [];

    if (this.mapId === 'pallet_town') {
      const houseImg = getStorySprite('bldg_house');
      const labImg = getStorySprite('bldg_lab');
      if (houseImg) {
        depthItems.push({
          sortY: (3 + 4) * TILE - 4,
          draw: () => ctx.drawImage(houseImg, 3 * TILE, 3 * TILE, 5 * TILE, 4 * TILE),
        });
        depthItems.push({
          sortY: (3 + 4) * TILE - 4,
          draw: () => ctx.drawImage(houseImg, 14 * TILE, 3 * TILE, 5 * TILE, 4 * TILE),
        });
      }
      if (labImg) {
        depthItems.push({
          sortY: (10 + 5) * TILE - 4,
          draw: () => ctx.drawImage(labImg, 12 * TILE, 10 * TILE, 8 * TILE, 5 * TILE),
        });
      }
    } else if (this.mapId === 'route_1') {
      const houseImg = getStorySprite('bldg_house');
      if (houseImg) {
        depthItems.push({
          sortY: (3 + 4) * TILE - 4,
          draw: () => ctx.drawImage(houseImg, 12 * TILE, 3 * TILE, 5 * TILE, 4 * TILE),
        });
      }
    } else if (this.mapId === 'pewter_city') {
      const houseImg = getStorySprite('bldg_house');
      const labImg = getStorySprite('bldg_lab');
      if (labImg) {
        // Brock's Pewter City Gym
        depthItems.push({
          sortY: (6 + 5) * TILE - 4,
          draw: () => ctx.drawImage(labImg, 5 * TILE, 6 * TILE, 8 * TILE, 5 * TILE),
        });
      }
      if (houseImg) {
        // Pewter Museum / Town House & Pewter Pokémon Center
        depthItems.push({
          sortY: (4 + 4) * TILE - 4,
          draw: () => ctx.drawImage(houseImg, 15 * TILE, 4 * TILE, 5 * TILE, 4 * TILE),
        });
        depthItems.push({
          sortY: (12 + 4) * TILE - 4,
          draw: () => ctx.drawImage(houseImg, 16 * TILE, 12 * TILE, 5 * TILE, 4 * TILE),
        });
      }
    }

    for (let row = 0; row < map.height; row++) {
      for (let col = 0; col < map.width; col++) {
        const tile = map.tiles[row][col];
        const spriteId = PROP_SPRITE_MAP[tile];
        if (!spriteId) continue;
        const img = getStorySprite(spriteId);
        if (!img) continue;
        const x = col * TILE;
        const y = row * TILE;
        // Mailboxes & signs sit slightly in front of house bottom edges
        const frontBias = tile === 'mailbox' || tile === 'sign' ? 2 : 0;
        depthItems.push({
          sortY: (row + 1) * TILE + frontBias,
          draw: () => ctx.drawImage(img, x, y, TILE, TILE),
        });
      }
    }

    for (const npc of map.npcs) {
      depthItems.push({
        sortY: (npc.y + 1) * TILE - 2,
        draw: () => this.drawCharacterSprite(ctx, this.getNpcSpriteId(npc.id), npc.x * TILE + TILE / 2, npc.y * TILE + TILE / 2, npc.facing, false),
      });
    }

    depthItems.push({
      sortY: this.py + 12,
      draw: () => this.drawCharacterSprite(ctx, 'npc_red', this.px, this.py, this.facing, this.isMoving),
    });

    depthItems.sort((a, b) => a.sortY - b.sortY);
    for (const item of depthItems) item.draw();

    ctx.restore();

    // Top-left FireRed Location Sign Banner
    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.strokeStyle = '#60a5fa';
    ctx.lineWidth = 2;
    ctx.fillRect(14, 12, 206, 30);
    ctx.strokeRect(14, 12, 206, 30);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 12px ui-monospace, monospace';
    ctx.textAlign = 'left';
    ctx.fillText(map.title, 24, 31);
    ctx.restore();

    // Context prompt if facing an NPC (including across a counter!) or interactable
    if (this.dialogLines.length === 0) {
      const fTile = this.getFacingTile();
      const hasNpc = Boolean(this.findInteractableNpc(map));
      const hasObj = map.interactables.some((it) => it.x === fTile.tx && it.y === fTile.ty);
      if (hasNpc || hasObj) {
        ctx.save();
        ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 2;
        const bw = 178;
        ctx.fillRect((width - bw) / 2, 12, bw, 28);
        ctx.strokeRect((width - bw) / 2, 12, bw, 28);
        ctx.fillStyle = '#fde047';
        ctx.font = 'bold 11px ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.fillText(hasNpc ? 'PRESS ATK TO TALK' : 'PRESS ATK TO READ', width / 2, 30);
        ctx.restore();
      }
    }

    if (this.dialogLines.length > 0) {
      this.drawDialogBox(ctx, width, height, this.dialogLines[this.dialogIndex]);
    }

    if (this.fadeAlpha > 0.01) {
      ctx.fillStyle = `rgba(0, 0, 0, ${this.fadeAlpha})`;
      ctx.fillRect(0, 0, width, height);
    }
  }

  private drawUnifiedWaterLayer(ctx: CanvasRenderingContext2D, map: StoryMapDef): void {
    const waterImg = getStorySprite('tile_water');
    if (!waterImg) return;

    // Collect all water cells into ONE unified clipping region so lakes look like a single body of water!
    const waterCells: Array<{ col: number; row: number }> = [];
    for (let row = 0; row < map.height; row++) {
      for (let col = 0; col < map.width; col++) {
        if (map.tiles[row][col] === 'water') {
          waterCells.push({ col, row });
        }
      }
    }
    if (waterCells.length === 0) return;

    const worldW = map.width * TILE;
    const worldH = map.height * TILE;

    ctx.save();
    ctx.beginPath();
    for (const c of waterCells) {
      ctx.rect(c.col * TILE, c.row * TILE, TILE, TILE);
    }
    ctx.clip();

    // 1. Single continuous world-space repeating water texture (zero per-tile seams!)
    const pattern = ctx.createPattern(waterImg, 'repeat');
    const scrollX = (this.worldTime * 11) % TILE;
    const scrollY = (this.worldTime * 4 + Math.sin(this.worldTime * 1.2) * 2.2) % TILE;
    if (pattern) {
      ctx.save();
      ctx.translate(scrollX, scrollY);
      ctx.fillStyle = pattern;
      ctx.fillRect(-scrollX, -scrollY, worldW + TILE, worldH + TILE);
      ctx.restore();
    }

    // 2. Gentle continuous sunlit water ripples flowing smoothly across the whole lake
    const rippleShift = (this.worldTime * 18) % 64;
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.24)';
    ctx.lineWidth = 2;
    for (let ry = -32; ry < worldH + 32; ry += 22) {
      const waveOff = Math.sin(this.worldTime * 1.8 + ry * 0.08) * 6;
      ctx.beginPath();
      for (let rx = -64; rx < worldW + 64; rx += 24) {
        const px = rx + rippleShift;
        const py = ry + Math.sin((rx + this.worldTime * 24) * 0.06) * 2.5 + waveOff;
        if (rx === -64) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }

    // 3. Organic shoreline banks & soft foam ONLY on outer edges bordering land (never between water tiles!)
    const isWater = (c: number, r: number) => map.tiles[r]?.[c] === 'water';
    const foamPulse = 0.25 + 0.12 * Math.sin(this.worldTime * 2.8);

    for (const { col, row } of waterCells) {
      const x = col * TILE;
      const y = row * TILE;
      const northLand = !isWater(col, row - 1);
      const southLand = !isWater(col, row + 1);
      const westLand = !isWater(col - 1, row);
      const eastLand = !isWater(col + 1, row);

      if (northLand) {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
        ctx.fillRect(x, y, TILE, 5);
        ctx.fillStyle = `rgba(224, 242, 254, ${foamPulse})`;
        ctx.fillRect(x, y + 5, TILE, 2);
      }
      if (southLand) {
        ctx.fillStyle = 'rgba(20, 83, 45, 0.35)';
        ctx.fillRect(x, y + TILE - 4, TILE, 4);
        ctx.fillStyle = `rgba(224, 242, 254, ${foamPulse * 0.8})`;
        ctx.fillRect(x, y + TILE - 6, TILE, 2);
      }
      if (westLand) {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
        ctx.fillRect(x, y, 4, TILE);
        ctx.fillStyle = `rgba(224, 242, 254, ${foamPulse * 0.75})`;
        ctx.fillRect(x + 4, y, 2, TILE);
      }
      if (eastLand) {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
        ctx.fillRect(x + TILE - 4, y, 4, TILE);
        ctx.fillStyle = `rgba(224, 242, 254, ${foamPulse * 0.75})`;
        ctx.fillRect(x + TILE - 6, y, 2, TILE);
      }
    }

    ctx.restore();
  }

  private drawGroundLayer(
    ctx: CanvasRenderingContext2D,
    map: StoryMapDef,
    tile: TileKind,
    x: number,
    y: number,
  ): void {
    if (map.isOutdoor) {
      if (tile === 'water') {
        // Rendered as one continuous unified lake in drawUnifiedWaterLayer()!
        return;
      }

      if (tile === 'path') {
        const pathImg = getStorySprite('tile_path');
        if (pathImg) ctx.drawImage(pathImg, x, y, TILE, TILE);
        return;
      }

      const grassImg = getStorySprite('tile_grass');
      if (grassImg) ctx.drawImage(grassImg, x, y, TILE, TILE);
      return;
    }

    // Indoor base floor or wall trim (100% generated image textures!)
    if (tile === 'wall_in') {
      const wallImg = getStorySprite('tile_wall_in');
      if (wallImg) ctx.drawImage(wallImg, x, y, TILE, TILE);
      return;
    }

    const isStoneFloor =
      map.id === 'oaks_lab' || map.id === 'pewter_pokecenter' || map.id === 'pewter_gym';
    const floorId = isStoneFloor ? 'tile_floor_lab' : 'tile_floor_wood';
    const floorImg = getStorySprite(floorId);
    if (floorImg) ctx.drawImage(floorImg, x, y, TILE, TILE);
  }

  private drawGroundOverlay(
    ctx: CanvasRenderingContext2D,
    tile: TileKind,
    x: number,
    y: number,
    col: number,
    row: number,
  ): void {
    if (tile === 'flower') {
      const img = getStorySprite('prop_flower');
      if (!img) return;
      const sway = Math.sin(this.worldTime * 3.8 + col * 0.9) * 1.4;
      ctx.drawImage(img, x + sway, y, TILE, TILE);
      return;
    }

    if (tile === 'tall_grass') {
      const img = getStorySprite('prop_tall_grass');
      if (!img) return;
      const windSkew = Math.sin(this.worldTime * 3.8 + col * 0.75 + row * 0.5) * 0.1;
      const rustleSlot = Math.floor(this.worldTime / 2.8) % 6;
      const tileHash = (col * 7 + row * 13) % 6;
      const rustlePhase = (this.worldTime % 2.8) / 2.8;
      const isRustling = tileHash === rustleSlot && rustlePhase < 0.45;
      const shakeX = isRustling ? Math.sin(this.worldTime * 42) * 2.4 : 0;

      ctx.save();
      ctx.translate(x + TILE / 2 + shakeX, y + TILE);
      ctx.transform(1, 0, windSkew, 1, 0, 0);
      ctx.drawImage(img, -TILE / 2, -TILE, TILE, TILE);
      ctx.restore();
      return;
    }

    if (tile === 'rug_exit') {
      const img = getStorySprite('prop_rug_exit');
      if (img) ctx.drawImage(img, x, y, TILE, TILE);
      return;
    }

    if (tile === 'stairs_up' || tile === 'stairs_down') {
      const img = getStorySprite('prop_stairs');
      if (img) ctx.drawImage(img, x, y, TILE, TILE);
    }
  }

  private getNpcSpriteId(npcId: string): string {
    switch (npcId) {
      case 'prof_oak':
        return 'npc_oak';
      case 'rival_blue':
      case 'gym_brock':
        return 'npc_blue';
      case 'mom':
        return 'npc_mom';
      case 'nurse_joy':
      case 'nurse_assistant':
      case 'nursery_nurse':
        return 'npc_nurse';
      case 'trainer_route2':
        return 'npc_trainer_female';
      case 'daisy':
      case 'pallet_girl':
      case 'pewter_girl':
        return 'npc_daisy';
      default:
        return 'npc_aide';
    }
  }

  /**
   * Renders AI-generated 3-direction character sprites:
   * - For Red while moving: uses `npc_red_run` (96×108, 3 rows [down, up, right] × 3 running poses)
   *   cycling dynamically through [0: right-forward, 1: legs-closer, 2: left-forward, 1: legs-closer]!
   * - When stopped (or for NPCs): uses the 3-direction resting idle sheet (`96×36`: front, back, right).
   */
  private drawCharacterSprite(
    ctx: CanvasRenderingContext2D,
    spriteId: string,
    x: number,
    y: number,
    facing: 'up' | 'down' | 'left' | 'right',
    moving: boolean,
  ): void {
    const dirIdx = facing === 'down' ? 0 : facing === 'up' ? 1 : 2;
    const flipX = facing === 'left';

    if (spriteId === 'npc_red' && moving) {
      const runImg = getStorySprite('npc_red_run');
      if (runImg) {
        const strideCycle = [0, 1, 2, 1];
        const col = strideCycle[Math.floor(this.walkAnim * 0.9) % 4];
        const bob = col === 1 ? -1.5 : 0;
        ctx.save();
        ctx.translate(x, y + bob);
        if (flipX) ctx.scale(-1, 1);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(runImg, col * 32, dirIdx * 36, 32, 36, -16, -24, 32, 36);
        ctx.restore();
        return;
      }
    }

    const img = getStorySprite(spriteId);
    if (!img) return;

    // Single-frame portrait NPC sprites (e.g., Ace Trainer Aria)
    if (spriteId === 'npc_trainer_female') {
      const drawH = 42;
      const drawW = Math.round((img.width / Math.max(1, img.height)) * drawH);
      ctx.save();
      ctx.translate(x, y);
      if (flipX) ctx.scale(-1, 1);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(img, -drawW / 2, -drawH + 13, drawW, drawH);
      ctx.restore();
      return;
    }

    ctx.save();
    ctx.translate(x, y);
    if (flipX) ctx.scale(-1, 1);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, dirIdx * 32, 0, 32, 36, -16, -24, 32, 36);
    ctx.restore();
  }

  private drawDialogBox(ctx: CanvasRenderingContext2D, width: number, height: number, text: string): void {
    const bx = 20;
    const bw = width - 40;
    const bh = 88;
    const by = height - bh - 14;

    ctx.save();
    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = '#1e3a8a';
    ctx.lineWidth = 4;
    ctx.fillRect(bx, by, bw, bh);
    ctx.strokeRect(bx, by, bw, bh);
    ctx.strokeStyle = '#93c5fd';
    ctx.lineWidth = 2;
    ctx.strokeRect(bx + 4, by + 4, bw - 8, bh - 8);

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'left';
    const words = text.split(' ');
    const lines: string[] = [];
    let cur = '';
    for (const word of words) {
      const test = cur ? `${cur} ${word}` : word;
      if (ctx.measureText(test).width > bw - 48) {
        lines.push(cur);
        cur = word;
      } else {
        cur = test;
      }
    }
    if (cur) lines.push(cur);

    lines.slice(0, 3).forEach((ln, idx) => {
      ctx.fillText(ln, bx + 20, by + 30 + idx * 22);
    });

    if (Math.floor(this.worldTime * 3) % 2 === 0) {
      ctx.fillStyle = '#ef4444';
      ctx.font = 'bold 14px sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText('▼', bx + bw - 16, by + bh - 14);
    }

    ctx.restore();
  }
}
