import { ALL_SPECIES_SORTED, POKEMON_SPECIES, PokemonSpecies } from './pokemon';

export interface EvolutionRule {
  evolvesTo: string;
  level: number;
}

/**
 * Official Gen 1 evolution levels (stone/trade evolutions mapped to balanced
 * Kanto level equivalents so every Pokémon evolves naturally in Arena mode).
 */
export const EVOLUTIONS: Record<string, EvolutionRule> = {
  bulbasaur: { evolvesTo: 'ivysaur', level: 16 },
  ivysaur: { evolvesTo: 'venusaur', level: 32 },
  charmander: { evolvesTo: 'charmeleon', level: 16 },
  charmeleon: { evolvesTo: 'charizard', level: 36 },
  squirtle: { evolvesTo: 'wartortle', level: 16 },
  wartortle: { evolvesTo: 'blastoise', level: 36 },
  caterpie: { evolvesTo: 'metapod', level: 7 },
  metapod: { evolvesTo: 'butterfree', level: 10 },
  weedle: { evolvesTo: 'kakuna', level: 7 },
  kakuna: { evolvesTo: 'beedrill', level: 10 },
  pidgey: { evolvesTo: 'pidgeotto', level: 18 },
  pidgeotto: { evolvesTo: 'pidgeot', level: 36 },
  rattata: { evolvesTo: 'raticate', level: 20 },
  spearow: { evolvesTo: 'fearow', level: 20 },
  ekans: { evolvesTo: 'arbok', level: 22 },
  pikachu: { evolvesTo: 'raichu', level: 26 },
  sandshrew: { evolvesTo: 'sandslash', level: 22 },
  'nidoran-f': { evolvesTo: 'nidorina', level: 16 },
  nidorina: { evolvesTo: 'nidoqueen', level: 34 },
  'nidoran-m': { evolvesTo: 'nidorino', level: 16 },
  nidorino: { evolvesTo: 'nidoking', level: 34 },
  clefairy: { evolvesTo: 'clefable', level: 28 },
  vulpix: { evolvesTo: 'ninetales', level: 28 },
  jigglypuff: { evolvesTo: 'wigglytuff', level: 28 },
  zubat: { evolvesTo: 'golbat', level: 22 },
  oddish: { evolvesTo: 'gloom', level: 21 },
  gloom: { evolvesTo: 'vileplume', level: 34 },
  paras: { evolvesTo: 'parasect', level: 24 },
  venonat: { evolvesTo: 'venomoth', level: 31 },
  diglett: { evolvesTo: 'dugtrio', level: 26 },
  meowth: { evolvesTo: 'persian', level: 28 },
  psyduck: { evolvesTo: 'golduck', level: 33 },
  mankey: { evolvesTo: 'primeape', level: 28 },
  growlithe: { evolvesTo: 'arcanine', level: 32 },
  poliwag: { evolvesTo: 'poliwhirl', level: 25 },
  poliwhirl: { evolvesTo: 'poliwrath', level: 38 },
  abra: { evolvesTo: 'kadabra', level: 16 },
  kadabra: { evolvesTo: 'alakazam', level: 36 },
  machop: { evolvesTo: 'machoke', level: 28 },
  machoke: { evolvesTo: 'machamp', level: 40 },
  bellsprout: { evolvesTo: 'weepinbell', level: 21 },
  weepinbell: { evolvesTo: 'victreebel', level: 34 },
  tentacool: { evolvesTo: 'tentacruel', level: 30 },
  geodude: { evolvesTo: 'graveler', level: 25 },
  graveler: { evolvesTo: 'golem', level: 38 },
  ponyta: { evolvesTo: 'rapidash', level: 40 },
  slowpoke: { evolvesTo: 'slowbro', level: 37 },
  magnemite: { evolvesTo: 'magneton', level: 30 },
  doduo: { evolvesTo: 'dodrio', level: 31 },
  seel: { evolvesTo: 'dewgong', level: 34 },
  grimer: { evolvesTo: 'muk', level: 38 },
  shellder: { evolvesTo: 'cloyster', level: 30 },
  gastly: { evolvesTo: 'haunter', level: 25 },
  haunter: { evolvesTo: 'gengar', level: 38 },
  drowzee: { evolvesTo: 'hypno', level: 26 },
  krabby: { evolvesTo: 'kingler', level: 28 },
  voltorb: { evolvesTo: 'electrode', level: 30 },
  exeggcute: { evolvesTo: 'exeggutor', level: 32 },
  cubone: { evolvesTo: 'marowak', level: 28 },
  koffing: { evolvesTo: 'weezing', level: 35 },
  rhyhorn: { evolvesTo: 'rhydon', level: 42 },
  horsea: { evolvesTo: 'seadra', level: 32 },
  goldeen: { evolvesTo: 'seaking', level: 33 },
  staryu: { evolvesTo: 'starmie', level: 30 },
  magikarp: { evolvesTo: 'gyarados', level: 20 },
  eevee: { evolvesTo: 'jolteon', level: 26 },
  omanyte: { evolvesTo: 'omastar', level: 40 },
  kabuto: { evolvesTo: 'kabutops', level: 40 },
  dratini: { evolvesTo: 'dragonair', level: 30 },
  dragonair: { evolvesTo: 'dragonite', level: 55 },
};

// Rare / Legendary Pokémon that only appear once player reaches Lv 40+
export const RARE_LV40_IDS = new Set([
  'chansey',
  'kangaskhan',
  'scyther',
  'jynx',
  'electabuzz',
  'magmar',
  'pinsir',
  'tauros',
  'lapras',
  'porygon',
  'aerodactyl',
  'snorlax',
  'articuno',
  'zapdos',
  'moltres',
  'hitmonlee',
  'hitmonchan',
  'mr-mime',
]);

// Mythical / Ultimate Legendaries that arrive at Lv 50 once player reaches Lv 40+
export const MYTHICAL_LV50_IDS = new Set(['mewtwo', 'mew']);

// Precompute minimum level for every evolved Pokémon
const MIN_LEVEL_MAP = new Map<string, number>();
for (const rule of Object.values(EVOLUTIONS)) {
  MIN_LEVEL_MAP.set(rule.evolvesTo, rule.level);
}
// Eeveelutions
MIN_LEVEL_MAP.set('vaporeon', 26);
MIN_LEVEL_MAP.set('jolteon', 26);
MIN_LEVEL_MAP.set('flareon', 26);

export function getMinSpawnLevel(speciesId: string): number {
  if (MYTHICAL_LV50_IDS.has(speciesId)) return 50;
  if (RARE_LV40_IDS.has(speciesId)) return 40;
  return MIN_LEVEL_MAP.get(speciesId) ?? 1;
}

export function getMaxSpawnLevel(speciesId: string): number {
  const evo = EVOLUTIONS[speciesId];
  return evo ? evo.level - 1 : 100;
}

/**
 * Valid Lv 1 starter/base-stage Pokémon for the player's initial 3-Pokémon draft
 * (excludes evolved forms and Rare/Legendary Pokémon).
 */
export function getLv1DraftableSpecies(): PokemonSpecies[] {
  return ALL_SPECIES_SORTED.filter((sp) => getMinSpawnLevel(sp.id) === 1);
}

/**
 * Checks if a Pokémon should evolve at its current level and returns the target species.
 */
export function checkEvolution(speciesId: string, level: number): PokemonSpecies | null {
  const rule = EVOLUTIONS[speciesId];
  if (rule && level >= rule.level) {
    return POKEMON_SPECIES[rule.evolvesTo] ?? null;
  }
  return null;
}

export interface RandomEncounter {
  species: PokemonSpecies;
  level: number;
  isRare: boolean;
  arenaTheme: 'grass' | 'forest' | 'gym';
}

/**
 * Picks a random opponent respecting evolution windows and Lv 40 / Lv 50 rare rules:
 * - Below Lv 40: only spawns Pokémon valid for `playerLevel` (no Charizard at Lv 5,
 *   no Charmander past Lv 15).
 * - At Lv 40+: unlocks Rare/Legendary spawns (arriving at Lv 40) and Mewtwo/Mew
 *   (arriving at Lv 50)!
 */
export function pickRandomArenaEnemy(playerLevel: number): RandomEncounter {
  const themes: Array<'grass' | 'forest' | 'gym'> = ['grass', 'forest', 'gym'];
  const arenaTheme = themes[Math.floor(Math.random() * themes.length)];

  // Rare & Legendary encounter chance once player reaches Lv 40+
  if (playerLevel >= 40) {
    const roll = Math.random();
    if (roll < 0.08) {
      // Mythical Lv 50 (Mewtwo or Mew)
      const ids = Array.from(MYTHICAL_LV50_IDS);
      const id = ids[Math.floor(Math.random() * ids.length)];
      return {
        species: POKEMON_SPECIES[id],
        level: Math.max(50, playerLevel),
        isRare: true,
        arenaTheme: 'gym',
      };
    }
    if (roll < 0.32) {
      // Rare / Legendary Lv 40
      const ids = Array.from(RARE_LV40_IDS).filter((id) => POKEMON_SPECIES[id]);
      const id = ids[Math.floor(Math.random() * ids.length)];
      return {
        species: POKEMON_SPECIES[id],
        level: Math.max(40, playerLevel),
        isRare: true,
        arenaTheme: 'gym',
      };
    }
  }

  // Standard pool: strictly respects min & max evolution levels!
  const valid = ALL_SPECIES_SORTED.filter((sp) => {
    if (RARE_LV40_IDS.has(sp.id) || MYTHICAL_LV50_IDS.has(sp.id)) return false;
    const minLv = getMinSpawnLevel(sp.id);
    const maxLv = getMaxSpawnLevel(sp.id);
    return playerLevel >= minLv && playerLevel <= maxLv;
  });

  const pool = valid.length > 0 ? valid : [POKEMON_SPECIES.pidgey];
  const species = pool[Math.floor(Math.random() * pool.length)];

  return {
    species,
    level: playerLevel,
    isRare: false,
    arenaTheme,
  };
}
