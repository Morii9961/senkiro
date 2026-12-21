/**
 * The three reference city packs shipped with the core. They are plain JSON configuration; the
 * engine never branches on their ids. Adding a city means adding a JSON file here (or loading one
 * at runtime through `parseCityPackConfig`), not changing code.
 */

import { type CityPackConfig, parseCityPackConfig } from './city-pack-config.ts';
import osakaUmedaLoop from './city-packs/osaka-umeda-loop.json' with { type: 'json' };
import sapporoChuo from './city-packs/sapporo-chuo.json' with { type: 'json' };
import tokyoYamanoteWest from './city-packs/tokyo-yamanote-west.json' with { type: 'json' };

const RAW_BUILTIN_CITY_PACKS: readonly unknown[] = [tokyoYamanoteWest, osakaUmedaLoop, sapporoChuo];

let parsed: readonly CityPackConfig[] | null = null;

/** Validated built-in packs, parsed lazily on first use. */
export function builtinCityPacks(): readonly CityPackConfig[] {
  parsed ??= RAW_BUILTIN_CITY_PACKS.map((raw) => parseCityPackConfig(raw));
  return parsed;
}

export function getBuiltinCityPack(cityId: string): CityPackConfig {
  const found = builtinCityPacks().find((pack) => pack.cityId === cityId);
  if (!found) {
    const known = builtinCityPacks()
      .map((pack) => pack.cityId)
      .join(', ');
    throw new Error(`No built-in city pack ${cityId}; known packs: ${known}.`);
  }
  return found;
}
