import type {
  PhysicalTrack,
  PhysicalTrackPoint,
  LocalMetricPosition as Point,
  RailElevation,
  SkId,
} from '@senkiro/contracts';

import { TOKYO_CORRIDOR_FRAME, wgs84ToLocal } from './spatial-frame.ts';
import { lerp, norm, sub } from './vector.ts';

const CENTROID_SEGMENT = 'sk:segment:kanto:jr-east-yamanote--jr-east-shinjuku--jr-east-shin-okubo';
const TP_ZERO = { heightKind: 'orthometric_tp', heightM: 0, geoidModelApplied: null } as const;
const stationCentroid = wgs84ToLocal({ lon: 139.70061, lat: 35.68976 }, TP_ZERO);
const northPlatformEnd = wgs84ToLocal({ lon: 139.70004, lat: 35.69167 }, TP_ZERO);

export interface TrackVertex {
  readonly x: number;
  readonly z: number;
  readonly elevation: RailElevation;
  readonly controlPoint?: PhysicalTrackPoint['controlPoint'];
  /** Right rail raised relative to left. Source is required for any nonzero cant. */
  readonly cant?: { readonly radians: number; readonly sourceId: SkId<'source'> };
}

export interface TrackSection {
  readonly vertices: readonly TrackVertex[];
  readonly reversed?: boolean;
  readonly segmentId?: SkId<'segment'>;
  readonly allowLongTunnelSpan?: boolean;
}

export interface StationApproach {
  /** Outward along travel at the terminus, or against travel at the origin. */
  readonly end: 'start' | 'finish';
  readonly limit: Point;
  readonly outward: Pick<Point, 'x' | 'z'>;
  readonly halfWidthM: number;
}

type TrackErrorCode =
  | 'INVALID_TRACK_GEOMETRY'
  | 'SEGMENT_LONG_JUMP'
  | 'CROSS_REGION_DISCONNECTED'
  | 'TOPOLOGY_HAIRPIN_REVERSAL'
  | 'STATION_OVERSHOOT_BACKTRACK'
  | 'STATION_CENTROID_AS_TRACK';

export class TrackTopologyError extends Error {
  constructor(
    readonly code: TrackErrorCode,
    detail: string,
  ) {
    super(`${code}: ${detail}`);
    this.name = 'TrackTopologyError';
  }
}

export interface CompileTrackInput {
  readonly physicalTrackId: string;
  readonly frameId: string;
  readonly direction: string;
  readonly operatingKm: number | null;
  readonly sections: readonly TrackSection[];
  readonly hairpinLimitDeg?: 45 | 60;
  readonly switchbackAllowed?: boolean;
  readonly stationApproaches?: readonly StationApproach[];
}

interface Vertex extends Omit<PhysicalTrackPoint, 'arcSM'> {
  readonly allowLongTunnelSpan: boolean;
}

function positionOf(vertex: TrackVertex): Point {
  const { elevation, x, z } = vertex;
  const y =
    elevation.kind === 'surveyed' ? elevation.railTopElevationM : elevation.schematicElevationM;
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) {
    throw new TrackTopologyError('INVALID_TRACK_GEOMETRY', 'non-finite track point');
  }
  return { x, y, z };
}

function distanceXZ(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

function pushDistinct(points: Vertex[], vertex: Vertex): void {
  const last = points.at(-1);
  if (last && distanceXZ(last.position, vertex.position) < 0.1) {
    if (!last.controlPoint && vertex.controlPoint) {
      points[points.length - 1] = vertex;
      return;
    }
    if (
      !vertex.controlPoint ||
      (last.controlPoint === vertex.controlPoint && norm(sub(last.position, vertex.position)) === 0)
    ) {
      return;
    }
  }
  points.push(vertex);
}

function rejectStationOvershoot(points: readonly Vertex[], approach: StationApproach): void {
  const { limit, outward, halfWidthM } = approach;
  const magnitude = Math.hypot(outward.x, outward.z);
  if (
    !(magnitude > 0 && Number.isFinite(magnitude) && halfWidthM > 0 && Number.isFinite(halfWidthM))
  ) {
    throw new TrackTopologyError('INVALID_TRACK_GEOMETRY', 'invalid station envelope');
  }
  const ordered = approach.end === 'start' ? points.toReversed() : points;
  let maxS = 0;
  for (const { position } of ordered) {
    const delta = sub(position, limit);
    if (Math.abs(delta.x * outward.z - delta.z * outward.x) / magnitude > halfWidthM) {
      continue;
    }
    const s = (delta.x * outward.x + delta.z * outward.z) / magnitude;
    if (maxS > 0 && maxS - s > 5) {
      throw new TrackTopologyError('STATION_OVERSHOOT_BACKTRACK', approach.end);
    }
    maxS = Math.max(maxS, s);
  }
}

function rejectHairpins(points: readonly Vertex[], limitDeg: number): void {
  for (const [i, { position }] of points.entries()) {
    let left = i - 1;
    let right = i + 1;
    // Short survey spikes must not hide a turn between the adjacent effective legs.
    while (left >= 0 && distanceXZ((points[left] as Vertex).position, position) < 1) {
      left -= 1;
    }
    while (right < points.length && distanceXZ((points[right] as Vertex).position, position) < 1) {
      right += 1;
    }
    const previous = points[left];
    const next = points[right];
    if (previous && next) {
      const a = sub(position, previous.position);
      const b = sub(next.position, position);
      const turn = Math.atan2(Math.abs(a.x * b.z - a.z * b.x), a.x * b.x + a.z * b.z);
      if (turn > (limitDeg * Math.PI) / 180 + 1e-12) {
        throw new TrackTopologyError(
          'TOPOLOGY_HAIRPIN_REVERSAL',
          `point ${i}, ${(turn * 180) / Math.PI} degrees`,
        );
      }
    }
  }
}

export function compilePhysicalTrack(input: CompileTrackInput): {
  readonly track: PhysicalTrack;
  readonly warnings: readonly 'ARC_OPERATING_KM_DIVERGENCE'[];
} {
  const vertices: Vertex[] = [];
  const orderedSegmentRefs: PhysicalTrack['orderedSegmentRefs'][number][] = [];
  let previousSectionEnd: Point | undefined;
  for (const section of input.sections) {
    const reversed = section.reversed ?? false;
    const ordered = reversed ? section.vertices.toReversed() : section.vertices;
    if (ordered.length < 2) {
      throw new TrackTopologyError(
        'INVALID_TRACK_GEOMETRY',
        'section requires at least two vertices',
      );
    }
    const first = positionOf(ordered[0] as TrackVertex);
    if (previousSectionEnd && norm(sub(previousSectionEnd, first)) > 0.02) {
      throw new TrackTopologyError(
        'CROSS_REGION_DISCONNECTED',
        'section endpoint mismatch greater than 0.02 m',
      );
    }
    previousSectionEnd = positionOf(ordered.at(-1) as TrackVertex);
    if (section.segmentId) {
      orderedSegmentRefs.push({ segmentId: section.segmentId, reversed });
    }
    for (const [index, vertex] of ordered.entries()) {
      const position = positionOf(vertex);
      const prior = ordered[index - 1];
      if (
        prior &&
        section.segmentId === CENTROID_SEGMENT &&
        input.frameId === TOKYO_CORRIDOR_FRAME.frameId
      ) {
        const previous = positionOf(prior);
        const matches = (a: Point, b: Point) =>
          distanceXZ(a, stationCentroid) < 0.5 && distanceXZ(b, northPlatformEnd) < 0.5;
        if (matches(position, previous) || matches(previous, position)) {
          throw new TrackTopologyError(
            'STATION_CENTROID_AS_TRACK',
            'registered segment ends at the station centroid',
          );
        }
      }
      const cantRad = vertex.cant ? (reversed ? -1 : 1) * vertex.cant.radians : null;
      if (cantRad !== null && (!Number.isFinite(cantRad) || Math.abs(cantRad) >= Math.PI / 2)) {
        throw new TrackTopologyError('INVALID_TRACK_GEOMETRY', 'invalid cant');
      }
      pushDistinct(vertices, {
        position,
        elevation: { ...vertex.elevation },
        cantRad,
        ...(vertex.controlPoint && { controlPoint: vertex.controlPoint }),
        allowLongTunnelSpan: index > 0 && section.allowLongTunnelSpan === true,
      });
    }
  }
  if (
    vertices.length < 2 ||
    (input.operatingKm !== null && !(Number.isFinite(input.operatingKm) && input.operatingKm > 0))
  ) {
    throw new TrackTopologyError(
      'INVALID_TRACK_GEOMETRY',
      'missing trajectory or invalid operating distance',
    );
  }
  for (const approach of input.stationApproaches ?? []) {
    rejectStationOvershoot(vertices, approach);
  }
  if (!input.switchbackAllowed) {
    rejectHairpins(vertices, input.hairpinLimitDeg ?? 45);
  }

  let lengthM = 0;
  let last: Point | undefined;
  const points = vertices.map(({ allowLongTunnelSpan, ...point }): PhysicalTrackPoint => {
    const p = point.position;
    if (last) {
      const length = norm(sub(p, last));
      if (length > 500 && !allowLongTunnelSpan) {
        throw new TrackTopologyError('SEGMENT_LONG_JUMP', `edge of ${length} m`);
      }
      if (distanceXZ(p, last) === 0) {
        throw new TrackTopologyError(
          'INVALID_TRACK_GEOMETRY',
          'no horizontal progress between hard points',
        );
      }
      lengthM += length;
    }
    last = p;
    return { ...point, arcSM: lengthM };
  });

  const operatingM = (input.operatingKm ?? 0) * 1000;
  return {
    track: {
      physicalTrackId: input.physicalTrackId,
      frameId: input.frameId,
      direction: input.direction,
      operatingKm: input.operatingKm,
      orderedSegmentRefs,
      lengthM,
      points,
    },
    warnings:
      operatingM > 0 && Math.abs(lengthM - operatingM) / operatingM > 0.25
        ? ['ARC_OPERATING_KM_DIVERGENCE']
        : [],
  };
}

export function sampleTrack(
  track: PhysicalTrack,
  arcSM: number,
): { position: Point; cantRad: number } {
  if (!(arcSM >= 0 && arcSM <= track.lengthM) || track.points.length < 2) {
    throw new RangeError('Arc length outside compiled track');
  }
  let left = 0;
  let right = track.points.length - 1;
  while (right - left > 1) {
    const i = Math.floor((left + right) / 2);
    if ((track.points[i] as PhysicalTrackPoint).arcSM <= arcSM) {
      left = i;
    } else {
      right = i;
    }
  }
  const a = track.points[left] as PhysicalTrackPoint;
  const b = track.points[right] as PhysicalTrackPoint;
  const t = (arcSM - a.arcSM) / (b.arcSM - a.arcSM);
  const cantRad =
    t === 0
      ? a.cantRad
      : t === 1
        ? b.cantRad
        : a.cantRad === null || b.cantRad === null
          ? null
          : a.cantRad + t * (b.cantRad - a.cantRad);
  return { position: lerp(a.position, b.position, t), cantRad: cantRad ?? 0 };
}
