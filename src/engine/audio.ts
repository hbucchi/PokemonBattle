/**
 * Hybrid AudioManager:
 * 1. Automatically uses generated ElevenLabs MP3 files in `public/audio/<sfxId>.mp3` if present.
 * 2. Falls back to synthesized GBA-style Web Audio chiptune SFX so audio works immediately.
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

    await this.tryLoadAudioFile(trackId);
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
  public playVoice(sfxId: string, volume = 1.0): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    void (async () => {
      await this.tryLoadAudioFile(sfxId);
      const buf = this.fileBuffers.get(sfxId);
      if (!buf || buf === 'missing') return;

      // Stop any previous overlapping character voice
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
      gain.gain.value = Math.min(1.05, Math.max(0.58, volume * 0.82));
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

  public play(sfxId: string, volume = 0.25): void {
    try {
      this.playUnsafe(sfxId, Number.isFinite(volume) ? volume : 0.25);
    } catch (err) {
      console.warn('[audio] play failed', sfxId, err);
    }
  }

  private playUnsafe(sfxId: string, volume: number): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    if (sfxId.startsWith('voice_')) {
      this.playVoice(sfxId, Math.max(0.95, volume));
      return;
    }

    const cached = this.fileBuffers.get(sfxId);
    if (cached && cached !== 'missing') {
      const src = ctx.createBufferSource();
      const gain = ctx.createGain();
      src.buffer = cached;
      const isScream = sfxId.startsWith('scream_');
      gain.gain.value = isScream ? Math.min(2.0, volume * 2.6) : volume * 2;
      src.connect(gain);
      gain.connect(ctx.destination);
      src.start();
      return;
    }

    // Trigger background load so next play uses the real MP3
    void this.tryLoadAudioFile(sfxId);
    this.playSynthFallback(ctx, sfxId, Math.max(0.001, volume));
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

  private playSynthFallback(ctx: AudioContext, sfxId: string, volume: number): void {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    // Deep echoing sub-boom fallback if announcer voice MP3 hasn't loaded yet
    if (sfxId === 'voice_finish_him' || sfxId === 'voice_fatality') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(sfxId === 'voice_finish_him' ? 88 : 74, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.65);
      gain.gain.setValueAtTime(volume * 0.9, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.72);
      osc.start(now);
      osc.stop(now + 0.72);
      return;
    }

    // Grounded lower-pitched fallback wail if scream MP3 is still loading
    if (sfxId.startsWith('scream_')) {
      osc.type = 'sawtooth';
      const startFreq = sfxId.startsWith('scream_female') ? 420 : 230;
      osc.frequency.setValueAtTime(startFreq, now);
      osc.frequency.exponentialRampToValueAtTime(startFreq * 0.55, now + 0.85);
      gain.gain.setValueAtTime(volume * 0.45, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.9);
      osc.start(now);
      osc.stop(now + 0.9);
      return;
    }

    switch (sfxId) {
      case 'melee_slash':
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(420, now);
        osc.frequency.exponentialRampToValueAtTime(140, now + 0.09);
        gain.gain.setValueAtTime(volume, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
        osc.start(now);
        osc.stop(now + 0.1);
        break;
      case 'dash_tackle':
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(180, now);
        osc.frequency.exponentialRampToValueAtTime(460, now + 0.12);
        gain.gain.setValueAtTime(volume * 1.1, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
        osc.start(now);
        osc.stop(now + 0.14);
        break;
      case 'fire_cast':
      case 'fire_beam':
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(260, now);
        osc.frequency.exponentialRampToValueAtTime(95, now + 0.22);
        gain.gain.setValueAtTime(volume, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
        osc.start(now);
        osc.stop(now + 0.24);
        break;
      case 'water_cast':
        osc.type = 'sine';
        osc.frequency.setValueAtTime(520, now);
        osc.frequency.exponentialRampToValueAtTime(240, now + 0.16);
        gain.gain.setValueAtTime(volume, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
        osc.start(now);
        osc.stop(now + 0.18);
        break;
      case 'grass_cast':
        osc.type = 'square';
        osc.frequency.setValueAtTime(640, now);
        osc.frequency.exponentialRampToValueAtTime(320, now + 0.11);
        gain.gain.setValueAtTime(volume * 0.7, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
        osc.start(now);
        osc.stop(now + 0.12);
        break;
      case 'electric_cast':
      case 'electric_beam':
        osc.type = 'square';
        osc.frequency.setValueAtTime(880, now);
        osc.frequency.setValueAtTime(620, now + 0.04);
        osc.frequency.setValueAtTime(980, now + 0.08);
        osc.frequency.exponentialRampToValueAtTime(300, now + 0.2);
        gain.gain.setValueAtTime(volume * 0.75, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        osc.start(now);
        osc.stop(now + 0.22);
        break;
      case 'aoe_burst':
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(160, now);
        osc.frequency.exponentialRampToValueAtTime(52, now + 0.28);
        gain.gain.setValueAtTime(volume * 1.2, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
        osc.start(now);
        osc.stop(now + 0.3);
        break;
      case 'hit_normal':
        osc.type = 'square';
        osc.frequency.setValueAtTime(210, now);
        osc.frequency.exponentialRampToValueAtTime(75, now + 0.09);
        gain.gain.setValueAtTime(volume * 1.1, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
        osc.start(now);
        osc.stop(now + 0.1);
        break;
      case 'hit_super':
        osc.type = 'square';
        osc.frequency.setValueAtTime(420, now);
        osc.frequency.setValueAtTime(640, now + 0.04);
        osc.frequency.exponentialRampToValueAtTime(150, now + 0.16);
        gain.gain.setValueAtTime(volume * 1.2, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
        osc.start(now);
        osc.stop(now + 0.17);
        break;
      case 'pokeball_throw':
        osc.type = 'sine';
        osc.frequency.setValueAtTime(340, now);
        osc.frequency.exponentialRampToValueAtTime(720, now + 0.14);
        gain.gain.setValueAtTime(volume, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
        osc.start(now);
        osc.stop(now + 0.16);
        break;
      case 'catch_success':
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(523.25, now);
        osc.frequency.setValueAtTime(659.25, now + 0.1);
        osc.frequency.setValueAtTime(783.99, now + 0.2);
        osc.frequency.setValueAtTime(1046.5, now + 0.3);
        gain.gain.setValueAtTime(volume * 1.1, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
        osc.start(now);
        osc.stop(now + 0.55);
        break;
      case 'ui_dialog_blip':
        osc.type = 'sine';
        osc.frequency.setValueAtTime(195, now);
        osc.frequency.exponentialRampToValueAtTime(145, now + 0.055);
        gain.gain.setValueAtTime(volume * 0.45, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
        osc.start(now);
        osc.stop(now + 0.06);
        break;
      case 'sfx_room_door':
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(150, now);
        osc.frequency.exponentialRampToValueAtTime(88, now + 0.14);
        gain.gain.setValueAtTime(volume * 0.55, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
        osc.start(now);
        osc.stop(now + 0.15);
        break;
      case 'switch_pokemon':
        osc.type = 'sine';
        osc.frequency.setValueAtTime(440, now);
        osc.frequency.exponentialRampToValueAtTime(880, now + 0.12);
        gain.gain.setValueAtTime(volume * 0.85, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
        osc.start(now);
        osc.stop(now + 0.14);
        break;
      default:
        osc.type = 'sine';
        osc.frequency.setValueAtTime(220, now);
        gain.gain.setValueAtTime(volume * 0.45, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
        osc.start(now);
        osc.stop(now + 0.07);
        break;
    }
  }
}
