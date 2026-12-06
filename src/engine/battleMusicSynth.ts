/**
 * Final Fantasy VII / IX / X–inspired non-8-bit orchestral & symphonic-rock battle music synthesizer.
 * Generates 3 lush, stereo, mathematically seamless looping Web Audio tracks with real instrumental
 * textures: bowed orchestral strings, grand piano, French horn / brass, concert flute, baroque harp,
 * timpani, acoustic drum kit, electric bass, and subtle overdriven electric guitar.
 */

export const BATTLE_ROCK_TRACK_IDS = [
  'bgm_battle_rock_1',
  'bgm_battle_rock_2',
  'bgm_battle_rock_3',
] as const;

export type BattleRockTrackId = (typeof BATTLE_ROCK_TRACK_IDS)[number];

export function isBattleRockTrack(id: string): id is BattleRockTrackId {
  return (BATTLE_ROCK_TRACK_IDS as readonly string[]).includes(id);
}

function midiToHz(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function addStereo(
  L: Float32Array,
  R: Float32Array,
  idx: number,
  sample: number,
  pan: number,
): void {
  const gL = Math.cos(((pan + 1) * Math.PI) / 4);
  const gR = Math.sin(((pan + 1) * Math.PI) / 4);
  L[idx] += sample * gL;
  R[idx] += sample * gR;
}

/** Warm bowed orchestral string ensemble (3 detuned voices + resonant warm lowpass + vibrato). */
function addStrings(
  L: Float32Array,
  R: Float32Array,
  sr: number,
  startSec: number,
  durSec: number,
  midi: number,
  amp: number,
  pan = 0,
): void {
  const freq = midiToHz(midi);
  const startIdx = Math.floor(startSec * sr);
  const len = Math.floor((durSec + 0.14) * sr);
  const total = L.length;
  let lp = 0;
  const cutoff = Math.min(0.32, (freq * 3.8 + 900) / sr);

  for (let i = 0; i < len; i++) {
    const idx = (startIdx + i) % total;
    const t = i / sr;
    const attack = Math.min(1, t / 0.055);
    const release = t > durSec ? Math.max(0, 1 - (t - durSec) / 0.14) : 1;
    const env = attack * release;
    if (env <= 0.0005) continue;

    const vib = 1 + Math.sin(2 * Math.PI * 5.4 * t) * 0.0045 * Math.min(1, t / 0.18);
    const f1 = freq * vib;
    const f2 = freq * 1.0038 * vib;
    const f3 = freq * 0.9964 * vib;

    const saw1 = 2 * ((f1 * t) % 1) - 1;
    const saw2 = 2 * ((f2 * t + 0.31) % 1) - 1;
    const saw3 = 2 * ((f3 * t + 0.67) % 1) - 1;
    const raw = (saw1 + saw2 * 0.85 + saw3 * 0.85) * 0.37;
    lp += (raw - lp) * cutoff;
    addStereo(L, R, idx, lp * env * amp, pan);
  }
}

/** Concert grand piano with crisp hammer transient and rich harmonic decay. */
function addPiano(
  L: Float32Array,
  R: Float32Array,
  sr: number,
  startSec: number,
  durSec: number,
  midi: number,
  amp: number,
  pan = 0,
): void {
  const freq = midiToHz(midi);
  const startIdx = Math.floor(startSec * sr);
  const len = Math.floor((durSec + 0.22) * sr);
  const total = L.length;

  for (let i = 0; i < len; i++) {
    const idx = (startIdx + i) % total;
    const t = i / sr;
    const attack = Math.min(1, t / 0.005);
    const decay = Math.exp(-t * 3.2);
    const rel = t > durSec ? Math.max(0, 1 - (t - durSec) / 0.18) : 1;
    const env = attack * decay * rel;
    if (env <= 0.0004) continue;

    const w = 2 * Math.PI * freq * t;
    const h1 = Math.sin(w);
    const h2 = 0.42 * Math.sin(w * 2.001) * Math.exp(-t * 2.2);
    const h3 = 0.2 * Math.sin(w * 3.004) * Math.exp(-t * 4.5);
    const h4 = 0.1 * Math.sin(w * 4.01) * Math.exp(-t * 7.5);
    const hammer = t < 0.012 ? (Math.random() * 2 - 1) * (1 - t / 0.012) * 0.16 : 0;
    addStereo(L, R, idx, (h1 + h2 + h3 + h4 + hammer) * env * amp, pan);
  }
}

/** Heroic orchestral French horn / brass section stab. */
function addBrass(
  L: Float32Array,
  R: Float32Array,
  sr: number,
  startSec: number,
  durSec: number,
  midi: number,
  amp: number,
  pan = 0,
): void {
  const freq = midiToHz(midi);
  const startIdx = Math.floor(startSec * sr);
  const len = Math.floor((durSec + 0.09) * sr);
  const total = L.length;
  let lp = 0;

  for (let i = 0; i < len; i++) {
    const idx = (startIdx + i) % total;
    const t = i / sr;
    const attack = Math.min(1, t / 0.032);
    const release = t > durSec ? Math.max(0, 1 - (t - durSec) / 0.09) : 1;
    const env = attack * (0.78 + 0.22 * Math.exp(-t * 4.5)) * release;
    if (env <= 0.0005) continue;

    const saw = 2 * ((freq * t) % 1) - 1;
    const saw2 = 2 * ((freq * 1.0025 * t + 0.2) % 1) - 1;
    const fund = Math.sin(2 * Math.PI * freq * t);
    const raw = (saw * 0.5 + saw2 * 0.4 + fund * 0.45) * 0.65;
    // Swelling brass brightness envelope
    const bright = 0.08 + 0.24 * Math.min(1, t / 0.065) * Math.exp(-t * 1.6);
    lp += (raw - lp) * Math.min(0.45, bright);
    addStereo(L, R, idx, lp * env * amp, pan);
  }
}

/** Baroque plucked harp / harpsichord arpeggio note (classic FF9 sparkle!). */
function addHarp(
  L: Float32Array,
  R: Float32Array,
  sr: number,
  startSec: number,
  durSec: number,
  midi: number,
  amp: number,
  pan = 0,
): void {
  const freq = midiToHz(midi);
  const startIdx = Math.floor(startSec * sr);
  const len = Math.floor((durSec + 0.25) * sr);
  const total = L.length;

  for (let i = 0; i < len; i++) {
    const idx = (startIdx + i) % total;
    const t = i / sr;
    const env = Math.min(1, t / 0.003) * Math.exp(-t * 5.2);
    if (env <= 0.0004) continue;
    const w = 2 * Math.PI * freq * t;
    const sig =
      Math.sin(w) * 0.72 +
      Math.sin(w * 2) * 0.34 * Math.exp(-t * 4) +
      Math.sin(w * 3) * 0.16 * Math.exp(-t * 8);
    addStereo(L, R, idx, sig * env * amp, pan);
  }
}

/** Lyrical concert flute melody voice (warm breath + vibrato). */
function addFlute(
  L: Float32Array,
  R: Float32Array,
  sr: number,
  startSec: number,
  durSec: number,
  midi: number,
  amp: number,
  pan = 0,
): void {
  const freq = midiToHz(midi);
  const startIdx = Math.floor(startSec * sr);
  const len = Math.floor((durSec + 0.08) * sr);
  const total = L.length;

  for (let i = 0; i < len; i++) {
    const idx = (startIdx + i) % total;
    const t = i / sr;
    const attack = Math.min(1, t / 0.042);
    const release = t > durSec ? Math.max(0, 1 - (t - durSec) / 0.08) : 1;
    const env = attack * release;
    if (env <= 0.0005) continue;

    const vib = 1 + Math.sin(2 * Math.PI * 5.8 * t) * 0.006 * Math.min(1, t / 0.15);
    const w = 2 * Math.PI * freq * vib * t;
    const breath = (Math.random() * 2 - 1) * 0.035 * Math.exp(-t * 6);
    const sig = Math.sin(w) * 0.85 + Math.sin(w * 2) * 0.14 + breath;
    addStereo(L, R, idx, sig * env * amp, pan);
  }
}

/** Subtle overdriven electric guitar power-chord backing (Karplus-Strong + warm cabinet). */
function addGuitarPowerChord(
  L: Float32Array,
  R: Float32Array,
  sr: number,
  startSec: number,
  durSec: number,
  rootMidi: number,
  amp: number,
  pan = 0.25,
): void {
  const notes = [rootMidi, rootMidi + 7];
  const startIdx = Math.floor(startSec * sr);
  const len = Math.floor(durSec * sr);
  const total = L.length;

  for (const m of notes) {
    const freq = midiToHz(m);
    const period = Math.max(2, Math.round(sr / freq));
    const ring = new Float32Array(period);
    for (let k = 0; k < period; k++) {
      ring[k] = (Math.random() * 2 - 1) * 0.65 + Math.sin((2 * Math.PI * k) / period) * 0.35;
    }
    let ptr = 0;
    let lp = 0;
    for (let i = 0; i < len; i++) {
      const next = (ptr + 1) % period;
      const val = (ring[ptr] + ring[next]) * 0.4965;
      ring[ptr] = val;
      ptr = next;

      const t = i / sr;
      const env = Math.min(1, t / 0.008) * Math.exp(-t * 2.8) * Math.min(1, (durSec - t) / 0.03);
      const driven = Math.tanh(val * 3.0) * 0.48;
      lp = lp * 0.72 + driven * 0.28;
      addStereo(L, R, (startIdx + i) % total, lp * env * amp * 0.55, pan);
    }
  }
}

/** Warm picked electric bass. */
function addBass(
  L: Float32Array,
  R: Float32Array,
  sr: number,
  startSec: number,
  durSec: number,
  midi: number,
  amp: number,
): void {
  const freq = midiToHz(midi);
  const startIdx = Math.floor(startSec * sr);
  const len = Math.floor(durSec * sr);
  const total = L.length;

  for (let i = 0; i < len; i++) {
    const idx = (startIdx + i) % total;
    const t = i / sr;
    const env = Math.min(1, t / 0.006) * Math.exp(-t * 3.6) * Math.min(1, (durSec - t) / 0.02);
    if (env <= 0.0005) continue;
    const w = 2 * Math.PI * freq * t;
    const sig = Math.sin(w) * 0.72 + Math.sin(w * 2) * 0.28 * Math.exp(-t * 5.5) + Math.sin(w * 3) * 0.08 * Math.exp(-t * 9);
    L[idx] += sig * env * amp;
    R[idx] += sig * env * amp;
  }
}

/** Orchestral timpani boom. */
function addTimpani(
  L: Float32Array,
  R: Float32Array,
  sr: number,
  startSec: number,
  midi: number,
  amp: number,
  pan = -0.25,
): void {
  const freq = midiToHz(midi);
  const startIdx = Math.floor(startSec * sr);
  const len = Math.floor(0.42 * sr);
  const total = L.length;
  for (let i = 0; i < len; i++) {
    const t = i / sr;
    const f = freq * (1 + 0.12 * Math.exp(-t * 28));
    const env = Math.min(1, t / 0.005) * Math.exp(-t * 7.2);
    const sig = Math.sin(2 * Math.PI * f * t) * 0.8 + Math.sin(2 * Math.PI * f * 1.5 * t) * 0.22 * Math.exp(-t * 14);
    addStereo(L, R, (startIdx + i) % total, sig * env * amp, pan);
  }
}

function addKick(L: Float32Array, R: Float32Array, sr: number, startSec: number, amp: number): void {
  const startIdx = Math.floor(startSec * sr);
  const len = Math.floor(0.16 * sr);
  const total = L.length;
  for (let i = 0; i < len; i++) {
    const t = i / sr;
    const f = 48 + 105 * Math.exp(-t * 34);
    const env = Math.exp(-t * 20);
    const s = Math.sin(2 * Math.PI * f * t) * env * amp;
    L[(startIdx + i) % total] += s;
    R[(startIdx + i) % total] += s;
  }
}

function addSnare(L: Float32Array, R: Float32Array, sr: number, startSec: number, amp: number): void {
  const startIdx = Math.floor(startSec * sr);
  const len = Math.floor(0.14 * sr);
  const total = L.length;
  for (let i = 0; i < len; i++) {
    const t = i / sr;
    const env = Math.exp(-t * 26);
    const noise = (Math.random() * 2 - 1) * 0.72;
    const body = Math.sin(2 * Math.PI * 195 * t) * Math.exp(-t * 38) * 0.4;
    const s = (noise + body) * env * amp;
    L[(startIdx + i) % total] += s;
    R[(startIdx + i) % total] += s;
  }
}

function addHiHat(L: Float32Array, R: Float32Array, sr: number, startSec: number, amp: number, open = false): void {
  const startIdx = Math.floor(startSec * sr);
  const dur = open ? 0.16 : 0.045;
  const len = Math.floor(dur * sr);
  const total = L.length;
  let prev = 0;
  for (let i = 0; i < len; i++) {
    const t = i / sr;
    const white = Math.random() * 2 - 1;
    const hp = white - prev * 0.85;
    prev = white;
    const env = Math.exp(-t * (open ? 18 : 68));
    addStereo(L, R, (startIdx + i) % total, hp * env * amp * 0.42, 0.22);
  }
}

interface OrchestralTrackSpec {
  bpm: number;
  bars: number;
  style: 'ff7' | 'ff9' | 'ffx';
  chordRoots: number[]; // 8-bar progression roots
  chordQualities: ('min' | 'maj' | 'sus4')[];
  melodyA: Array<number | null>; // 16 eighth-notes (2 bars)
  melodyB: Array<number | null>; // 16 eighth-notes (2 bars)
  counterA: Array<number | null>; // 16 eighth-notes (2 bars)
}

const TRACK_SPECS: Record<BattleRockTrackId, OrchestralTrackSpec> = {
  // FF7 "Let the Battles Begin!" inspired: heroic strings + brass fanfare + driving bass & subtle rock guitar (E minor, 152 BPM)
  bgm_battle_rock_1: {
    bpm: 152,
    bars: 32,
    style: 'ff7',
    chordRoots: [40, 40, 43, 45, 48, 47, 45, 47], // Em Em G Am C B Am B
    chordQualities: ['min', 'min', 'maj', 'min', 'maj', 'maj', 'min', 'maj'],
    melodyA: [76, null, 79, 81, 83, null, 81, 79, 76, 79, 74, null, 76, null, 71, null],
    melodyB: [83, null, 86, 84, 83, 81, 79, 81, 83, null, 79, 76, 78, null, 71, null],
    counterA: [64, 67, 71, 67, 64, 67, 71, 74, 67, 71, 74, 71, 69, 72, 76, 72],
  },
  // FF9 "Battle 1" inspired: baroque harp arpeggios + concert flute & soaring strings + timpani (D minor, 160 BPM)
  bgm_battle_rock_2: {
    bpm: 160,
    bars: 32,
    style: 'ff9',
    chordRoots: [38, 41, 45, 43, 46, 45, 43, 45], // Dm F Am Gm Bb Am Gm A
    chordQualities: ['min', 'maj', 'min', 'min', 'maj', 'min', 'min', 'maj'],
    melodyA: [74, 77, 81, null, 79, 77, 76, 77, 74, null, 69, 74, 76, 77, 79, null],
    melodyB: [81, null, 84, 82, 81, 79, 77, 79, 81, 77, 76, 74, 73, null, 69, null],
    counterA: [62, 65, 69, 74, 65, 69, 72, 77, 69, 72, 76, 81, 67, 70, 74, 79],
  },
  // FFX "Battle Theme" inspired: rhythmic grand piano + emotional soaring strings + groovy bass & subtle guitar (A minor, 138 BPM)
  bgm_battle_rock_3: {
    bpm: 138,
    bars: 32,
    style: 'ffx',
    chordRoots: [45, 43, 41, 43, 45, 48, 43, 40], // Am G F G Am C G Em
    chordQualities: ['min', 'maj', 'maj', 'maj', 'min', 'maj', 'maj', 'min'],
    melodyA: [81, null, 79, 76, 79, null, 76, 74, 72, 74, 76, null, 79, null, 76, null],
    melodyB: [84, null, 83, 81, 79, null, 81, 83, 88, null, 84, 83, 81, null, 76, null],
    counterA: [69, 72, 76, 72, 67, 71, 74, 71, 65, 69, 72, 69, 67, 71, 74, 71],
  },
};

export function synthesizeBattleRockTrack(
  ctx: AudioContext,
  trackId: BattleRockTrackId,
): AudioBuffer {
  const spec = TRACK_SPECS[trackId];
  const sr = ctx.sampleRate;
  const beatDur = 60 / spec.bpm;
  const barDur = beatDur * 4;
  const eighthDur = beatDur / 2;
  const totalSec = spec.bars * barDur;
  const totalSamples = Math.round(totalSec * sr);

  const L = new Float32Array(totalSamples);
  const R = new Float32Array(totalSamples);

  for (let bar = 0; bar < spec.bars; bar++) {
    const barStart = bar * barDur;
    const progIdx = bar % 8;
    const root = spec.chordRoots[progIdx];
    const qual = spec.chordQualities[progIdx];
    const third = qual === 'maj' ? 4 : qual === 'sus4' ? 5 : 3;
    const chord = [root + 12, root + 12 + third, root + 12 + 7];
    const section = Math.floor(bar / 8) % 4; // 0: Theme A, 1: Theme B + Brass, 2: Bridge/Arp, 3: Climax Tutti

    // 1. Acoustic Drums + Orchestral Timpani
    for (let step = 0; step < 8; step++) {
      const t = barStart + step * eighthDur;
      if (step === 0 || step === 3 || (step === 6 && section >= 1)) {
        addKick(L, R, sr, t, 0.28);
      }
      if (step === 2 || step === 6) {
        addSnare(L, R, sr, t, 0.19);
      }
      addHiHat(L, R, sr, t, step % 2 === 0 ? 0.1 : 0.06, step === 7 && bar % 4 === 3);
    }
    if (bar % 2 === 0) {
      addTimpani(L, R, sr, barStart, root, 0.24, -0.3);
    }
    if (bar % 4 === 3) {
      addTimpani(L, R, sr, barStart + beatDur * 3, root, 0.2, -0.25);
      addTimpani(L, R, sr, barStart + beatDur * 3.5, root + 7, 0.22, -0.2);
    }

    // 2. Driving Electric Bass
    for (let step = 0; step < 8; step++) {
      const t = barStart + step * eighthDur;
      const bassNote = step % 2 === 0 ? root : root + (step === 7 ? 7 : 12);
      addBass(L, R, sr, t, eighthDur * 0.9, bassNote, 0.22);
    }

    // 3. Subtle Background Electric Guitar Power Chords (supports the orchestra!)
    if (section === 0 || section === 1 || section === 3) {
      addGuitarPowerChord(L, R, sr, barStart, beatDur * 1.9, root + 12, 0.085, 0.32);
      addGuitarPowerChord(L, R, sr, barStart + beatDur * 2, beatDur * 1.9, root + 12, 0.075, -0.28);
    }

    // 4. Lush Warm String Pad / Ensemble Harmony
    for (let c = 0; c < chord.length; c++) {
      const pan = c === 0 ? -0.35 : c === 1 ? 0.35 : 0;
      addStrings(L, R, sr, barStart, barDur * 0.96, chord[c] + 12, 0.065, pan);
    }

    // 5. Style-specific signature instrumentation (FF7 Brass+Piano, FF9 Harp+Flute, FFX Piano+Violin)
    if (spec.style === 'ff7') {
      // Rhythmic piano stabs + heroic brass stabs on strong beats
      for (const b of [0, 1.5, 2.5, 3.5]) {
        for (const n of chord) {
          addPiano(L, R, sr, barStart + b * beatDur, beatDur * 0.65, n + 12, 0.08, -0.22);
        }
      }
      if (section === 1 || section === 3) {
        addBrass(L, R, sr, barStart, beatDur * 1.4, chord[2] + 12, 0.14, 0.25);
        addBrass(L, R, sr, barStart + beatDur * 2.5, beatDur * 1.2, chord[1] + 12, 0.12, -0.2);
      }
    } else if (spec.style === 'ff9') {
      // Shimmering baroque harp 8th-note arpeggios!
      for (let step = 0; step < 8; step++) {
        const arpNote = chord[step % 3] + (step >= 3 ? 12 : 0) + (step >= 6 ? 12 : 0);
        addHarp(L, R, sr, barStart + step * eighthDur, eighthDur * 1.4, arpNote, 0.11, step % 2 === 0 ? -0.4 : 0.4);
      }
      if (section >= 1 && bar % 2 === 0) {
        addBrass(L, R, sr, barStart, beatDur * 1.6, root + 24, 0.11, 0.3);
      }
    } else {
      // FFX: energetic syncopated grand piano chord comping!
      for (const b of [0, 0.75, 1.5, 2, 2.75, 3.5]) {
        for (const n of chord) {
          addPiano(L, R, sr, barStart + b * beatDur, beatDur * 0.55, n + 12, 0.095, -0.18);
        }
      }
      if (section === 1 || section === 3) {
        addBrass(L, R, sr, barStart + beatDur * 2, beatDur * 1.8, chord[0] + 12, 0.1, 0.28);
      }
    }

    // 6. Soaring Orchestral Lead Melody (Strings / Concert Flute / Brass)
    const phrase = section === 1 || section === 3 ? spec.melodyB : section === 2 ? spec.counterA : spec.melodyA;
    const offset = (bar % 2) * 8;
    for (let step = 0; step < 8; step++) {
      const note = phrase[offset + step];
      if (note == null) continue;
      let durSteps = 1;
      while (step + durSteps < 8 && phrase[offset + step + durSteps] === null) {
        durSteps++;
      }
      const t = barStart + step * eighthDur;
      const d = durSteps * eighthDur * 0.94;
      if (spec.style === 'ff9') {
        addFlute(L, R, sr, t, d, note, 0.17, 0.08);
        if (section === 3) addStrings(L, R, sr, t, d, note - 12, 0.11, -0.18);
      } else if (spec.style === 'ff7') {
        addStrings(L, R, sr, t, d, note, 0.15, -0.1);
        if (section === 1 || section === 3) {
          addBrass(L, R, sr, t, d, note - 12, 0.12, 0.15);
        }
      } else {
        // FFX: violin lead doubled softly with piano
        addStrings(L, R, sr, t, d, note, 0.16, 0.1);
        addPiano(L, R, sr, t, d, note, 0.1, -0.12);
      }
    }
  }

  // Gentle master soft-limiter + normalize to clean headroom
  let peak = 0.001;
  for (let i = 0; i < totalSamples; i++) {
    L[i] = Math.tanh(L[i] * 1.12);
    R[i] = Math.tanh(R[i] * 1.12);
    peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
  }
  const norm = 0.88 / peak;
  const buffer = ctx.createBuffer(2, totalSamples, sr);
  const outL = buffer.getChannelData(0);
  const outR = buffer.getChannelData(1);
  for (let i = 0; i < totalSamples; i++) {
    outL[i] = L[i] * norm;
    outR[i] = R[i] * norm;
  }
  return buffer;
}
