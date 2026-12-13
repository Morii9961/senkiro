import type { LocalMetricPosition, Provenance } from '@senkiro/contracts';

/**
 * Browser-safe spatial asset pack types for `@senkiro/data-tokyo-3d`.
 * Zero Node.js imports; safe to consume directly in `W2-S2`, `W2-S3`, and `apps/web`.
 */

export type DataTokyoAssetTag = 'synthetic-stress-fixture' | 'corridor-compiled-pack';

export type SurfaceClass =
  | 'terrain'
  | 'road'
  | 'sidewalk'
  | 'curb'
  | 'rail_bed'
  | 'water'
  | 'plaza';

export interface Bbox2D {
  readonly minX: number;
  readonly minZ: number;
  readonly maxX: number;
  readonly maxZ: number;
}

export interface RTreeEntry {
  readonly id: string;
  readonly bbox: Bbox2D;
}

export interface RTreeNode {
  readonly bbox: Bbox2D;
  readonly leaf: boolean;
  readonly children?: readonly RTreeNode[];
  readonly entries?: readonly RTreeEntry[];
}

export interface SerializedRTree {
  readonly schemaVersion: '1.0.0';
  readonly maxEntriesPerNode: number;
  readonly entryCount: number;
  readonly root: RTreeNode | null;
}

export interface CutoutShellEdge {
  readonly startTop: LocalMetricPosition;
  readonly endTop: LocalMetricPosition;
  readonly floorElevationM: number;
}

export interface CutoutShellBoundary {
  readonly overlayId: string;
  readonly floorElevationM: number;
  readonly ring: readonly { readonly x: number; readonly z: number }[];
  readonly boundaryEdges: readonly CutoutShellEdge[];
}

export interface QuantizedSurfaceTriangle {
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
  readonly footprintLocalXZ: readonly number[];
  readonly roofElevationM: number;
  readonly buildingPadElevationM: number;
  readonly skirtBottomElevationM: number;
  readonly slopeReliefM: number;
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
  readonly tileSizeM: 128 | 256 | 512;
  readonly centerLocal: LocalMetricPosition;
  readonly bbox2D: Bbox2D;
  readonly surfaceTriangles: readonly QuantizedSurfaceTriangle[];
  readonly buildings: readonly QuantizedBuildingChunkRecord[];
  readonly trees: readonly QuantizedTreeInstance[];
  readonly cutouts: readonly CutoutShellBoundary[];
  readonly waterSurfaceTriangles: number;
}

export interface VerifiedSourceRecord {
  readonly sourceId: string;
  readonly publisher: string;
  readonly rightsHolder: string;
  readonly license: string;
  readonly licenseVersion: string;
  readonly retrievedAt: string;
  readonly attributionText: string;
  readonly takedownPath: string;
  readonly hashStrategy: string;
  readonly verifiedHash: string;
  readonly isOdbl: boolean;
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
  readonly assetTag: DataTokyoAssetTag;
  readonly frameId: string;
  readonly horizontalCRS: 'EPSG:6677';
  readonly verticalDatum: 'TP';
  readonly tileSizeM: 128 | 256 | 512;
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

export interface SpatialConflictRecord {
  readonly conflictId: string;
  readonly severity: 'error' | 'warning' | 'info';
  readonly category:
    | 'rail_envelope_intrusion'
    | 'trusted_feature_overlap'
    | 'underpass_headroom_check';
  readonly featureAId: string;
  readonly featureAKind: string;
  readonly featureASourceId: string;
  readonly featureBId: string;
  readonly featureBKind: string;
  readonly featureBSourceId: string;
  readonly intersectionBbox2D: Bbox2D;
  readonly verticalOverlapM: number;
  readonly horizontalPenetrationM: number;
  readonly coordinatesUntouched: true;
  readonly reviewAction: 'manual_review_required';
  readonly note: string;
}

export interface ConflictsManifest {
  readonly schemaVersion: '1.0.0';
  readonly corridorId: string;
  readonly totalConflicts: number;
  readonly avoidedProceduralCount: number;
  readonly coordinatesMutatedCount: 0;
  readonly conflicts: readonly SpatialConflictRecord[];
}

export interface TaggedSpatialBundle<T> {
  readonly assetTag: DataTokyoAssetTag;
  readonly provenance: Provenance;
  readonly data: T;
}

function bboxesIntersect(a: Bbox2D, b: Bbox2D): boolean {
  return !(a.maxX < b.minX || a.minX > b.maxX || a.maxZ < b.minZ || a.minZ > b.maxZ);
}

/**
 * Browser-safe R-tree bbox query over a serialized corridor R-tree.
 */
export function queryCorridorRTreeBbox(
  tree: SerializedRTree,
  queryBbox: Bbox2D,
): readonly RTreeEntry[] {
  if (tree.root === null) {
    return [];
  }
  const hits: RTreeEntry[] = [];
  const stack: RTreeNode[] = [tree.root];
  while (stack.length > 0) {
    const node = stack.pop();
    if (node === undefined || !bboxesIntersect(node.bbox, queryBbox)) {
      continue;
    }
    if (node.leaf) {
      for (const entry of node.entries ?? []) {
        if (bboxesIntersect(entry.bbox, queryBbox)) {
          hits.push(entry);
        }
      }
    } else {
      for (const child of node.children ?? []) {
        stack.push(child);
      }
    }
  }
  hits.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  return hits;
}

/**
 * Browser-safe R-tree radius query (e.g. 900 m sightline streaming window in `W2-S3`).
 */
export function queryCorridorRTreeRadius(
  tree: SerializedRTree,
  x: number,
  z: number,
  radiusM: number,
): readonly RTreeEntry[] {
  const candidates = queryCorridorRTreeBbox(tree, {
    minX: x - radiusM,
    minZ: z - radiusM,
    maxX: x + radiusM,
    maxZ: z + radiusM,
  });
  const r2 = radiusM * radiusM;
  return candidates.filter((entry) => {
    const clampedX = Math.min(Math.max(x, entry.bbox.minX), entry.bbox.maxX);
    const clampedZ = Math.min(Math.max(z, entry.bbox.minZ), entry.bbox.maxZ);
    const dx = x - clampedX;
    const dz = z - clampedZ;
    return dx * dx + dz * dz <= r2;
  });
}
