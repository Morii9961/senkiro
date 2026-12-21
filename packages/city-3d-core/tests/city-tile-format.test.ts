import { describe, expect, it } from 'vitest';
import {
  type BuildingMesh,
  type CityTileData,
  crc32,
  decodeCityTile,
  decodeGiProbeVolume,
  decodeSenK3dContainer,
  decodeTerrainGrid,
  encodeCityTile,
  encodeGiProbeVolume,
  encodeSenK3dContainer,
  encodeTerrainGrid,
  FACADE_CLASSES,
  FACADE_PBR_SET_IDS,
  fromHalfFloat,
  GI_PROBE_DIRECTIONS,
  type GiProbeVolumeData,
  giProbeOffset,
  packIrradianceHalf,
  readProbeIrradiance,
  readSenK3dHeader,
  SENK3D_HEADER_BYTES,
  SENK3D_KIND,
  SenK3dFormatError,
  STREET_INSTANCE_KIND,
  sampleTerrainHeight,
  type TerrainGridData,
  TerrainSampleError,
  terrainLatticeForTile,
} from '../src/index.ts';

// Synthetic geometry only: shapes and ids are test fixtures, not claims about a real place.
const META = { cityId: 'test-city', attributionIds: ['synthetic-fixture'] };

function sampleBuildings(): BuildingMesh {
  return {
    positions: new Float32Array([
      10, 10, 5, 30, 10, 5, 30, 10, 45, 10, 10, 45, 10, 30, 45, 30, 30, 45,
    ]),
    normals: new Int8Array([0, -127, 0, 0, -127, 0, 0, -127, 0, 0, -127, 0, 0, 0, 127, 0, 0, 127]),
    uvs: new Float32Array([0, 0, 20, 0, 20, 40, 0, 40, 10, 30, 30, 30]),
    aFacade: new Uint8Array([1, 1, 1, 1, 6, 6]),
    aBldg: new Uint32Array([0, 0, 0, 0, 1, 1]),
    indices: new Uint32Array([0, 1, 2, 0, 2, 3, 3, 2, 5, 3, 5, 4]),
    records: [
      {
        gmlId: 'bldg_synthetic-0001',
        usage: '業務施設',
        measuredHeightM: 40,
        groundTpM: 5,
        storeysAboveGround: 10,
        facadeClass: 1,
        roofClass: 6,
        baseColorRgba8: 0xc8c4bcff,
      },
      {
        gmlId: 'bldg_synthetic-0002',
        usage: null,
        measuredHeightM: null,
        groundTpM: null,
        storeysAboveGround: null,
        facadeClass: 7,
        roofClass: 6,
        baseColorRgba8: 0x808080ff,
      },
    ],
  };
}

function quad(e0: number, n0: number, e1: number, n1: number, up: number) {
  return {
    positions: new Float32Array([e0, n0, up, e1, n0, up, e1, n1, up, e0, n1, up]),
    uvs: new Float32Array([0, 0, e1 - e0, 0, e1 - e0, n1 - n0, 0, n1 - n0]),
    indices: new Uint32Array([0, 1, 2, 0, 2, 3]),
  };
}

function sampleTile(): CityTileData {
  return {
    epsg: 6674,
    tile: { tx: -181, ty: -562 },
    meta: META,
    buildings: sampleBuildings(),
    roads: quad(0, 100, 256, 112, 4.2),
    crosswalks: quad(120, 100, 124, 112, 4.21),
    curbs: quad(0, 99.85, 256, 100, 4.35),
    water: quad(200, 200, 256, 256, 1.1),
    instances: {
      positions: new Float32Array([5, 98, 4.3, 50, 98, 4.3, 90, 114, 4.3]),
      yawRad: new Float32Array([0, Math.PI / 2, -Math.PI]),
      scale: new Float32Array([1, 1.2, 0.8]),
      kind: new Uint8Array([
        STREET_INSTANCE_KIND.STREETLIGHT,
        STREET_INSTANCE_KIND.TREE,
        STREET_INSTANCE_KIND.STREET_FURNITURE,
      ]),
      variant: new Uint16Array([0, 3, 17]),
      sourceRefs: ['frn_synthetic-1', null, 'node/123456'],
    },
  };
}

function corruptByte(bytes: Uint8Array, offset: number): Uint8Array {
  const copy = bytes.slice();
  copy[offset] = ((copy[offset] as number) ^ 0xff) & 0xff;
  return copy;
}

describe('facade classes', () => {
  it('map the six wall/roof classes onto the six building PBR sets', () => {
    expect(FACADE_PBR_SET_IDS).toEqual([
      'wall_concrete',
      'wall_tile',
      'wall_plaster',
      'wall_brick',
      'wall_siding',
      'roof_concrete',
    ]);
    expect(new Set(FACADE_CLASSES.map((c) => c.id)).size).toBe(FACADE_CLASSES.length);
  });
});

describe('city tile (kind 1)', () => {
  it('round-trips every chunk losslessly', () => {
    const tile = sampleTile();
    const bytes = encodeCityTile(tile);
    const decoded = decodeCityTile(bytes);
    expect(decoded.header.kind).toBe(SENK3D_KIND.CITY_TILE);
    expect(decoded.header.formatVersion).toBe(1);
    expect(decoded.header.tileSizeM).toBe(256);
    expect(decoded.epsg).toBe(6674);
    expect(decoded.tile).toEqual({ tx: -181, ty: -562 });
    expect(decoded.meta).toEqual(META);
    expect(decoded.buildings).toEqual(tile.buildings);
    expect(decoded.roads).toEqual(tile.roads);
    expect(decoded.crosswalks).toEqual(tile.crosswalks);
    expect(decoded.curbs).toEqual(tile.curbs);
    expect(decoded.water).toEqual(tile.water);
    expect(decoded.instances).toEqual(tile.instances);
    expect(decoded.unknownChunks).toEqual([]);
  });

  it('is deterministic, 4-byte aligned and accepts an ArrayBuffer', () => {
    const a = encodeCityTile(sampleTile());
    const b = encodeCityTile(sampleTile());
    expect(a).toEqual(b);
    expect(a.length % 4).toBe(0);
    expect(decodeCityTile(a.buffer as ArrayBuffer).tile).toEqual({ tx: -181, ty: -562 });
  });

  it('round-trips a tile with only metadata', () => {
    const empty: CityTileData = {
      epsg: 6680,
      tile: { tx: 0, ty: 0 },
      meta: META,
      buildings: null,
      roads: null,
      crosswalks: null,
      curbs: null,
      water: null,
      instances: null,
    };
    const decoded = decodeCityTile(encodeCityTile(empty));
    expect(decoded.buildings).toBeNull();
    expect(decoded.instances).toBeNull();
    expect(decoded.header.chunkCount).toBe(1);
  });

  it('writes the documented header layout', () => {
    const bytes = encodeCityTile(sampleTile());
    expect(String.fromCharCode(...bytes.slice(0, 6))).toBe('SENK3D');
    const view = new DataView(bytes.buffer);
    expect(view.getUint8(6)).toBe(1);
    expect(view.getUint8(7)).toBe(1);
    expect(view.getUint32(8, true)).toBe(bytes.length);
    expect(view.getUint32(12, true)).toBe(crc32(bytes, SENK3D_HEADER_BYTES));
    expect(view.getUint16(16, true)).toBe(6674);
    expect(view.getUint16(18, true)).toBe(256);
    expect(view.getInt32(20, true)).toBe(-181);
    expect(view.getInt32(24, true)).toBe(-562);
    expect(readSenK3dHeader(bytes).chunkCount).toBe(8);
  });

  it('detects corruption, truncation, trailing bytes and wrong kinds', () => {
    const bytes = encodeCityTile(sampleTile());
    const expectCode = (fn: () => unknown, code: string) => {
      try {
        fn();
        throw new Error('expected a SenK3dFormatError');
      } catch (error) {
        expect(error).toBeInstanceOf(SenK3dFormatError);
        expect((error as SenK3dFormatError).code).toBe(code);
      }
    };
    expectCode(() => decodeCityTile(corruptByte(bytes, 0)), 'BAD_MAGIC');
    const v2 = bytes.slice();
    v2[6] = 2;
    expectCode(() => decodeCityTile(v2), 'UNSUPPORTED_VERSION');
    expectCode(() => decodeCityTile(corruptByte(bytes, bytes.length - 5)), 'CRC_MISMATCH');
    expectCode(() => decodeCityTile(bytes.slice(0, bytes.length - 4)), 'TRUNCATED');
    expectCode(() => decodeCityTile(bytes.slice(0, 10)), 'TRUNCATED');
    const longer = new Uint8Array(bytes.length + 4);
    longer.set(bytes);
    expectCode(() => decodeCityTile(longer), 'LENGTH_MISMATCH');
    expectCode(() => decodeTerrainGrid(bytes), 'KIND_MISMATCH');
    const badEpsg = bytes.slice();
    new DataView(badEpsg.buffer).setUint16(16, 4326, true);
    expectCode(() => decodeCityTile(badEpsg), 'BAD_HEADER');
  });

  it('keeps unknown chunks and rejects duplicate known ones', () => {
    const base = decodeSenK3dContainer(encodeCityTile(sampleTile()));
    const header = {
      kind: SENK3D_KIND.CITY_TILE,
      epsg: 6674,
      tile: { tx: 1, ty: 2 },
      packScope: false,
    } as const;
    const extra = { type: 'XTRA', payload: Uint8Array.of(1, 2, 3) };
    const withExtra = decodeCityTile(encodeSenK3dContainer(header, [...base.chunks, extra]));
    expect(withExtra.unknownChunks).toEqual([extra]);
    const meta = base.chunks[0];
    if (!meta) {
      throw new Error('missing META');
    }
    expect(() => decodeCityTile(encodeSenK3dContainer(header, [meta, meta]))).toThrow(
      /DUPLICATE_CHUNK/,
    );
    expect(() => decodeCityTile(encodeSenK3dContainer(header, base.chunks.slice(1)))).toThrow(
      /MISSING_CHUNK/,
    );
  });

  it('refuses to encode invalid geometry or semantics', () => {
    const tile = sampleTile();
    const b = sampleBuildings();
    const withBuildings = (buildings: BuildingMesh): CityTileData => ({ ...tile, buildings });
    expect(() =>
      encodeCityTile(withBuildings({ ...b, aFacade: new Uint8Array([1, 1, 1, 1, 0, 6]) })),
    ).toThrow(/aFacade/);
    expect(() =>
      encodeCityTile(withBuildings({ ...b, aBldg: new Uint32Array([0, 0, 0, 0, 1, 2]) })),
    ).toThrow(/aBldg/);
    expect(() =>
      encodeCityTile(withBuildings({ ...b, indices: new Uint32Array([0, 1, 6]) })),
    ).toThrow(/exceeds vertex count/);
    const absolute = b.positions.slice();
    absolute[0] = -46_160;
    expect(() => encodeCityTile(withBuildings({ ...b, positions: absolute }))).toThrow(
      /tile-local/,
    );
    expect(() =>
      encodeCityTile({ ...tile, meta: { cityId: 'test-city', attributionIds: [] } }),
    ).toThrow(/attribution/);
    const inst = tile.instances;
    if (!inst) {
      throw new Error('fixture');
    }
    expect(() =>
      encodeCityTile({ ...tile, instances: { ...inst, kind: new Uint8Array([1, 2, 9]) } }),
    ).toThrow(/street instance kind/);
    expect(() =>
      encodeCityTile({ ...tile, instances: { ...inst, scale: new Float32Array([1, 0, 1]) } }),
    ).toThrow(/positive/);
  });
});

describe('terrain grid (kind 2, terrain.bin)', () => {
  function sampleGrid(): TerrainGridData {
    const lattice = terrainLatticeForTile({ tx: -47, ty: -135 });
    const heights = new Float32Array(lattice.cols * lattice.rows);
    for (let y = 0; y < lattice.rows; y += 1) {
      for (let x = 0; x < lattice.cols; x += 1) {
        heights[y * lattice.cols + x] = 30 + 0.1 * x + 0.05 * y;
      }
    }
    heights[heights.length - 1] = Number.NaN;
    return {
      epsg: 6677,
      tile: { tx: -47, ty: -135 },
      packScope: false,
      meta: META,
      ...lattice,
      heights,
    };
  }

  it('uses an absolute 5 m lattice that covers the tile and shares edges with neighbours', () => {
    const a = terrainLatticeForTile({ tx: -47, ty: -135 });
    const b = terrainLatticeForTile({ tx: -46, ty: -135 });
    expect(a.spacingM).toBe(5);
    expect(Math.abs(a.originEasting % 5)).toBe(0);
    expect(Math.abs(a.originNorthing % 5)).toBe(0);
    expect(a.originEasting).toBeLessThanOrEqual(-47 * 256);
    expect(a.originEasting + (a.cols - 1) * 5).toBeGreaterThanOrEqual(-46 * 256);
    expect(a.originNorthing + (a.rows - 1) * 5).toBeGreaterThanOrEqual(-134 * 256);
    // The neighbour's first column lies on a's lattice, so shared samples are identical.
    expect(((b.originEasting - a.originEasting) / 5) % 1).toBe(0);
    expect(b.originEasting).toBeLessThanOrEqual(a.originEasting + (a.cols - 1) * 5);
  });

  it('round-trips heights (including no-data) and the summary', () => {
    const grid = sampleGrid();
    const decoded = decodeTerrainGrid(encodeTerrainGrid(grid));
    expect(decoded.header.kind).toBe(SENK3D_KIND.TERRAIN_GRID);
    expect(decoded.originEasting).toBe(grid.originEasting);
    expect(decoded.cols).toBe(grid.cols);
    expect(decoded.heights).toEqual(grid.heights);
    expect(decoded.noDataCount).toBe(1);
    expect(decoded.minHeightM).toBeCloseTo(30, 5);
  });

  it('samples bilinearly and refuses to guess outside or next to no-data', () => {
    const grid = sampleGrid();
    const e = grid.originEasting + 2.5 * grid.spacingM;
    const n = grid.originNorthing + 4 * grid.spacingM;
    expect(sampleTerrainHeight(grid, e, n)).toBeCloseTo(30 + 0.25 + 0.2, 5);
    expect(() => sampleTerrainHeight(grid, grid.originEasting - 1, n)).toThrow(TerrainSampleError);
    const lastE = grid.originEasting + (grid.cols - 1.5) * grid.spacingM;
    const lastN = grid.originNorthing + (grid.rows - 1.5) * grid.spacingM;
    expect(() => sampleTerrainHeight(grid, lastE, lastN)).toThrow(/no data/);
  });

  it('rejects inconsistent summaries and implausible heights', () => {
    const grid = sampleGrid();
    const bytes = encodeTerrainGrid(grid);
    // Rewrite the stored no-data count and fix the CRC: the decoder must still notice.
    const tampered = bytes.slice();
    const view = new DataView(tampered.buffer);
    const terrPayload = tampered.length - grid.heights.length * 4 - 4;
    view.setUint32(terrPayload, 0, true);
    view.setUint32(12, crc32(tampered, SENK3D_HEADER_BYTES), true);
    expect(() => decodeTerrainGrid(tampered)).toThrow(/summary/);
    const tooHigh = grid.heights.slice();
    tooHigh[0] = 9_000;
    expect(() => encodeTerrainGrid({ ...grid, heights: tooHigh })).toThrow(/orthometric range/);
  });
});

describe('GI probe volume (kind 3, gi-probes.bin)', () => {
  function sampleVolume(): GiProbeVolumeData {
    const dims = [4, 3, 2] as const;
    const n = dims[0] * dims[1] * dims[2];
    const linear = new Float32Array(n * 6 * 3);
    for (let i = 0; i < linear.length; i += 1) {
      linear[i] = (i % 97) / 16;
    }
    const validity = new Uint8Array(n).fill(1);
    validity[5] = 0;
    return {
      epsg: 6680,
      tile: { tx: -287, ty: -403 },
      packScope: false,
      meta: META,
      originEasting: -73_472,
      originNorthing: -103_168,
      originUpTp: 12,
      spacingM: [64, 64, 8],
      dims,
      irradiance: packIrradianceHalf(linear),
      validity,
    };
  }

  it('round-trips six-direction half-float irradiance and validity', () => {
    const volume = sampleVolume();
    const decoded = decodeGiProbeVolume(encodeGiProbeVolume(volume));
    expect(decoded.header.kind).toBe(SENK3D_KIND.GI_PROBE_VOLUME);
    expect(decoded.dims).toEqual([4, 3, 2]);
    expect(decoded.spacingM).toEqual([64, 64, 8]);
    expect(decoded.irradiance).toEqual(volume.irradiance);
    expect(decoded.validity).toEqual(volume.validity);
    expect(GI_PROBE_DIRECTIONS).toEqual(['+east', '-east', '+north', '-north', '+up', '-up']);
  });

  it('addresses probes direction-major with x fastest', () => {
    const volume = sampleVolume();
    expect(giProbeOffset(volume.dims, 0, 0, 0, 0)).toBe(0);
    expect(giProbeOffset(volume.dims, 0, 1, 0, 0)).toBe(3);
    expect(giProbeOffset(volume.dims, 0, 0, 1, 0)).toBe(12);
    expect(giProbeOffset(volume.dims, 1, 0, 0, 0)).toBe(24 * 3);
    expect(() => giProbeOffset(volume.dims, 6, 0, 0, 0)).toThrow(RangeError);
    const [r, g, b] = readProbeIrradiance(volume, 1, 1, 0, 0);
    const o = giProbeOffset(volume.dims, 1, 1, 0, 0);
    expect([r, g, b]).toEqual([o % 97, (o + 1) % 97, (o + 2) % 97].map((v) => v / 16));
    expect(fromHalfFloat(volume.irradiance[o] as number)).toBe(r);
  });

  it('rejects negative or non-finite irradiance and bad validity flags', () => {
    expect(() => packIrradianceHalf([1, -0.5, 2])).toThrow(/non-negative/);
    const volume = sampleVolume();
    const bad = volume.irradiance.slice();
    bad[0] = 0x7c00;
    expect(() => encodeGiProbeVolume({ ...volume, irradiance: bad })).toThrow(/NaN or infinite/);
    const flags = volume.validity.slice();
    flags[0] = 2;
    expect(() => encodeGiProbeVolume({ ...volume, validity: flags })).toThrow(/validity/);
  });
});
