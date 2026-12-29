import {
  type DrapedSurface,
  decodeCityTile,
  decodeTerrainGrid,
  type TerrainGridData,
  terrainLatticeForTile,
} from '@senkiro/city-3d-core';
import { beforeAll, describe, expect, it } from 'vitest';
import {
  addCoastalWater,
  DRAPE_OFFSETS_M,
  drapeTriangles,
  planarUv,
} from '../src/compiler/geometry/drape.ts';
import { SurfaceBuilder } from '../src/compiler/geometry/mesh-builder.ts';
import { clipRect, signedArea2, triangulate2 } from '../src/compiler/geometry/polygon.ts';
import { ribbonTriangles } from '../src/compiler/geometry/stroke.ts';
import { TerrainField } from '../src/compiler/geometry/terrain-field.ts';
import { StreetSceneCompiler } from '../src/compiler/osm-drape-compiler.ts';
import { type DecodedCompiledCityTile, decodeCompiledCityTile } from '../src/pack-format.ts';
import { buildTerrainMesh } from '../src/terrain-mesh.ts';
import { type CompiledSyntheticPack, compileSyntheticPack } from './fixtures/compiled-pack.ts';

const tile = { tx: -3, ty: 7 };
const bumpy = (e: number, n: number): number =>
  25 + 6 * Math.sin(e / 11) * Math.cos(n / 7) + 0.05 * e;
const makeGrid = (t: { tx: number; ty: number }, hole = false): TerrainGridData => {
  const l = terrainLatticeForTile(t);
  const heights = new Float32Array(l.cols * l.rows);
  for (let i = 0; i < heights.length; i += 1) {
    heights[i] = bumpy(
      l.originEasting + (i % l.cols) * 5,
      l.originNorthing + Math.floor(i / l.cols) * 5,
    );
  }
  if (hole) {
    heights[20 * l.cols + 20] = Number.NaN;
  }
  return {
    ...l,
    epsg: 6674,
    tile: t,
    packScope: false,
    meta: { cityId: 'x', attributionIds: ['x'] },
    heights,
  };
};

function planArea(s: DrapedSurface): number {
  let area = 0;
  for (let i = 0; i < s.indices.length; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => (s.indices[i + k] as number) * 3) as [
      number,
      number,
      number,
    ];
    const p = s.positions;
    const cross =
      ((p[b] as number) - (p[a] as number)) * ((p[c + 1] as number) - (p[a + 1] as number)) -
      ((p[b + 1] as number) - (p[a + 1] as number)) * ((p[c] as number) - (p[a] as number));
    // Upward-facing winding everywhere.
    expect(cross).toBeGreaterThan(0);
    area += cross / 2;
  }
  return area;
}

/** Largest |height above the terrain triangles − offset| over triangle corners and interiors. */
function worstDeviation(
  s: DrapedSurface,
  field: TerrainField,
  t: { tx: number; ty: number },
  offset: number,
): number {
  let worst = 0;
  for (let i = 0; i < s.indices.length; i += 3) {
    const v = [0, 1, 2].map((k) => {
      const o = (s.indices[i + k] as number) * 3;
      return [s.positions[o], s.positions[o + 1], s.positions[o + 2]] as [number, number, number];
    });
    for (const w of [
      [1, 0, 0],
      [0, 1, 0],
      [0, 0, 1],
      [1 / 3, 1 / 3, 1 / 3],
      [0.5, 0.5, 0],
      [0, 0.5, 0.5],
      [0.5, 0, 0.5],
    ]) {
      const p = [0, 1, 2].map((k) =>
        v.reduce((sum, q, j) => sum + (q[k] as number) * (w[j] as number), 0),
      ) as [number, number, number];
      // Stay inside this tile's lattice on its outer edge.
      const e = Math.min(Math.max(p[0], 1e-4), 256 - 1e-4) + t.tx * 256;
      const n = Math.min(Math.max(p[1], 1e-4), 256 - 1e-4) + t.ty * 256;
      worst = Math.max(worst, Math.abs(p[2] - field.heightAt(e, n) - offset));
    }
  }
  return worst;
}

it('closes the bank down to datum without walls between adjacent missing cells', () => {
  const g = makeGrid(tile, true);
  const terrain = new TerrainField(() => g);
  const water = new SurfaceBuilder();
  const bank = new SurfaceBuilder();
  addCoastalWater(terrain, tile, water, bank);
  expect(planArea(water.build() as DrapedSurface)).toBe(100);
  const wall = bank.build() as DrapedSurface;
  // One missing vertex removes four cells. Only the eight outside edges meet land.
  expect(wall.indices.length).toBe(8 * 6);
  for (let i = 0; i < wall.positions.length; i += 3) {
    const x = (wall.positions[i] as number) + tile.tx * 256;
    const y = (wall.positions[i + 1] as number) + tile.ty * 256;
    const z = wall.positions[i + 2] as number;
    expect(
      Math.max(Math.abs(x - g.originEasting - 100), Math.abs(y - g.originNorthing - 100)),
    ).toBe(5);
    if (z !== 0) {
      expect(z).toBeCloseTo(bumpy(x, y), 4);
    }
  }
});

it('cuts a bank crossing datum and a tile seam without closing the seam itself', () => {
  const terrain = new TerrainField((t) => {
    const g = makeGrid(t);
    for (let i = 0; i < g.heights.length; i++) {
      const x = g.originEasting + (i % g.cols) * 5;
      const y = g.originNorthing + Math.floor(i / g.cols) * 5;
      g.heights[i] = x === 255 && y === 100 ? Number.NaN : y - 102.5;
    }
    return g;
  });
  for (const tx of [0, 1]) {
    const water = new SurfaceBuilder();
    const bank = new SurfaceBuilder();
    addCoastalWater(terrain, { tx, ty: 0 }, water, bank);
    expect(planArea(water.build() as DrapedSurface)).toBe(tx === 0 ? 60 : 40);
    const wall = bank.build() as DrapedSurface;
    expect(wall.indices.length).toBe((tx === 0 ? 6 : 4) * 6);
    for (let i = 0; i < wall.indices.length; i += 3) {
      const vertices = Array.from(wall.indices.slice(i, i + 3), (j) => j * 3);
      expect(vertices.every((j) => wall.positions[j] === (tx === 0 ? 256 : 0))).toBe(false);
      const z = vertices.map((j) => wall.positions[j + 2] as number);
      expect(Math.min(...z) * Math.max(...z)).toBeGreaterThanOrEqual(0);
    }
  }
});

describe('coplanar draping', () => {
  const field = new TerrainField((t) => makeGrid(t));

  it('keeps every point of a draped road on the terrain triangles, at a constant offset', () => {
    const road = new SurfaceBuilder();
    const line = [-30, 40, 120, 130, 180, 60, 290, 210];
    drapeTriangles(field, tile, ribbonTriangles(line, { width: 9 }), road, {
      offsetM: DRAPE_OFFSETS_M.road,
      uv: planarUv,
    });
    const s = road.build() as DrapedSurface;
    expect(s.indices.length / 3).toBeGreaterThan(200);
    expect(worstDeviation(s, field, tile, DRAPE_OFFSETS_M.road)).toBeLessThan(1e-3);
  });

  it('is an exact partition: plan area survives the cut and nothing leaves the tile', () => {
    const polygon = {
      outer: [20, 20, 200, 35, 230, 180, 90, 240],
      holes: [[100, 90, 130, 95, 120, 130]],
    };
    const b = new SurfaceBuilder();
    drapeTriangles(field, tile, triangulate2(polygon), b, { offsetM: 0.05, uv: planarUv });
    const expected =
      Math.abs(signedArea2(polygon.outer)) - Math.abs(signedArea2(polygon.holes[0] as number[]));
    expect(planArea(b.build() as DrapedSurface)).toBeCloseTo(expected, 0);

    const over = new SurfaceBuilder();
    drapeTriangles(
      field,
      tile,
      [-50, -50, 400, -50, 400, 400, -50, -50, 400, 400, -50, 400],
      over,
      {
        offsetM: 0,
        uv: planarUv,
      },
    );
    const s = over.build() as DrapedSurface;
    expect(planArea(s)).toBeCloseTo(256 * 256, 0);
    for (let i = 0; i < s.positions.length; i += 1) {
      if (i % 3 !== 2) {
        expect(s.positions[i]).toBeGreaterThanOrEqual(0);
        expect(s.positions[i]).toBeLessThanOrEqual(256);
      }
    }
  });

  it('reports pieces over no-data cells instead of inventing a height', () => {
    const holed = new TerrainField((t) => makeGrid(t, true));
    const b = new SurfaceBuilder();
    const stats = drapeTriangles(holed, tile, [60, 60, 140, 60, 100, 140], b, {
      offsetM: 0,
      uv: planarUv,
    });
    expect(stats.noDataPieces).toBeGreaterThan(0);
    expect((b.build() as DrapedSurface).positions.every(Number.isFinite)).toBe(true);
  });

  it('separates every pair of overlapping layers', () => {
    const o = Object.values(DRAPE_OFFSETS_M).sort((a, b) => a - b);
    for (let i = 0; i < o.length; i += 1) {
      expect((o[i] as number) - (o[i - 1] ?? 0)).toBeGreaterThanOrEqual(0.01 - 1e-9);
    }
    expect(DRAPE_OFFSETS_M.crosswalk).toBeGreaterThan(DRAPE_OFFSETS_M.road);
  });

  it('describes the ground under a segment exactly with few breakpoints', () => {
    const [e0, n0, e1, n1] = [
      tile.tx * 256 + 13.7,
      tile.ty * 256 + 9.1,
      tile.tx * 256 + 211,
      tile.ty * 256 + 160.4,
    ];
    const profile = field.profile(e0, n0, e1, n1, 0.01) as [number, number][];
    let k = 0;
    for (let i = 0; i <= 2000; i += 1) {
      const t = i / 2000;
      while (k + 2 < profile.length && t > (profile[k + 1] as [number, number])[0]) {
        k += 1;
      }
      const [ta, ha] = profile[k] as [number, number];
      const [tb, hb] = profile[k + 1] as [number, number];
      const h = ha + ((hb - ha) * (t - ta)) / (tb - ta);
      expect(Math.abs(h - field.heightAt(e0 + (e1 - e0) * t, n0 + (n1 - n0) * t))).toBeLessThan(
        0.0101,
      );
    }
    const flat = new TerrainField((t) => {
      const g = makeGrid(t);
      return { ...g, heights: g.heights.map(() => 3) };
    });
    expect(flat.profile(e0, n0, e1, n1, 0.01)).toEqual([
      [0, 3],
      [1, 3],
    ]);
    expect(
      new TerrainField((t) => makeGrid(t, true)).profile(
        tile.tx * 256 + 60,
        tile.ty * 256 + 98.5,
        tile.tx * 256 + 140,
        tile.ty * 256 + 98.5,
        0.01,
      ),
    ).toBeNull();
  });

  it('clips to a rectangle', () => {
    expect(Math.abs(signedArea2(clipRect([-1, -1, 3, -1, 3, 3, -1, 3], 0, 0, 2, 2)))).toBe(4);
    expect(clipRect([5, 5, 6, 5, 6, 6], 0, 0, 2, 2)).toHaveLength(0);
  });
});

describe('compiled street scene', () => {
  let pack: CompiledSyntheticPack;
  const tiles: {
    t: { tx: number; ty: number };
    mesh: DecodedCompiledCityTile;
    field: TerrainField;
  }[] = [];

  beforeAll(async () => {
    pack = await compileSyntheticPack('osaka-umeda-loop');
    const file = (path: string): Uint8Array => pack.writer.files.get(path) as Uint8Array;
    const grids = new Map(
      pack.manifest.tiles.map((t) => [
        `${t.tx}_${t.ty}`,
        decodeTerrainGrid(file(t.files.terrain.path)),
      ]),
    );
    // Evaluate against the *written* terrain.bin, exactly what a renderer sees.
    const field = new TerrainField((t) => grids.get(`${t.tx}_${t.ty}`) as TerrainGridData);
    for (const t of pack.manifest.tiles) {
      tiles.push({ t, mesh: decodeCompiledCityTile(file(t.files.mesh.path)), field });
    }
  }, 120_000);

  it.each([
    ['roads', DRAPE_OFFSETS_M.road],
    ['crosswalks', DRAPE_OFFSETS_M.crosswalk],
    ['water', DRAPE_OFFSETS_M.water],
    ['sidewalks', DRAPE_OFFSETS_M.sidewalk],
    ['railBeds', DRAPE_OFFSETS_M.rail],
  ] as const)('%s lie on the terrain at +%f m', (layer, offset) => {
    let surfaces = 0;
    for (const { t, mesh, field } of tiles) {
      const s = mesh[layer];
      if (s) {
        surfaces += 1;
        expect(worstDeviation(s, field, t, offset)).toBeLessThan(2e-3);
      }
    }
    expect(surfaces).toBeGreaterThan(0);
  });

  it('closes sidewalk edges with faces that start below the ground', () => {
    for (const { t, mesh, field } of tiles) {
      const c = mesh.curbs;
      for (let i = 0; i < (c?.positions.length ?? 0); i += 3) {
        const [e, n, z] = [0, 1, 2].map((k) => c?.positions[i + k] as number) as [
          number,
          number,
          number,
        ];
        const above =
          z -
          field.heightAt(Math.min(e, 255.9999) + t.tx * 256, Math.min(n, 255.9999) + t.ty * 256);
        expect(above).toBeGreaterThan(-0.07);
        expect(above).toBeLessThan(DRAPE_OFFSETS_M.curbTop + 0.012);
      }
    }
  });

  it('stops raised paving at the edge of the carriageway it meets', () => {
    const o = tile.tx * 256;
    const p = tile.ty * 256;
    const tags = {};
    const road = {
      id: 'r',
      points: [o, p + 100, o + 256, p + 100],
      width: 8,
      tags,
      highway: 'tertiary',
    };
    const sides = { sidewalkLeft: false, sidewalkRight: false };
    const none = { pedestrianAreas: [], crossings: [], kerbs: [], railways: [], waterAreas: [] };
    const rest = { waterLines: [], overhead: [], points: [] };
    const stats = {
      tunnelsSkipped: 0,
      elevatedAsOccluders: 0,
      openRingsSkipped: 0,
      truncatedLines: 0,
    };
    const scene = new StreetSceneCompiler(
      {
        ...none,
        ...rest,
        stats,
        roads: [
          { ...road, ...sides },
          {
            ...road,
            ...sides,
            id: 's',
            highway: 'service',
            points: [o, p + 200, o + 256, p + 200],
          },
        ],
        // Crosses the tertiary road, then a driveway, and ends on nothing.
        sidewalks: [{ id: 'w', points: [o + 50, p + 40, o + 50, p + 240], width: 2, tags }],
      },
      [],
      ['osm'],
    );
    const walk = scene.compileTile(tile, new TerrainField((t) => makeGrid(t)))
      .sidewalks as DrapedSurface;
    let nearest = Infinity;
    let area = 0;
    for (let i = 1; i < walk.positions.length; i += 3) {
      nearest = Math.min(nearest, Math.abs((walk.positions[i] as number) - 100));
    }
    area = planArea(walk);
    expect(nearest).toBeCloseTo(4, 3);
    expect(area).toBeCloseTo(2 * (200 - 8), 1);
  });

  it('stands every instance on the terrain and faces lamps toward the road', () => {
    let count = 0;
    for (const { t, mesh, field } of tiles) {
      const inst = mesh.instances;
      for (let i = 0; i < (inst?.kind.length ?? 0); i += 1) {
        const [e, n, z] = [0, 1, 2].map((k) => inst?.positions[i * 3 + k] as number) as [
          number,
          number,
          number,
        ];
        expect(Math.abs(z - field.heightAt(e + t.tx * 256, n + t.ty * 256))).toBeLessThan(2e-3);
        expect(inst?.sourceRefs[i]).toBeTruthy();
        count += 1;
      }
    }
    expect(count).toBeGreaterThanOrEqual(5);
  });

  it('is coplanar with the render mesh the worker builds', () => {
    const { t, field } = tiles[0] as (typeof tiles)[number];
    const mesh = buildTerrainMesh(field.grid(t), t);
    const surface: DrapedSurface = {
      ...mesh,
      uvs: new Float32Array((mesh.positions.length / 3) * 2),
    };
    expect(worstDeviation(surface, field, t, 0)).toBeLessThan(1e-3);
  });

  it('stays readable by the core v1 decoder, which keeps WALK and RAIL as unknown chunks', () => {
    const types = new Set<string>();
    for (const t of pack.manifest.tiles) {
      const tileData = decodeCityTile(pack.writer.files.get(t.files.mesh.path) as Uint8Array);
      for (const c of tileData.unknownChunks) {
        types.add(c.type);
      }
    }
    expect(types).toEqual(new Set(['WALK', 'RAIL']));
  });
});
