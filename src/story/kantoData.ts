import type { VoiceGroup } from '../battle/battleScene';
import type { StoryMapId } from './palletTownMaps';

export interface WildPoolDef {
  minLevel: number;
  maxLevel: number;
  species: string[];
}

/**
 * Authentic Pokémon FireRed wild encounter pools for every Kanto route & dungeon
 * from Pallet Town all the way to Victory Road.
 */
export const KANTO_WILD_POOLS: Partial<Record<StoryMapId, WildPoolDef>> = {
  pallet_town: { minLevel: 2, maxLevel: 4, species: ['pidgey', 'rattata'] },
  route_1: { minLevel: 2, maxLevel: 5, species: ['pidgey', 'rattata'] },
  route_2: { minLevel: 3, maxLevel: 6, species: ['pidgey', 'rattata', 'caterpie', 'weedle'] },
  viridian_forest: { minLevel: 3, maxLevel: 6, species: ['caterpie', 'metapod', 'weedle', 'kakuna', 'pikachu'] },
  route_3: { minLevel: 6, maxLevel: 9, species: ['pidgey', 'spearow', 'jigglypuff', 'nidoran-m', 'nidoran-f', 'mankey'] },
  mt_moon: { minLevel: 8, maxLevel: 12, species: ['zubat', 'geodude', 'paras', 'clefairy'] },
  route_4: { minLevel: 9, maxLevel: 12, species: ['rattata', 'spearow', 'ekans', 'mankey', 'sandshrew'] },
  route_24_25: { minLevel: 11, maxLevel: 15, species: ['oddish', 'abra', 'pidgey', 'caterpie', 'weedle', 'bellsprout'] },
  route_5_6: { minLevel: 13, maxLevel: 16, species: ['pidgey', 'meowth', 'oddish', 'mankey', 'psyduck'] },
  route_9_10: { minLevel: 16, maxLevel: 20, species: ['spearow', 'ekans', 'voltorb', 'sandshrew', 'nidoran-m'] },
  rock_tunnel: { minLevel: 17, maxLevel: 21, species: ['zubat', 'geodude', 'machop', 'onix'] },
  pokemon_tower: { minLevel: 20, maxLevel: 25, species: ['gastly', 'haunter', 'cubone'] },
  route_8_7: { minLevel: 19, maxLevel: 24, species: ['pidgey', 'meowth', 'growlithe', 'vulpix', 'ekans', 'abra'] },
  route_12_15: { minLevel: 24, maxLevel: 30, species: ['oddish', 'gloom', 'venonat', 'pidgeotto', 'ditto', 'farfetchd'] },
  safari_zone: { minLevel: 25, maxLevel: 32, species: ['nidorino', 'nidorina', 'exeggcute', 'rhyhorn', 'scyther', 'pinsir', 'kangaskhan', 'tauros', 'chansey', 'dratini'] },
  route_21_sea: { minLevel: 28, maxLevel: 35, species: ['tentacool', 'tentacruel', 'magikarp', 'staryu', 'horsea', 'tangela'] },
  pokemon_mansion: { minLevel: 30, maxLevel: 38, species: ['growlithe', 'vulpix', 'ponyta', 'koffing', 'grimer', 'magmar'] },
  route_22_23: { minLevel: 34, maxLevel: 42, species: ['spearow', 'fearow', 'mankey', 'primeape', 'arbok', 'sandslash'] },
  victory_road: { minLevel: 38, maxLevel: 46, species: ['onix', 'machoke', 'graveler', 'golbat', 'marowak', 'primeape'] },
};

export interface KantoTrainerBattleDef {
  id: string;
  leaderName: string;
  leaderSpriteId: string;
  badgeName?: string;
  isGym: boolean;
  keepExactLevels?: boolean;
  voiceGroup?: VoiceGroup;
  posePrefix?: string;
  powerTier?: 'weak' | 'normal' | 'strong';
  prizeMoney: number;
  introLines: string[];
  victoryLines: string[];
  roster: Array<{ speciesId: string; level: number }>;
  grantKeyItem?: string;
  grantStoryFlag?: string;
  isChampion?: boolean;
}

/**
 * Authentic Pokémon FireRed trainers, Team Rocket bosses, Gym Leaders 3-8,
 * Elite Four (Lorelei, Bruno, Agatha, Lance), and Champion Blue.
 */
export const KANTO_TRAINER_BATTLES: Record<string, KantoTrainerBattleDef> = {
  // === ACT 1-2: VIRIDIAN FOREST, ROUTE 3, MT. MOON, NUGGET BRIDGE ===
  trainer_forest_sammy: {
    id: 'trainer_forest_sammy',
    leaderName: 'BUG CATCHER SAMMY',
    leaderSpriteId: 'npc_youngster',
    isGym: false,
    keepExactLevels: true,
    voiceGroup: 'joey',
    posePrefix: 'bugcatcher',
    powerTier: 'weak',
    prizeMoney: 160,
    introLines: ['BUG CATCHER SAMMY: Hey, wait up! What\'s the hurry? Let\'s battle!'],
    victoryLines: ['BUG CATCHER SAMMY: I give! You\'re good at this!'],
    roster: [
      { speciesId: 'weedle', level: 5 },
      { speciesId: 'caterpie', level: 5 },
    ],
  },
  trainer_forest_rick: {
    id: 'trainer_forest_rick',
    leaderName: 'BUG CATCHER RICK',
    leaderSpriteId: 'npc_youngster',
    isGym: false,
    keepExactLevels: true,
    voiceGroup: 'joey',
    posePrefix: 'bugcatcher',
    powerTier: 'weak',
    prizeMoney: 180,
    introLines: ['BUG CATCHER RICK: Hey! You have POKéMON! Come on, let\'s battle \'em!'],
    victoryLines: ['BUG CATCHER RICK: No! My bug squad couldn\'t hack it!'],
    roster: [
      { speciesId: 'caterpie', level: 5 },
      { speciesId: 'weedle', level: 6 },
    ],
  },
  trainer_route3_lass: {
    id: 'trainer_route3_lass',
    leaderName: 'LASS JANICE',
    leaderSpriteId: 'npc_trainer_female',
    isGym: false,
    keepExactLevels: true,
    voiceGroup: 'trainer_female',
    posePrefix: 'lass',
    powerTier: 'weak',
    prizeMoney: 240,
    introLines: ['LASS JANICE: Excuse me! You looked at me, didn\'t you?'],
    victoryLines: ['LASS JANICE: You\'re mean!'],
    roster: [
      { speciesId: 'pidgey', level: 8 },
      { speciesId: 'nidoran-f', level: 8 },
    ],
  },
  trainer_mtmoon_rocket: {
    id: 'trainer_mtmoon_rocket',
    leaderName: 'TEAM ROCKET GRUNT',
    leaderSpriteId: 'npc_brock',
    isGym: false,
    keepExactLevels: true,
    voiceGroup: 'brock',
    posePrefix: 'rocket',
    powerTier: 'normal',
    prizeMoney: 420,
    introLines: ['TEAM ROCKET GRUNT: We, TEAM ROCKET, shall find the fossils, revive and sell them for cash!'],
    victoryLines: ['TEAM ROCKET GRUNT: Urgh! Now I\'m mad!'],
    roster: [
      { speciesId: 'rattata', level: 11 },
      { speciesId: 'zubat', level: 12 },
    ],
  },
  trainer_mtmoon_miguel: {
    id: 'trainer_mtmoon_miguel',
    leaderName: 'SUPER NERD MIGUEL',
    leaderSpriteId: 'npc_camper',
    isGym: false,
    keepExactLevels: true,
    voiceGroup: 'joey',
    posePrefix: 'camper',
    powerTier: 'normal',
    prizeMoney: 480,
    introLines: ['SUPER NERD MIGUEL: Hey, stop! I found these fossils! They\'re both mine!'],
    victoryLines: ['SUPER NERD MIGUEL: Okay! I\'ll share! You can take the HELIX FOSSIL!'],
    roster: [
      { speciesId: 'grimer', level: 12 },
      { speciesId: 'voltorb', level: 12 },
      { speciesId: 'koffing', level: 12 },
    ],
  },
  trainer_nugget_rocket: {
    id: 'trainer_nugget_rocket',
    leaderName: 'ROCKET RECRUITER',
    leaderSpriteId: 'npc_brock',
    isGym: false,
    keepExactLevels: true,
    voiceGroup: 'brock',
    posePrefix: 'rocket',
    powerTier: 'normal',
    prizeMoney: 650,
    introLines: [
      'Congratulations! You beat our five contest trainers! You just earned a fabulous NUGGET!',
      'By the way, how would you like to join TEAM ROCKET? No? Then I\'ll make you!',
    ],
    victoryLines: ['TEAM ROCKET: Arrgh! With your ability, you could become a top leader in TEAM ROCKET!'],
    roster: [
      { speciesId: 'ekans', level: 15 },
      { speciesId: 'zubat', level: 15 },
    ],
  },

  // === ACT 3: S.S. ANNE & VERMILION GYM (LT. SURGE) ===
  trainer_ssanne_sailor: {
    id: 'trainer_ssanne_sailor',
    leaderName: 'SAILOR HUEY',
    leaderSpriteId: 'npc_brock',
    isGym: false,
    keepExactLevels: true,
    voiceGroup: 'brock',
    posePrefix: 'sailor',
    powerTier: 'normal',
    prizeMoney: 640,
    introLines: ['SAILOR HUEY: Matey! You\'re walking the plank if you lose to my crew!'],
    victoryLines: ['SAILOR HUEY: Argh! Beaten by a landlubber!'],
    roster: [
      { speciesId: 'tentacool', level: 18 },
      { speciesId: 'staryu', level: 18 },
    ],
  },
  gym_surge: {
    id: 'gym_surge',
    leaderName: 'LT. SURGE',
    leaderSpriteId: 'npc_brock',
    badgeName: 'Thunder Badge',
    isGym: true,
    keepExactLevels: true,
    voiceGroup: 'brock',
    powerTier: 'normal',
    prizeMoney: 2400,
    introLines: [
      'LT. SURGE: Hey, kid! What do you think you\'re doing here?',
      'You won\'t live long in combat! Not with your puny power! Electric POKéMON saved me during the war!',
      'They zapped my enemies into paralysis! The same as I\'ll do to you!',
    ],
    victoryLines: [
      'LT. SURGE: Whoa! You\'re the real deal, kid! Fine, then, take the THUNDER BADGE!',
      'A little word of advice, kid! Electricity is sure powerful, but keep training for the battles ahead!',
    ],
    roster: [
      { speciesId: 'voltorb', level: 21 },
      { speciesId: 'pikachu', level: 18 },
      { speciesId: 'raichu', level: 24 },
    ],
  },

  // === ACT 4: ROUTE 9-10, ROCK TUNNEL, POKéMON TOWER, ROUTE 8, ROCKET HIDEOUT, CELADON GYM ===
  trainer_route9_hiker: {
    id: 'trainer_route9_hiker',
    leaderName: 'HIKER JEREMY',
    leaderSpriteId: 'npc_brock',
    isGym: false,
    keepExactLevels: true,
    voiceGroup: 'brock',
    posePrefix: 'hiker',
    powerTier: 'normal',
    prizeMoney: 720,
    introLines: ['HIKER JEREMY: Hahaha! Think your POKéMON can climb ROCK TUNNEL? Prove it!'],
    victoryLines: ['HIKER JEREMY: Whoa! You\'re tougher than granite!'],
    roster: [
      { speciesId: 'machop', level: 20 },
      { speciesId: 'onix', level: 20 },
    ],
  },
  trainer_rocktunnel_maniac: {
    id: 'trainer_rocktunnel_maniac',
    leaderName: 'POKéMANIAC ASHTON',
    leaderSpriteId: 'npc_aide',
    isGym: false,
    keepExactLevels: true,
    voiceGroup: 'joey',
    posePrefix: 'camper',
    powerTier: 'normal',
    prizeMoney: 950,
    introLines: ['POKéMANIAC ASHTON: Hey! Look at my rare POKéMON I caught in the caves!'],
    victoryLines: ['POKéMANIAC ASHTON: Aw, my precious CUBONE and SLOWPOKE!'],
    roster: [
      { speciesId: 'cubone', level: 23 },
      { speciesId: 'slowpoke', level: 23 },
    ],
  },
  trainer_tower_rocket: {
    id: 'trainer_tower_rocket',
    leaderName: 'TOWER ROCKET GRUNT',
    leaderSpriteId: 'npc_brock',
    isGym: false,
    keepExactLevels: true,
    voiceGroup: 'brock',
    posePrefix: 'rocket',
    powerTier: 'normal',
    prizeMoney: 960,
    introLines: ['TEAM ROCKET GRUNT: You\'re not saving anyone, kid! MR. FUJI is ours!'],
    victoryLines: ['TEAM ROCKET GRUNT: Ack! Fine, go talk to the old man!'],
    grantStoryFlag: 'tower_rocket_cleared',
    roster: [
      { speciesId: 'zubat', level: 25 },
      { speciesId: 'golbat', level: 25 },
      { speciesId: 'rattata', level: 25 },
    ],
  },
  trainer_route8_gambler: {
    id: 'trainer_route8_gambler',
    leaderName: 'GAMBLER RICH',
    leaderSpriteId: 'npc_aide',
    isGym: false,
    keepExactLevels: true,
    voiceGroup: 'brock',
    posePrefix: 'sailor',
    powerTier: 'normal',
    prizeMoney: 1680,
    introLines: ['GAMBLER RICH: All right! Roll the dice! Let\'s see who wins this wager!'],
    victoryLines: ['GAMBLER RICH: Dang! Came up short!'],
    roster: [
      { speciesId: 'growlithe', level: 24 },
      { speciesId: 'vulpix', level: 24 },
    ],
  },
  trainer_hideout_grunt: {
    id: 'trainer_hideout_grunt',
    leaderName: 'HIDEOUT ROCKET GRUNT',
    leaderSpriteId: 'npc_brock',
    isGym: false,
    keepExactLevels: true,
    voiceGroup: 'brock',
    posePrefix: 'rocket',
    powerTier: 'normal',
    prizeMoney: 920,
    introLines: ['TEAM ROCKET GRUNT: Intruder alert! Nobody gets past me to BOSS GIOVANNI!'],
    victoryLines: ['TEAM ROCKET GRUNT: No! The BOSS is going to be furious!'],
    roster: [
      { speciesId: 'raticate', level: 24 },
      { speciesId: 'koffing', level: 24 },
    ],
  },
  boss_giovanni_hideout: {
    id: 'boss_giovanni_hideout',
    leaderName: 'BOSS GIOVANNI',
    leaderSpriteId: 'npc_brock',
    isGym: true,
    keepExactLevels: true,
    voiceGroup: 'brock',
    powerTier: 'strong',
    prizeMoney: 2900,
    introLines: [
      'GIOVANNI: So! I must say, I am impressed you got here.',
      'TEAM ROCKET captures POKéMON from around the world. They are important tools for keeping our criminal enterprise going.',
      'For your insolence, you will feel a world of pain!',
    ],
    victoryLines: [
      'GIOVANNI: WHAT! This cannot be! I see that you raise POKéMON with utmost care.',
      'A child like you would never understand what I hope to achieve. I shall step aside this time! Here — take the SILPH SCOPE!',
    ],
    grantKeyItem: 'silph_scope',
    grantStoryFlag: 'hideout_giovanni_defeated',
    roster: [
      { speciesId: 'onix', level: 25 },
      { speciesId: 'rhyhorn', level: 24 },
      { speciesId: 'kangaskhan', level: 29 },
    ],
  },
  gym_erika: {
    id: 'gym_erika',
    leaderName: 'ERIKA',
    leaderSpriteId: 'npc_mrs_charming',
    badgeName: 'Rainbow Badge',
    isGym: true,
    keepExactLevels: true,
    voiceGroup: 'trainer_female',
    powerTier: 'normal',
    prizeMoney: 2900,
    introLines: [
      'ERIKA: Hello... Lovely weather, isn\'t it? It\'s so pleasant... Oh, dear... I must have dozed off.',
      'My name is ERIKA. I am the LEADER of the CELADON GYM. I am a student of the art of flower arranging.',
      'My POKéMON are solely of the Grass type. Oh, I\'m sorry, I had no idea you wished to challenge me. Very well, but I shall not lose!',
    ],
    victoryLines: [
      'ERIKA: Oh! I concede defeat. You are remarkably strong.',
      'I must confer on you the RAINBOW BADGE! Please cherish it!',
    ],
    roster: [
      { speciesId: 'victreebel', level: 29 },
      { speciesId: 'tangela', level: 24 },
      { speciesId: 'vileplume', level: 29 },
    ],
  },

  // === ACT 5: SILPH CO., SAFFRON GYM (SABRINA), FUCHSIA GYM (KOGA) ===
  boss_giovanni_silph: {
    id: 'boss_giovanni_silph',
    leaderName: 'BOSS GIOVANNI',
    leaderSpriteId: 'npc_brock',
    isGym: true,
    keepExactLevels: true,
    voiceGroup: 'brock',
    powerTier: 'strong',
    prizeMoney: 4100,
    introLines: [
      'GIOVANNI: Ah, RED! So we meet again! The PRESIDENT and I are discussing a vital business proposition.',
      'Keep your nose out of grown-up matters... Or experience a world of pain!',
    ],
    victoryLines: [
      'GIOVANNI: Arrgh!! Blast it all! You ruined our plans for SILPH CO.!',
      'TEAM ROCKET will never fall! Go speak with the SILPH PRESIDENT — you\'ve earned your reward.',
    ],
    grantStoryFlag: 'silph_giovanni_defeated',
    roster: [
      { speciesId: 'nidorino', level: 37 },
      { speciesId: 'kangaskhan', level: 35 },
      { speciesId: 'rhyhorn', level: 37 },
      { speciesId: 'nidoqueen', level: 41 },
    ],
  },
  gym_sabrina: {
    id: 'gym_sabrina',
    leaderName: 'SABRINA',
    leaderSpriteId: 'npc_misty',
    badgeName: 'Marsh Badge',
    isGym: true,
    keepExactLevels: true,
    voiceGroup: 'trainer_female',
    powerTier: 'strong',
    prizeMoney: 4300,
    introLines: [
      'SABRINA: I had a vision of your arrival! I have had psychic powers since I was a child.',
      'I dislike fighting, but if you wish, I will show you my powers!',
    ],
    victoryLines: [
      'SABRINA: Your power... it far exceeds what I foresaw! Maybe it isn\'t possible to fully predict what the future holds.',
      'Okay, you win. You earned yourself the MARSH BADGE!',
    ],
    roster: [
      { speciesId: 'kadabra', level: 38 },
      { speciesId: 'mr-mime', level: 37 },
      { speciesId: 'venomoth', level: 38 },
      { speciesId: 'alakazam', level: 43 },
    ],
  },
  gym_koga: {
    id: 'gym_koga',
    leaderName: 'KOGA',
    leaderSpriteId: 'npc_brock',
    badgeName: 'Soul Badge',
    isGym: true,
    keepExactLevels: true,
    voiceGroup: 'brock',
    powerTier: 'strong',
    prizeMoney: 4300,
    introLines: [
      'KOGA: Fwahahaha! A mere child like you dares to challenge me?',
      'The very idea makes me shiver with mirth! Very well, I shall show you true terror as a ninja master!',
      'Poison brings steady doom! Sleep renders foes helpless! Despair to the creeping horror of Poison-type POKéMON!',
    ],
    victoryLines: [
      'KOGA: Humph! You have proven your worth! Here! Take the SOUL BADGE!',
      'Now that you have the SOUL BADGE, you can SURF across the sea to CINNABAR ISLAND!',
    ],
    roster: [
      { speciesId: 'koffing', level: 37 },
      { speciesId: 'muk', level: 39 },
      { speciesId: 'koffing', level: 37 },
      { speciesId: 'weezing', level: 43 },
    ],
  },

  // === ACT 6: ROUTE 21 SEA, POKéMON MANSION, CINNABAR GYM (BLAINE), VIRIDIAN GYM (GIOVANNI) ===
  trainer_sea_swimmer: {
    id: 'trainer_sea_swimmer',
    leaderName: 'SWIMMER SPENCER',
    leaderSpriteId: 'npc_swimmer',
    isGym: false,
    keepExactLevels: true,
    voiceGroup: 'joey',
    posePrefix: 'sailor',
    powerTier: 'normal',
    prizeMoney: 1200,
    introLines: ['SWIMMER SPENCER: The sea between PALLET and CINNABAR is rough! Can you handle my Water team?'],
    victoryLines: ['SWIMMER SPENCER: Glub... washed out!'],
    roster: [
      { speciesId: 'seadra', level: 33 },
      { speciesId: 'tentacruel', level: 34 },
    ],
  },
  trainer_mansion_burglar: {
    id: 'trainer_mansion_burglar',
    leaderName: 'BURGLAR ARNIE',
    leaderSpriteId: 'npc_brock',
    isGym: false,
    keepExactLevels: true,
    voiceGroup: 'brock',
    posePrefix: 'rocket',
    powerTier: 'normal',
    prizeMoney: 1850,
    introLines: ['BURGLAR ARNIE: Whoa, kid! You\'re trespassing in my looting spot!'],
    victoryLines: ['BURGLAR ARNIE: Ouch! The SECRET KEY is just up ahead, take it!'],
    roster: [
      { speciesId: 'charmander', level: 34 },
      { speciesId: 'charmeleon', level: 36 },
    ],
  },
  gym_blaine: {
    id: 'gym_blaine',
    leaderName: 'BLAINE',
    leaderSpriteId: 'npc_oak',
    badgeName: 'Volcano Badge',
    isGym: true,
    keepExactLevels: true,
    voiceGroup: 'brock',
    powerTier: 'strong',
    prizeMoney: 4700,
    introLines: [
      'BLAINE: Hah! I am BLAINE, the red-hot LEADER of CINNABAR GYM!',
      'My fiery POKéMON are all rough and ready with intense heat! They incinerate all challengers!',
      'Hah! You better have BURN HEAL!',
    ],
    victoryLines: [
      'BLAINE: I have burned down to nothing! Not even ashes remain!',
      'You have earned the VOLCANO BADGE! Now head back to VIRIDIAN CITY for the final 8th GYM!',
    ],
    roster: [
      { speciesId: 'growlithe', level: 42 },
      { speciesId: 'ponyta', level: 40 },
      { speciesId: 'rapidash', level: 42 },
      { speciesId: 'arcanine', level: 47 },
    ],
  },
  gym_giovanni: {
    id: 'gym_giovanni',
    leaderName: 'LEADER GIOVANNI',
    leaderSpriteId: 'npc_brock',
    badgeName: 'Earth Badge',
    isGym: true,
    keepExactLevels: true,
    voiceGroup: 'brock',
    powerTier: 'strong',
    prizeMoney: 5000,
    introLines: [
      'GIOVANNI: Fwahahaha! Welcome to my hideout! It shall be so until I can restore TEAM ROCKET to its former glory.',
      'But, you have found me again. So be it. This time, I\'m not holding back!',
      'Once more, you shall face GIOVANNI, the greatest TRAINER!',
    ],
    victoryLines: [
      'GIOVANNI: Ha! That was a truly intense fight. You have won! As proof, here is the EARTH BADGE!',
      'Having lost in this fashion, I can\'t face my underlings. TEAM ROCKET is finished forever! Go challenge the INDIGO PLATEAU POKéMON LEAGUE!',
    ],
    roster: [
      { speciesId: 'rhyhorn', level: 45 },
      { speciesId: 'dugtrio', level: 42 },
      { speciesId: 'nidoqueen', level: 44 },
      { speciesId: 'nidoking', level: 45 },
      { speciesId: 'rhydon', level: 50 },
    ],
  },

  // === ACT 7: VICTORY ROAD & INDIGO PLATEAU ELITE FOUR + CHAMPION BLUE ===
  trainer_vr_cooltrainer: {
    id: 'trainer_vr_cooltrainer',
    leaderName: 'COOLTRAINER NAOMI',
    leaderSpriteId: 'npc_trainer_female',
    isGym: false,
    keepExactLevels: true,
    voiceGroup: 'trainer_female',
    posePrefix: 'lass',
    powerTier: 'strong',
    prizeMoney: 2200,
    introLines: ['COOLTRAINER NAOMI: Only TRAINERS with all 8 BADGES can survive VICTORY ROAD! Show me your strength!'],
    victoryLines: ['COOLTRAINER NAOMI: Incredible! You really are ready for the ELITE FOUR!'],
    roster: [
      { speciesId: 'persian', level: 42 },
      { speciesId: 'ponyta', level: 42 },
      { speciesId: 'rapidash', level: 43 },
      { speciesId: 'vulpix', level: 42 },
      { speciesId: 'ninetales', level: 44 },
    ],
  },
  e4_lorelei: {
    id: 'e4_lorelei',
    leaderName: 'ELITE FOUR LORELEI',
    leaderSpriteId: 'npc_misty',
    isGym: true,
    keepExactLevels: true,
    voiceGroup: 'trainer_female',
    powerTier: 'strong',
    prizeMoney: 5400,
    introLines: [
      'LORELEI: Welcome to the POKéMON LEAGUE! I am LORELEI of the ELITE FOUR.',
      'No one can best me when it comes to icy POKéMON. Freezing moves are powerful — your POKéMON will be at my mercy when they are frozen solid!',
      'Hahaha! Are you ready?!',
    ],
    victoryLines: [
      'LORELEI: ...Things shouldn\'t be this way! You\'re better than I thought.',
      'Go on ahead! You only got a taste of the POKéMON LEAGUE\'s power!',
    ],
    grantStoryFlag: 'e4_lorelei_beaten',
    roster: [
      { speciesId: 'dewgong', level: 52 },
      { speciesId: 'cloyster', level: 51 },
      { speciesId: 'slowbro', level: 52 },
      { speciesId: 'jynx', level: 54 },
      { speciesId: 'lapras', level: 54 },
    ],
  },
  e4_bruno: {
    id: 'e4_bruno',
    leaderName: 'ELITE FOUR BRUNO',
    leaderSpriteId: 'npc_brock',
    isGym: true,
    keepExactLevels: true,
    voiceGroup: 'brock',
    powerTier: 'strong',
    prizeMoney: 5600,
    introLines: [
      'BRUNO: I am BRUNO of the ELITE FOUR! Through rigorous training, people and POKéMON can become stronger without limit.',
      'I\'ve lived and trained with my Fighting POKéMON! And that will never change!',
      'RED! We will grind you down with our superior power! Hoo hah!',
    ],
    victoryLines: [
      'BRUNO: Why? How could I lose?!',
      'My job is done. Go face your next challenge!',
    ],
    grantStoryFlag: 'e4_bruno_beaten',
    roster: [
      { speciesId: 'onix', level: 51 },
      { speciesId: 'hitmonchan', level: 53 },
      { speciesId: 'hitmonlee', level: 53 },
      { speciesId: 'onix', level: 54 },
      { speciesId: 'machamp', level: 56 },
    ],
  },
  e4_agatha: {
    id: 'e4_agatha',
    leaderName: 'ELITE FOUR AGATHA',
    leaderSpriteId: 'npc_mrs_charming',
    isGym: true,
    keepExactLevels: true,
    voiceGroup: 'trainer_female',
    powerTier: 'strong',
    prizeMoney: 5800,
    introLines: [
      'AGATHA: I am AGATHA of the ELITE FOUR. I hear OAK\'s taken a lot of interest in you, child.',
      'That old duff was once tough and handsome — that was decades ago! Now he just wants to fiddle with his POKéDEX.',
      'He\'s wrong! POKéMON are for battling! RED! I\'ll show you how a real TRAINER battles!',
    ],
    victoryLines: [
      'AGATHA: Woo-hoo! You\'re something special, child!',
      'You win! I see what the old duff sees in you now. I have nothing else to say. Run along now, child!',
    ],
    grantStoryFlag: 'e4_agatha_beaten',
    roster: [
      { speciesId: 'gengar', level: 54 },
      { speciesId: 'golbat', level: 54 },
      { speciesId: 'haunter', level: 53 },
      { speciesId: 'arbok', level: 56 },
      { speciesId: 'gengar', level: 58 },
    ],
  },
  e4_lance: {
    id: 'e4_lance',
    leaderName: 'ELITE FOUR LANCE',
    leaderSpriteId: 'npc_blue',
    isGym: true,
    keepExactLevels: true,
    voiceGroup: 'brock',
    powerTier: 'strong',
    prizeMoney: 6000,
    introLines: [
      'LANCE: Ah! I\'ve heard about you, RED! I lead the ELITE FOUR. You can call me LANCE the dragon TRAINER.',
      'You know that dragons are mythical POKéMON. They\'re hard to catch and raise, but their powers are superior. They\'re virtually indestructible!',
      'Well, are you ready to lose? Your LEAGUE challenge ends with me, RED!',
    ],
    victoryLines: [
      'LANCE: That\'s it! I hate to admit it, but you are a POKéMON master!',
      'I still can\'t believe my dragons lost to you, RED. You are now the POKéMON LEAGUE CHAMPION... or you would have been, but you have one more challenge left!',
      'His name is BLUE! He beat the ELITE FOUR before you. He is the real POKéMON LEAGUE CHAMPION!',
    ],
    grantStoryFlag: 'e4_lance_beaten',
    roster: [
      { speciesId: 'gyarados', level: 56 },
      { speciesId: 'dragonair', level: 54 },
      { speciesId: 'dragonair', level: 54 },
      { speciesId: 'aerodactyl', level: 58 },
      { speciesId: 'dragonite', level: 60 },
    ],
  },
  e4_champion_blue: {
    id: 'e4_champion_blue',
    leaderName: 'CHAMPION BLUE',
    leaderSpriteId: 'npc_blue',
    isGym: true,
    keepExactLevels: true,
    voiceGroup: 'gary',
    posePrefix: 'gary',
    powerTier: 'strong',
    prizeMoney: 10000,
    isChampion: true,
    introLines: [
      'BLUE: Hey, RED! I was looking forward to seeing you here! My rival should be strong to keep me sharp.',
      'While working on my POKéDEX, I looked all over for POKéMON. Not only that, I assembled teams that would beat any POKéMON type!',
      'And now... I am the POKéMON LEAGUE CHAMPION! RED! Do you know what that means? I\'ll tell you!',
      'I am the most powerful TRAINER in the world!',
    ],
    victoryLines: [
      'BLUE: NO! That can\'t be! You beat me at my best! After all that work to become the LEAGUE CHAMP? My reign is over already? It\'s not fair!',
      'PROF. OAK: RED! So, you\'ve won! Sincerely, congratulations! You\'re the new POKéMON LEAGUE CHAMPION!',
      'You\'ve grown up so much since you first left with your partner. Come with me — let us record your team in the KANTO HALL OF FAME!',
    ],
    grantStoryFlag: 'hall_of_fame_champion',
    roster: [
      { speciesId: 'pidgeot', level: 59 },
      { speciesId: 'alakazam', level: 57 },
      { speciesId: 'rhydon', level: 59 },
      { speciesId: 'exeggutor', level: 59 },
      { speciesId: 'gyarados', level: 61 },
      { speciesId: 'charizard', level: 63 },
    ],
  },
};

export interface TownMapNode {
  mapIds: StoryMapId[];
  name: string;
  subtitle: string;
  xPct: number;
  yPct: number;
  kind: 'town' | 'city' | 'league' | 'landmark';
}

export const KANTO_TOWN_MAP_NODES: TownMapNode[] = [
  { mapIds: ['pallet_town', 'reds_house_1f', 'reds_house_2f', 'blues_house', 'oaks_lab'], name: 'PALLET TOWN', subtitle: 'Shades of your journey await!', xPct: 22, yPct: 76, kind: 'town' },
  { mapIds: ['viridian_city', 'viridian_mart', 'viridian_gym', 'route_1', 'route1_house'], name: 'VIRIDIAN CITY', subtitle: 'Earth Badge • Giovanni', xPct: 22, yPct: 58, kind: 'city' },
  { mapIds: ['pewter_city', 'pewter_pokecenter', 'pewter_gym', 'route_2', 'viridian_forest'], name: 'PEWTER CITY', subtitle: 'Boulder Badge • Brock', xPct: 22, yPct: 30, kind: 'city' },
  { mapIds: ['cerulean_city', 'cerulean_gym', 'route_3', 'mt_moon', 'route_4', 'route_24_25'], name: 'CERULEAN CITY', subtitle: 'Cascade Badge • Misty', xPct: 58, yPct: 24, kind: 'city' },
  { mapIds: ['vermilion_city', 'ss_anne', 'vermilion_gym', 'route_5_6'], name: 'VERMILION CITY', subtitle: 'Thunder Badge • Lt. Surge', xPct: 58, yPct: 62, kind: 'city' },
  { mapIds: ['lavender_town', 'pokemon_tower', 'route_9_10', 'rock_tunnel'], name: 'LAVENDER TOWN', subtitle: 'Pokémon Tower • Mr. Fuji', xPct: 82, yPct: 44, kind: 'town' },
  { mapIds: ['celadon_city', 'celadon_gym', 'rocket_hideout', 'route_8_7'], name: 'CELADON CITY', subtitle: 'Rainbow Badge • Erika', xPct: 42, yPct: 44, kind: 'city' },
  { mapIds: ['saffron_city', 'silph_co', 'saffron_gym'], name: 'SAFFRON CITY', subtitle: 'Marsh Badge • Sabrina', xPct: 58, yPct: 44, kind: 'city' },
  { mapIds: ['fuchsia_city', 'safari_zone', 'fuchsia_gym', 'route_12_15'], name: 'FUCHSIA CITY', subtitle: 'Soul Badge • Koga', xPct: 54, yPct: 82, kind: 'city' },
  { mapIds: ['cinnabar_island', 'pokemon_mansion', 'cinnabar_gym', 'route_21_sea'], name: 'CINNABAR ISLAND', subtitle: 'Volcano Badge • Blaine', xPct: 22, yPct: 92, kind: 'city' },
  { mapIds: ['indigo_plateau', 'victory_road', 'route_22_23', 'league_lorelei', 'league_bruno', 'league_agatha', 'league_lance', 'league_champion'], name: 'INDIGO PLATEAU', subtitle: 'Pokémon League • Elite Four & Champion', xPct: 10, yPct: 22, kind: 'league' },
];

export function getNextFireRedObjective(ctx: {
  badges: string[];
  keyItems: string[];
  storyFlags: string[];
  hallOfFameCount: number;
}): string {
  const hasBadge = (b: string) => ctx.badges.includes(b);
  const hasKey = (k: string) => ctx.keyItems.includes(k);
  const hasFlag = (f: string) => ctx.storyFlags.includes(f);

  if (ctx.hallOfFameCount > 0) {
    return 'KANTO CHAMPION! Complete your 151 POKéDEX or rematch the INDIGO LEAGUE anytime!';
  }
  if (!hasKey('pokedex')) {
    if (hasKey('oaks_parcel')) return 'Deliver OAK\'S PARCEL back to PROF. OAK in PALLET TOWN LAB to receive your POKéDEX!';
    return 'Head north through ROUTE 1 to VIRIDIAN POKé MART to pick up OAK\'S PARCEL!';
  }
  if (!hasBadge('Boulder Badge')) {
    return 'Travel north through ROUTE 2 & VIRIDIAN FOREST to PEWTER CITY and defeat BROCK!';
  }
  if (!hasBadge('Cascade Badge')) {
    return 'Go east from PEWTER CITY through ROUTE 3 & MT. MOON to CERULEAN CITY and defeat MISTY!';
  }
  if (!hasKey('ss_ticket')) {
    return 'Cross NUGGET BRIDGE north of CERULEAN CITY (ROUTE 24-25) to visit BILL and earn the S.S. TICKET!';
  }
  if (!hasKey('hm01_cut')) {
    return 'Head south from CERULEAN CITY to VERMILION CITY and board the S.S. ANNE to get HM01 CUT!';
  }
  if (!hasBadge('Thunder Badge')) {
    return 'Challenge LT. SURGE inside VERMILION CITY GYM for the THUNDER BADGE!';
  }
  if (!hasBadge('Rainbow Badge')) {
    return 'Head east from CERULEAN through ROCK TUNNEL → LAVENDER → ROUTE 8 to CELADON CITY and defeat ERIKA!';
  }
  if (!hasKey('silph_scope')) {
    return 'Infiltrate the ROCKET HIDEOUT in CELADON CITY and defeat GIOVANNI for the SILPH SCOPE!';
  }
  if (!hasKey('poke_flute')) {
    return 'Climb POKéMON TOWER in LAVENDER TOWN to rescue MR. FUJI and receive the POKé FLUTE!';
  }
  if (!hasKey('tea')) {
    return 'Get TEA from the old lady in CELADON CITY to quench the thirsty SAFFRON CITY GATE guards!';
  }
  if (!hasFlag('silph_giovanni_defeated')) {
    return 'Enter SAFFRON CITY and liberate SILPH CO. from TEAM ROCKET BOSS GIOVANNI (earn the MASTER BALL!).';
  }
  if (!hasBadge('Marsh Badge')) {
    return 'Challenge SABRINA inside SAFFRON CITY GYM for the MARSH BADGE!';
  }
  if (!hasBadge('Soul Badge')) {
    return 'Wake SNORLAX on ROUTE 12-15 (east of VERMILION) with the POKé FLUTE, reach FUCHSIA CITY, and defeat KOGA!';
  }
  if (!hasKey('hm03_surf')) {
    return 'Explore the SAFARI ZONE in FUCHSIA CITY and talk to the WARDEN for HM03 SURF!';
  }
  if (!hasKey('secret_key')) {
    return 'Surf south across ROUTE 21 SEA to CINNABAR ISLAND and find the SECRET KEY in POKéMON MANSION!';
  }
  if (!hasBadge('Volcano Badge')) {
    return 'Unlock CINNABAR GYM with the SECRET KEY and defeat BLAINE for the VOLCANO BADGE!';
  }
  if (!hasBadge('Earth Badge')) {
    return 'Return to VIRIDIAN CITY GYM (now open!) and defeat GIOVANNI for your 8th and final EARTH BADGE!';
  }
  return 'Head west from VIRIDIAN CITY via ROUTE 22-23 & VICTORY ROAD to INDIGO PLATEAU and conquer the ELITE FOUR & CHAMPION BLUE!';
}
