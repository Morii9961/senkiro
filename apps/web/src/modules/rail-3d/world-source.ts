/** What a 3D world is built from: one city pack, its rail alignment and the static files. */

import TileWorker from '@senkiro/city-3d-compiler/worker?worker';
import { type CityPackConfig, getBuiltinCityPack } from '@senkiro/city-3d-core';
import {
  parseRailAlignment,
  type RailAlignment,
  WorldRuntimeError,
  type WorldRuntimeOptions,
} from '@senkiro/world-3d-runtime';
import { TOKYO_CORE_SANDBOX_CORRIDOR_ID } from '../../features/rail-3d/coverage-ids.ts';
import type { WorldCorridor } from '../../features/rail-3d/world-corridors.ts';
import { cityPackUrl, packModelsUrl } from './pack-url.ts';

const ALIGNMENTS: Readonly<Record<string, () => Promise<{ readonly default: unknown }>>> = {
  [TOKYO_CORE_SANDBOX_CORRIDOR_ID]: () =>
    import('@senkiro/world-3d-runtime/rail-alignments/tokyo-yamanote-west.json'),
  'yokohama-minatomirai': () =>
    import('@senkiro/world-3d-runtime/rail-alignments/yokohama-minatomirai.json'),
  'osaka-loop-line': () => import('@senkiro/world-3d-runtime/rail-alignments/osaka-loop-line.json'),
  'osaka-umeda-loop': () =>
    import('@senkiro/world-3d-runtime/rail-alignments/osaka-umeda-loop.json'),
  'osaka-namba': () => import('@senkiro/world-3d-runtime/rail-alignments/osaka-namba.json'),
  'kyoto-station-shijo': () =>
    import('@senkiro/world-3d-runtime/rail-alignments/kyoto-station-shijo.json'),
  'kyoto-hankyu-karasuma': () =>
    import('@senkiro/world-3d-runtime/rail-alignments/kyoto-hankyu-karasuma.json'),
  'nagoya-meieki-sakae': () =>
    import('@senkiro/world-3d-runtime/rail-alignments/nagoya-meieki-sakae.json'),
  'sapporo-chuo': () => import('@senkiro/world-3d-runtime/rail-alignments/sapporo-chuo.json'),
};

const siteRoot = () => `${import.meta.env.BASE_URL}world-3d`;
const packsBase = (): string | undefined =>
  import.meta.env.VITE_SENKIRO_PACKS_BASE_URL || import.meta.env.VITE_SENKIRO_PACK_BASE_URL;
const packUrlOf = (cityId: string) =>
  cityPackUrl(cityId, siteRoot(), window.location.href, packsBase());

/** Whether the tiles of a corridor's city can be read here; a page in their place does not count. */
export async function packInstalled({ cityId }: Pick<WorldCorridor, 'cityId'>): Promise<boolean> {
  try {
    const { ok, headers } = await fetch(`${packUrlOf(cityId)}/pack-manifest.json`, {
      method: 'HEAD',
    });
    return ok && !(headers.get('content-type') ?? '').includes('text/html');
  } catch {
    return false;
  }
}

export interface WorldSource {
  readonly config: CityPackConfig;
  readonly alignment: RailAlignment;
  readonly options: Pick<
    WorldRuntimeOptions,
    'config' | 'packUrl' | 'alignment' | 'assets' | 'createWorker'
  >;
}

/** Everything but the tiles themselves; throws at once when their pack is not there. */
export async function loadWorldSource(
  world: WorldCorridor,
  outerLoop = false,
): Promise<WorldSource> {
  const load = ALIGNMENTS[world.corridor];
  if (!load) {
    throw new WorldRuntimeError('ALIGNMENT_INVALID', `No alignment for ${world.corridor}.`);
  }
  const packUrl = packUrlOf(world.cityId);
  const [doc, installed] = await Promise.all([load(), packInstalled(world)]);
  if (!installed) {
    throw new WorldRuntimeError('ASSET_MISSING', `No city pack at ${packUrl}`, packUrl);
  }
  const config = getBuiltinCityPack(world.cityId);
  const parsed = parseRailAlignment(doc.default, config);
  // The first track carries the train. Never mutate the cached JSON on a return visit.
  const alignment =
    outerLoop && parsed.tracks[1]?.trackId === 'osaka-loop-outer'
      ? { ...parsed, tracks: [...parsed.tracks].reverse() }
      : parsed;
  const page = window.location.href;
  const url = (path: string) => new URL(`${siteRoot()}/${path}`, page).href;
  return {
    config,
    alignment,
    options: {
      config,
      packUrl,
      alignment,
      assets: {
        pbr: url('materials'),
        models: url('models'),
        packs: packModelsUrl(siteRoot(), page, packsBase()),
        draco: url('draco/'),
      },
      createWorker: () => new TileWorker(),
    },
  };
}
