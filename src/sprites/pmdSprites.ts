/**
 * PMDCollab / SpriteCollab 8-directional animated sprite loader & frame resolver.
 * Supports local bundled sheets under `./pmd/<dex4>/` with automatic fallback
 * to `https://raw.githubusercontent.com/PMDCollab/SpriteCollab/master/sprite/<dex4>/`
 * so all 151 Gen 1 Pokémon have real multi-frame Walk, Idle, Attack, Charge,
 * Shoot, Hurt, Hop, and Faint animations.
 *
 * Credits: PMDCollab / SpriteCollab community artists (CC BY-NC 4.0).
 */

export type FighterAnimState =
  | 'idle'
  | 'walk'
  | 'charge'
  | 'attack'
  | 'cast'
  | 'super'
  | 'hurt'
  | 'dash'
  | 'faint';

interface PmdAnimMeta {
  name: string;
  frameWidth: number;
  frameHeight: number;
  durations: number[]; // PMD ticks (1 tick = 1/60s)
  totalTicks: number;
  copyOf?: string;
}

interface PmdSheetEntry {
  img: HTMLImageElement | null;
  flash: HTMLCanvasElement | null;
  status: 'loading' | 'ready' | 'missing';
}

interface PmdPokemonPack {
  dex4: string;
  sourceBase: string;
  status: 'loading' | 'ready' | 'missing';
  anims: Map<string, PmdAnimMeta>;
  sheets: Map<string, PmdSheetEntry>;
  baseFrameHeight: number;
}

const REMOTE_BASE = 'https://raw.githubusercontent.com/PMDCollab/SpriteCollab/master/sprite';
const LOCAL_BASE = './pmd';

const packCache = new Map<number, PmdPokemonPack>();

const STATE_CANDIDATES: Record<FighterAnimState, string[]> = {
  idle: ['Idle', 'Walk'],
  walk: ['Walk', 'Idle'],
  charge: ['Charge', 'DeepBreath', 'Idle', 'Walk'],
  attack: ['Attack', 'QuickStrike', 'Strike', 'Swing', 'LeapForth', 'Hop', 'Walk'],
  cast: ['Shoot', 'Attack', 'Charge', 'SpAttack', 'Hop', 'Walk'],
  super: ['Special', 'SpAttack', 'Shoot', 'Pose', 'Charge', 'Attack', 'Walk'],
  hurt: ['Hurt', 'Pain', 'Cringe', 'Walk'],
  dash: ['Hop', 'LeapForth', 'Walk'],
  faint: ['Faint', 'Hurt', 'Sleep', 'Idle'],
};

function pad4(dexNumber: number): string {
  return String(Math.max(1, Math.floor(dexNumber))).padStart(4, '0');
}

function parseAnimDataXml(xml: string): Map<string, PmdAnimMeta> {
  const map = new Map<string, PmdAnimMeta>();
  const blocks = xml.match(/<Anim>[\s\S]*?<\/Anim>/g) ?? [];
  for (const block of blocks) {
    const name = block.match(/<Name>([^<]+)<\/Name>/)?.[1]?.trim();
    if (!name) continue;
    const copyOf = block.match(/<CopyOf>([^<]+)<\/CopyOf>/)?.[1]?.trim();
    if (copyOf) {
      map.set(name, {
        name,
        frameWidth: 0,
        frameHeight: 0,
        durations: [8],
        totalTicks: 8,
        copyOf,
      });
      continue;
    }
    const frameWidth = Number(block.match(/<FrameWidth>(\d+)<\/FrameWidth>/)?.[1] ?? 0);
    const frameHeight = Number(block.match(/<FrameHeight>(\d+)<\/FrameHeight>/)?.[1] ?? 0);
    const durMatches = [...block.matchAll(/<Duration>(\d+)<\/Duration>/g)];
    const durations = durMatches.map((m) => Math.max(1, Number(m[1])));
    if (durations.length === 0) durations.push(8);
    const totalTicks = durations.reduce((a, b) => a + b, 0);
    if (frameWidth > 0 && frameHeight > 0) {
      map.set(name, { name, frameWidth, frameHeight, durations, totalTicks });
    }
  }
  return map;
}

function resolveAnimMeta(pack: PmdPokemonPack, animName: string): PmdAnimMeta | null {
  let cur = pack.anims.get(animName);
  let depth = 0;
  while (cur?.copyOf && depth < 4) {
    cur = pack.anims.get(cur.copyOf);
    depth++;
  }
  return cur && cur.frameWidth > 0 ? cur : null;
}

function ensureSheetLoaded(pack: PmdPokemonPack, animName: string): PmdSheetEntry | null {
  const existing = pack.sheets.get(animName);
  if (existing) return existing;

  const entry: PmdSheetEntry = { img: null, flash: null, status: 'loading' };
  pack.sheets.set(animName, entry);

  const loadFrom = (base: string, allowFallback: boolean) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      entry.img = img;
      entry.status = 'ready';
    };
    img.onerror = () => {
      if (allowFallback && base !== REMOTE_BASE) {
        loadFrom(REMOTE_BASE, false);
      } else {
        entry.status = 'missing';
      }
    };
    img.src = `${base}/${pack.dex4}/${animName}-Anim.png`;
  };

  loadFrom(pack.sourceBase, pack.sourceBase === LOCAL_BASE);
  return entry;
}

function getFlashCanvas(entry: PmdSheetEntry): HTMLCanvasElement | HTMLImageElement | null {
  if (!entry.img) return null;
  if (entry.flash) return entry.flash;
  try {
    const c = document.createElement('canvas');
    c.width = entry.img.naturalWidth;
    c.height = entry.img.naturalHeight;
    const g = c.getContext('2d');
    if (!g) return entry.img;
    g.drawImage(entry.img, 0, 0);
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = 'rgba(255, 255, 255, 0.85)';
    g.fillRect(0, 0, c.width, c.height);
    entry.flash = c;
    return c;
  } catch {
    return entry.img;
  }
}

async function fetchXmlText(url: string): Promise<string | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const text = await res.text();
    return text.includes('<AnimData') ? text : null;
  } catch {
    return null;
  }
}

export function preloadPmdPokemon(dexNumber: number): void {
  if (packCache.has(dexNumber)) return;
  const dex4 = pad4(dexNumber);
  const pack: PmdPokemonPack = {
    dex4,
    sourceBase: LOCAL_BASE,
    status: 'loading',
    anims: new Map(),
    sheets: new Map(),
    baseFrameHeight: 40,
  };
  packCache.set(dexNumber, pack);

  void (async () => {
    let xml = await fetchXmlText(`${LOCAL_BASE}/${dex4}/AnimData.xml`);
    if (xml) {
      pack.sourceBase = LOCAL_BASE;
    } else {
      xml = await fetchXmlText(`${REMOTE_BASE}/${dex4}/AnimData.xml`);
      if (xml) pack.sourceBase = REMOTE_BASE;
    }
    if (!xml) {
      pack.status = 'missing';
      return;
    }

    pack.anims = parseAnimDataXml(xml);
    const refAnim = resolveAnimMeta(pack, 'Walk') ?? resolveAnimMeta(pack, 'Idle');
    if (refAnim) {
      pack.baseFrameHeight = refAnim.frameHeight;
    }
    pack.status = 'ready';

    // Eagerly warm the primary animation sheets
    const eagerNames = new Set<string>();
    for (const st of ['idle', 'walk', 'attack', 'cast', 'charge', 'hurt', 'dash'] as FighterAnimState[]) {
      for (const cand of STATE_CANDIDATES[st]) {
        const meta = resolveAnimMeta(pack, cand);
        if (meta) {
          eagerNames.add(meta.name);
          break;
        }
      }
    }
    for (const name of eagerNames) {
      ensureSheetLoaded(pack, name);
    }
  })();
}

/**
 * Maps a 2D facing vector to PMDCollab's 8-direction row index:
 * 0=S, 1=SE, 2=E, 3=NE, 4=N, 5=NW, 6=W, 7=SW
 */
export function facingToPmdDirection(facingX: number, facingY: number): number {
  const angle = Math.atan2(facingY, facingX);
  const raw = Math.round((Math.PI / 2 - angle) / (Math.PI / 4));
  return ((raw % 8) + 8) % 8;
}

export interface PmdResolvedFrame {
  image: HTMLImageElement | HTMLCanvasElement;
  sx: number;
  sy: number;
  sw: number;
  sh: number;
  baseFrameHeight: number;
}

/**
 * Resolves the exact sprite sheet frame for the requested Pokémon, animation state,
 * elapsed state time, and facing vector. Returns null if not yet loaded (caller
 * falls back seamlessly to the 3-direction static sheet).
 */
export function resolvePmdFrame(
  dexNumber: number,
  state: FighterAnimState,
  stateTime: number,
  facingX: number,
  facingY: number,
  useFlash: boolean,
): PmdResolvedFrame | null {
  if (!packCache.has(dexNumber)) {
    preloadPmdPokemon(dexNumber);
    return null;
  }
  const pack = packCache.get(dexNumber)!;
  if (pack.status !== 'ready') return null;

  const candidates = STATE_CANDIDATES[state];
  let chosenMeta: PmdAnimMeta | null = null;
  let chosenEntry: PmdSheetEntry | null = null;

  for (const cand of candidates) {
    const meta = resolveAnimMeta(pack, cand);
    if (!meta) continue;
    const entry = ensureSheetLoaded(pack, meta.name);
    if (entry && entry.status === 'ready' && entry.img) {
      chosenMeta = meta;
      chosenEntry = entry;
      break;
    }
  }

  if (!chosenMeta || !chosenEntry || !chosenEntry.img) return null;

  const img = chosenEntry.img;
  const cols = Math.max(1, Math.floor(img.naturalWidth / chosenMeta.frameWidth));
  const rows = Math.max(1, Math.floor(img.naturalHeight / chosenMeta.frameHeight));

  // Playback speed tuning per state
  const speedMult =
    state === 'dash' ? 1.8 : state === 'attack' || state === 'cast' ? 1.35 : state === 'charge' ? 1.25 : 1.0;
  const nonLooping = state === 'faint' || state === 'attack' || state === 'cast' || state === 'hurt';

  const rawTick = Math.max(0, stateTime * 60 * speedMult);
  const tick = nonLooping
    ? Math.min(chosenMeta.totalTicks - 0.001, rawTick)
    : rawTick % Math.max(1, chosenMeta.totalTicks);

  let acc = 0;
  let frameIdx = 0;
  for (let i = 0; i < chosenMeta.durations.length; i++) {
    acc += chosenMeta.durations[i];
    if (tick < acc) {
      frameIdx = i;
      break;
    }
    frameIdx = i;
  }
  frameIdx = Math.min(cols - 1, Math.max(0, frameIdx));

  const dir8 = facingToPmdDirection(facingX, facingY);
  let row = 0;
  if (rows >= 8) {
    row = dir8;
  } else if (rows === 4) {
    row = Math.floor(dir8 / 2);
  } else {
    row = Math.min(rows - 1, dir8);
  }

  const drawImg = useFlash ? getFlashCanvas(chosenEntry) ?? img : img;

  return {
    image: drawImg,
    sx: frameIdx * chosenMeta.frameWidth,
    sy: row * chosenMeta.frameHeight,
    sw: chosenMeta.frameWidth,
    sh: chosenMeta.frameHeight,
    baseFrameHeight: pack.baseFrameHeight,
  };
}
