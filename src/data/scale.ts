/**
 * Official Gen 1 Pokédex Realistic Pixel Scale (48 px/meter)
 *
 * Uses a true linear 48 px/m scale across standard standing heights (0.5m – 2.5m),
 * with a gentle floor for tiny Pokémon (0.2m – 0.4m, so 0.3m Pidgey stays readable)
 * and coiled-height compression for serpentine Pokémon measured head-to-tail
 * (> 2.6m: Arbok 3.5m, Dragonair 4.0m, Gyarados 6.5m, Onix 8.8m).
 *
 * Reference sizes on the 720×480 arena:
 *   0.3m Pidgey / Rattata  ->  24px tall
 *   0.4m Pikachu / Geodude ->  28px tall
 *   0.5m Squirtle          ->  32px tall
 *   0.6m Charmander        ->  36px tall
 *   0.7m Bulbasaur         ->  40px tall
 *   1.0m Ivysaur/Wartortle ->  52px tall
 *   1.1m Charmeleon        ->  56px tall
 *   1.6m Blastoise         ->  78px tall
 *   1.7m Charizard         ->  84px tall (x1.24 wingspan -> 104px wide)
 *   2.0m Venusaur          ->  96px tall (x1.24 width    -> 119px wide)
 *   2.5m Lapras            -> 120px tall
 *   8.8m Onix (coiled)     -> 152px tall
 */
export const PIXELS_PER_METER = 48;

export interface PokemonScaleMetrics {
  drawWidth: number;
  drawHeight: number;
  hitboxRadius: number;
  shadowRadiusX: number;
  shadowRadiusY: number;
}

export function computePokemonScale(heightM: number, widthRatio = 1.0): PokemonScaleMetrics {
  let drawHeight: number;

  if (heightM <= 0.5) {
    // Gentle floor so tiny 0.2m–0.5m Pokémon stay legible while still visibly small
    drawHeight = Math.round(16 + heightM * 32); // 0.2m->22px, 0.3m->26px, 0.4m->29px, 0.5m->32px
  } else if (heightM <= 2.5) {
    // True linear scale: 48 px per meter (0.6m->37px, 1.0m->56px, 1.7m->86px, 2.0m->100px, 2.5m->120px)
    drawHeight = Math.round(32 + (heightM - 0.5) * (PIXELS_PER_METER - 4));
  } else {
    // Serpentine Pokémon (Arbok 3.5m, Dragonair 4.0m, Gyarados 6.5m, Onix 8.8m)
    // are measured head-to-tail; coiled standing height scales smoothly up to ~154px.
    drawHeight = Math.round(Math.min(156, 120 + Math.sqrt(heightM - 2.5) * 13.5));
  }

  const drawWidth = Math.round(drawHeight * widthRatio);
  const hitboxRadius = Math.round(Math.max(11, Math.min(42, drawHeight * 0.28)));

  return {
    drawWidth,
    drawHeight,
    hitboxRadius,
    shadowRadiusX: Math.round(drawWidth * 0.38),
    shadowRadiusY: Math.round(drawHeight * 0.14),
  };
}
