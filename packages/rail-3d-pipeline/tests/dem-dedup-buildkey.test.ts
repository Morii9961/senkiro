import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  canonicalizeJson,
  computeBuildKey,
  computeCanonicalJsonSha256,
  diffBuildKeyMaps,
} from '../src/build-key.ts';
import { runCli } from '../src/cli.ts';
import {
  createDecoupledReferenceTransformer,
  HeightConversionInvariantError,
} from '../src/coords.ts';
import { deduplicateCorridorFeatures, type WardFeatureCandidate } from '../src/dedup.ts';
import {
  buildSharedBorderGrid,
  DEM_SOURCE_DEM5A,
  DEM_SOURCE_DEM10B_FALLBACK,
  DEM_SOURCE_UNRESOLVED_NA,
  decodeGsiDemPixel,
  decodeGsiDemPngTile,
  encodeGsiDemPixel,
  resolveDem5aWithDem10bFallback,
} from '../src/gsi-dem.ts';
import { decodePng } from '../src/png.ts';
import type { ExtractedFeature } from '../src/tiles3d/types.ts';
import { buildSyntheticGsiDemPng } from './fixtures.ts';

function makeStubFeature(
  gmlId: string | null,
  featureId: number,
  triCount: number,
): ExtractedFeature {
  return {
    featureId,
    gmlId,
    metadataSource: 'b3dm-batch-table',
    metadataClass: null,
    properties: gmlId !== null ? { 'gml:id': gmlId } : {},
    positionsEcef: new Float64Array(9),
    positionsLocal: null,
    indices: new Uint32Array(triCount * 3),
    surfaceClasses: new Uint8Array(triCount),
    roofIndices: new Uint32Array(0),
    footprintBoundsLocal: null,
    boundsEcef: { min: [0, 0, 0], max: [1, 1, 1] },
    textureStats: {
      totalTriangles: triCount,
      texturedTriangles: 0,
      untexturedTriangles: triCount,
      roofTriangles: 0,
      wallTriangles: triCount,
      floorTriangles: 0,
      otherTriangles: 0,
    },
    wallTexturesStripped: true,
  };
}

describe('GSI DEM5A/DEM10B fallback, waterSurfaceMask & anti-double-deduction invariant (Q1 & Q4)', () => {
  it('decodes GSI RGB elevation pixels including negative TP and strictly maps 0x800000 to null (never 0 m)', () => {
    expect(decodeGsiDemPixel(128, 0, 0)).toBeNull(); // 0x800000 NA
    expect(decodeGsiDemPixel(0, 0, 0)).toBe(0); // true 0.00 m TP
    const [rPos, gPos, bPos] = encodeGsiDemPixel(36.75);
    expect(decodeGsiDemPixel(rPos, gPos, bPos)).toBeCloseTo(36.75, 4);
    const [rNeg, gNeg, bNeg] = encodeGsiDemPixel(-2.45);
    expect(decodeGsiDemPixel(rNeg, gNeg, bNeg)).toBeCloseTo(-2.45, 4);
  });

  it('fills dem5a_png 0x800000 NA river pixels via parent dem_png (DEM10B) interpolation and builds independent waterSurfaceMask', () => {
    // ZL=15 x=29099 (odd -> east quadrant of parent 14549), y=12901 (odd -> south quadrant of parent 6450)
    const dem5aPng = buildSyntheticGsiDemPng(8, 8, (x, y) => {
      if (y === 3 || y === 4) {
        return null; // Synthetic Kanda River 0x800000 NA channel
      }
      return 30.0 + x * 0.5 + y * 0.25;
    });

    const dem10bPng = buildSyntheticGsiDemPng(8, 8, (x, y) => {
      // Smooth ~21.5–23.5 m river bed/surface across south-east quadrant (x>=4, y>=4)
      return 18.0 + x * 0.5 + y * 0.25;
    });

    const dem5a = decodeGsiDemPngTile(dem5aPng, { z: 15, x: 29099, y: 12901 }, 'dem5a_png');
    const dem10b = decodeGsiDemPngTile(dem10bPng, { z: 14, x: 14549, y: 6450 }, 'dem_png');

    expect(dem5a.heightKind).toBe('orthometric_tp');
    expect(dem5a.geoidModelApplied).toBeNull();
    expect(dem5a.naCount).toBe(16);
    expect(Number.isNaN(dem5a.heightsM[3 * 8])).toBe(true); // NEVER 0 m

    const resolved = resolveDem5aWithDem10bFallback(dem5a, dem10b);
    expect(resolved.heightKind).toBe('orthometric_tp');
    expect(resolved.stats.dem5aValidCount).toBe(48);
    expect(resolved.stats.dem5aNaCount).toBe(16);
    expect(resolved.stats.filledByDem10bCount).toBe(16);
    expect(resolved.stats.unresolvedNaCount).toBe(0);
    expect(resolved.stats.waterMaskPixelCount).toBe(16);

    // Every NA river pixel is tagged in waterSurfaceMask and interpolated in ~21-24 m (never 0 m!)
    for (let x = 0; x < 8; x += 1) {
      const idx = 3 * 8 + x;
      expect(resolved.waterSurfaceMask[idx]).toBe(1);
      expect(resolved.sourceMask[idx]).toBe(DEM_SOURCE_DEM10B_FALLBACK);
      expect(resolved.heightsM[idx]).toBeGreaterThan(20.0);
      expect(resolved.heightsM[idx]).toBeLessThan(26.0);
    }

    // Valid land pixels remain untouched with waterSurfaceMask === 0
    expect(resolved.waterSurfaceMask[0]).toBe(0);
    expect(resolved.sourceMask[0]).toBe(DEM_SOURCE_DEM5A);
    expect(resolved.heightsM[0]).toBeCloseTo(30.0, 2);

    // When DEM10B is unavailable, NA stays NaN (DEM_SOURCE_UNRESOLVED_NA), NEVER 0 m
    const unresolved = resolveDem5aWithDem10bFallback(dem5a, null);
    expect(unresolved.stats.unresolvedNaCount).toBe(16);
    expect(unresolved.sourceMask[3 * 8]).toBe(DEM_SOURCE_UNRESOLVED_NA);
    expect(Number.isNaN(unresolved.heightsM[3 * 8])).toBe(true);

    // 1-ring shared border grid preserves exact neighbor seam elevation (east neighbor's west column x=0)
    const bordered = buildSharedBorderGrid(resolved, { east: resolved });
    expect(bordered.width).toBe(10);
    expect(bordered.height).toBe(10);
    expect(bordered.heightsM[1 * 10 + 9]).toBeCloseTo(resolved.heightsM[0 * 8 + 0] ?? 0, 5);
  });

  it('rejects double geoid deduction when given orthometric_tp elevation from GSI DEM', () => {
    const transformer = createDecoupledReferenceTransformer({ geoidUndulationM: 36.7 });
    const orthoPoint = {
      lonDeg: 139.7005,
      latDeg: 35.695,
      heightM: 36.5,
      heightKind: 'orthometric_tp' as const,
      geoidModelApplied: null,
    };
    expect(() => transformer.ellipsoidalToOrthometric(orthoPoint)).toThrowError(
      HeightConversionInvariantError,
    );

    const ellipPoint = {
      lonDeg: 139.7005,
      latDeg: 35.695,
      heightM: 73.2,
      heightKind: 'ellipsoidal_h' as const,
      geoidModelApplied: null,
    };
    const once = transformer.ellipsoidalToOrthometric(ellipPoint);
    expect(once.heightKind).toBe('orthometric_tp');
    expect(once.heightM).toBeCloseTo(36.5, 4);
    expect(() => transformer.ellipsoidalToOrthometric(once)).toThrowError(
      HeightConversionInvariantError,
    );
  });

  it('rejects corrupted PNG CRC deterministically', () => {
    const valid = buildSyntheticGsiDemPng(4, 4, () => 25.0);
    const corrupted = valid.slice();
    corrupted[valid.byteLength - 20] = (corrupted[valid.byteLength - 20] ?? 0) ^ 0xff;
    expect(() => decodePng(corrupted)).toThrow(/CRC|zlib|incorrect/i);
  });
});

describe('three-ward (13104+13113+13114) gml:id deduplicator (Q4)', () => {
  it('deduplicates cross-ward gml:id deterministically regardless of input order and excludes 13116 Toshima', () => {
    const candidates: readonly WardFeatureCandidate[] = [
      {
        wardCode: '13113',
        sourceId: 'sk:source:plateau:13113-brid-lod2-2025',
        tileUri: '18/232791/39546_brid_Bridge.glb',
        lod: 2,
        feature: makeStubFeature('brid_shared_koshu_kaido', 0, 120),
      },
      {
        wardCode: '13104',
        sourceId: 'sk:source:plateau:13104-brid-lod2-2025',
        tileUri: 'data/data2.b3dm',
        lod: 2,
        feature: makeStubFeature('brid_shared_koshu_kaido', 1, 120),
      },
      {
        wardCode: '13114',
        sourceId: 'sk:source:plateau:13114-bldg-tran-2025',
        tileUri: 'data/west_border.b3dm',
        lod: 2,
        feature: makeStubFeature('bldg_west_border_01', 0, 80),
      },
      {
        wardCode: '13104',
        sourceId: 'sk:source:plateau:13104-bldg-lod1-2025',
        tileUri: 'data/west_border_lod1.b3dm',
        lod: 1,
        feature: makeStubFeature('bldg_west_border_01', 2, 12),
      },
      {
        wardCode: '13116',
        sourceId: 'sk:source:plateau:13116-toshima-horizon-2025',
        tileUri: 'data/toshima_out_of_buffer.b3dm',
        lod: 2,
        feature: makeStubFeature('bldg_13116_excluded', 0, 50),
      },
    ];

    const forward = deduplicateCorridorFeatures(candidates);
    const reversed = deduplicateCorridorFeatures([...candidates].reverse());

    expect(forward.stats.excludedWardFeatures).toBe(1);
    expect(forward.stats.excludedWards).toEqual(['13116']);
    expect(forward.stats.uniqueFeatures).toBe(2);
    expect(forward.stats.crossWardDuplicateCount).toBe(2);

    // Same LOD & tri count -> primary ward 13104 wins over 13113
    const bridge = forward.features.find((f) => f.gmlId === 'brid_shared_koshu_kaido');
    expect(bridge?.winnerWardCode).toBe('13104');
    expect(bridge?.seenInWards).toEqual(['13104', '13113']);

    // Higher LOD (LOD2 in 13114) beats LOD1 in 13104
    const westBldg = forward.features.find((f) => f.gmlId === 'bldg_west_border_01');
    expect(westBldg?.winnerWardCode).toBe('13114');
    expect(westBldg?.winnerLod).toBe(2);

    // Permutation invariance
    expect(forward.features.map((f) => `${f.canonicalKey}:${f.winnerWardCode}`)).toEqual(
      reversed.features.map((f) => `${f.canonicalKey}:${f.winnerWardCode}`),
    );
  });
});

describe('deterministic incremental BuildKey & CLI', () => {
  it('computes identical BuildKey across key/array reorderings and detects single-field mutations', () => {
    const tilesetHashA = computeCanonicalJsonSha256({ b: 2, a: { y: 1, x: 0 } });
    const tilesetHashB = computeCanonicalJsonSha256({ a: { x: 0, y: 1 }, b: 2 });
    expect(tilesetHashA).toBe(tilesetHashB);
    expect(canonicalizeJson({ z: 1, a: [3, { d: 4, c: 2 }] })).toBe(
      '{"a":[3,{"c":2,"d":4}],"z":1}',
    );

    const base = {
      catalogRecordUrl: 'https://assets.cms.plateau.reearth.io/assets/00/tileset.json',
      tilesetJsonCanonicalHash: tilesetHashA,
      gsiTileSha256: ['bbbb'.repeat(16), 'aaaa'.repeat(16)],
      transformVersion: 'm1-decoupled-ref-1.0.0',
      schemaVersion: '1.0.0',
      licenseRegistryHash: 'cccc'.repeat(16),
      chunkId: 'chunk:0:-2',
    };

    const k1 = computeBuildKey(base);
    const k2 = computeBuildKey({
      ...base,
      gsiTileSha256: ['AAAA'.repeat(16), 'BBBB'.repeat(16)],
    });
    expect(k1.buildKey).toBe(k2.buildKey);
    expect(k1.buildKey).toMatch(/^[a-f0-9]{64}$/);

    const kChanged = computeBuildKey({
      ...base,
      transformVersion: 'rail-3d-core-1.0.0',
    });
    expect(kChanged.buildKey).not.toBe(k1.buildKey);

    const diff = diffBuildKeyMaps(
      { 'chunk:0:-2': k1.buildKey, 'chunk:0:-3': '1'.repeat(64), 'chunk:0:-4': '2'.repeat(64) },
      {
        'chunk:0:-2': kChanged.buildKey,
        'chunk:0:-3': '1'.repeat(64),
        'chunk:0:-5': '3'.repeat(64),
      },
    );
    expect(diff).toEqual({
      added: ['chunk:0:-5'],
      changed: ['chunk:0:-2'],
      unchanged: ['chunk:0:-3'],
      removed: ['chunk:0:-4'],
    });
  });

  it('executes offline CLI gate (exit 0 pass / exit 2 ODbL & forbidden block) and build-key', async () => {
    const registryPath = resolve(
      import.meta.dirname,
      '../../../docs/3d-research/spatial-sources.json',
    );
    let out = '';
    let err = '';
    const io = {
      stdout: (t: string) => {
        out += t;
      },
      stderr: (t: string) => {
        err += t;
      },
    };

    const okCode = await runCli(
      [
        'gate',
        '--registry',
        registryPath,
        '--sources',
        'sk:source:plateau:13104-bldg-lod2-2025,sk:source:plateau:13113-brid-lod2-2025',
      ],
      io,
    );
    expect(okCode).toBe(0);
    expect(err).toBe('');
    expect(JSON.parse(out).passed).toBe(true);

    out = '';
    err = '';
    const odblCode = await runCli(
      ['gate', '--registry', registryPath, '--sources', 'sk:source:jp:osm-geofabrik-basemap'],
      io,
    );
    expect(odblCode).toBe(2);
    expect(err).toContain('ODBL_CONTAMINATION');

    // build-key CLI subcommand via temp file
    const tempDir = await mkdtemp(join(tmpdir(), 'senkiro-r3dp-'));
    try {
      const inputJsonPath = join(tempDir, 'bk.json');
      await writeFile(
        inputJsonPath,
        JSON.stringify({
          catalogRecordUrl: 'https://example.test/tileset.json',
          tilesetJsonCanonicalHash: 'a'.repeat(64),
          gsiTileSha256: 'b'.repeat(64),
          transformVersion: 'm1-decoupled-ref-1.0.0',
          schemaVersion: '1.0.0',
          licenseRegistryHash: 'c'.repeat(64),
        }),
      );
      out = '';
      err = '';
      const bkCode = await runCli(['build-key', '--input', inputJsonPath], io);
      expect(bkCode).toBe(0);
      expect(JSON.parse(out).buildKey).toMatch(/^[a-f0-9]{64}$/);
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  });
});
