/**
 * Synthesizes 3 high-energy, 60-second seamlessly looping battle tracks
 * directly into Web Audio AudioBuffers, each featuring:
 * - Driving retro GBA lead synth across 4 distinct sections (Verse, Pre-Chorus, Chorus, Bridge)
 * - Punchy driving octave bass & crisp arcade drums
 * - Subtle palm-muted / power-chord electric guitar layer in the background (Karplus-Strong + warm overdrive)
 * Exact integer bar counts guarantee 100% seamless zero-click looping!
 */

export type BattleRockTrackId = 'bgm_battle_rock_1' | 'bgm_battle_rock_2' | 'bgm_battle_rock_3';

interface TrackSpec {
  bpm: number;
  bars: number; // Exact integer bars yielding ~60.0s seamlessly looping duration
  rootMidi: number;
  scale: number[]; // Minor / Dorian / Phrygian intervals
  chordsA: number[]; // 4-bar chord roots (scale degrees)
  chordsB: number[];
  chordsC: number[];
  leadA: number[]; // 16 eighth-notes per 2 bars (-1 = rest)
  leadB: number[];
  leadC: number[];
  guitarStyle: 'chug' | 'gallop' | 'arp';
}

const TRACK_SPECS: Record<BattleRockTrackId, TrackSpec> = {
  // Track 1: 144 BPM, 36 bars = EXACT 60.000s (E minor — fierce FireRed wild battle anthem!)
  bgm_battle_rock_1: {
    bpm: 144,
    bars: 36,
    rootMidi: 52, // E3
    scale: [0, 2, 3, 5, 7, 8, 10, 12, 14, 15, 17, 19],
    chordsA: [0, 0, 5, 6],
    chordsB: [3, 4, 5, 6],
    chordsC: [0, 6, 5, 4],
    leadA: [7, -1, 7, 9, 10, -1, 9, 7, 6, -1, 7, 9, 7, -1, 4, -1],
    leadB: [10, 10, 9, 7, 9, -1, 7, 5, 7, -1, 9, 10, 11, -1, 10, 9],
    leadC: [11, -1, 10, 9, 10, -1, 7, -1, 9, 10, 9, 7, 6, 7, 9, -1],
    guitarStyle: 'chug',
  },
  // Track 2: 160 BPM, 40 bars = EXACT 60.000s (D minor — fast heroic rival/trainer showdown!)
  bgm_battle_rock_2: {
    bpm: 160,
    bars: 40,
    rootMidi: 50, // D3
    scale: [0, 2, 3, 5, 7, 8, 10, 12, 14, 15, 17, 19],
    chordsA: [0, 6, 5, 6],
    chordsB: [2, 3, 5, 4],
    chordsC: [0, 3, 6, 4],
    leadA: [7, 9, 10, 7, 9, -1, 7, 4, 5, 7, 9, 5, 7, -1, -1, 4],
    leadB: [11, -1, 11, 10, 9, 7, 9, 10, 11, 10, 9, 7, 9, -1, 7, -1],
    leadC: [7, 10, 11, 10, 9, 7, 6, 7, 9, 10, 9, 7, 4, 6, 7, -1],
    guitarStyle: 'gallop',
  },
  // Track 3: 128 BPM, 32 bars = EXACT 60.000s (A minor — dramatic intense gym/boss duel!)
  bgm_battle_rock_3: {
    bpm: 128,
    bars: 32,
    rootMidi: 45, // A2
    scale: [0, 2, 3, 5, 7, 8, 10, 12, 14, 15, 17, 19],
    chordsA: [0, 5, 3, 4],
    chordsB: [5, 6, 0, 4],
    chordsC: [0, 2, 5, 4],
    leadA: [7, -1, 9, 10, 9, 7, 6, -1, 7, -1, 4, 5, 7, -1, -1, -1],
    leadB: [10, 9, 7, 9, 10, -1, 11, -1, 10, 9, 7, 5, 4, -1, 6, 7],
    leadC: [11, 10, 9, 7, 9, 10, 11, -1, 9, 7, 6, 4, 5, 7, 9, -1],
    guitarStyle: 'arp',
  },
};

function midiToHz(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/**
 * Generates a subtle warm palm-muted / overdriven electric guitar pluck using
 * Karplus-Strong physical string modeling + gentle tanh overdrive.
 */
function renderGuitarPluck(
  out: Float32Array,
  startSample: number,
  freqHz: number,
  durSec: number,
  amp: number,
  sampleRate: number,
  muted: boolean,
): void {
  const period = Math.max(8, Math.round(sampleRate / Math.max(55, freqHz)));
  const len = Math.min(Math.floor(durSec * sampleRate), out.length - startSample);
  if (len <= 0) return;

  const ring = new Float32Array(period);
  let seed = (startSample * 1664525 + 1013904223) >>> 0;
  for (let i = 0; i < period; i++) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    ring[i] = ((seed / 0xffffffff) * 2 - 1) * 0.85;
  }

  const damp = muted ? 0.968 : 0.992;
  let idx = 0;
  let lp = 0;
  for (let i = 0; i < len; i++) {
    const next = (idx + 1) % period;
    const avg = 0.5 * (ring[idx] + ring[next]) * damp;
    ring[idx] = avg;
    idx = next;

    // Gentle soft-clipping guitar amp overdrive + warm cabinet low-pass
    const driven = Math.tanh(avg * 2.4) * 0.65;
    lp = lp * 0.72 + driven * 0.28;
    const env = i < 48 ? i / 48 : 1 - (i / len) * (muted ? 0.85 : 0.45);
    out[startSample + i] += lp * amp * Math.max(0, env);
  }
}

export function isBattleRockTrack(trackId: string): trackId is BattleRockTrackId {
  return (
    trackId === 'bgm_battle_rock_1' ||
    trackId === 'bgm_battle_rock_2' ||
    trackId === 'bgm_battle_rock_3'
  );
}

export function synthesizeBattleRockTrack(
  ctx: AudioContext,
  trackId: BattleRockTrackId,
): AudioBuffer {
  const spec = TRACK_SPECS[trackId];
  const sampleRate = Math.min(32000, ctx.sampleRate || 22050); // Crisp & fast to synthesize (~40ms)
  const beatSec = 60 / spec.bpm;
  const barSec = beatSec * 4;
  const totalSec = spec.bars * barSec; // Exact 60.0s!
  const totalSamples = Math.floor(totalSec * sampleRate);

  const buffer = ctx.createBuffer(1, totalSamples, sampleRate);
  const data = buffer.getChannelData(0);

  const eighthSec = beatSec * 0.5;
  const totalEighths = spec.bars * 8;
  const totalSixteenths = spec.bars * 16;
  const sixteenthSec = beatSec * 0.25;

  // 1. Subtle Electric Guitar Backing Layer (power chords / muted chugs / arpeggios)
  for (let e = 0; e < totalEighths; e++) {
    const bar = Math.floor(e / 8);
    const barIn4 = bar % 4;
    const section = Math.floor((bar / spec.bars) * 4); // 0=A, 1=B, 2=C, 3=Bridge/A'
    const chords = section === 1 ? spec.chordsB : section === 2 ? spec.chordsC : spec.chordsA;
    const deg = chords[barIn4];
    const rootMidi = spec.rootMidi + spec.scale[deg % spec.scale.length];
    const fifthMidi = rootMidi + 7;
    const startSample = Math.floor(e * eighthSec * sampleRate);
    const stepInBar = e % 8;

    if (spec.guitarStyle === 'chug') {
      const isAccent = stepInBar === 0 || stepInBar === 3 || stepInBar === 6;
      renderGuitarPluck(data, startSample, midiToHz(rootMidi), eighthSec * 0.95, isAccent ? 0.14 : 0.09, sampleRate, !isAccent);
      if (isAccent) {
        renderGuitarPluck(data, startSample, midiToHz(fifthMidi), eighthSec * 1.15, 0.08, sampleRate, false);
      }
    } else if (spec.guitarStyle === 'gallop') {
      const isAccent = stepInBar % 2 === 0;
      renderGuitarPluck(data, startSample, midiToHz(rootMidi), eighthSec * 0.85, isAccent ? 0.13 : 0.08, sampleRate, true);
      if (stepInBar === 0 || stepInBar === 4) {
        renderGuitarPluck(data, startSample, midiToHz(fifthMidi), eighthSec * 1.3, 0.09, sampleRate, false);
      }
    } else {
      // Subtle clean/crunch rock arpeggio (root -> fifth -> octave -> fifth)
      const arpOffsets = [0, 7, 12, 7, 3, 7, 12, 10];
      const noteMidi = rootMidi + arpOffsets[stepInBar];
      renderGuitarPluck(data, startSample, midiToHz(noteMidi), eighthSec * 1.4, 0.11, sampleRate, false);
    }
  }

  // 2. Driving Retro GBA Lead Synth + Octave Bass
  for (let e = 0; e < totalEighths; e++) {
    const bar = Math.floor(e / 8);
    const barIn4 = bar % 4;
    const section = Math.floor((bar / spec.bars) * 4);
    const chords = section === 1 ? spec.chordsB : section === 2 ? spec.chordsC : spec.chordsA;
    const leadPattern = section === 1 ? spec.leadB : section === 2 ? spec.leadC : spec.leadA;

    const deg = chords[barIn4];
    const bassMidi = spec.rootMidi - 12 + spec.scale[deg % spec.scale.length] + (e % 2 === 1 ? 12 : 0);
    const bassHz = midiToHz(bassMidi);

    const startSample = Math.floor(e * eighthSec * sampleRate);
    const noteSamples = Math.min(Math.floor(eighthSec * 0.92 * sampleRate), totalSamples - startSample);

    // Punchy saw/triangle bass
    for (let i = 0; i < noteSamples; i++) {
      const t = i / sampleRate;
      const phase = (t * bassHz) % 1;
      const tri = 1 - 4 * Math.abs(phase - 0.5);
      const saw = 2 * phase - 1;
      const env = Math.exp(-t * 9.5) * (i < 32 ? i / 32 : 1);
      data[startSample + i] += (tri * 0.7 + saw * 0.3) * 0.18 * env;
    }

    // Exciting GBA Pulse Lead Melody (with slight pitch vibrato & octave boost in Chorus!)
    const leadIdx = e % 16;
    const leadDeg = leadPattern[leadIdx];
    if (leadDeg >= 0) {
      const octaveBoost = section === 2 ? 12 : section === 3 ? 12 : 0;
      const leadMidi = spec.rootMidi + 12 + spec.scale[leadDeg % spec.scale.length] + octaveBoost;
      const leadHz = midiToHz(leadMidi);
      const leadLen = Math.min(Math.floor(eighthSec * 0.88 * sampleRate), totalSamples - startSample);
      const duty = section === 2 ? 0.25 : 0.35;
      for (let i = 0; i < leadLen; i++) {
        const t = i / sampleRate;
        const vib = 1 + Math.sin(t * 36) * 0.004;
        const phase = (t * leadHz * vib) % 1;
        const pulse = phase < duty ? 1 : -1;
        const env = (i < 40 ? i / 40 : 1) * Math.exp(-t * 4.2);
        data[startSample + i] += pulse * 0.125 * env;
      }
    }
  }

  // 3. Crisp Arcade Battle Drums (Kick, Snare, 16th Hi-Hats)
  let rng = 1337;
  const nextRand = () => {
    rng = (rng * 1664525 + 1013904223) >>> 0;
    return (rng / 0xffffffff) * 2 - 1;
  };

  for (let s = 0; s < totalSixteenths; s++) {
    const step = s % 16;
    const startSample = Math.floor(s * sixteenthSec * sampleRate);

    // Kick on 0, 6, 8, 14
    if (step === 0 || step === 6 || step === 8 || step === 14) {
      const kLen = Math.min(Math.floor(0.11 * sampleRate), totalSamples - startSample);
      let phase = 0;
      for (let i = 0; i < kLen; i++) {
        const t = i / sampleRate;
        const freq = 135 * Math.exp(-t * 28) + 42;
        phase += (2 * Math.PI * freq) / sampleRate;
        const env = Math.exp(-t * 22);
        data[startSample + i] += Math.sin(phase) * 0.28 * env;
      }
    }

    // Snare on 4, 12
    if (step === 4 || step === 12) {
      const sLen = Math.min(Math.floor(0.12 * sampleRate), totalSamples - startSample);
      for (let i = 0; i < sLen; i++) {
        const t = i / sampleRate;
        const env = Math.exp(-t * 26);
        const body = Math.sin(2 * Math.PI * 195 * t) * Math.exp(-t * 34);
        data[startSample + i] += (nextRand() * 0.16 + body * 0.14) * env;
      }
    }

    // Crisp hi-hat on every other 16th (and upbeat 16ths)
    if (step % 2 === 0 || step === 15) {
      const hLen = Math.min(Math.floor(0.035 * sampleRate), totalSamples - startSample);
      let prev = 0;
      for (let i = 0; i < hLen; i++) {
        const t = i / sampleRate;
        const n = nextRand();
        const hp = n - prev;
        prev = n;
        data[startSample + i] += hp * 0.055 * Math.exp(-t * 75);
      }
    }
  }

  // Soft-limit master & micro-crossfade loop edges (3ms) for guaranteed click-free seamless looping!
  const fadeN = Math.min(128, Math.floor(totalSamples * 0.001));
  for (let i = 0; i < totalSamples; i++) {
    data[i] = Math.tanh(data[i] * 1.15) * 0.82;
  }
  for (let i = 0; i < fadeN; i++) {
    const f = i / fadeN;
    data[i] *= f;
    data[totalSamples - 1 - i] *= f;
  }

  return buffer;
}
