import type { LocalMetricPosition, PhysicalTrack } from '@senkiro/contracts';
import {
  canonicalizeJson,
  computeBuildKey,
  computeCanonicalJsonSha256,
  computeContentSha256,
} from './build-key.ts';
import {
  buildRailClearanceEnvelope,
  type ConflictsManifest,
  evaluateRailClearanceAndConflicts,
  type RailEnvelopeOptions,
  type SpatialObstacleCandidate,
} from './clearance.ts';
import {
  type CorridorTileSizeM,
  createCoreSpatialTransformer,
  decodeFromTile,
  quantizeForTile,
  type SpatialCoordinateTransformer,
} from './coords.ts';
import {
  type BuildingSkirtInput,
  type CutoutShellBoundary,
  clipTriangleToChunkRect,
  drapeOverlaysOntoTerrain,
  generateBuildingSkirt,
  type SurfaceClass,
  type SurfaceOverlayPolygon,
  type SurfaceTriangle3D,
  sampleTerrainTrianglesY,
  type Vec2XZ,
} from './drape.ts';
import {
  type CompileSourceInput,
  enforceLicenseGate,
  type LicenseGateOptions,
  type LicenseGateReport,
  type SpatialSourcesRegistry,
  type VerifiedSourceRecord,
} from './license-gate.ts';
import { type Bbox2D, buildRTree, type RTreeEntry, type SerializedRTree } from './rtree.ts';

export const PIPELINE_TOOLCHAIN_VERSION = '@senkiro/rail-3d-pipeline@0.1.0-m2';
export const CORRIDOR_MANIFEST_SCHEMA_VERSION = '1.0.0' as const;

export interface CorridorBuildingSpec {
  readonly id: string;
  readonly gmlId: string | null;
  readonly sourceId: string;
  readonly kind: 'procedural_building' | 'trusted_plateau_building' | 'trusted_plateau_bridge';
  readonly footprint: readonly Vec2XZ[];
  readonly roofElevationM: number;
  readonly baseElevationM?: number;
  readonly usage?: string;
  readonly storeysAboveGround?: number | null;
  readonly isIntentionalGradeSeparation?: boolean;
}

export interface CorridorTreeSpec {
  readonly id: string;
  readonly sourceId: string;
  readonly x: number;
  readonly z: number;
  readonly canopyRadiusM: number;
  readonly heightM: number;
}

export interface TerrainGridSpec {
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
  /** Grid spacing in meters; must evenly divide `tileSizeM` (default `32 m` or `16 m`). */
  readonly cellSizeM: number;
  /** Returns TP orthometric height `H` in meters at corridor local `(x, z)` (strictly TP, never re-deducts N). */
  readonly sampleElevationTpM: (x: number, z: number) => number;
  /** Optional predicate identifying DEM5A `0x800000` water pixels filled by DEM10B. */
  readonly isWaterSurface?: (x: number, z: number) => boolean;
}

export interface CompileCorridorInput {
  readonly corridorId: string;
  readonly dataNature: 'derived' | 'synthetic';
  readonly assetTag: 'corridor-compiled-pack' | 'synthetic-stress-fixture';
  readonly registry: SpatialSourcesRegistry;
  readonly registrySha256?: string;
  readonly sourceInputs: readonly CompileSourceInput[];
  readonly licenseGateOptions?: LicenseGateOptions;
  readonly catalogRecordUrl: string;
  readonly tilesetJsonCanonicalHash: string;
  readonly gsiTileSha256: string | readonly string[];
  readonly track: PhysicalTrack;
  readonly northStagingBufferFromCp02M: number;
  readonly terrainGrid: TerrainGridSpec;
  readonly overlays: readonly SurfaceOverlayPolygon[];
  readonly buildings: readonly CorridorBuildingSpec[];
  readonly trees?: readonly CorridorTreeSpec[];
  /** Chunk size switch: `128 | 256 | 512` m (default `256`). */
  readonly tileSizeM?: CorridorTileSizeM;
  readonly transformer?: SpatialCoordinateTransformer;
  readonly railEnvelopeOptions?: RailEnvelopeOptions;
  readonly previousManifestSha256?: string | null;
}

export interface QuantizedSurfaceTriangle {
  /** Tile-local Float32 vertex coordinates `[ax, ay, az, bx, by, bz, cx, cy, cz]`. */
  readonly v: readonly [number, number, number, number, number, number, number, number, number];
  readonly surface: SurfaceClass;
  readonly overlayId: string | null;
}

export interface QuantizedBuildingChunkRecord {
  readonly id: string;
  readonly gmlId: string | null;
  readonly sourceId: string;
  readonly kind: 'procedural_building' | 'trusted_plateau_building' | 'trusted_plateau_bridge';
  readonly usage: string | null;
  readonly storeysAboveGround: number | null;
  /** Tile-local Float32 2D footprint `[x0, z0, x1, z1, ...]`. */
  readonly footprintLocalXZ: readonly number[];
  readonly roofElevationM: number;
  /** Isolated elevation column (`spatial-frame-spec.md` §3.2). */
  readonly buildingPadElevationM: number;
  readonly skirtBottomElevationM: number;
  readonly slopeReliefM: number;
  /** Tile-local Float32 skirt wall triangles `[ax, ay, az, bx, by, bz, cx, cy, cz]`. */
  readonly skirtTriangles: readonly (readonly [
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
  ])[];
}

export interface QuantizedTreeInstance {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly canopyRadiusM: number;
  readonly heightM: number;
}

export interface CompiledCorridorChunk {
  readonly schemaVersion: '1.0.0';
  readonly chunkId: string;
  readonly ix: number;
  readonly iz: number;
  readonly tileSizeM: CorridorTileSizeM;
  readonly centerLocal: LocalMetricPosition;
  readonly bbox2D: Bbox2D;
  readonly surfaceTriangles: readonly QuantizedSurfaceTriangle[];
  readonly buildings: readonly QuantizedBuildingChunkRecord[];
  readonly trees: readonly QuantizedTreeInstance[];
  readonly cutouts: readonly CutoutShellBoundary[];
  readonly waterSurfaceTriangles: number;
}

export interface ManifestChunkDescriptor {
  readonly chunkId: string;
  readonly ix: number;
  readonly iz: number;
  readonly contentUri: string;
  readonly sha256: string;
  readonly byteLength: number;
  readonly centerLocal: LocalMetricPosition;
  readonly bbox2D: Bbox2D;
  readonly triangleCount: number;
  readonly buildingCount: number;
  readonly treeCount: number;
  readonly cutoutCount: number;
  readonly waterSurfaceTriangles: number;
}

export interface CorridorPackageManifest {
  readonly schemaVersion: '1.0.0';
  readonly corridorId: string;
  readonly dataNature: 'derived' | 'synthetic';
  readonly assetTag: 'corridor-compiled-pack' | 'synthetic-stress-fixture';
  readonly frameId: string;
  readonly horizontalCRS: 'EPSG:6677';
  readonly verticalDatum: 'TP';
  readonly tileSizeM: CorridorTileSizeM;
  readonly toolchainVersion: string;
  readonly transformVersion: string;
  readonly buildKey: string;
  readonly northStagingBufferFromCp02M: number;
  readonly physicalTrackId: string;
  readonly railTopElevationM: null;
  readonly corridorBbox2D: Bbox2D;
  readonly rollbackPointer: {
    readonly previousManifestSha256: string | null;
    readonly manifestContentSha256: string;
  };
  readonly rtreeSha256: string;
  readonly conflictsSha256: string;
  readonly catalogSnapshotSha256: string;
  readonly licenseRegistrySha256: string;
  readonly attributions: readonly string[];
  readonly verifiedSources: readonly VerifiedSourceRecord[];
  readonly summary: {
    readonly chunkCount: number;
    readonly totalChunkBytes: number;
    readonly averageChunkBytes: number;
    readonly maxChunkBytes: number;
    readonly totalSurfaceTriangles: number;
    readonly totalBuildings: number;
    readonly totalTrees: number;
    readonly totalCutouts: number;
    readonly avoidedProceduralCount: number;
    readonly conflictCount: number;
    readonly maxDrapeResidualM: number;
    readonly maxCrossChunkSeamErrorM: number;
  };
  readonly chunks: readonly ManifestChunkDescriptor[];
}

export interface CompileTelemetry {
  readonly cpuDurationMs: number;
  readonly peakRssBytes: number;
}

export interface CompiledCorridorPackage {
  readonly manifest: CorridorPackageManifest;
  readonly manifestCanonicalJson: string;
  readonly manifestSha256: string;
  readonly rtree: SerializedRTree;
  readonly rtreeCanonicalJson: string;
  readonly conflicts: ConflictsManifest;
  readonly conflictsCanonicalJson: string;
  readonly chunksById: Readonly<Record<string, CompiledCorridorChunk>>;
  readonly chunkJsonById: Readonly<Record<string, string>>;
  readonly licenseReport: LicenseGateReport;
  readonly telemetry: CompileTelemetry;
}

function buildWorldSnappedTerrainTriangles(
  grid: TerrainGridSpec,
  tileSizeM: CorridorTileSizeM,
): readonly SurfaceTriangle3D[] {
  const step = grid.cellSizeM;
  if (!Number.isFinite(step) || step <= 0) {
    throw new RangeError(`Invalid terrain grid cellSizeM: ${step}`);
  }
  const snappedMinX = Math.floor(grid.minX / tileSizeM) * tileSizeM;
  const snappedMaxX = Math.ceil(grid.maxX / tileSizeM) * tileSizeM;
  const snappedMinZ = Math.floor(grid.minZ / tileSizeM) * tileSizeM;
  const snappedMaxZ = Math.ceil(grid.maxZ / tileSizeM) * tileSizeM;

  const nx = Math.max(1, Math.round((snappedMaxX - snappedMinX) / step));
  const nz = Math.max(1, Math.round((snappedMaxZ - snappedMinZ) / step));

  // Pre-sample exact Float64 heights at every shared grid node (so adjacent cells/chunks share bit-exact Y).
  const heights: number[][] = [];
  for (let iz = 0; iz <= nz; iz += 1) {
    const z = snappedMinZ + iz * step;
    const row: number[] = [];
    for (let ix = 0; ix <= nx; ix += 1) {
      const x = snappedMinX + ix * step;
      row.push(grid.sampleElevationTpM(x, z));
    }
    heights.push(row);
  }

  const triangles: SurfaceTriangle3D[] = [];
  for (let iz = 0; iz < nz; iz += 1) {
    const z0 = snappedMinZ + iz * step;
    const z1 = snappedMinZ + (iz + 1) * step;
    const row0 = heights[iz] as number[];
    const row1 = heights[iz + 1] as number[];

    for (let ix = 0; ix < nx; ix += 1) {
      const x0 = snappedMinX + ix * step;
      const x1 = snappedMinX + (ix + 1) * step;

      const p00: LocalMetricPosition = { x: x0, y: row0[ix] as number, z: z0 };
      const p10: LocalMetricPosition = { x: x1, y: row0[ix + 1] as number, z: z0 };
      const p01: LocalMetricPosition = { x: x0, y: row1[ix] as number, z: z1 };
      const p11: LocalMetricPosition = { x: x1, y: row1[ix + 1] as number, z: z1 };

      const cx = (x0 + x1) * 0.5;
      const cz = (z0 + z1) * 0.5;
      const water = grid.isWaterSurface?.(cx, cz) === true;
      const surfaceClass: SurfaceClass = water ? 'water' : 'terrain';

      triangles.push(
        { a: p00, b: p01, c: p11, surfaceClass, overlayId: null },
        { a: p00, b: p11, c: p10, surfaceClass, overlayId: null },
      );
    }
  }

  return triangles;
}

function footprintBbox(ring: readonly Vec2XZ[]): Bbox2D {
  let minX = Number.POSITIVE_INFINITY;
  let minZ = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxZ = Number.NEGATIVE_INFINITY;
  for (const pt of ring) {
    if (pt.x < minX) {
      minX = pt.x;
    }
    if (pt.z < minZ) {
      minZ = pt.z;
    }
    if (pt.x > maxX) {
      maxX = pt.x;
    }
    if (pt.z > maxZ) {
      maxZ = pt.z;
    }
  }
  return { minX, minZ, maxX, maxZ };
}

function roundQuantizedNumber(n: number): number {
  const f = Math.fround(n);
  return Object.is(f, -0) ? 0 : f;
}

/**
 * Measures the worst-case elevation difference (meters) between neighboring chunks along every
 * shared boundary line (`X = k * tileSizeM` or `Z = k * tileSizeM`) after decoding tile-local Float32.
 */
export function measureCrossChunkSeamErrorM(
  chunks: readonly CompiledCorridorChunk[],
  tileSizeM: CorridorTileSizeM,
): number {
  // Collect decoded boundary points keyed by snapped (x, z) millimeter grid per chunk.
  const pointHeightsByKey = new Map<string, number[]>();

  const recordBoundaryPoint = (worldX: number, worldY: number, worldZ: number): void => {
    const onXSeam = Math.abs(worldX / tileSizeM - Math.round(worldX / tileSizeM)) < 1e-4;
    const onZSeam = Math.abs(worldZ / tileSizeM - Math.round(worldZ / tileSizeM)) < 1e-4;
    if (!onXSeam && !onZSeam) {
      return;
    }
    const key = `${Math.round(worldX * 1000)}:${Math.round(worldZ * 1000)}`;
    const list = pointHeightsByKey.get(key);
    if (list === undefined) {
      pointHeightsByKey.set(key, [worldY]);
    } else {
      list.push(worldY);
    }
  };

  for (const chunk of chunks) {
    const tile = { ix: chunk.ix, iz: chunk.iz };
    for (const tri of chunk.surfaceTriangles) {
      for (let k = 0; k < 3; k += 1) {
        const decoded = decodeFromTile(
          {
            x: tri.v[k * 3] as number,
            y: tri.v[k * 3 + 1] as number,
            z: tri.v[k * 3 + 2] as number,
          },
          tile,
          tileSizeM,
        );
        recordBoundaryPoint(decoded.x, decoded.y, decoded.z);
      }
    }
  }

  let maxDiffM = 0;
  for (const ys of pointHeightsByKey.values()) {
    if (ys.length < 2) {
      continue;
    }
    let minY = Number.POSITIVE_INFINITY;
    let maxY = Number.NEGATIVE_INFINITY;
    for (const y of ys) {
      if (y < minY) {
        minY = y;
      }
      if (y > maxY) {
        maxY = y;
      }
    }
    const diff = maxY - minY;
    if (diff > maxDiffM) {
      maxDiffM = diff;
    }
  }
  return maxDiffM;
}

/**
 * Full M2 offline corridor compiler:
 * License gate -> `@senkiro/rail-3d-core` projection & 256 m (or 128/512 m) tile-local Float32 ->
 * co-triangulated surface draping & cutouts -> rail clearance avoidance & `conflicts.json` ->
 * building slope skirts -> content-addressed chunks + STR R-tree + read-only `manifest.json`.
 */
export function compileCorridorPackage(input: CompileCorridorInput): CompiledCorridorPackage {
  const startTimeMs = performance.now();
  const tileSizeM: CorridorTileSizeM = input.tileSizeM ?? 256;
  const transformer = input.transformer ?? createCoreSpatialTransformer();

  // 1. Authorization & ODbL hard gate (fail-closed)
  const licenseReport = enforceLicenseGate(
    input.registry,
    input.sourceInputs,
    input.licenseGateOptions,
    input.registrySha256,
  );

  // 2. Build world-snapped base terrain mesh and co-triangulate overlays + cutouts
  const baseTerrain = buildWorldSnappedTerrainTriangles(input.terrainGrid, tileSizeM);
  const draped = drapeOverlaysOntoTerrain(baseTerrain, input.overlays);

  // 3. Build rail clearance envelope & evaluate procedural avoidance vs trusted conflicts
  const envelope = buildRailClearanceEnvelope(input.track, input.railEnvelopeOptions);
  const sampleGround = (x: number, z: number): number | null =>
    sampleTerrainTrianglesY(baseTerrain, x, z) ?? input.terrainGrid.sampleElevationTpM(x, z);

  const obstacleCandidates: SpatialObstacleCandidate[] = [];
  const buildingById = new Map<string, CorridorBuildingSpec>();
  for (const bldg of input.buildings) {
    buildingById.set(bldg.id, bldg);
    const box = footprintBbox(bldg.footprint);
    const centerGround =
      sampleGround((box.minX + box.maxX) * 0.5, (box.minZ + box.maxZ) * 0.5) ?? 0;
    const baseY = bldg.baseElevationM ?? centerGround;
    obstacleCandidates.push({
      id: bldg.id,
      gmlId: bldg.gmlId,
      sourceId: bldg.sourceId,
      kind: bldg.kind,
      bbox2D: box,
      minElevationM: baseY,
      maxElevationM: bldg.roofElevationM,
      ...(bldg.isIntentionalGradeSeparation !== undefined
        ? { isIntentionalGradeSeparation: bldg.isIntentionalGradeSeparation }
        : {}),
    });
  }

  const treeById = new Map<string, CorridorTreeSpec>();
  for (const tree of input.trees ?? []) {
    treeById.set(tree.id, tree);
    const groundY = sampleGround(tree.x, tree.z) ?? 0;
    obstacleCandidates.push({
      id: tree.id,
      gmlId: null,
      sourceId: tree.sourceId,
      kind: 'procedural_tree',
      bbox2D: {
        minX: tree.x - tree.canopyRadiusM,
        minZ: tree.z - tree.canopyRadiusM,
        maxX: tree.x + tree.canopyRadiusM,
        maxZ: tree.z + tree.canopyRadiusM,
      },
      minElevationM: groundY,
      maxElevationM: groundY + tree.heightM,
    });
  }

  const clearance = evaluateRailClearanceAndConflicts(
    input.corridorId,
    envelope,
    obstacleCandidates,
  );
  const retainedIds = new Set(clearance.retainedObstacles.map((o) => o.id));

  // 4. Determine active chunk grid range
  const minIx = Math.floor(input.terrainGrid.minX / tileSizeM);
  const maxIx = Math.ceil(input.terrainGrid.maxX / tileSizeM) - 1;
  const minIz = Math.floor(input.terrainGrid.minZ / tileSizeM);
  const maxIz = Math.ceil(input.terrainGrid.maxZ / tileSizeM) - 1;

  const chunksList: CompiledCorridorChunk[] = [];
  const chunksById: Record<string, CompiledCorridorChunk> = {};
  const chunkJsonById: Record<string, string> = {};
  const chunkDescriptors: ManifestChunkDescriptor[] = [];
  const rtreeEntries: RTreeEntry[] = [];

  let totalSurfaceTriangles = 0;
  let totalBuildings = 0;
  let totalTrees = 0;
  let totalCutouts = 0;

  for (let iz = minIz; iz <= maxIz; iz += 1) {
    for (let ix = minIx; ix <= maxIx; ix += 1) {
      const chunkId = `chunk_${tileSizeM}_${ix}_${iz}`;
      const minX = ix * tileSizeM;
      const maxX = (ix + 1) * tileSizeM;
      const minZ = iz * tileSizeM;
      const maxZ = (iz + 1) * tileSizeM;
      const bbox2D: Bbox2D = { minX, minZ, maxX, maxZ };
      const tile = { ix, iz };
      const centerLocal = transformer.tileCenterFor(tile, tileSizeM);

      // Slice draped surface triangles to exact chunk boundaries & quantize to tile-local Float32
      const surfaceTriangles: QuantizedSurfaceTriangle[] = [];
      let waterSurfaceTriangles = 0;

      for (const tri of draped.triangles) {
        const clipped = clipTriangleToChunkRect(tri, minX, maxX, minZ, maxZ);
        for (const cTri of clipped) {
          const qa = quantizeForTile(cTri.a, tile, tileSizeM, transformer.frame);
          const qb = quantizeForTile(cTri.b, tile, tileSizeM, transformer.frame);
          const qc = quantizeForTile(cTri.c, tile, tileSizeM, transformer.frame);
          surfaceTriangles.push({
            v: [
              roundQuantizedNumber(qa.x),
              roundQuantizedNumber(qa.y),
              roundQuantizedNumber(qa.z),
              roundQuantizedNumber(qb.x),
              roundQuantizedNumber(qb.y),
              roundQuantizedNumber(qb.z),
              roundQuantizedNumber(qc.x),
              roundQuantizedNumber(qc.y),
              roundQuantizedNumber(qc.z),
            ],
            surface: cTri.surfaceClass,
            overlayId: cTri.overlayId,
          });
          if (cTri.surfaceClass === 'water') {
            waterSurfaceTriangles += 1;
          }
        }
      }

      // Assign retained buildings whose footprint centroid falls inside this chunk, with slope skirts
      const chunkBuildings: QuantizedBuildingChunkRecord[] = [];
      for (const bldg of input.buildings) {
        if (!retainedIds.has(bldg.id)) {
          continue;
        }
        const bBox = footprintBbox(bldg.footprint);
        const cx = (bBox.minX + bBox.maxX) * 0.5;
        const cz = (bBox.minZ + bBox.maxZ) * 0.5;
        if (cx < minX || cx >= maxX || cz < minZ || cz >= maxZ) {
          continue;
        }
        const skirtInput: BuildingSkirtInput = {
          id: bldg.id,
          footprint: bldg.footprint,
          roofElevationM: bldg.roofElevationM,
          ...(bldg.baseElevationM !== undefined ? { baseElevationM: bldg.baseElevationM } : {}),
        };
        const skirt = generateBuildingSkirt(skirtInput, sampleGround);
        const footprintLocalXZ: number[] = [];
        for (const pt of bldg.footprint) {
          footprintLocalXZ.push(
            roundQuantizedNumber(pt.x - centerLocal.x),
            roundQuantizedNumber(pt.z - centerLocal.z),
          );
        }
        const quantizedSkirt: [
          number,
          number,
          number,
          number,
          number,
          number,
          number,
          number,
          number,
        ][] = [];
        for (const [sa, sb, sc] of skirt.skirtTriangles) {
          const qa = quantizeForTile(sa, tile, tileSizeM, transformer.frame);
          const qb = quantizeForTile(sb, tile, tileSizeM, transformer.frame);
          const qc = quantizeForTile(sc, tile, tileSizeM, transformer.frame);
          quantizedSkirt.push([
            roundQuantizedNumber(qa.x),
            roundQuantizedNumber(qa.y),
            roundQuantizedNumber(qa.z),
            roundQuantizedNumber(qb.x),
            roundQuantizedNumber(qb.y),
            roundQuantizedNumber(qb.z),
            roundQuantizedNumber(qc.x),
            roundQuantizedNumber(qc.y),
            roundQuantizedNumber(qc.z),
          ]);
        }

        chunkBuildings.push({
          id: bldg.id,
          gmlId: bldg.gmlId,
          sourceId: bldg.sourceId,
          kind: bldg.kind,
          usage: bldg.usage ?? null,
          storeysAboveGround: bldg.storeysAboveGround ?? null,
          footprintLocalXZ,
          roofElevationM: roundQuantizedNumber(bldg.roofElevationM),
          buildingPadElevationM: roundQuantizedNumber(skirt.buildingPadElevationM),
          skirtBottomElevationM: roundQuantizedNumber(skirt.skirtBottomElevationM),
          slopeReliefM: Number(skirt.slopeReliefM.toFixed(4)),
          skirtTriangles: quantizedSkirt,
        });
      }
      chunkBuildings.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

      // Assign retained trees inside this chunk
      const chunkTrees: QuantizedTreeInstance[] = [];
      for (const tree of input.trees ?? []) {
        if (!retainedIds.has(tree.id)) {
          continue;
        }
        if (tree.x < minX || tree.x >= maxX || tree.z < minZ || tree.z >= maxZ) {
          continue;
        }
        const groundY = sampleGround(tree.x, tree.z) ?? 0;
        const qt = quantizeForTile(
          { x: tree.x, y: groundY, z: tree.z },
          tile,
          tileSizeM,
          transformer.frame,
        );
        chunkTrees.push({
          id: tree.id,
          x: roundQuantizedNumber(qt.x),
          y: roundQuantizedNumber(qt.y),
          z: roundQuantizedNumber(qt.z),
          canopyRadiusM: roundQuantizedNumber(tree.canopyRadiusM),
          heightM: roundQuantizedNumber(tree.heightM),
        });
      }
      chunkTrees.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

      // Attach cutout boundaries intersecting this chunk
      const chunkCutouts = draped.cutouts.filter((cutout) => {
        const cBox = footprintBbox(cutout.ring);
        return !(cBox.maxX < minX || cBox.minX > maxX || cBox.maxZ < minZ || cBox.minZ > maxZ);
      });

      const chunkObj: CompiledCorridorChunk = {
        schemaVersion: '1.0.0',
        chunkId,
        ix,
        iz,
        tileSizeM,
        centerLocal,
        bbox2D,
        surfaceTriangles,
        buildings: chunkBuildings,
        trees: chunkTrees,
        cutouts: chunkCutouts,
        waterSurfaceTriangles,
      };

      const chunkJson = canonicalizeJson(chunkObj);
      const chunkSha256 = computeContentSha256(chunkJson);
      const chunkByteLength = Buffer.byteLength(chunkJson, 'utf8');

      chunksList.push(chunkObj);
      chunksById[chunkId] = chunkObj;
      chunkJsonById[chunkId] = chunkJson;
      rtreeEntries.push({ id: chunkId, bbox: bbox2D });

      totalSurfaceTriangles += surfaceTriangles.length;
      totalBuildings += chunkBuildings.length;
      totalTrees += chunkTrees.length;
      totalCutouts += chunkCutouts.length;

      chunkDescriptors.push({
        chunkId,
        ix,
        iz,
        contentUri: `chunks/${chunkId}-${chunkSha256.slice(0, 12)}.json`,
        sha256: chunkSha256,
        byteLength: chunkByteLength,
        centerLocal,
        bbox2D,
        triangleCount: surfaceTriangles.length,
        buildingCount: chunkBuildings.length,
        treeCount: chunkTrees.length,
        cutoutCount: chunkCutouts.length,
        waterSurfaceTriangles,
      });
    }
  }

  // 5. Measure exact cross-chunk seam continuity after Float32 tile-local quantization
  const maxCrossChunkSeamErrorM = measureCrossChunkSeamErrorM(chunksList, tileSizeM);

  // 6. Build deterministic R-tree, conflicts JSON, BuildKey & read-only manifest.json
  const rtree = buildRTree(rtreeEntries, 8);
  const rtreeCanonicalJson = canonicalizeJson(rtree);
  const rtreeSha256 = computeContentSha256(rtreeCanonicalJson);

  const conflictsCanonicalJson = canonicalizeJson(clearance.conflictsManifest);
  const conflictsSha256 = computeContentSha256(conflictsCanonicalJson);

  const buildKeyResult = computeBuildKey({
    catalogRecordUrl: input.catalogRecordUrl,
    tilesetJsonCanonicalHash: input.tilesetJsonCanonicalHash,
    gsiTileSha256: input.gsiTileSha256,
    transformVersion: transformer.transformVersion,
    schemaVersion: CORRIDOR_MANIFEST_SCHEMA_VERSION,
    licenseRegistryHash: licenseReport.registrySha256,
    chunkId: `${input.corridorId}:tileSize=${tileSizeM}`,
    extraInputHashes: {
      rtreeSha256,
      conflictsSha256,
      chunksAggregateSha256: computeCanonicalJsonSha256(
        chunkDescriptors.map((c) => `${c.chunkId}:${c.sha256}`),
      ),
    },
  });

  const totalChunkBytes = chunkDescriptors.reduce((sum, c) => sum + c.byteLength, 0);
  const maxChunkBytes = chunkDescriptors.reduce((max, c) => Math.max(max, c.byteLength), 0);
  const averageChunkBytes =
    chunkDescriptors.length > 0 ? Math.round(totalChunkBytes / chunkDescriptors.length) : 0;

  const corridorBbox2D: Bbox2D = {
    minX: minIx * tileSizeM,
    minZ: minIz * tileSizeM,
    maxX: (maxIx + 1) * tileSizeM,
    maxZ: (maxIz + 1) * tileSizeM,
  };

  const manifestCore = {
    schemaVersion: CORRIDOR_MANIFEST_SCHEMA_VERSION,
    corridorId: input.corridorId,
    dataNature: input.dataNature,
    assetTag: input.assetTag,
    frameId: transformer.frameId,
    horizontalCRS: 'EPSG:6677' as const,
    verticalDatum: 'TP' as const,
    tileSizeM,
    toolchainVersion: PIPELINE_TOOLCHAIN_VERSION,
    transformVersion: transformer.transformVersion,
    buildKey: buildKeyResult.buildKey,
    northStagingBufferFromCp02M: Number(input.northStagingBufferFromCp02M.toFixed(3)),
    physicalTrackId: input.track.physicalTrackId,
    railTopElevationM: null,
    corridorBbox2D,
    rtreeSha256,
    conflictsSha256,
    catalogSnapshotSha256: licenseReport.catalogSnapshotSha256,
    licenseRegistrySha256: licenseReport.registrySha256,
    attributions: licenseReport.attributions,
    verifiedSources: licenseReport.verifiedSources,
    summary: {
      chunkCount: chunkDescriptors.length,
      totalChunkBytes,
      averageChunkBytes,
      maxChunkBytes,
      totalSurfaceTriangles,
      totalBuildings,
      totalTrees,
      totalCutouts,
      avoidedProceduralCount: clearance.avoidedProceduralIds.length,
      conflictCount: clearance.conflictsManifest.totalConflicts,
      maxDrapeResidualM: Number(draped.maxBarycentricResidualM.toFixed(9)),
      maxCrossChunkSeamErrorM: Number(maxCrossChunkSeamErrorM.toFixed(9)),
    },
    chunks: chunkDescriptors,
  };

  const manifestContentSha256 = computeCanonicalJsonSha256(manifestCore);
  const manifest: CorridorPackageManifest = {
    ...manifestCore,
    rollbackPointer: {
      previousManifestSha256: input.previousManifestSha256 ?? null,
      manifestContentSha256,
    },
  };

  const manifestCanonicalJson = canonicalizeJson(manifest);
  const manifestSha256 = computeContentSha256(manifestCanonicalJson);
  const cpuDurationMs = Number((performance.now() - startTimeMs).toFixed(2));
  const peakRssBytes = process.memoryUsage().rss;

  return {
    manifest,
    manifestCanonicalJson,
    manifestSha256,
    rtree,
    rtreeCanonicalJson,
    conflicts: clearance.conflictsManifest,
    conflictsCanonicalJson,
    chunksById,
    chunkJsonById,
    licenseReport,
    telemetry: {
      cpuDurationMs,
      peakRssBytes,
    },
  };
}
