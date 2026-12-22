/**
 * Planar polygon helpers: convex clipping (Sutherland–Hodgman), earcut triangulation of 2D
 * polygons with holes and of planar 3D polygons, ring orientation and areas.
 */

import earcut from 'earcut';

/** A ring of 2D points, flat [x0, y0, x1, y1, …], not closed (first ≠ last). */
export type Ring2 = number[];
/** A ring of 3D points, flat [x0, y0, z0, …], not closed. */
export type Ring3 = number[];

export interface Polygon2 {
  readonly outer: Ring2;
  readonly holes: readonly Ring2[];
}

export function signedArea2(ring: Ring2): number {
  let a = 0;
  const n = ring.length / 2;
  for (let i = 0; i < n; i += 1) {
    const j = (i + 1) % n;
    a += (ring[i * 2] as number) * (ring[j * 2 + 1] as number);
    a -= (ring[j * 2] as number) * (ring[i * 2 + 1] as number);
  }
  return a / 2;
}

/** Drops a duplicated closing point and consecutive duplicates. */
export function cleanRing2(ring: Ring2, eps = 1e-6): Ring2 {
  const out: number[] = [];
  for (let i = 0; i < ring.length; i += 2) {
    const x = ring[i] as number;
    const y = ring[i + 1] as number;
    const n = out.length;
    if (
      n >= 2 &&
      Math.abs((out[n - 2] as number) - x) < eps &&
      Math.abs((out[n - 1] as number) - y) < eps
    ) {
      continue;
    }
    out.push(x, y);
  }
  while (
    out.length >= 4 &&
    Math.abs((out[0] as number) - (out[out.length - 2] as number)) < eps &&
    Math.abs((out[1] as number) - (out[out.length - 1] as number)) < eps
  ) {
    out.length -= 2;
  }
  return out;
}

export function cleanRing3(ring: Ring3, eps = 1e-6): Ring3 {
  const out: number[] = [];
  for (let i = 0; i < ring.length; i += 3) {
    const x = ring[i] as number;
    const y = ring[i + 1] as number;
    const z = ring[i + 2] as number;
    const n = out.length;
    if (
      n >= 3 &&
      Math.abs((out[n - 3] as number) - x) < eps &&
      Math.abs((out[n - 2] as number) - y) < eps &&
      Math.abs((out[n - 1] as number) - z) < eps
    ) {
      continue;
    }
    out.push(x, y, z);
  }
  while (
    out.length >= 6 &&
    Math.abs((out[0] as number) - (out[out.length - 3] as number)) < eps &&
    Math.abs((out[1] as number) - (out[out.length - 2] as number)) < eps &&
    Math.abs((out[2] as number) - (out[out.length - 1] as number)) < eps
  ) {
    out.length -= 3;
  }
  return out;
}

/** Triangulates a 2D polygon with holes; returns flat [x0,y0,x1,y1,x2,y2, …] per triangle. */
export function triangulate2(polygon: Polygon2): number[] {
  const outer = cleanRing2(polygon.outer);
  if (outer.length < 6) {
    return [];
  }
  const flat = [...outer];
  const holeIdx: number[] = [];
  for (const hole of polygon.holes) {
    const h = cleanRing2(hole);
    if (h.length >= 6) {
      holeIdx.push(flat.length / 2);
      flat.push(...h);
    }
  }
  const idx = earcut(flat, holeIdx, 2);
  const out: number[] = [];
  for (const i of idx) {
    out.push(flat[i * 2] as number, flat[i * 2 + 1] as number);
  }
  return out;
}

/** Newell normal (unnormalised) of a 3D ring. */
export function newellNormal(ring: Ring3): [number, number, number] {
  let nx = 0;
  let ny = 0;
  let nz = 0;
  const n = ring.length / 3;
  // Subtract the first vertex for numerical stability with large coordinates.
  const ox = ring[0] as number;
  const oy = ring[1] as number;
  const oz = ring[2] as number;
  for (let i = 0; i < n; i += 1) {
    const j = (i + 1) % n;
    const x0 = (ring[i * 3] as number) - ox;
    const y0 = (ring[i * 3 + 1] as number) - oy;
    const z0 = (ring[i * 3 + 2] as number) - oz;
    const x1 = (ring[j * 3] as number) - ox;
    const y1 = (ring[j * 3 + 1] as number) - oy;
    const z1 = (ring[j * 3 + 2] as number) - oz;
    nx += (y0 - y1) * (z0 + z1);
    ny += (z0 - z1) * (x0 + x1);
    nz += (x0 - x1) * (y0 + y1);
  }
  return [nx, ny, nz];
}

export interface PlanarTriangulation {
  /** Unit normal following the exterior ring's winding (right-hand rule). */
  readonly normal: [number, number, number];
  readonly area: number;
  /** Vertices flat [x,y,z,…] (outer then holes). */
  readonly vertices: number[];
  readonly indices: number[];
}

/** Triangulates a planar 3D polygon with holes by projecting onto its dominant plane. */
export function triangulatePlanar3(
  outer: Ring3,
  holes: readonly Ring3[],
): PlanarTriangulation | null {
  const o = cleanRing3(outer);
  if (o.length < 9) {
    return null;
  }
  const [nx, ny, nz] = newellNormal(o);
  const len = Math.hypot(nx, ny, nz);
  if (!(len > 1e-9)) {
    return null;
  }
  const ax = Math.abs(nx);
  const ay = Math.abs(ny);
  const az = Math.abs(nz);
  // Drop the dominant axis; keep orientation consistent so earcut sees a proper polygon.
  const drop = az >= ax && az >= ay ? 2 : ax >= ay ? 0 : 1;
  const vertices = [...o];
  const holeIdx: number[] = [];
  for (const hole of holes) {
    const h = cleanRing3(hole);
    if (h.length >= 9) {
      holeIdx.push(vertices.length / 3);
      vertices.push(...h);
    }
  }
  const flat: number[] = [];
  for (let i = 0; i < vertices.length; i += 3) {
    const x = vertices[i] as number;
    const y = vertices[i + 1] as number;
    const z = vertices[i + 2] as number;
    if (drop === 2) {
      flat.push(x, y);
    } else if (drop === 0) {
      flat.push(y, z);
    } else {
      flat.push(z, x);
    }
  }
  const raw = earcut(flat, holeIdx, 2);
  const normal: [number, number, number] = [nx / len, ny / len, nz / len];
  // Re-wind each triangle to match the polygon normal.
  const indices: number[] = [];
  for (let t = 0; t < raw.length; t += 3) {
    const a = raw[t] as number;
    const b = raw[t + 1] as number;
    const c = raw[t + 2] as number;
    const ux = (vertices[b * 3] as number) - (vertices[a * 3] as number);
    const uy = (vertices[b * 3 + 1] as number) - (vertices[a * 3 + 1] as number);
    const uz = (vertices[b * 3 + 2] as number) - (vertices[a * 3 + 2] as number);
    const vx = (vertices[c * 3] as number) - (vertices[a * 3] as number);
    const vy = (vertices[c * 3 + 1] as number) - (vertices[a * 3 + 1] as number);
    const vz = (vertices[c * 3 + 2] as number) - (vertices[a * 3 + 2] as number);
    const dot =
      (uy * vz - uz * vy) * normal[0] +
      (uz * vx - ux * vz) * normal[1] +
      (ux * vy - uy * vx) * normal[2];
    if (dot >= 0) {
      indices.push(a, b, c);
    } else {
      indices.push(a, c, b);
    }
  }
  return { normal, area: len / 2, vertices, indices };
}

/**
 * Clips a convex or concave polygon (flat 2D) against the half-plane a·x + b·y + c ≥ 0.
 * Sutherland–Hodgman; exact for convex clip regions.
 */
export function clipHalfPlane(poly: number[], a: number, b: number, c: number): number[] {
  const out: number[] = [];
  const n = poly.length / 2;
  if (n === 0) {
    return out;
  }
  for (let i = 0; i < n; i += 1) {
    const x0 = poly[i * 2] as number;
    const y0 = poly[i * 2 + 1] as number;
    const j = (i + 1) % n;
    const x1 = poly[j * 2] as number;
    const y1 = poly[j * 2 + 1] as number;
    const d0 = a * x0 + b * y0 + c;
    const d1 = a * x1 + b * y1 + c;
    if (d0 >= 0) {
      out.push(x0, y0);
    }
    if (d0 >= 0 !== d1 >= 0) {
      const t = d0 / (d0 - d1);
      out.push(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t);
    }
  }
  return out;
}

export function clipRect(
  poly: number[],
  minX: number,
  minY: number,
  maxX: number,
  maxY: number,
): number[] {
  let p = clipHalfPlane(poly, 1, 0, -minX);
  p = clipHalfPlane(p, -1, 0, maxX);
  p = clipHalfPlane(p, 0, 1, -minY);
  return clipHalfPlane(p, 0, -1, maxY);
}
