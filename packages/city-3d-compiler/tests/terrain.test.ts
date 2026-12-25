import {
  constantGeoidSampler,
  decodeTerrainGrid,
  encodeTerrainGrid,
  GeoidDoubleSubtractionError,
  getBuiltinCityPack,
  type TerrainGridData,
  VerticalDatumError,
} from '@senkiro/city-3d-core';
import { beforeAll, describe, expect, it } from 'vitest';
import { createCompileContext } from '../src/compiler/context.ts';
import { DatasetHeightGuard } from '../src/compiler/height-policy.ts';
import { MemoryFetcher } from '../src/compiler/sources/fetcher.ts';
import {
  mesh3Bounds,
  mesh3Code,
  mesh3CodesCovering,
  xyzTileUrl,
} from '../src/compiler/sources/geo-grids.ts';
import { decodePngRgb, encodePngRgb, PngFormatError } from '../src/compiler/sources/png.ts';
import { decodeGsiElevation, TerrainCompiler } from '../src/compiler/terrain-compiler.ts';
import { buildTerrainMesh } from '../src/terrain-mesh.ts';
import { createSyntheticCity } from './fixtures/synthetic-city.ts';

const config = getBuiltinCityPack('osaka-umeda-loop');
const city = createSyntheticCity(config);
const ctx = createCompileContext(config, city.fetcher);
const guard = new DatasetHeightGuard();
const terrain = new TerrainCompiler(ctx, guard);

beforeAll(async () => {
  await terrain.prepare(city.tiles);
});

const at = (g: TerrainGridData, e: number, n: number): number =>
  g.heights[
    ((n - g.originNorthing) / g.spacingM) * g.cols + (e - g.originEasting) / g.spacingM
  ] as number;

describe('source grids and codecs', () => {
  it('computes JIS X 0410 third-level meshes', () => {
    // Published example of the standard mesh system: 35.6812 N, 139.7671 E lies in 53394611.
    expect(mesh3Code(139.7671, 35.6812)).toBe('53394611');
    const b = mesh3Bounds('53394611');
    expect(b.west).toBeCloseTo(139.7625, 9);
    expect(b.south).toBeCloseTo(35.675, 9);
    expect(
      mesh3CodesCovering({ west: 139.763, east: 139.776, south: 35.676, north: 35.684 }),
    ).toEqual(['53394611', '53394612', '53394621', '53394622']);
  });

  it('decodes GSI elevation pixels: zero, negative, 0.01 m steps and no-data', () => {
    expect(decodeGsiElevation(0, 0, 0)).toBe(0);
    expect(decodeGsiElevation(0, 0x0f, 0xa0)).toBeCloseTo(40, 9);
    expect(decodeGsiElevation(0xff, 0xff, 0x9c)).toBeCloseTo(-1, 9);
    expect(decodeGsiElevation(0x80, 0, 0)).toBeNaN();
  });

  it('round-trips PNG and rejects a corrupted chunk', () => {
    const rgb = Uint8Array.from({ length: 5 * 4 * 3 }, (_, i) => (i * 37) % 256);
    const png = encodePngRgb(5, 4, rgb);
    expect(decodePngRgb(png)).toEqual({ width: 5, height: 4, rgb });
    const broken = png.slice();
    broken[45] = (broken[45] as number) ^ 0xff;
    expect(() => decodePngRgb(broken)).toThrow(PngFormatError);
  });
});

describe('5 m absolute lattice', () => {
  it('shares bit-identical samples along every tile edge', () => {
    const [sw, se, nw] = city.tiles.map((t) => terrain.compileTile(t).grid) as [
      TerrainGridData,
      TerrainGridData,
      TerrainGridData,
    ];
    let compared = 0;
    for (const other of [se, nw]) {
      for (const g of [sw, other]) {
        expect(Math.abs(g.originEasting % 5)).toBe(0);
        expect(Math.abs(g.originNorthing % 5)).toBe(0);
        expect(g.spacingM).toBe(5);
      }
      const e0 = Math.max(sw.originEasting, other.originEasting);
      const e1 = Math.min(
        sw.originEasting + (sw.cols - 1) * 5,
        other.originEasting + (other.cols - 1) * 5,
      );
      const n0 = Math.max(sw.originNorthing, other.originNorthing);
      const n1 = Math.min(
        sw.originNorthing + (sw.rows - 1) * 5,
        other.originNorthing + (other.rows - 1) * 5,
      );
      for (let n = n0; n <= n1; n += 5) {
        for (let e = e0; e <= e1; e += 5) {
          expect(Object.is(at(sw, e, n), at(other, e, n))).toBe(true);
          compared += 1;
        }
      }
    }
    expect(compared).toBeGreaterThan(100);
  });

  it('renders neighbours that meet in bit-identical edge vertices and never overlap', () => {
    const tiles = city.tiles.slice(0, 2);
    const [a, b] = tiles.map((t) => buildTerrainMesh(terrain.compileTile(t).grid, t)) as [
      ReturnType<typeof buildTerrainMesh>,
      ReturnType<typeof buildTerrainMesh>,
    ];
    const edge = (mesh: typeof a, east: number): Map<number, number> => {
      const out = new Map<number, number>();
      for (let i = 0; i < mesh.positions.length; i += 3) {
        if (mesh.positions[i] === east) {
          out.set(mesh.positions[i + 1] as number, mesh.positions[i + 2] as number);
        }
      }
      return out;
    };
    expect(edge(a, 256).size).toBeGreaterThan(50);
    expect(edge(a, 256)).toEqual(edge(b, 0));
    for (const mesh of [a, b]) {
      let area = 0;
      for (let i = 0; i < mesh.indices.length; i += 3) {
        const [p, q, r] = [0, 1, 2].map((k) => (mesh.indices[i + k] as number) * 3) as [
          number,
          number,
          number,
        ];
        const v = mesh.positions;
        area +=
          (((v[q] as number) - (v[p] as number)) * ((v[r + 1] as number) - (v[p + 1] as number)) -
            ((v[q + 1] as number) - (v[p + 1] as number)) * ((v[r] as number) - (v[p] as number))) /
          2;
      }
      expect(area).toBeCloseTo(256 * 256, 1);
    }
  });

  it('reproduces the source surface and survives the SENK3D round trip', () => {
    const t = city.tiles[0] as (typeof city.tiles)[number];
    const grid = terrain.compileTile(t).grid;
    let worst = 0;
    for (let r = 0; r < grid.rows; r += 1) {
      for (let c = 0; c < grid.cols; c += 1) {
        const truth = city.groundAt(grid.originEasting + c * 5, grid.originNorthing + r * 5);
        worst = Math.max(worst, Math.abs((grid.heights[r * grid.cols + c] as number) - truth));
      }
    }
    // Any second geoid subtraction would show up as a ~37 m offset.
    expect(worst).toBeLessThan(0.05);
    expect(decodeTerrainGrid(encodeTerrainGrid(grid)).heights).toEqual(grid.heights);
  });

  it('fills no-data cells of the first product from the second one only', () => {
    const t = city.tiles[3] as (typeof city.tiles)[number];
    const { stats } = terrain.compileTile(t);
    expect(stats.noData).toBe(0);
    expect(stats.bySource['gsi-dem10b-png']).toBeGreaterThan(10);
    expect(stats.bySource['gsi-dem5a-png']).toBeGreaterThan(
      stats.bySource['gsi-dem10b-png'] as number,
    );
  });

  it('writes "no data" throughout, not a flat terrain, when no product covers a tile', async () => {
    const empty = new TerrainCompiler(
      createCompileContext(config, new MemoryFetcher()),
      new DatasetHeightGuard(),
    );
    const t = city.tiles[0] as (typeof city.tiles)[number];
    await empty.prepare([t]);
    const { grid, stats, attributionIds } = empty.compileTile(t);
    expect(stats).toMatchObject({ noData: stats.samples, minHeightM: null, maxHeightM: null });
    expect(attributionIds.length).toBeGreaterThan(0);
    const back = decodeTerrainGrid(encodeTerrainGrid(grid));
    expect(back.noDataCount).toBe(stats.samples);
    expect(back.heights.every(Number.isNaN)).toBe(true);
  });

  it('fails loudly on a damaged DEM tile', async () => {
    const fetcher = new MemoryFetcher();
    const src = config.gsiDemSources[0] as (typeof config.gsiDemSources)[number];
    for (const url of new Set(city.fetcher.requested)) {
      if (url.startsWith(src.tileUrlTemplate.split('{z}')[0] as string)) {
        fetcher.set(url, Uint8Array.of(1, 2, 3));
      }
    }
    expect(fetcher.has(xyzTileUrl(src.tileUrlTemplate, 0, 0, 0))).toBe(false);
    const broken = new TerrainCompiler(
      createCompileContext(config, fetcher),
      new DatasetHeightGuard(),
    );
    await expect(broken.prepare(city.tiles)).rejects.toThrow(PngFormatError);
  });
});

describe('vertical datum guard', () => {
  const geoid = constantGeoidSampler('TEST', 37);

  it('passes orthometric datasets through untouched', () => {
    const g = new DatasetHeightGuard();
    const heights = Float64Array.of(1.5, Number.NaN, 30);
    expect(g.passThrough('dem', 'gsi-dem', heights)).toBe(heights);
    expect([...heights]).toEqual([1.5, Number.NaN, 30]);
    expect(guard.entries().every((e) => e.treatment === 'orthometric-pass-through')).toBe(true);
  });

  it('throws on any geoid subtraction from PLATEAU CityGML or GSI DEM heights', () => {
    const g = new DatasetHeightGuard();
    for (const kind of ['gsi-dem', 'plateau-citygml'] as const) {
      const heights = Float64Array.of(30);
      expect(() => g.subtractGeoidOnce(kind, kind, heights, [139, 35], geoid)).toThrow(
        GeoidDoubleSubtractionError,
      );
      expect(heights[0]).toBe(30);
    }
  });

  it('converts an ellipsoidal dataset exactly once', () => {
    const g = new DatasetHeightGuard();
    const heights = Float64Array.of(67);
    expect(() => g.passThrough('t', 'plateau-3dtiles', heights)).toThrow(VerticalDatumError);
    expect(() => g.subtractGeoidOnce('t', 'plateau-3dtiles', heights, [139, 35], null)).toThrow(
      /no geoid sampler/,
    );
    g.subtractGeoidOnce('t', 'plateau-3dtiles', heights, [139, 35], geoid);
    expect(heights[0]).toBe(30);
    expect(() => g.subtractGeoidOnce('t', 'plateau-3dtiles', heights, [139, 35], geoid)).toThrow(
      GeoidDoubleSubtractionError,
    );
    expect(heights[0]).toBe(30);
  });
});
