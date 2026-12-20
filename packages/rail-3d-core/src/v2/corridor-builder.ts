/**
 * V2-W1-S3 · Build a fold-free, double-precision corridor from repo `TrackSegment` polylines.
 *
 * 1. Orient every planned leg (re-deriving the traversal from from/to station ids).
 * 2. Concatenate legs in the local metric frame (`TOKYO_CORRIDOR_FRAME`).
 * 3. Remove every ≥150° fold apex (internal spurs and station-marker joins alike).
 * 4. Locate each station by perpendicular-foot projection onto the cleaned centreline instead of
 *    pulling the track onto the station marker.
 */
import type { SkId, SpatialFrameSpec, Station, TrackSegment } from '@senkiro/contracts';

import { TOKYO_CORRIDOR_FRAME, wgs84ToZone9 } from '../spatial-frame.ts';
import {
  cumulativeArcLengths,
  FOLD_SPIKE_THRESHOLD_DEG,
  measureTurns,
  type PlanPoint,
  projectOntoPolyline,
  removeFoldSpikes,
  turnDegAt,
} from './polyline-cleanup.ts';
import type {
  CorridorHonesty,
  CorridorPlan,
  CorridorTopology,
  LegGeometryQuality,
} from './tokyo-corridor-plans.ts';

export type CorridorSegmentInput = Pick<
  TrackSegment,
  'id' | 'fromStationId' | 'toStationId' | 'geometry' | 'operatingKm'
>;
export type CorridorStationInput = Pick<Station, 'id' | 'coordinates'>;

export interface ChainVertex extends PlanPoint {
  readonly legIndex: number;
  /** Index in the segment's stored `geometry` array. */
  readonly storedVertexIndex: number;
  /** Index along the oriented (traversal-order) leg. */
  readonly traversalVertexIndex: number;
  readonly legEndpoint: 'start' | 'end' | null;
}

export interface LegFold {
  readonly legIndex: number;
  readonly segmentId: SkId<'segment'>;
  readonly fromStationId: SkId<'station'>;
  readonly toStationId: SkId<'station'>;
  readonly traversalVertexIndex: number;
  readonly storedVertexIndex: number;
  readonly turnDeg: number;
  readonly armBeforeM: number;
  readonly armAfterM: number;
}

export type RemovedVertexKind =
  | 'internal_leg_spike'
  | 'station_marker_join'
  | 'secondary_fold_after_spike';

export interface RemovedVertexReport {
  readonly kind: RemovedVertexKind;
  readonly legIndex: number;
  readonly segmentId: SkId<'segment'>;
  readonly storedVertexIndex: number;
  readonly traversalVertexIndex: number;
  readonly turnDegAtRemoval: number;
  readonly x: number;
  readonly z: number;
}

export interface SpikeResolution {
  readonly spike: LegFold;
  /**
   * `apex_removed`: the apex vertex is no longer in the cleaned line — deleted as a fold, or
   * merged into a coincident (< 5 cm) neighbour once the spur between them was deleted; such
   * merges are not listed in `removed`. `neutralised_by_neighbour_removal`: the apex lies on
   * genuine track and its fold vanished once the back-tracking neighbour / duplicated station
   * marker was deleted (`turnDegAfter` records the remaining turn).
   */
  readonly resolution: 'apex_removed' | 'neutralised_by_neighbour_removal';
  readonly turnDegAfter: number | null;
}

export interface CorridorStationLocation {
  readonly stationId: SkId<'station'>;
  /** Unwrapped arc length along the cleaned corridor (monotone in chain order). */
  readonly arcSM: number;
  /** Plan distance between the repo station marker and its along-track foot point. */
  readonly markerGapM: number;
  readonly foot: PlanPoint;
  readonly serviceStops: boolean;
}

export interface CorridorLegLocation {
  readonly segmentId: SkId<'segment'>;
  readonly fromStationId: SkId<'station'>;
  readonly toStationId: SkId<'station'>;
  readonly traversal: 'stored_order' | 'reversed_vs_stored_order';
  readonly geometryQuality: LegGeometryQuality;
  readonly startArcSM: number;
  readonly endArcSM: number;
  readonly operatingKm: number | null;
}

export interface CleanedCorridor {
  readonly corridorId: string;
  readonly lineId: SkId<'line'>;
  readonly topology: CorridorTopology;
  readonly frameId: string;
  /** Cleaned centreline. For a loop the first point is repeated at the end. */
  readonly points: readonly { readonly x: number; readonly y: number; readonly z: number }[];
  /** Float64 cumulative plan arc length per point. */
  readonly arcSM: Float64Array;
  readonly lengthM: number;
  readonly stations: readonly CorridorStationLocation[];
  readonly legs: readonly CorridorLegLocation[];
  readonly cleanup: {
    readonly foldThresholdDeg: number;
    readonly internalSpikesBefore: readonly LegFold[];
    /** How each pre-cleanup internal spike ended up; none may keep a fold-sized turn. */
    readonly spikeResolutions: readonly SpikeResolution[];
    readonly removed: readonly RemovedVertexReport[];
    readonly maxTurnDegBefore: number;
    readonly maxTurnDegAfter: number;
  };
  readonly honesty: CorridorHonesty;
}

export type CorridorBuildErrorCode =
  | 'SEGMENT_NOT_FOUND'
  | 'SEGMENT_STATION_MISMATCH'
  | 'TRAVERSAL_MISMATCH'
  | 'STATION_NOT_FOUND'
  | 'LEG_DISCONNECTED'
  | 'STATION_ORDER_VIOLATION';

export class CorridorBuildError extends Error {
  readonly code: CorridorBuildErrorCode;

  constructor(code: CorridorBuildErrorCode, detail: string) {
    super(`${code}: ${detail}`);
    this.code = code;
    this.name = 'CorridorBuildError';
  }
}

export interface BuildCorridorOptions {
  readonly frame?: SpatialFrameSpec;
  readonly foldDeg?: number;
  /** Join gap tolerance between consecutive legs (the audit measured 0 m everywhere). */
  readonly joinToleranceM?: number;
  /** Schematic Y per plan point (e.g. a GSI DEM sampler). Never surveyed rail top. */
  readonly sampleSchematicElevationM?: (x: number, z: number) => number;
  readonly defaultSchematicElevationM?: number;
}

function toLocal(lonLat: readonly [number, number], frame: SpatialFrameSpec): PlanPoint {
  const { eastM, northM } = wgs84ToZone9({ lon: lonLat[0], lat: lonLat[1] });
  return { x: eastM - frame.origin.eastM, z: frame.origin.northM - northM };
}

export function buildCleanedCorridor(
  plan: CorridorPlan,
  segments: readonly CorridorSegmentInput[],
  stations: readonly CorridorStationInput[],
  options: BuildCorridorOptions = {},
): CleanedCorridor {
  const frame = options.frame ?? TOKYO_CORRIDOR_FRAME;
  const foldDeg = options.foldDeg ?? FOLD_SPIKE_THRESHOLD_DEG;
  const joinToleranceM = options.joinToleranceM ?? 0.5;
  const segmentById = new Map(segments.map((s) => [s.id, s]));
  const stationById = new Map(stations.map((s) => [s.id, s]));
  const closed = plan.topology === 'loop';

  const chain: ChainVertex[] = [];
  const internalSpikesBefore: LegFold[] = [];
  const legMeta: Omit<CorridorLegLocation, 'startArcSM' | 'endArcSM'>[] = [];

  for (const [legIndex, leg] of plan.legs.entries()) {
    const segment = segmentById.get(leg.segmentId);
    if (!segment) {
      throw new CorridorBuildError('SEGMENT_NOT_FOUND', leg.segmentId);
    }
    let traversal: CorridorLegLocation['traversal'];
    if (segment.fromStationId === leg.fromStationId && segment.toStationId === leg.toStationId) {
      traversal = 'stored_order';
    } else if (
      segment.fromStationId === leg.toStationId &&
      segment.toStationId === leg.fromStationId
    ) {
      traversal = 'reversed_vs_stored_order';
    } else {
      throw new CorridorBuildError('SEGMENT_STATION_MISMATCH', leg.segmentId);
    }
    if (leg.expectedTraversal !== null && leg.expectedTraversal !== traversal) {
      throw new CorridorBuildError('TRAVERSAL_MISMATCH', leg.segmentId);
    }
    legMeta.push({
      segmentId: leg.segmentId,
      fromStationId: leg.fromStationId,
      toStationId: leg.toStationId,
      traversal,
      geometryQuality: leg.geometryQuality,
      operatingKm: segment.operatingKm,
    });
    const count = segment.geometry.length;
    const oriented: ChainVertex[] = segment.geometry.map((_, traversalVertexIndex) => {
      const storedVertexIndex =
        traversal === 'stored_order' ? traversalVertexIndex : count - 1 - traversalVertexIndex;
      const local = toLocal(
        segment.geometry[storedVertexIndex] as readonly [number, number],
        frame,
      );
      return {
        ...local,
        legIndex,
        storedVertexIndex,
        traversalVertexIndex,
        legEndpoint:
          traversalVertexIndex === 0 ? 'start' : traversalVertexIndex === count - 1 ? 'end' : null,
      };
    });
    for (const turn of measureTurns(oriented)) {
      if (turn.turnDeg >= foldDeg) {
        internalSpikesBefore.push({
          legIndex,
          segmentId: leg.segmentId,
          fromStationId: leg.fromStationId,
          toStationId: leg.toStationId,
          traversalVertexIndex: turn.index,
          storedVertexIndex: (oriented[turn.index] as ChainVertex).storedVertexIndex,
          turnDeg: turn.turnDeg,
          armBeforeM: turn.armBeforeM,
          armAfterM: turn.armAfterM,
        });
      }
    }
    const last = chain.at(-1);
    const first = oriented[0] as ChainVertex;
    if (last && Math.hypot(last.x - first.x, last.z - first.z) > joinToleranceM) {
      throw new CorridorBuildError('LEG_DISCONNECTED', leg.segmentId);
    }
    chain.push(...(last ? oriented.slice(1) : oriented));
  }
  if (closed) {
    const first = chain[0] as ChainVertex;
    const last = chain.at(-1) as ChainVertex;
    if (Math.hypot(last.x - first.x, last.z - first.z) > joinToleranceM) {
      throw new CorridorBuildError('LEG_DISCONNECTED', 'loop does not close');
    }
    chain.pop();
  }

  const cleanup = removeFoldSpikes(chain, { foldDeg, closed });
  const spikeKeys = new Set(
    internalSpikesBefore.map((s) => `${s.legIndex}:${s.storedVertexIndex}`),
  );
  const removed: RemovedVertexReport[] = cleanup.removed.map(({ vertex, turnDeg }) => ({
    kind:
      vertex.legEndpoint !== null
        ? 'station_marker_join'
        : spikeKeys.has(`${vertex.legIndex}:${vertex.storedVertexIndex}`)
          ? 'internal_leg_spike'
          : 'secondary_fold_after_spike',
    legIndex: vertex.legIndex,
    segmentId: (plan.legs[vertex.legIndex] as CorridorPlan['legs'][number]).segmentId,
    storedVertexIndex: vertex.storedVertexIndex,
    traversalVertexIndex: vertex.traversalVertexIndex,
    turnDegAtRemoval: turnDeg,
    x: vertex.x,
    z: vertex.z,
  }));

  const spikeResolutions: SpikeResolution[] = internalSpikesBefore.map((spike) => {
    const index = cleanup.points.findIndex(
      (v) => v.legIndex === spike.legIndex && v.storedVertexIndex === spike.storedVertexIndex,
    );
    if (index < 0) {
      return { spike, resolution: 'apex_removed', turnDegAfter: null };
    }
    const n = cleanup.points.length;
    const turnDegAfter =
      closed || (index > 0 && index < n - 1)
        ? turnDegAt(
            cleanup.points[(index - 1 + n) % n] as ChainVertex,
            cleanup.points[index] as ChainVertex,
            cleanup.points[(index + 1) % n] as ChainVertex,
          )
        : 0;
    return { spike, resolution: 'neutralised_by_neighbour_removal', turnDegAfter };
  });

  const plan2d: PlanPoint[] = cleanup.points.map(({ x, z }) => ({ x, z }));
  if (closed) {
    plan2d.push(plan2d[0] as PlanPoint);
  }
  const arcSM = cumulativeArcLengths(plan2d);
  const lengthM = arcSM[arcSM.length - 1] as number;
  const elevationAt =
    options.sampleSchematicElevationM ?? (() => options.defaultSchematicElevationM ?? 0);
  const points = plan2d.map(({ x, z }) => {
    const y = elevationAt(x, z);
    if (!Number.isFinite(y)) {
      throw new RangeError('Schematic elevation sampler returned a non-finite value');
    }
    return Object.freeze({ x, y, z });
  });

  const stopPolicy = new Map(plan.stopPolicy.map((p) => [p.stationId, p.serviceStops]));
  const orderedStationIds = [
    ...plan.legs.map((l) => l.fromStationId),
    ...(closed ? [] : [(plan.legs.at(-1) as CorridorPlan['legs'][number]).toStationId]),
  ];
  const stationLocations: CorridorStationLocation[] = [];
  let previousArc = Number.NEGATIVE_INFINITY;
  for (const stationId of orderedStationIds) {
    const station = stationById.get(stationId);
    if (!station) {
      throw new CorridorBuildError('STATION_NOT_FOUND', stationId);
    }
    const projection = projectOntoPolyline(toLocal(station.coordinates, frame), plan2d, arcSM);
    let unwrapped = projection.arcSM;
    if (closed) {
      while (unwrapped <= previousArc) {
        unwrapped += lengthM;
      }
    } else if (unwrapped <= previousArc) {
      throw new CorridorBuildError('STATION_ORDER_VIOLATION', stationId);
    }
    if (closed && stationLocations.length > 0) {
      const firstArc = (stationLocations[0] as CorridorStationLocation).arcSM;
      if (unwrapped >= firstArc + lengthM) {
        throw new CorridorBuildError('STATION_ORDER_VIOLATION', stationId);
      }
    }
    previousArc = unwrapped;
    stationLocations.push({
      stationId,
      arcSM: unwrapped,
      markerGapM: projection.gapM,
      foot: projection.foot,
      serviceStops: stopPolicy.get(stationId) ?? true,
    });
  }

  const legs: CorridorLegLocation[] = legMeta.map((meta, i) => {
    const start = (stationLocations[i] as CorridorStationLocation).arcSM;
    const next = stationLocations[i + 1];
    const end = next
      ? next.arcSM
      : (stationLocations[0] as CorridorStationLocation).arcSM + lengthM;
    return { ...meta, startArcSM: start, endArcSM: end };
  });

  return Object.freeze({
    corridorId: plan.corridorId,
    lineId: plan.lineId,
    topology: plan.topology,
    frameId: frame.frameId,
    points: Object.freeze(points),
    arcSM,
    lengthM,
    stations: Object.freeze(stationLocations),
    legs: Object.freeze(legs),
    cleanup: Object.freeze({
      foldThresholdDeg: foldDeg,
      internalSpikesBefore: Object.freeze(internalSpikesBefore),
      spikeResolutions: Object.freeze(spikeResolutions),
      removed: Object.freeze(removed),
      maxTurnDegBefore: cleanup.maxTurnBefore?.turnDeg ?? 0,
      maxTurnDegAfter: cleanup.maxTurnAfter?.turnDeg ?? 0,
    }),
    honesty: plan.honesty,
  });
}

export interface CorridorSample {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  /** Unit plan tangent in the direction of increasing arc length. */
  readonly tangentX: number;
  readonly tangentZ: number;
  /** Compass heading of the tangent in degrees (0 = north, 90 = east). */
  readonly headingDeg: number;
  /** Arc actually sampled (wrapped into [0, length] for loops, clamped for open lines). */
  readonly arcSM: number;
}

export function wrapCorridorArc(corridor: CleanedCorridor, arcSM: number): number {
  if (!Number.isFinite(arcSM)) {
    throw new RangeError('Invalid corridor arc');
  }
  const { lengthM } = corridor;
  if (corridor.topology === 'loop') {
    const wrapped = arcSM % lengthM;
    return wrapped < 0 ? wrapped + lengthM : wrapped;
  }
  return Math.max(0, Math.min(lengthM, arcSM));
}

/** Double-precision sample of the cleaned centreline. */
export function sampleCorridor(corridor: CleanedCorridor, arcSM: number): CorridorSample {
  const s = wrapCorridorArc(corridor, arcSM);
  const arc = corridor.arcSM;
  let left = 0;
  let right = arc.length - 1;
  while (right - left > 1) {
    const mid = (left + right) >> 1;
    if ((arc[mid] as number) <= s) {
      left = mid;
    } else {
      right = mid;
    }
  }
  const a = corridor.points[left] as CleanedCorridor['points'][number];
  const b = corridor.points[right] as CleanedCorridor['points'][number];
  const span = (arc[right] as number) - (arc[left] as number);
  const t = span > 0 ? (s - (arc[left] as number)) / span : 0;
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const run = Math.hypot(dx, dz) || 1;
  const tangentX = dx / run;
  const tangentZ = dz / run;
  // Local frame: +x east, +z south, so compass north is -z.
  const headingDeg = ((Math.atan2(tangentX, -tangentZ) * 180) / Math.PI + 360) % 360;
  return {
    x: a.x + t * dx,
    y: a.y + t * (b.y - a.y),
    z: a.z + t * dz,
    tangentX,
    tangentZ,
    headingDeg,
    arcSM: s,
  };
}
