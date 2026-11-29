#!/usr/bin/env node
/**
 * Generates MP3 sound effects from assets/audio/sfx-manifest.json using the
 * ElevenLabs Sound Effects API and saves them into public/audio/<id>.mp3.
 *
 * Usage:
 *   ELEVENLABS_API_KEY=your_key npm run generate:sfx
 *   ELEVENLABS_API_KEY=your_key node scripts/generate-sfx.mjs --only=fire_cast,fire_beam
 */
import fs from 'node:fs/promises';
import path from 'node:path';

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
  console.error('No matching SFX IDs found in manifest.');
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

  console.log(`[gen]  ${item.id}.mp3 — "${item.prompt}"`);
  const res = await fetch('https://api.elevenlabs.io/v1/sound-generation', {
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

  if (!res.ok) {
    const errText = await res.text();
    console.error(`[err]  Failed ${item.id}: HTTP ${res.status} — ${errText}`);
    process.exit(1);
  }

  const buf = Buffer.from(await res.arrayBuffer());
  await fs.writeFile(outPath, buf);
  console.log(`[done] Saved ${outPath} (${buf.length} bytes)`);
}

console.log('SFX generation complete! Files are ready in public/audio/.');
