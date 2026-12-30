/**
 * City-agnostic smoothed track alignment.
 *
 * Pipeline (all Float64):
 * 1. The raw control polyline (any city, any source: OSM ways, PLATEAU tran, survey) is resampled
 *    uniformly by horizontal chainage at ≈2 m (`h = L / round(L / 2)`, so every interval is equal).
 * 2. Plan position is convolved with a ±17-tap (±34 m at 2 m) Gaussian `w(a) = exp(−a² / 61)`,
 *    `a` = sample offset. Open ends use odd reflection, which keeps the end points fixed and leaves
 *    straight lines exactly straight; closed loops wrap circularly.
 * 3. The smoothed polyline is re-sampled at uniform ≈2 m chainage through a C¹ cubic Hermite, then
 *    heading, signed curvature κ(s) and the parabolic vertical alignment are evaluated per node.
 *
 * Scene axes follow `@senkiro/city-3d-core`: +X east, +Y up (T.P. metres), −Z north. Chainage is
 * horizontal, as in railway kilometrage. Positive κ is a left-hand (anticlockwise) curve.
 */

import { type CityFrame, enuToSceneXYZ } from '@senkiro/city-3d-core';
import { assertFinite, at, lerp, positiveModulo } from '../math/scalar.ts';
import {
  simplifyProfile,
  VerticalProfile,
  type VerticalProfileOptions,
  type VerticalPvi,
  type VerticalSample,
} from './vertical-profile.ts';

export const TRACK_RESAMPLE_SPACING_M = 2;
export const GAUSSIAN_HALF_TAPS = 17;
export const GAUSSIAN_EXP_DIVISOR = 61;
export const DEFAULT_PROFILE_SIMPLIFY_TOLERANCE_M = 0.05;

export type TrackGeometryErrorCode = 'TOO_FEW_POINTS' | 'NON_FINITE' | 'TOO_SHORT';

export class TrackGeometryError extends Error {
  override readonly name = 'TrackGeometryError';
  constructor(
    readonly code: TrackGeometryErrorCode,
    message: string,
  ) {
    super(`${code}: ${message}`);
  }
}

/** One control point in the pack's local ENU frame (metres from the pack origin). */
export interface TrackControlPoint {
  readonly east: number;
  readonly north: number;
  /** Rail-top orthometric height (T.P.), metres. */
  readonly up: number;
}

export interface SmoothTrackOptions {
  readonly closed?: boolean;
  readonly vertical?: VerticalProfileOptions & {
    /** Douglas–Peucker tolerance applied to the control heights before PVIs are formed. */
    readonly simplifyToleranceM?: number;
  };
}

/** Mutable sample record; pass one in to avoid per-frame allocation. */
export interface TrackSample {
  chainageM: number;
  x: number;
  y: number;
  z: number;
  /** Unit 3D tangent (direction of increasing chainage). */
  tx: number;
  ty: number;
  tz: number;
  /** Unit horizontal heading. */
  hx: number;
  hz: number;
  /** Unit horizontal left normal. */
  lx: number;
  lz: number;
  /** Signed plan curvature (1/m), positive = left-hand curve. */
  curvature: number;
  /** dy/ds. */
  grade: number;
  /** d²y/ds² (1/m); ±1/R_v inside a vertical curve. */
  verticalCurvature: number;
}

export function createTrackSample(): TrackSample {
  return {
    chainageM: 0,
    x: 0,
    y: 0,
    z: 0,
    tx: 1,
    ty: 0,
    tz: 0,
    hx: 1,
    hz: 0,
    lx: 0,
    lz: -1,
    curvature: 0,
    grade: 0,
    verticalCurvature: 0,
  };
}

export interface SmoothTrackDiagnostics {
  readonly rawLengthM: number;
  readonly resampleSpacingM: number;
  readonly maxAbsCurvature: number;
  readonly minRadiusM: number;
  /** Largest |κ_{j+1} − κ_j| between adjacent nodes. */
  readonly maxCurvatureStep: number;
  /** Largest heading change between adjacent node tangents (rad). */
  readonly maxHeadingStepRad: number;
  readonly verticalCurveCount: number;
  readonly minVerticalRadiusM: number;
}

/** The 35 normalised Gaussian weights `exp(−a²/61)`, `a = −17 … 17`. */
export function gaussianTrackKernel(): Float64Array {
  const taps = GAUSSIAN_HALF_TAPS * 2 + 1;
  const w = new Float64Array(taps);
  let sum = 0;
  for (let a = -GAUSSIAN_HALF_TAPS; a <= GAUSSIAN_HALF_TAPS; a += 1) {
    const v = Math.exp(-(a * a) / GAUSSIAN_EXP_DIVISOR);
    w[a + GAUSSIAN_HALF_TAPS] = v;
    sum += v;
  }
  for (let i = 0; i < taps; i += 1) {
    w[i] = at(w, i) / sum;
  }
  return w;
}

function oddReflect(src: Float64Array, k: number): number {
  const n = src.length;
  if (k < 0) {
    return 2 * at(src, 0) - oddReflect(src, -k);
  }
  if (k > n - 1) {
    return 2 * at(src, n - 1) - oddReflect(src, 2 * (n - 1) - k);
  }
  return at(src, k);
}

function convolve(src: Float64Array, kernel: Float64Array, closed: boolean): Float64Array {
  const n = src.length;
  const out = new Float64Array(n);
  const half = (kernel.length - 1) / 2;
  for (let i = 0; i < n; i += 1) {
    let acc = 0;
    for (let a = -half; a <= half; a += 1) {
      const k = i + a;
      const v = closed ? at(src, positiveModulo(k, n)) : oddReflect(src, k);
      acc += at(kernel, a + half) * v;
    }
    out[i] = acc;
  }
  return out;
}

/** Central first/second differences with odd-reflected (open) or wrapped (closed) neighbours. */
function neighbour(src: Float64Array, k: number, closed: boolean): number {
  return closed ? at(src, positiveModulo(k, src.length)) : oddReflect(src, k);
}

const H00 = (t: number) => 2 * t * t * t - 3 * t * t + 1;
const H10 = (t: number) => t * t * t - 2 * t * t + t;
const H01 = (t: number) => -2 * t * t * t + 3 * t * t;
const H11 = (t: number) => t * t * t - t * t;
const D00 = (t: number) => 6 * t * t - 6 * t;
const D10 = (t: number) => 3 * t * t - 4 * t + 1;
const D01 = (t: number) => -6 * t * t + 6 * t;
const D11 = (t: number) => 3 * t * t - 2 * t;

export class SmoothTrack {
  readonly closed: boolean;
  /** Total horizontal chainage of the smoothed alignment, metres. */
  readonly lengthM: number;
  /** Uniform node spacing (≈2 m). */
  readonly spacingM: number;
  readonly nodeCount: number;
  readonly nodeX: Float64Array;
  readonly nodeY: Float64Array;
  readonly nodeZ: Float64Array;
  /** Plan derivative dx/ds, dz/ds at each node. */
  readonly nodeDx: Float64Array;
  readonly nodeDz: Float64Array;
  readonly nodeCurvature: Float64Array;
  readonly nodeGrade: Float64Array;
  readonly vertical: VerticalProfile;
  readonly diagnostics: SmoothTrackDiagnostics;
  private readonly verticalScratch: VerticalSample = { heightM: 0, grade: 0, curvature: 0 };

  constructor(points: readonly TrackControlPoint[], options: SmoothTrackOptions = {}) {
    const first = points[0];
    const last = points.at(-1);
    const closed =
      options.closed ??
      (points.length > 3 &&
        first !== undefined &&
        last !== undefined &&
        first.east === last.east &&
        first.north === last.north &&
        first.up === last.up);
    this.closed = closed;
    // 1. Scene plan coordinates, de-duplicated.
    const px: number[] = [];
    const pz: number[] = [];
    const pu: number[] = [];
    for (const p of points) {
      for (const [label, v] of [
        ['east', p.east],
        ['north', p.north],
        ['up', p.up],
      ] as const) {
        if (!Number.isFinite(v)) {
          throw new TrackGeometryError('NON_FINITE', `Control point ${label} = ${v}.`);
        }
      }
      const [x, y, z] = enuToSceneXYZ(p.east, p.north, p.up);
      const lx = px[px.length - 1];
      const lz = pz[pz.length - 1];
      if (lx !== undefined && lz !== undefined && Math.hypot(x - lx, z - lz) < 1e-6) {
        continue;
      }
      px.push(x);
      pz.push(z);
      pu.push(y);
    }
    if (closed && px.length > 2) {
      const dx = (px[0] as number) - (px[px.length - 1] as number);
      const dz = (pz[0] as number) - (pz[pz.length - 1] as number);
      if (Math.hypot(dx, dz) < 1e-6) {
        px.pop();
        pz.pop();
        pu.pop();
      }
    }
    if (px.length < (closed ? 3 : 2)) {
      throw new TrackGeometryError(
        'TOO_FEW_POINTS',
        `A ${closed ? 'closed' : 'open'} track needs at least ${closed ? 3 : 2} distinct points.`,
      );
    }
    const m = px.length;
    const segCount = closed ? m : m - 1;
    const rawCum = new Float64Array(segCount + 1);
    for (let i = 0; i < segCount; i += 1) {
      const j = (i + 1) % m;
      rawCum[i + 1] =
        at(rawCum, i) +
        Math.hypot((px[j] as number) - (px[i] as number), (pz[j] as number) - (pz[i] as number));
    }
    const rawLength = at(rawCum, segCount);
    if (!(rawLength >= 2 * TRACK_RESAMPLE_SPACING_M)) {
      throw new TrackGeometryError('TOO_SHORT', `Track is only ${rawLength} m long.`);
    }

    // 2. Uniform resample of the raw polyline.
    const rawN = Math.max(2, Math.round(rawLength / TRACK_RESAMPLE_SPACING_M));
    const hRaw = rawLength / rawN;
    const rawSamples = closed ? rawN : rawN + 1;
    const rx = new Float64Array(rawSamples);
    const rz = new Float64Array(rawSamples);
    {
      let seg = 0;
      for (let k = 0; k < rawSamples; k += 1) {
        const u = k === rawN ? rawLength : k * hRaw;
        while (seg < segCount - 1 && at(rawCum, seg + 1) <= u) {
          seg += 1;
        }
        const a = at(rawCum, seg);
        const b = at(rawCum, seg + 1);
        const t = b > a ? Math.min(1, Math.max(0, (u - a) / (b - a))) : 0;
        const j = (seg + 1) % m;
        rx[k] = lerp(px[seg] as number, px[j] as number, t);
        rz[k] = lerp(pz[seg] as number, pz[j] as number, t);
      }
    }

    // 3. Gaussian smoothing.
    const kernel = gaussianTrackKernel();
    const sx = convolve(rx, kernel, closed);
    const sz = convolve(rz, kernel, closed);
    const smoothSegs = closed ? rawSamples : rawSamples - 1;
    const chord = new Float64Array(smoothSegs + 1);
    for (let k = 0; k < smoothSegs; k += 1) {
      const j = (k + 1) % rawSamples;
      chord[k + 1] = at(chord, k) + Math.hypot(at(sx, j) - at(sx, k), at(sz, j) - at(sz, k));
    }
    const smoothLength = at(chord, smoothSegs);
    // Index-unit Hermite tangents on the smoothed polyline.
    const mx = new Float64Array(rawSamples);
    const mz = new Float64Array(rawSamples);
    for (let k = 0; k < rawSamples; k += 1) {
      mx[k] = (neighbour(sx, k + 1, closed) - neighbour(sx, k - 1, closed)) / 2;
      mz[k] = (neighbour(sz, k + 1, closed) - neighbour(sz, k - 1, closed)) / 2;
    }

    // 4. Final uniform ≈2 m nodes.
    const n = Math.max(2, Math.round(smoothLength / TRACK_RESAMPLE_SPACING_M));
    const h = smoothLength / n;
    const nodes = closed ? n : n + 1;
    const nx = new Float64Array(nodes);
    const nz = new Float64Array(nodes);
    {
      let seg = 0;
      for (let jn = 0; jn < nodes; jn += 1) {
        const s = jn === n ? smoothLength : jn * h;
        while (seg < smoothSegs - 1 && at(chord, seg + 1) <= s) {
          seg += 1;
        }
        const a = at(chord, seg);
        const b = at(chord, seg + 1);
        const t = b > a ? Math.min(1, Math.max(0, (s - a) / (b - a))) : 0;
        const k1 = (seg + 1) % rawSamples;
        nx[jn] =
          H00(t) * at(sx, seg) + H10(t) * at(mx, seg) + H01(t) * at(sx, k1) + H11(t) * at(mx, k1);
        nz[jn] =
          H00(t) * at(sz, seg) + H10(t) * at(mz, seg) + H01(t) * at(sz, k1) + H11(t) * at(mz, k1);
      }
    }
    const dx = new Float64Array(nodes);
    const dz = new Float64Array(nodes);
    const kappa = new Float64Array(nodes);
    for (let j = 0; j < nodes; j += 1) {
      const xm = neighbour(nx, j - 1, closed);
      const xp = neighbour(nx, j + 1, closed);
      const zm = neighbour(nz, j - 1, closed);
      const zp = neighbour(nz, j + 1, closed);
      const x1 = (xp - xm) / (2 * h);
      const z1 = (zp - zm) / (2 * h);
      const x2 = (xp - 2 * at(nx, j) + xm) / (h * h);
      const z2 = (zp - 2 * at(nz, j) + zm) / (h * h);
      const speed = Math.hypot(x1, z1);
      dx[j] = x1 / speed;
      dz[j] = z1 / speed;
      kappa[j] = (z1 * x2 - x1 * z2) / (speed * speed * speed);
    }

    // 5. Vertical alignment: control heights → PVIs on the smoothed chainage.
    const rawToSmooth = (u: number): number => {
      const f = u / hRaw;
      const k = Math.min(Math.max(0, Math.floor(f)), smoothSegs - 1);
      const t = f - k;
      return lerp(at(chord, k), at(chord, k + 1), Math.min(1, Math.max(0, t)));
    };
    const rawPvis: VerticalPvi[] = [];
    for (let i = 0; i < m; i += 1) {
      rawPvis.push({ chainageM: rawToSmooth(at(rawCum, i)), heightM: pu[i] as number });
    }
    if (!closed) {
      // Pin the last PVI to the exact end so open profiles span the whole alignment.
      const last = rawPvis[rawPvis.length - 1] as VerticalPvi;
      rawPvis[rawPvis.length - 1] = { chainageM: smoothLength, heightM: last.heightM };
    }
    const tol = options.vertical?.simplifyToleranceM ?? DEFAULT_PROFILE_SIMPLIFY_TOLERANCE_M;
    const pvis = closed ? rawPvis : simplifyProfile(rawPvis, tol);
    this.vertical = new VerticalProfile(pvis, smoothLength, closed, options.vertical ?? {});

    const ny = new Float64Array(nodes);
    const grade = new Float64Array(nodes);
    for (let j = 0; j < nodes; j += 1) {
      const v = this.vertical.sample(j === n ? smoothLength : j * h, this.verticalScratch);
      ny[j] = v.heightM;
      grade[j] = v.grade;
    }

    this.lengthM = smoothLength;
    this.spacingM = h;
    this.nodeCount = nodes;
    this.nodeX = nx;
    this.nodeY = ny;
    this.nodeZ = nz;
    this.nodeDx = dx;
    this.nodeDz = dz;
    this.nodeCurvature = kappa;
    this.nodeGrade = grade;

    let maxK = 0;
    let maxDk = 0;
    let maxDh = 0;
    const pairs = closed ? nodes : nodes - 1;
    for (let j = 0; j < nodes; j += 1) {
      maxK = Math.max(maxK, Math.abs(at(kappa, j)));
    }
    for (let j = 0; j < pairs; j += 1) {
      const k1 = (j + 1) % nodes;
      maxDk = Math.max(maxDk, Math.abs(at(kappa, k1) - at(kappa, j)));
      const dot = at(dx, j) * at(dx, k1) + at(dz, j) * at(dz, k1);
      maxDh = Math.max(maxDh, Math.acos(Math.min(1, Math.max(-1, dot))));
    }
    this.diagnostics = {
      rawLengthM: rawLength,
      resampleSpacingM: hRaw,
      maxAbsCurvature: maxK,
      minRadiusM: maxK > 0 ? 1 / maxK : Number.POSITIVE_INFINITY,
      maxCurvatureStep: maxDk,
      maxHeadingStepRad: maxDh,
      verticalCurveCount: this.vertical.curves.length,
      minVerticalRadiusM: this.vertical.minEffectiveRadiusM,
    };
  }

  /** Wraps (closed) or passes through (open, extrapolated) a chainage. */
  normaliseChainage(chainageM: number): number {
    return this.closed ? positiveModulo(chainageM, this.lengthM) : chainageM;
  }

  /**
   * Evaluates the alignment at any chainage. Open tracks extrapolate along the end tangent and end
   * grade beyond `[0, lengthM]`, so a consist overhanging a terminus never reads garbage.
   */
  sample(chainageM: number, out: TrackSample = createTrackSample()): TrackSample {
    assertFinite('chainage', chainageM);
    const s = this.normaliseChainage(chainageM);
    const h = this.spacingM;
    const last = this.nodeCount - 1;
    let hx: number;
    let hz: number;
    if (!this.closed && (s <= 0 || s >= this.lengthM)) {
      const j = s <= 0 ? 0 : last;
      const ds = s <= 0 ? s : s - this.lengthM;
      hx = at(this.nodeDx, j);
      hz = at(this.nodeDz, j);
      out.x = at(this.nodeX, j) + hx * ds;
      out.z = at(this.nodeZ, j) + hz * ds;
      out.curvature = ds === 0 ? at(this.nodeCurvature, j) : 0;
    } else {
      const f = s / h;
      const base = this.closed ? Math.floor(f) : Math.min(Math.floor(f), last - 1);
      const t = f - base;
      const j = this.closed ? positiveModulo(base, this.nodeCount) : base;
      const j1 = this.closed ? (j + 1) % this.nodeCount : j + 1;
      const x0 = at(this.nodeX, j);
      const x1 = at(this.nodeX, j1);
      const z0 = at(this.nodeZ, j);
      const z1 = at(this.nodeZ, j1);
      const mx0 = at(this.nodeDx, j) * h;
      const mx1 = at(this.nodeDx, j1) * h;
      const mz0 = at(this.nodeDz, j) * h;
      const mz1 = at(this.nodeDz, j1) * h;
      out.x = H00(t) * x0 + H10(t) * mx0 + H01(t) * x1 + H11(t) * mx1;
      out.z = H00(t) * z0 + H10(t) * mz0 + H01(t) * z1 + H11(t) * mz1;
      const vx = D00(t) * x0 + D10(t) * mx0 + D01(t) * x1 + D11(t) * mx1;
      const vz = D00(t) * z0 + D10(t) * mz0 + D01(t) * z1 + D11(t) * mz1;
      const len = Math.hypot(vx, vz);
      hx = vx / len;
      hz = vz / len;
      out.curvature = lerp(at(this.nodeCurvature, j), at(this.nodeCurvature, j1), t);
    }
    const v = this.vertical.sample(s, this.verticalScratch);
    out.chainageM = s;
    out.y = v.heightM;
    out.grade = v.grade;
    out.verticalCurvature = v.curvature;
    out.hx = hx;
    out.hz = hz;
    out.lx = hz;
    out.lz = -hx;
    const inv = 1 / Math.sqrt(1 + v.grade * v.grade);
    out.tx = hx * inv;
    out.ty = v.grade * inv;
    out.tz = hz * inv;
    return out;
  }
}

export function buildSmoothTrack(
  points: readonly TrackControlPoint[],
  options: SmoothTrackOptions = {},
): SmoothTrack {
  return new SmoothTrack(points, options);
}

export interface LonLatHeight {
  readonly lonDeg: number;
  readonly latDeg: number;
  /** Rail-top orthometric height (T.P.), metres. */
  readonly upM: number;
}

/** Projects WGS84 control points through any city's `CityFrame` (JPRCS zone + pack origin). */
export function controlPointsFromLonLat(
  frame: CityFrame,
  points: readonly LonLatHeight[],
): TrackControlPoint[] {
  return points.map((p) => {
    const local = frame.lonLatToLocal(p.lonDeg, p.latDeg);
    return { east: local.east, north: local.north, up: p.upM };
  });
}
