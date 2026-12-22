import {
  decodeGiProbeVolume,
  encodeGiProbeVolume,
  type GiProbeVolumeData,
  getBuiltinCityPack,
  readProbeIrradiance,
  type TerrainGridData,
  terrainLatticeForTile,
} from '@senkiro/city-3d-core';
import { describe, expect, it } from 'vitest';
import type { ProjectedBuilding } from '../src/compiler/building-compiler.ts';
import { TerrainField } from '../src/compiler/geometry/terrain-field.ts';
import { GiProbeBaker, giReferenceFor } from '../src/compiler/gi-probe-baker.ts';
import type { OverheadFeature } from '../src/compiler/osm/osm-features.ts';

const config = getBuiltinCityPack('osaka-umeda-loop');
const tile = { tx: 4, ty: -9 };
const E0 = tile.tx * 256;
const N0 = tile.ty * 256;
const field = new TerrainField((t) => {
  const l = terrainLatticeForTile(t);
  return {
    ...l,
    epsg: config.epsgZone,
    tile: t,
    packScope: false,
    meta: { cityId: 'x', attributionIds: ['x'] },
    heights: new Float32Array(l.cols * l.rows).fill(10),
  } satisfies TerrainGridData;
});
const slab = (
  minE: number,
  minN: number,
  maxE: number,
  maxN: number,
  top: number,
): ProjectedBuilding => ({
  source: {
    gmlId: 'b',
    usage: '401',
    measuredHeightM: top - 10,
    storeysAboveGround: null,
    lod: 1,
    polygons: [],
    attributionId: 'x',
    datum: 'orthometric_tp',
  },
  polygons: [
    {
      surface: 'roof',
      exterior: Float64Array.of(minE, minN, top, maxE, minN, top, maxE, maxN, top, minE, maxN, top),
      interiors: [],
    },
  ],
  centroidE: (minE + maxE) / 2,
  centroidN: (minN + maxN) / 2,
  baseZ: 10,
  topZ: top,
  tile,
});
const baker = new GiProbeBaker(config, {
  horizontalSpacingM: 32,
  maxLayers: 6,
  minVerticalSpacingM: 6,
  raysPerDirection: 32,
});
const bake = (b: ProjectedBuilding[] = [], o: OverheadFeature[] = []): GiProbeVolumeData =>
  decodeGiProbeVolume(encodeGiProbeVolume(baker.bake(tile, field, b, o, ['src']).volume));
const lum = (v: GiProbeVolumeData, dir: number, ix: number, iy: number, iz = 0): number => {
  const [r, g, b] = readProbeIrradiance(v, dir, ix, iy, iz);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const [EAST, WEST, , , UP, DOWN] = [0, 1, 2, 3, 4, 5];

describe('6-direction GI probes', () => {
  const open = bake();

  it('writes the GIPR layout: 6 direction blocks of binary16 RGB over the tile', () => {
    const [nx, ny, nz] = open.dims;
    expect([nx, ny]).toEqual([9, 9]);
    expect(open.irradiance.length).toBe(nx * ny * nz * 6 * 3);
    expect([open.originEasting, open.originNorthing]).toEqual([E0, N0]);
    expect(open.validity.every((v) => v === 1)).toBe(true);
  });

  it('sees the full sky from open ground: upward light is blue sky, downward light is ground bounce', () => {
    const [r, , b] = readProbeIrradiance(open, UP, 4, 4, 0);
    expect(b).toBeGreaterThan(r);
    expect(lum(open, UP, 4, 4)).toBeGreaterThan(lum(open, DOWN, 4, 4));
    // Sunlit asphalt (albedo 0.2) bounces warmer light than the sky.
    const [dr, , db] = readProbeIrradiance(open, DOWN, 4, 4, 0);
    expect(dr / db).toBeGreaterThan(r / b);
    expect(lum(open, DOWN, 4, 4)).toBeGreaterThan(0.2);
  });

  it('is occluded by buildings and marks buried probes invalid', () => {
    // A 60 m tower covering probe column (5, 4), 12 m east of column (4, 4) + 4 m.
    const v = bake([slab(E0 + 144, N0 + 60, E0 + 180, N0 + 200, 70)]);
    const [nx, ny] = v.dims;
    expect(v.validity[4 * nx + 5]).toBe(0);
    expect(v.validity[4 * nx + 4]).toBe(1);
    expect(lum(v, EAST, 4, 4)).toBeLessThan(lum(v, WEST, 4, 4) * 0.8);
    expect(lum(v, UP, 4, 4)).toBeLessThan(lum(open, UP, 4, 4) * 0.85);
    // Above the roof the probe is valid again.
    const top = v.dims[2] - 1;
    expect(v.validity[(top * ny + 4) * nx + 5]).toBe(1);
  });

  it('darkens the space under viaducts and station canopies', () => {
    const canopy: OverheadFeature = {
      id: 'o',
      shape: 'polygon',
      points: [E0 + 90, N0 + 90, E0 + 166, N0 + 90, E0 + 166, N0 + 166, E0 + 90, N0 + 166],
      width: 0,
      clearanceM: 5,
      thicknessM: 0.5,
    };
    const v = bake([], [canopy]);
    expect(v.validity[4 * 9 + 4]).toBe(1);
    expect(lum(v, UP, 4, 4)).toBeLessThan(lum(open, UP, 4, 4) * 0.3);
    expect(lum(v, DOWN, 4, 4)).toBeLessThan(lum(open, DOWN, 4, 4) * 0.7);
    expect(lum(v, UP, 0, 0)).toBeCloseTo(lum(open, UP, 0, 0), 1);
  });

  it('is deterministic and takes its reference sun from the pack latitude', () => {
    expect(bake().irradiance).toEqual(open.irradiance);
    const south = giReferenceFor(config).sunElevationDeg;
    const north = giReferenceFor(getBuiltinCityPack('sapporo-chuo')).sunElevationDeg;
    expect(south).toBeGreaterThan(north);
    expect(giReferenceFor(config).sunAzimuthDeg).toBeGreaterThan(180);
  });
});
