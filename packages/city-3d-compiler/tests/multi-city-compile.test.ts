import {
  decodeGiProbeVolume,
  decodeSenK3dContainer,
  decodeTerrainGrid,
  getBuiltinCityPack,
  SENK3D_KIND,
  STREET_INSTANCE_KIND,
} from '@senkiro/city-3d-core';
import jpeg from 'jpeg-js';
import { beforeAll, describe, expect, it } from 'vitest';
import { compileCityPack, MemoryPackWriter } from '../src/compiler/pack-compiler.ts';
import { decodeCompiledCityTile } from '../src/pack-format.ts';
import { PACK_MANIFEST_FILE, type PackManifest } from '../src/pack-manifest.ts';
import { verifyPack } from '../src/pack-verify.ts';
import { type CompiledSyntheticPack, compileSyntheticPack } from './fixtures/compiled-pack.ts';
import { createSyntheticCity } from './fixtures/synthetic-city.ts';

const CITIES = [
  { cityId: 'tokyo-yamanote-west', epsg: 6677 },
  { cityId: 'osaka-umeda-loop', epsg: 6674 },
  { cityId: 'sapporo-chuo', epsg: 6680 },
] as const;

const compiled = new Map<string, CompiledSyntheticPack>();

beforeAll(async () => {
  for (const { cityId } of CITIES) {
    compiled.set(cityId, await compileSyntheticPack(cityId));
  }
}, 240_000);

describe.each(CITIES)('dry-run compile of $cityId (EPSG:$epsg)', ({ cityId, epsg }) => {
  const get = (): CompiledSyntheticPack => compiled.get(cityId) as CompiledSyntheticPack;

  it('writes a manifest for the configured zone with every tile', () => {
    const { manifest, city, writer } = get();
    expect(manifest.cityId).toBe(cityId);
    expect(manifest.epsg).toBe(epsg);
    expect(manifest.tiles.map((t) => `${t.tx}_${t.ty}`).sort()).toEqual(
      city.tiles.map((t) => `${t.tx}_${t.ty}`).sort(),
    );
    expect(writer.files.has(PACK_MANIFEST_FILE)).toBe(true);
    for (const t of manifest.tiles) {
      expect(t.key.startsWith(`${epsg}/`)).toBe(true);
    }
  });

  it('passes decodeSenK3dContainer() and the typed decoders on every binary', () => {
    const { manifest, writer } = get();
    for (const t of manifest.tiles) {
      const mesh = writer.files.get(t.files.mesh.path) as Uint8Array;
      const terrain = writer.files.get(t.files.terrain.path) as Uint8Array;
      const gi = writer.files.get(t.files.giProbes.path) as Uint8Array;
      expect(decodeSenK3dContainer(mesh, SENK3D_KIND.CITY_TILE).header.epsg).toBe(epsg);
      expect(decodeSenK3dContainer(terrain, SENK3D_KIND.TERRAIN_GRID).header.tile).toEqual({
        tx: t.tx,
        ty: t.ty,
      });
      expect(decodeSenK3dContainer(gi, SENK3D_KIND.GI_PROBE_VOLUME).header.kind).toBe(3);
      const tile = decodeCompiledCityTile(mesh);
      expect(tile.meta.cityId).toBe(cityId);
      expect(tile.meta.attributionIds.length).toBeGreaterThan(0);
      expect(decodeTerrainGrid(terrain).spacingM).toBe(5);
      expect(decodeGiProbeVolume(gi).dims[0]).toBe(9);
    }
  });

  it('verifies the whole pack (CRC-32, sizes, seams)', async () => {
    const { writer } = get();
    const report = await verifyPack(async (path) => {
      const bytes = writer.files.get(path);
      if (!bytes) {
        throw new Error(`missing ${path}`);
      }
      return bytes;
    });
    expect(report.filesChecked).toBe(16);
    expect(report.seamsChecked).toBe(4);
    expect(report.maxSeamDifferenceM).toBe(0);
  });

  it('compiles PLATEAU buildings with gml:id, heights, facade classes and skirts', () => {
    const { manifest, writer, city } = get();
    const records = manifest.tiles.flatMap((t) => {
      const tile = decodeCompiledCityTile(writer.files.get(t.files.mesh.path) as Uint8Array);
      return tile.buildings?.records ?? [];
    });
    expect(records.map((r) => r.gmlId).sort()).toEqual([...city.buildingIds].sort());
    for (const r of records) {
      expect(r.measuredHeightM).toBeGreaterThan(0);
      expect(r.groundTpM).not.toBeNull();
      expect(r.facadeClass).toBeGreaterThanOrEqual(1);
      expect(r.facadeClass).toBeLessThanOrEqual(7);
      expect(r.roofClass).toBe(6);
    }
    const skirts = manifest.tiles.reduce((n, t) => n + t.stats.skirtQuads, 0);
    expect(skirts).toBeGreaterThan(0);
  });

  it('drapes the street scene and places instances on the ground', () => {
    const { manifest, writer } = get();
    const totals = manifest.tiles.reduce(
      (acc, t) => {
        acc.road += t.stats.roadTriangles;
        acc.walk += t.stats.sidewalkTriangles;
        acc.xwalk += t.stats.crosswalkTriangles;
        acc.curb += t.stats.curbTriangles;
        acc.rail += t.stats.railTriangles;
        acc.water += t.stats.waterTriangles;
        return acc;
      },
      { road: 0, walk: 0, xwalk: 0, curb: 0, rail: 0, water: 0 },
    );
    for (const v of Object.values(totals)) {
      expect(v).toBeGreaterThan(0);
    }
    const kinds = new Set<number>();
    for (const t of manifest.tiles) {
      const tile = decodeCompiledCityTile(writer.files.get(t.files.mesh.path) as Uint8Array);
      for (const k of tile.instances?.kind ?? []) {
        kinds.add(k);
      }
    }
    expect(kinds).toEqual(
      new Set([
        STREET_INSTANCE_KIND.STREETLIGHT,
        STREET_INSTANCE_KIND.TREE,
        STREET_INSTANCE_KIND.STREET_FURNITURE,
      ]),
    );
  });

  it('fills DEM5A gaps from DEM10B and records both sources', () => {
    const { manifest } = get();
    const bySource = manifest.tiles.reduce<Record<string, number>>((acc, t) => {
      for (const [k, v] of Object.entries(t.stats.terrainSamplesBySource)) {
        acc[k] = (acc[k] ?? 0) + v;
      }
      return acc;
    }, {});
    expect(bySource['gsi-dem5a-png']).toBeGreaterThan(1000);
    expect(bySource['gsi-dem10b-png']).toBeGreaterThan(0);
    expect(manifest.heightLedger.every((e) => e.treatment === 'orthometric-pass-through')).toBe(
      true,
    );
    // No geoid was used, so none may be credited.
    const { config } = get();
    const credited = manifest.attributions.map((a) => a.id);
    expect(credited).not.toContain(config.verticalDatum.geoidAttributionId);
    expect(credited).toContain(config.gsiOrthoSource.attributionId);
  });

  it('bakes north-up aerial atlases', () => {
    const { manifest, writer } = get();
    const t = manifest.tiles[0] as PackManifest['tiles'][number];
    const img = jpeg.decode(writer.files.get(t.files.ortho.path) as Uint8Array, {
      useTArray: true,
    });
    expect(img.width).toBe(128);
    const top = img.data[(2 * 128 + 64) * 4] as number;
    const bottom = img.data[(125 * 128 + 64) * 4] as number;
    // Synthetic photos get redder toward the south: the top row must be the northern edge.
    expect(bottom).toBeGreaterThan(top);
  });

  it('bakes GI probes with sky visibility and valid probe masks', () => {
    const { manifest } = get();
    for (const t of manifest.tiles) {
      expect(t.stats.giValidProbes).toBeGreaterThan(0);
      expect(t.stats.giValidProbes).toBeLessThanOrEqual(t.stats.giProbes);
      expect(t.stats.giMeanSkyVisibility).toBeGreaterThan(0.2);
      expect(t.stats.giMeanSkyVisibility).toBeLessThan(1);
    }
  });
});

describe('tiles without any elevation', () => {
  const config = getBuiltinCityPack('yokohama-minatomirai');
  // Buildings stand on columns 0 and 2; column 1 is empty. The sea starts at column 1.
  const city = createSyntheticCity(
    config,
    [
      { dx: 0, dy: 0 },
      { dx: 2, dy: 0 },
    ],
    1,
  );
  const [land, built] = city.tiles as [(typeof city.tiles)[number], (typeof city.tiles)[number]];
  const water = { tx: land.tx + 1, ty: land.ty };
  const compile = async (tiles: readonly (typeof land)[], coastalWater = false) => {
    const writer = new MemoryPackWriter();
    const { manifest } = await compileCityPack({
      config,
      coastalWater,
      fetcher: city.fetcher,
      writer,
      scope: { kind: 'tiles', tiles: [...tiles] },
      generatedAt: '2026-12-25',
      ortho: { sizePx: 64, jpegQuality: 70 },
      gi: { horizontalSpacingM: 64, maxLayers: 4, minVerticalSpacingM: 8, raysPerDirection: 4 },
    });
    return { manifest, writer };
  };

  it('compiles open water as "no data" beside ordinary tiles', async () => {
    const { manifest, writer } = await compile([land, water]);
    const tile = manifest.tiles.find((t) => t.tx === water.tx) as PackManifest['tiles'][number];
    const grid = decodeTerrainGrid(writer.files.get(tile.files.terrain.path) as Uint8Array);
    expect(grid.noDataCount).toBe(grid.heights.length);
    expect(tile.stats).toMatchObject({ buildings: 0, giValidProbes: 0 });
    const report = await verifyPack(async (path) => writer.files.get(path) as Uint8Array);
    expect(report.seamsChecked).toBe(1);
  });

  it('adds a distinct water surface without filling DEM or invalid GI samples', async () => {
    const before = await compile([land, water]);
    const { manifest, writer } = await compile([land, water], true);
    const tile = manifest.tiles.find((t) => t.tx === water.tx) as PackManifest['tiles'][number];
    expect(tile.stats.waterTriangles).toBeGreaterThan(0);
    expect(tile.stats.drapeNoDataPieces).toBe(0);
    expect(tile.stats.giValidProbes).toBe(0);
    for (const file of [tile.files.terrain, tile.files.giProbes]) {
      expect(writer.files.get(file.path)).toEqual(before.writer.files.get(file.path));
    }
    const report = await verifyPack(async (path) => writer.files.get(path) as Uint8Array);
    expect(report.seamsChecked).toBe(1);
    await expect(compile([water], true)).rejects.toThrow(/any tile of the pack/);
  });

  it('refuses a tile that has buildings but no elevation, and a pack without any', async () => {
    await expect(compile([land, built])).rejects.toThrow(
      /no GSI DEM source.*under its 2 buildings/,
    );
    await expect(compile([water])).rejects.toThrow(/any tile of the pack/);
  });
});
