import {
  checkEvolution,
  pickRandomArenaEnemy,
  RandomEncounter,
} from '../data/evolutions';
import { getMoveUnlockLevel, isMoveUnlocked, MOVES, MoveDef } from '../data/moves';
import { ALL_SPECIES_SORTED, POKEMON_SPECIES, PokemonSpecies } from '../data/pokemon';
import {
  applyAccuracyDeviation,
  calcBattleXpReward,
  calculateDamage,
  computeBattleStats,
  xpRequiredForLevel,
} from '../data/stats';
import { getTypeMultiplier, TYPE_COLORS } from '../data/types';
import { AudioManager } from '../engine/audio';
import { InputManager } from '../engine/input';
import { drawPokemonSprite, preloadPokemonSprites } from '../sprites/spriteRenderer';
import { drawAttackEffect, drawTeleportWarpEffect, preloadVfxSprites } from '../sprites/vfxRenderer';
import {
  ActiveAttack,
  createPartyMember,
  Fighter,
  FloatingText,
  Particle,
  PartyMember,
  PokeballProjectile,
} from './entities';
import {
  POKEBALL_CUTSCENE_DURATION,
  PokeballCutsceneState,
  renderPokeballCutscene,
} from './pokeballCutscene';
import {
  ALL_SCREAM_IDS,
  FATALITY_CUTSCENE_DURATION,
  FatalityCutsceneState,
  pickFatalityVariantForSpecies,
  pickRandomScreamForGender,
  preloadFatalitySprites,
  renderFatalityCutscene,
  VOICE_WINS_IDS,
} from './fatalityCutscene';
import {
  EVOLUTION_CUTSCENE_DURATION,
  EvolutionCutsceneState,
  renderEvolutionCutscene,
} from './evolutionCutscene';

export type ItemKind = 'potion' | 'pokeball';

export interface BattleUiSnapshot {
  basicMoveName: string;
  selectedMoveName: string;
  selectedMoveMp: number;
  selectedItem: ItemKind;
  potions: number;
  pokeballs: number;
  canAdvance: boolean;
}

const ARENA = {
  left: 24,
  top: 78,
  right: 696,
  bottom: 408,
};

const PASSIVE_MP_PER_SEC = 1.0;
const PASSIVE_STAMINA_PER_SEC = 2.5;
const JUMP_STAMINA_COST = 8;
const MAX_FLY_ENERGY = 100;
const FLY_DRAIN_PER_SEC = 4.0;
const FLY_REGEN_PER_SEC = 1.0;
const FLY_HOVER_Z = 42;

/**
 * Level-scaled energy charge rate:
 *   Lv 1  ->  2 EN/sec
 *   Lv 70 -> 25 EN/sec
 */
function getChargeMpPerSec(level: number): number {
  const clamped = Math.max(1, level);
  return 2 + ((clamped - 1) / 69) * 23;
}

export class BattleScene {
  private party: PartyMember[] = [];
  private activePartyIndex = 0;
  private selectedMoveIndex = 1;
  private winStreak = 0;
  private currentEncounter: RandomEncounter = {
    species: POKEMON_SPECIES.pidgey,
    level: 1,
    isRare: false,
    arenaTheme: 'grass',
  };
  private caughtNames: string[] = [];

  private selectedItem: ItemKind = 'potion';
  private potions = 5;
  private ethers = 5;
  private pokeballCount = 10;

  private player!: Fighter;
  private enemy!: Fighter;

  private attacks: ActiveAttack[] = [];
  private pokeballs: PokeballProjectile[] = [];
  private particles: Particle[] = [];
  private floatingTexts: FloatingText[] = [];

  private nextAttackId = 1;
  private shakeTimer = 0;
  private shakeIntensity = 0;
  private hitstopTimer = 0;
  private bannerText = '';
  private bannerTimer = 0;
  private state: 'fighting' | 'victory' | 'defeat' = 'fighting';
  private isPaused = false;
  private menuOpen = false;
  private awaitingDraft = true;
  private battleMode: 'arena' | 'story_wild' = 'arena';
  private switchCutscene: PokeballCutsceneState | null = null;
  private fatalityCutscene: FatalityCutsceneState | null = null;
  private evolutionCutscene: EvolutionCutsceneState | null = null;
  private pendingStoryVictoryChoice: { enemyName: string; pokeballs: number } | null = null;
  private enemyTotalBattleXp = 0;
  private enemyXpGrantedSoFar = 0;
  private speciesDefeatCount = new Map<string, number>();
  private preBattlePartySnapshot: Array<{
    species: PokemonSpecies;
    level: number;
    xp: number;
    stats: PartyMember['stats'];
  }> | null = null;
  private onMenuToggle?: (open: boolean) => void;
  private onDraftRequest?: () => void;
  private onStoryVictoryChoice?: (enemyName: string, pokeballs: number) => void;
  private onStoryBattleExit?: () => void;
  private onStoryBattleDefeat?: (revertedEvolution: boolean) => void;

  constructor(
    private readonly input: InputManager,
    private readonly audio: AudioManager,
  ) {
    this.audio.preload([
      'melee_slash',
      'dash_tackle',
      'fire_cast',
      'fire_beam',
      'water_cast',
      'grass_cast',
      'electric_cast',
      'electric_beam',
      'aoe_burst',
      'hit_normal',
      'hit_super',
      'pokeball_throw',
      'catch_success',
      'switch_pokemon',
      'voice_finish_him',
      'voice_fatality',
      ...ALL_SCREAM_IDS,
      ...VOICE_WINS_IDS,
    ]);
    preloadPokemonSprites(Object.keys(POKEMON_SPECIES));
    preloadVfxSprites();
    preloadFatalitySprites();
    this.setupInitialBackdrop();
  }

  private storyParty: PartyMember[] = [];
  private storyActiveIndex = 0;
  private readonly STORY_SAVE_KEY = 'pokemonbattle_story_save_v1';

  private setupInitialBackdrop(): void {
    this.loadStoryState();
    this.party = this.storyParty;
    this.activePartyIndex = this.storyActiveIndex;
    this.awaitingDraft = true;
    this.spawnNextRandomEncounter(true);
  }

  public enterStoryMode(): void {
    if (this.storyParty.length === 0) {
      this.loadStoryState();
    }
    this.battleMode = 'story_wild';
    this.party = this.storyParty;
    this.activePartyIndex = Math.min(this.storyActiveIndex, Math.max(0, this.storyParty.length - 1));
  }

  public resetStorySave(): void {
    try {
      window.localStorage.removeItem(this.STORY_SAVE_KEY);
    } catch {
      // ignore storage errors
    }
    this.storyParty = [createPartyMember(POKEMON_SPECIES.charmander, 5)];
    this.storyActiveIndex = 0;
    this.caughtNames = [];
    this.speciesDefeatCount.clear();
    this.potions = 5;
    this.ethers = 5;
    this.pokeballCount = 10;
    this.party = this.storyParty;
    this.activePartyIndex = 0;
    this.saveStoryState();
  }

  public saveStoryState(): void {
    if (this.party === this.storyParty) {
      this.storyActiveIndex = this.activePartyIndex;
    }
    try {
      const payload = {
        activeIndex: this.storyActiveIndex,
        potions: this.potions,
        ethers: this.ethers,
        pokeballCount: this.pokeballCount,
        caughtNames: this.caughtNames,
        speciesDefeatCount: Array.from(this.speciesDefeatCount.entries()),
        party: this.storyParty.map((m) => ({
          speciesId: m.species.id,
          gender: m.gender,
          level: m.level,
          xp: m.xp,
          hp: m.hp,
          mp: m.mp,
          stamina: m.stamina,
        })),
      };
      window.localStorage.setItem(this.STORY_SAVE_KEY, JSON.stringify(payload));
    } catch {
      // ignore storage quota/privacy errors
    }
  }

  private loadStoryState(): void {
    try {
      const raw = window.localStorage.getItem(this.STORY_SAVE_KEY);
      if (raw) {
        const data = JSON.parse(raw) as {
          activeIndex?: number;
          potions?: number;
          ethers?: number;
          pokeballCount?: number;
          caughtNames?: string[];
          speciesDefeatCount?: Array<[string, number]>;
          party?: Array<{
            speciesId: string;
            gender?: 'male' | 'female';
            level: number;
            xp: number;
            hp: number;
            mp: number;
            stamina: number;
          }>;
        };
        if (Array.isArray(data.party) && data.party.length > 0) {
          const restored: PartyMember[] = [];
          for (const p of data.party) {
            const sp = POKEMON_SPECIES[p.speciesId];
            if (!sp) continue;
            const m = createPartyMember(sp, Math.max(1, Math.min(100, p.level || 5)));
            if (p.gender === 'male' || p.gender === 'female') m.gender = p.gender;
            m.xp = Math.max(m.xp, p.xp || m.xp);
            m.hp = Math.max(0, Math.min(m.stats.maxHp, p.hp ?? m.stats.maxHp));
            m.mp = Math.max(0, Math.min(m.stats.maxMp, p.mp ?? m.stats.maxMp));
            m.stamina = Math.max(0, Math.min(m.stats.maxStamina, p.stamina ?? m.stats.maxStamina));
            restored.push(m);
          }
          if (restored.length > 0) {
            this.storyParty = restored;
            this.storyActiveIndex = Math.max(0, Math.min(restored.length - 1, data.activeIndex ?? 0));
            if (typeof data.potions === 'number') this.potions = data.potions;
            if (typeof data.ethers === 'number') this.ethers = data.ethers;
            if (typeof data.pokeballCount === 'number') this.pokeballCount = data.pokeballCount;
            if (Array.isArray(data.caughtNames)) this.caughtNames = data.caughtNames;
            if (Array.isArray(data.speciesDefeatCount)) {
              this.speciesDefeatCount = new Map(data.speciesDefeatCount);
            }
            return;
          }
        }
      }
    } catch {
      // fall through to fresh save
    }
    this.storyParty = [createPartyMember(POKEMON_SPECIES.charmander, 5)];
    this.storyActiveIndex = 0;
  }

  public setMenuToggleListener(cb: (open: boolean) => void): void {
    this.onMenuToggle = cb;
  }

  public setDraftRequestListener(cb: () => void): void {
    this.onDraftRequest = cb;
  }

  public setStoryBattleListeners(
    onVictoryChoice: (enemyName: string, pokeballs: number) => void,
    onBattleExit: () => void,
    onBattleDefeat?: (revertedEvolution: boolean) => void,
  ): void {
    this.onStoryVictoryChoice = onVictoryChoice;
    this.onStoryBattleExit = onBattleExit;
    this.onStoryBattleDefeat = onBattleDefeat;
  }

  public requestNewDraft(): void {
    this.closeMenu();
    this.isPaused = false;
    this.awaitingDraft = true;
    this.onDraftRequest?.();
  }

  public startArenaWithTeam(speciesIds: string[]): void {
    // Preserve Story Mode team untouched when entering Arena Mode!
    this.saveStoryState();
    const validSpecies = speciesIds
      .map((id) => POKEMON_SPECIES[id])
      .filter((sp): sp is NonNullable<typeof sp> => Boolean(sp));

    const team = validSpecies.length > 0 ? validSpecies : [POKEMON_SPECIES.charmander, POKEMON_SPECIES.squirtle, POKEMON_SPECIES.bulbasaur];
    this.battleMode = 'arena';
    // In Arena Mode, ALL Pokémon are Lv. 50!
    this.party = team.map((sp) => createPartyMember(sp, 50));
    this.activePartyIndex = 0;
    this.selectedMoveIndex = 1;
    this.winStreak = 0;
    this.potions = 5;
    this.ethers = 5;
    this.pokeballCount = 10;
    this.selectedItem = 'potion';
    this.isPaused = false;
    this.menuOpen = false;
    this.awaitingDraft = false;
    this.onMenuToggle?.(false);
    this.spawnNextRandomEncounter(false);
  }

  public startSandboxAll151(): void {
    this.saveStoryState();
    this.battleMode = 'arena';
    this.party = ALL_SPECIES_SORTED.map((sp) => createPartyMember(sp, 50));
    const charmanderIdx = this.party.findIndex((m) => m.species.id === 'charmander');
    this.activePartyIndex = charmanderIdx >= 0 ? charmanderIdx : 0;
    this.selectedMoveIndex = 1;
    this.winStreak = 0;
    this.potions = 10;
    this.ethers = 10;
    this.pokeballCount = 20;
    this.selectedItem = 'potion';
    this.isPaused = false;
    this.menuOpen = false;
    this.awaitingDraft = false;
    this.onMenuToggle?.(false);
    this.spawnNextRandomEncounter(false);
  }

  public getTrainerSummary(): {
    partyCount: number;
    caughtCount: number;
    winStreak: number;
    speciesDefeated: number;
  } {
    let totalDefeats = 0;
    for (const c of this.speciesDefeatCount.values()) totalDefeats += c;
    return {
      partyCount: this.party.length,
      caughtCount: this.caughtNames.length,
      winStreak: this.winStreak,
      speciesDefeated: totalDefeats,
    };
  }

  public startWildStoryBattle(speciesId: string, level = 5, isGymBattle = false): void {
    this.battleMode = 'story_wild';
    if (this.storyParty.length === 0) {
      this.loadStoryState();
    }
    // Always use the persistent Story Mode party — NEVER wipe back to Lv.5!
    this.party = this.storyParty;
    if (this.party.every((m) => m.hp <= 0)) {
      for (const m of this.party) {
        m.hp = m.stats.maxHp;
      }
      this.storyActiveIndex = 0;
    }
    const aliveIdx = this.party[this.storyActiveIndex]?.hp > 0
      ? this.storyActiveIndex
      : this.party.findIndex((m) => m.hp > 0);
    this.activePartyIndex = aliveIdx >= 0 ? aliveIdx : 0;
    this.storyActiveIndex = this.activePartyIndex;

    const activeMember = this.party[this.activePartyIndex];
    activeMember.mp = activeMember.stats.maxMp;
    activeMember.stamina = activeMember.stats.maxStamina;
    activeMember.flyEnergy = MAX_FLY_ENERGY;

    const wildSpecies = POKEMON_SPECIES[speciesId] ?? POKEMON_SPECIES.pidgey;
    this.currentEncounter = {
      species: wildSpecies,
      level,
      isRare: false,
      arenaTheme: isGymBattle ? 'gym' : 'grass',
    };

    this.isPaused = false;
    this.menuOpen = false;
    this.awaitingDraft = false;
    this.fatalityCutscene = null;
    this.evolutionCutscene = null;
    this.pendingStoryVictoryChoice = null;
    const baseXp = calcBattleXpReward(wildSpecies.dexNumber, level, isGymBattle);
    const xpMult = this.getSpeciesXpMultiplier(wildSpecies.id);
    this.enemyTotalBattleXp = Math.max(1, Math.round(baseXp * xpMult));
    this.enemyXpGrantedSoFar = 0;
    this.snapshotPartyBeforeBattle();
    this.onMenuToggle?.(false);

    this.audio.setMusicDuck(false);
    const gymTrack = `bgm_battle_gym_${1 + Math.floor(Math.random() * 12)}`;
    const wildTrack = `bgm_battle_wild_${1 + Math.floor(Math.random() * 5)}`;
    this.audio.playMusic(isGymBattle ? gymTrack : wildTrack, isGymBattle ? 0.28 : 0.24);

    this.player = this.makeFighter(activeMember, false, 180, 235, 1, 0);
    this.enemy = this.makeFighter(createPartyMember(wildSpecies, level), true, 540, 235, -1, 0);
    this.attacks = [];
    this.pokeballs = [];
    this.particles = [];
    this.floatingTexts = [];
    this.state = 'fighting';
    const deflatorTag = xpMult < 0.995 ? ` (XP ${Math.round(xpMult * 100)}%)` : '';
    this.showBanner(
      isGymBattle
        ? `GYM LEADER BROCK sent out ${wildSpecies.name} (Lv.${level})!`
        : `Wild ${wildSpecies.name} (Lv.${level}) appeared!${deflatorTag}`,
      2.4,
    );
  }

  public healPartyFull(): void {
    for (const m of this.party) {
      m.hp = m.stats.maxHp;
      m.mp = m.stats.maxMp;
      m.stamina = m.stats.maxStamina;
      m.flyEnergy = MAX_FLY_ENERGY;
      m.cooldowns = {};
    }
    if (this.party === this.storyParty) this.saveStoryState();
  }

  private getSpeciesXpMultiplier(speciesId: string): number {
    const priorDefeats = this.speciesDefeatCount.get(speciesId) ?? 0;
    // -4% compounding deflator per prior defeat of this species (floored at 20%)
    return Math.max(0.2, Math.pow(0.96, priorDefeats));
  }

  private snapshotPartyBeforeBattle(): void {
    this.preBattlePartySnapshot = this.party.map((m) => ({
      species: m.species,
      level: m.level,
      xp: m.xp,
      stats: { ...m.stats },
    }));
  }

  private rollbackPartyAfterDefeat(): boolean {
    let revertedEvolution = false;
    if (this.preBattlePartySnapshot) {
      this.party.forEach((m, idx) => {
        const snap = this.preBattlePartySnapshot?.[idx];
        if (!snap) return;
        if (m.species.id !== snap.species.id) {
          revertedEvolution = true;
        }
        m.species = snap.species;
        m.level = snap.level;
        m.xp = snap.xp;
        m.stats = { ...snap.stats };
        m.hp = m.stats.maxHp;
        m.mp = m.stats.maxMp;
        m.stamina = m.stats.maxStamina;
        m.flyEnergy = MAX_FLY_ENERGY;
        m.cooldowns = {};
      });
    } else {
      for (const m of this.party) {
        m.hp = m.stats.maxHp;
        m.mp = m.stats.maxMp;
        m.stamina = m.stats.maxStamina;
        m.flyEnergy = MAX_FLY_ENERGY;
      }
    }
    if (this.party === this.storyParty) this.saveStoryState();
    return revertedEvolution;
  }

  public captureDefeatedWild(): { caught: boolean; message: string; pokeballs: number } {
    if (this.pokeballCount <= 0) {
      return { caught: false, message: 'No Poké Balls left!', pokeballs: 0 };
    }
    this.pokeballCount -= 1;
    this.audio.play('pokeball_throw', 0.28);

    // High capture rate (85%) since the wild Pokémon is already fainted!
    if (Math.random() <= 0.85) {
      this.audio.play('catch_success', 0.3);
      const sp = this.enemy.member.species;
      this.caughtNames.push(sp.name);
      if (this.party.length < 6) {
        this.party.push(createPartyMember(sp, this.enemy.member.level));
      }
      if (this.party === this.storyParty) this.saveStoryState();
      this.onStoryBattleExit?.();
      return {
        caught: true,
        message: `Gotcha! ${sp.name} was caught!`,
        pokeballs: this.pokeballCount,
      };
    }

    if (this.party === this.storyParty) this.saveStoryState();
    return {
      caught: false,
      message: `${this.enemy.member.species.name} broke free! Try again or leave.`,
      pokeballs: this.pokeballCount,
    };
  }

  public leaveWildBattle(): void {
    for (const m of this.party) {
      if (m.hp > 0) {
        m.mp = m.stats.maxMp;
        m.stamina = m.stats.maxStamina;
        m.flyEnergy = MAX_FLY_ENERGY;
      }
    }
    if (this.party === this.storyParty) this.saveStoryState();
    this.onStoryBattleExit?.();
  }

  public executeFatality(): void {
    this.audio.play('voice_finish_him', 0.44);
    // Bonus +25% XP for ruthless Fatality execution (scaled by species deflator)
    const bonusXp = Math.max(
      4,
      Math.round(this.enemyTotalBattleXp * 0.25),
    );
    const res = this.applyXpAndEvolution(this.player.member, bonusXp);
    if (res.evolvedFromSpecies && res.evolvedToSpecies) {
      this.triggerEvolutionCutscene(res.evolvedFromSpecies, res.evolvedToSpecies);
    }
    if (this.party === this.storyParty) this.saveStoryState();
    this.fatalityCutscene = {
      winner: this.player.member.species,
      victim: this.enemy.member.species,
      variant: pickFatalityVariantForSpecies(this.player.member.species),
      screamId: pickRandomScreamForGender(this.enemy.member.gender),
      elapsed: 0,
      duration: FATALITY_CUTSCENE_DURATION,
    };
  }

  private triggerEvolutionCutscene(fromSpecies: PokemonSpecies, toSpecies: PokemonSpecies): void {
    this.audio.play('switch_pokemon', 0.28);
    this.evolutionCutscene = {
      fromSpecies,
      toSpecies,
      elapsed: 0,
      duration: EVOLUTION_CUTSCENE_DURATION,
    };
  }

  public isMenuOpen(): boolean {
    return this.menuOpen;
  }

  public closeMenu(): void {
    if (!this.menuOpen) return;
    this.menuOpen = false;
    this.onMenuToggle?.(false);
  }

  public getParty(): PartyMember[] {
    return this.party;
  }

  public getActivePartyIndex(): number {
    return this.activePartyIndex;
  }

  public getMemberMaxHp(member: PartyMember): number {
    return this.getMaxHp(member);
  }

  private triggerSwitchCutscene(species: PokemonSpecies): void {
    this.audio.play('pokeball_throw', 0.28);
    this.switchCutscene = {
      species,
      elapsed: 0,
      duration: POKEBALL_CUTSCENE_DURATION,
    };
  }

  public selectPartyMember(index: number): boolean {
    if (index < 0 || index >= this.party.length) return false;
    const member = this.party[index];
    if (member.hp <= 0) return false;
    const wasDifferent = index !== this.activePartyIndex;
    this.activePartyIndex = index;
    this.player = this.makeFighter(
      member,
      false,
      this.player.x,
      this.player.y,
      this.player.facingX,
      this.player.facingY,
    );
    this.player.invulnTimer = 0.6;
    this.spawnBurst(this.player.x, this.player.y, '#93c5fd', 12);
    this.showBanner(`Go, ${member.species.name}!`, 1.2);
    this.closeMenu();
    if (wasDifferent) {
      this.triggerSwitchCutscene(member.species);
    } else {
      this.audio.play('switch_pokemon', 0.24);
    }
    return true;
  }

  public getInventory() {
    return {
      potions: this.potions,
      ethers: this.ethers,
      pokeballs: this.pokeballCount,
      selectedItem: this.selectedItem,
    };
  }

  public useInventoryItem(kind: 'potion' | 'ether' | 'pokeball'): string {
    if (kind === 'potion') {
      if (this.potions <= 0) return 'No Potions left!';
      const maxHp = this.getMaxHp(this.player.member);
      if (this.player.member.hp >= maxHp) return `${this.player.member.species.name}'s HP is already full!`;
      this.potions -= 1;
      const healed = Math.min(70, maxHp - this.player.member.hp);
      this.player.member.hp += healed;
      this.audio.play('switch_pokemon', 0.24);
      this.spawnBurst(this.player.x, this.player.y, '#4ade80', 14);
      this.spawnText(this.player.x, this.player.y - 30, `+${healed} HP`, '#4ade80', 1.1);
      return `Restored +${healed} HP!`;
    }
    if (kind === 'ether') {
      if (this.ethers <= 0) return 'No Ethers left!';
      const maxMp = this.player.member.stats.maxMp;
      if (this.player.member.mp >= maxMp) return `${this.player.member.species.name}'s Energy is already full!`;
      this.ethers -= 1;
      const gained = Math.min(60, maxMp - this.player.member.mp);
      this.player.member.mp += gained;
      this.audio.play('switch_pokemon', 0.24);
      this.spawnBurst(this.player.x, this.player.y, '#38bdf8', 14);
      this.spawnText(this.player.x, this.player.y - 30, `+${Math.round(gained)} EN`, '#38bdf8', 1.1);
      return `Restored +${Math.round(gained)} Energy!`;
    }
    if (this.pokeballCount <= 0) return 'No Poké Balls left!';
    this.selectedItem = 'pokeball';
    this.closeMenu();
    this.throwPokeball();
    return 'Threw a Poké Ball!';
  }

  private getResolvedSpecialSlot(member: PartyMember): number | null {
    const moves = member.species.moves;
    const preferred = Math.max(1, this.selectedMoveIndex);
    if (moves[preferred] && isMoveUnlocked(moves[preferred], preferred, member.level)) {
      return preferred;
    }
    for (let i = 1; i < moves.length; i++) {
      if (isMoveUnlocked(moves[i], i, member.level)) return i;
    }
    return null;
  }

  public getUiSnapshot(): BattleUiSnapshot {
    const member = this.player.member;
    const basicId = member.species.moves[0];
    const basicMove = MOVES[basicId] ?? MOVES.scratch;
    const specSlot = this.getResolvedSpecialSlot(member);

    let selectedMoveName = 'Locked';
    let selectedMoveMp = 0;
    if (specSlot !== null) {
      const move = MOVES[member.species.moves[specSlot]] ?? MOVES.ember;
      selectedMoveName = move.name;
      selectedMoveMp = move.mpCost;
    } else {
      // Show earliest unlock level among slots 1-3
      const nextLv = Math.min(
        ...member.species.moves.slice(1).map((id, idx) => getMoveUnlockLevel(id, idx + 1)),
      );
      selectedMoveName = `Lv.${nextLv}`;
    }

    return {
      basicMoveName: basicMove.name,
      selectedMoveName,
      selectedMoveMp,
      selectedItem: this.selectedItem,
      potions: this.potions,
      pokeballs: this.pokeballCount,
      canAdvance: this.state !== 'fighting',
    };
  }

  private spawnNextRandomEncounter(silent: boolean): void {
    const activeMember = this.party[this.activePartyIndex];
    activeMember.mp = activeMember.stats.maxMp;
    activeMember.stamina = activeMember.stats.maxStamina;
    activeMember.flyEnergy = MAX_FLY_ENERGY;

    const enc = pickRandomArenaEnemy(activeMember.level);
    this.currentEncounter = enc;
    const baseXp = calcBattleXpReward(enc.species.dexNumber, enc.level, enc.isRare);
    const xpMult = this.getSpeciesXpMultiplier(enc.species.id);
    this.enemyTotalBattleXp = Math.max(1, Math.round(baseXp * xpMult));
    this.enemyXpGrantedSoFar = 0;
    this.snapshotPartyBeforeBattle();

    this.player = this.makeFighter(activeMember, false, 180, 235, 1, 0);
    this.enemy = this.makeFighter(createPartyMember(enc.species, enc.level), true, 540, 235, -1, 0);

    this.attacks = [];
    this.pokeballs = [];
    this.particles = [];
    this.floatingTexts = [];
    this.state = 'fighting';

    if (!silent) {
      this.audio.setMusicDuck(false);
      const wildTrack = `bgm_battle_wild_${1 + Math.floor(Math.random() * 5)}`;
      this.audio.playMusic(enc.isRare ? 'bgm_battle_rare' : wildTrack, enc.isRare ? 0.28 : 0.24);
      const prefix = enc.isRare ? '★ RARE ENCOUNTER! ' : 'Wild ';
      const deflatorTag = xpMult < 0.995 ? ` (XP ${Math.round(xpMult * 100)}%)` : '';
      this.showBanner(`${prefix}${enc.species.name} (Lv.${enc.level}) appeared!${deflatorTag}`, 2.4);
    }
  }

  private makeFighter(
    member: PartyMember,
    isEnemy: boolean,
    x: number,
    y: number,
    facingX: number,
    facingY: number,
  ): Fighter {
    return {
      member,
      isEnemy,
      x,
      y,
      z: 0,
      vz: 0,
      vx: 0,
      vy: 0,
      facingX,
      facingY,
      animTime: 0,
      hitFlashTimer: 0,
      invulnTimer: 0,
      dashTimer: 0,
      dashCooldown: 0,
      dashDirX: facingX,
      dashDirY: facingY,
      isCharging: false,
      isFlying: false,
      teleportTimer: 0,
      teleportTargetX: x,
      teleportTargetY: y,
      teleportMove: null,
      castingMove: null,
      castTimer: 0,
      castDirX: facingX,
      castDirY: facingY,
      basicCooldown: 0,
      aiThinkTimer: 0.6,
      aiStrafeDir: 1,
    };
  }

  private showBanner(text: string, duration = 1.8): void {
    this.bannerText = text;
    this.bannerTimer = duration;
  }

  public update(dt: number): void {
    if (this.awaitingDraft) return;

    // Play slow, cinematic Mortal Kombat-style Fatality execution sequence (8.2s)!
    if (this.fatalityCutscene) {
      this.audio.setMusicDuck(true);
      const fc = this.fatalityCutscene;
      const prev = fc.elapsed;
      fc.elapsed += dt;
      if (prev < 2.1 && fc.elapsed >= 2.1) {
        if (fc.variant === 'fire_inferno') {
          this.audio.play('fire_cast', 0.3);
          this.audio.play('fire_beam', 0.36);
        } else if (fc.variant === 'psychic_crush') {
          this.audio.play('electric_beam', 0.32);
        } else if (fc.variant === 'dash_shred') {
          this.audio.play('dash_tackle', 0.34);
          this.audio.play('melee_slash', 0.34);
        } else if (fc.variant === 'razor_storm') {
          this.audio.play('grass_cast', 0.36);
        } else {
          this.audio.play('water_cast', 0.36);
        }
      }
      // Play realistic gender-matched scream while victim is being burned/crushed/shredded!
      if (prev < 2.4 && fc.elapsed >= 2.4) {
        this.audio.play(fc.screamId, 0.42);
      }
      if (prev < 3.55 && fc.elapsed >= 3.55) {
        this.audio.play(fc.variant === 'dash_shred' ? 'melee_slash' : 'fire_beam', 0.28);
      }
      if (prev < 4.82 && fc.elapsed >= 4.82) {
        this.audio.play('hit_super', 0.36);
        this.audio.play('aoe_burst', 0.34);
      }
      if (prev < 5.35 && fc.elapsed >= 5.35) {
        this.audio.play('voice_fatality', 0.46);
      }
      if (prev < 6.55 && fc.elapsed >= 6.55) {
        this.audio.playWinnerAnnouncement(fc.winner.id, fc.winner.name, 0.46);
      }
      const skip =
        fc.elapsed > 7.4 &&
        (this.input.wasPressed('confirm') ||
          this.input.wasPressed('basicAttack') ||
          this.input.wasPressed('attack'));
      if (fc.elapsed >= fc.duration || skip) {
        this.fatalityCutscene = null;
        this.audio.setMusicDuck(false);
        if (!this.evolutionCutscene) {
          this.leaveWildBattle();
        }
      }
      return;
    }

    // Play classic shining Pokémon Evolution cutscene (even right in the middle of battle!)
    if (this.evolutionCutscene) {
      this.audio.setMusicDuck(true);
      const ev = this.evolutionCutscene;
      const prev = ev.elapsed;
      ev.elapsed += dt;
      if (prev < 2.95 && ev.elapsed >= 2.95) {
        this.audio.play('catch_success', 0.36);
      }
      const skip =
        ev.elapsed > 3.5 &&
        (this.input.wasPressed('confirm') ||
          this.input.wasPressed('basicAttack') ||
          this.input.wasPressed('attack'));
      if (ev.elapsed >= ev.duration || skip) {
        this.evolutionCutscene = null;
        this.audio.setMusicDuck(false);
        if (this.pendingStoryVictoryChoice) {
          const pending = this.pendingStoryVictoryChoice;
          this.pendingStoryVictoryChoice = null;
          this.onStoryVictoryChoice?.(pending.enemyName, pending.pokeballs);
        } else if (this.state === 'victory' && this.battleMode === 'story_wild') {
          this.leaveWildBattle();
        }
      }
      return;
    }

    // Play anime Poké Ball throw cut-in while cleanly pausing battle physics
    if (this.switchCutscene) {
      const prev = this.switchCutscene.elapsed;
      this.switchCutscene.elapsed += dt;
      if (prev < 0.72 && this.switchCutscene.elapsed >= 0.72) {
        this.audio.play('switch_pokemon', 0.28);
      }
      const skipRequested =
        this.switchCutscene.elapsed > 0.35 &&
        (this.input.wasPressed('confirm') ||
          this.input.wasPressed('basicAttack') ||
          this.input.wasPressed('attack'));
      if (this.switchCutscene.elapsed >= this.switchCutscene.duration || skipRequested) {
        this.switchCutscene = null;
      }
      return;
    }

    if (this.input.wasPressed('select') && this.state === 'fighting') {
      this.menuOpen = !this.menuOpen;
      if (this.menuOpen) this.isPaused = false;
      this.onMenuToggle?.(this.menuOpen);
      return;
    }

    if (this.input.wasPressed('start') && this.state === 'fighting') {
      if (this.menuOpen) {
        this.closeMenu();
      } else {
        this.isPaused = !this.isPaused;
      }
      return;
    }

    if (this.isPaused || this.menuOpen) return;

    if (this.bannerTimer > 0) this.bannerTimer = Math.max(0, this.bannerTimer - dt);
    if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - dt);

    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      this.updateParticles(dt * 0.35);
      this.updateFloatingTexts(dt);
      return;
    }

    if (this.state !== 'fighting') {
      this.updateParticles(dt);
      this.updateFloatingTexts(dt);

      if (
        this.input.wasPressed('confirm') ||
        this.input.wasPressed('basicAttack') ||
        this.input.wasPressed('attack') ||
        this.input.wasPressed('jump')
      ) {
        if (this.battleMode === 'story_wild') {
          if (this.state === 'defeat') {
            for (const m of this.party) {
              m.hp = m.stats.maxHp;
              m.mp = m.stats.maxMp;
              m.stamina = m.stats.maxStamina;
            }
            this.onStoryBattleExit?.();
          }
          // On story_wild victory, user decides via Capture / Leave / Fatality modal (or returns if caught mid-battle)
          return;
        }

        if (this.state === 'victory') {
          for (const m of this.party) {
            if (m.hp > 0) {
              const maxHp = this.getMaxHp(m);
              m.hp = Math.min(maxHp, m.hp + Math.round(maxHp * 0.4));
              m.mp = m.stats.maxMp;
              m.stamina = m.stats.maxStamina;
              m.flyEnergy = MAX_FLY_ENERGY;
            }
          }
          this.spawnNextRandomEncounter(false);
        } else {
          this.requestNewDraft();
        }
      }
      return;
    }

    this.handlePlayerInput(dt);
    this.updateEnemyAI(dt);

    this.updateFighter(this.player, dt);
    this.updateFighter(this.enemy, dt);
    this.separateFighters();

    this.updateAttacks(dt);
    this.updatePokeballs(dt);
    this.updateParticles(dt);
    this.updateFloatingTexts(dt);
  }

  private handlePlayerInput(dt: number): void {
    const f = this.player;

    // Tapping bottom HUD selects a Special move slot (2-4), fires Basic (slot 1), or opens SELECT menu
    if (this.input.canvasTap.pending && this.input.canvasTap.y >= 414) {
      const px = this.input.canvasTap.x;
      for (let i = 0; i < 4; i++) {
        const sx = 16 + i * 142;
        if (px >= sx && px <= sx + 132) {
          if (i === 0) {
            const basicDef = MOVES[f.member.species.moves[0]];
            if (basicDef) this.tryUseMove(f, basicDef, this.enemy, 0);
          } else {
            this.selectedMoveIndex = i;
          }
          return;
        }
      }
      if (px >= 580) {
        this.menuOpen = true;
        this.onMenuToggle?.(true);
        return;
      }
    }

    // Quick keyboard party cycling (Q / E)
    if (this.input.wasPressed('switchPrev')) {
      this.switchParty(-1);
    } else if (this.input.wasPressed('switchNext')) {
      this.switchParty(1);
    }

    // Move selection via number keys 1-4 (slot 1 fires basic; slots 2-4 arm & fire special!)
    const slotActions = ['move1', 'move2', 'move3', 'move4'] as const;
    for (let i = 0; i < 4; i++) {
      if (this.input.wasPressed(slotActions[i])) {
        if (i >= 1) this.selectedMoveIndex = i;
        const moveDef = MOVES[f.member.species.moves[i]];
        if (moveDef) this.tryUseMove(f, moveDef, this.enemy, i);
      }
    }

    // Hold CHARGE (upper button) to speed up Energy & Stamina recovery
    const wantsCharge = this.input.isHeld('charge') && !f.castingMove && f.z <= 0.5 && f.dashTimer <= 0;
    f.isCharging = wantsCharge;
    if (f.isCharging) {
      f.vx *= 0.75;
      f.vy *= 0.75;
      const chargeRate = getChargeMpPerSec(f.member.level);
      f.member.mp = Math.min(f.member.stats.maxMp, f.member.mp + chargeRate * dt);
      f.member.stamina = Math.min(f.member.stats.maxStamina, f.member.stamina + chargeRate * 1.15 * dt);
      if (Math.random() < 0.55) {
        this.particles.push({
          x: f.x + (Math.random() - 0.5) * 32,
          y: f.y + 12,
          vx: (Math.random() - 0.5) * 14,
          vy: -80 - Math.random() * 65,
          radius: 2.5 + Math.random() * 2,
          color: Math.random() < 0.5 ? '#38bdf8' : '#fb923c',
          life: 0.35,
          maxLife: 0.35,
        });
      }
    }

    // JUMP / FLY (lower button — spends Stamina on jump; Flying-types hold JMP to hover!)
    const move = this.input.getMoveVector();
    const isFlyingType = f.member.species.types.includes('flying');
    const holdingJump = this.input.isHeld('jump');

    if (this.input.wasPressed('jump') && f.z <= 0.5 && !f.castingMove) {
      if (f.member.stamina < JUMP_STAMINA_COST) {
        this.spawnText(f.x, f.y - 26, 'LOW STAMINA!', '#fb923c', 0.85);
      } else {
        f.member.stamina -= JUMP_STAMINA_COST;
        f.vz = f.member.stats.jumpVelocity;
        f.isCharging = false;
        this.audio.play('dash_tackle', 0.16);
        this.spawnBurst(f.x, f.y + 10, '#e2e8f0', 7);
        if (move.x !== 0 || move.y !== 0) {
          f.vx = move.x * f.member.stats.moveSpeed * 1.25;
          f.vy = move.y * f.member.stats.moveSpeed * 1.25;
          f.facingX = move.x;
          f.facingY = move.y;
        }
      }
    }

    if (isFlyingType && holdingJump && f.member.flyEnergy > 0) {
      // Take off if already holding on ground, or lock into hover once airborne
      if (f.z <= 0.5 && !f.castingMove && f.vz <= 0 && f.member.stamina >= JUMP_STAMINA_COST) {
        f.member.stamina -= JUMP_STAMINA_COST;
        f.vz = f.member.stats.jumpVelocity;
      }
      if (f.z >= FLY_HOVER_Z - 6 || (f.z > 12 && f.vz <= 0)) {
        f.isFlying = true;
        f.isCharging = false;
      }
    } else {
      f.isFlying = false;
    }

    // Directional movement (60% slowest to 220% fastest based on Speed × Weight!)
    if (f.dashTimer <= 0 && !f.castingMove && !f.isCharging) {
      const airBoost = f.z > 1 ? 1.15 : 1.0;
      const speed = f.member.stats.moveSpeed * airBoost;
      f.vx = move.x * speed;
      f.vy = move.y * speed;
      if (move.x !== 0 || move.y !== 0) {
        f.facingX = move.x;
        f.facingY = move.y;
      }
    }

    // BASIC ATTACK (left button) — fires Slot 0 basic physical attack (free)
    if (this.input.wasPressed('basicAttack') && !f.castingMove) {
      f.isCharging = false;
      const basicId = f.member.species.moves[0];
      const basicDef = MOVES[basicId] ?? MOVES.scratch;
      this.tryUseMove(f, basicDef, this.enemy, 0);
    }

    // SPECIAL ATTACK (right button) — fires the armed Special Move (Slots 1-3) if unlocked!
    if (this.input.wasPressed('attack') && !f.castingMove) {
      f.isCharging = false;
      const specIdx = this.getResolvedSpecialSlot(f.member);
      if (specIdx !== null) {
        this.selectedMoveIndex = specIdx;
        const moveId = f.member.species.moves[specIdx];
        const moveDef = MOVES[moveId];
        if (moveDef) this.tryUseMove(f, moveDef, this.enemy, specIdx);
      } else {
        const nextLv = Math.min(
          ...f.member.species.moves.slice(1).map((id, idx) => getMoveUnlockLevel(id, idx + 1)),
        );
        this.spawnText(f.x, f.y - 28, `UNLOCKS AT LV.${nextLv}`, '#94a3b8', 0.82);
      }
    }
  }

  private getMoveCosts(move: MoveDef, slotIndex: number): { en: number; st: number } {
    // Slot 0 is every Pokémon's basic attack (0 EN / 0 ST so never soft-locked)
    if (slotIndex === 0) return { en: 0, st: 0 };
    const base = Math.max(6, move.mpCost);
    if (move.category === 'physical') {
      // Physical abilities spend heavy Stamina + light Energy
      return { en: Math.max(4, Math.round(base * 0.3)), st: base };
    }
    // Special abilities spend heavy Energy + light Stamina
    return { en: base, st: Math.max(3, Math.round(base * 0.2)) };
  }

  private getAimDirection(attacker: Fighter, target: Fighter): { x: number; y: number } {
    // Always aim straight at the opponent first before accuracy deviation
    const dx = target.x - attacker.x;
    const dy = target.y - attacker.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 1) return { x: dx / dist, y: dy / dist };
    return { x: attacker.facingX, y: attacker.facingY };
  }

  private getMoveCooldown(move: MoveDef): number {
    // Higher tactical cooldowns so Pokémon don't spam attacks; Speed stat controls recovery speed!
    return Math.max(1.1, Number((move.cooldown * 1.75).toFixed(2)));
  }

  private tryUseMove(fighter: Fighter, move: MoveDef, target: Fighter, slotIndex = 1): boolean {
    if (fighter.castingMove || fighter.dashTimer > 0 || fighter.teleportTimer > 0) return false;
    if (!isMoveUnlocked(move.id, slotIndex, fighter.member.level)) {
      if (!fighter.isEnemy) {
        const reqLv = getMoveUnlockLevel(move.id, slotIndex);
        this.spawnText(fighter.x, fighter.y - 28, `LOCKED (LV.${reqLv})`, '#94a3b8', 0.85);
      }
      return false;
    }
    const cd = fighter.member.cooldowns[move.id] ?? 0;
    if (cd > 0) return false;

    const costs = this.getMoveCosts(move, slotIndex);
    if (fighter.member.mp < costs.en) {
      if (!fighter.isEnemy) {
        this.spawnText(fighter.x, fighter.y - 28, 'HOLD CHG FOR EN!', '#93c5fd', 0.85);
      }
      return false;
    }
    if (fighter.member.stamina < costs.st) {
      if (!fighter.isEnemy) {
        this.spawnText(fighter.x, fighter.y - 28, 'LOW STAMINA!', '#fb923c', 0.85);
      }
      return false;
    }

    fighter.member.mp -= costs.en;
    fighter.member.stamina -= costs.st;
    fighter.member.cooldowns[move.id] = this.getMoveCooldown(move);
    const rawDir = this.getAimDirection(fighter, target);
    const dir = applyAccuracyDeviation(rawDir.x, rawDir.y, fighter.member.level);
    fighter.facingX = dir.x;
    fighter.facingY = dir.y;
    fighter.castingMove = move;
    fighter.castTimer = move.castTime;
    fighter.castDirX = dir.x;
    fighter.castDirY = dir.y;
    fighter.vx *= 0.2;
    fighter.vy *= 0.2;
    return true;
  }

  private fireCastMove(fighter: Fighter): void {
    const move = fighter.castingMove;
    if (!move) return;
    fighter.castingMove = null;

    this.audio.play(move.sfxId, 0.24);

    // Boss Teleport Special (Mewtwo & Mew): vanish, warp near opponent, and strike on arrival!
    if (move.archetype === 'teleport') {
      const target = fighter.isEnemy ? this.player : this.enemy;
      this.spawnBurst(fighter.x, fighter.y, '#c084fc', 20);
      this.spawnBurst(fighter.x, fighter.y, '#38bdf8', 10);
      this.spawnText(fighter.x, fighter.y - 26, 'TELEPORT!', '#e879f9', 1.0);

      // Appear behind/beside the target at ambush range
      let flankAngle = Math.atan2(-target.facingY, -target.facingX) + (Math.random() - 0.5) * 1.1;
      if (!fighter.isEnemy) {
        const mv = this.input.getMoveVector();
        if (Math.hypot(mv.x, mv.y) > 0.25) {
          flankAngle = Math.atan2(mv.y, mv.x);
        }
      }
      const ambushDist = target.member.species.radius + fighter.member.species.radius + 26;
      const r = fighter.member.species.radius;
      fighter.teleportTargetX = Math.max(
        ARENA.left + r + 8,
        Math.min(ARENA.right - r - 8, target.x + Math.cos(flankAngle) * ambushDist),
      );
      fighter.teleportTargetY = Math.max(
        ARENA.top + r + 8,
        Math.min(ARENA.bottom - r - 8, target.y + Math.sin(flankAngle) * ambushDist),
      );
      fighter.teleportTimer = 0.24;
      fighter.teleportMove = move;
      fighter.invulnTimer = Math.max(fighter.invulnTimer, 0.36);
      fighter.vx = 0;
      fighter.vy = 0;
      return;
    }

    if (move.archetype === 'dash') {
      fighter.dashTimer = move.duration;
      fighter.dashDirX = fighter.castDirX;
      fighter.dashDirY = fighter.castDirY;
    }

    const startX =
      move.archetype === 'melee'
        ? fighter.x + fighter.castDirX * (move.range * 0.65)
        : fighter.x + fighter.castDirX * (fighter.member.species.radius + 8);
    const startY =
      move.archetype === 'melee'
        ? fighter.y + fighter.castDirY * (move.range * 0.65)
        : fighter.y + fighter.castDirY * (fighter.member.species.radius + 8);

    this.attacks.push({
      id: this.nextAttackId++,
      move,
      ownerIsEnemy: fighter.isEnemy,
      x: move.archetype === 'aoe' || move.archetype === 'dash' ? fighter.x : startX,
      y: move.archetype === 'aoe' || move.archetype === 'dash' ? fighter.y : startY,
      vx: move.archetype === 'projectile' ? fighter.castDirX * move.speed : 0,
      vy: move.archetype === 'projectile' ? fighter.castDirY * move.speed : 0,
      dirX: fighter.castDirX,
      dirY: fighter.castDirY,
      elapsed: 0,
      duration: move.duration,
      distanceTraveled: 0,
      hasHit: false,
    });
  }

  private completeTeleport(fighter: Fighter): void {
    const move = fighter.teleportMove;
    fighter.teleportMove = null;
    fighter.x = fighter.teleportTargetX;
    fighter.y = fighter.teleportTargetY;

    const target = fighter.isEnemy ? this.player : this.enemy;
    const dir = this.getAimDirection(fighter, target);
    fighter.facingX = dir.x;
    fighter.facingY = dir.y;

    this.audio.play('aoe_burst', 0.26);
    this.spawnBurst(fighter.x, fighter.y, '#e879f9', 24);
    this.spawnBurst(fighter.x, fighter.y, '#f5d0fe', 12);

    if (move) {
      // Unleash an immediate psychic ambush shockwave right on reappearance!
      const strikeMove: MoveDef = { ...move, archetype: 'aoe' };
      this.attacks.push({
        id: this.nextAttackId++,
        move: strikeMove,
        ownerIsEnemy: fighter.isEnemy,
        x: fighter.x,
        y: fighter.y,
        vx: 0,
        vy: 0,
        dirX: dir.x,
        dirY: dir.y,
        elapsed: 0,
        duration: strikeMove.duration,
        distanceTraveled: 0,
        hasHit: false,
      });
    }

    if (fighter.isEnemy) {
      fighter.aiThinkTimer = 0.28;
    }
  }

  private updateEnemyAI(dt: number): void {
    const e = this.enemy;
    const p = this.player;

    if (e.castingMove || e.dashTimer > 0 || e.teleportTimer > 0) return;

    const dx = p.x - e.x;
    const dy = p.y - e.y;
    const dist = Math.hypot(dx, dy) || 1;
    const nx = dx / dist;
    const ny = dy / dist;

    e.facingX = nx;
    e.facingY = ny;

    e.aiThinkTimer -= dt;
    if (e.aiThinkTimer <= 0) {
      e.aiThinkTimer = 0.7 + Math.random() * 0.55;
      if (Math.random() < 0.45) e.aiStrafeDir *= -1;

      const candidates = e.member.species.moves
        .map((id, idx) => ({ move: MOVES[id], idx }))
        .filter((entry): entry is { move: MoveDef; idx: number } => {
          const m = entry.move;
          if (!m) return false;
          if (!isMoveUnlocked(m.id, entry.idx, e.member.level)) return false;
          if ((e.member.cooldowns[m.id] ?? 0) > 0) return false;
          const costs = this.getMoveCosts(m, entry.idx);
          if (e.member.mp < costs.en || e.member.stamina < costs.st) return false;
          if (m.archetype === 'teleport') return true;
          if (m.archetype === 'aoe') return dist < m.radius * 1.15;
          if (m.archetype === 'melee') return dist < m.range + 30;
          if (m.archetype === 'beam' || m.archetype === 'cone') return dist < m.range + 20;
          return true;
        });

      if (candidates.length > 0 && Math.random() < 0.72) {
        // Bosses Mewtwo & Mew prioritize Teleport when ready and at medium/far range!
        const teleportEntry = candidates.find((c) => c.move.archetype === 'teleport');
        const chosen =
          teleportEntry && (dist > 110 || Math.random() < 0.5)
            ? teleportEntry
            : candidates[Math.floor(Math.random() * candidates.length)];
        this.tryUseMove(e, chosen.move, p, chosen.idx);
        return;
      }
    }

    const speed = e.member.stats.moveSpeed * 0.74;
    const perpX = -ny * e.aiStrafeDir;
    const perpY = nx * e.aiStrafeDir;

    if (dist > 175) {
      e.vx = (nx * 0.85 + perpX * 0.25) * speed;
      e.vy = (ny * 0.85 + perpY * 0.25) * speed;
    } else if (dist < 62) {
      e.vx = (-nx * 0.5 + perpX * 0.7) * speed;
      e.vy = (-ny * 0.5 + perpY * 0.7) * speed;
    } else {
      e.vx = (nx * 0.2 + perpX * 0.85) * speed;
      e.vy = (ny * 0.2 + perpY * 0.85) * speed;
    }
  }

  private updateFighter(f: Fighter, dt: number): void {
    f.animTime += dt;
    if (f.hitFlashTimer > 0) f.hitFlashTimer = Math.max(0, f.hitFlashTimer - dt);
    if (f.invulnTimer > 0) f.invulnTimer = Math.max(0, f.invulnTimer - dt);
    if (f.dashCooldown > 0) f.dashCooldown = Math.max(0, f.dashCooldown - dt);
    if (f.basicCooldown > 0) f.basicCooldown = Math.max(0, f.basicCooldown - dt);

    // Slow passive Energy & Stamina recovery; hold CHG to speed up both!
    f.member.mp = Math.min(f.member.stats.maxMp, f.member.mp + PASSIVE_MP_PER_SEC * dt);
    f.member.stamina = Math.min(
      f.member.stats.maxStamina,
      f.member.stamina + PASSIVE_STAMINA_PER_SEC * dt,
    );

    // Speed-scaled cooldown recovery (faster Pokémon recover abilities faster!)
    const cdStep = dt * f.member.stats.cooldownRecoveryRate;
    for (const moveId of Object.keys(f.member.cooldowns)) {
      if (f.member.cooldowns[moveId] > 0) {
        f.member.cooldowns[moveId] = Math.max(0, f.member.cooldowns[moveId] - cdStep);
      }
    }

    // Active Boss Teleport blink (vanished in transit)
    if (f.teleportTimer > 0) {
      f.teleportTimer = Math.max(0, f.teleportTimer - dt);
      f.vx = 0;
      f.vy = 0;
      if (f.teleportTimer <= 0) {
        this.completeTeleport(f);
      }
      return;
    }

    // Jump & persistent Flying physics
    if (f.isFlying) {
      f.member.flyEnergy = Math.max(0, f.member.flyEnergy - FLY_DRAIN_PER_SEC * dt);
      f.vz = 0;
      const targetZ = FLY_HOVER_Z + Math.sin(f.animTime * 8) * 3;
      f.z += (targetZ - f.z) * Math.min(1, dt * 12);
      if (Math.random() < 0.25) {
        this.particles.push({
          x: f.x + (Math.random() - 0.5) * 20,
          y: f.y - f.z + 10,
          vx: (Math.random() - 0.5) * 24,
          vy: 28 + Math.random() * 20,
          radius: 2.2,
          color: '#e0e7ff',
          life: 0.24,
          maxLife: 0.24,
        });
      }
      if (f.member.flyEnergy <= 0) {
        f.isFlying = false;
      }
    } else if (f.z > 0 || f.vz > 0) {
      f.z += f.vz * dt;
      f.vz -= f.member.stats.jumpGravity * dt;
      if (f.z <= 0) {
        f.z = 0;
        f.vz = 0;
        this.spawnBurst(f.x, f.y + 10, '#cbd5e1', 5);
      }
    } else if (f.member.species.types.includes('flying')) {
      // Recover Flying Energy on the ground at 1/sec up to 100
      f.member.flyEnergy = Math.min(MAX_FLY_ENERGY, f.member.flyEnergy + FLY_REGEN_PER_SEC * dt);
    }

    if (f.castingMove) {
      f.castTimer -= dt;
      if (f.castTimer <= 0) {
        this.fireCastMove(f);
      }
    }

    if (f.dashTimer > 0) {
      f.dashTimer = Math.max(0, f.dashTimer - dt);
      f.vx = f.dashDirX * 430;
      f.vy = f.dashDirY * 430;
    }

    f.x += f.vx * dt;
    f.y += f.vy * dt;

    if (f.castingMove) {
      f.vx *= 0.82;
      f.vy *= 0.82;
    }

    const r = f.member.species.radius;
    f.x = Math.max(ARENA.left + r, Math.min(ARENA.right - r, f.x));
    f.y = Math.max(ARENA.top + r, Math.min(ARENA.bottom - r, f.y));
  }

  private separateFighters(): void {
    // Allow jumping right over or teleporting past the opponent!
    if (
      this.player.z > 18 ||
      this.enemy.z > 18 ||
      this.player.teleportTimer > 0 ||
      this.enemy.teleportTimer > 0
    ) {
      return;
    }
    const dx = this.enemy.x - this.player.x;
    const dy = this.enemy.y - this.player.y;
    const dist = Math.hypot(dx, dy) || 0.01;
    const minDist = this.player.member.species.radius + this.enemy.member.species.radius + 4;
    if (dist < minDist) {
      const overlap = (minDist - dist) * 0.5;
      const nx = dx / dist;
      const ny = dy / dist;
      this.player.x -= nx * overlap;
      this.player.y -= ny * overlap;
      this.enemy.x += nx * overlap;
      this.enemy.y += ny * overlap;
    }
  }

  private updateAttacks(dt: number): void {
    for (let i = this.attacks.length - 1; i >= 0; i--) {
      const a = this.attacks[i];
      a.elapsed += dt;

      const owner = a.ownerIsEnemy ? this.enemy : this.player;
      const target = a.ownerIsEnemy ? this.player : this.enemy;

      if (a.move.archetype === 'projectile') {
        const stepX = a.vx * dt;
        const stepY = a.vy * dt;
        a.x += stepX;
        a.y += stepY;
        a.distanceTraveled += Math.hypot(stepX, stepY);

        if (Math.random() < 0.65) {
          this.particles.push({
            x: a.x + (Math.random() - 0.5) * 6,
            y: a.y + (Math.random() - 0.5) * 6,
            vx: -a.vx * 0.12 + (Math.random() - 0.5) * 30,
            vy: -a.vy * 0.12 + (Math.random() - 0.5) * 30,
            radius: 3,
            color: a.move.color,
            life: 0.2,
            maxLife: 0.2,
          });
        }
      } else if (a.move.archetype === 'dash' || a.move.archetype === 'aoe') {
        a.x = owner.x;
        a.y = owner.y;
      } else if (a.move.archetype === 'beam' || a.move.archetype === 'cone') {
        a.x = owner.x + a.dirX * (owner.member.species.radius + 6);
        a.y = owner.y + a.dirY * (owner.member.species.radius + 6);
        if (Math.random() < 0.72) {
          const dist = Math.random() * a.move.range;
          const spread = a.move.archetype === 'cone' ? (Math.random() - 0.5) * 2 * (a.move.coneAngle ?? 0.45) : 0;
          const ang = Math.atan2(a.dirY, a.dirX) + spread;
          this.particles.push({
            x: a.x + Math.cos(ang) * dist + (Math.random() - 0.5) * 10,
            y: a.y + Math.sin(ang) * dist + (Math.random() - 0.5) * 10,
            vx: (Math.random() - 0.5) * 40,
            vy: -20 - Math.random() * 40,
            radius: a.move.sizeTier === 'huge' ? 3.5 : 2.2,
            color: a.move.coreColor,
            life: 0.22,
            maxLife: 0.22,
          });
        }
      }

      // Airborne combat rules:
      // - Flying-type Pokémon hovering in air: IMMUNE to Physical attacks, but Special attacks HIT for 1.2× damage!
      // - Non-flying Pokémon at peak jump height: briefly dodges ground/projectile/beam attacks.
      const targetIsAirborneFlying =
        target.isFlying || (target.z > 16 && target.member.species.types.includes('flying'));
      const isPhysical = a.move.category === 'physical';
      const dodgedByJump = !targetIsAirborneFlying && target.z > 16;

      if (
        !a.hasHit &&
        !dodgedByJump &&
        target.teleportTimer <= 0 &&
        target.invulnTimer <= 0 &&
        this.checkAttackHit(a, target)
      ) {
        if (targetIsAirborneFlying && isPhysical) {
          if (!a.immuneShown) {
            a.immuneShown = true;
            this.spawnText(target.x, target.y - 34, 'FLYING IMMUNE!', '#a78bfa', 0.85);
          }
        } else {
          a.hasHit = true;
          this.applyHit(a, owner, target, targetIsAirborneFlying && !isPhysical ? 1.2 : 1.0);
          if (a.move.archetype === 'projectile') {
            this.attacks.splice(i, 1);
            continue;
          }
        }
      }

      const outOfBounds =
        a.move.archetype === 'projectile' &&
        (a.x < ARENA.left ||
          a.x > ARENA.right ||
          a.y < ARENA.top ||
          a.y > ARENA.bottom ||
          a.distanceTraveled >= a.move.range);

      if (a.elapsed >= a.duration || outOfBounds) {
        this.attacks.splice(i, 1);
      }
    }
  }

  private checkAttackHit(a: ActiveAttack, target: Fighter): boolean {
    const tr = target.member.species.radius;

    if (a.move.archetype === 'cone') {
      const dx = target.x - a.x;
      const dy = target.y - a.y;
      const dist = Math.hypot(dx, dy);
      const grow = Math.min(1, a.elapsed / 0.12);
      if (dist > a.move.range * grow + tr) return false;
      if (dist <= tr + 8) return true;
      const dot = (dx / dist) * a.dirX + (dy / dist) * a.dirY;
      const angleDiff = Math.acos(Math.max(-1, Math.min(1, dot)));
      const halfAngle = (a.move.coneAngle ?? 0.45) + Math.atan2(tr, dist);
      return angleDiff <= halfAngle;
    }

    if (a.move.archetype === 'beam') {
      const x1 = a.x;
      const y1 = a.y;
      const x2 = a.x + a.dirX * a.move.range;
      const y2 = a.y + a.dirY * a.move.range;
      const ldx = x2 - x1;
      const ldy = y2 - y1;
      const lenSq = ldx * ldx + ldy * ldy || 1;
      const t = Math.max(0, Math.min(1, ((target.x - x1) * ldx + (target.y - y1) * ldy) / lenSq));
      const cx = x1 + t * ldx;
      const cy = y1 + t * ldy;
      const hitRadius = a.move.type === 'electric' ? 12 : a.move.radius;
      return Math.hypot(target.x - cx, target.y - cy) <= hitRadius + tr;
    }

    if (a.move.archetype === 'aoe') {
      const progress = Math.min(1, a.elapsed / (a.duration * 0.75));
      const currentRadius = a.move.radius * progress;
      return Math.hypot(target.x - a.x, target.y - a.y) <= currentRadius + tr;
    }

    return Math.hypot(target.x - a.x, target.y - a.y) <= a.move.radius + tr;
  }

  private applyHit(a: ActiveAttack, attacker: Fighter, target: Fighter, extraMultiplier = 1.0): void {
    const typeMult = getTypeMultiplier(a.move.type, target.member.species.types);
    const stab = attacker.member.species.types.includes(a.move.type) ? 1.2 : 1.0;
    const isPhysical = a.move.category === 'physical';
    const isCrit = typeMult > 0 && Math.random() < attacker.member.stats.critChance;

    const damage = calculateDamage({
      level: attacker.member.level,
      power: a.move.power,
      isPhysical,
      attacker: attacker.member.stats,
      defender: target.member.stats,
      stab,
      typeMultiplier: typeMult,
      isCrit,
      extraMultiplier,
    });

    const prevHp = target.member.hp;
    target.member.hp = Math.max(0, target.member.hp - damage);
    const actualDamage = Math.max(0, prevHp - target.member.hp);
    target.hitFlashTimer = 0.14;
    target.invulnTimer = 0.18;
    target.isCharging = false;

    // Physical hits deal heavier knockback, resisted by Defender's Defense
    const kbResist = isPhysical
      ? Math.max(0.5, Math.min(1.4, attacker.member.stats.attack / Math.max(10, target.member.stats.defense)))
      : 1.0;
    target.x += a.dirX * a.move.knockback * 0.14 * kbResist;
    target.y += a.dirY * a.move.knockback * 0.14 * kbResist;

    const burstCount =
      a.move.sizeTier === 'huge' ? 28 : a.move.sizeTier === 'large' ? 18 : a.move.sizeTier === 'medium' ? 12 : 8;
    this.spawnBurst(target.x, target.y, a.move.color, typeMult >= 2 || isCrit ? burstCount + 6 : burstCount);
    this.audio.play(typeMult >= 2 || isCrit || a.move.sizeTier === 'huge' ? 'hit_super' : 'hit_normal', 0.26);

    if (typeMult === 0) {
      this.spawnText(target.x, target.y - 24, 'NO EFFECT', '#94a3b8', 0.95);
    } else {
      const dmgColor = isCrit ? '#fb7185' : typeMult >= 2 ? '#fde047' : typeMult < 1 ? '#94a3b8' : '#ffffff';
      const dmgScale = a.move.sizeTier === 'huge' || isCrit ? 1.35 : typeMult >= 2 ? 1.25 : 1.0;
      this.spawnText(target.x, target.y - 24, `-${damage}`, dmgColor, dmgScale);
      if (a.move.sizeTier === 'huge') {
        this.hitstopTimer = 0.08;
        this.triggerShake(0.28, 10);
      } else if (typeMult >= 2 || isCrit) {
        this.hitstopTimer = 0.05;
        this.triggerShake(0.18, 6);
      } else if (a.move.sizeTier === 'large') {
        this.triggerShake(0.14, 5);
      } else {
        this.triggerShake(0.09, 2.5);
      }

      if (extraMultiplier > 1.05) {
        this.spawnText(target.x, target.y - 58, 'AIRBORNE 1.2×!', '#c084fc', 0.85);
      }
      if (isCrit) {
        this.spawnText(target.x, target.y - 42, 'CRITICAL HIT!', '#fb7185', 0.9);
      } else if (typeMult >= 2) {
        this.spawnText(target.x, target.y - 42, 'SUPER EFFECTIVE!', '#fbbf24', 0.85);
      } else if (typeMult < 1) {
        this.spawnText(target.x, target.y - 42, 'NOT VERY EFFECTIVE', '#cbd5e1', 0.78);
      }
    }

    // Pro-rata XP granted immediately during battle based on % of enemy HP dealt!
    if (target.isEnemy && actualDamage > 0 && this.enemyTotalBattleXp > 0) {
      const enemyMaxHp = Math.max(1, target.member.stats.maxHp);
      const fracDealt = Math.min(1, (enemyMaxHp - target.member.hp) / enemyMaxHp);
      const targetCumXp = Math.round(this.enemyTotalBattleXp * fracDealt);
      const hitXp = Math.max(0, targetCumXp - this.enemyXpGrantedSoFar);
      if (hitXp > 0) {
        this.enemyXpGrantedSoFar += hitXp;
        this.spawnText(this.player.x, this.player.y - 36, `+${hitXp} XP`, '#fde047', 0.95);
        const res = this.applyXpAndEvolution(this.player.member, hitXp);
        if (res.evolvedFromSpecies && res.evolvedToSpecies) {
          this.spawnBurst(this.player.x, this.player.y, '#fde047', 30);
          this.spawnText(this.player.x, this.player.y - 56, 'EVOLVED!', '#fde047', 1.3);
          this.triggerEvolutionCutscene(res.evolvedFromSpecies, res.evolvedToSpecies);
        } else if (res.leveledUp) {
          this.spawnBurst(this.player.x, this.player.y, '#38bdf8', 18);
          this.spawnText(this.player.x, this.player.y - 54, `LV UP! ${this.player.member.level}`, '#38bdf8', 1.2);
          this.audio.play('catch_success', 0.22);
        }
      }
    }

    if (target.member.hp <= 0) {
      this.spawnBurst(target.x, target.y, target.member.species.palette.body, 22);
      if (target.isEnemy) {
        this.awardVictoryRewards(false);
      } else {
        const aliveIdx = this.party.findIndex((m) => m.hp > 0);
        if (aliveIdx !== -1) {
          this.activePartyIndex = aliveIdx;
          const nextMember = this.party[aliveIdx];
          this.player = this.makeFighter(
            nextMember,
            false,
            this.player.x,
            this.player.y,
            this.player.facingX,
            this.player.facingY,
          );
          this.player.invulnTimer = 0.8;
          this.showBanner(`Go, ${nextMember.species.name}!`, 1.5);
          this.triggerSwitchCutscene(nextMember.species);
        } else {
          this.state = 'defeat';
          const revertedEvolution = this.rollbackPartyAfterDefeat();
          if (this.battleMode === 'story_wild') {
            this.showBanner('All POKéMON fainted! Scurrying back home...', 2.0);
            setTimeout(() => this.onStoryBattleDefeat?.(revertedEvolution), 1200);
          } else {
            this.showBanner(`All Pokémon fainted! (Streak: ${this.winStreak}) Tap ATK to Draft`, 99);
          }
        }
      }
    }
  }

  private awardVictoryRewards(caught: boolean): void {
    this.state = 'victory';
    this.winStreak += 1;
    this.audio.play('catch_success', 0.26);

    const enemyMem = this.enemy.member;
    // Record this species defeat so future kills of the same species diminish by -4% XP each time
    if (!caught) {
      const spId = enemyMem.species.id;
      this.speciesDefeatCount.set(spId, (this.speciesDefeatCount.get(spId) ?? 0) + 1);
    }
    const totalXp =
      this.enemyTotalBattleXp > 0
        ? this.enemyTotalBattleXp
        : calcBattleXpReward(enemyMem.species.dexNumber, enemyMem.level, this.currentEncounter.isRare);
    const remainingXp = Math.max(0, totalXp - this.enemyXpGrantedSoFar);
    this.enemyXpGrantedSoFar = totalXp;

    const notes: string[] = [];
    if (remainingXp > 0) {
      this.spawnText(this.player.x, this.player.y - 36, `+${remainingXp} XP`, '#fde047', 1.15);
    }

    this.party.forEach((m, idx) => {
      if (m.hp <= 0) return;
      const gained = idx === this.activePartyIndex ? remainingXp : Math.max(4, Math.round(totalXp * 0.4));
      if (gained <= 0) return;
      const res = this.applyXpAndEvolution(m, gained);
      if (res.evolvedFromSpecies && res.evolvedToSpecies) {
        notes.push(`${res.evolvedFrom} evolved into ${res.evolvedTo}!`);
        if (idx === this.activePartyIndex) {
          this.spawnBurst(this.player.x, this.player.y, '#fde047', 30);
          this.spawnText(this.player.x, this.player.y - 56, 'EVOLVED!', '#fde047', 1.3);
          this.triggerEvolutionCutscene(res.evolvedFromSpecies, res.evolvedToSpecies);
        }
      } else if (res.leveledUp && idx === this.activePartyIndex) {
        notes.push(`${m.species.name} grew to Lv.${m.level}!`);
        this.spawnBurst(this.player.x, this.player.y, '#38bdf8', 18);
        this.spawnText(this.player.x, this.player.y - 54, `LV UP! ${m.level}`, '#38bdf8', 1.2);
      }
    });

    if (this.battleMode === 'story_wild') {
      this.saveStoryState();
      if (caught) {
        this.showBanner(`Gotcha! ${enemyMem.species.name} was caught! Returning to Pallet Town...`, 2.0);
        if (!this.evolutionCutscene) {
          setTimeout(() => this.onStoryBattleExit?.(), 1100);
        }
      } else {
        this.showBanner(`${enemyMem.species.name} fainted! Choose your next action.`, 99);
        if (this.evolutionCutscene) {
          this.pendingStoryVictoryChoice = {
            enemyName: enemyMem.species.name,
            pokeballs: this.pokeballCount,
          };
        } else {
          this.onStoryVictoryChoice?.(enemyMem.species.name, this.pokeballCount);
        }
      }
      return;
    }

    const prefix = caught
      ? `Gotcha! ${enemyMem.species.name} caught!`
      : `${enemyMem.species.name} fainted!`;
    const extra = notes.length > 0 ? ` ${notes[0]}` : ` +${totalXp} XP!`;
    this.showBanner(`${prefix}${extra} Tap ATK for next battle`, 99);
  }

  private applyXpAndEvolution(
    member: PartyMember,
    xpGain: number,
  ): {
    leveledUp: boolean;
    evolvedFrom?: string;
    evolvedTo?: string;
    evolvedFromSpecies?: PokemonSpecies;
    evolvedToSpecies?: PokemonSpecies;
  } {
    member.xp += xpGain;
    let leveledUp = false;
    let evolvedFrom: string | undefined;
    let evolvedTo: string | undefined;
    let evolvedFromSpecies: PokemonSpecies | undefined;
    let evolvedToSpecies: PokemonSpecies | undefined;

    while (member.level < 100 && member.xp >= xpRequiredForLevel(member.level + 1)) {
      member.level += 1;
      leveledUp = true;

      const oldMaxHp = member.stats.maxHp;
      const oldMaxMp = member.stats.maxMp;
      member.stats = computeBattleStats(member.species.dexNumber, member.level, member.species.weightKg);
      member.hp = Math.min(member.stats.maxHp, member.hp + Math.max(1, member.stats.maxHp - oldMaxHp));
      member.mp = Math.min(member.stats.maxMp, member.mp + Math.max(1, member.stats.maxMp - oldMaxMp));

      const nextSpecies = checkEvolution(member.species.id, member.level);
      if (nextSpecies) {
        if (!evolvedFrom) {
          evolvedFrom = member.species.name;
          evolvedFromSpecies = member.species;
        }
        const preEvoMaxHp = member.stats.maxHp;
        const preEvoMaxMp = member.stats.maxMp;
        member.species = nextSpecies;
        member.stats = computeBattleStats(nextSpecies.dexNumber, member.level, nextSpecies.weightKg);
        member.hp = Math.min(member.stats.maxHp, member.hp + Math.max(0, member.stats.maxHp - preEvoMaxHp));
        member.mp = Math.min(member.stats.maxMp, member.mp + Math.max(0, member.stats.maxMp - preEvoMaxMp));
        evolvedTo = nextSpecies.name;
        evolvedToSpecies = nextSpecies;
      }
    }

    return { leveledUp, evolvedFrom, evolvedTo, evolvedFromSpecies, evolvedToSpecies };
  }

  private switchParty(delta: number): void {
    const count = this.party.length;
    for (let step = 1; step < count; step++) {
      const nextIdx = (this.activePartyIndex + delta * step + count) % count;
      if (this.party[nextIdx].hp > 0) {
        this.activePartyIndex = nextIdx;
        const member = this.party[nextIdx];
        this.player = this.makeFighter(
          member,
          false,
          this.player.x,
          this.player.y,
          this.player.facingX,
          this.player.facingY,
        );
        this.player.invulnTimer = 0.6;
        this.spawnBurst(this.player.x, this.player.y, '#93c5fd', 12);
        this.showBanner(`Switched to ${member.species.name}!`, 1.1);
        this.triggerSwitchCutscene(member.species);
        return;
      }
    }
  }

  private throwPokeball(): void {
    if (this.pokeballCount <= 0) {
      this.showBanner('No Poké Balls left!', 1.2);
      return;
    }
    if (this.pokeballs.length > 0) return;

    this.pokeballCount -= 1;
    const dir = this.getAimDirection(this.player, this.enemy);
    this.audio.play('pokeball_throw', 0.25);
    this.pokeballs.push({
      x: this.player.x + dir.x * 18,
      y: this.player.y + dir.y * 18,
      vx: dir.x * 360,
      vy: dir.y * 360,
      elapsed: 0,
      spin: 0,
    });
  }

  private updatePokeballs(dt: number): void {
    for (let i = this.pokeballs.length - 1; i >= 0; i--) {
      const b = this.pokeballs[i];
      b.elapsed += dt;
      b.spin += dt * 16;
      b.x += b.vx * dt;
      b.y += b.vy * dt;

      const dist = Math.hypot(b.x - this.enemy.x, b.y - this.enemy.y);
      if (dist <= this.enemy.member.species.radius + 10) {
        const maxHp = this.getMaxHp(this.enemy.member);
        const hpRatio = this.enemy.member.hp / maxHp;
        const catchChance = Math.min(0.95, Math.max(0.18, 1 - hpRatio * 0.85));

        this.pokeballs.splice(i, 1);
        if (Math.random() <= catchChance) {
          this.spawnBurst(this.enemy.x, this.enemy.y, '#fde047', 24);
          this.caughtNames.push(this.enemy.member.species.name);
          if (this.party.length < 6) {
            this.party.push(createPartyMember(this.enemy.member.species, this.enemy.member.level));
          }
          this.awardVictoryRewards(true);
        } else {
          this.spawnBurst(this.enemy.x, this.enemy.y, '#ef4444', 10);
          this.spawnText(this.enemy.x, this.enemy.y - 26, 'BROKE FREE!', '#f87171', 0.95);
        }
        continue;
      }

      if (b.elapsed > 1.2 || b.x < ARENA.left || b.x > ARENA.right || b.y < ARENA.top || b.y > ARENA.bottom) {
        this.pokeballs.splice(i, 1);
      }
    }
  }

  private spawnBurst(x: number, y: number, color: string, count: number): void {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const speed = 45 + Math.random() * 140;
      const life = 0.22 + Math.random() * 0.25;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        radius: 2.5 + Math.random() * 3,
        color,
        life,
        maxLife: life,
      });
    }
  }

  private spawnText(x: number, y: number, text: string, color: string, scale = 1): void {
    this.floatingTexts.push({
      x,
      y,
      vy: -42,
      text,
      color,
      life: 0.85,
      maxLife: 0.85,
      scale,
    });
  }

  private triggerShake(duration: number, intensity: number): void {
    this.shakeTimer = Math.max(this.shakeTimer, duration);
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
  }

  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.94;
      p.vy *= 0.94;
      if (p.life <= 0) this.particles.splice(i, 1);
    }
  }

  private updateFloatingTexts(dt: number): void {
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const t = this.floatingTexts[i];
      t.life -= dt;
      t.y += t.vy * dt;
      t.vy *= 0.95;
      if (t.life <= 0) this.floatingTexts.splice(i, 1);
    }
  }

  private getMaxHp(member: PartyMember): number {
    return member.stats.maxHp;
  }

  public render(ctx: CanvasRenderingContext2D, width: number, height: number): void {
    ctx.save();
    if (this.shakeTimer > 0) {
      const sx = (Math.random() - 0.5) * this.shakeIntensity * 2;
      const sy = (Math.random() - 0.5) * this.shakeIntensity * 2;
      ctx.translate(sx, sy);
    }

    this.drawArena(ctx, width, height);
    this.drawPokeballs(ctx);

    const fighters = [this.player, this.enemy].sort((a, b) => a.y - b.y);
    for (const f of fighters) {
      if (f.member.hp > 0) {
        if (f.teleportTimer > 0) {
          // Vanished in transit — draw pulsing neon Psychic Warp Star at destination!
          const p = 1 - Math.min(1, f.teleportTimer / 0.24);
          drawTeleportWarpEffect(ctx, f.teleportTargetX, f.teleportTargetY, p);
          continue;
        }
        drawPokemonSprite(ctx, {
          species: f.member.species,
          x: f.x,
          y: f.y,
          z: f.z,
          facingX: f.facingX,
          facingY: f.facingY,
          animTime: f.animTime,
          isMoving: Math.hypot(f.vx, f.vy) > 10,
          isCharging: f.isCharging,
          isCasting: f.castingMove !== null,
          castColor: f.castingMove?.color,
          hitFlashTimer: f.hitFlashTimer,
          invulnTimer: f.invulnTimer,
          isEnemy: f.isEnemy,
        });
      }
    }

    for (const a of this.attacks) {
      drawAttackEffect(ctx, a);
    }

    this.drawParticles(ctx);
    this.drawFloatingTexts(ctx);
    ctx.restore();

    this.drawHUD(ctx, width, height);

    if (this.switchCutscene) {
      renderPokeballCutscene(ctx, width, height, this.switchCutscene);
    }

    if (this.evolutionCutscene && !this.fatalityCutscene) {
      renderEvolutionCutscene(ctx, width, height, this.evolutionCutscene);
    }

    if (this.fatalityCutscene) {
      renderFatalityCutscene(ctx, width, height, this.fatalityCutscene);
    }
  }

  private drawArena(ctx: CanvasRenderingContext2D, width: number, height: number): void {
    const theme = this.currentEncounter.arenaTheme;

    ctx.fillStyle = theme === 'gym' ? '#27272a' : theme === 'forest' ? '#14291d' : '#1b3824';
    ctx.fillRect(0, 0, width, height);

    ctx.fillStyle = theme === 'gym' ? '#57534e' : theme === 'forest' ? '#244a32' : '#3b7a44';
    ctx.fillRect(ARENA.left, ARENA.top, ARENA.right - ARENA.left, ARENA.bottom - ARENA.top);

    ctx.strokeStyle = 'rgba(0, 0, 0, 0.08)';
    ctx.lineWidth = 1;
    for (let x = ARENA.left; x <= ARENA.right; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, ARENA.top);
      ctx.lineTo(x, ARENA.bottom);
      ctx.stroke();
    }
    for (let y = ARENA.top; y <= ARENA.bottom; y += 32) {
      ctx.beginPath();
      ctx.moveTo(ARENA.left, y);
      ctx.lineTo(ARENA.right, y);
      ctx.stroke();
    }

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(360, 234, 130, 72, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = theme === 'gym' ? '#a8a29e' : '#14532d';
    ctx.lineWidth = 4;
    ctx.strokeRect(ARENA.left, ARENA.top, ARENA.right - ARENA.left, ARENA.bottom - ARENA.top);
  }

  private drawPokeballs(ctx: CanvasRenderingContext2D): void {
    for (const b of this.pokeballs) {
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.spin);
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(0, 0, 8, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.arc(0, 0, 8, 0, Math.PI);
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 8, 0, Math.PI * 2);
      ctx.moveTo(-8, 0);
      ctx.lineTo(8, 0);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  private drawParticles(ctx: CanvasRenderingContext2D): void {
    for (const p of this.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  private drawFloatingTexts(ctx: CanvasRenderingContext2D): void {
    for (const t of this.floatingTexts) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, t.life / t.maxLife);
      ctx.font = `bold ${Math.round(14 * t.scale)}px ui-monospace, monospace`;
      ctx.textAlign = 'center';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 3;
      ctx.strokeText(t.text, t.x, t.y);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x, t.y);
      ctx.restore();
    }
  }

  private drawHUD(ctx: CanvasRenderingContext2D, width: number, height: number): void {
    ctx.fillStyle = '#111827';
    ctx.fillRect(0, 0, width, 76);
    ctx.fillStyle = '#1f2937';
    ctx.fillRect(0, 74, width, 2);

    this.drawFighterBar(ctx, this.player.member, 16, 4, 270, false);
    this.drawFighterBar(ctx, this.enemy.member, width - 286, 4, 270, true);

    ctx.textAlign = 'center';
    ctx.font = 'bold 10.5px ui-monospace, monospace';
    ctx.fillStyle = this.currentEncounter.isRare ? '#fde047' : '#94a3b8';
    ctx.fillText(
      this.currentEncounter.isRare ? '★ RARE ARENA ★' : 'RANDOM ARENA',
      width / 2,
      20,
    );
    ctx.fillStyle = '#38bdf8';
    ctx.fillText(`WINS: ${this.winStreak}`, width / 2, 37);
    if (this.caughtNames.length > 0) {
      ctx.fillStyle = '#fbbf24';
      ctx.fillText(`CAUGHT: ${this.caughtNames.length}`, width / 2, 54);
    }

    // Bottom Move Selector Tray (compact 66px height for extra arena room)
    ctx.fillStyle = '#111827';
    ctx.fillRect(0, height - 66, width, 66);
    ctx.fillStyle = '#1f2937';
    ctx.fillRect(0, height - 66, width, 2);

    const moves = this.player.member.species.moves;
    const slotW = 132;
    const slotH = 48;
    const startX = 16;
    const slotY = height - 56;

    const resolvedSpec = this.getResolvedSpecialSlot(this.player.member);

    for (let i = 0; i < 4; i++) {
      const move = MOVES[moves[i]];
      if (!move) continue;
      const sx = startX + i * (slotW + 10);
      const unlocked = isMoveUnlocked(move.id, i, this.player.member.level);
      const reqLv = getMoveUnlockLevel(move.id, i);
      const cd = this.player.member.cooldowns[move.id] ?? 0;
      const costs = this.getMoveCosts(move, i);
      const canAfford = this.player.member.mp >= costs.en && this.player.member.stamina >= costs.st;
      const isArmedSpecial = unlocked && i === resolvedSpec;

      ctx.fillStyle = !unlocked
        ? '#090e1a'
        : isArmedSpecial
          ? '#273552'
          : canAfford && cd <= 0
            ? '#1e293b'
            : '#0f172a';
      ctx.strokeStyle = !unlocked
        ? '#334155'
        : isArmedSpecial
          ? '#fde047'
          : i === 0
            ? '#f59e0b'
            : TYPE_COLORS[move.type];
      ctx.lineWidth = isArmedSpecial ? 3 : 1.5;
      ctx.fillRect(sx, slotY, slotW, slotH);
      ctx.strokeRect(sx, slotY, slotW, slotH);

      if (unlocked && cd > 0) {
        const ratio = Math.min(1, cd / this.getMoveCooldown(move));
        ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
        ctx.fillRect(sx, slotY, slotW, slotH * ratio);
      }

      ctx.textAlign = 'left';
      ctx.fillStyle = !unlocked ? '#64748b' : isArmedSpecial ? '#fde047' : i === 0 ? '#fbbf24' : '#94a3b8';
      ctx.font = 'bold 9.5px ui-monospace, monospace';
      ctx.fillText(
        !unlocked
          ? `[${i + 1}] LOCKED`
          : i === 0
            ? '[1] ATK (LEFT)'
            : isArmedSpecial
              ? `[${i + 1}] SPC ARMED`
              : `[${i + 1}] ${move.sizeTier.toUpperCase()}`,
        sx + 7,
        slotY + 13,
      );

      ctx.fillStyle = !unlocked ? '#475569' : canAfford ? '#f8fafc' : '#64748b';
      ctx.font = 'bold 12px sans-serif';
      ctx.fillText(move.name, sx + 7, slotY + 29);

      if (!unlocked) {
        ctx.fillStyle = '#64748b';
        ctx.font = 'bold 10.5px ui-monospace, monospace';
        ctx.fillText(`UNLOCKS LV.${reqLv}`, sx + 7, slotY + 43);
      } else {
        const isPhys = move.category === 'physical';
        ctx.fillStyle =
          i === 0 ? '#4ade80' : !canAfford ? '#ef4444' : isPhys ? '#fb923c' : '#38bdf8';
        ctx.font = 'bold 9.5px ui-monospace, monospace';
        ctx.fillText(
          i === 0
            ? 'BASIC • FREE'
            : isPhys
              ? `${costs.st} ST • ${costs.en} EN`
              : `${costs.en} EN • ${costs.st} ST`,
          sx + 7,
          slotY + 43,
        );

        if (cd > 0) {
          const realSec = cd / Math.max(0.1, this.player.member.stats.cooldownRecoveryRate);
          ctx.textAlign = 'right';
          ctx.fillStyle = '#fde047';
          ctx.fillText(`${realSec.toFixed(1)}s`, sx + slotW - 7, slotY + 43);
        }
      }
    }

    // Roster / Menu trigger box (bottom right)
    const partyX = width - 130;
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.5;
    ctx.fillRect(partyX, slotY, 114, slotH);
    ctx.strokeRect(partyX, slotY, 114, slotH);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#93c5fd';
    ctx.font = 'bold 9.5px ui-monospace, monospace';
    ctx.fillText('SELECT MENU', partyX + 57, slotY + 15);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 12px sans-serif';
    ctx.fillText(`POKéMON (${this.party.length})`, partyX + 57, slotY + 34);

    if (this.bannerTimer > 0 && this.bannerText && !this.isPaused && !this.awaitingDraft) {
      ctx.save();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      const bw = Math.min(width - 40, Math.max(260, this.bannerText.length * 7.6 + 36));
      const bx = (width - bw) / 2;
      const by = 88;
      ctx.fillRect(bx, by, bw, 34);
      ctx.strokeRect(bx, by, bw, 34);
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 12.5px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(this.bannerText, width / 2, by + 22);
      ctx.restore();
    }

    if (this.isPaused) {
      const pSp = this.player.member.species;
      const ps = this.player.member.stats;
      const eSp = this.enemy.member.species;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
      ctx.fillRect(0, 68, width, height - 134);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fde047';
      ctx.font = 'bold 26px ui-monospace, monospace';
      ctx.fillText('PAUSED', width / 2, 168);
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 13px sans-serif';
      ctx.fillText(
        `#${String(pSp.dexNumber).padStart(3, '0')} ${pSp.name} (${pSp.weightKg}kg • Lv.${this.player.member.level})  vs  #${String(eSp.dexNumber).padStart(3, '0')} ${eSp.name} (${eSp.weightKg}kg • Lv.${this.enemy.member.level})`,
        width / 2,
        205,
      );
      ctx.fillStyle = '#38bdf8';
      ctx.font = 'bold 11.5px ui-monospace, monospace';
      ctx.fillText(
        `HP ${ps.maxHp} • ATK ${ps.attack} • DEF ${ps.defense} • SP.A ${ps.spAttack} • SP.D ${ps.spDefense} • SPD ${ps.speed} (${ps.moveSpeed}px/s) • ACC ${ps.accuracy}`,
        width / 2,
        238,
      );
      ctx.fillStyle = '#93c5fd';
      ctx.font = '12.5px sans-serif';
      ctx.fillText('Press START to resume  •  Press SELECT for Party, Draft & Bag', width / 2, 272);
    }
  }

  private drawFighterBar(
    ctx: CanvasRenderingContext2D,
    member: PartyMember,
    x: number,
    y: number,
    w: number,
    isEnemy: boolean,
  ): void {
    const maxHp = this.getMaxHp(member);
    const hpRatio = Math.max(0, member.hp / maxHp);
    const mpRatio = Math.max(0, member.mp / member.stats.maxMp);
    const stRatio = Math.max(0, member.stamina / member.stats.maxStamina);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 11.5px sans-serif';
    ctx.fillText(
      `Lv.${member.level} ${member.species.name} (${member.species.heightM.toFixed(1)}m)`,
      x,
      y + 11,
    );

    const primaryType = member.species.types[0];
    ctx.fillStyle = TYPE_COLORS[primaryType];
    ctx.fillRect(x + w - 56, y, 56, 13);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 9px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(primaryType.toUpperCase(), x + w - 28, y + 10);

    const barY = y + 15;
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(x, barY, w, 10);
    ctx.fillStyle = hpRatio > 0.5 ? '#22c55e' : hpRatio > 0.22 ? '#facc15' : '#ef4444';
    ctx.fillRect(x + 1, barY + 1, (w - 2) * hpRatio, 8);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 8px ui-monospace, monospace';
    ctx.textAlign = isEnemy ? 'right' : 'left';
    ctx.fillText(`HP ${member.hp}/${maxHp}`, isEnemy ? x + w - 4 : x + 4, barY + 8);

    const mpY = y + 27;
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(x, mpY, w, 9);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(x + 1, mpY + 1, (w - 2) * mpRatio, 7);
    ctx.fillStyle = '#e0f2fe';
    ctx.font = 'bold 8px ui-monospace, monospace';
    ctx.fillText(
      `EN ${Math.floor(member.mp)}/${member.stats.maxMp}`,
      isEnemy ? x + w - 4 : x + 4,
      mpY + 7.5,
    );

    const stY = y + 38;
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(x, stY, w, 9);
    ctx.fillStyle = '#f97316';
    ctx.fillRect(x + 1, stY + 1, (w - 2) * stRatio, 7);
    ctx.fillStyle = '#fff7ed';
    ctx.font = 'bold 8px ui-monospace, monospace';
    ctx.fillText(
      `ST ${Math.floor(member.stamina)}/${member.stats.maxStamina}`,
      isEnemy ? x + w - 4 : x + 4,
      stY + 7.5,
    );

    let nextY = y + 49;
    if (member.species.types.includes('flying')) {
      const flyRatio = Math.max(0, member.flyEnergy / MAX_FLY_ENERGY);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(x, nextY, w, 8);
      ctx.fillStyle = '#a78bfa';
      ctx.fillRect(x + 1, nextY + 1, (w - 2) * flyRatio, 6);
      ctx.fillStyle = '#f5f3ff';
      ctx.font = 'bold 7.5px ui-monospace, monospace';
      ctx.fillText(
        `FLY ${Math.floor(member.flyEnergy)}/${MAX_FLY_ENERGY}`,
        isEnemy ? x + w - 4 : x + 4,
        nextY + 6.5,
      );
      nextY += 9;
    }

    if (!isEnemy) {
      const curLvXp = xpRequiredForLevel(member.level);
      const nextLvXp = xpRequiredForLevel(member.level + 1);
      const xpRatio =
        member.level >= 100
          ? 1
          : Math.max(0, Math.min(1, (member.xp - curLvXp) / Math.max(1, nextLvXp - curLvXp)));
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(x, nextY, w, 5);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(x + 1, nextY + 1, (w - 2) * xpRatio, 3);
    }
  }
}
