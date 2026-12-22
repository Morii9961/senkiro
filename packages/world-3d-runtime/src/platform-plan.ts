import type { SmoothTrack } from '@senkiro/world-3d-motion';
import type { AlignmentPlatform, RailAlignment } from './rail-alignment.ts';

/** Walking surface above the rail, as on JR commuter platforms. */
export const PLATFORM_HEIGHT_M = 1.1;
/** Track centre to platform edge. Mapped outlines are too coarse to place an edge. */
export const PLATFORM_EDGE_M = 1.6;
export const BAY_PITCH_M = 12;
export const BAY_WIDTH_M = 7.2;
const MIN_WIDTH_M = 3.4;
const MAX_WIDTH_M = 11;

export interface PlatformBay {
  readonly chainageM: number;
  readonly widthM: number;
}

export interface PlatformRun {
  readonly platformId: number;
  readonly anchorId: string;
  readonly trackId: string;
  readonly side: 'left' | 'right';
  readonly trackRef: string | null;
  readonly fromM: number;
  readonly toM: number;
  readonly bays: readonly PlatformBay[];
  /** Index of the bay replaced by the stair and escalator module. */
  readonly stairBay: number;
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

function lateralDistance(from: SmoothTrack, s: number, to: SmoothTrack): number {
  const p = from.sample(s);
  let best = Number.POSITIVE_INFINITY;
  for (let k = 0; k <= to.lengthM; k += 4) {
    const q = to.sample(k);
    best = Math.min(best, Math.hypot(q.x - p.x, q.z - p.z));
  }
  return best;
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
      let width = far - PLATFORM_EDGE_M;
      if (otherTrack) {
        width = Math.min(width, lateralDistance(track, s, otherTrack) - 2 * PLATFORM_EDGE_M);
      }
      if (width < MIN_WIDTH_M * 0.75) {
        continue;
      }
      width = Math.min(MAX_WIDTH_M, Math.max(MIN_WIDTH_M, width));
      const p = track.sample(s);
      const k = (face.side === 'left' ? 1 : -1) * (PLATFORM_EDGE_M + width / 2);
      const x = p.x + p.lx * k;
      const z = p.z + p.lz * k;
      if (taken.some((t) => Math.hypot(t.x - x, t.z - z) < 8)) {
        continue;
      }
      bays.push({ chainageM: s, widthM: width });
    }
    // A leftover of one or two bays is the tail of a neighbouring platform, not a platform.
    if (bays.length < 3) {
      continue;
    }
    for (const bay of bays) {
      const p = track.sample(bay.chainageM);
      const k = (face.side === 'left' ? 1 : -1) * (PLATFORM_EDGE_M + bay.widthM / 2);
      taken.push({ x: p.x + p.lx * k, z: p.z + p.lz * k });
    }
    runs.push({
      platformId: platform.wayId,
      anchorId: stop.anchorId,
      trackId: face.trackId,
      side: face.side,
      trackRef: stop.trackRef,
      fromM: (bays[0] as PlatformBay).chainageM - BAY_PITCH_M / 2,
      toM: (bays.at(-1) as PlatformBay).chainageM + BAY_PITCH_M / 2,
      bays,
      stairBay: Math.floor(bays.length * 0.36),
    });
  }
  return runs;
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
