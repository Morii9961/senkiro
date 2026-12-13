import type { LocalMetricPosition, PhysicalTrack } from '@senkiro/contracts';
import type { Bbox2D } from './rtree.ts';

/**
 * Railway clearance envelope avoidance & `conflicts.json` audit generator (M2).
 *
 * Rules (`w1-s2-spatial-pipeline.md` M2.2):
 * 1. Procedural buildings and trees automatically avoid the confirmed railway clearance envelope.
 * 2. When two trusted original geographic features overlap (or a trusted feature intrudes into
 *    the railway envelope), NEVER alter real geographic coordinates to hide clipping — emit a
 *    structured record in `conflicts.json` for manual inspection instead.
 */

export type ObstacleKind =
  | 'procedural_building'
  | 'procedural_tree'
  | 'trusted_plateau_building'
  | 'trusted_plateau_bridge'
  | 'trusted_road'
  | 'trusted_furniture';

export interface SpatialObstacleCandidate {
  readonly id: string;
  readonly gmlId: string | null;
  readonly sourceId: string;
  readonly kind: ObstacleKind;
  readonly bbox2D: Bbox2D;
  readonly minElevationM: number;
  readonly maxElevationM: number;
  /** True when the obstacle is an authorized bridge deck intentionally spanning over a road/rail. */
  readonly isIntentionalGradeSeparation?: boolean;
}

export interface RailEnvelopeSegment {
  readonly segmentIndex: number;
  readonly start: LocalMetricPosition;
  readonly end: LocalMetricPosition;
  readonly halfWidthM: number;
  readonly belowRailM: number;
  readonly aboveRailM: number;
  readonly bbox2D: Bbox2D;
  readonly minElevationM: number;
  readonly maxElevationM: number;
}

export interface RailClearanceEnvelope {
  readonly physicalTrackId: string;
  readonly halfWidthM: number;
  readonly belowRailM: number;
  readonly aboveRailM: number;
  readonly segments: readonly RailEnvelopeSegment[];
}

export interface RailEnvelopeOptions {
  /** Half-width of railway clearance prism from track centerline (default `6.0 m` for Yamanote twin-track corridor). */
  readonly halfWidthM?: number;
  /** Clearance depth below rail top (default `0.5 m`). */
  readonly belowRailM?: number;
  /** Clearance height above rail top including catenary/pantograph envelope (default `6.2 m`). */
  readonly aboveRailM?: number;
}

export type ConflictSeverity = 'error' | 'warning' | 'info';
export type ConflictCategory =
  | 'rail_envelope_intrusion'
  | 'trusted_feature_overlap'
  | 'underpass_headroom_check';

export interface SpatialConflictRecord {
  readonly conflictId: string;
  readonly severity: ConflictSeverity;
  readonly category: ConflictCategory;
  readonly featureAId: string;
  readonly featureAKind: string;
  readonly featureASourceId: string;
  readonly featureBId: string;
  readonly featureBKind: string;
  readonly featureBSourceId: string;
  readonly intersectionBbox2D: Bbox2D;
  readonly verticalOverlapM: number;
  readonly horizontalPenetrationM: number;
  /** Always true: real geographic coordinates are never altered to mask overlaps. */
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

export interface ClearanceEvaluationResult {
  readonly retainedObstacles: readonly SpatialObstacleCandidate[];
  readonly avoidedProceduralIds: readonly string[];
  readonly conflictsManifest: ConflictsManifest;
}

export function isProceduralObstacle(kind: ObstacleKind): boolean {
  return kind === 'procedural_building' || kind === 'procedural_tree';
}

/**
 * Builds a 3D railway clearance envelope along a compiled `@senkiro/rail-3d-core` track.
 */
export function buildRailClearanceEnvelope(
  track: PhysicalTrack,
  options: RailEnvelopeOptions = {},
): RailClearanceEnvelope {
  const halfWidthM = options.halfWidthM ?? 6.0;
  const belowRailM = options.belowRailM ?? 0.5;
  const aboveRailM = options.aboveRailM ?? 6.2;

  const segments: RailEnvelopeSegment[] = [];
  for (let i = 0; i + 1 < track.points.length; i += 1) {
    const p0 = track.points[i]?.position;
    const p1 = track.points[i + 1]?.position;
    if (p0 === undefined || p1 === undefined) {
      continue;
    }
    segments.push({
      segmentIndex: i,
      start: p0,
      end: p1,
      halfWidthM,
      belowRailM,
      aboveRailM,
      bbox2D: {
        minX: Math.min(p0.x, p1.x) - halfWidthM,
        minZ: Math.min(p0.z, p1.z) - halfWidthM,
        maxX: Math.max(p0.x, p1.x) + halfWidthM,
        maxZ: Math.max(p0.z, p1.z) + halfWidthM,
      },
      minElevationM: Math.min(p0.y, p1.y) - belowRailM,
      maxElevationM: Math.max(p0.y, p1.y) + aboveRailM,
    });
  }

  return {
    physicalTrackId: track.physicalTrackId,
    halfWidthM,
    belowRailM,
    aboveRailM,
    segments,
  };
}

function pointToSegmentDistance2D(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number,
): number {
  const vx = bx - ax;
  const vz = bz - az;
  const lenSq = vx * vx + vz * vz;
  if (lenSq < 1e-12) {
    return Math.hypot(px - ax, pz - az);
  }
  const t = Math.min(1, Math.max(0, ((px - ax) * vx + (pz - az) * vz) / lenSq));
  const projX = ax + t * vx;
  const projZ = az + t * vz;
  return Math.hypot(px - projX, pz - projZ);
}

function bboxToSegmentMinDistance2D(
  box: Bbox2D,
  ax: number,
  az: number,
  bx: number,
  bz: number,
): number {
  const sampleCount = 8;
  let best = Number.POSITIVE_INFINITY;
  for (let i = 0; i <= sampleCount; i += 1) {
    const t = i / sampleCount;
    const sx = ax + (bx - ax) * t;
    const sz = az + (bz - az) * t;
    const cx = Math.min(Math.max(sx, box.minX), box.maxX);
    const cz = Math.min(Math.max(sz, box.minZ), box.maxZ);
    const d = Math.hypot(sx - cx, sz - cz);
    if (d < best) {
      best = d;
    }
  }
  const corners: readonly (readonly [number, number])[] = [
    [box.minX, box.minZ],
    [box.maxX, box.minZ],
    [box.maxX, box.maxZ],
    [box.minX, box.maxZ],
  ];
  for (const [cx, cz] of corners) {
    const d = pointToSegmentDistance2D(cx, cz, ax, az, bx, bz);
    if (d < best) {
      best = d;
    }
  }
  return best;
}

function intersectBbox2D(a: Bbox2D, b: Bbox2D): Bbox2D | null {
  const minX = Math.max(a.minX, b.minX);
  const minZ = Math.max(a.minZ, b.minZ);
  const maxX = Math.min(a.maxX, b.maxX);
  const maxZ = Math.min(a.maxZ, b.maxZ);
  if (maxX <= minX + 1e-6 || maxZ <= minZ + 1e-6) {
    return null;
  }
  return { minX, minZ, maxX, maxZ };
}

/**
 * Evaluates all obstacle candidates against the railway clearance envelope and trusted pairwise
 * geometry overlaps:
 * - Procedural buildings/trees intersecting the rail envelope are cleanly avoided (culled).
 * - Trusted geographic features intersecting the rail envelope or each other are kept at their
 *   exact original coordinates and recorded in `conflicts.json` for manual review.
 */
export function evaluateRailClearanceAndConflicts(
  corridorId: string,
  envelope: RailClearanceEnvelope,
  obstacles: readonly SpatialObstacleCandidate[],
): ClearanceEvaluationResult {
  const sortedObstacles = [...obstacles].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const retainedObstacles: SpatialObstacleCandidate[] = [];
  const avoidedProceduralIds: string[] = [];
  const conflicts: SpatialConflictRecord[] = [];
  let conflictCounter = 0;

  for (const obs of sortedObstacles) {
    let worstPenetrationM = 0;
    let worstVerticalOverlapM = 0;
    let worstIntersection: Bbox2D | null = null;

    for (const seg of envelope.segments) {
      const boxInter = intersectBbox2D(obs.bbox2D, seg.bbox2D);
      if (boxInter === null) {
        continue;
      }
      const vertOverlap =
        Math.min(obs.maxElevationM, seg.maxElevationM) -
        Math.max(obs.minElevationM, seg.minElevationM);
      if (vertOverlap <= 0.05) {
        continue;
      }
      const dist = bboxToSegmentMinDistance2D(
        obs.bbox2D,
        seg.start.x,
        seg.start.z,
        seg.end.x,
        seg.end.z,
      );
      const penetration = seg.halfWidthM - dist;
      if (penetration > 0.05 && penetration > worstPenetrationM) {
        worstPenetrationM = penetration;
        worstVerticalOverlapM = vertOverlap;
        worstIntersection = boxInter;
      }
    }

    if (worstPenetrationM > 0.05 && worstIntersection !== null) {
      if (isProceduralObstacle(obs.kind)) {
        avoidedProceduralIds.push(obs.id);
        continue;
      }

      // Trusted geographic feature: NEVER move coordinates; emit conflict audit entry.
      if (!obs.isIntentionalGradeSeparation) {
        conflictCounter += 1;
        conflicts.push({
          conflictId: `conflict:${String(conflictCounter).padStart(4, '0')}`,
          severity: obs.kind === 'trusted_plateau_building' ? 'error' : 'warning',
          category: 'rail_envelope_intrusion',
          featureAId: envelope.physicalTrackId,
          featureAKind: 'rail_clearance_envelope',
          featureASourceId: 'sk:source:jp:mlit-ksj-n02-24',
          featureBId: obs.gmlId ?? obs.id,
          featureBKind: obs.kind,
          featureBSourceId: obs.sourceId,
          intersectionBbox2D: worstIntersection,
          verticalOverlapM: Number(worstVerticalOverlapM.toFixed(4)),
          horizontalPenetrationM: Number(worstPenetrationM.toFixed(4)),
          coordinatesUntouched: true,
          reviewAction: 'manual_review_required',
          note: `Trusted feature "${obs.gmlId ?? obs.id}" (${obs.kind}) overlaps rail clearance envelope by ${worstPenetrationM.toFixed(2)} m horizontally and ${worstVerticalOverlapM.toFixed(2)} m vertically; preserved original geographic coordinates without silent shifting.`,
        });
      }
    }

    retainedObstacles.push(obs);
  }

  // Pairwise trusted-feature overlap check (never alters coordinates; records conflicts.json).
  const trusted = retainedObstacles.filter((o) => !isProceduralObstacle(o.kind));
  for (let i = 0; i < trusted.length; i += 1) {
    const a = trusted[i] as SpatialObstacleCandidate;
    for (let j = i + 1; j < trusted.length; j += 1) {
      const b = trusted[j] as SpatialObstacleCandidate;
      if (a.isIntentionalGradeSeparation || b.isIntentionalGradeSeparation) {
        continue;
      }
      const inter = intersectBbox2D(a.bbox2D, b.bbox2D);
      if (inter === null) {
        continue;
      }
      const vertOverlap =
        Math.min(a.maxElevationM, b.maxElevationM) - Math.max(a.minElevationM, b.minElevationM);
      if (vertOverlap <= 0.1) {
        continue;
      }
      const horizPen = Math.min(inter.maxX - inter.minX, inter.maxZ - inter.minZ);
      if (horizPen <= 0.1) {
        continue;
      }
      conflictCounter += 1;
      conflicts.push({
        conflictId: `conflict:${String(conflictCounter).padStart(4, '0')}`,
        severity: 'warning',
        category: 'trusted_feature_overlap',
        featureAId: a.gmlId ?? a.id,
        featureAKind: a.kind,
        featureASourceId: a.sourceId,
        featureBId: b.gmlId ?? b.id,
        featureBKind: b.kind,
        featureBSourceId: b.sourceId,
        intersectionBbox2D: inter,
        verticalOverlapM: Number(vertOverlap.toFixed(4)),
        horizontalPenetrationM: Number(horizPen.toFixed(4)),
        coordinatesUntouched: true,
        reviewAction: 'manual_review_required',
        note: `Trusted features "${a.gmlId ?? a.id}" and "${b.gmlId ?? b.id}" overlap geometrically (${horizPen.toFixed(2)} m x ${vertOverlap.toFixed(2)} m); coordinates preserved untouched for manual review.`,
      });
    }
  }

  return {
    retainedObstacles,
    avoidedProceduralIds,
    conflictsManifest: {
      schemaVersion: '1.0.0',
      corridorId,
      totalConflicts: conflicts.length,
      avoidedProceduralCount: avoidedProceduralIds.length,
      coordinatesMutatedCount: 0,
      conflicts,
    },
  };
}
