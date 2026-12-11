import { isBattleRockTrack, synthesizeBattleRockTrack } from './battleMusicSynth';

/**
 * Hybrid AudioManager:
 * 1. Automatically uses generated ElevenLabs MP3 files in `public/audio/<sfxId>.mp3` if present.
 * 2. Synthesizes 3 exciting 60-second seamlessly looping battle rock tracks with subtle guitar.
 * 3. Plays rich contextualized Web Audio SFX for fire, blasts, shocks, water, ice, rock, and hits.
 */
export class AudioManager {
  private ctx: AudioContext | null = null;
  private fileBuffers = new Map<string, AudioBuffer | 'missing'>();
  private loadingPromises = new Map<string, Promise<void>>();
  private muted = false;

  // Looping BGM music state (strict single-track guarantee)
  private desiredMusicId: string | null = null;
  private activeMusicId: string | null = null;
  private musicSessionSeq = 0;
  private activeMusicNodes = new Set<{ src: AudioBufferSourceNode; gain: GainNode }>();
  private musicBaseVolume = 0.24;
  private musicDucked = false;
  private voiceDuckCount = 0;
  private activeVoiceNode: AudioBufferSourceNode | null = null;
  private voiceRequestSeq = 0;
  private activeChargeLoops = new Map<
    'aura' | 'special',
    { src: AudioBufferSourceNode; gain: GainNode; startedAt: number }
  >();
  private lastSfxTime = new Map<string, number>();

  constructor() {
    if (typeof window !== 'undefined') {
      const unlock = () => {
        const ctx = this.ensureContext();
        if (ctx && this.desiredMusicId && this.activeMusicId !== this.desiredMusicId) {
          void this.startMusicIfReady(this.desiredMusicId, this.musicSessionSeq);
        }
      };
      window.addEventListener('pointerdown', unlock, { passive: true });
      window.addEventListener('keydown', unlock, { passive: true });
      window.addEventListener('touchstart', unlock, { passive: true });
    }
  }

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public preload(sfxIds: string[]): void {
    for (const id of sfxIds) {
      void this.tryLoadAudioFile(id);
    }
  }

  private async tryLoadAudioFile(sfxId: string): Promise<void> {
    if (this.fileBuffers.has(sfxId)) return;
    const existing = this.loadingPromises.get(sfxId);
    if (existing) return existing;

    const p = (async () => {
      try {
        const embedded = (window as unknown as { __EMBEDDED_SFX__?: Record<string, string> })
          .__EMBEDDED_SFX__?.[sfxId];

        let arr: ArrayBuffer;
        if (embedded) {
          const binary = atob(embedded);
          const bytes = new Uint8Array(binary.length);
          for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
          arr = bytes.buffer;
        } else {
          const res = await fetch(`./audio/${sfxId}.mp3`);
          if (!res.ok) {
            this.fileBuffers.set(sfxId, 'missing');
            return;
          }
          arr = await res.arrayBuffer();
        }

        const ctx = this.ensureContext();
        if (!ctx) return;
        const decoded = await ctx.decodeAudioData(arr);
        this.fileBuffers.set(sfxId, decoded);
      } catch {
        this.fileBuffers.set(sfxId, 'missing');
      } finally {
        this.loadingPromises.delete(sfxId);
      }
    })();

    this.loadingPromises.set(sfxId, p);
    return p;
  }

  private stopAllMusicNodesImmediate(): void {
    for (const node of this.activeMusicNodes) {
      try {
        node.src.stop();
      } catch {
        // already stopped
      }
      try {
        node.src.disconnect();
        node.gain.disconnect();
      } catch {
        // ignore
      }
    }
    this.activeMusicNodes.clear();
    this.activeMusicId = null;
  }

  public playMusic(trackId: string, volume = 0.24): void {
    this.musicBaseVolume = volume;
    if (this.desiredMusicId === trackId && this.activeMusicId === trackId && this.activeMusicNodes.size === 1) {
      this.applyMusicGain();
      return;
    }
    this.desiredMusicId = trackId;
    const seq = ++this.musicSessionSeq;
    // Immediately stop every playing music node so two songs can NEVER overlap!
    this.stopAllMusicNodesImmediate();
    void this.startMusicIfReady(trackId, seq);
  }

  public stopMusic(): void {
    this.desiredMusicId = null;
    this.musicSessionSeq += 1;
    this.stopAllMusicNodesImmediate();
  }

  public setMusicDuck(ducked: boolean): void {
    if (this.musicDucked === ducked) return;
    this.musicDucked = ducked;
    this.applyMusicGain();
  }

  private getEffectiveMusicGain(): number {
    if (this.muted) return 0;
    const duckMult = this.voiceDuckCount > 0 ? 0.14 : this.musicDucked ? 0.18 : 1.0;
    return this.musicBaseVolume * duckMult;
  }

  private applyMusicGain(): void {
    if (!this.ctx) return;
    const target = this.getEffectiveMusicGain();
    for (const node of this.activeMusicNodes) {
      node.gain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.08);
    }
  }

  private async startMusicIfReady(trackId: string, seq: number): Promise<void> {
    const ctx = this.ensureContext();
    if (!ctx) return;

    if (isBattleRockTrack(trackId) && !this.fileBuffers.has(trackId)) {
      this.fileBuffers.set(trackId, synthesizeBattleRockTrack(ctx, trackId));
    } else {
      await this.tryLoadAudioFile(trackId);
    }
    // Abort if a newer playMusic/stopMusic call superseded this one while loading!
    if (seq !== this.musicSessionSeq || this.desiredMusicId !== trackId) return;

    const buf = this.fileBuffers.get(trackId);
    if (!buf || buf === 'missing') return;

    // Double-check no other track is playing before starting
    this.stopAllMusicNodesImmediate();

    const src = ctx.createBufferSource();
    const gain = ctx.createGain();
    src.buffer = buf;
    src.loop = true;

    const targetVol = this.getEffectiveMusicGain();
    gain.gain.setValueAtTime(0.001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.001, targetVol), ctx.currentTime + 0.35);

    src.connect(gain);
    gain.connect(ctx.destination);
    src.start();

    this.activeMusicNodes.add({ src, gain });
    this.activeMusicId = trackId;
  }

  /**
   * Plays a character voice line loudly & clearly:
   * - Auto-loads the MP3 if not yet cached
   * - Ducks background music to 14% while speaking, then smoothly restores it when done!
   */
  public stopActiveVoice(): void {
    this.voiceRequestSeq += 1;
    if (this.activeVoiceNode) {
      try {
        this.activeVoiceNode.stop();
      } catch {
        // already ended
      }
      this.activeVoiceNode = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
    this.voiceDuckCount = 0;
    this.applyMusicGain();
  }

  public playVoice(sfxId: string, volume = 1.0): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    // Increment sequence & stop any currently playing voice immediately so nothing EVER overlaps or piles up!
    const mySeq = ++this.voiceRequestSeq;
    if (this.activeVoiceNode) {
      try {
        this.activeVoiceNode.stop();
      } catch {
        // already ended
      }
      this.activeVoiceNode = null;
    }

    void (async () => {
      await this.tryLoadAudioFile(sfxId);
      if (mySeq !== this.voiceRequestSeq) return; // A newer voice took over while loading
      const buf = this.fileBuffers.get(sfxId);
      if (!buf || buf === 'missing') return;

      // Double-check no other voice started before us
      if (this.activeVoiceNode) {
        try {
          this.activeVoiceNode.stop();
        } catch {
          // already ended
        }
        this.activeVoiceNode = null;
      }

      const src = ctx.createBufferSource();
      const gain = ctx.createGain();
      src.buffer = buf;
      // Clear, comfortable speech gain (clearly louder than ducked BGM without hurting ears!)
      gain.gain.value = Math.min(1.05, Math.max(0.58, volume * 0.86));
      src.connect(gain);
      gain.connect(ctx.destination);

      src.onended = () => {
        if (this.activeVoiceNode === src) this.activeVoiceNode = null;
        this.voiceDuckCount = Math.max(0, this.voiceDuckCount - 1);
        this.applyMusicGain();
      };

      try {
        src.start();
      } catch {
        return;
      }
      this.activeVoiceNode = src;
      this.voiceDuckCount += 1;
      this.applyMusicGain();
    })().catch(() => undefined);
  }

  public isVoicePlaying(): boolean {
    return this.activeVoiceNode !== null;
  }

  public play(sfxId: string, volume = 0.25): void {
    try {
      this.playUnsafe(sfxId, Number.isFinite(volume) ? volume : 0.25);
    } catch (err) {
      console.warn('[audio] play failed', sfxId, err);
    }
  }

  private playUnsafe(sfxId: string, volume: number, pitchJitter = 0.06): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    if (sfxId.startsWith('voice_') || sfxId.startsWith('scream_')) {
      this.playVoice(sfxId, Math.max(0.92, volume));
      return;
    }

    // Light anti-spam throttle for identical rapid-fire SFX (e.g. multi-projectile bursts)
    const nowMs = performance.now();
    const prevMs = this.lastSfxTime.get(sfxId) ?? 0;
    if (nowMs - prevMs < 48) return;
    this.lastSfxTime.set(sfxId, nowMs);

    const cached = this.fileBuffers.get(sfxId);
    if (cached && cached !== 'missing') {
      const src = ctx.createBufferSource();
      const gain = ctx.createGain();
      src.buffer = cached;
      if (pitchJitter > 0) {
        src.playbackRate.value = 1 + (Math.random() * 2 - 1) * pitchJitter;
      }
      gain.gain.value = Math.min(1.15, volume * 1.9);
      src.connect(gain);
      gain.connect(ctx.destination);
      src.start();
      return;
    }

    // Trigger background load so next play uses the real ElevenLabs MP3
    void this.tryLoadAudioFile(sfxId);
    this.playSynthFallback(ctx, sfxId, Math.max(0.001, volume));
  }

  /**
   * Starts a smooth, looping ElevenLabs energy-charging sound ('aura' for holding Charge,
   * 'special' for holding Special Attack) with rising pitch as charge builds.
   */
  public startChargeLoop(kind: 'aura' | 'special', volume = 0.28): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (this.activeChargeLoops.has(kind)) return;

    const sfxId = kind === 'aura' ? 'charge_aura' : 'charge_special';
    const cached = this.fileBuffers.get(sfxId);
    if (!cached || cached === 'missing') {
      void this.tryLoadAudioFile(sfxId);
      return;
    }

    const src = ctx.createBufferSource();
    const gain = ctx.createGain();
    src.buffer = cached;
    src.loop = true;
    src.playbackRate.setValueAtTime(kind === 'aura' ? 0.92 : 0.9, ctx.currentTime);

    gain.gain.setValueAtTime(0.001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.01, Math.min(0.65, volume * 1.6)), ctx.currentTime + 0.14);

    src.connect(gain);
    gain.connect(ctx.destination);
    src.start();

    this.activeChargeLoops.set(kind, { src, gain, startedAt: ctx.currentTime });
  }

  /**
   * Smoothly raises pitch & intensity (0..1) of an active charging loop for tactile feedback.
   */
  public updateChargeLoop(kind: 'aura' | 'special', progress01: number): void {
    if (!this.ctx) return;
    const loop = this.activeChargeLoops.get(kind);
    if (!loop) return;
    const p = Math.max(0, Math.min(1, progress01));
    const targetRate = kind === 'aura' ? 0.92 + p * 0.34 : 0.9 + p * 0.48;
    loop.src.playbackRate.setTargetAtTime(targetRate, this.ctx.currentTime, 0.08);
  }

  /**
   * Smoothly fades out and stops an active charge loop (or all charge loops if omitted).
   */
  public stopChargeLoop(kind?: 'aura' | 'special'): void {
    const keys: Array<'aura' | 'special'> = kind ? [kind] : ['aura', 'special'];
    for (const k of keys) {
      const loop = this.activeChargeLoops.get(k);
      if (!loop) continue;
      this.activeChargeLoops.delete(k);
      try {
        if (this.ctx) {
          const t = this.ctx.currentTime;
          loop.gain.gain.cancelScheduledValues(t);
          loop.gain.gain.setValueAtTime(Math.max(0.001, loop.gain.gain.value), t);
          loop.gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.07);
          loop.src.stop(t + 0.08);
        } else {
          loop.src.stop();
        }
      } catch {
        // already stopped
      }
    }
  }

  public playWinnerAnnouncement(speciesId: string, speciesName: string, volume = 0.44): void {
    if (this.muted) return;
    const sfxId = `voice_wins_${speciesId}`;
    const cached = this.fileBuffers.get(sfxId);
    if (cached && cached !== 'missing') {
      this.play(sfxId, volume);
      return;
    }
    // Dynamic deep arcade voice fallback for any of the 151 Pokémon without a pre-baked MP3
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
        const utt = new SpeechSynthesisUtterance(`${speciesName} wins!`);
        utt.pitch = 0.22;
        utt.rate = 0.94;
        utt.volume = Math.min(1, volume * 2);
        window.speechSynthesis.speak(utt);
      } catch {
        // ignore if blocked by browser autoplay policy
      }
    }
  }

  /**
   * Plays a trainer's despair plea ("No! Please don't do it!") using the EXACT same
   * voice actor slot (1 or 2) as the trainer's battle intro/KO/win/lose voice.
   */
  public playTrainerDespairVoice(
    gender: 'male' | 'female',
    _line = "Nooooo! Please, don't!",
    volume = 0.95,
    actorSlot: 1 | 2 = 1,
  ): void {
    if (this.muted) return;
    const voiceId = `voice_despair_${gender}_${actorSlot}`;
    this.playVoice(voiceId, Math.max(0.95, volume));
  }

  /**
   * Plays a trainer's post-fatality grieving/suffering defeat line using the EXACT same
   * voice actor slot (1 or 2) as the trainer's battle intro/KO/win/lose voice.
   */
  public playTrainerGriefVoice(
    gender: 'male' | 'female',
    volume = 0.95,
    actorSlot: 1 | 2 = 1,
  ): void {
    if (this.muted) return;
    const voiceId = `voice_grief_${gender}_${actorSlot}`;
    this.playVoice(voiceId, Math.max(0.95, volume));
  }

  /**
   * Visceral, multi-layered cinematic SFX dedicated to Fatality cutscenes:
   * prioritizes generated ElevenLabs MP3s for new fatalities and modern cinematic synthesis.
   */
  public playFatalitySfx(
    kind:
      | 'gun_rack'
      | 'gunshot'
      | 'fire_inferno'
      | 'water_vortex'
      | 'shock_burst'
      | 'blade_slash'
      | 'boulder_crush'
      | 'devour_chomp'
      | 'singularity'
      | 'frost_shatter'
      | 'orbital_laser'
      | 'meteor_impact',
    volume = 0.55,
  ): void {
    // Prefer ElevenLabs cinematic MP3s when available
    if (kind === 'singularity') {
      this.play('fatality_singularity', volume);
      return;
    }
    if (kind === 'frost_shatter') {
      this.play('fatality_frost_shatter', volume);
      return;
    }
    if (kind === 'orbital_laser') {
      this.play('fatality_orbital_laser', volume);
      return;
    }
    if (kind === 'meteor_impact') {
      this.play('sky_drop', volume);
      return;
    }
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const v = Math.max(0.02, Math.min(0.95, volume));

    const noiseBurst = (
      startOffset: number,
      dur: number,
      filterType: BiquadFilterType,
      f0: number,
      f1: number,
      q: number,
      gainPeak: number,
      attack = 0.004,
    ) => {
      const len = Math.max(1, Math.floor(dur * ctx.sampleRate));
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const flt = ctx.createBiquadFilter();
      flt.type = filterType;
      flt.Q.value = q;
      const t0 = now + startOffset;
      flt.frequency.setValueAtTime(Math.max(40, f0), t0);
      flt.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t0 + dur);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0008, t0);
      g.gain.linearRampToValueAtTime(gainPeak, t0 + Math.min(attack, dur * 0.4));
      g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
      src.connect(flt);
      flt.connect(g);
      g.connect(ctx.destination);
      src.start(t0);
      src.stop(t0 + dur);
    };

    const tone = (
      startOffset: number,
      type: OscillatorType,
      f0: number,
      f1: number,
      dur: number,
      gainPeak: number,
    ) => {
      const t0 = now + startOffset;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(20, f0), t0);
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
      g.gain.setValueAtTime(gainPeak, t0);
      g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + dur);
    };

    if (kind === 'gun_rack') {
      noiseBurst(0, 0.06, 'bandpass', 2600, 1800, 3.2, v * 0.55, 0.002);
      tone(0.01, 'triangle', 1400, 900, 0.05, v * 0.28);
      noiseBurst(0.11, 0.07, 'bandpass', 3400, 2100, 3.8, v * 0.72, 0.002);
      tone(0.11, 'square', 1900, 1100, 0.05, v * 0.32);
    } else if (kind === 'gunshot') {
      noiseBurst(0, 0.055, 'highpass', 1800, 600, 0.9, v * 1.15, 0.001);
      noiseBurst(0, 0.38, 'lowpass', 2400, 140, 0.8, v * 0.92, 0.002);
      tone(0, 'sine', 190, 32, 0.16, v * 1.1);
      tone(0, 'sawtooth', 320, 58, 0.09, v * 0.55);
      noiseBurst(0.09, 0.42, 'bandpass', 720, 220, 1.1, v * 0.32, 0.02);
      tone(0.24, 'sine', 4200, 3850, 0.045, v * 0.12);
    } else if (kind === 'fire_inferno') {
      tone(0, 'sine', 135, 36, 0.42, v * 0.95);
      noiseBurst(0, 0.45, 'lowpass', 1100, 260, 1.1, v * 0.95, 0.02);
      noiseBurst(0.06, 1.45, 'bandpass', 480, 220, 1.2, v * 0.85, 0.08);
      noiseBurst(0.15, 1.35, 'bandpass', 1350, 620, 1.6, v * 0.42, 0.12);
      for (let i = 0; i < 10; i++) {
        const off = 0.12 + i * 0.12 + (i % 3) * 0.025;
        noiseBurst(off, 0.04, 'highpass', 2600 + (i % 4) * 500, 1400, 2.2, v * 0.35, 0.002);
      }
    } else if (kind === 'water_vortex') {
      tone(0, 'sine', 120, 44, 0.55, v * 0.85);
      noiseBurst(0, 1.45, 'bandpass', 920, 280, 1.3, v * 0.88, 0.09);
      noiseBurst(0.12, 1.3, 'lowpass', 620, 180, 1.5, v * 0.65, 0.12);
      for (let i = 0; i < 9; i++) {
        const off = 0.1 + i * 0.14;
        const base = 260 + (i % 4) * 110;
        tone(off, 'sine', base, base * 1.9, 0.085, v * 0.28);
      }
    } else if (kind === 'shock_burst') {
      tone(0, 'sine', 160, 34, 0.32, v * 0.9);
      noiseBurst(0, 0.35, 'lowpass', 1800, 200, 0.9, v * 0.72, 0.003);
      for (let i = 0; i < 7; i++) {
        const off = i * 0.18;
        tone(off, 'sawtooth', 120, 118, 0.15, v * 0.48);
        tone(off + 0.01, 'square', 640 + (i % 3) * 420, 190, 0.11, v * 0.34);
        noiseBurst(off, 0.12, 'bandpass', 3600, 1200, 2.6, v * 0.65, 0.002);
      }
    } else if (kind === 'blade_slash') {
      tone(0, 'triangle', 2600, 5800, 0.14, v * 0.42);
      noiseBurst(0.08, 0.22, 'highpass', 4200, 950, 1.4, v * 0.95, 0.002);
      tone(0.09, 'sawtooth', 1200, 180, 0.18, v * 0.55);
      tone(0.14, 'sine', 175, 40, 0.28, v * 0.95);
      noiseBurst(0.14, 0.24, 'bandpass', 950, 220, 1.2, v * 0.75, 0.003);
    } else if (kind === 'devour_chomp') {
      // Heavy predator jaw slam + snapping bone crunch + wet chomp
      tone(0, 'sine', 165, 36, 0.22, v * 1.05);
      noiseBurst(0, 0.09, 'bandpass', 2400, 620, 2.2, v * 1.0, 0.002);
      noiseBurst(0.05, 0.16, 'bandpass', 1100, 240, 1.5, v * 0.85, 0.003);
      tone(0.04, 'sawtooth', 420, 95, 0.11, v * 0.55);
      noiseBurst(0.14, 0.07, 'highpass', 2900, 1200, 2.5, v * 0.55, 0.002);
    } else {
      tone(0, 'sine', 150, 28, 0.55, v * 1.15);
      tone(0, 'triangle', 220, 42, 0.38, v * 0.72);
      noiseBurst(0, 0.58, 'lowpass', 1100, 110, 1.0, v * 1.0, 0.003);
      for (let i = 0; i < 5; i++) {
        noiseBurst(0.22 + i * 0.11, 0.14, 'bandpass', 850 - i * 90, 180, 1.6, v * 0.45, 0.004);
      }
    }
  }

  /**
   * Plays rich cinematic ElevenLabs SFX for attacks (with smooth non-4-bit filtered fallback).
   */
  public playContextualAttack(
    kind:
      | 'fire'
      | 'fire_beam'
      | 'blast'
      | 'shock'
      | 'electric_beam'
      | 'water'
      | 'ice'
      | 'rock'
      | 'wind'
      | 'psychic'
      | 'ghost'
      | 'poison'
      | 'dragon'
      | 'grass'
      | 'homing'
      | 'sky_drop'
      | 'slash'
      | 'lunge',
    volume = 0.32,
  ): void {
    const sfxMap: Record<typeof kind, string> = {
      fire: 'fire_cast',
      fire_beam: 'fire_beam',
      blast: 'hyper_beam',
      shock: 'electric_cast',
      electric_beam: 'electric_beam',
      water: 'water_cast',
      ice: 'ice_cast',
      rock: 'rock_cast',
      wind: 'wind_cast',
      psychic: 'psychic_cast',
      ghost: 'ghost_cast',
      poison: 'poison_cast',
      dragon: 'dragon_cast',
      grass: 'grass_cast',
      homing: 'homing_launch',
      sky_drop: 'sky_drop',
      slash: 'melee_slash',
      lunge: 'dash_tackle',
    };
    const sfxId = sfxMap[kind] ?? 'aoe_burst';
    const cached = this.fileBuffers.get(sfxId);
    if (cached && cached !== 'missing') {
      this.playUnsafe(sfxId, volume, 0.08);
      return;
    }
    void this.tryLoadAudioFile(sfxId);

    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const v = Math.max(0.01, Math.min(0.75, volume));

    const makeNoise = (dur: number, filterType: BiquadFilterType, startHz: number, endHz: number, q: number, gainAmt: number) => {
      const len = Math.max(1, Math.floor(dur * ctx.sampleRate));
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const flt = ctx.createBiquadFilter();
      flt.type = filterType;
      flt.Q.value = q;
      flt.frequency.setValueAtTime(startHz, now);
      flt.frequency.exponentialRampToValueAtTime(Math.max(40, endHz), now + dur);
      const g = ctx.createGain();
      g.gain.setValueAtTime(gainAmt, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur);
      src.connect(flt);
      flt.connect(g);
      g.connect(ctx.destination);
      src.start(now);
      src.stop(now + dur);
    };

    const makeWarmTone = (f0: number, f1: number, dur: number, gainAmt: number, delay = 0) => {
      const osc = ctx.createOscillator();
      const flt = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = 'sine';
      flt.type = 'lowpass';
      flt.frequency.value = 1800;
      osc.frequency.setValueAtTime(f0, now + delay);
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, f1), now + delay + dur);
      g.gain.setValueAtTime(gainAmt, now + delay);
      g.gain.exponentialRampToValueAtTime(0.001, now + delay + dur);
      osc.connect(flt);
      flt.connect(g);
      g.connect(ctx.destination);
      osc.start(now + delay);
      osc.stop(now + delay + dur);
    };

    if (kind === 'fire' || kind === 'fire_beam') {
      makeNoise(0.36, 'bandpass', 620, 170, 1.3, v * 1.1);
      makeWarmTone(150, 52, 0.3, v * 0.65);
    } else if (kind === 'blast' || kind === 'dragon' || kind === 'sky_drop') {
      makeWarmTone(165, 34, 0.38, v * 1.2);
      makeNoise(0.34, 'lowpass', 1200, 120, 1.1, v * 0.95);
    } else if (kind === 'shock' || kind === 'electric_beam') {
      makeNoise(0.24, 'bandpass', 3200, 900, 2.0, v * 0.9);
      makeWarmTone(220, 62, 0.24, v * 0.75);
    } else if (kind === 'water' || kind === 'poison') {
      makeNoise(0.28, 'bandpass', 1350, 380, 2.0, v * 0.95);
      makeWarmTone(340, 140, 0.2, v * 0.5);
    } else if (kind === 'ice') {
      makeNoise(0.22, 'highpass', 3200, 1400, 1.5, v * 0.7);
      makeWarmTone(1320, 680, 0.18, v * 0.4);
    } else if (kind === 'rock') {
      makeWarmTone(125, 36, 0.32, v * 1.1);
      makeNoise(0.28, 'lowpass', 680, 110, 1.1, v * 1.0);
    } else if (kind === 'psychic' || kind === 'ghost' || kind === 'homing') {
      makeWarmTone(520, 980, 0.18, v * 0.55);
      makeWarmTone(740, 310, 0.24, v * 0.5, 0.06);
      makeNoise(0.22, 'bandpass', 1400, 600, 2.2, v * 0.5);
    } else {
      makeNoise(0.18, 'bandpass', 1400, 520, 1.5, v * 0.85);
      makeWarmTone(210, 75, 0.14, v * 0.65);
    }
  }

  /**
   * Contextualized cinematic impact sound when a hit lands, prioritizing ElevenLabs MP3s.
   */
  public playContextualHit(isSuper: boolean, isPhysical: boolean, intensity = 1, volume = 0.32): void {
    const sfxId = isSuper ? 'hit_super' : 'hit_normal';
    const scaledVol = Math.max(0.08, Math.min(0.65, volume * Math.max(0.8, Math.min(1.35, intensity))));
    const cached = this.fileBuffers.get(sfxId);
    if (cached && cached !== 'missing') {
      this.playUnsafe(sfxId, scaledVol, 0.07);
      return;
    }
    void this.tryLoadAudioFile(sfxId);

    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const v = scaledVol;

    // Smooth sub-bass cinematic punch (never 4-bit square wave!)
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(isSuper ? 190 : isPhysical ? 145 : 175, now);
    osc.frequency.exponentialRampToValueAtTime(36, now + (isSuper ? 0.22 : 0.14));
    g.gain.setValueAtTime(v * (isSuper ? 1.2 : 0.95), now);
    g.gain.exponentialRampToValueAtTime(0.001, now + (isSuper ? 0.24 : 0.15));
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + (isSuper ? 0.24 : 0.15));

    // Crisp filtered impact burst
    const len = Math.floor((isSuper ? 0.16 : 0.09) * ctx.sampleRate);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const nSrc = ctx.createBufferSource();
    nSrc.buffer = buf;
    const flt = ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.value = isSuper ? 1450 : isPhysical ? 880 : 1200;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(v * 0.85, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + (isSuper ? 0.16 : 0.09));
    nSrc.connect(flt);
    flt.connect(ng);
    ng.connect(ctx.destination);
    nSrc.start(now);
    nSrc.stop(now + (isSuper ? 0.16 : 0.09));
  }

  private playSynthFallback(ctx: AudioContext, sfxId: string, volume: number): void {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const flt = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    flt.type = 'lowpass';
    flt.frequency.value = 1800;
    osc.connect(flt);
    flt.connect(gain);
    gain.connect(ctx.destination);

    // Deep echoing sub-boom fallback if announcer voice MP3 hasn't loaded yet
    if (sfxId === 'voice_finish_him' || sfxId === 'voice_fatality') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(sfxId === 'voice_finish_him' ? 88 : 74, now);
      osc.frequency.exponentialRampToValueAtTime(36, now + 0.65);
      gain.gain.setValueAtTime(volume * 0.9, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.72);
      osc.start(now);
      osc.stop(now + 0.72);
      return;
    }

    if (sfxId.startsWith('scream_')) {
      osc.type = 'triangle';
      const startFreq = sfxId.startsWith('scream_female') ? 390 : 210;
      osc.frequency.setValueAtTime(startFreq, now);
      osc.frequency.exponentialRampToValueAtTime(startFreq * 0.55, now + 0.8);
      gain.gain.setValueAtTime(volume * 0.4, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.85);
      osc.start(now);
      osc.stop(now + 0.85);
      return;
    }

    // Smooth, warm, non-4-bit fallback tones (sine/triangle through lowpass) while MP3 buffers load
    osc.type = 'sine';
    switch (sfxId) {
      case 'charge_ready':
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(587.33, now);
        osc.frequency.exponentialRampToValueAtTime(880, now + 0.18);
        gain.gain.setValueAtTime(volume * 0.65, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
        osc.start(now);
        osc.stop(now + 0.26);
        break;
      case 'ui_dialog_blip':
        osc.frequency.setValueAtTime(240, now);
        osc.frequency.exponentialRampToValueAtTime(180, now + 0.05);
        gain.gain.setValueAtTime(volume * 0.35, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
        osc.start(now);
        osc.stop(now + 0.055);
        break;
      case 'catch_success':
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(523.25, now);
        osc.frequency.setValueAtTime(659.25, now + 0.1);
        osc.frequency.setValueAtTime(783.99, now + 0.2);
        osc.frequency.setValueAtTime(1046.5, now + 0.3);
        gain.gain.setValueAtTime(volume * 0.9, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
        osc.start(now);
        osc.stop(now + 0.55);
        break;
      default:
        osc.frequency.setValueAtTime(190, now);
        osc.frequency.exponentialRampToValueAtTime(58, now + 0.16);
        gain.gain.setValueAtTime(volume * 0.6, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
        osc.start(now);
        osc.stop(now + 0.18);
        break;
    }
  }
}
