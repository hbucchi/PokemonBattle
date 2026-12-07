/**
 * Authentic Pokémon FireRed item catalog (Medicine, Poké Balls, Key Items) & Poké Mart inventories.
 */

export type ItemCategory = 'medicine' | 'pokeballs' | 'key';
export type ItemPocket = ItemCategory;
export type MartTier = 'early' | 'mid' | 'celadon' | 'late' | 'league';

export interface FireRedItemDef {
  id: string;
  name: string;
  category: ItemCategory;
  price: number; // 0 for Key Items / unsellable
  icon: string;
  description: string;
  healHp?: number; // 9999 for full HP
  healMp?: number; // 9999 for full EN
  revive?: boolean;
  catchMult?: number;
}

export const FIRERED_ITEMS: Record<string, FireRedItemDef> = {
  // --- MEDICINE ---
  potion: {
    id: 'potion',
    name: 'Potion',
    category: 'medicine',
    price: 300,
    icon: '🧪',
    description: 'A spray-type medicine for wounds. Restores 40 HP to one Pokémon.',
    healHp: 40,
  },
  super_potion: {
    id: 'super_potion',
    name: 'Super Potion',
    category: 'medicine',
    price: 700,
    icon: '🧴',
    description: 'A spray-type medicine for wounds. Restores 100 HP to one Pokémon.',
    healHp: 100,
  },
  hyper_potion: {
    id: 'hyper_potion',
    name: 'Hyper Potion',
    category: 'medicine',
    price: 1200,
    icon: '💉',
    description: 'A spray-type medicine for wounds. Restores 240 HP to one Pokémon.',
    healHp: 240,
  },
  max_potion: {
    id: 'max_potion',
    name: 'Max Potion',
    category: 'medicine',
    price: 2500,
    icon: '✨',
    description: 'Fully restores the HP of a single Pokémon.',
    healHp: 9999,
  },
  full_restore: {
    id: 'full_restore',
    name: 'Full Restore',
    category: 'medicine',
    price: 3000,
    icon: '🌟',
    description: 'Fully restores HP and Energy of a single Pokémon.',
    healHp: 9999,
    healMp: 9999,
  },
  revive: {
    id: 'revive',
    name: 'Revive',
    category: 'medicine',
    price: 1500,
    icon: '💎',
    description: 'Revives a fainted Pokémon and restores half of its max HP.',
    revive: true,
    healHp: 50,
  },
  ether: {
    id: 'ether',
    name: 'Ether',
    category: 'medicine',
    price: 1200,
    icon: '🔋',
    description: 'Restores 60 Energy (MP) to a single Pokémon.',
    healMp: 60,
  },

  // --- POKÉ BALLS ---
  poke_ball: {
    id: 'poke_ball',
    name: 'Poké Ball',
    category: 'pokeballs',
    price: 200,
    icon: '🔴',
    description: 'A device for catching wild Pokémon. Thrown like a ball at the target.',
    catchMult: 1.0,
  },
  great_ball: {
    id: 'great_ball',
    name: 'Great Ball',
    category: 'pokeballs',
    price: 600,
    icon: '🔵',
    description: 'A good, high-performance Ball with a higher catch rate than a standard Poké Ball.',
    catchMult: 1.5,
  },
  ultra_ball: {
    id: 'ultra_ball',
    name: 'Ultra Ball',
    category: 'pokeballs',
    price: 1200,
    icon: '🟡',
    description: 'An ultra-performance Ball with a much higher catch rate than a Great Ball.',
    catchMult: 2.2,
  },
  master_ball: {
    id: 'master_ball',
    name: 'Master Ball',
    category: 'pokeballs',
    price: 0,
    icon: '🟣',
    description: 'The best Ball with the ultimate level of performance. Catches any wild Pokémon without fail.',
    catchMult: 255,
  },

  // --- KEY ITEMS (FireRed Story Progression) ---
  oaks_parcel: {
    id: 'oaks_parcel',
    name: "Oak's Parcel",
    category: 'key',
    price: 0,
    icon: '📦',
    description: 'A parcel to be delivered to PROF. OAK in PALLET TOWN.',
  },
  pokedex: {
    id: 'pokedex',
    name: 'Pokédex',
    category: 'key',
    price: 0,
    icon: '📕',
    description: 'A high-tech encyclopedia that automatically records Pokémon you meet or catch.',
  },
  town_map: {
    id: 'town_map',
    name: 'Town Map',
    category: 'key',
    price: 0,
    icon: '🗺️',
    description: 'A convenient map of the KANTO region showing your current location.',
  },
  ss_ticket: {
    id: 'ss_ticket',
    name: 'S.S. Ticket',
    category: 'key',
    price: 0,
    icon: '🎫',
    description: 'The ticket required for sailing on the luxury liner S.S. ANNE in VERMILION CITY.',
  },
  hm01_cut: {
    id: 'hm01_cut',
    name: 'HM01 Cut',
    category: 'key',
    price: 0,
    icon: '✂️',
    description: 'Allows your Pokémon to cut down small shrubs blocking paths across KANTO.',
  },
  bicycle: {
    id: 'bicycle',
    name: 'Bicycle',
    category: 'key',
    price: 0,
    icon: '🚲',
    description: 'A folding Bicycle that allows much faster travel across KANTO!',
  },
  silph_scope: {
    id: 'silph_scope',
    name: 'Silph Scope',
    category: 'key',
    price: 0,
    icon: '🔭',
    description: 'A scope that makes unidentifiable ghosts in POKéMON TOWER clearly visible.',
  },
  poke_flute: {
    id: 'poke_flute',
    name: 'Poké Flute',
    category: 'key',
    price: 0,
    icon: '🪈',
    description: 'A flute whose sweet melody awakens sleeping POKéMON like SNORLAX.',
  },
  tea: {
    id: 'tea',
    name: 'Tea',
    category: 'key',
    price: 0,
    icon: '🍵',
    description: 'A thirst-quenching tea brewed by an old lady in CELADON MANSION. Guards love it!',
  },
  card_key: {
    id: 'card_key',
    name: 'Card Key',
    category: 'key',
    price: 0,
    icon: '💳',
    description: 'A card-type key that unlocks the executive doors inside SILPH CO.',
  },
  hm03_surf: {
    id: 'hm03_surf',
    name: 'HM03 Surf',
    category: 'key',
    price: 0,
    icon: '🌊',
    description: 'Allows you to surf across open sea routes to CINNABAR ISLAND!',
  },
  secret_key: {
    id: 'secret_key',
    name: 'Secret Key',
    category: 'key',
    price: 0,
    icon: '🔑',
    description: 'The key that unlocks BLAINE\'s locked CINNABAR ISLAND GYM.',
  },
};

export const MART_INVENTORIES: Record<string, string[]> = {
  early: ['poke_ball', 'potion', 'ether'],
  mid: ['poke_ball', 'great_ball', 'potion', 'super_potion', 'revive', 'ether'],
  celadon: ['poke_ball', 'great_ball', 'ultra_ball', 'potion', 'super_potion', 'hyper_potion', 'revive', 'ether'],
  late: ['great_ball', 'ultra_ball', 'super_potion', 'hyper_potion', 'max_potion', 'revive', 'ether'],
  league: ['ultra_ball', 'hyper_potion', 'max_potion', 'full_restore', 'revive', 'ether'],
};

export const KANTO_BADGES = [
  { id: 'Boulder Badge', gym: 'Pewter Gym', leader: 'Brock', city: 'Pewter City', icon: '🪨' },
  { id: 'Cascade Badge', gym: 'Cerulean Gym', leader: 'Misty', city: 'Cerulean City', icon: '💧' },
  { id: 'Thunder Badge', gym: 'Vermilion Gym', leader: 'Lt. Surge', city: 'Vermilion City', icon: '⚡' },
  { id: 'Rainbow Badge', gym: 'Celadon Gym', leader: 'Erika', city: 'Celadon City', icon: '🌸' },
  { id: 'Soul Badge', gym: 'Fuchsia Gym', leader: 'Koga', city: 'Fuchsia City', icon: '☠️' },
  { id: 'Marsh Badge', gym: 'Saffron Gym', leader: 'Sabrina', city: 'Saffron City', icon: '🔮' },
  { id: 'Volcano Badge', gym: 'Cinnabar Gym', leader: 'Blaine', city: 'Cinnabar Island', icon: '🔥' },
  { id: 'Earth Badge', gym: 'Viridian Gym', leader: 'Giovanni', city: 'Viridian City', icon: '🌍' },
] as const;
