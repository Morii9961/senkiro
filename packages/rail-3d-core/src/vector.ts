import type { LocalMetricPosition as Point } from '@senkiro/contracts';

export function add(a: Point, b: Point): Point {
  return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z };
}

export function sub(a: Point, b: Point): Point {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}

export function scale(point: Point, factor: number): Point {
  return { x: point.x * factor, y: point.y * factor, z: point.z * factor };
}

export function dot(a: Point, b: Point): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

export function cross(a: Point, b: Point): Point {
  return { x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x };
}

export function norm(point: Point): number {
  return Math.hypot(point.x, point.y, point.z);
}

export function unit(point: Point): Point {
  return scale(point, 1 / norm(point));
}

export function lerp(a: Point, b: Point, t: number): Point {
  return add(a, scale(sub(b, a), t));
}

export function isFinitePoint(point: Point): boolean {
  return Number.isFinite(point.x) && Number.isFinite(point.y) && Number.isFinite(point.z);
}

/** Project in plan, interpolating edge Y and independently accumulating edge chainage. */
export function projectXZ(point: Point, line: readonly Point[]) {
  let best: { position: Point; arcSM: number; gapM: number; atEnd: boolean } | undefined;
  let s = 0;
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1] as Point;
    const b = line[i] as Point;
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const run = Math.hypot(dx, dz);
    const length = Math.hypot(run, b.y - a.y);
    if (run > 0) {
      const t = Math.max(0, Math.min(1, ((point.x - a.x) * dx + (point.z - a.z) * dz) / run ** 2));
      const position = lerp(a, b, t);
      const gapM = Math.hypot(point.x - position.x, point.z - position.z);
      if (best === undefined || gapM < best.gapM) {
        best = {
          position,
          gapM,
          arcSM: s + t * length,
          atEnd: (i === 1 && t === 0) || (i === line.length - 1 && t === 1),
        };
      }
    }
    s += length;
  }
  return best;
}
