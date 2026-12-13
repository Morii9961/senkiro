import type { Provenance } from '@senkiro/contracts';
import {
  SHIN_OKUBO_SHINJUKU_CHUNKS,
  SHIN_OKUBO_SHINJUKU_CONFLICTS,
  SHIN_OKUBO_SHINJUKU_MANIFEST,
  SHIN_OKUBO_SHINJUKU_MANIFEST_SHA256,
  SHIN_OKUBO_SHINJUKU_RTREE,
} from './compiled/shin-okubo-shinjuku.ts';
import {
  type CompiledCorridorChunk,
  type ConflictsManifest,
  type CorridorPackageManifest,
  queryCorridorRTreeBbox,
  queryCorridorRTreeRadius,
  type RTreeEntry,
  type SerializedRTree,
  type TaggedSpatialBundle,
} from './types.ts';

/**
 * License-verified compiled 256 m corridor pack for Shin-Okubo (JY16) -> Shinjuku (JY17),
 * Yamanote inner loop (including 240 m north staging buffer ahead of CP-02).
 *
 * Explicitly tagged `assetTag: 'corridor-compiled-pack'` and `dataNature: 'derived'` to stay
 * strictly separated from `SYNTHETIC_STRESS_FIXTURES` (`dataNature: 'synthetic'`).
 */

export const SHIN_OKUBO_SHINJUKU_PROVENANCE: Provenance = Object.freeze({
  sourceIds: SHIN_OKUBO_SHINJUKU_MANIFEST.verifiedSources.map((s) => s.sourceId),
  dataNature: 'derived',
  lastVerifiedAt: '2026-12-13',
  note: 'Compiled offline via @senkiro/rail-3d-pipeline from authorized PLATEAU (13104/13113/13114), GSI DEM5A/10B, and W0-S2 control points. railTopElevationM remains null (schematic longitudinal reference).',
});

export interface ShinOkuboShinjukuCorridorPack {
  readonly manifestSha256: string;
  readonly manifest: CorridorPackageManifest;
  readonly rtree: SerializedRTree;
  readonly conflicts: ConflictsManifest;
  readonly chunksById: Readonly<Record<string, CompiledCorridorChunk>>;
}

export const SHIN_OKUBO_SHINJUKU_CORRIDOR_PACK: TaggedSpatialBundle<ShinOkuboShinjukuCorridorPack> =
  Object.freeze({
    assetTag: 'corridor-compiled-pack',
    provenance: SHIN_OKUBO_SHINJUKU_PROVENANCE,
    data: {
      manifestSha256: SHIN_OKUBO_SHINJUKU_MANIFEST_SHA256,
      manifest: SHIN_OKUBO_SHINJUKU_MANIFEST,
      rtree: SHIN_OKUBO_SHINJUKU_RTREE,
      conflicts: SHIN_OKUBO_SHINJUKU_CONFLICTS,
      chunksById: SHIN_OKUBO_SHINJUKU_CHUNKS,
    },
  });

export function getCorridorChunk(chunkId: string): CompiledCorridorChunk | undefined {
  return SHIN_OKUBO_SHINJUKU_CHUNKS[chunkId];
}

export function queryCorridorChunksByRadius(
  x: number,
  z: number,
  radiusM: number,
): readonly RTreeEntry[] {
  return queryCorridorRTreeRadius(SHIN_OKUBO_SHINJUKU_RTREE, x, z, radiusM);
}

export function queryCorridorChunksByBbox(
  minX: number,
  minZ: number,
  maxX: number,
  maxZ: number,
): readonly RTreeEntry[] {
  return queryCorridorRTreeBbox(SHIN_OKUBO_SHINJUKU_RTREE, { minX, minZ, maxX, maxZ });
}
