/** Compiles a small pack from the SYNTHETIC city fixtures (shared by several test files). */

import { type CityPackConfig, getBuiltinCityPack } from '@senkiro/city-3d-core';
import { compileCityPack, MemoryPackWriter } from '../../src/compiler/pack-compiler.ts';
import type { PackManifest } from '../../src/pack-manifest.ts';
import { createSyntheticCity, type SyntheticCity } from './synthetic-city.ts';

export interface CompiledSyntheticPack {
  readonly config: CityPackConfig;
  readonly city: SyntheticCity;
  readonly writer: MemoryPackWriter;
  readonly manifest: PackManifest;
}

export async function compileSyntheticPack(
  cityId: string,
  relTiles?: readonly { dx: number; dy: number }[],
): Promise<CompiledSyntheticPack> {
  const config = getBuiltinCityPack(cityId);
  const city = createSyntheticCity(config, relTiles);
  const writer = new MemoryPackWriter();
  const { manifest } = await compileCityPack({
    config,
    fetcher: city.fetcher,
    writer,
    scope: { kind: 'tiles', tiles: city.tiles },
    generatedAt: '2026-12-21',
    ortho: { sizePx: 128, jpegQuality: 70 },
    gi: { horizontalSpacingM: 32, maxLayers: 8, minVerticalSpacingM: 8, raysPerDirection: 12 },
  });
  return { config, city, writer, manifest };
}
