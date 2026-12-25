/**
 * Lightweight procedural Web Audio SFX engine for the Pokémon Arena.
 * Zero external audio files required; unlocks cleanly on first user gesture.
 */
class ArenaSfx {
  private ctx: AudioContext | null = null;
  private muted = false;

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

  public setMuted(muted: boolean): void {
    this.muted = muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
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
