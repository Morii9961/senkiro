/** What the V3 world is built from: one city pack, its rail alignment and the static files. */

import TileWorker from '@senkiro/city-3d-compiler/worker?worker';
import { getBuiltinCityPack } from '@senkiro/city-3d-core';
import { parseRailAlignment, type WorldRuntimeOptions } from '@senkiro/world-3d-runtime';
import alignmentJson from '@senkiro/world-3d-runtime/rail-alignments/tokyo-yamanote-west.json';
import { cityPackUrl } from './pack-url.ts';

export const WORLD_CITY = getBuiltinCityPack('tokyo-yamanote-west');
/** The only hub of this city with an in-station 3D view. */
export const EXPLORER_HUB_ID = 'shinjuku';

export function worldSource(): Pick<
  WorldRuntimeOptions,
  'config' | 'packUrl' | 'alignment' | 'assets' | 'createWorker'
> {
  const root = `${import.meta.env.BASE_URL}world-3d`;
  const url = (path: string) => new URL(`${root}/${path}`, window.location.href).href;
  return {
    config: WORLD_CITY,
    packUrl: cityPackUrl(
      WORLD_CITY.cityId,
      root,
      window.location.href,
      import.meta.env.VITE_SENKIRO_PACK_BASE_URL,
    ),
    alignment: parseRailAlignment(alignmentJson, WORLD_CITY),
    assets: { pbr: url('materials'), models: url('models'), draco: url('draco/') },
    createWorker: () => new TileWorker(),
  };
}
