/**
 * Lightweight procedural Web Audio SFX + rotating seamless-loop BGM engine for Pokémon Arena.
 * Rotates across 4 ElevenLabs 80s dark synthwave tracks (one per battle, new song every match)
 * and plays the ElevenLabs energy-clash explosion SFX on same-tier attack clashes.
 */
const BGM_TRACKS = [
  './audio/bgm-cyberpunk.mp3',
  './audio/bgm-neon-pulse.mp3',
  './audio/bgm-upside-down.mp3',
  './audio/bgm-arcade-overdrive.mp3',
] as const;

const CLASH_EXPLOSION_URL = './audio/sfx-clash-explosion.mp3';

class ArenaSfx {
  private ctx: AudioContext | null = null;
  private muted = false;
  private bgmCache = new Map<string, AudioBuffer>();
  private bgmOrder: string[] = [];
  private bgmOrderIdx = -1;
  private currentBgmUrl: string | null = null;
  private bgmRequestId = 0;
  private bgmSource: AudioBufferSourceNode | null = null;
  private bgmGain: GainNode | null = null;
  private bgmWanted = false;

  private clashBuffer: AudioBuffer | null = null;
  private clashLoading = false;

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (Ctx) {
        this.ctx = new Ctx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (this.ctx && !this.clashBuffer && !this.clashLoading) {
      this.preloadClashSfx(this.ctx);
    }
    return this.ctx;
  }

  private preloadClashSfx(ctx: AudioContext): void {
    this.clashLoading = true;
    void (async () => {
      try {
        const res = await fetch(CLASH_EXPLOSION_URL);
        if (!res.ok) {
          this.clashLoading = false;
          return;
        }
        const arr = await res.arrayBuffer();
        this.clashBuffer = await ctx.decodeAudioData(arr);
      } catch {
        // Fallback procedural explosion remains active
      } finally {
        this.clashLoading = false;
      }
    })();
  }

  private pickNextBattleTrack(): string {
    if (this.bgmOrder.length === 0 || this.bgmOrderIdx + 1 >= this.bgmOrder.length) {
      const prev = this.currentBgmUrl;
      const shuffled = [...BGM_TRACKS];
      for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
      }
      // Guarantee we never repeat the immediately previous battle's track
      if (prev && shuffled.length > 1 && shuffled[0] === prev) {
        [shuffled[0], shuffled[1]] = [shuffled[1], shuffled[0]];
      }
      this.bgmOrder = shuffled;
      this.bgmOrderIdx = 0;
    } else {
      this.bgmOrderIdx++;
    }
    return this.bgmOrder[this.bgmOrderIdx];
  }

  /**
   * Starts a fresh battle track — rotates to a new song on every battle and loops it seamlessly.
   */
  public startBattleBgm(): void {
    this.currentBgmUrl = this.pickNextBattleTrack();
    this.bgmWanted = true;
    this.stopBgmNode();
    if (this.muted) return;
    this.playTrackUrl(this.currentBgmUrl);
  }

  /**
   * Resumes the current battle track (or starts one if none has been selected yet).
   */
  public startBgm(): void {
    this.bgmWanted = true;
    if (!this.currentBgmUrl) {
      this.currentBgmUrl = this.pickNextBattleTrack();
    }
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    if (this.bgmSource) {
      if (this.bgmGain) this.bgmGain.gain.setTargetAtTime(0.28, ctx.currentTime, 0.15);
      return;
    }
    this.playTrackUrl(this.currentBgmUrl);
  }

  private playTrackUrl(url: string): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const cached = this.bgmCache.get(url);
    if (cached) {
      this.stopBgmNode();
      this.playBgmBuffer(ctx, cached);
      return;
    }

    const reqId = ++this.bgmRequestId;
    void (async () => {
      try {
        const res = await fetch(url);
        if (!res.ok) return;
        const arr = await res.arrayBuffer();
        const decoded = await ctx.decodeAudioData(arr);
        const seamless = this.makeSeamlessLoopBuffer(ctx, decoded, 0.6);
        this.bgmCache.set(url, seamless);
        if (this.bgmWanted && !this.muted && this.bgmRequestId === reqId) {
          this.stopBgmNode();
          this.playBgmBuffer(ctx, seamless);
        }
      } catch {
        // Ignore fetch/decode errors cleanly
      }
    })();
  }

  private makeSeamlessLoopBuffer(ctx: AudioContext, src: AudioBuffer, fadeSec: number): AudioBuffer {
    const fadeSamples = Math.min(Math.floor(src.sampleRate * fadeSec), Math.floor(src.length / 4));
    const outLen = src.length - fadeSamples;
    if (outLen <= fadeSamples) return src;
    const out = ctx.createBuffer(src.numberOfChannels, outLen, src.sampleRate);
    for (let ch = 0; ch < src.numberOfChannels; ch++) {
      const inp = src.getChannelData(ch);
      const dst = out.getChannelData(ch);
      dst.set(inp.subarray(0, outLen));
      for (let i = 0; i < fadeSamples; i++) {
        const t = i / fadeSamples;
        // Equal-power crossfade tail into start
        const head = inp[i] * Math.sin(t * Math.PI * 0.5);
        const tail = inp[outLen + i] * Math.cos(t * Math.PI * 0.5);
        dst[i] = head + tail;
      }
    }
    return out;
  }

  private playBgmBuffer(ctx: AudioContext, buffer: AudioBuffer): void {
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.28, ctx.currentTime + 0.8);
    src.connect(gain);
    gain.connect(ctx.destination);
    src.start(0);
    this.bgmSource = src;
    this.bgmGain = gain;
  }

  private stopBgmNode(): void {
    if (this.bgmSource) {
      try {
        this.bgmSource.stop();
        this.bgmSource.disconnect();
      } catch {
        // already stopped
      }
      this.bgmSource = null;
    }
    if (this.bgmGain) {
      try {
        this.bgmGain.disconnect();
      } catch {
        // ignore
      }
      this.bgmGain = null;
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (muted) {
      this.stopBgmNode();
    } else if (this.bgmWanted) {
      this.startBgm();
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType = 'triangle',
    gainPeak = 0.14,
    delay = 0,
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(30, freqStart), now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), now + duration);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private playNoise(duration: number, gainPeak = 0.1, filterFreq = 1200): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const sampleRate = ctx.sampleRate;
    const length = Math.max(1, Math.floor(sampleRate * duration));
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(gainPeak, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start();
  }

  public dash(): void {
    this.playNoise(0.11, 0.1, 1800);
    this.playTone(320, 680, 0.09, 'sine', 0.08);
  }

  public cast(archetype: string): void {
    switch (archetype) {
      case 'beam':
        this.playTone(220, 880, 0.22, 'sawtooth', 0.1);
        this.playNoise(0.18, 0.08, 2200);
        break;
      case 'aoe':
        this.playTone(180, 70, 0.28, 'sawtooth', 0.13);
        this.playNoise(0.22, 0.12, 700);
        break;
      case 'melee':
      case 'dash':
        this.playNoise(0.09, 0.12, 1400);
        this.playTone(260, 110, 0.09, 'triangle', 0.1);
        break;
      case 'teleport':
        this.playTone(540, 1280, 0.14, 'sine', 0.1);
        break;
      default:
        this.playTone(520, 260, 0.12, 'triangle', 0.09);
        break;
    }
  }

  public hit(effectiveness: number, isCrit: boolean): void {
    if (effectiveness > 1.2 || isCrit) {
      this.playTone(190, 62, 0.18, 'sawtooth', 0.18);
      this.playTone(620, 960, 0.12, 'square', 0.09, 0.02);
      this.playNoise(0.14, 0.14, 1500);
    } else if (effectiveness < 0.8) {
      this.playTone(150, 95, 0.09, 'sine', 0.09);
    } else {
      this.playTone(210, 85, 0.12, 'triangle', 0.14);
      this.playNoise(0.08, 0.1, 1000);
    }
  }

  public switchPokemon(): void {
    this.playTone(360, 620, 0.1, 'sine', 0.1);
    this.playTone(520, 840, 0.12, 'triangle', 0.09, 0.07);
  }

  public ko(): void {
    this.playTone(240, 48, 0.42, 'sawtooth', 0.18);
    this.playNoise(0.32, 0.16, 650);
  }

  public countdownTick(go = false): void {
    if (go) {
      this.playTone(587, 880, 0.22, 'triangle', 0.14);
    } else {
      this.playTone(440, 440, 0.09, 'sine', 0.1);
    }
  }

  public victory(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => this.playTone(n, n * 1.01, 0.2, 'triangle', 0.12, i * 0.11));
  }

  public defeat(): void {
    const notes = [392, 349.23, 311.13, 261.63];
    notes.forEach((n, i) => this.playTone(n, n * 0.98, 0.24, 'sawtooth', 0.09, i * 0.13));
  }

  public uiClick(): void {
    this.playTone(640, 780, 0.05, 'sine', 0.06);
  }

  public chargeReady(): void {
    this.playTone(523.25, 1046.5, 0.16, 'triangle', 0.12);
    this.playTone(783.99, 1318.5, 0.18, 'sine', 0.09, 0.05);
  }

  public attackTrumped(): void {
    this.playTone(420, 140, 0.14, 'sawtooth', 0.11);
    this.playNoise(0.12, 0.1, 1600);
  }

  /**
   * Plays the ElevenLabs-generated anime energy-clash explosion SFX when two
   * attacks of the same power tier collide!
   */
  public clashExplosion(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    if (this.clashBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.clashBuffer;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.62, ctx.currentTime);
      src.connect(gain);
      gain.connect(ctx.destination);
      src.start(0);
      return;
    }

    // Fallback punchy layered boom while MP3 is still decoding
    this.playTone(160, 36, 0.45, 'sawtooth', 0.22);
    this.playNoise(0.38, 0.2, 850);
    this.playTone(520, 180, 0.22, 'square', 0.1, 0.03);
  }

  public superFlash(): void {
    this.playTone(140, 42, 0.34, 'sawtooth', 0.18);
    this.playTone(880, 1760, 0.16, 'triangle', 0.13, 0.02);
    this.playNoise(0.18, 0.14, 2400);
  }

  public timeStop(): void {
    this.playTone(640, 62, 0.48, 'sawtooth', 0.18);
    this.playTone(320, 45, 0.52, 'sine', 0.16, 0.05);
  }

  public witchParry(): void {
    this.playTone(1046.5, 2093, 0.22, 'sine', 0.15);
    this.playTone(1318.5, 2637, 0.25, 'triangle', 0.11, 0.04);
  }

  public mirrorReflect(): void {
    this.playTone(740, 1480, 0.18, 'triangle', 0.14);
    this.playTone(1110, 1960, 0.16, 'sine', 0.1, 0.05);
  }

  public judgementShatter(): void {
    this.playNoise(0.24, 0.18, 3200);
    this.playTone(1500, 260, 0.2, 'sawtooth', 0.14);
  }

  public dramaticFinish(): void {
    this.clashExplosion();
    this.playTone(220, 55, 0.65, 'sawtooth', 0.2);
  }
}

export const arenaSfx = new ArenaSfx();
