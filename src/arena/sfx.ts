/**
 * Lightweight procedural Web Audio SFX + seamless looping BGM engine for Pokémon Arena.
 * Unlocks cleanly on first user gesture and plays `public/audio/bgm-cyberpunk.mp3`
 * on a sample-accurate zero-gap Web Audio loop with subtle crossfade at the seam.
 */
class ArenaSfx {
  private ctx: AudioContext | null = null;
  private muted = false;
  private bgmBuffer: AudioBuffer | null = null;
  private bgmLoading = false;
  private bgmSource: AudioBufferSourceNode | null = null;
  private bgmGain: GainNode | null = null;
  private bgmWanted = false;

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
    return this.ctx;
  }

  /**
   * Starts the looping Stranger Things / cyberpunk synthwave background track.
   * Safe to call on any user interaction; uses Web Audio PCM loop for a zero-gap seam.
   */
  public startBgm(): void {
    this.bgmWanted = true;
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    if (this.bgmSource) {
      if (this.bgmGain) this.bgmGain.gain.setTargetAtTime(0.28, ctx.currentTime, 0.15);
      return;
    }

    if (this.bgmBuffer) {
      this.playBgmBuffer(ctx, this.bgmBuffer);
      return;
    }

    if (this.bgmLoading) return;
    this.bgmLoading = true;
    void (async () => {
      try {
        const res = await fetch('./audio/bgm-cyberpunk.mp3');
        if (!res.ok) {
          this.bgmLoading = false;
          return;
        }
        const arr = await res.arrayBuffer();
        const decoded = await ctx.decodeAudioData(arr);
        // Bake a subtle 0.6s crossfade at the tail->head seam for an imperceptible loop!
        this.bgmBuffer = this.makeSeamlessLoopBuffer(ctx, decoded, 0.6);
        this.bgmLoading = false;
        if (this.bgmWanted && !this.muted && !this.bgmSource) {
          this.playBgmBuffer(ctx, this.bgmBuffer);
        }
      } catch {
        this.bgmLoading = false;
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
}

export const arenaSfx = new ArenaSfx();
