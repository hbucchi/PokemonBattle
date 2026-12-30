#!/usr/bin/env node
/**
 * Generates 3 additional seamless-looping 80s dark synthwave / cyberpunk battle tracks
 * and a dramatic anime energy-clash explosion SFX using the ElevenLabs API.
 * Saves assets into public/audio/.
 */
import fs from 'node:fs/promises';
import path from 'node:path';

const API_KEY = process.env.ELEVENLABS_API_KEY_2 || process.env.ELEVENLABS_API_KEY;
if (!API_KEY) {
  console.error('Missing ELEVENLABS_API_KEY environment variable.');
  process.exit(1);
}

const audioDir = path.resolve('public/audio');
await fs.mkdir(audioDir, { recursive: true });

const BGM_TRACKS = [
  {
    file: 'bgm-neon-pulse.mp3',
    prompt:
      '1980s dark synthwave outrun instrumental battle loop, driving analog synth bassline, shimmering neon arpeggios inspired by Stranger Things, moody retro sci-fi pads, tight punchy electronic drums, heroic arena combat energy, no vocals, seamless loop',
    lengthMs: 24000,
  },
  {
    file: 'bgm-upside-down.mp3',
    prompt:
      'Dark suspenseful 1980s cyberpunk synthwave boss battle instrumental loop, pulsing deep analog sub-bass arpeggio like Stranger Things, eerie atmospheric neon synths, intense retro drum machine rhythm, dramatic battle tension, no vocals, seamless loop',
    lengthMs: 24000,
  },
  {
    file: 'bgm-arcade-overdrive.mp3',
    prompt:
      'Energetic 1980s retro cyberpunk arcade battle instrumental loop, punchy FM synth bass, bright neon synth lead melody, crisp retro electronic drums, Stranger Things meets retro anime fighting arena soundtrack, no vocals, seamless loop',
    lengthMs: 24000,
  },
];

const CLASH_SFX = {
  file: 'sfx-clash-explosion.mp3',
  text: 'Dramatic anime energy beam clash shockwave explosion, intense crackling plasma collision followed by a massive deep sub-bass boom and echoing electric energy burst, crisp video game sound effect',
  durationSeconds: 2.4,
};

async function generateMusic(prompt, lengthMs) {
  const res = await fetch('https://api.elevenlabs.io/v1/music', {
    method: 'POST',
    headers: {
      'xi-api-key': API_KEY,
      'Content-Type': 'application/json',
      Accept: 'audio/mpeg',
    },
    body: JSON.stringify({
      prompt,
      music_length_ms: lengthMs,
      force_instrumental: true,
    }),
  });
  if (!res.ok) {
    const err = await res.text();
    throw new Error(`/v1/music failed (HTTP ${res.status}): ${err}`);
  }
  return Buffer.from(await res.arrayBuffer());
}

async function generateSfx(text, durationSeconds) {
  const res = await fetch('https://api.elevenlabs.io/v1/sound-generation', {
    method: 'POST',
    headers: {
      'xi-api-key': API_KEY,
      'Content-Type': 'application/json',
      Accept: 'audio/mpeg',
    },
    body: JSON.stringify({
      text,
      duration_seconds: durationSeconds,
      prompt_influence: 0.72,
    }),
  });
  if (!res.ok) {
    const err = await res.text();
    throw new Error(`/v1/sound-generation failed (HTTP ${res.status}): ${err}`);
  }
  return Buffer.from(await res.arrayBuffer());
}

async function main() {
  for (const track of BGM_TRACKS) {
    const outPath = path.join(audioDir, track.file);
    try {
      const stat = await fs.stat(outPath);
      if (stat.size > 10000) {
        console.log(`[skip] ${track.file} already exists (${Math.round(stat.size / 1024)} KB)`);
        continue;
      }
    } catch {
      // does not exist yet
    }
    console.log(`[bgm] Generating ${track.file}...`);
    const buf = await generateMusic(track.prompt, track.lengthMs);
    await fs.writeFile(outPath, buf);
    console.log(`[ok] Saved ${track.file} (${Math.round(buf.length / 1024)} KB)`);
  }

  const sfxPath = path.join(audioDir, CLASH_SFX.file);
  console.log(`[sfx] Generating ${CLASH_SFX.file}...`);
  const sfxBuf = await generateSfx(CLASH_SFX.text, CLASH_SFX.durationSeconds);
  await fs.writeFile(sfxPath, sfxBuf);
  console.log(`[ok] Saved ${CLASH_SFX.file} (${Math.round(sfxBuf.length / 1024)} KB)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
