import { ALL_SPECIES_SORTED, PokemonSpecies } from '../data/pokemon';
import { getBaseStats } from '../data/stats';
import { ARENA_LIST } from './arenas';
import { ArenaId, BattleFormat } from './types';

const STREAK_KEY = 'pokemon_arena_best_streak_v1';

function baseStatTotal(sp: PokemonSpecies): number {
  const b = getBaseStats(sp.dexNumber);
  return b.hp + b.attack + b.defense + b.spAttack + b.spDefense + b.speed;
}

export function getBestGauntletStreak(format: BattleFormat): number {
  try {
    const raw = localStorage.getItem(`${STREAK_KEY}_${format}`);
    return raw ? Math.max(0, parseInt(raw, 10) || 0) : 0;
  } catch {
    return 0;
  }
}

export function saveBestGauntletStreak(format: BattleFormat, streak: number): number {
  const prev = getBestGauntletStreak(format);
  const best = Math.max(prev, streak);
  try {
    localStorage.setItem(`${STREAK_KEY}_${format}`, String(best));
  } catch {
    // ignore storage errors
  }
  return best;
}

/**
 * Picks a balanced opponent team for a given Gauntlet round, scaling BST upward.
 */
export function pickGauntletOpponents(
  round: number,
  count: number,
  excludeIds: string[] = [],
): string[] {
  const minBst = round <= 1 ? 260 : round === 2 ? 330 : round === 3 ? 400 : round === 4 ? 460 : 500;
  const maxBst = round <= 1 ? 370 : round === 2 ? 445 : round === 3 ? 500 : round === 4 ? 545 : 700;

  const excluded = new Set(excludeIds);
  let pool = ALL_SPECIES_SORTED.filter((sp) => {
    if (excluded.has(sp.id)) return false;
    const bst = baseStatTotal(sp);
    return bst >= minBst && bst <= maxBst;
  });

  if (pool.length < count) {
    pool = ALL_SPECIES_SORTED.filter((sp) => !excluded.has(sp.id));
  }

  const chosen: string[] = [];
  const remaining = [...pool];
  for (let i = 0; i < count && remaining.length > 0; i++) {
    const idx = Math.floor(Math.random() * remaining.length);
    chosen.push(remaining[idx].id);
    remaining.splice(idx, 1);
  }
  return chosen;
}

export function pickRandomTeam(count: number, excludeIds: string[] = []): string[] {
  const excluded = new Set(excludeIds);
  const pool = ALL_SPECIES_SORTED.filter((sp) => !excluded.has(sp.id));
  const chosen: string[] = [];
  for (let i = 0; i < count && pool.length > 0; i++) {
    const idx = Math.floor(Math.random() * pool.length);
    chosen.push(pool[idx].id);
    pool.splice(idx, 1);
  }
  return chosen;
}

export function pickRandomArenaId(): ArenaId {
  return ARENA_LIST[Math.floor(Math.random() * ARENA_LIST.length)].id;
}
