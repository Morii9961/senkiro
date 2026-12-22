/**
 * Continuous profile sweep along a smoothed alignment. Stations share vertices along the track, so
 * the surface has no creases between stations (only the intended profile edges are hard). Normals
 * are analytic per profile edge; UVs are metres (u across the profile perimeter, v = chainage) for
 * world-scale PBR tiling.
 */

import { BufferAttribute, BufferGeometry, Vector3 } from 'three';
import { at } from '../math/scalar.ts';
import {
  createTrackSample,
  type SmoothTrack,
  type TrackSample,
} from '../track-dynamics/smooth-track.ts';
import type { Profile2 } from './profiles.ts';

export interface SweepStation {
  readonly chainageM: number;
  /** Rail-top centreline relative to the corridor origin. */
  readonly x: number;
  readonly y: number;
  readonly z: number;
  /** Right-pointing horizontal unit vector. */
  readonly rx: number;
  readonly rz: number;
  /** Cross-level rotation about the centreline (rad, + raises the right side). */
  readonly cantRad: number;
}

/** Chainage stations every node spacing (≈2 m) from `fromM` to `toM`, end included. */
export function sweepStations(
  track: SmoothTrack,
  fromM: number,
  toM: number,
  origin: Vector3,
  cantRadAt: ((chainageM: number) => number) | null,
): SweepStation[] {
  const h = track.spacingM;
  const out: SweepStation[] = [];
  const sample: TrackSample = createTrackSample();
  const n = Math.max(1, Math.ceil((toM - fromM) / h - 1e-9));
  for (let i = 0; i <= n; i += 1) {
    const s = i === n ? toM : fromM + i * h;
    track.sample(s, sample);
    out.push({
      chainageM: s,
      x: sample.x - origin.x,
      y: sample.y - origin.y,
      z: sample.z - origin.z,
      rx: -sample.hz,
      rz: sample.hx,
      cantRad: cantRadAt ? cantRadAt(s) : 0,
    });
  }
  return out;
}

export class GeometryBuffers {
  readonly positions: number[] = [];
  readonly normals: number[] = [];
  readonly uvs: number[] = [];
  readonly indices: number[] = [];

  get vertexCount(): number {
    return this.positions.length / 3;
  }

  toGeometry(): BufferGeometry {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.positions), 3));
    g.setAttribute('normal', new BufferAttribute(new Float32Array(this.normals), 3));
    g.setAttribute('uv', new BufferAttribute(new Float32Array(this.uvs), 2));
    const count = this.vertexCount;
    g.setIndex(
      new BufferAttribute(
        count > 65_535 ? new Uint32Array(this.indices) : new Uint16Array(this.indices),
        1,
      ),
    );
    g.computeBoundingBox();
    g.computeBoundingSphere();
    return g;
  }
}

/**
 * Sweeps `profile` (offset laterally by `offsetU`) through `stations`, appending to `out`.
 * `closed` joins the last profile point back to the first.
 */
export function sweepProfile(
  stations: readonly SweepStation[],
  profile: Profile2,
  closed: boolean,
  out: GeometryBuffers,
  offsetU = 0,
): void {
  const edgeCount = closed ? profile.length : profile.length - 1;
  // Perimeter distance for u texture coordinates.
  const perimeter = new Float64Array(profile.length + 1);
  for (let i = 0; i < profile.length; i += 1) {
    const a = profile[i] as readonly [number, number];
    const b = profile[(i + 1) % profile.length] as readonly [number, number];
    perimeter[i + 1] = at(perimeter, i) + Math.hypot(b[0] - a[0], b[1] - a[1]);
  }
  for (let e = 0; e < edgeCount; e += 1) {
    const a = profile[e] as readonly [number, number];
    const b = profile[(e + 1) % profile.length] as readonly [number, number];
    const du = b[0] - a[0];
    const dv = b[1] - a[1];
    const len = Math.hypot(du, dv);
    if (len < 1e-9) {
      continue;
    }
    const nu = -dv / len;
    const nv = du / len;
    const base = out.vertexCount;
    for (const st of stations) {
      const c = Math.cos(st.cantRad);
      const s = Math.sin(st.cantRad);
      // Canted right/up basis.
      const rx = st.rx * c;
      const ry = s;
      const rz = st.rz * c;
      const ux = -st.rx * s;
      const uy = c;
      const uz = -st.rz * s;
      for (const [p, uCoord] of [
        [a, at(perimeter, e)],
        [b, at(perimeter, e) + len],
      ] as const) {
        const u = p[0] + offsetU;
        const v = p[1];
        out.positions.push(st.x + rx * u + ux * v, st.y + ry * u + uy * v, st.z + rz * u + uz * v);
        out.normals.push(rx * nu + ux * nv, ry * nu + uy * nv, rz * nu + uz * nv);
        out.uvs.push(uCoord, st.chainageM);
      }
    }
    for (let k = 0; k + 1 < stations.length; k += 1) {
      const a0 = base + 2 * k;
      const b0 = a0 + 1;
      const a1 = a0 + 2;
      const b1 = a0 + 3;
      out.indices.push(a0, b0, b1, a0, b1, a1);
    }
  }
}

const tmpA = new Vector3();
const tmpB = new Vector3();

/**
 * Appends a thin tube (wire) through `points` with `sides` facets, using parallel-transported
 * frames so it never twists. UV v is the distance along the wire.
 */
export function appendTube(
  points: readonly Vector3[],
  radius: number,
  sides: number,
  out: GeometryBuffers,
): void {
  if (points.length < 2) {
    return;
  }
  const base = out.vertexCount;
  const t = new Vector3();
  const n = new Vector3();
  const bvec = new Vector3();
  let dist = 0;
  for (let i = 0; i < points.length; i += 1) {
    const p = points[i] as Vector3;
    const prev = points[Math.max(0, i - 1)] as Vector3;
    const next = points[Math.min(points.length - 1, i + 1)] as Vector3;
    t.subVectors(next, prev).normalize();
    if (i === 0) {
      n.set(0, 1, 0);
      if (Math.abs(t.y) > 0.9) {
        n.set(1, 0, 0);
      }
      n.addScaledVector(t, -n.dot(t)).normalize();
    } else {
      dist += p.distanceTo(prev);
      n.addScaledVector(t, -n.dot(t)).normalize();
    }
    bvec.crossVectors(t, n);
    for (let k = 0; k <= sides; k += 1) {
      const ang = (2 * Math.PI * k) / sides;
      const c = Math.cos(ang);
      const s = Math.sin(ang);
      tmpA.copy(n).multiplyScalar(c).addScaledVector(bvec, s);
      tmpB.copy(p).addScaledVector(tmpA, radius);
      out.positions.push(tmpB.x, tmpB.y, tmpB.z);
      out.normals.push(tmpA.x, tmpA.y, tmpA.z);
      out.uvs.push(k / sides, dist);
    }
  }
  const ring = sides + 1;
  for (let i = 0; i + 1 < points.length; i += 1) {
    for (let k = 0; k < sides; k += 1) {
      const a = base + i * ring + k;
      const b = a + 1;
      const c = a + ring;
      const d = c + 1;
      // (b − a) × (c − a) points outward for rings ordered n → t × n.
      out.indices.push(a, b, c, b, d, c);
    }
  }
}
