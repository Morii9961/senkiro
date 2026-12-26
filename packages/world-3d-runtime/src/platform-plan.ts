import { DEFAULT_CONSIST_LAYOUT, type SmoothTrack } from '@senkiro/world-3d-motion';
import type {
  AlignmentPlatform,
  RailAlignment,
  UndergroundScreenDoorKind,
} from './rail-alignment.ts';

/** Walking surface above the rail, as on JR commuter platforms. */
export const PLATFORM_HEIGHT_M = 1.1;
/** Track centre to platform edge on straight track. Mapped outlines are too coarse to place it. */
export const PLATFORM_EDGE_M = 1.6;
export const BAY_PITCH_M = 12;
export const BAY_WIDTH_M = 7.2;
/** Widest part of the train beside a platform: the handrails at the cab doors. */
export const TRAIN_HALF_WIDTH_M = 1.534;
const GAP_M = PLATFORM_EDGE_M - TRAIN_HALF_WIDTH_M;
/** Where those handrails sit, from the middle of a 20 m car. */
const CAR_HALF_LENGTH_M = 9.8;
const MIN_WIDTH_M = 3.4;
const MAX_WIDTH_M = 11;

export interface PlatformBay {
  readonly chainageM: number;
  readonly widthM: number;
  /** Track centre to the edge of this bay: wider on curves, where cars swing out. */
  readonly edgeM: number;
}

export interface PlatformRun {
  readonly platformId: number;
  readonly anchorId: string;
  readonly trackId: string;
  readonly side: 'left' | 'right';
  readonly trackRef: string | null;
  /** The track on the other side of an island platform, when trains stop there too. */
  readonly shared: { readonly trackId: string; readonly trackRef: string | null } | null;
  readonly fromM: number;
  readonly toM: number;
  readonly bays: readonly PlatformBay[];
  /** Index of the bay replaced by the stair and escalator module. */
  readonly stairBay: number;
  /** Set where this platform differs from the style of its line. */
  readonly screenDoors?: UndergroundScreenDoorKind;
}

/** Distances at which the cross-section of a track meets the platform outline, on one side. */
function outlineCrossings(
  track: SmoothTrack,
  chainageM: number,
  side: 'left' | 'right',
  outline: readonly (readonly [number, number])[],
): number[] {
  const p = track.sample(chainageM);
  const sign = side === 'left' ? 1 : -1;
  const dx = p.lx * sign;
  const dz = p.lz * sign;
  const hits: number[] = [];
  for (let i = 0; i < outline.length; i += 1) {
    const [ax, az] = outline[i] as readonly [number, number];
    const [bx, bz] = outline[(i + 1) % outline.length] as readonly [number, number];
    // Signed offsets along the track of both ends; the cross-section passes where the sign changes.
    const a = (ax - p.x) * p.hx + (az - p.z) * p.hz;
    const b = (bx - p.x) * p.hx + (bz - p.z) * p.hz;
    if (a > 0 === b > 0) {
      continue;
    }
    const t = a / (a - b);
    const lateral = (ax + (bx - ax) * t - p.x) * dx + (az + (bz - az) * t - p.z) * dz;
    if (lateral > 0) {
      hits.push(lateral);
    }
  }
  return hits.sort((m, n) => m - n);
}

type Point = readonly [x: number, z: number];

/**
 * How far a train on `track` stays from a straight platform edge while it runs past, in metres. A car
 * is a chord between its bogies, so its middle cuts into a curve and its ends swing out of it.
 */
function clearance(track: SmoothTrack, nearM: number, edge: readonly Point[]): number {
  const half = DEFAULT_CONSIST_LAYOUT.bogieCentreDistanceM / 2;
  let gap = Number.POSITIVE_INFINITY;
  for (let s = nearM - 24; s <= nearM + 24; s += 1) {
    if (s - half < 0 || s + half > track.lengthM) {
      continue;
    }
    const a = track.sample(s - half);
    const b = track.sample(s + half);
    const l = Math.hypot(b.x - a.x, b.z - a.z);
    const hx = (b.x - a.x) / l;
    const hz = (b.z - a.z) / l;
    for (const [x, z] of edge) {
      const dx = x - (a.x + b.x) / 2;
      const dz = z - (a.z + b.z) / 2;
      if (Math.abs(dx * hx + dz * hz) <= CAR_HALF_LENGTH_M) {
        gap = Math.min(gap, Math.abs(dz * hx - dx * hz) - TRAIN_HALF_WIDTH_M);
      }
    }
  }
  return gap;
}

function nearestChainage(to: SmoothTrack, [x, z]: Point): number {
  let best = Number.POSITIVE_INFINITY;
  let at = 0;
  for (let k = 0; k <= to.lengthM; k += 4) {
    const q = to.sample(k);
    const d = Math.hypot(q.x - x, q.z - z);
    if (d < best) {
      best = d;
      at = k;
    }
  }
  return at;
}

/**
 * Lays platform bays along the mapped platforms. Length, position, side and width come from the
 * map; the edge gap and the bay itself are representative.
 */
export function planPlatforms(
  alignment: RailAlignment,
  tracks: ReadonlyMap<string, SmoothTrack>,
  origin: { readonly easting: number; readonly northing: number },
): PlatformRun[] {
  const runs: PlatformRun[] = [];
  const taken: { x: number; z: number }[] = [];
  const longestFirst = [...alignment.platforms].sort((a, b) => length(b) - length(a));
  for (const platform of longestFirst) {
    const outline = platform.outline.map(
      ([e, n]) => [e - origin.easting, -(n - origin.northing)] as const,
    );
    const face = [...platform.faces].sort((a, b) => b.toM - b.fromM - (a.toM - a.fromM))[0];
    const track = face && tracks.get(face.trackId);
    const spec = face && alignment.tracks.find((t) => t.trackId === face.trackId);
    if (!face || !track || !spec) {
      continue;
    }
    const middle = (face.fromM + face.toM) / 2;
    const stop = [...spec.stops].sort(
      (a, b) => Math.abs(a.chainageM - middle) - Math.abs(b.chainageM - middle),
    )[0];
    if (!stop) {
      continue;
    }
    const other = platform.faces.find((f) => f.trackId !== face.trackId);
    const otherTrack = other && tracks.get(other.trackId);
    const count = Math.floor((face.toM - face.fromM) / BAY_PITCH_M);
    const start = middle - (count * BAY_PITCH_M) / 2;
    const bays: PlatformBay[] = [];
    for (let i = 0; i < count; i += 1) {
      const s = start + (i + 0.5) * BAY_PITCH_M;
      const far = outlineCrossings(track, s, face.side, outline).at(-1);
      if (far === undefined) {
        continue;
      }
      const p = track.sample(s);
      const sign = face.side === 'left' ? 1 : -1;
      const line = (offsetM: number): Point[] =>
        [-0.5, -0.25, 0, 0.25, 0.5].map((u) => [
          p.x + p.lx * sign * offsetM + p.hx * u * BAY_PITCH_M,
          p.z + p.lz * sign * offsetM + p.hz * u * BAY_PITCH_M,
        ]);
      const edgeM =
        PLATFORM_EDGE_M + Math.max(0, GAP_M - clearance(track, s, line(PLATFORM_EDGE_M)));
      let width = far - edgeM;
      if (width < MIN_WIDTH_M * 0.75) {
        continue;
      }
      width = Math.min(MAX_WIDTH_M, Math.max(MIN_WIDTH_M, width));
      if (otherTrack) {
        const q = otherTrack.sample(nearestChainage(otherTrack, [p.x, p.z]));
        // The nearest sample may be two metres along; only the distance across counts.
        const l = Math.hypot(q.hx, q.hz);
        const apart =
          platform.kind === 'island'
            ? Math.abs((q.x - p.x) * q.hz - (q.z - p.z) * q.hx) / l
            : Math.hypot(q.x - p.x, q.z - p.z);
        const between = apart - edgeM - PLATFORM_EDGE_M;
        width = platform.kind === 'island' ? between : Math.min(width, between);
        const back = line(edgeM + width);
        const near = nearestChainage(otherTrack, back[2] as Point);
        width -= Math.max(0, GAP_M - clearance(otherTrack, near, back));
        if (width < MIN_WIDTH_M * 0.75) {
          continue;
        }
      }
      const k = sign * (edgeM + width / 2);
      const x = p.x + p.lx * k;
      const z = p.z + p.lz * k;
      if (taken.some((t) => Math.hypot(t.x - x, t.z - z) < 8)) {
        continue;
      }
      bays.push({ chainageM: s, widthM: width, edgeM });
    }
    // A leftover of one or two bays is the tail of a neighbouring platform, not a platform.
    if (bays.length < 3) {
      continue;
    }
    for (const bay of bays) {
      const p = track.sample(bay.chainageM);
      const k = (face.side === 'left' ? 1 : -1) * (bay.edgeM + bay.widthM / 2);
      taken.push({ x: p.x + p.lx * k, z: p.z + p.lz * k });
    }
    runs.push({
      platformId: platform.wayId,
      anchorId: stop.anchorId,
      trackId: face.trackId,
      side: face.side,
      trackRef: stop.trackRef,
      shared: opposite(alignment, stop.anchorId, other?.trackId),
      fromM: (bays[0] as PlatformBay).chainageM - BAY_PITCH_M / 2,
      toM: (bays.at(-1) as PlatformBay).chainageM + BAY_PITCH_M / 2,
      bays,
      stairBay: Math.floor(bays.length * 0.36),
      ...(platform.screenDoors ? { screenDoors: platform.screenDoors } : {}),
    });
  }
  return runs;
}

function opposite(
  alignment: RailAlignment,
  anchorId: string,
  trackId: string | undefined,
): PlatformRun['shared'] {
  const stop = alignment.tracks
    .find((t) => t.trackId === trackId)
    ?.stops.find((s) => s.anchorId === anchorId);
  return trackId && stop ? { trackId, trackRef: stop.trackRef } : null;
}

const length = (p: AlignmentPlatform): number =>
  Math.max(...p.faces.map((f) => f.toM - f.fromM), 0);

export interface StationStopPlan {
  readonly anchorId: string;
  /** Chainage of the train's nose when it stands at the platform. */
  readonly headChainageM: number;
  readonly doorSide: 'L' | 'R' | null;
  readonly trackRef: string | null;
  readonly platformFromM: number;
  readonly platformToM: number;
}

/** Centres the train on the platform face its stop position belongs to. */
export function planStops(
  alignment: RailAlignment,
  trackId: string,
  trainLengthM: number,
): StationStopPlan[] {
  const spec = alignment.tracks.find((t) => t.trackId === trackId);
  if (!spec) {
    return [];
  }
  const faces = alignment.platforms.flatMap((p) => p.faces.filter((f) => f.trackId === trackId));
  return spec.stops.map((stop) => {
    const face = faces
      .filter((f) => stop.chainageM >= f.fromM - 150 && stop.chainageM <= f.toM + 150)
      .sort((a, b) => b.toM - b.fromM - (a.toM - a.fromM))[0];
    const nose = face ? (face.fromM + face.toM) / 2 + trainLengthM / 2 : stop.chainageM;
    return {
      anchorId: stop.anchorId,
      headChainageM: Math.min(spec.lengthM - 5, Math.max(trainLengthM + 5, nose)),
      doorSide: face ? (face.side === 'left' ? 'L' : 'R') : null,
      trackRef: stop.trackRef,
      platformFromM: face?.fromM ?? stop.chainageM - trainLengthM / 2,
      platformToM: face?.toM ?? stop.chainageM + trainLengthM / 2,
    };
  });
}
