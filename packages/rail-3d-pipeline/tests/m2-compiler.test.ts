import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { sampleTrack } from '@senkiro/rail-3d-core';
import { describe, expect, it } from 'vitest';
import {
  createCoreSpatialTransformer,
  grs80GeodeticToEcef,
  HeightConversionInvariantError,
} from '../src/coords.ts';
import { compileCorridorPackage } from '../src/corridor-compiler.ts';
import { compileCorridorTrackWithNorthBuffer } from '../src/corridor-envelope.ts';
import {
  drapeOverlaysOntoTerrain,
  generateBuildingSkirt,
  type SurfaceTriangle3D,
  sampleTerrainTrianglesY,
} from '../src/drape.ts';
import { LicenseGateError, loadSpatialSourcesRegistry } from '../src/license-gate.ts';
import { queryRTreeBbox, queryRTreeRadius } from '../src/rtree.ts';

const REGISTRY_PATH = resolve(
  import.meta.dirname,
  '../../../docs/3d-research/spatial-sources.json',
);
const W0_CONTROLS_PATH = resolve(
  import.meta.dirname,
  '../../../docs/3d-research/shinjuku-anchor-control-points.json',
);

function triAreaXZ(tri: SurfaceTriangle3D): number {
  return (
    Math.abs(
      (tri.b.x - tri.a.x) * (tri.c.z - tri.a.z) - (tri.b.z - tri.a.z) * (tri.c.x - tri.a.x),
    ) * 0.5
  );
}

describe('M2 · @senkiro/rail-3d-core integration & CP-02 220 m north staging buffer', () => {
  it('wires Zone IX double-precision projection, anti-double-deduction, and 256 m tile-local Float32 quantization', () => {
    const transformer = createCoreSpatialTransformer({ geoidUndulationM: 36.7 });
    expect(transformer.frameId).toBe('tokyo-corridor-ix-tp-2024');
    expect(transformer.transformVersion).toContain('rail-3d-core');

    // Zone IX round-trip <= 0.01 m (actually ~1e-8 m)
    const z9 = transformer.geodeticToZone9(139.7002, 35.7007);
    const back = transformer.zone9ToGeodetic(z9);
    expect(Math.abs(back.lonDeg - 139.7002)).toBeLessThan(1e-10);
    expect(Math.abs(back.latDeg - 35.7007)).toBeLessThan(1e-10);

    // ECEF -> Corridor Local -> Tile-Local Float32 -> Decode round-trip
    const ecef = grs80GeodeticToEcef(139.7005, 35.695, 74.2); // ~37.5 m TP
    const local = transformer.ecefToCorridorLocal(ecef);
    expect(local.xEastM).toBeCloseTo(0, 4);
    expect(local.zSouthM).toBeCloseTo(0, 4);
    expect(local.yTpM ?? 0).toBeCloseTo(37.5, 4);

    const tile = transformer.tileIndexFor({ x: 127.9, y: 37.5, z: -127.9 }, 256);
    const q = transformer.quantizeToTileLocal({ x: 127.9, y: 37.5, z: -127.9 }, tile, 256);
    const decoded = transformer.decodeFromTileLocal(q, tile, 256);
    expect(Math.abs(decoded.x - 127.9)).toBeLessThan(1e-4);
    expect(Math.abs(decoded.y - 37.5)).toBeLessThan(1e-4);
    expect(Math.abs(decoded.z - -127.9)).toBeLessThan(1e-4);

    // Anti-double-deduction invariant enforced via @senkiro/rail-3d-core
    expect(() =>
      transformer.ellipsoidalToOrthometric({
        lonDeg: 139.7005,
        latDeg: 35.695,
        heightM: 37.5,
        heightKind: 'orthometric_tp',
        geoidModelApplied: null,
      }),
    ).toThrowError(HeightConversionInvariantError);
  });

  it('compiles W0-S2 corridor track with >= 220 m north staging buffer ahead of Shin-Okubo CP-02', async () => {
    const evidence = JSON.parse(await readFile(W0_CONTROLS_PATH, 'utf8')) as unknown;
    const buffered = compileCorridorTrackWithNorthBuffer(evidence, {
      northBufferFromCp02M: 240,
    });

    expect(buffered.northBufferFromCp02M).toBeGreaterThanOrEqual(220);
    expect(buffered.cp02ArcSM).toBeGreaterThanOrEqual(240 - 0.1);
    expect(buffered.northExtensionBeyondCp01M).toBeGreaterThan(180);

    // Entire 220 m 11-car consist fits cleanly on [cp02ArcSM - 220, cp02ArcSM] without out-of-bounds error
    const tailPose = sampleTrack(buffered.track, buffered.cp02ArcSM - 220);
    const leadPose = sampleTrack(buffered.track, buffered.cp02ArcSM);
    expect(tailPose.position.z).toBeLessThan(leadPose.position.z);
    expect(leadPose.position.z - tailPose.position.z).toBeGreaterThan(215);

    // Rejects insufficient north buffer < 220 m
    expect(() =>
      compileCorridorTrackWithNorthBuffer(evidence, { northBufferFromCp02M: 120 }),
    ).toThrow(RangeError);
  });
});

describe('M2 · Co-triangulated surface draping, building slope skirts & underpass cutouts', () => {
  it('splits road, sidewalk, curb, and O-Guard cutout directly into sloped terrain with near-zero residual and zero Z-fighting overlap', () => {
    // 100 x 100 m sloped plane: y = 32.0 + 0.03 * x + 0.02 * z
    const elev = (x: number, z: number): number => 32.0 + 0.03 * x + 0.02 * z;
    const baseTerrain: SurfaceTriangle3D[] = [
      {
        a: { x: 0, y: elev(0, 0), z: 0 },
        b: { x: 0, y: elev(0, 100), z: 100 },
        c: { x: 100, y: elev(100, 100), z: 100 },
        surfaceClass: 'terrain',
        overlayId: null,
      },
      {
        a: { x: 0, y: elev(0, 0), z: 0 },
        b: { x: 100, y: elev(100, 100), z: 100 },
        c: { x: 100, y: elev(100, 0), z: 0 },
        surfaceClass: 'terrain',
        overlayId: null,
      },
    ];

    const draped = drapeOverlaysOntoTerrain(baseTerrain, [
      {
        id: 'road:ome-kaido',
        kind: 'road',
        priority: 10,
        ring: [
          { x: 10, z: 30 },
          { x: 90, z: 30 },
          { x: 90, z: 50 },
          { x: 10, z: 50 },
        ],
      },
      {
        id: 'sidewalk:ome-north',
        kind: 'sidewalk',
        priority: 20,
        ring: [
          { x: 10, z: 26 },
          { x: 90, z: 26 },
          { x: 90, z: 30 },
          { x: 10, z: 30 },
        ],
      },
      {
        id: 'curb:ome-north',
        kind: 'curb',
        priority: 30,
        ring: [
          { x: 10, z: 29.5 },
          { x: 90, z: 29.5 },
          { x: 90, z: 30.2 },
          { x: 10, z: 30.2 },
        ],
      },
      {
        id: 'cutout:ogard-underpass',
        kind: 'cutout',
        priority: 100,
        cutoutFloorElevationM: 31.5,
        ring: [
          { x: 40, z: 35 },
          { x: 60, z: 35 },
          { x: 60, z: 45 },
          { x: 40, z: 45 },
        ],
      },
    ]);

    // Zero Z-fighting: total area equals base 10,000 m^2 minus cutout 200 m^2 = 9,800 m^2!
    const totalArea = draped.triangles.reduce((sum, t) => sum + triAreaXZ(t), 0);
    expect(totalArea).toBeCloseTo(9800, 2);

    // Near-zero barycentric residual on sloped terrain
    expect(draped.maxBarycentricResidualM).toBeLessThan(1e-6);
    expect(draped.countsBySurface.road).toBeGreaterThan(0);
    expect(draped.countsBySurface.sidewalk).toBeGreaterThan(0);
    expect(draped.countsBySurface.curb).toBeGreaterThan(0);

    // Inside cutout (50, 40) no terrain triangles exist
    expect(sampleTerrainTrianglesY(draped.triangles, 50, 40)).toBeNull();
    expect(draped.cutouts).toHaveLength(1);
    expect(draped.cutouts[0]?.boundaryEdges).toHaveLength(4);
    expect(draped.cutouts[0]?.floorElevationM).toBe(31.5);

    // Building slope skirt adapts without flattening terrain
    const skirt = generateBuildingSkirt(
      {
        id: 'bldg:slope-test',
        footprint: [
          { x: 10, z: 60 },
          { x: 30, z: 60 },
          { x: 30, z: 80 },
          { x: 10, z: 80 },
        ],
        roofElevationM: 52.0,
        skirtEmbedM: 0.5,
      },
      (x, z) => sampleTerrainTrianglesY(baseTerrain, x, z),
    );
    expect(skirt.slopeReliefM).toBeCloseTo(0.03 * 20 + 0.02 * 20, 4);
    expect(skirt.skirtBottomElevationM).toBeCloseTo(skirt.minGroundElevationM - 0.5, 4);
    expect(skirt.skirtTriangles).toHaveLength(8);
  });
});

describe('M2 · Full 256 m (128/256/512 m) corridor compiler, conflicts.json, R-tree & determinism', () => {
  it('compiles deterministically byte-for-byte, keeps cross-chunk seams <= 0.02 m, avoids procedural obstacles, and records trusted conflicts without altering coordinates', async () => {
    const { registry, registrySha256 } = await loadSpatialSourcesRegistry(REGISTRY_PATH);
    const evidence = JSON.parse(await readFile(W0_CONTROLS_PATH, 'utf8')) as unknown;
    const buffered = compileCorridorTrackWithNorthBuffer(evidence, { northBufferFromCp02M: 240 });

    const commonInput = {
      corridorId: 'test-shinjuku-m2',
      dataNature: 'synthetic' as const,
      assetTag: 'synthetic-stress-fixture' as const,
      registry,
      registrySha256,
      sourceInputs: [
        { sourceId: 'sk:source:plateau:13104-bldg-lod2-2025' },
        { sourceId: 'sk:source:plateau:13104-tran-lod3-2025' },
        { sourceId: 'sk:source:jp:gsi-dem5a-png', observedHash: 'a'.repeat(64) },
        { sourceId: 'sk:source:jp:gsi-dem10b-png', observedHash: 'b'.repeat(64) },
      ],
      catalogRecordUrl: 'https://assets.cms.plateau.reearth.io/assets/00/tileset.json',
      tilesetJsonCanonicalHash: 'c'.repeat(64),
      gsiTileSha256: ['a'.repeat(64), 'b'.repeat(64)],
      track: buffered.track,
      northStagingBufferFromCp02M: buffered.northBufferFromCp02M,
      terrainGrid: {
        minX: -256,
        maxX: 256,
        minZ: -256,
        maxZ: 256,
        cellSizeM: 64,
        sampleElevationTpM: (x: number, z: number) => 35.0 + 0.01 * x - 0.005 * z,
      },
      overlays: [
        {
          id: 'road:test-cross',
          kind: 'road' as const,
          priority: 10,
          ring: [
            { x: -120, z: -20 },
            { x: 120, z: -20 },
            { x: 120, z: 20 },
            { x: -120, z: 20 },
          ],
        },
      ],
      buildings: [
        // Procedural building colliding with track near z=0 (track x ~ -80..-99 around CP-05/CP-06) -> auto-avoided
        {
          id: 'proc:bldg-on-track',
          gmlId: null,
          sourceId: 'sk:source:senkiro:procedural-pbr-3d',
          kind: 'procedural_building' as const,
          footprint: [
            { x: -102, z: -40 },
            { x: -94, z: -40 },
            { x: -94, z: -20 },
            { x: -102, z: -20 },
          ],
          roofElevationM: 52.0,
        },
        // Trusted PLATEAU building overlapping track -> NOT moved, emitted to conflicts.json
        {
          id: 'plateau:trusted-intrusion',
          gmlId: 'bldg_13104_conflict_01',
          sourceId: 'sk:source:plateau:13104-bldg-lod2-2025',
          kind: 'trusted_plateau_building' as const,
          footprint: [
            { x: -103, z: -10 },
            { x: -93, z: -10 },
            { x: -93, z: 10 },
            { x: -103, z: 10 },
          ],
          roofElevationM: 56.0,
        },
        // Two overlapping trusted PLATEAU buildings far from track -> pairwise conflict, untouched coords
        {
          id: 'plateau:pair-a',
          gmlId: 'bldg_13104_pair_a',
          sourceId: 'sk:source:plateau:13104-bldg-lod2-2025',
          kind: 'trusted_plateau_building' as const,
          footprint: [
            { x: 60, z: 60 },
            { x: 90, z: 60 },
            { x: 90, z: 90 },
            { x: 60, z: 90 },
          ],
          roofElevationM: 60.0,
        },
        {
          id: 'plateau:pair-b',
          gmlId: 'bldg_13104_pair_b',
          sourceId: 'sk:source:plateau:13104-bldg-lod2-2025',
          kind: 'trusted_plateau_building' as const,
          footprint: [
            { x: 80, z: 70 },
            { x: 110, z: 70 },
            { x: 110, z: 100 },
            { x: 80, z: 100 },
          ],
          roofElevationM: 55.0,
        },
      ],
      trees: [
        // Procedural tree on track -> auto-avoided
        {
          id: 'proc:tree-on-track',
          sourceId: 'sk:source:senkiro:procedural-pbr-3d',
          x: -98,
          z: -30,
          canopyRadiusM: 4,
          heightM: 12,
        },
        // Safe tree far from track -> retained
        {
          id: 'proc:tree-safe',
          sourceId: 'sk:source:senkiro:procedural-pbr-3d',
          x: 140,
          z: 140,
          canopyRadiusM: 3,
          heightM: 9,
        },
      ],
      tileSizeM: 256 as const,
    };

    const run1 = compileCorridorPackage(commonInput);
    const run2 = compileCorridorPackage(commonInput);

    // Byte-for-byte determinism across identical builds
    expect(run1.manifestSha256).toBe(run2.manifestSha256);
    expect(run1.manifestCanonicalJson).toBe(run2.manifestCanonicalJson);
    expect(run1.rtreeCanonicalJson).toBe(run2.rtreeCanonicalJson);
    expect(run1.conflictsCanonicalJson).toBe(run2.conflictsCanonicalJson);
    expect(run1.manifest.buildKey).toBe(run2.manifest.buildKey);

    // 2x2 grid of 256 m chunks
    expect(run1.manifest.chunks).toHaveLength(4);
    expect(run1.manifest.summary.maxCrossChunkSeamErrorM).toBeLessThanOrEqual(0.02);
    expect(run1.manifest.summary.maxCrossChunkSeamErrorM).toBeLessThan(1e-3);
    expect(run1.manifest.summary.maxDrapeResidualM).toBeLessThan(1e-5);

    // Procedural avoidance vs trusted conflict audit (coordinates untouched!)
    expect(run1.conflicts.avoidedProceduralCount).toBe(2);
    expect(run1.conflicts.coordinatesMutatedCount).toBe(0);
    expect(run1.conflicts.totalConflicts).toBe(2);
    expect(run1.conflicts.conflicts.map((c) => c.category).sort()).toEqual([
      'rail_envelope_intrusion',
      'trusted_feature_overlap',
    ]);
    expect(run1.manifest.summary.totalTrees).toBe(1);
    expect(run1.manifest.summary.totalBuildings).toBe(3); // 3 trusted retained, 1 procedural avoided

    // R-tree spatial queries
    const hitSingle = queryRTreeBbox(run1.rtree, { minX: 10, minZ: 10, maxX: 50, maxZ: 50 });
    expect(hitSingle.map((e) => e.id)).toEqual(['chunk_256_0_0']);
    const hitRadius = queryRTreeRadius(run1.rtree, 0, 0, 10);
    expect(hitRadius).toHaveLength(4);

    // Tile-size benchmark switch: 128 m (16 chunks) & 512 m (1 chunk)
    const run128 = compileCorridorPackage({ ...commonInput, tileSizeM: 128 });
    const run512 = compileCorridorPackage({
      ...commonInput,
      tileSizeM: 512,
      terrainGrid: { ...commonInput.terrainGrid, minX: 0, maxX: 512, minZ: 0, maxZ: 512 },
    });
    expect(run128.manifest.chunks).toHaveLength(16);
    expect(run128.manifest.summary.maxCrossChunkSeamErrorM).toBeLessThanOrEqual(0.02);
    expect(run512.manifest.chunks).toHaveLength(1);

    // Hard license gate blocks ODbL input during compilation
    expect(() =>
      compileCorridorPackage({
        ...commonInput,
        sourceInputs: [{ sourceId: 'sk:source:jp:osm-geofabrik-basemap' }],
      }),
    ).toThrowError(LicenseGateError);
  });
});
