# PokemonBattle

A GBA-inspired **Pokémon FireRed** fan remake featuring a real-time **Action RPG combat system** (inspired by *Dragon Ball Z: The Legacy of Goku II / Buu's Fury*).

Pokémon move freely in 2D space, land close-range attacks to build MP, and burn MP to cast ranged projectiles, beams, dashes, and AoE moves with full Gen 3 type effectiveness.

## Controls

| Key | Action |
| :--- | :--- |
| `WASD` / `Arrow Keys` | Move Pokémon |
| `Space` / `Left Shift` | Dash / Dodge (brief invulnerability frames) |
| `J` / `Z` | Basic Melee Attack (`0 MP`, restores `+12 MP` on hit) |
| `1` `2` `3` `4` | Cast Equipped Pokémon Moves (burns MP) |
| `Q` / `E` | Switch Active Party Pokémon |
| `C` | Throw Poké Ball (wild encounters only) |
| `Enter` | Advance to next battle / Retry |

## Running Locally

```bash
npm install
npm run dev
```

## Generating Sound Effects with ElevenLabs

The game includes a built-in retro GBA Web Audio synthesizer so sound works immediately, and it automatically loads MP3s from `public/audio/<sfxId>.mp3` if present.

To generate custom sound effects using your ElevenLabs account:

```bash
ELEVENLABS_API_KEY=your_api_key_here npm run generate:sfx
```

This reads `assets/audio/sfx-manifest.json` and writes MP3 files directly into `public/audio/`.

## Roadmap

- [x] **Milestone 1:** Real-time Action RPG Battle Prototype (MP system, 5 move archetypes, type chart, party switching, catching, Route 1 → Pewter Gym gauntlet)
- [ ] **Milestone 2:** FireRed-style Overworld (Pallet Town, Route 1, Viridian City) with tall grass encounters, NPCs, Pokémon Center healing, and arena transitions
- [ ] **Milestone 3:** External 4-directional pixel-art sprite sheet loader & Tiled map integration
- [ ] **Milestone 4:** Save/Load system, XP/Leveling/Evolution, and Kanto story progression

## Credits

- Animated 8-directional Pokémon sprite sheets (`Walk`, `Idle`, `Attack`, `Charge`, `Shoot`, `Hurt`, `Hop`, `Faint`) are sourced from [PMDCollab / SpriteCollab](https://sprites.pmdcollab.org/) community artists (CC BY-NC 4.0). Run `node scripts/fetch-pmd-sprites.mjs` to refresh the bundled core sprite packs.
- Power attack, beam, aura, slash, and explosion pixel-art VFX sprite sheets (`public/vfx/`) are exported from [patch-gg/pixelfx](https://github.com/patch-gg/pixelfx) (MIT License).
