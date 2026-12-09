import type { ObstacleKind, VoiceGroup } from '../battle/battleScene';
import type { MartTier } from '../data/items';

export type VnBackgroundId =
  | 'vn_bg_pallet'
  | 'vn_bg_oaks_lab'
  | 'vn_bg_route1'
  | 'vn_bg_forest'
  | 'vn_bg_pewter';

export type VnMusicTrack = 'pallet' | 'route1' | 'pewter';

export interface VnTrainerConfig {
  leaderName: string;
  leaderSpriteId: string;
  badgeName?: string;
  isGym?: boolean;
  keepExactLevels?: boolean;
  voiceGroup?: VoiceGroup;
  posePrefix?: string;
  powerTier?: 'weak' | 'normal' | 'strong';
  prizeMoney?: number;
  victoryLines: string[];
  roster: Array<{ speciesId: string; level: number }>;
  allowedObstacles?: ObstacleKind[];
}

export interface VnChoiceOption {
  label: string;
  sub?: string;
  next?: string;
  /** Optional built-in VN action */
  action?:
    | { kind: 'pick_starter'; speciesId: 'bulbasaur' | 'charmander' | 'squirtle'; next: string }
    | { kind: 'heal'; message: string; next: string }
    | { kind: 'mart'; tier: MartTier; cityName: string; next: string }
    | { kind: 'wild_battle'; pool: Array<{ speciesId: string; minLv: number; maxLv: number }>; allowedObstacles?: ObstacleKind[]; returnNode: string }
    | { kind: 'trainer_battle'; trainer: VnTrainerConfig; onWin: string; onLose: string };
  /** Show a crimson badge if this trainer has murdered Pokémon to avenge */
  revengeTrainerName?: string;
  /** Optional interactive clickable hotspot pin directly on the HD background scene */
  hotspot?: { xPct: number; yPct: number; badge: string };
  /** Optional accent style */
  style?: 'primary' | 'danger' | 'heal' | 'travel';
  /** Optional condition evaluated at render time */
  onlyIf?: 'has_starter' | 'no_starter' | 'has_boulder_badge' | 'no_boulder_badge';
}

export type VnStep =
  | {
      type: 'say';
      speaker?: string;
      color?: string;
      text: string;
      bg?: VnBackgroundId;
      left?: string | null;
      center?: string | null;
      right?: string | null;
      music?: VnMusicTrack;
    }
  | {
      type: 'choice';
      prompt: string;
      bg?: VnBackgroundId;
      left?: string | null;
      center?: string | null;
      right?: string | null;
      music?: VnMusicTrack;
      options: VnChoiceOption[];
    }
  | {
      type: 'jump';
      target: string;
    };

export interface VnNode {
  id: string;
  locationTitle: string;
  chapterLabel: string;
  bg: VnBackgroundId;
  music: VnMusicTrack;
  steps: VnStep[];
}

const TRAINER_GARY: VnTrainerConfig = {
  leaderName: 'Gary',
  leaderSpriteId: 'npc_blue',
  isGym: false,
  keepExactLevels: true,
  voiceGroup: 'gary',
  posePrefix: 'gary',
  powerTier: 'normal',
  prizeMoney: 350,
  victoryLines: [
    'GARY: WHAT?! No way! You actually beat me?!',
    'GARY: Smell ya later, RED! Next time I won\'t hold back!',
  ],
  roster: [{ speciesId: 'eevee', level: 5 }],
  allowedObstacles: ['bush'],
};

const TRAINER_JOEY: VnTrainerConfig = {
  leaderName: 'Youngster Joey',
  leaderSpriteId: 'npc_youngster',
  isGym: false,
  voiceGroup: 'joey',
  posePrefix: 'youngster',
  powerTier: 'weak',
  prizeMoney: 220,
  victoryLines: [
    'YOUNGSTER JOEY: Whoa!! Your team completely outclassed mine!',
    'YOUNGSTER JOEY: Come battle me in Pallet Town anytime!',
  ],
  roster: [
    { speciesId: 'caterpie', level: 4 },
    { speciesId: 'pidgey', level: 4 },
  ],
  allowedObstacles: ['bush', 'fence'],
};

const TRAINER_CARMEN: VnTrainerConfig = {
  leaderName: 'Dancer Carmen',
  leaderSpriteId: 'npc_dancer',
  isGym: false,
  voiceGroup: 'carmen_young',
  posePrefix: 'dancer',
  powerTier: 'weak',
  prizeMoney: 280,
  victoryLines: [
    'DANCER CARMEN: Argh! You totally broke my rhythm and outplayed me!',
    'DANCER CARMEN: Come find me in Pallet Square whenever you want another fiery dance!',
  ],
  roster: [
    { speciesId: 'nidoran-f', level: 4 },
    { speciesId: 'oddish', level: 5 },
  ],
  allowedObstacles: ['bush', 'house'],
};

const TRAINER_CHARMING: VnTrainerConfig = {
  leaderName: 'Mrs. Charming',
  leaderSpriteId: 'npc_mrs_charming',
  isGym: false,
  voiceGroup: 'charming_young',
  posePrefix: 'charming',
  powerTier: 'weak',
  prizeMoney: 320,
  victoryLines: [
    'MRS. CHARMING: Ugh, no way!! How did you beat my whole squad?!',
    'MRS. CHARMING: Next time you wander by the Route 1 Oasis, you\'re going down!',
  ],
  roster: [
    { speciesId: 'pidgey', level: 5 },
    { speciesId: 'oddish', level: 5 },
  ],
  allowedObstacles: ['tree', 'lake', 'bush'],
};

const TRAINER_ARIA: VnTrainerConfig = {
  leaderName: 'Ace Aria',
  leaderSpriteId: 'npc_trainer_female',
  isGym: false,
  voiceGroup: 'aria_young_v2',
  posePrefix: 'aria',
  powerTier: 'weak',
  prizeMoney: 420,
  victoryLines: [
    'ACE ARIA: Ugh, dammit! You really know how to command your Pokémon!',
    'ACE ARIA: Keep sharpening your instincts — Pewter Gym won\'t be easy.',
  ],
  roster: [
    { speciesId: 'bulbasaur', level: 7 },
    { speciesId: 'bellsprout', level: 7 },
  ],
  allowedObstacles: ['tree', 'bush'],
};

const TRAINER_SAMMY: VnTrainerConfig = {
  leaderName: 'Bug Catcher Sammy',
  leaderSpriteId: 'npc_youngster',
  isGym: false,
  keepExactLevels: true,
  voiceGroup: 'joey',
  posePrefix: 'bugcatcher',
  powerTier: 'weak',
  prizeMoney: 240,
  victoryLines: ['BUG CATCHER SAMMY: I give! You\'re way too fast for my bugs!'],
  roster: [
    { speciesId: 'weedle', level: 5 },
    { speciesId: 'caterpie', level: 5 },
  ],
  allowedObstacles: ['tree', 'bush'],
};

const TRAINER_RICK: VnTrainerConfig = {
  leaderName: 'Bug Catcher Rick',
  leaderSpriteId: 'npc_youngster',
  isGym: false,
  keepExactLevels: true,
  voiceGroup: 'joey',
  posePrefix: 'bugcatcher',
  powerTier: 'weak',
  prizeMoney: 260,
  victoryLines: ['BUG CATCHER RICK: No! My bug squad couldn\'t hack it!'],
  roster: [
    { speciesId: 'caterpie', level: 5 },
    { speciesId: 'weedle', level: 6 },
  ],
  allowedObstacles: ['tree', 'bush'],
};

const TRAINER_CHLOE: VnTrainerConfig = {
  leaderName: 'Forest Trainer Chloe',
  leaderSpriteId: 'npc_trainer_female',
  isGym: false,
  voiceGroup: 'charming_young',
  posePrefix: 'chloe',
  powerTier: 'weak',
  prizeMoney: 360,
  victoryLines: [
    'CHLOE: Hehe, wow! You really held your own under the canopy!',
    'CHLOE: Come find me in Viridian Forest anytime you want another match!',
  ],
  roster: [
    { speciesId: 'oddish', level: 6 },
    { speciesId: 'nidoran-f', level: 6 },
  ],
  allowedObstacles: ['tree', 'bush'],
};

const TRAINER_BRUNO: VnTrainerConfig = {
  leaderName: 'Hiker Bruno',
  leaderSpriteId: 'npc_hiker',
  isGym: false,
  voiceGroup: 'bruno',
  posePrefix: 'hiker',
  powerTier: 'weak',
  prizeMoney: 460,
  victoryLines: [
    'HIKER BRUNO: Bwahaha! You crushed my whole squad! You\'re ready for Brock!',
  ],
  roster: [
    { speciesId: 'geodude', level: 8 },
    { speciesId: 'machop', level: 8 },
  ],
  allowedObstacles: ['tree', 'fence'],
};

const TRAINER_LEO: VnTrainerConfig = {
  leaderName: 'Camper Leo',
  leaderSpriteId: 'npc_camper',
  isGym: false,
  voiceGroup: 'leo',
  posePrefix: 'camper',
  powerTier: 'weak',
  prizeMoney: 440,
  victoryLines: [
    'CAMPER LEO: Nice moves! That was an awesome Pewter City warm-up!',
  ],
  roster: [
    { speciesId: 'nidoran-m', level: 8 },
    { speciesId: 'bellsprout', level: 8 },
  ],
  allowedObstacles: ['tree', 'bush'],
};

const GYM_BROCK: VnTrainerConfig = {
  leaderName: 'Brock',
  leaderSpriteId: 'npc_brock',
  badgeName: 'Boulder Badge',
  isGym: true,
  keepExactLevels: true,
  voiceGroup: 'brock',
  posePrefix: 'brock',
  powerTier: 'strong',
  prizeMoney: 1400,
  victoryLines: [
    'BROCK: I took you for granted! As proof of your victory, take the BOULDER BADGE!',
    'BROCK: Your bond with your Pokémon is rock-solid. Chapter 1 belongs to you!',
  ],
  roster: [
    { speciesId: 'geodude', level: 10 },
    { speciesId: 'machop', level: 11 },
    { speciesId: 'onix', level: 13 },
  ],
  allowedObstacles: ['fence'],
};

export const CHAPTER_1_NODES: Record<string, VnNode> = {
  ch1_start: {
    id: 'ch1_start',
    locationTitle: 'CHAPTER 1 — PALLET TOWN',
    chapterLabel: 'CHAPTER 1: ASHES OF PALLET',
    bg: 'vn_bg_pallet',
    music: 'pallet',
    steps: [
      {
        type: 'say',
        text: 'Morning sunlight spills across the quiet red rooftops of Pallet Town. Today is the day you finally leave home as a Pokémon Trainer.',
      },
      {
        type: 'say',
        speaker: 'RED',
        color: '#ef4444',
        left: 'vn_comic_red',
        right: 'vn_comic_mom',
        text: 'Everything starts today, Mom. Professor Oak said he has three rare Pokémon waiting at his laboratory.',
      },
      {
        type: 'say',
        speaker: 'MOM',
        color: '#ec4899',
        left: 'vn_comic_red',
        right: 'vn_comic_mom',
        text: 'Be careful out there, Red! Come home anytime if your Pokémon need rest — my door is always open for you.',
      },
      {
        type: 'say',
        speaker: 'NARRATOR',
        left: null,
        right: null,
        text: 'In this world, battles aren\'t polite turn-based games — they\'re real-time arena duels where every dodge, strike, and mercy choice leaves a mark.',
      },
      {
        type: 'jump',
        target: 'ch1_oaks_lab',
      },
    ],
  },

  ch1_oaks_lab: {
    id: 'ch1_oaks_lab',
    locationTitle: 'PROF. OAK\'S LAB',
    chapterLabel: 'CHAPTER 1: ASHES OF PALLET',
    bg: 'vn_bg_oaks_lab',
    music: 'pallet',
    steps: [
      {
        type: 'say',
        speaker: 'PROF. OAK',
        color: '#f59e0b',
        left: 'vn_comic_red',
        right: 'vn_comic_oak',
        text: 'Welcome, Red! Right on time. On the table before you sit three Poké Balls — Bulbasaur, Charmander, and Squirtle.',
      },
      {
        type: 'say',
        speaker: 'LAB SCIENTIST',
        color: '#38bdf8',
        left: 'vn_comic_red',
        right: 'vn_comic_scientist',
        text: 'Quick combat tip from our research data: light blasts fire instantly, while strong specials need a brief hold to charge — and if you get hit mid-charge, your mana is lost!',
      },
      {
        type: 'say',
        speaker: 'GARY',
        color: '#38bdf8',
        left: 'vn_comic_red',
        right: 'vn_comic_gary',
        text: 'Heh, finally showed up, Red? Pick whoever you want — my partner is still going to wipe the floor with yours!',
      },
      {
        type: 'choice',
        prompt: 'Click a Poké Ball on Professor Oak\'s table — or choose below — to pick your first partner:',
        left: null,
        center: null,
        right: null,
        options: [
          {
            label: '🌿 Choose BULBASAUR (Grass / Poison)',
            sub: 'Resilient vines, Razor Leaf & toxic control',
            action: { kind: 'pick_starter', speciesId: 'bulbasaur', next: 'ch1_gary_duel' },
            hotspot: { xPct: 47, yPct: 68, badge: '🌿 Bulbasaur' },
            style: 'primary',
          },
          {
            label: '🔥 Choose CHARMANDER (Fire)',
            sub: 'Blazing Ember, Flamethrower & ferocious speed',
            action: { kind: 'pick_starter', speciesId: 'charmander', next: 'ch1_gary_duel' },
            hotspot: { xPct: 53, yPct: 66, badge: '🔥 Charmander' },
            style: 'danger',
          },
          {
            label: '💧 Choose SQUIRTLE (Water)',
            sub: 'Pressurized Water Gun, Hydro blasts & iron shell',
            action: { kind: 'pick_starter', speciesId: 'squirtle', next: 'ch1_gary_duel' },
            hotspot: { xPct: 59, yPct: 64, badge: '💧 Squirtle' },
            style: 'travel',
          },
        ],
      },
    ],
  },

  ch1_gary_duel: {
    id: 'ch1_gary_duel',
    locationTitle: 'PROF. OAK\'S LAB — RIVAL SHOWDOWN',
    chapterLabel: 'CHAPTER 1: ASHES OF PALLET',
    bg: 'vn_bg_oaks_lab',
    music: 'pallet',
    steps: [
      {
        type: 'say',
        speaker: 'GARY',
        color: '#38bdf8',
        left: 'vn_char_red',
        right: 'vn_char_gary',
        text: 'Alright! Let\'s test our new partners right here, right now — no holding back!',
      },
      {
        type: 'choice',
        prompt: 'Gary challenges you to your first real-time Arena Battle!',
        left: 'vn_char_red',
        right: 'vn_char_gary',
        options: [
          {
            label: '⚔️ Accept Gary\'s Challenge!',
            sub: 'Enter the real-time Battle Arena against Gary',
            action: {
              kind: 'trainer_battle',
              trainer: TRAINER_GARY,
              onWin: 'ch1_after_gary_win',
              onLose: 'ch1_after_gary_lose',
            },
            revengeTrainerName: 'Gary',
            style: 'danger',
          },
          {
            label: '🏡 Step outside to Pallet Town first',
            sub: 'Skip the lab duel for now and explore Pallet Square',
            next: 'ch1_pallet_hub',
            style: 'travel',
          },
        ],
      },
    ],
  },

  ch1_after_gary_win: {
    id: 'ch1_after_gary_win',
    locationTitle: 'PROF. OAK\'S LAB',
    chapterLabel: 'CHAPTER 1: ASHES OF PALLET',
    bg: 'vn_bg_oaks_lab',
    music: 'pallet',
    steps: [
      {
        type: 'say',
        speaker: 'GARY',
        color: '#38bdf8',
        left: 'vn_char_red',
        right: 'gary_defeat',
        text: 'Tch... alright, you got me this time, Red. Don\'t let it go to your head — I\'m heading straight for Pewter Gym!',
      },
      {
        type: 'say',
        speaker: 'PROF. OAK',
        color: '#f59e0b',
        left: 'vn_char_red',
        right: 'vn_char_oak',
        text: 'Splendid battle! Head out into Pallet Square, train along Route 1 and Viridian Forest, and earn the Boulder Badge from Brock in Pewter City!',
      },
      {
        type: 'jump',
        target: 'ch1_pallet_hub',
      },
    ],
  },

  ch1_after_gary_lose: {
    id: 'ch1_after_gary_lose',
    locationTitle: 'PROF. OAK\'S LAB',
    chapterLabel: 'CHAPTER 1: ASHES OF PALLET',
    bg: 'vn_bg_oaks_lab',
    music: 'pallet',
    steps: [
      {
        type: 'say',
        speaker: 'GARY',
        color: '#38bdf8',
        left: 'red_defeat',
        right: 'gary_victory',
        text: 'Haha! Told you I was a step ahead! Heal up and train in Pallet Square before you try Route 1!',
      },
      {
        type: 'jump',
        target: 'ch1_pallet_hub',
      },
    ],
  },

  ch1_pallet_hub: {
    id: 'ch1_pallet_hub',
    locationTitle: 'PALLET TOWN SQUARE',
    chapterLabel: 'CHAPTER 1: ASHES OF PALLET',
    bg: 'vn_bg_pallet',
    music: 'pallet',
    steps: [
      {
        type: 'choice',
        prompt: 'Pallet Town Square — Click a landmark or trainer on the scene, or pick an option:',
        left: null,
        right: null,
        options: [
          {
            label: '🧢 Battle Youngster Joey',
            sub: 'Friendly early warm-up • Lv.4 1st-evolution squad',
            action: {
              kind: 'trainer_battle',
              trainer: TRAINER_JOEY,
              onWin: 'ch1_pallet_hub',
              onLose: 'ch1_pallet_hub',
            },
            revengeTrainerName: 'Youngster Joey',
            hotspot: { xPct: 38, yPct: 57, badge: 'Youngster Joey' },
            style: 'primary',
          },
          {
            label: '💃 Battle Dancer Carmen',
            sub: 'Fiery square showdown • Lv.4–5 squad',
            action: {
              kind: 'trainer_battle',
              trainer: TRAINER_CARMEN,
              onWin: 'ch1_pallet_hub',
              onLose: 'ch1_pallet_hub',
            },
            revengeTrainerName: 'Dancer Carmen',
            hotspot: { xPct: 79, yPct: 50, badge: 'Dancer Carmen' },
            style: 'primary',
          },
          {
            label: '🏡 Rest at Home (Heal Party)',
            sub: 'Mom restores all HP & energy for free',
            action: {
              kind: 'heal',
              message: 'MOM: Welcome home, Red! You and your Pokémon look so much stronger already. All rested and healed!',
              next: 'ch1_pallet_hub',
            },
            hotspot: { xPct: 17, yPct: 48, badge: '🏡 Rest at Home' },
            style: 'heal',
          },
          {
            label: '🌲 Travel North to Route 1 →',
            sub: 'Head up the sunlit trail toward Viridian Forest',
            next: 'ch1_route1_intro',
            hotspot: { xPct: 60, yPct: 44, badge: '🌲 Route 1 →' },
            style: 'travel',
          },
        ],
      },
    ],
  },

  ch1_route1_intro: {
    id: 'ch1_route1_intro',
    locationTitle: 'ROUTE 1 — SUNLIT TRAIL',
    chapterLabel: 'CHAPTER 1: ASHES OF PALLET',
    bg: 'vn_bg_route1',
    music: 'route1',
    steps: [
      {
        type: 'say',
        text: 'Tall grass sways beside the shimmering Route 1 Oasis. Wild Pokémon rustle in the bushes, and rival trainers watch from the shade.',
      },
      {
        type: 'jump',
        target: 'ch1_route1_hub',
      },
    ],
  },

  ch1_route1_hub: {
    id: 'ch1_route1_hub',
    locationTitle: 'ROUTE 1 — SUNLIT TRAIL & OASIS',
    chapterLabel: 'CHAPTER 1: ASHES OF PALLET',
    bg: 'vn_bg_route1',
    music: 'route1',
    steps: [
      {
        type: 'choice',
        prompt: 'Route 1 — Click the Tall Grass, Oasis Pond, Trainers, or Path ahead:',
        left: null,
        right: null,
        options: [
          {
            label: '🌿 Search the Tall Grass (Wild Battle)',
            sub: 'Encounter wild Pidgey, Rattata, Caterpie, or Pikachu (Lv.3–5)',
            action: {
              kind: 'wild_battle',
              pool: [
                { speciesId: 'pidgey', minLv: 3, maxLv: 5 },
                { speciesId: 'rattata', minLv: 3, maxLv: 5 },
                { speciesId: 'caterpie', minLv: 3, maxLv: 4 },
                { speciesId: 'pikachu', minLv: 4, maxLv: 5 },
              ],
              allowedObstacles: ['tree', 'bush', 'lake'],
              returnNode: 'ch1_route1_hub',
            },
            hotspot: { xPct: 20, yPct: 58, badge: '🌿 Tall Grass' },
            style: 'primary',
          },
          {
            label: '💋 Approach Mrs. Charming by the Oasis',
            sub: 'Sassy Route 1 rival • Lv.5 squad',
            action: {
              kind: 'trainer_battle',
              trainer: TRAINER_CHARMING,
              onWin: 'ch1_route1_hub',
              onLose: 'ch1_route1_hub',
            },
            revengeTrainerName: 'Mrs. Charming',
            hotspot: { xPct: 77, yPct: 60, badge: 'Mrs. Charming' },
            style: 'primary',
          },
          {
            label: '⚔️ Challenge Ace Aria at the Forest Gate',
            sub: 'Sharp tactical trainer • Lv.7 squad',
            action: {
              kind: 'trainer_battle',
              trainer: TRAINER_ARIA,
              onWin: 'ch1_route1_hub',
              onLose: 'ch1_route1_hub',
            },
            revengeTrainerName: 'Ace Aria',
            hotspot: { xPct: 48, yPct: 50, badge: 'Ace Aria' },
            style: 'danger',
          },
          {
            label: '🌲 Enter Viridian Forest →',
            sub: 'Venture beneath the towering emerald canopy',
            next: 'ch1_forest_intro',
            hotspot: { xPct: 56, yPct: 34, badge: '🌲 Viridian Forest →' },
            style: 'travel',
          },
          {
            label: '⬅️ Return to Pallet Town',
            sub: 'Head back south to rest or rematch locals',
            next: 'ch1_pallet_hub',
            hotspot: { xPct: 37, yPct: 68, badge: '⬅️ Pallet Town' },
            style: 'travel',
          },
        ],
      },
    ],
  },

  ch1_forest_intro: {
    id: 'ch1_forest_intro',
    locationTitle: 'VIRIDIAN FOREST',
    chapterLabel: 'CHAPTER 1: ASHES OF PALLET',
    bg: 'vn_bg_forest',
    music: 'route1',
    steps: [
      {
        type: 'say',
        text: 'Golden shafts of sunlight pierce the dense emerald canopy of Viridian Forest. Bug Catchers lurk behind ancient oak trunks.',
      },
      {
        type: 'jump',
        target: 'ch1_forest_hub',
      },
    ],
  },

  ch1_forest_hub: {
    id: 'ch1_forest_hub',
    locationTitle: 'VIRIDIAN FOREST — EMERALD CANOPY',
    chapterLabel: 'CHAPTER 1: ASHES OF PALLET',
    bg: 'vn_bg_forest',
    music: 'route1',
    steps: [
      {
        type: 'choice',
        prompt: 'Viridian Forest — Click the Forest Grass, Bug Catchers, or Sunlit Exit ahead:',
        left: null,
        right: null,
        options: [
          {
            label: '🌿 Hunt in the Deep Forest Grass (Wild Battle)',
            sub: 'Encounter Caterpie, Weedle, Pikachu, or Oddish (Lv.4–6)',
            action: {
              kind: 'wild_battle',
              pool: [
                { speciesId: 'caterpie', minLv: 4, maxLv: 6 },
                { speciesId: 'weedle', minLv: 4, maxLv: 6 },
                { speciesId: 'pikachu', minLv: 5, maxLv: 6 },
                { speciesId: 'oddish', minLv: 5, maxLv: 6 },
              ],
              allowedObstacles: ['tree', 'bush'],
              returnNode: 'ch1_forest_hub',
            },
            hotspot: { xPct: 22, yPct: 62, badge: '🌿 Forest Grass' },
            style: 'primary',
          },
          {
            label: '🧢 Battle Forest Trainer Chloe',
            sub: 'Confident forest trainer • Lv.6 squad',
            action: {
              kind: 'trainer_battle',
              trainer: TRAINER_CHLOE,
              onWin: 'ch1_forest_hub',
              onLose: 'ch1_forest_hub',
            },
            revengeTrainerName: 'Forest Trainer Chloe',
            hotspot: { xPct: 55, yPct: 54, badge: 'Trainer Chloe' },
            style: 'primary',
          },
          {
            label: '🐛 Battle Bug Catcher Sammy',
            sub: 'Forest scout • Lv.5 bug squad',
            action: {
              kind: 'trainer_battle',
              trainer: TRAINER_SAMMY,
              onWin: 'ch1_forest_hub',
              onLose: 'ch1_forest_hub',
            },
            revengeTrainerName: 'Bug Catcher Sammy',
            hotspot: { xPct: 36, yPct: 48, badge: 'Bug Catcher Sammy' },
            style: 'primary',
          },
          {
            label: '🐛 Battle Bug Catcher Rick',
            sub: 'Forest ambush • Lv.5–6 bug squad',
            action: {
              kind: 'trainer_battle',
              trainer: TRAINER_RICK,
              onWin: 'ch1_forest_hub',
              onLose: 'ch1_forest_hub',
            },
            revengeTrainerName: 'Bug Catcher Rick',
            hotspot: { xPct: 72, yPct: 50, badge: 'Bug Catcher Rick' },
            style: 'primary',
          },
          {
            label: '⛰️ Emerge into Pewter City →',
            sub: 'Step out of the woods into the stone city of Brock\'s Gym',
            next: 'ch1_pewter_intro',
            hotspot: { xPct: 52, yPct: 36, badge: '⛰️ Pewter City →' },
            style: 'travel',
          },
          {
            label: '⬅️ Back to Route 1',
            sub: 'Retreat south to the sunlit trail',
            next: 'ch1_route1_hub',
            hotspot: { xPct: 49, yPct: 69, badge: '⬅️ Route 1' },
            style: 'travel',
          },
        ],
      },
    ],
  },

  ch1_pewter_intro: {
    id: 'ch1_pewter_intro',
    locationTitle: 'PEWTER CITY',
    chapterLabel: 'CHAPTER 1: ASHES OF PALLET',
    bg: 'vn_bg_pewter',
    music: 'pewter',
    steps: [
      {
        type: 'say',
        text: 'Amber dusk settles over the carved stone plazas of Pewter City. Ahead towers the Pewter City Pokémon Gym — home of Gym Leader Brock.',
      },
      {
        type: 'jump',
        target: 'ch1_pewter_hub',
      },
    ],
  },

  ch1_pewter_hub: {
    id: 'ch1_pewter_hub',
    locationTitle: 'PEWTER CITY — STONE PLAZA',
    chapterLabel: 'CHAPTER 1: ASHES OF PALLET',
    bg: 'vn_bg_pewter',
    music: 'pewter',
    steps: [
      {
        type: 'choice',
        prompt: 'Pewter City — Click the Pokémon Center, Poké Mart, Trainers, or Pewter Gym:',
        left: null,
        right: null,
        options: [
          {
            label: '🏥 Visit Pewter Pokémon Center (Heal)',
            sub: 'Nurse Joy restores your entire team to 100%',
            action: {
              kind: 'heal',
              message: 'NURSE JOY: Welcome to the Pewter Pokémon Center! Your team is completely healed and fighting fit!',
              next: 'ch1_pewter_hub',
            },
            hotspot: { xPct: 18, yPct: 50, badge: '🏥 Poké Center' },
            style: 'heal',
          },
          {
            label: '🛒 Visit Pewter Poké Mart (Shop)',
            sub: 'Stock up on Poké Balls, Potions & supplies',
            action: {
              kind: 'mart',
              tier: 'early',
              cityName: 'PEWTER CITY',
              next: 'ch1_pewter_hub',
            },
            hotspot: { xPct: 43, yPct: 42, badge: '🛒 Poké Mart' },
            style: 'travel',
          },
          {
            label: '⛰️ Spar with Hiker Bruno',
            sub: 'Pewter warm-up • Lv.8 squad',
            action: {
              kind: 'trainer_battle',
              trainer: TRAINER_BRUNO,
              onWin: 'ch1_pewter_hub',
              onLose: 'ch1_pewter_hub',
            },
            revengeTrainerName: 'Hiker Bruno',
            hotspot: { xPct: 33, yPct: 62, badge: 'Hiker Bruno' },
            style: 'primary',
          },
          {
            label: '🏕️ Spar with Camper Leo',
            sub: 'Pewter warm-up • Lv.8 squad',
            action: {
              kind: 'trainer_battle',
              trainer: TRAINER_LEO,
              onWin: 'ch1_pewter_hub',
              onLose: 'ch1_pewter_hub',
            },
            revengeTrainerName: 'Camper Leo',
            hotspot: { xPct: 55, yPct: 60, badge: 'Camper Leo' },
            style: 'primary',
          },
          {
            label: '🪨 CHALLENGE BROCK — PEWTER CITY GYM (BOSS)',
            sub: 'Chapter 1 Climax • Earn the BOULDER BADGE!',
            action: {
              kind: 'trainer_battle',
              trainer: GYM_BROCK,
              onWin: 'ch1_ending',
              onLose: 'ch1_pewter_hub',
            },
            hotspot: { xPct: 79, yPct: 46, badge: '🪨 BROCK (GYM)' },
            style: 'danger',
          },
          {
            label: '⬅️ Return to Viridian Forest',
            sub: 'Train in the woods before facing Brock',
            next: 'ch1_forest_hub',
            hotspot: { xPct: 46, yPct: 70, badge: '⬅️ Viridian Forest' },
            style: 'travel',
          },
        ],
      },
    ],
  },

  ch1_ending: {
    id: 'ch1_ending',
    locationTitle: 'CHAPTER 1 COMPLETE — BOULDER BADGE',
    chapterLabel: 'CHAPTER 1 COMPLETE',
    bg: 'vn_bg_pewter',
    music: 'pewter',
    steps: [
      {
        type: 'say',
        speaker: 'BROCK',
        color: '#d97706',
        left: 'red_victory',
        right: 'brock_defeat',
        text: 'Incredible... You broke straight through my stone defense. Take the Boulder Badge — you\'ve truly earned it, Red.',
      },
      {
        type: 'say',
        speaker: 'NARRATOR',
        left: 'red_victory',
        right: null,
        text: 'CHAPTER 1 COMPLETE! The Boulder Badge gleams in your hand as the road to Mt. Moon and Cerulean City opens ahead.',
      },
      {
        type: 'choice',
        prompt: 'Chapter 1 Complete! What would you like to do next?',
        left: 'red_victory',
        options: [
          {
            label: '⛰️ Keep Exploring Pewter City (Rematches & Shop)',
            sub: 'Train, trigger Vengeance Battles, or rematch Brock',
            next: 'ch1_pewter_hub',
            style: 'primary',
          },
          {
            label: '🏡 Return to Pallet Town Square',
            sub: 'Revisit Joey, Carmen, Route 1, or Viridian Forest',
            next: 'ch1_pallet_hub',
            style: 'travel',
          },
        ],
      },
    ],
  },
};
