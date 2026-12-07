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

/** Baroque plucked harp / harpsichord arpeggio note (classic JRPG sparkle!). */
export function addHarp(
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

/** Screaming FF7 Boss-Battle Hammond Rock Organ / Overdriven Lead Synth (Nobuo Uematsu "Fight On!" signature!). */
function addBossOrganLead(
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
  const len = Math.floor((durSec + 0.06) * sr);
  const total = L.length;
  for (let i = 0; i < len; i++) {
    const idx = (startIdx + i) % total;
    const t = i / sr;
    const atk = Math.min(1, t / 0.008);
    const rel = t > durSec ? Math.max(0, 1 - (t - durSec) / 0.06) : 1;
    const env = atk * rel;
    if (env <= 0.0005) continue;
    const vib = 1 + Math.sin(2 * Math.PI * 6.5 * t) * 0.006 * Math.min(1, t / 0.12);
    const w = 2 * Math.PI * freq * vib * t;
    // Drawbar Hammond tonewheel harmonics (8' + 4' + 2-2/3' + 2') pushed through warm rock overdrive!
    const organ =
      Math.sin(w) * 0.72 +
      Math.sin(w * 2) * 0.52 +
      Math.sin(w * 3) * 0.34 +
      Math.sin(w * 4) * 0.22 +
      (2 * ((freq * vib * t) % 1) - 1) * 0.18;
    const driven = Math.tanh(organ * 2.15) * 0.65;
    addStereo(L, R, idx, driven * env * amp, pan);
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
  // FF7 "Fight On! / Still More Fighting" Boss Battle: blazing Hammond organ + crunchy guitar chugs + double-kick drums (E minor, 168 BPM)
  bgm_battle_rock_1: {
    bpm: 168,
    bars: 32,
    style: 'ff7',
    chordRoots: [40, 40, 43, 45, 48, 47, 45, 47], // Em Em G Am C B Am B
    chordQualities: ['min', 'min', 'maj', 'min', 'maj', 'maj', 'min', 'maj'],
    melodyA: [76, 79, 81, 83, 83, null, 81, 79, 76, 79, 74, 76, 79, null, 71, 74],
    melodyB: [83, 86, 88, 86, 83, 81, 79, 81, 83, 86, 83, 79, 78, 76, 71, null],
    counterA: [64, 67, 71, 76, 64, 67, 71, 74, 67, 71, 74, 79, 69, 72, 76, 81],
  },
  // FF7 "J-E-N-O-V-A" / Boss Rush: frantic 174 BPM minor-key shred arpeggios + driving metal bass + soaring lead (D minor, 174 BPM)
  bgm_battle_rock_2: {
    bpm: 174,
    bars: 32,
    style: 'ff9',
    chordRoots: [38, 41, 45, 43, 46, 45, 43, 45], // Dm F Am Gm Bb Am Gm A
    chordQualities: ['min', 'maj', 'min', 'min', 'maj', 'min', 'min', 'maj'],
    melodyA: [74, 77, 81, 86, 84, 81, 79, 77, 74, 77, 72, 74, 76, 77, 79, 81],
    melodyB: [81, 84, 86, 84, 81, 79, 77, 79, 81, 86, 81, 77, 76, 74, 73, 69],
    counterA: [62, 65, 69, 74, 65, 69, 72, 77, 69, 72, 76, 81, 67, 70, 74, 79],
  },
  // FF7 "One-Winged / Final Boss" Symphonic Metal: pounding brass + furious piano + blazing guitar & organ (A minor, 162 BPM)
  bgm_battle_rock_3: {
    bpm: 162,
    bars: 32,
    style: 'ffx',
    chordRoots: [45, 43, 41, 43, 45, 48, 43, 40], // Am G F G Am C G Em
    chordQualities: ['min', 'maj', 'maj', 'maj', 'min', 'maj', 'maj', 'min'],
    melodyA: [81, 83, 84, 81, 79, 81, 76, 74, 72, 74, 76, 79, 81, null, 76, 79],
    melodyB: [88, 86, 84, 83, 81, 83, 84, 88, 91, 88, 86, 84, 83, 81, 76, null],
    counterA: [69, 72, 76, 81, 67, 71, 74, 79, 65, 69, 72, 77, 67, 71, 74, 79],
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
  const sixteenthDur = beatDur / 4;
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
    const section = Math.floor(bar / 8) % 4; // 0: Boss Riff A, 1: Organ Shred B, 2: High-Speed Arp Bridge, 3: Final Boss Climax

    // 1. High-Energy FF7 Boss Rock Drums (double-kick + cracking snare + relentless 16th hi-hats + fills!)
    for (let step = 0; step < 16; step++) {
      const t = barStart + step * sixteenthDur;
      if (step === 0 || step === 2 || step === 6 || step === 8 || step === 10 || (step === 14 && section >= 1)) {
        addKick(L, R, sr, t, step === 0 || step === 8 ? 0.34 : 0.24);
      }
      if (step === 4 || step === 12) {
        addSnare(L, R, sr, t, 0.27);
      }
      // Snare fill at the end of every 4th bar!
      if (bar % 4 === 3 && step >= 12) {
        addSnare(L, R, sr, t, 0.22 + (step - 12) * 0.03);
      }
      addHiHat(L, R, sr, t, step % 4 === 0 ? 0.13 : step % 2 === 0 ? 0.09 : 0.055, step === 14 && bar % 2 === 1);
    }
    if (bar % 2 === 0) {
      addTimpani(L, R, sr, barStart, root, 0.28, -0.32);
    }

    // 2. Galloping 16th-Note Boss Rock Bassline
    for (let step = 0; step < 16; step++) {
      const t = barStart + step * sixteenthDur;
      const bassNote = step % 4 === 0 ? root : step % 4 === 2 ? root + 12 : step === 15 ? root + 7 : root;
      addBass(L, R, sr, t, sixteenthDur * 0.92, bassNote, step % 4 === 0 ? 0.28 : 0.19);
    }

    // 3. Heavy Distorted Electric Guitar Power-Chord Riffs (front & center like FF7 Boss Theme!)
    for (const [b, dur, pan] of [
      [0, 0.85, -0.45],
      [1.0, 0.45, 0.45],
      [1.5, 0.85, -0.42],
      [2.5, 0.7, 0.42],
      [3.25, 0.65, -0.38],
    ] as Array<[number, number, number]>) {
      addGuitarPowerChord(L, R, sr, barStart + b * beatDur, beatDur * dur, root + 12, section === 3 ? 0.23 : 0.19, pan);
    }

    // 4. Dramatic Orchestral String & Brass Stabs
    for (let c = 0; c < chord.length; c++) {
      const pan = c === 0 ? -0.38 : c === 1 ? 0.38 : 0;
      addStrings(L, R, sr, barStart, barDur * 0.94, chord[c] + 12, 0.075, pan);
    }
    if (section === 1 || section === 3) {
      addBrass(L, R, sr, barStart, beatDur * 0.9, chord[2] + 12, 0.17, 0.28);
      addBrass(L, R, sr, barStart + beatDur * 2.5, beatDur * 0.9, chord[1] + 12, 0.15, -0.25);
    }

    // 5. Furious 16th-Note Synth/Piano Arpeggios in Bridge & Climax
    if (section >= 2 || spec.style === 'ff9') {
      for (let step = 0; step < 16; step++) {
        const arpNote = chord[step % 3] + (step % 6 >= 3 ? 12 : 0);
        addPiano(L, R, sr, barStart + step * sixteenthDur, sixteenthDur * 1.15, arpNote + 12, 0.085, step % 2 === 0 ? -0.35 : 0.35);
      }
    }

    // 6. Blazing FF7 Boss-Battle Hammond Organ & Brass/String Lead Melody!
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
      // Screaming Hammond rock organ lead (FF7 "Fight On!" style!)
      addBossOrganLead(L, R, sr, t, d, note, section === 3 ? 0.24 : 0.2, 0.06);
      // Double with biting orchestral strings/brass in intense sections!
      if (section === 1 || section === 3) {
        addStrings(L, R, sr, t, d, note, 0.14, -0.18);
        addBrass(L, R, sr, t, d, note - 12, 0.12, 0.22);
      } else if (spec.style === 'ff9') {
        addFlute(L, R, sr, t, d, note, 0.14, -0.12);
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
