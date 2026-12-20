/**
 * V2-W1-S3 · Fold-spike cleanup for station-to-station polylines.
 *
 * The audit in `docs/3d-research/v2-hero-anchors-and-corridors.json` found ten 163°–180°
 * out-and-back spurs on seven Yamanote / Chuo / Tokaido legs: the stored geometry runs past a
 * station marker (or around it) and then doubles back onto the marker. A train following that
 * polyline would drive "forward–back–forward" through the station. Everything here is pure plan
 * (XZ) math in the local metric frame; no vertex is invented, vertices are only removed.
 */

export interface PlanPoint {
  readonly x: number;
  readonly z: number;
}

/** Default fold threshold used by the V2-W0-S1 audit (`corridorAudit.thresholds.foldDeg`). */
export const FOLD_SPIKE_THRESHOLD_DEG = 150;
/** Consecutive vertices closer than this are treated as the same point. */
export const DUPLICATE_VERTEX_TOLERANCE_M = 0.05;

export interface TurnSample {
  readonly index: number;
  readonly turnDeg: number;
  readonly armBeforeM: number;
  readonly armAfterM: number;
}

/** Heading change at `at`: 0° = straight through, 180° = full reversal. */
export function turnDegAt(previous: PlanPoint, at: PlanPoint, next: PlanPoint): number {
  const ax = at.x - previous.x;
  const az = at.z - previous.z;
  const bx = next.x - at.x;
  const bz = next.z - at.z;
  if ((ax === 0 && az === 0) || (bx === 0 && bz === 0)) {
    return 0;
  }
  return (Math.atan2(Math.abs(ax * bz - az * bx), ax * bx + az * bz) * 180) / Math.PI;
}

function distance(a: PlanPoint, b: PlanPoint): number {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

/**
 * Turn angle at every vertex that has two neighbours. For a closed ring every vertex has
 * neighbours (the ring must not repeat its first point at the end).
 */
export function measureTurns(points: readonly PlanPoint[], closed = false): TurnSample[] {
  const n = points.length;
  const turns: TurnSample[] = [];
  if (n < 3) {
    return turns;
  }
  const start = closed ? 0 : 1;
  const end = closed ? n : n - 1;
  for (let i = start; i < end; i++) {
    const previous = points[(i - 1 + n) % n] as PlanPoint;
    const at = points[i] as PlanPoint;
    const next = points[(i + 1) % n] as PlanPoint;
    turns.push({
      index: i,
      turnDeg: turnDegAt(previous, at, next),
      armBeforeM: distance(previous, at),
      armAfterM: distance(at, next),
    });
  }
  return turns;
}

export function maxTurn(points: readonly PlanPoint[], closed = false): TurnSample | null {
  let best: TurnSample | null = null;
  for (const turn of measureTurns(points, closed)) {
    if (best === null || turn.turnDeg > best.turnDeg) {
      best = turn;
    }
  }
  return best;
}

function dedupe<T extends PlanPoint>(points: T[], closed: boolean, toleranceM: number): T[] {
  const out: T[] = [];
  for (const point of points) {
    const last = out.at(-1);
    if (last && distance(last, point) < toleranceM) {
      continue;
    }
    out.push(point);
  }
  while (closed && out.length > 1 && distance(out[0] as T, out.at(-1) as T) < toleranceM) {
    out.pop();
  }
  return out;
}

export interface RemovedSpikeVertex<T extends PlanPoint> {
  readonly vertex: T;
  /** Turn angle at the moment the vertex was removed. */
  readonly turnDeg: number;
  readonly armBeforeM: number;
  readonly armAfterM: number;
  /** 1-based order of removal. */
  readonly pass: number;
}

export interface FoldCleanupResult<T extends PlanPoint> {
  readonly points: readonly T[];
  readonly removed: readonly RemovedSpikeVertex<T>[];
  readonly maxTurnBefore: TurnSample | null;
  readonly maxTurnAfter: TurnSample | null;
}

export interface FoldCleanupOptions {
  readonly foldDeg?: number;
  readonly closed?: boolean;
  readonly duplicateToleranceM?: number;
  /** Safety valve against malformed input. */
  readonly maxPasses?: number;
}

/**
 * Deterministically delete fold apexes: repeatedly remove the vertex with the largest turn while
 * that turn is ≥ `foldDeg`. Ties resolve to the lowest index, so output never depends on object
 * identity. Endpoints of an open polyline are never removed.
 */
export function removeFoldSpikes<T extends PlanPoint>(
  input: readonly T[],
  options: FoldCleanupOptions = {},
): FoldCleanupResult<T> {
  const foldDeg = options.foldDeg ?? FOLD_SPIKE_THRESHOLD_DEG;
  const closed = options.closed ?? false;
  const toleranceM = options.duplicateToleranceM ?? DUPLICATE_VERTEX_TOLERANCE_M;
  const maxPasses = options.maxPasses ?? input.length + 1;
  if (!(foldDeg > 0 && foldDeg <= 180)) {
    throw new RangeError('foldDeg must be in (0, 180]');
  }
  for (const point of input) {
    if (!Number.isFinite(point.x) || !Number.isFinite(point.z)) {
      throw new RangeError('Non-finite polyline vertex');
    }
  }
  let points = dedupe([...input], closed, toleranceM);
  const maxTurnBefore = maxTurn(points, closed);
  const removed: RemovedSpikeVertex<T>[] = [];
  for (let pass = 1; pass <= maxPasses; pass++) {
    const worst = maxTurn(points, closed);
    if (worst === null || worst.turnDeg < foldDeg || points.length <= (closed ? 3 : 2)) {
      return { points, removed, maxTurnBefore, maxTurnAfter: worst };
    }
    removed.push({
      vertex: points[worst.index] as T,
      turnDeg: worst.turnDeg,
      armBeforeM: worst.armBeforeM,
      armAfterM: worst.armAfterM,
      pass,
    });
    points = dedupe(points.toSpliced(worst.index, 1), closed, toleranceM);
  }
  throw new RangeError('Fold cleanup did not converge');
}

export interface PolylineProjection {
  /** Arc length of the foot point measured along `points` from vertex 0. */
  readonly arcSM: number;
  /** Perpendicular plan distance from the query point to the foot point. */
  readonly gapM: number;
  readonly foot: PlanPoint;
  /** Edge index i (foot lies on points[i] → points[i + 1]). */
  readonly edgeIndex: number;
}

/** Cumulative plan arc length; `arc[0] = 0`, `arc[n - 1] = total`. */
export function cumulativeArcLengths(points: readonly PlanPoint[]): Float64Array {
  const arc = new Float64Array(points.length);
  for (let i = 1; i < points.length; i++) {
    arc[i] = (arc[i - 1] as number) + distance(points[i - 1] as PlanPoint, points[i] as PlanPoint);
  }
  return arc;
}

/** Perpendicular-foot (along-track) projection of a point onto an open polyline. */
export function projectOntoPolyline(
  point: PlanPoint,
  points: readonly PlanPoint[],
  arc: Float64Array = cumulativeArcLengths(points),
): PolylineProjection {
  if (points.length < 2) {
    throw new RangeError('Projection requires at least two vertices');
  }
  let best: PolylineProjection | undefined;
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i] as PlanPoint;
    const b = points[i + 1] as PlanPoint;
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const run2 = dx * dx + dz * dz;
    if (run2 === 0) {
      continue;
    }
    const t = Math.max(0, Math.min(1, ((point.x - a.x) * dx + (point.z - a.z) * dz) / run2));
    const foot = { x: a.x + t * dx, z: a.z + t * dz };
    const gapM = distance(point, foot);
    if (best === undefined || gapM < best.gapM) {
      best = { arcSM: (arc[i] as number) + t * Math.sqrt(run2), gapM, foot, edgeIndex: i };
    }
  }
  if (!best) {
    throw new RangeError('Degenerate polyline');
  }
  return best;
}
