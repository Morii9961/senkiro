/**
 * Railway vertical alignment: straight grade lines between PVIs (points of vertical intersection)
 * joined by symmetric parabolic vertical curves of radius `R_v` (curve length `L = R_v·|Δg|`).
 * Height is C¹ (grade continuous) and `d²y/ds² = Δg / L = ±1/R_v` inside each curve.
 */

import { assertFinite, assertPositive, at, positiveModulo } from '../math/scalar.ts';

export const DEFAULT_VERTICAL_CURVE_RADIUS_M = 3000;
/** Grade breaks smaller than this (rise/run) are treated as collinear and get no curve. */
export const DEFAULT_MIN_GRADE_CHANGE = 0.0005;

export interface VerticalPvi {
  /** Horizontal chainage of the PVI on the final (smoothed) alignment, metres. */
  readonly chainageM: number;
  /** Rail-top orthometric height (T.P.) at the PVI, metres. */
  readonly heightM: number;
}

export interface VerticalCurveInfo {
  readonly pviChainageM: number;
  readonly lengthM: number;
  readonly gradeIn: number;
  readonly gradeOut: number;
  /** `L / |Δg|`; smaller than the requested radius when the curve had to be shortened to fit. */
  readonly effectiveRadiusM: number;
}

export interface VerticalProfileOptions {
  readonly radiusM?: number;
  readonly minGradeChange?: number;
}

export interface VerticalSample {
  heightM: number;
  grade: number;
  /** d²y/ds² (1/m). */
  curvature: number;
}

/** Closed loops are periodic: the last PVI connects back to the first across chainage `lengthM`. */
export class VerticalProfile {
  readonly curves: readonly VerticalCurveInfo[];
  private readonly s: Float64Array;
  private readonly y: Float64Array;
  private readonly g: Float64Array;
  private readonly halfL: Float64Array;
  private readonly closed: boolean;
  private readonly lengthM: number;

  constructor(
    pvis: readonly VerticalPvi[],
    lengthM: number,
    closed: boolean,
    options: VerticalProfileOptions = {},
  ) {
    assertPositive('lengthM', lengthM);
    const radius = options.radiusM ?? DEFAULT_VERTICAL_CURVE_RADIUS_M;
    const minDg = options.minGradeChange ?? DEFAULT_MIN_GRADE_CHANGE;
    assertPositive('vertical curve radius', radius);
    if (pvis.length === 0) {
      throw new RangeError('A vertical profile needs at least one PVI.');
    }
    const sorted = [...pvis].sort((a, b) => a.chainageM - b.chainageM);
    const merged: VerticalPvi[] = [];
    for (const p of sorted) {
      assertFinite('PVI chainage', p.chainageM);
      assertFinite('PVI height', p.heightM);
      const last = merged[merged.length - 1];
      if (last && p.chainageM - last.chainageM < 1e-6) {
        continue;
      }
      merged.push(p);
    }
    this.closed = closed;
    this.lengthM = lengthM;
    // Closed loops get a wrapped copy of the first PVI one lap later.
    const first = merged[0] as VerticalPvi;
    if (closed && merged.length > 1) {
      merged.push({ chainageM: first.chainageM + lengthM, heightM: first.heightM });
    }
    const n = merged.length;
    this.s = new Float64Array(n);
    this.y = new Float64Array(n);
    this.g = new Float64Array(Math.max(1, n - 1));
    this.halfL = new Float64Array(n);
    for (let i = 0; i < n; i += 1) {
      const p = merged[i] as VerticalPvi;
      this.s[i] = p.chainageM;
      this.y[i] = p.heightM;
    }
    for (let i = 0; i + 1 < n; i += 1) {
      this.g[i] = (at(this.y, i + 1) - at(this.y, i)) / (at(this.s, i + 1) - at(this.s, i));
    }
    if (n === 1) {
      this.g[0] = 0;
    }
    const curves: VerticalCurveInfo[] = [];
    const segLen = (i: number): number => at(this.s, i + 1) - at(this.s, i);
    for (let i = 0; i < n; i += 1) {
      let gin: number;
      let gout: number;
      let lenIn: number;
      let lenOut: number;
      if (i > 0 && i < n - 1) {
        gin = at(this.g, i - 1);
        gout = at(this.g, i);
        lenIn = segLen(i - 1);
        lenOut = segLen(i);
      } else if (closed && n > 2 && (i === 0 || i === n - 1)) {
        // The wrapped first/last PVI is one physical point; its curve is stored on index 0 and
        // mirrored onto the last index so lookups from either side agree.
        gin = at(this.g, n - 2);
        gout = at(this.g, 0);
        lenIn = segLen(n - 2);
        lenOut = segLen(0);
      } else {
        continue;
      }
      const dg = gout - gin;
      if (Math.abs(dg) < minDg) {
        continue;
      }
      const wanted = radius * Math.abs(dg);
      const length = Math.min(wanted, lenIn, lenOut);
      this.halfL[i] = length / 2;
      if (!(closed && i === n - 1)) {
        curves.push({
          pviChainageM: at(this.s, i),
          lengthM: length,
          gradeIn: gin,
          gradeOut: gout,
          effectiveRadiusM: length / Math.abs(dg),
        });
      }
    }
    this.curves = curves;
  }

  /** Smallest radius actually used by any vertical curve (∞ when the profile has none). */
  get minEffectiveRadiusM(): number {
    let r = Number.POSITIVE_INFINITY;
    for (const c of this.curves) {
      r = Math.min(r, c.effectiveRadiusM);
    }
    return r;
  }

  sample(chainageM: number, out: VerticalSample = { heightM: 0, grade: 0, curvature: 0 }) {
    const n = this.s.length;
    if (n === 1) {
      out.heightM = at(this.y, 0);
      out.grade = 0;
      out.curvature = 0;
      return out;
    }
    let s = chainageM;
    const s0 = at(this.s, 0);
    if (this.closed) {
      s = s0 + positiveModulo(s - s0, this.lengthM);
    }
    // Locate the segment [s_i, s_{i+1}] (clamped for open-profile extrapolation).
    let i = 0;
    if (s >= at(this.s, n - 1)) {
      i = n - 2;
    } else if (s > s0) {
      let lo = 0;
      let hi = n - 1;
      while (hi - lo > 1) {
        const mid = (lo + hi) >> 1;
        if (at(this.s, mid) <= s) {
          lo = mid;
        } else {
          hi = mid;
        }
      }
      i = lo;
    }
    // A point can only be inside the curve of the segment's start or end PVI.
    for (const k of [i, i + 1]) {
      const h = at(this.halfL, k);
      if (h > 0) {
        const sk = at(this.s, k);
        if (Math.abs(s - sk) <= h) {
          const gin = k === 0 ? at(this.g, n - 2) : at(this.g, k - 1);
          const gout = k === n - 1 ? at(this.g, 0) : at(this.g, k);
          const length = 2 * h;
          const x = s - (sk - h);
          const yBvc = at(this.y, k) - gin * h;
          out.heightM = yBvc + gin * x + ((gout - gin) / (2 * length)) * x * x;
          out.grade = gin + ((gout - gin) * x) / length;
          out.curvature = (gout - gin) / length;
          return out;
        }
      }
    }
    const gi = at(this.g, i);
    out.heightM = at(this.y, i) + gi * (s - at(this.s, i));
    out.grade = gi;
    out.curvature = 0;
    return out;
  }
}

/**
 * Douglas–Peucker on a (chainage, height) profile: keeps only grade breaks that move the height
 * by more than `toleranceM`, so survey/DEM noise does not become a flurry of tiny vertical curves.
 */
export function simplifyProfile(points: readonly VerticalPvi[], toleranceM: number): VerticalPvi[] {
  if (points.length <= 2 || !(toleranceM > 0)) {
    return [...points];
  }
  const keep = new Uint8Array(points.length);
  keep[0] = 1;
  keep[points.length - 1] = 1;
  const stack: Array<[number, number]> = [[0, points.length - 1]];
  while (stack.length > 0) {
    const [a, b] = stack.pop() as [number, number];
    const pa = points[a] as VerticalPvi;
    const pb = points[b] as VerticalPvi;
    const span = pb.chainageM - pa.chainageM;
    let worst = -1;
    let worstErr = toleranceM;
    for (let i = a + 1; i < b; i += 1) {
      const p = points[i] as VerticalPvi;
      const t = span > 0 ? (p.chainageM - pa.chainageM) / span : 0;
      const err = Math.abs(p.heightM - (pa.heightM + (pb.heightM - pa.heightM) * t));
      if (err > worstErr) {
        worstErr = err;
        worst = i;
      }
    }
    if (worst > 0) {
      keep[worst] = 1;
      stack.push([a, worst], [worst, b]);
    }
  }
  return points.filter((_, i) => keep[i] === 1);
}
