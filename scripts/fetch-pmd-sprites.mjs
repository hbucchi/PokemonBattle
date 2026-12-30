#!/usr/bin/env node
/**
 * Fetches PMDCollab/SpriteCollab animated sprite sheets + AnimData.xml
 * into public/pmd/<dex4>/ for fast local loading (with runtime CDN fallback
 * for any remaining Gen 1 Pokémon).
 *
 * Usage: node scripts/fetch-pmd-sprites.mjs
 */
import fs from 'node:fs/promises';
import path from 'node:path';

const RAW_BASE = 'https://raw.githubusercontent.com/PMDCollab/SpriteCollab/master/sprite';
const OUT_DIR = path.resolve(process.cwd(), 'public', 'pmd');

// Core roster + starters + fan favorites + legendaries (others auto-load from GitHub raw)
const CORE_DEX = [
  1, 2, 3,       // Bulbasaur line
  4, 5, 6,       // Charmander line
  7, 8, 9,       // Squirtle line
  25, 26,        // Pikachu, Raichu
  39,            // Jigglypuff
  59,            // Arcanine
  65,            // Alakazam
  68,            // Machamp
  76,            // Golem
  94,            // Gengar
  95,            // Onix
  123,           // Scyther
  130,           // Gyarados
  131,           // Lapras
  133, 134, 135, 136, // Eevee + Eeveelutions
  143,           // Snorlax
  144, 145, 146, // Legendary Birds
  149,           // Dragonite
  150, 151,      // Mewtwo, Mew
];

const TARGET_ANIMS = ['Walk', 'Idle', 'Attack', 'Charge', 'Shoot', 'Hurt', 'Hop', 'Faint'];

function pad4(n) {
  return String(n).padStart(4, '0');
}

async function fetchBuffer(url) {
  const res = await fetch(url);
  if (!res.ok) return null;
  return Buffer.from(await res.arrayBuffer());
}

function parseAvailableAnims(xml) {
  const avail = new Set();
  const blocks = xml.match(/<Anim>[\s\S]*?<\/Anim>/g) ?? [];
  for (const block of blocks) {
    const nameMatch = block.match(/<Name>([^<]+)<\/Name>/);
    const copyMatch = block.match(/<CopyOf>([^<]+)<\/CopyOf>/);
    if (nameMatch && !copyMatch) {
      avail.add(nameMatch[1].trim());
    }
  }
  return avail;
}

async function fetchPokemon(dex) {
  const dex4 = pad4(dex);
  const dir = path.join(OUT_DIR, dex4);
  await fs.mkdir(dir, { recursive: true });

  const xmlUrl = `${RAW_BASE}/${dex4}/AnimData.xml`;
  const xmlBuf = await fetchBuffer(xmlUrl);
  if (!xmlBuf) {
    console.warn(`[skip] #${dex4}: no AnimData.xml`);
    return;
  }
  await fs.writeFile(path.join(dir, 'AnimData.xml'), xmlBuf);
  const xmlText = xmlBuf.toString('utf8');
  const avail = parseAvailableAnims(xmlText);

  const toFetch = TARGET_ANIMS.filter((a) => avail.has(a));
  // Also ensure any CopyOf targets for our desired anims are downloaded
  for (const block of xmlText.match(/<Anim>[\s\S]*?<\/Anim>/g) ?? []) {
    const name = block.match(/<Name>([^<]+)<\/Name>/)?.[1]?.trim();
    const copyOf = block.match(/<CopyOf>([^<]+)<\/CopyOf>/)?.[1]?.trim();
    if (name && copyOf && TARGET_ANIMS.includes(name) && avail.has(copyOf) && !toFetch.includes(copyOf)) {
      toFetch.push(copyOf);
    }
  }

  let saved = 0;
  await Promise.all(
    toFetch.map(async (anim) => {
      const file = `${anim}-Anim.png`;
      const buf = await fetchBuffer(`${RAW_BASE}/${dex4}/${file}`);
      if (buf) {
        await fs.writeFile(path.join(dir, file), buf);
        saved++;
      }
    }),
  );
  console.log(`[ok] #${dex4}: AnimData.xml + ${saved} anim sheets (${toFetch.join(', ')})`);
}

async function main() {
  await fs.mkdir(OUT_DIR, { recursive: true });
  const concurrency = 6;
  for (let i = 0; i < CORE_DEX.length; i += concurrency) {
    const chunk = CORE_DEX.slice(i, i + concurrency);
    await Promise.all(chunk.map(fetchPokemon));
  }
  console.log('Done fetching core PMDCollab animated sprites!');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
