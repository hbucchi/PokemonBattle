import type { BattleScene, ObstacleKind } from '../battle/battleScene';
import type { MartTier } from '../data/items';
import { POKEMON_SPECIES } from '../data/pokemon';
import type { AudioManager } from '../engine/audio';

type GymLeaderBattleInfo = Parameters<BattleScene['startGymBattle']>[0];
import {
  CHAPTER_1_NODES,
  type VnBackgroundId,
  type VnChoiceOption,
  type VnMusicTrack,
  type VnNode,
  type VnStep,
  type VnTrainerConfig,
} from './chapter1';

const VN_SAVE_KEY = 'pokemon_battle_vn_node_v1';

export class VisualNovelScene {
  private rootEl: HTMLElement | null = null;
  private bgEl: HTMLElement | null = null;
  private chapterEl: HTMLElement | null = null;
  private locEl: HTMLElement | null = null;
  private comicStageEl: HTMLElement | null = null;
  private panelEls: Array<{ wrap: HTMLElement | null; img: HTMLImageElement | null }> = [];
  private speakerEl: HTMLElement | null = null;
  private textEl: HTMLElement | null = null;
  private nextHintEl: HTMLElement | null = null;
  private hotspotsWrapEl: HTMLElement | null = null;
  private choicesWrapEl: HTMLElement | null = null;
  private historyModalEl: HTMLElement | null = null;
  private historyBodyEl: HTMLElement | null = null;

  private currentNodeId = 'ch1_start';
  private stepIndex = 0;
  private visible = true;

  // Typewriter state
  private fullText = '';
  private revealedChars = 0;
  private typeTimer = 0;
  private readonly charsPerSec = 52;

  // Active character slots
  private leftSprite: string | null = null;
  private centerSprite: string | null = null;
  private rightSprite: string | null = null;
  private activeBg: VnBackgroundId = 'vn_bg_pallet';
  private activeMusic: VnMusicTrack = 'pallet';

  // Ephemeral override steps (for heal confirmations, starter fanfare, or revenge confrontations)
  private tempSteps: VnStep[] | null = null;
  private tempStepIndex = 0;
  private tempOnDone: (() => void) | null = null;

  // Pending post-battle continuation nodes
  private pendingWinNode = 'ch1_pallet_hub';
  private pendingLoseNode = 'ch1_pallet_hub';

  // Ren'Py dialogue history log
  private historyLog: Array<{ speaker: string; text: string; color?: string }> = [];

  // External callbacks wired by main.ts
  private onMenuToggle?: (open: boolean) => void;
  private onHealParty?: () => void;
  private onOpenMart?: (tier: MartTier, cityName: string) => void;
  private onStarterPick?: (speciesId: 'bulbasaur' | 'charmander' | 'squirtle') => void;
  private onTrainerBattle?: (
    leaderInfo: GymLeaderBattleInfo,
    roster: Array<{ speciesId: string; level: number }>,
    randomTeamCount?: number,
    allowedObstacles?: ObstacleKind[],
  ) => void;
  private onWildBattle?: (
    speciesId: string,
    level: number,
    isGymBattle?: boolean,
    allowedObstacles?: ObstacleKind[],
  ) => void;
  private getKilledTrainerSpecies?: (trainerName: string) => string[];
  private hasStarterCheck?: () => boolean;
  private hasBadgeCheck?: (badgeName: string) => boolean;

  constructor(private readonly audio: AudioManager) {
    this.bindDom();
    this.loadSavedNode();
  }

  private bindDom(): void {
    this.rootEl = document.getElementById('vn-overlay');
    this.rootEl?.classList.add('vn-comic-page');
    this.bgEl = document.getElementById('vn-bg');
    this.chapterEl = document.getElementById('vn-chapter-badge');
    this.locEl = document.getElementById('vn-location-title');
    this.comicStageEl = document.getElementById('vn-comic-stage');
    this.panelEls = [1, 2, 3].map((n) => ({
      wrap: document.getElementById(`vn-panel-${n}`),
      img: document.getElementById(`vn-panel-img-${n}`) as HTMLImageElement | null,
    }));
    this.speakerEl = document.getElementById('vn-speaker');
    this.textEl = document.getElementById('vn-text');
    this.nextHintEl = document.getElementById('vn-next-hint');
    this.hotspotsWrapEl = document.getElementById('vn-hotspots');
    this.choicesWrapEl = document.getElementById('vn-choices');
    this.historyModalEl = document.getElementById('vn-history-modal');
    this.historyBodyEl = document.getElementById('vn-history-body');

    const dialogBox = document.getElementById('vn-dialog-box');
    dialogBox?.addEventListener('click', (e) => {
      if ((e.target as HTMLElement)?.closest('button')) return;
      this.advance();
    });

    document.getElementById('vn-btn-menu')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.audio.play('ui_dialog_blip', 0.14);
      this.onMenuToggle?.(true);
    });

    document.getElementById('vn-btn-history')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.audio.play('ui_dialog_blip', 0.14);
      this.openHistory();
    });

    document.getElementById('vn-history-close')?.addEventListener('click', () => {
      this.historyModalEl?.classList.add('hidden');
    });

    document.getElementById('vn-btn-next')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.advance();
    });

    window.addEventListener('keydown', (e) => {
      if (!this.visible) return;
      if (this.historyModalEl && !this.historyModalEl.classList.contains('hidden')) {
        if (e.key === 'Escape') this.historyModalEl.classList.add('hidden');
        return;
      }
      // Don't hijack keys when another modal is open
      const anyModalOpen = Boolean(
        document.querySelector('.gb-menu:not(.hidden)'),
      );
      if (anyModalOpen) return;
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        this.advance();
      }
    });
  }

  public setMenuToggleListener(cb: (open: boolean) => void): void {
    this.onMenuToggle = cb;
  }
  public setHealPartyListener(cb: () => void): void {
    this.onHealParty = cb;
  }
  public setMartListener(cb: (tier: MartTier, cityName: string) => void): void {
    this.onOpenMart = cb;
  }
  public setStarterPickListener(cb: (speciesId: 'bulbasaur' | 'charmander' | 'squirtle') => void): void {
    this.onStarterPick = cb;
  }
  public setGymChallengeListener(
    cb: (
      leaderInfo: GymLeaderBattleInfo,
      roster: Array<{ speciesId: string; level: number }>,
      randomTeamCount?: number,
      allowedObstacles?: ObstacleKind[],
    ) => void,
  ): void {
    this.onTrainerBattle = cb;
  }
  public setWildEncounterListener(
    cb: (
      speciesId: string,
      level: number,
      isGymBattle?: boolean,
      allowedObstacles?: ObstacleKind[],
    ) => void,
  ): void {
    this.onWildBattle = cb;
  }
  public setKilledTrainerLookup(cb: (trainerName: string) => string[]): void {
    this.getKilledTrainerSpecies = cb;
  }
  public setProgressChecks(hasStarter: () => boolean, hasBadge: (b: string) => boolean): void {
    this.hasStarterCheck = hasStarter;
    this.hasBadgeCheck = hasBadge;
  }

  public setVisible(show: boolean): void {
    this.visible = show;
    if (this.rootEl) {
      this.rootEl.classList.toggle('hidden', !show);
    }
    document.body.classList.toggle('vn-mode', show);
    if (show) {
      this.renderCurrentStep();
    }
  }

  public getCurrentLocationTitle(): string {
    return CHAPTER_1_NODES[this.currentNodeId]?.locationTitle ?? 'CHAPTER 1';
  }

  public getCurrentMapTitle(): string {
    return this.getCurrentLocationTitle();
  }

  public getCurrentMapId(): 'pallet_town' | 'route_1' | 'viridian_forest' | 'pewter_city' {
    if (this.currentNodeId.includes('pewter') || this.currentNodeId === 'ch1_ending') return 'pewter_city';
    if (this.currentNodeId.includes('forest')) return 'viridian_forest';
    if (this.currentNodeId.includes('route1')) return 'route_1';
    return 'pallet_town';
  }

  public closeMenu(): void {
    // Menu overlay is managed by main.ts
  }

  public syncMusic(): void {
    const node = CHAPTER_1_NODES[this.currentNodeId];
    const track = node?.music ?? this.activeMusic;
    this.activeMusic = track;
    if (track === 'pallet') this.audio.playMusic('bgm_pallet', 0.24);
    else if (track === 'route1') this.audio.playMusic('bgm_route1', 0.24);
    else this.audio.playMusic('bgm_pewter', 0.24);
  }

  public resetToChapter1Start(): void {
    this.tempSteps = null;
    this.tempOnDone = null;
    this.historyLog = [];
    this.goToNode('ch1_start');
  }

  public resetToOaksLab(): void {
    this.tempSteps = null;
    this.tempOnDone = null;
    this.goToNode('ch1_oaks_lab');
  }

  public showStarterChosenDialog(speciesName: string): void {
    this.audio.play('catch_success', 0.28);
    this.runTempSequence(
      [
        {
          type: 'say',
          speaker: 'NARRATOR',
          bg: 'vn_bg_oaks_lab',
          left: 'vn_char_red',
          right: 'vn_char_oak',
          text: `You received ${speciesName.toUpperCase()} from Professor Oak!`,
        },
        {
          type: 'say',
          speaker: 'PROF. OAK',
          color: '#f59e0b',
          left: 'vn_char_red',
          right: 'vn_char_oak',
          text: `${speciesName.toUpperCase()} is brimming with energy! Treat your new partner well — and watch out for Gary!`,
        },
      ],
      () => this.goToNode('ch1_gary_duel'),
    );
  }

  public onBattleVictoryReturn(): void {
    this.setVisible(true);
    this.goToNode(this.pendingWinNode || 'ch1_pallet_hub');
    this.syncMusic();
  }

  public onBattleDefeatReturn(revertedEvolution?: boolean): void {
    this.setVisible(true);
    this.onHealParty?.();
    const target = this.pendingLoseNode || 'ch1_pallet_hub';
    this.runTempSequence(
      [
        {
          type: 'say',
          speaker: 'NARRATOR',
          left: 'red_defeat',
          right: null,
          text: revertedEvolution
            ? 'Your team collapsed and was rushed back to safety. Recent battle XP and evolution were lost, and your Pokémon have been healed.'
            : 'Your team was overwhelmed and rushed back to safety. Your Pokémon have been healed and are ready to try again.',
        },
      ],
      () => {
        this.goToNode(target);
        this.syncMusic();
      },
    );
  }

  public update(dt: number): void {
    if (!this.visible) return;
    if (this.revealedChars < this.fullText.length) {
      this.typeTimer += dt * this.charsPerSec;
      const nextCount = Math.min(this.fullText.length, Math.floor(this.typeTimer));
      if (nextCount !== this.revealedChars) {
        this.revealedChars = nextCount;
        if (this.textEl) {
          this.textEl.textContent = this.fullText.slice(0, this.revealedChars);
        }
        if (this.revealedChars >= this.fullText.length && this.nextHintEl) {
          this.nextHintEl.classList.remove('hidden');
        }
      }
    }
  }

  private loadSavedNode(): void {
    try {
      const saved = localStorage.getItem(VN_SAVE_KEY);
      if (saved && CHAPTER_1_NODES[saved]) {
        this.currentNodeId = saved;
      }
    } catch {
      // ignore storage errors
    }
  }

  private saveCurrentNode(): void {
    try {
      localStorage.setItem(VN_SAVE_KEY, this.currentNodeId);
    } catch {
      // ignore storage errors
    }
  }

  public goToNode(nodeId: string): void {
    const node: VnNode | undefined = CHAPTER_1_NODES[nodeId];
    if (!node) return;
    this.currentNodeId = node.id;
    this.stepIndex = 0;
    this.tempSteps = null;
    this.tempOnDone = null;
    this.activeBg = node.bg;
    if (node.music !== this.activeMusic) {
      this.activeMusic = node.music;
      this.syncMusic();
    }
    this.saveCurrentNode();
    this.renderCurrentStep();
  }

  private runTempSequence(steps: VnStep[], onDone: () => void): void {
    this.tempSteps = steps;
    this.tempStepIndex = 0;
    this.tempOnDone = onDone;
    this.renderCurrentStep();
  }

  private getActiveStep(): VnStep | null {
    if (this.tempSteps) {
      return this.tempSteps[this.tempStepIndex] ?? null;
    }
    const node = CHAPTER_1_NODES[this.currentNodeId];
    return node?.steps[this.stepIndex] ?? null;
  }

  private advance(): void {
    const step = this.getActiveStep();
    if (!step) return;
    if (step.type === 'choice') return; // Wait for player to pick an option

    // If typewriter is still typing, reveal the full line immediately
    if (this.revealedChars < this.fullText.length) {
      this.revealedChars = this.fullText.length;
      if (this.textEl) this.textEl.textContent = this.fullText;
      this.nextHintEl?.classList.remove('hidden');
      return;
    }

    this.audio.play('ui_dialog_blip', 0.12);

    if (this.tempSteps) {
      this.tempStepIndex += 1;
      if (this.tempStepIndex >= this.tempSteps.length) {
        const done = this.tempOnDone;
        this.tempSteps = null;
        this.tempOnDone = null;
        done?.();
      } else {
        this.renderCurrentStep();
      }
      return;
    }

    this.stepIndex += 1;
    this.renderCurrentStep();
  }

  private resolveComicImageUrl(spriteId: string): string {
    const s = spriteId.toLowerCase();
    if (s.startsWith('vn_comic_')) return `./sprites/${s}.jpg`;
    if (s.startsWith('vn_bg_')) return `./sprites/${s}.jpg`;
    if (s === 'red_defeat') return './sprites/vn_comic_red_defeat.jpg';
    if (s === 'red_victory') return './sprites/vn_comic_red_victory.jpg';
    if (s.includes('red')) return './sprites/vn_comic_red.jpg';
    if (s === 'gary_defeat') return './sprites/vn_comic_gary_defeat.jpg';
    if (s === 'gary_victory') return './sprites/vn_comic_gary_victory.jpg';
    if (s.includes('gary') || s.includes('blue')) return './sprites/vn_comic_gary.jpg';
    if (s.includes('oak')) return './sprites/vn_comic_oak.jpg';
    if (s.includes('mom')) return './sprites/vn_comic_mom.jpg';
    if (s.includes('nurse') || s.includes('joy')) return './sprites/vn_comic_nurse.jpg';
    if (s.includes('scientist')) return './sprites/vn_comic_scientist.jpg';
    if (s.includes('joey') || s.includes('youngster')) return './sprites/vn_comic_joey.jpg';
    if (s === 'carmen_defeat' || s === 'dancer_defeat') return './sprites/vn_comic_carmen_defeat.jpg';
    if (s.includes('carmen') || s.includes('dancer')) return './sprites/vn_comic_carmen.jpg';
    if (s.includes('charming')) return './sprites/vn_comic_charming.jpg';
    if (s.includes('aria') || s.includes('trainer_female')) return './sprites/vn_comic_aria.jpg';
    if (s.includes('chloe')) return './sprites/vn_comic_chloe.jpg';
    if (s.includes('bugcatcher') || s.includes('bug')) return './sprites/vn_comic_bugcatcher.jpg';
    if (s.includes('hiker')) return './sprites/vn_comic_hiker.jpg';
    if (s.includes('camper')) return './sprites/vn_comic_camper.jpg';
    if (s === 'brock_defeat') return './sprites/vn_comic_brock_defeat.jpg';
    if (s === 'brock_victory') return './sprites/vn_comic_brock_victory.jpg';
    if (s.includes('brock')) return './sprites/vn_comic_brock.jpg';
    if (s.includes('misty')) return './sprites/vn_comic_misty.jpg';
    return `./sprites/${spriteId}.png`;
  }

  private applyStageVisuals(step: {
    bg?: VnBackgroundId;
    left?: string | null;
    center?: string | null;
    right?: string | null;
  }): void {
    const node = CHAPTER_1_NODES[this.currentNodeId];
    if (step.bg) this.activeBg = step.bg;
    if (this.bgEl) {
      this.bgEl.style.backgroundImage = `url('./sprites/${this.activeBg}.jpg')`;
    }
    if (this.chapterEl && node) this.chapterEl.textContent = node.chapterLabel;
    if (this.locEl && node) this.locEl.textContent = node.locationTitle;

    if (step.left !== undefined) this.leftSprite = step.left;
    if (step.center !== undefined) this.centerSprite = step.center;
    if (step.right !== undefined) this.rightSprite = step.right;

    // Collect active character panels (preserving left -> center -> right order)
    const activeChars = [this.leftSprite, this.centerSprite, this.rightSprite].filter(
      (id): id is string => Boolean(id),
    );

    if (activeChars.length === 0) {
      // Pure location / map-hotspot screen: show single thick-bordered location panel
      this.rootEl?.classList.remove('vn-has-panels');
      this.comicStageEl?.classList.add('hidden');
      for (const p of this.panelEls) {
        p.wrap?.classList.add('hidden');
      }
      return;
    }

    // Build comic collage: mostly 2 boxes (3 boxes only as rare 3-character exceptions!)
    // - 1 character  -> 2 panels: [Location Establishing Shot] + [Character Panel]
    // - 2 characters -> 2 panels: [Left Character] + [Right Character]
    // - 3 characters -> 3 panels (exception): [Left] + [Center] + [Right]
    const panels: Array<{ url: string; isLoc: boolean }> = [];
    const locUrl = `./sprites/${this.activeBg}.jpg`;
    if (activeChars.length === 1) {
      panels.push({ url: locUrl, isLoc: true });
      panels.push({ url: this.resolveComicImageUrl(activeChars[0]), isLoc: false });
    } else if (activeChars.length === 2) {
      panels.push({ url: this.resolveComicImageUrl(activeChars[0]), isLoc: false });
      panels.push({ url: this.resolveComicImageUrl(activeChars[1]), isLoc: false });
    } else {
      for (const ch of activeChars.slice(0, 3)) {
        panels.push({ url: this.resolveComicImageUrl(ch), isLoc: false });
      }
    }

    this.rootEl?.classList.add('vn-has-panels');
    if (this.comicStageEl) {
      this.comicStageEl.dataset.panels = String(panels.length);
      this.comicStageEl.classList.remove('hidden');
    }
    this.panelEls.forEach((slot, idx) => {
      const data = panels[idx];
      if (!slot.wrap || !slot.img) return;
      if (!data) {
        slot.wrap.classList.add('hidden');
        slot.img.removeAttribute('src');
      } else {
        slot.wrap.classList.toggle('vn-panel-loc', data.isLoc);
        slot.img.src = data.url;
        slot.wrap.classList.remove('hidden');
      }
    });
  }

  private getTrainerPortraitId(posePrefix?: string): string | null {
    if (!posePrefix) return null;
    const map: Record<string, string> = {
      gary: 'vn_comic_gary',
      youngster: 'vn_comic_joey',
      dancer: 'vn_comic_carmen',
      charming: 'vn_comic_charming',
      aria: 'vn_comic_aria',
      chloe: 'vn_comic_chloe',
      bugcatcher: 'vn_comic_bugcatcher',
      hiker: 'vn_comic_hiker',
      camper: 'vn_comic_camper',
      brock: 'vn_comic_brock',
      misty: 'vn_comic_misty',
    };
    return map[posePrefix] ?? `${posePrefix}_throw`;
  }

  private renderCurrentStep(): void {
    const step = this.getActiveStep();
    if (!step) return;

    if (step.type === 'jump') {
      this.goToNode(step.target);
      return;
    }

    this.applyStageVisuals(step);

    if (step.type === 'say') {
      this.choicesWrapEl?.classList.add('hidden');
      if (this.choicesWrapEl) this.choicesWrapEl.innerHTML = '';
      this.hotspotsWrapEl?.classList.add('hidden');
      if (this.hotspotsWrapEl) this.hotspotsWrapEl.innerHTML = '';

      if (this.speakerEl) {
        if (step.speaker) {
          this.speakerEl.textContent = step.speaker;
          this.speakerEl.style.color = step.color ?? '#fde047';
          this.speakerEl.classList.remove('hidden');
        } else {
          this.speakerEl.classList.add('hidden');
        }
      }

      this.fullText = step.text;
      this.revealedChars = 0;
      this.typeTimer = 0;
      if (this.textEl) this.textEl.textContent = '';
      this.nextHintEl?.classList.add('hidden');

      this.historyLog.push({
        speaker: step.speaker ?? 'NARRATOR',
        text: step.text,
        color: step.color,
      });
      if (this.historyLog.length > 60) this.historyLog.shift();
      return;
    }

    if (step.type === 'choice') {
      if (this.speakerEl) {
        this.speakerEl.textContent = CHAPTER_1_NODES[this.currentNodeId]?.locationTitle ?? 'CHOOSE';
        this.speakerEl.style.color = '#93c5fd';
        this.speakerEl.classList.remove('hidden');
      }
      this.fullText = step.prompt;
      this.revealedChars = step.prompt.length;
      if (this.textEl) this.textEl.textContent = step.prompt;
      this.nextHintEl?.classList.add('hidden');

      if (!this.choicesWrapEl) return;
      this.choicesWrapEl.innerHTML = '';
      this.choicesWrapEl.classList.remove('hidden');

      const hasHotspots = step.options.some((o) => Boolean(o.hotspot));
      this.choicesWrapEl.classList.toggle('vn-choices-docked', hasHotspots);
      if (this.hotspotsWrapEl) {
        this.hotspotsWrapEl.innerHTML = '';
        this.hotspotsWrapEl.classList.toggle('hidden', !hasHotspots);
      }

      for (const opt of step.options) {
        if (opt.onlyIf === 'has_starter' && !this.hasStarterCheck?.()) continue;
        if (opt.onlyIf === 'no_starter' && this.hasStarterCheck?.()) continue;
        if (opt.onlyIf === 'has_boulder_badge' && !this.hasBadgeCheck?.('Boulder Badge')) continue;
        if (opt.onlyIf === 'no_boulder_badge' && this.hasBadgeCheck?.('Boulder Badge')) continue;

        const killed = opt.revengeTrainerName
          ? (this.getKilledTrainerSpecies?.(opt.revengeTrainerName) ?? [])
          : [];
        const isRevenge = killed.length > 0;
        const bustId =
          opt.action?.kind === 'trainer_battle'
            ? this.getTrainerPortraitId(opt.action.trainer.posePrefix)
            : null;

        const bustUrl = bustId ? this.resolveComicImageUrl(bustId) : null;

        // 1. Choice card with crisp circular Trainer Bust portrait on battle options!
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `vn-choice-btn vn-style-${isRevenge ? 'revenge' : (opt.style ?? 'primary')}`;
        const badgeHtml = isRevenge ? `<span class="vn-revenge-pill">🔥 VENGEANCE</span>` : '';
        const bustHtml = bustUrl
          ? `<img class="vn-choice-bust ${isRevenge ? 'vn-bust-revenge' : ''}" src="${bustUrl}" alt="" />`
          : '';
        btn.innerHTML = `
          ${bustHtml}
          <span class="vn-choice-body">
            <span class="vn-choice-label">${opt.label} ${badgeHtml}</span>
            ${opt.sub ? `<span class="vn-choice-sub">${isRevenge ? 'They remember what you did! (+4 Lv. Vengeance Battle • Resets tomorrow)' : opt.sub}</span>` : ''}
          </span>
        `;
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          this.audio.play('ui_dialog_blip', 0.15);
          this.executeChoice(opt);
        });
        this.choicesWrapEl.appendChild(btn);

        // 2. Interactive clickable Hotspot Pin directly on the HD background scene!
        if (opt.hotspot && this.hotspotsWrapEl) {
          const pin = document.createElement('button');
          pin.type = 'button';
          pin.className = `vn-hotspot vn-hs-${isRevenge ? 'revenge' : (opt.style ?? 'primary')}`;
          pin.style.left = `${opt.hotspot.xPct}%`;
          pin.style.top = `${opt.hotspot.yPct}%`;
          pin.innerHTML = bustUrl
            ? `<img class="vn-hotspot-bust" src="${bustUrl}" alt="" /><span class="vn-hotspot-label">${isRevenge ? '🔥 ' : ''}${opt.hotspot.badge}</span>`
            : `<span class="vn-hotspot-dot"></span><span class="vn-hotspot-label">${opt.hotspot.badge}</span>`;
          pin.addEventListener('click', (e) => {
            e.stopPropagation();
            this.audio.play('ui_dialog_blip', 0.15);
            this.executeChoice(opt);
          });
          this.hotspotsWrapEl.appendChild(pin);
        }
      }
    }
  }

  private executeChoice(opt: VnChoiceOption): void {
    if (!opt.action) {
      if (opt.next) this.goToNode(opt.next);
      return;
    }

    const act = opt.action;
    if (act.kind === 'pick_starter') {
      this.onStarterPick?.(act.speciesId);
      return;
    }

    if (act.kind === 'heal') {
      this.onHealParty?.();
      this.audio.play('catch_success', 0.28);
      const isPalletHome = this.currentNodeId.includes('pallet');
      this.runTempSequence(
        [
          {
            type: 'say',
            speaker: isPalletHome ? 'MOM' : 'NURSE JOY',
            color: '#4ade80',
            left: 'vn_comic_red',
            center: null,
            right: isPalletHome ? 'vn_comic_mom' : 'vn_comic_nurse',
            text: act.message,
          },
        ],
        () => this.goToNode(act.next),
      );
      return;
    }

    if (act.kind === 'mart') {
      this.onOpenMart?.(act.tier, act.cityName);
      return;
    }

    if (act.kind === 'wild_battle') {
      const pick = act.pool[Math.floor(Math.random() * act.pool.length)] ?? act.pool[0];
      const lv = pick.minLv + Math.floor(Math.random() * (pick.maxLv - pick.minLv + 1));
      this.pendingWinNode = act.returnNode;
      this.pendingLoseNode = act.returnNode;
      this.setVisible(false);
      this.onWildBattle?.(pick.speciesId, lv, false, act.allowedObstacles);
      return;
    }

    if (act.kind === 'trainer_battle') {
      const t = act.trainer;
      const killed = !t.isGym ? (this.getKilledTrainerSpecies?.(t.leaderName) ?? []) : [];
      const launch = () => {
        this.pendingWinNode = act.onWin;
        this.pendingLoseNode = act.onLose;
        this.setVisible(false);
        this.onTrainerBattle?.(
          {
            leaderName: t.leaderName,
            leaderSpriteId: t.leaderSpriteId,
            badgeName: t.badgeName,
            isGym: Boolean(t.isGym),
            keepExactLevels: t.keepExactLevels,
            voiceGroup: t.voiceGroup,
            posePrefix: t.posePrefix,
            powerTier: t.powerTier,
            prizeMoney: t.prizeMoney,
            victoryLines: t.victoryLines,
          },
          t.roster,
          undefined,
          t.allowedObstacles,
        );
      };

      const poseSprite = this.getTrainerPortraitId(t.posePrefix);
      if (killed.length > 0) {
        const killedNames = killed
          .slice(0, 3)
          .map((id) => POKEMON_SPECIES[id]?.name.toUpperCase() ?? id.toUpperCase())
          .join(' & ');
        this.runTempSequence(
          [
            {
              type: 'say',
              speaker: t.leaderName.toUpperCase(),
              color: '#f87171',
              left: 'vn_char_red',
              right: poseSprite,
              text: `YOU!! You murdered my ${killedNames}!! I've trained day and night for this — I WILL AVENGE THEM!!`,
            },
          ],
          launch,
        );
      } else {
        this.runTempSequence(
          [
            {
              type: 'say',
              speaker: t.leaderName.toUpperCase(),
              color: '#fde047',
              left: 'vn_char_red',
              right: poseSprite,
              text: this.getDefaultPreBattleLine(t),
            },
          ],
          launch,
        );
      }
    }
  }

  private getDefaultPreBattleLine(t: VnTrainerConfig): string {
    if (t.isGym) {
      return `So you've come to challenge ${t.leaderName.toUpperCase()}! Show me if your team can break through my rock-hard defense!`;
    }
    const name = t.leaderName.toLowerCase();
    if (name.includes('gary')) return `Ready for a rematch, Red? My Eevee and I aren't losing to you!`;
    if (name.includes('joey')) return `Hey Red! My Caterpie and Pidgey have been itching for a real Arena duel!`;
    if (name.includes('carmen')) return `Feel that beat, Red? Step into the square — my Nidoran and Oddish are ready to dance!`;
    if (name.includes('charming')) return `Oh, look who wandered by the Route 1 Oasis! My Pidgey and Oddish are ready to play!`;
    if (name.includes('aria')) return `Hold it right there! Before you enter Viridian Forest, prove your team can handle my Grass squad!`;
    if (name.includes('chloe')) return `Caught you under the canopy! Let's see how you handle my Oddish and Nidoran in the forest!`;
    if (name.includes('sammy')) return `Hey, wait up! My Weedle and Caterpie are the fastest bugs in Viridian Forest!`;
    if (name.includes('rick')) return `Aha! You stepped right into my bug ambush — let's battle!`;
    if (name.includes('bruno')) return `Bwahaha! Think you're tough enough for Brock? Test yourself against my Geodude and Machop first!`;
    if (name.includes('leo')) return `Hey! A fellow traveler in Pewter City — let's warm up with an Arena battle!`;
    return `Our eyes met! Ready to take on my team in the Arena?!`;
  }

  private openHistory(): void {
    if (!this.historyModalEl || !this.historyBodyEl) return;
    if (this.historyLog.length === 0) {
      this.historyBodyEl.innerHTML = `<div class="vn-history-empty">No dialogue recorded yet.</div>`;
    } else {
      this.historyBodyEl.innerHTML = this.historyLog
        .map(
          (entry) => `
            <div class="vn-history-row">
              <div class="vn-history-speaker" style="color:${entry.color ?? '#fde047'}">${entry.speaker}</div>
              <div class="vn-history-text">${entry.text}</div>
            </div>
          `,
        )
        .join('');
    }
    this.historyModalEl.classList.remove('hidden');
    this.historyBodyEl.scrollTop = this.historyBodyEl.scrollHeight;
  }
}
