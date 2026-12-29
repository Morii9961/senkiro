import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { requiresSyntheticDisclosure } from '@senkiro/contracts';
import { compilePhysicalTrack, TrackTopologyError } from '@senkiro/rail-3d-core';
import {
  canonicalizeJson,
  compileCorridorPackage,
  computeContentSha256,
  DEM_SOURCE_DEM10B_FALLBACK,
  decodeGsiDemPngTile,
  drapeOverlaysOntoTerrain,
  encodeGsiDemPixel,
  encodePngRgb,
  generateBuildingSkirt,
  LicenseGateError,
  resolveDem5aWithDem10bFallback,
  type SurfaceTriangle3D,
  sampleTerrainTrianglesY,
} from '@senkiro/rail-3d-pipeline';
import { describe, expect, it } from 'vitest';
import {
  buildShinOkuboShinjukuCompileInput,
  compileShinOkuboShinjukuCorridor,
} from '../scripts/corridor-spec.ts';
import {
  getCorridorChunk,
  queryCorridorChunksByRadius,
  SHIN_OKUBO_SHINJUKU_CORRIDOR_PACK,
} from '../src/corridor-pack.ts';
import { SYNTHETIC_STRESS_FIXTURES } from '../src/fixtures.ts';

const ASSETS_DIR = resolve(import.meta.dirname, '../assets/shin-okubo-shinjuku');

function buildGsiPng(
  width: number,
  height: number,
  fn: (x: number, y: number) => number | null,
): Uint8Array {
  const rgb = new Uint8Array(width * height * 3);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const [r, g, b] = encodeGsiDemPixel(fn(x, y));
      const idx = (y * width + x) * 3;
      rgb[idx] = r;
      rgb[idx + 1] = g;
      rgb[idx + 2] = b;
    }
  }
  return encodePngRgb(width, height, rgb);
}

describe('M3 · Synthetic stress fixtures (offline zero-network Prototype P suite)', () => {
  it('tags synthetic fixtures distinctly from compiled corridor pack (Invariant 4 disclosure)', () => {
    expect(SYNTHETIC_STRESS_FIXTURES.assetTag).toBe('synthetic-stress-fixture');
    expect(requiresSyntheticDisclosure(SYNTHETIC_STRESS_FIXTURES.provenance)).toBe(true);

    expect(SHIN_OKUBO_SHINJUKU_CORRIDOR_PACK.assetTag).toBe('corridor-compiled-pack');
    expect(requiresSyntheticDisclosure(SHIN_OKUBO_SHINJUKU_CORRIDOR_PACK.provenance)).toBe(false);
  });

  it('validates slope-drape fixture: near-zero residual on sloped road/sidewalk/curb and unflattened building skirt', () => {
    const f = SYNTHETIC_STRESS_FIXTURES.data.slopeDrape;
    const elev = (x: number, z: number): number => f.baseElevationTpM + f.gradeX * x + f.gradeZ * z;
    const { minX, maxX, minZ, maxZ } = f.terrainBounds;
    const baseTerrain: SurfaceTriangle3D[] = [
      {
        a: { x: minX, y: elev(minX, minZ), z: minZ },
        b: { x: minX, y: elev(minX, maxZ), z: maxZ },
        c: { x: maxX, y: elev(maxX, maxZ), z: maxZ },
        surfaceClass: 'terrain',
        overlayId: null,
      },
      {
        a: { x: minX, y: elev(minX, minZ), z: minZ },
        b: { x: maxX, y: elev(maxX, maxZ), z: maxZ },
        c: { x: maxX, y: elev(maxX, minZ), z: minZ },
        surfaceClass: 'terrain',
        overlayId: null,
      },
    ];

    const draped = drapeOverlaysOntoTerrain(baseTerrain, [
      { id: 'road', kind: 'road', priority: 10, ring: f.roadRing },
      { id: 'sidewalk', kind: 'sidewalk', priority: 20, ring: f.sidewalkRing },
      { id: 'curb', kind: 'curb', priority: 30, ring: f.curbRing },
    ]);

    expect(draped.maxBarycentricResidualM).toBeLessThan(1e-6);
    expect(draped.countsBySurface.road).toBeGreaterThan(0);
    expect(draped.countsBySurface.sidewalk).toBeGreaterThan(0);
    expect(draped.countsBySurface.curb).toBeGreaterThan(0);

    const skirt = generateBuildingSkirt(
      {
        id: 'fixture-sloped-bldg',
        footprint: f.slopedBuildingFootprint,
        roofElevationM: f.slopedBuildingRoofM,
      },
      (x, z) => sampleTerrainTrianglesY(baseTerrain, x, z),
    );
    expect(skirt.slopeReliefM).toBeGreaterThan(0.5);
    expect(skirt.skirtBottomElevationM).toBeLessThan(skirt.minGroundElevationM);
  });

  it('validates underpass O-Guard cutout fixture: clean hole + occlusion shell boundary', () => {
    const f = SYNTHETIC_STRESS_FIXTURES.data.underpassOguard;
    const baseTerrain: SurfaceTriangle3D[] = [
      {
        a: { x: -64, y: 37.4, z: -64 },
        b: { x: -64, y: 37.4, z: 64 },
        c: { x: 64, y: 37.4, z: 64 },
        surfaceClass: 'terrain',
        overlayId: null,
      },
      {
        a: { x: -64, y: 37.4, z: -64 },
        b: { x: 64, y: 37.4, z: 64 },
        c: { x: 64, y: 37.4, z: -64 },
        surfaceClass: 'terrain',
        overlayId: null,
      },
    ];

    const draped = drapeOverlaysOntoTerrain(baseTerrain, [
      { id: 'underpass-road', kind: 'road', priority: 10, ring: f.underpassRoadRing },
      {
        id: 'ogard-cutout',
        kind: 'cutout',
        priority: 100,
        ring: f.cutoutRing,
        cutoutFloorElevationM: f.underpassFloorElevationM,
      },
    ]);

    expect(sampleTerrainTrianglesY(draped.triangles, 0, 0)).toBeNull();
    expect(draped.cutouts).toHaveLength(1);
    expect(draped.cutouts[0]?.floorElevationM).toBe(f.underpassFloorElevationM);
    expect(f.bridgeDeckElevationM - f.underpassFloorElevationM).toBeGreaterThan(f.postedClearanceM);
  });

  it('validates curb & water NA fixture: DEM5A 0x800000 falls back to DEM10B with waterSurfaceMask (never 0 m)', () => {
    const f = SYNTHETIC_STRESS_FIXTURES.data.curbAndWater;
    const dem5aPng = buildGsiPng(f.width, f.height, (_x, y) =>
      f.waterChannelRows.includes(y) ? null : f.expectedDem5aLandElevationM,
    );
    const dem10bPng = buildGsiPng(f.width, f.height, () => f.expectedDem10bFallbackElevationM);

    const dem5a = decodeGsiDemPngTile(dem5aPng, { z: 15, x: 29099, y: 12901 }, 'dem5a_png');
    const dem10b = decodeGsiDemPngTile(dem10bPng, { z: 14, x: 14549, y: 6450 }, 'dem_png');
    const resolved = resolveDem5aWithDem10bFallback(dem5a, dem10b);

    expect(resolved.stats.unresolvedNaCount).toBe(0);
    expect(resolved.stats.waterMaskPixelCount).toBe(f.waterChannelRows.length * f.width);
    for (const row of f.waterChannelRows) {
      const idx = row * f.width;
      expect(resolved.waterSurfaceMask[idx]).toBe(1);
      expect(resolved.sourceMask[idx]).toBe(DEM_SOURCE_DEM10B_FALLBACK);
      expect(resolved.heightsM[idx]).toBeCloseTo(f.expectedDem10bFallbackElevationM, 2);
      expect(resolved.heightsM[idx]).not.toBe(0);
    }
  });

  it('rejects 169-deg and 180-deg abnormal topology fixtures via @senkiro/rail-3d-core', () => {
    const f = SYNTHETIC_STRESS_FIXTURES.data.abnormalTopology180;
    for (const badTrack of [f.reversal169Input, f.reversal180Input]) {
      try {
        compilePhysicalTrack(badTrack);
        expect.unreachable(`Expected ${f.expectedRejectionCode}`);
      } catch (err) {
        expect(err).toBeInstanceOf(TrackTopologyError);
        expect((err as TrackTopologyError).code).toBe(f.expectedRejectionCode);
      }
    }
  });

  it('validates cross-chunk seam fixture: 2x2 256 m sloped grid seam error <= 0.02 m', async () => {
    const f = SYNTHETIC_STRESS_FIXTURES.data.crossChunkSeam;
    const baseInput = await buildShinOkuboShinjukuCompileInput();
    const compiled = compileCorridorPackage({
      ...baseInput,
      corridorId: f.id,
      dataNature: 'synthetic',
      assetTag: 'synthetic-stress-fixture',
      terrainGrid: {
        ...f.bounds,
        sampleElevationTpM: (x, z) => f.baseElevationTpM + f.gradeX * x + f.gradeZ * z,
      },
      overlays: [],
      buildings: [],
      trees: [],
      tileSizeM: f.tileSizeM,
    });

    expect(compiled.manifest.chunks).toHaveLength(4);
    expect(compiled.manifest.summary.maxCrossChunkSeamErrorM).toBeLessThanOrEqual(
      f.maxAllowedSeamErrorM,
    );
  });
});

describe('M3 · Shin-Okubo -> Shinjuku compiled corridor pack (determinism, seam <= 0.02 m & license gate)', () => {
  it('matches committed assets byte-for-byte on two independent recompilations and meets all M3 acceptance gates', async () => {
    const [runA, runB] = await Promise.all([
      compileShinOkuboShinjukuCorridor(),
      compileShinOkuboShinjukuCorridor(),
    ]);

    // 1. Byte-for-byte identical hashes across repeated builds
    expect(runA.manifestSha256).toBe(runB.manifestSha256);
    expect(runA.manifestCanonicalJson).toBe(runB.manifestCanonicalJson);
    expect(runA.rtreeCanonicalJson).toBe(runB.rtreeCanonicalJson);
    expect(runA.conflictsCanonicalJson).toBe(runB.conflictsCanonicalJson);

    // 2. Committed TypeScript bundle matches fresh compile byte-for-byte
    const pack = SHIN_OKUBO_SHINJUKU_CORRIDOR_PACK.data;
    expect(pack.manifestSha256).toBe(runA.manifestSha256);
    expect(computeContentSha256(canonicalizeJson(pack.manifest))).toBe(runA.manifestSha256);
    expect(computeContentSha256(canonicalizeJson(pack.rtree))).toBe(runA.manifest.rtreeSha256);
    expect(computeContentSha256(canonicalizeJson(pack.conflicts))).toBe(
      runA.manifest.conflictsSha256,
    );

    // 3. Committed on-disk JSON artifacts in assets/shin-okubo-shinjuku/ match every chunk SHA-256
    const diskManifest = JSON.parse(
      await readFile(resolve(ASSETS_DIR, 'manifest.json'), 'utf8'),
    ) as unknown;
    expect(computeContentSha256(canonicalizeJson(diskManifest))).toBe(runA.manifestSha256);

    for (const desc of pack.manifest.chunks) {
      const memChunk = getCorridorChunk(desc.chunkId);
      expect(memChunk).toBeDefined();
      const diskChunk = JSON.parse(
        await readFile(resolve(ASSETS_DIR, desc.contentUri), 'utf8'),
      ) as unknown;
      expect(computeContentSha256(canonicalizeJson(diskChunk))).toBe(desc.sha256);
    }

    // 4. Hard M3 acceptance metrics
    expect(pack.manifest.tileSizeM).toBe(256);
    expect(pack.manifest.northStagingBufferFromCp02M).toBeGreaterThanOrEqual(220);
    expect(pack.manifest.railTopElevationM).toBeNull();
    expect(pack.manifest.summary.maxCrossChunkSeamErrorM).toBeLessThanOrEqual(0.02);
    expect(pack.manifest.summary.maxDrapeResidualM).toBeLessThan(1e-5);
    expect(pack.manifest.summary.avoidedProceduralCount).toBe(2);
    expect(pack.conflicts.coordinatesMutatedCount).toBe(0);
    expect(pack.manifest.summary.totalCutouts).toBeGreaterThanOrEqual(2);
    expect(pack.manifest.attributions.length).toBeGreaterThanOrEqual(5);

    // 5. Browser-safe R-tree spatial query around Shinjuku O-Guard (x=-64, z=142, r=300 m)
    const nearby = queryCorridorChunksByRadius(-64, 142, 300);
    expect(nearby.length).toBeGreaterThanOrEqual(4);
    // Two full recompilations: past the default five seconds on a busy machine.
  }, 60_000);

  it('hard-aborts corridor compilation when required authorization metadata is missing', async () => {
    const input = await buildShinOkuboShinjukuCompileInput();
    const brokenRegistry = JSON.parse(JSON.stringify(input.registry)) as typeof input.registry;
    const target = brokenRegistry.sources.find(
      (s) => s.id === 'sk:source:plateau:13104-bldg-lod2-2025',
    ) as unknown as Record<string, unknown>;
    target.attributionText = '';

    expect(() =>
      compileCorridorPackage({
        ...input,
        registry: brokenRegistry,
      }),
    ).toThrowError(LicenseGateError);
  });
});
