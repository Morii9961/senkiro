import {
  builtinCityPacks,
  type CityPackConfig,
  parseCityPackConfig,
  tileIndexForJprcs,
} from '@senkiro/city-3d-core';
import { describe, expect, it } from 'vitest';
import { type CompileContext, createCompileContext } from '../src/compiler/context.ts';
import { MemoryFetcher } from '../src/compiler/sources/fetcher.ts';
import { selectPackTiles } from '../src/compiler/tile-selection.ts';

const contextFor = (config: CityPackConfig): CompileContext =>
  createCompileContext(config, new MemoryFetcher());

describe.each(builtinCityPacks().map((c) => [c.cityId, c] as const))('%s', (_id, config) => {
  const ctx = contextFor(config);
  const keys = (buffer?: number): Set<string> =>
    new Set(
      selectPackTiles(
        ctx,
        buffer === undefined ? { kind: 'corridor' } : { kind: 'corridor', bufferOverrideM: buffer },
      ).map((t) => `${t.tx}_${t.ty}`),
    );

  it('nests narrower corridors inside wider ones inside the bbox', () => {
    const bbox = new Set(selectPackTiles(ctx, { kind: 'bbox' }).map((t) => `${t.tx}_${t.ty}`));
    const [narrow, full] = [keys(150), keys()];
    expect(narrow.size).toBeGreaterThan(0);
    expect(narrow.size).toBeLessThan(full.size);
    expect([...narrow].filter((k) => !full.has(k))).toEqual([]);
    expect([...full].filter((k) => !bbox.has(k))).toEqual([]);
  });

  it('covers every station anchor of its corridors, in a stable order', () => {
    const selected = keys(150);
    for (const corridor of config.railCorridors) {
      for (const id of corridor.anchorSequence) {
        const a = config.stationHeroAnchors.find((s) => s.anchorId === id);
        const p = ctx.frame.lonLatToJprcs(a?.lonLat[0] as number, a?.lonLat[1] as number);
        const t = tileIndexForJprcs(p.easting, p.northing);
        expect(selected.has(`${t.tx}_${t.ty}`)).toBe(true);
      }
    }
    const tiles = selectPackTiles(ctx, { kind: 'corridor' });
    expect(selectPackTiles(ctx, { kind: 'tiles', tiles: [...tiles].reverse() })).toEqual(tiles);
  });
});

it('refuses a corridor scope that would select nothing', () => {
  const [config] = builtinCityPacks() as [CityPackConfig];
  const bare = parseCityPackConfig({ ...config, railCorridors: [], hubs: [] });
  expect(() => selectPackTiles(contextFor(bare), { kind: 'corridor' })).toThrow(
    /use the bbox scope/,
  );
  expect(() => selectPackTiles(contextFor(bare), { kind: 'tiles', tiles: [] })).toThrow();
});
