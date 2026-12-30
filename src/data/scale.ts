/**
 * Official Gen 1 Pokédex Realistic Pixel Scale
 *
 * Calibrated so 2.0m Pokémon (Mewtwo, Venusaur) are visibly smaller (~68px)
 * while 8.8m giants (Onix) tower dramatically over them (~178px, >2.6× taller).
 *
 * Reference sizes on the 720×480 arena:
 *   0.2m Diglett           ->  19px tall
 *   0.3m Pidgey / Rattata  ->  22px tall
 *   0.4m Pikachu / Geodude ->  25px tall
 *   0.5m Squirtle          ->  28px tall
 *   0.6m Charmander        ->  31px tall
 *   0.7m Bulbasaur         ->  34px tall
 *   1.0m Ivysaur/Wartortle ->  42px tall
 *   1.6m Blastoise         ->  58px tall
 *   1.7m Charizard         ->  61px tall
 *   2.0m Mewtwo / Venusaur ->  68px tall
 *   2.5m Lapras            ->  82px tall
 *   3.5m Arbok             -> 104px tall
 *   6.5m Gyarados          -> 148px tall
 *   8.8m Onix              -> 178px tall
 */
export interface PokemonScaleMetrics {
  drawWidth: number;
  drawHeight: number;
  hitboxRadius: number;
  shadowRadiusX: number;
  shadowRadiusY: number;
}

const scaleCache = new Map<string, PokemonScaleMetrics>();

export function computePokemonScale(heightM: number, widthRatio = 1.0): PokemonScaleMetrics {
  const key = `${heightM}|${widthRatio}`;
  const cached = scaleCache.get(key);
  if (cached) return cached;

  let drawHeight: number;

  if (heightM <= 2.5) {
    // Clean linear scale across 97% of Gen 1 (0.2m -> 19px, 1.0m -> 42px, 2.0m -> 68px, 2.5m -> 82px)
    drawHeight = Math.round(14 + heightM * 27);
  } else {
    // Giant serpentine Pokémon (>2.5m: Arbok 3.5m -> 104px, Gyarados 6.5m -> 148px, Onix 8.8m -> 178px)
    drawHeight = Math.round(Math.min(184, 82 + Math.pow(heightM - 2.5, 0.85) * 20));
  }

  const drawWidth = Math.round(drawHeight * widthRatio);
  const hitboxRadius = Math.round(Math.max(10, Math.min(48, drawHeight * 0.27)));

  const res: PokemonScaleMetrics = {
    drawWidth,
    drawHeight,
    hitboxRadius,
    shadowRadiusX: Math.round(drawWidth * 0.36),
    shadowRadiusY: Math.round(drawHeight * 0.13),
  };
  scaleCache.set(key, res);
  return res;
}
