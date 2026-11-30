#!/usr/bin/env node
/**
 * Generates MP3 sound effects & voices from assets/audio/sfx-manifest.json using the
 * ElevenLabs Sound Effects API and Text-to-Speech API (with optional ffmpeg pitch/reverb),
 * and saves them into public/audio/<id>.mp3.
 *
 * Usage:
 *   ELEVENLABS_API_KEY=your_key npm run generate:sfx
 *   ELEVENLABS_API_KEY=your_key node scripts/generate-sfx.mjs --only=voice_finish_him,cry_charmander_hit
 */
import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

const API_KEY = process.env.ELEVENLABS_API_KEY;
if (!API_KEY) {
  console.error('Missing ELEVENLABS_API_KEY environment variable.');
  console.error('Run: ELEVENLABS_API_KEY=sk_... npm run generate:sfx');
  process.exit(1);
}

const onlyArg = process.argv.find((a) => a.startsWith('--only='));
const onlyFilter = onlyArg
  ? new Set(
      onlyArg
        .slice('--only='.length)
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    )
  : null;

const force = process.argv.includes('--force');

const manifestPath = path.resolve('assets/audio/sfx-manifest.json');
const outDir = path.resolve('public/audio');

await fs.mkdir(outDir, { recursive: true });
const manifest = JSON.parse(await fs.readFile(manifestPath, 'utf8'));
const items = onlyFilter ? manifest.filter((item) => onlyFilter.has(item.id)) : manifest;

if (items.length === 0) {
  console.error('No matching SFX/voice IDs found in manifest.');
  process.exit(1);
}

for (const item of items) {
  const outPath = path.join(outDir, `${item.id}.mp3`);
  if (!force) {
    try {
      await fs.access(outPath);
      console.log(`[skip] ${item.id}.mp3 already exists`);
      continue;
    } catch {
      // file does not exist yet
    }
  }

  let res;
  if (item.mode === 'tts') {
    const voiceId = item.voice_id || 'pNInz6obpgDQGcFmaJgB';
    console.log(`[tts]  ${item.id}.mp3 (${voiceId}) — "${item.text}"`);
    res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`, {
      method: 'POST',
      headers: {
        'xi-api-key': API_KEY,
        'Content-Type': 'application/json',
        Accept: 'audio/mpeg',
      },
      body: JSON.stringify({
        text: item.text,
        model_id: item.model_id ?? 'eleven_multilingual_v2',
        voice_settings: item.voice_settings ?? {
          stability: 0.5,
          similarity_boost: 0.75,
        },
      }),
    });
  } else {
    console.log(`[gen]  ${item.id}.mp3 — "${item.prompt}"`);
    res = await fetch('https://api.elevenlabs.io/v1/sound-generation', {
      method: 'POST',
      headers: {
        'xi-api-key': API_KEY,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        text: item.prompt,
        duration_seconds: item.duration_seconds ?? 0.7,
        prompt_influence: 0.45,
      }),
    });
  }

  if (!res.ok) {
    const errText = await res.text();
    console.error(`[err]  Failed ${item.id}: HTTP ${res.status} — ${errText}`);
    process.exit(1);
  }

  const rawBuf = Buffer.from(await res.arrayBuffer());

  if (item.ffmpeg_filter) {
    const tmpRaw = path.join(os.tmpdir(), `${item.id}_raw.mp3`);
    await fs.writeFile(tmpRaw, rawBuf);
    try {
      await execFileAsync('ffmpeg', [
        '-y',
        '-i',
        tmpRaw,
        '-af',
        item.ffmpeg_filter,
        '-c:a',
        'libmp3lame',
        '-q:a',
        '3',
        outPath,
      ]);
      const stat = await fs.stat(outPath);
      console.log(`[done] Saved filtered ${outPath} (${stat.size} bytes)`);
    } finally {
      await fs.rm(tmpRaw, { force: true });
    }
  } else {
    await fs.writeFile(outPath, rawBuf);
    console.log(`[done] Saved ${outPath} (${rawBuf.length} bytes)`);
  }
}

console.log('SFX & voice generation complete! Files are ready in public/audio/.');
