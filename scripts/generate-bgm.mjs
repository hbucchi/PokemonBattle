#!/usr/bin/env node
/**
 * Generates a seamless looping Stranger Things / 80s dark cyberpunk synthwave
 * background music track using the ElevenLabs Music / Sound Generation API
 * and saves it to public/audio/bgm-cyberpunk.mp3.
 */
import fs from 'node:fs/promises';
import path from 'node:path';

const API_KEY = process.env.ELEVENLABS_API_KEY_2 || process.env.ELEVENLABS_API_KEY;
if (!API_KEY) {
  console.error('Missing ELEVENLABS_API_KEY environment variable.');
  process.exit(1);
}

const outPath = path.resolve('public/audio/bgm-cyberpunk.mp3');
await fs.mkdir(path.dirname(outPath), { recursive: true });

const PROMPT =
  'Dark 1980s retro synthwave cyberpunk instrumental loop, pulsing analog bass arpeggio inspired by Stranger Things, moody neon synth pads, crisp retro electronic drum pulse, energetic arena battle atmosphere, no vocals, seamless loop';

async function tryMusicApi() {
  console.log('[bgm] Trying ElevenLabs Music API (/v1/music)...');
  const res = await fetch('https://api.elevenlabs.io/v1/music', {
    method: 'POST',
    headers: {
      'xi-api-key': API_KEY,
      'Content-Type': 'application/json',
      Accept: 'audio/mpeg',
    },
    body: JSON.stringify({
      prompt: PROMPT,
      music_length_ms: 24000,
      force_instrumental: true,
    }),
  });
  if (!res.ok) {
    console.log(`[bgm] /v1/music returned HTTP ${res.status}, falling back to /v1/sound-generation...`);
    return null;
  }
  return Buffer.from(await res.arrayBuffer());
}

async function trySoundGenApi() {
  console.log('[bgm] Generating seamless loop via ElevenLabs Sound Generation (/v1/sound-generation)...');
  const res = await fetch('https://api.elevenlabs.io/v1/sound-generation', {
    method: 'POST',
    headers: {
      'xi-api-key': API_KEY,
      'Content-Type': 'application/json',
      Accept: 'audio/mpeg',
    },
    body: JSON.stringify({
      text: PROMPT,
      duration_seconds: 22,
      prompt_influence: 0.65,
      loop: true,
    }),
  });
  if (!res.ok) {
    const err = await res.text();
    throw new Error(`ElevenLabs Sound Generation failed: HTTP ${res.status} — ${err}`);
  }
  return Buffer.from(await res.arrayBuffer());
}

async function main() {
  const buf = (await tryMusicApi()) ?? (await trySoundGenApi());
  await fs.writeFile(outPath, buf);
  console.log(`[ok] Saved ${outPath} (${Math.round(buf.length / 1024)} KB)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
