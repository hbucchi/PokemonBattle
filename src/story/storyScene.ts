import { AudioManager } from '../engine/audio';
import { InputManager } from '../engine/input';
import {
  isTileSolid,
  NpcDef,
  STORY_MAPS,
  StoryMapDef,
  StoryMapId,
  TileKind,
  WarpDef,
} from './palletTownMaps';

const TILE = 32;
const PLAYER_SPEED = 128; // crisp GBA walking speed (px/sec)

const STORY_SPRITE_IDS = [
  'tile_grass',
  'tile_path',
  'tile_tree',
  'tile_water',
  'bldg_house',
  'bldg_lab',
  'npc_red',
  'npc_oak',
  'npc_blue',
  'npc_mom',
  'npc_daisy',
  'npc_aide',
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

export class StoryScene {
  private mapId: StoryMapId = 'pallet_town';
  // Start right outside Red's House in Pallet Town (classic overview!)
  private px = 5 * TILE + TILE / 2;
  private py = 7 * TILE + TILE / 2;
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
  private onWildEncounter?: (speciesId: string, level: number) => void;

  constructor(
    private readonly input: InputManager,
    private readonly audio: AudioManager,
  ) {
    for (const id of STORY_SPRITE_IDS) getStorySprite(id);
  }

  public setMenuToggleListener(cb: (open: boolean) => void): void {
    this.onMenuToggle = cb;
  }

  public setWildEncounterListener(cb: (speciesId: string, level: number) => void): void {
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
    this.facing = 'down';
    this.dialogLines = [
      'Welcome to PALLET TOWN!',
      'Explore the houses, visit PROF. OAK\'S LAB, or click the rustling tall grass to battle a wild POKéMON!',
    ];
    this.dialogIndex = 0;
    this.pendingWarp = null;
    this.fadeAlpha = 0;
    this.fadeDir = 'none';
  }

  public getCurrentMapTitle(): string {
    return STORY_MAPS[this.mapId].title;
  }

  public hasActiveDialog(): boolean {
    return this.dialogLines.length > 0;
  }

  private triggerWildGrassEncounter(): void {
    const wildPool = ['pidgey', 'rattata', 'caterpie', 'weedle', 'pikachu', 'oddish', 'nidoran-m', 'nidoran-f'];
    const speciesId = wildPool[Math.floor(Math.random() * wildPool.length)];
    this.audio.play('grass_cast', 0.28);
    this.onWildEncounter?.(speciesId, 5);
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
        this.facing = this.pendingWarp.facing;
        this.pendingWarp = null;
        this.fadeDir = 'in';
        this.warpCooldown = 0.4;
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
        }
      }
      return;
    }

    const map = STORY_MAPS[this.mapId];

    // Clicking / tapping directly on any rustling tall grass tile spawns a wild Pokémon!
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
      const npc = map.npcs.find((n) => n.x === target.tx && n.y === target.ty);
      if (npc) {
        // Turn NPC to face Red!
        npc.facing =
          this.facing === 'up'
            ? 'down'
            : this.facing === 'down'
              ? 'up'
              : this.facing === 'left'
                ? 'right'
                : 'left';
        this.openDialog(npc.lines);
        return;
      }
      const inter = map.interactables.find((it) => it.x === target.tx && it.y === target.ty);
      if (inter) {
        this.openDialog(inter.lines);
        return;
      }
    }

    // Smooth walking with joystick or WASD/Arrows
    const mv = this.input.getMoveVector();
    this.isMoving = Math.hypot(mv.x, mv.y) > 0.12;
    if (this.isMoving) {
      this.walkAnim += dt * 9;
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

      // Check Route 1 exit block trigger (keep player inside Pallet Town!)
      const tx = Math.floor(this.px / TILE);
      const ty = Math.floor(this.py / TILE);
      const blocked = map.blockedTriggers?.find((b) => b.x === tx && b.y === ty);
      if (blocked) {
        this.py = (ty + 1) * TILE + TILE * 0.55;
        this.facing = 'down';
        this.openDialog(blocked.lines);
        return;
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

    // Clear backdrop (black for interiors, deep forest green for outdoor)
    ctx.fillStyle = map.isOutdoor ? '#14331b' : '#0f172a';
    ctx.fillRect(0, 0, width, height);

    // Camera centered on Red (clamped to map or centered for small interiors)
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

    // Draw all tiles
    ctx.imageSmoothingEnabled = false;
    for (let row = 0; row < map.height; row++) {
      for (let col = 0; col < map.width; col++) {
        this.drawTile(ctx, map.tiles[row][col], col * TILE, row * TILE, col, row);
      }
    }

    // Draw crisp AI-generated FireRed buildings over their exact tile footprints in Pallet Town!
    if (this.mapId === 'pallet_town') {
      const houseImg = getStorySprite('bldg_house');
      const labImg = getStorySprite('bldg_lab');
      if (houseImg) {
        // Red's House (5×4 tiles at col 3, row 3)
        ctx.drawImage(houseImg, 3 * TILE, 3 * TILE, 5 * TILE, 4 * TILE);
        // Blue's House (5×4 tiles at col 14, row 3)
        ctx.drawImage(houseImg, 14 * TILE, 3 * TILE, 5 * TILE, 4 * TILE);
      }
      if (labImg) {
        // Prof. Oak's Research Lab (8×5 tiles at col 12, row 10)
        ctx.drawImage(labImg, 12 * TILE, 10 * TILE, 8 * TILE, 5 * TILE);
      }
      // Draw mailboxes neatly in front of Red's & Blue's houses
      this.drawTile(ctx, 'mailbox', 3 * TILE, 6 * TILE, 3, 6);
      this.drawTile(ctx, 'mailbox', 14 * TILE, 6 * TILE, 14, 6);
    }

    // Y-sort NPCs + Player Red for proper depth
    type CharDraw = { y: number; draw: () => void };
    const chars: CharDraw[] = map.npcs.map((npc) => ({
      y: npc.y * TILE + TILE / 2,
      draw: () => this.drawNpc(ctx, npc),
    }));
    chars.push({
      y: this.py,
      draw: () => this.drawPlayerRed(ctx, this.px, this.py),
    });
    chars.sort((a, b) => a.y - b.y);
    for (const c of chars) c.draw();

    ctx.restore();

    // Top-left FireRed Location Sign Banner
    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.strokeStyle = '#60a5fa';
    ctx.lineWidth = 2;
    ctx.fillRect(14, 12, 186, 30);
    ctx.strokeRect(14, 12, 186, 30);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 12px ui-monospace, monospace';
    ctx.textAlign = 'left';
    ctx.fillText(map.title, 24, 31);
    ctx.restore();

    // Context prompt if facing an NPC, interactable, or rustling tall grass
    if (this.dialogLines.length === 0) {
      const fTile = this.getFacingTile();
      const hasNpc = map.npcs.some((n) => n.x === fTile.tx && n.y === fTile.ty);
      const hasObj = map.interactables.some((it) => it.x === fTile.tx && it.y === fTile.ty);
      const hasGrass = map.tiles[fTile.ty]?.[fTile.tx] === 'tall_grass';
      if (hasNpc || hasObj || hasGrass) {
        ctx.save();
        ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
        ctx.strokeStyle = hasGrass ? '#4ade80' : '#fde047';
        ctx.lineWidth = 2;
        const bw = hasGrass ? 214 : 178;
        ctx.fillRect((width - bw) / 2, 12, bw, 28);
        ctx.strokeRect((width - bw) / 2, 12, bw, 28);
        ctx.fillStyle = hasGrass ? '#86efac' : '#fde047';
        ctx.font = 'bold 11px ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.fillText(
          hasGrass ? 'CLICK OR ATK — SEARCH GRASS!' : hasNpc ? 'PRESS ATK TO TALK' : 'PRESS ATK TO READ',
          width / 2,
          30,
        );
        ctx.restore();
      }
    }

    // Authentic FireRed Bottom Dialog Box
    if (this.dialogLines.length > 0) {
      this.drawDialogBox(ctx, width, height, this.dialogLines[this.dialogIndex]);
    }

    // Warp fade overlay
    if (this.fadeAlpha > 0.01) {
      ctx.fillStyle = `rgba(0, 0, 0, ${this.fadeAlpha})`;
      ctx.fillRect(0, 0, width, height);
    }
  }

  private drawTile(
    ctx: CanvasRenderingContext2D,
    tile: TileKind,
    x: number,
    y: number,
    col: number,
    row: number,
  ): void {
    // Base ground
    const isOutdoorTile =
      tile === 'grass' ||
      tile === 'path' ||
      tile === 'tree' ||
      tile === 'water' ||
      tile === 'flower' ||
      tile === 'fence' ||
      tile === 'sign' ||
      tile === 'mailbox' ||
      tile === 'tall_grass' ||
      tile === 'roof_red' ||
      tile === 'wall_house' ||
      tile === 'window_house' ||
      tile === 'door' ||
      tile === 'roof_lab' ||
      tile === 'wall_lab' ||
      tile === 'window_lab';

    if (isOutdoorTile) {
      const grassImg = getStorySprite('tile_grass');
      if (grassImg) {
        ctx.drawImage(grassImg, x, y, TILE, TILE);
      } else {
        ctx.fillStyle = (col + row) % 2 === 0 ? '#5fc45a' : '#56ba51';
        ctx.fillRect(x, y, TILE, TILE);
      }
    } else if (tile === 'floor_lab') {
      ctx.fillStyle = (col + row) % 2 === 0 ? '#e2e8f0' : '#cbd5e1';
      ctx.fillRect(x, y, TILE, TILE);
    } else {
      ctx.fillStyle = '#e7c697';
      ctx.fillRect(x, y, TILE, TILE);
      ctx.strokeStyle = 'rgba(146, 64, 14, 0.16)';
      ctx.lineWidth = 1;
      ctx.strokeRect(x, y, TILE, TILE / 2);
    }

    switch (tile) {
      case 'path': {
        const pathImg = getStorySprite('tile_path');
        if (pathImg) {
          ctx.drawImage(pathImg, x, y, TILE, TILE);
        } else {
          ctx.fillStyle = (col + row) % 2 === 0 ? '#e8d5a8' : '#dfc996';
          ctx.fillRect(x, y, TILE, TILE);
        }
        break;
      }

      case 'tree': {
        const treeImg = getStorySprite('tile_tree');
        if (treeImg) {
          ctx.drawImage(treeImg, x, y, TILE, TILE);
        } else {
          ctx.fillStyle = '#14532d';
          ctx.fillRect(x + 2, y + 6, TILE - 4, TILE - 6);
          ctx.fillStyle = '#15803d';
          ctx.beginPath();
          ctx.arc(x + 16, y + 14, 14, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#22c55e';
          ctx.beginPath();
          ctx.arc(x + 14, y + 10, 9, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#78350f';
          ctx.fillRect(x + 12, y + 25, 8, 7);
        }
        break;
      }

      case 'water': {
        const waterImg = getStorySprite('tile_water');
        ctx.save();
        ctx.beginPath();
        ctx.rect(x, y, TILE, TILE);
        ctx.clip();

        // Continuous world-space drift so side-by-side water tiles flow as one seamless body!
        const scrollX = (this.worldTime * 14) % TILE;
        const scrollY = (this.worldTime * 5 + Math.sin(this.worldTime * 1.4) * 2.5) % TILE;
        const ox = ((scrollX % TILE) + TILE) % TILE;
        const oy = ((scrollY % TILE) + TILE) % TILE;

        if (waterImg) {
          for (let dx = -1; dx <= 0; dx++) {
            for (let dy = -1; dy <= 0; dy++) {
              ctx.drawImage(waterImg, x + ox + dx * TILE, y + oy + dy * TILE, TILE, TILE);
            }
          }
          // Soft traveling wave sheen synchronized across neighboring columns & rows
          const waveSheen = 0.06 + 0.07 * Math.sin(this.worldTime * 2.6 - col * 0.65 - row * 0.45);
          ctx.fillStyle = `rgba(224, 242, 254, ${waveSheen})`;
          ctx.fillRect(x, y, TILE, TILE);
        } else {
          ctx.fillStyle = '#2563eb';
          ctx.fillRect(x, y, TILE, TILE);
          ctx.fillStyle = '#60a5fa';
          ctx.fillRect(x + ox - TILE, y + 8, 16, 3);
          ctx.fillRect(x + ox, y + 8, 16, 3);
          ctx.fillRect(x + ((ox + 16) % TILE) - TILE, y + 22, 16, 3);
          ctx.fillRect(x + ((ox + 16) % TILE), y + 22, 16, 3);
        }
        ctx.restore();
        break;
      }

      case 'flower': {
        const sway = Math.sin(this.worldTime * 4 + col) * 1.5;
        for (const [fx, fy, c] of [
          [8, 10, '#ef4444'],
          [22, 12, '#facc15'],
          [14, 24, '#ef4444'],
        ] as const) {
          ctx.fillStyle = c;
          ctx.beginPath();
          ctx.arc(x + fx + sway, y + fy, 4, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#fef08a';
          ctx.fillRect(x + fx + sway - 1, y + fy - 1, 2, 2);
        }
        break;
      }

      case 'tall_grass': {
        // Traveling wind wave bending tall grass tufts + periodic rustle hinting a hiding Pokémon!
        const wind = Math.sin(this.worldTime * 3.8 + col * 0.75 + row * 0.5) * 3.2;
        const rustleSlot = Math.floor(this.worldTime / 2.8) % 6;
        const tileHash = (col * 7 + row * 13) % 6;
        const rustlePhase = (this.worldTime % 2.8) / 2.8;
        const isRustling = tileHash === rustleSlot && rustlePhase < 0.45;
        const shake = isRustling ? Math.sin(this.worldTime * 42) * 3.2 : 0;

        // Back row of dark-emerald tall grass blades
        ctx.strokeStyle = '#14532d';
        ctx.lineWidth = 3.5;
        ctx.lineCap = 'round';
        for (let i = 0; i < 4; i++) {
          const bx = x + 4 + i * 8;
          ctx.beginPath();
          ctx.moveTo(bx, y + 26);
          ctx.quadraticCurveTo(bx + (wind + shake) * 0.5, y + 15, bx + wind + shake, y + 6);
          ctx.stroke();
        }

        // Front row of bright-green swaying blades
        ctx.strokeStyle = isRustling ? '#4ade80' : '#22c55e';
        ctx.lineWidth = 2.6;
        for (let i = 0; i < 4; i++) {
          const bx = x + 6 + i * 7.5;
          ctx.beginPath();
          ctx.moveTo(bx, y + 29);
          ctx.quadraticCurveTo(bx + (wind + shake) * 0.6, y + 18, bx + wind * 1.15 + shake, y + 10);
          ctx.stroke();
        }

        // Fluttering leaf motes rising when a Pokémon rustles inside the grass!
        if (isRustling) {
          const lift = (rustlePhase / 0.45) * 14;
          ctx.fillStyle = '#86efac';
          ctx.fillRect(x + 8 + Math.sin(this.worldTime * 22) * 5, y + 14 - lift, 4, 3);
          ctx.fillRect(x + 20 - Math.cos(this.worldTime * 20) * 5, y + 18 - lift * 0.8, 3, 3);
        }
        break;
      }

      case 'fence':
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(x + 2, y + 8, 6, 20);
        ctx.fillRect(x + 13, y + 8, 6, 20);
        ctx.fillRect(x + 24, y + 8, 6, 20);
        ctx.fillRect(x, y + 12, TILE, 5);
        ctx.fillRect(x, y + 21, TILE, 4);
        ctx.strokeStyle = '#94a3b8';
        ctx.strokeRect(x, y + 12, TILE, 5);
        break;

      case 'sign':
        ctx.fillStyle = '#78350f';
        ctx.fillRect(x + 13, y + 18, 6, 12);
        ctx.fillStyle = '#d97706';
        ctx.fillRect(x + 4, y + 5, 24, 16);
        ctx.strokeStyle = '#451a03';
        ctx.lineWidth = 2;
        ctx.strokeRect(x + 4, y + 5, 24, 16);
        ctx.fillStyle = '#fef3c7';
        ctx.fillRect(x + 7, y + 9, 18, 2);
        ctx.fillRect(x + 7, y + 14, 14, 2);
        break;

      case 'mailbox':
        ctx.fillStyle = '#64748b';
        ctx.fillRect(x + 13, y + 16, 6, 14);
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(x + 7, y + 7, 18, 12);
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(x + 10, y + 11, 12, 4);
        break;

      case 'roof_red':
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(x, y, TILE, TILE);
        ctx.fillStyle = '#b91c1c';
        ctx.fillRect(x, y + 14, TILE, 4);
        ctx.fillRect(x, y + 28, TILE, 4);
        break;

      case 'wall_house':
        ctx.fillStyle = '#f1f5f9';
        ctx.fillRect(x, y, TILE, TILE);
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(x, y + 26, TILE, 6);
        break;

      case 'window_house':
        ctx.fillStyle = '#f1f5f9';
        ctx.fillRect(x, y, TILE, TILE);
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(x + 5, y + 5, 22, 20);
        ctx.strokeStyle = '#1e3a8a';
        ctx.lineWidth = 2;
        ctx.strokeRect(x + 5, y + 5, 22, 20);
        ctx.fillStyle = '#e0f2fe';
        ctx.fillRect(x + 7, y + 7, 6, 6);
        break;

      case 'roof_lab':
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(x, y, TILE, TILE);
        ctx.fillStyle = '#64748b';
        ctx.fillRect(x, y + 15, TILE, 3);
        ctx.fillRect(x, y + 28, TILE, 4);
        break;

      case 'wall_lab':
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(x, y, TILE, TILE);
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(x, y + 27, TILE, 5);
        break;

      case 'window_lab':
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(x, y, TILE, TILE);
        ctx.fillStyle = '#0ea5e9';
        ctx.fillRect(x + 3, y + 6, 26, 18);
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 2;
        ctx.strokeRect(x + 3, y + 6, 26, 18);
        break;

      case 'door':
        ctx.fillStyle = '#f1f5f9';
        ctx.fillRect(x, y, TILE, TILE);
        ctx.fillStyle = '#78350f';
        ctx.fillRect(x + 5, y + 2, 22, 30);
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.arc(x + 22, y + 18, 2.5, 0, Math.PI * 2);
        ctx.fill();
        break;

      case 'wall_in':
        ctx.fillStyle = '#334155';
        ctx.fillRect(x, y, TILE, TILE);
        ctx.fillStyle = '#475569';
        ctx.fillRect(x, y + 22, TILE, 10);
        break;

      case 'rug_exit':
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(x + 2, y + 6, TILE - 4, TILE - 8);
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 2;
        ctx.strokeRect(x + 4, y + 8, TILE - 8, TILE - 12);
        break;

      case 'stairs_up':
      case 'stairs_down':
        ctx.fillStyle = '#78350f';
        ctx.fillRect(x + 2, y + 2, TILE - 4, TILE - 4);
        ctx.fillStyle = '#b45309';
        for (let s = 0; s < 4; s++) {
          ctx.fillRect(x + 4, y + 4 + s * 6, TILE - 8, 4);
        }
        break;

      case 'table':
      case 'map_table':
      case 'pokeball_table':
        ctx.fillStyle = '#b45309';
        ctx.fillRect(x + 1, y + 2, TILE - 2, TILE - 4);
        ctx.strokeStyle = '#78350f';
        ctx.lineWidth = 2;
        ctx.strokeRect(x + 1, y + 2, TILE - 2, TILE - 4);
        if (tile === 'map_table') {
          ctx.fillStyle = '#86efac';
          ctx.fillRect(x + 6, y + 6, 20, 18);
          ctx.fillStyle = '#38bdf8';
          ctx.fillRect(x + 6, y + 18, 12, 6);
        } else if (tile === 'pokeball_table') {
          // Iconic starter Poké Ball sitting on Oak's lab table!
          ctx.fillStyle = '#ef4444';
          ctx.beginPath();
          ctx.arc(x + 16, y + 14, 7, Math.PI, 0);
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(x + 16, y + 14, 7, 0, Math.PI);
          ctx.fill();
          ctx.strokeStyle = '#0f172a';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(x + 16, y + 14, 7, 0, Math.PI * 2);
          ctx.moveTo(x + 9, y + 14);
          ctx.lineTo(x + 23, y + 14);
          ctx.stroke();
        }
        break;

      case 'bed':
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(x + 3, y + 2, TILE - 6, TILE - 4);
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(x + 5, y + 4, TILE - 10, 10);
        break;

      case 'pc':
      case 'machine':
        ctx.fillStyle = '#475569';
        ctx.fillRect(x + 3, y + 2, TILE - 6, TILE - 4);
        ctx.fillStyle = tile === 'pc' ? '#38bdf8' : '#22c55e';
        ctx.fillRect(x + 6, y + 6, TILE - 12, 12);
        break;

      case 'tv':
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(x + 3, y + 4, TILE - 6, TILE - 6);
        ctx.fillStyle = '#60a5fa';
        ctx.fillRect(x + 6, y + 7, TILE - 12, 13);
        break;

      case 'nes':
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(x + 7, y + 9, 18, 14);
        ctx.fillStyle = '#7c3aed';
        ctx.fillRect(x + 11, y + 13, 10, 5);
        break;

      case 'bookshelf':
        ctx.fillStyle = '#78350f';
        ctx.fillRect(x + 2, y + 2, TILE - 4, TILE - 4);
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(x + 5, y + 6, 5, 8);
        ctx.fillStyle = '#3b82f6';
        ctx.fillRect(x + 11, y + 6, 5, 8);
        ctx.fillStyle = '#22c55e';
        ctx.fillRect(x + 17, y + 6, 5, 8);
        ctx.fillStyle = '#facc15';
        ctx.fillRect(x + 5, y + 18, 8, 8);
        ctx.fillStyle = '#a855f7';
        ctx.fillRect(x + 15, y + 18, 9, 8);
        break;

      case 'plant':
        ctx.fillStyle = '#b45309';
        ctx.fillRect(x + 9, y + 18, 14, 11);
        ctx.fillStyle = '#16a34a';
        ctx.beginPath();
        ctx.arc(x + 16, y + 13, 10, 0, Math.PI * 2);
        ctx.fill();
        break;
    }
  }

  private drawPlayerRed(ctx: CanvasRenderingContext2D, x: number, y: number): void {
    const bob = this.isMoving ? Math.abs(Math.sin(this.walkAnim)) * -3.5 : 0;
    const tilt = this.isMoving ? Math.sin(this.walkAnim) * 0.08 : 0;

    ctx.save();
    ctx.translate(x, y);

    // Ground shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.beginPath();
    ctx.ellipse(0, 11, 10, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();

    const redImg = getStorySprite('npc_red');
    if (redImg) {
      ctx.save();
      ctx.translate(0, bob);
      ctx.rotate(tilt);
      if (this.facing === 'left') ctx.scale(-1, 1);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(redImg, -16, -24, 32, 36);
      ctx.restore();
      ctx.restore();
      return;
    }

    const stride = this.isMoving ? Math.sin(this.walkAnim) * 3 : 0;
    ctx.fillStyle = '#1d4ed8';
    ctx.fillRect(-6, 2 + stride * 0.5, 5, 9);
    ctx.fillRect(1, 2 - stride * 0.5, 5, 9);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(-8, -7 + bob, 16, 11);
    ctx.fillStyle = '#fed7aa';
    ctx.beginPath();
    ctx.arc(0, -13 + bob, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private getNpcSpriteId(npcId: string): string {
    switch (npcId) {
      case 'prof_oak':
        return 'npc_oak';
      case 'rival_blue':
        return 'npc_blue';
      case 'mom':
        return 'npc_mom';
      case 'daisy':
      case 'pallet_girl':
        return 'npc_daisy';
      default:
        return 'npc_aide';
    }
  }

  private drawNpc(ctx: CanvasRenderingContext2D, npc: NpcDef): void {
    const x = npc.x * TILE + TILE / 2;
    const y = npc.y * TILE + TILE / 2;

    ctx.save();
    ctx.translate(x, y);

    ctx.fillStyle = 'rgba(0, 0, 0, 0.26)';
    ctx.beginPath();
    ctx.ellipse(0, 11, 10, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();

    const img = getStorySprite(this.getNpcSpriteId(npc.id));
    if (img) {
      ctx.save();
      if (npc.facing === 'left') ctx.scale(-1, 1);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(img, -16, -24, 32, 36);
      ctx.restore();
      ctx.restore();
      return;
    }

    // Fallback geometric sprite
    ctx.fillStyle = '#334155';
    ctx.fillRect(-6, 2, 5, 9);
    ctx.fillRect(1, 2, 5, 9);
    ctx.fillStyle = npc.shirtColor;
    ctx.fillRect(-8, -7, 16, npc.isLabCoat ? 14 : 11);
    ctx.fillStyle = '#fed7aa';
    ctx.beginPath();
    ctx.arc(0, -13, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = npc.hairColor;
    ctx.beginPath();
    ctx.arc(0, -15, 8.2, Math.PI, 0);
    ctx.fill();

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

    // Word-wrap text neatly inside FireRed dialog box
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

    // Blinking red FireRed continue arrow
    if (Math.floor(this.worldTime * 3) % 2 === 0) {
      ctx.fillStyle = '#ef4444';
      ctx.font = 'bold 14px sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText('▼', bx + bw - 16, by + bh - 14);
    }

    ctx.restore();
  }
}
