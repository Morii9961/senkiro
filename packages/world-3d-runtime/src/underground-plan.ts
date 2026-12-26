import type { UndergroundSection } from '@senkiro/rail-3d-assets';
import {
  createTrackSample,
  type GeometryBuffers,
  type SmoothTrack,
} from '@senkiro/world-3d-motion';
import { WorldRuntimeError } from './errors.ts';
import { PLATFORM_EDGE_M, type PlatformBay, type PlatformRun } from './platform-plan.ts';
import type { UndergroundPlatformKind, UndergroundTunnelKind } from './rail-alignment.ts';

/** Half the track spacing the kit's double-track box and side station are drawn for. */
export const BOX_HALF_M = 2.2;
/** Two bored tubes need this much from the centre line; closer together they share a box. */
const TUBE_HALF_M = 3.35;
/** A tube shorter than this is no tube but the rest of a taper. */
const MIN_TUBE_M = 24;
const STEP_M = 2;

/**
 * A cut across both tracks. `u` runs along (rx, rz), to the right of forward travel, from the point
 * midway between them. Everything in the tunnel is laid out on these cuts, so walls, ceilings and
 * platforms of the two tracks meet without gaps, whatever the curve and the distance between them.
 */
export interface CrossSection {
  /** Chainage on the forward track and, abreast of it, on the reverse track. */
  readonly sM: number;
  readonly reverseM: number;
  /** Midway between the tracks at rail top. */
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly rx: number;
  readonly rz: number;
  readonly halfM: number;
}

/** The two tracks of an underground line, seen along the forward one. */
export class UndergroundPair {
  readonly forwardId: string;
  readonly reverseId: string;
  readonly forward: SmoothTrack;
  readonly reverse: SmoothTrack;
  /** 1 where the reverse track lies to the right of the forward one, as in Japan; else -1. */
  readonly sigma: 1 | -1;
  /** Forward chainage over which both tracks exist. */
  readonly fromM: number;
  readonly toM: number;
  readonly #reverseAt: Float64Array;
  readonly #f = createTrackSample();
  readonly #r = createTrackSample();

  constructor(tracks: ReadonlyMap<string, SmoothTrack>) {
    const [first, second, ...more] = [...tracks];
    if (!first || !second || more.length > 0) {
      throw new WorldRuntimeError(
        'ALIGNMENT_INVALID',
        `An underground corridor needs exactly two tracks, not ${tracks.size}.`,
      );
    }
    [this.forwardId, this.forward] = first;
    [this.reverseId, this.reverse] = second;
    const n = Math.floor(this.forward.lengthM / STEP_M);
    this.#reverseAt = new Float64Array(n + 1);
    const start = this.forward.sample(this.forward.lengthM / 2);
    let hint = globalNearest(this.reverse, start.x, start.z);
    const middle = n >> 1;
    const both: boolean[] = [];
    const walk = (i: number) => {
      const p = this.forward.sample(i * STEP_M, this.#f);
      const near = refine(this.reverse, p.x, p.z, hint, this.#r);
      hint = near.at;
      this.#reverseAt[i] = near.at;
      both[i] = near.missM < 0.05;
    };
    for (let i = middle; i <= n; i += 1) {
      walk(i);
    }
    hint = this.#reverseAt[middle] as number;
    for (let i = middle - 1; i >= 0; i -= 1) {
      walk(i);
    }
    let a = middle;
    let b = middle;
    while (a > 0 && both[a - 1]) {
      a -= 1;
    }
    while (b < n && both[b + 1]) {
      b += 1;
    }
    this.fromM = a * STEP_M;
    this.toM = b * STEP_M;
    const f = this.forward.sample(middle * STEP_M, this.#f);
    const r = this.reverse.sample(this.#reverseAt[middle] as number, this.#r);
    this.sigma = (r.x - f.x) * -f.hz + (r.z - f.z) * f.hx >= 0 ? 1 : -1;
  }

  at(sM: number): CrossSection {
    const s = Math.min(this.toM, Math.max(this.fromM, sM));
    const f = this.forward.sample(s, this.#f);
    const i = Math.min(this.#reverseAt.length - 1, Math.round(s / STEP_M));
    const { at: reverseM } = refine(this.reverse, f.x, f.z, this.#reverseAt[i] as number, this.#r);
    const r = this.reverse.sample(reverseM, this.#r);
    const dx = r.x - f.x;
    const dz = r.z - f.z;
    const d = Math.max(1e-6, Math.hypot(dx, dz));
    return {
      sM: s,
      reverseM,
      x: (f.x + r.x) / 2,
      y: (f.y + r.y) / 2,
      z: (f.z + r.z) / 2,
      rx: (this.sigma * dx) / d,
      rz: (this.sigma * dz) / d,
      halfM: d / 2,
    };
  }

  /** Cuts every two metres from `fromM` to `toM`, ends included. */
  span(fromM: number, toM: number): CrossSection[] {
    const n = Math.max(1, Math.ceil((toM - fromM) / STEP_M - 1e-6));
    return Array.from({ length: n + 1 }, (_, i) =>
      this.at(i === n ? toM : fromM + ((toM - fromM) * i) / n),
    );
  }

  /** Where the centre of a track lies on a cut. */
  trackU(trackId: string, section: CrossSection): number {
    return (trackId === this.forwardId ? -1 : 1) * this.sigma * section.halfM;
  }

  /** Forward chainage abreast of a chainage on either track. */
  forwardM(trackId: string, chainageM: number): number {
    if (trackId === this.forwardId) {
      return chainageM;
    }
    const p = this.reverse.sample(chainageM, this.#r);
    const { x, z } = p;
    return refine(this.forward, x, z, globalNearest(this.forward, x, z), this.#f).at;
  }
}

function globalNearest(track: SmoothTrack, x: number, z: number): number {
  const sample = createTrackSample();
  let best = Number.POSITIVE_INFINITY;
  let at = 0;
  for (let s = 0; s <= track.lengthM; s += 8) {
    const p = track.sample(s, sample);
    const d = (p.x - x) ** 2 + (p.z - z) ** 2;
    if (d < best) {
      best = d;
      at = s;
    }
  }
  return at;
}

/** Foot of the perpendicular near `hint`; `missM` is what is left along the track at its ends. */
function refine(
  track: SmoothTrack,
  x: number,
  z: number,
  hint: number,
  sample: ReturnType<typeof createTrackSample>,
): { at: number; missM: number } {
  let at = hint;
  let along = 0;
  for (let i = 0; i < 5; i += 1) {
    const p = track.sample(at, sample);
    const l = Math.hypot(p.hx, p.hz) || 1;
    along = ((x - p.x) * p.hx + (z - p.z) * p.hz) / l;
    const next = Math.min(track.lengthM, Math.max(0, at + along));
    if (Math.abs(next - at) < 1e-5) {
      break;
    }
    at = next;
  }
  return { at, missM: Math.abs(along) };
}

/** Width and edge of a platform between the bays it was planned in. */
export function interpolateBay(
  bays: readonly PlatformBay[],
  s: number,
): { readonly edgeM: number; readonly widthM: number } {
  const first = bays[0] as PlatformBay;
  const last = bays.at(-1) as PlatformBay;
  if (s <= first.chainageM) {
    return first;
  }
  for (let i = 0; i < bays.length - 1; i += 1) {
    const a = bays[i] as PlatformBay;
    const b = bays[i + 1] as PlatformBay;
    if (s <= b.chainageM) {
      const t = (s - a.chainageM) / Math.max(1e-5, b.chainageM - a.chainageM);
      return {
        edgeM: a.edgeM + (b.edgeM - a.edgeM) * t,
        widthM: a.widthM + (b.widthM - a.widthM) * t,
      };
    }
  }
  return last;
}

/** One platform, placed on the cuts of its station. */
export interface PlatformPlace {
  readonly run: PlatformRun;
  readonly kind: UndergroundPlatformKind;
  /** Forward chainage of both ends. */
  readonly fromM: number;
  readonly toM: number;
}

/** Lateral extent of a platform on one cut: `nearU` at its own track, `farU` across. */
export function platformExtent(
  pair: UndergroundPair,
  place: PlatformPlace,
  section: CrossSection,
): { readonly nearU: number; readonly farU: number; readonly towardsFar: 1 | -1 } {
  const { run } = place;
  const own = run.trackId === pair.forwardId ? section.sM : section.reverseM;
  const { edgeM, widthM } = interpolateBay(run.bays, own);
  const track = pair.trackU(run.trackId, section);
  const inwards = track > 0 ? -1 : 1;
  const towardsFar = (place.kind === 'island' ? inwards : -inwards) as 1 | -1;
  const nearU = track + towardsFar * edgeM;
  return { nearU, farU: nearU + towardsFar * widthM, towardsFar };
}

export interface StationSpan {
  readonly anchorId: string;
  readonly kind: UndergroundPlatformKind;
  readonly fromM: number;
  readonly toM: number;
  readonly platforms: readonly PlatformPlace[];
}

export interface TunnelSpan {
  readonly kind: UndergroundTunnelKind;
  readonly fromM: number;
  readonly toM: number;
}

export interface UndergroundPlan {
  readonly pair: UndergroundPair;
  readonly stations: readonly StationSpan[];
  /** What lies between and beyond the stations, in forward order. */
  readonly tunnels: readonly TunnelSpan[];
}

/** An island lies between the two tracks, a side platform outside of them. */
function kindOf(pair: UndergroundPair, run: PlatformRun): UndergroundPlatformKind {
  // Seen along its own track the other one is on the side of `sigma`, whichever track it is.
  return (run.side === 'right') === (pair.sigma === 1) ? 'island' : 'side';
}

export function planUnderground(
  runs: readonly PlatformRun[],
  tracks: ReadonlyMap<string, SmoothTrack>,
  tunnelKind: UndergroundTunnelKind,
): UndergroundPlan {
  const pair = new UndergroundPair(tracks);
  const clamp = (s: number) => Math.min(pair.toM, Math.max(pair.fromM, s));
  const byAnchor = new Map<string, PlatformPlace[]>();
  for (const run of runs) {
    const a = clamp(pair.forwardM(run.trackId, run.fromM));
    const b = clamp(pair.forwardM(run.trackId, run.toM));
    const place: PlatformPlace = {
      run,
      kind: kindOf(pair, run),
      fromM: Math.min(a, b),
      toM: Math.max(a, b),
    };
    byAnchor.set(run.anchorId, [...(byAnchor.get(run.anchorId) ?? []), place]);
  }
  const stations = [...byAnchor]
    .map(([anchorId, places]): StationSpan => {
      const fromM = Math.min(...places.map((p) => p.fromM));
      const toM = Math.max(...places.map((p) => p.toM));
      return {
        anchorId,
        kind: places.some((p) => p.kind === 'island') ? 'island' : 'side',
        fromM,
        toM,
        // The two sides of a station end together.
        platforms: places.map((p) => ({ ...p, fromM, toM })),
      };
    })
    .sort((a, b) => a.fromM - b.fromM);

  const tunnels: TunnelSpan[] = [];
  let cursor = pair.fromM;
  for (const end of [...stations.map((s) => [s.fromM, s.toM] as const), [pair.toM, pair.toM]]) {
    const [toM, next] = end as readonly [number, number];
    if (toM - cursor > 0.5) {
      tunnels.push(...tunnelSpans(pair, cursor, toM, tunnelKind));
    }
    cursor = Math.max(cursor, next);
  }
  return { pair, stations, tunnels };
}

/** Bored tubes where the tracks are far enough apart for them, a common box elsewhere. */
function tunnelSpans(
  pair: UndergroundPair,
  fromM: number,
  toM: number,
  kind: UndergroundTunnelKind,
): TunnelSpan[] {
  if (kind === 'box') {
    return [{ kind, fromM, toM }];
  }
  const cuts = pair.span(fromM, toM);
  const spans: { kind: UndergroundTunnelKind; fromM: number; toM: number }[] = [];
  for (let i = 0; i + 1 < cuts.length; i += 1) {
    const a = cuts[i] as CrossSection;
    const b = cuts[i + 1] as CrossSection;
    const here = Math.min(a.halfM, b.halfM) >= TUBE_HALF_M ? 'circle' : 'box';
    const last = spans.at(-1);
    if (last?.kind === here) {
      last.toM = b.sM;
    } else {
      spans.push({ kind: here, fromM: a.sM, toM: b.sM });
    }
  }
  const out: { kind: UndergroundTunnelKind; fromM: number; toM: number }[] = [];
  for (const span of spans) {
    const settled =
      span.kind === 'circle' && span.toM - span.fromM < MIN_TUBE_M ? 'box' : span.kind;
    const last = out.at(-1);
    if (last?.kind === settled) {
      last.toM = span.toM;
    } else {
      out.push({ ...span, kind: settled });
    }
  }
  return out;
}

// ------------------------------------------------------------------------------- sections

/** A profile point: where it is on the kit, and how much of a station's extra width it takes. */
export interface ProfilePoint {
  readonly u: number;
  readonly v: number;
  readonly w: number;
}

/** Between the vault or the wall and the lamp slot: the strip of ceiling that gives way. */
const LAMP_SLOT_M = { platform: 2.87, back: 4.07 } as const;
const SLAT_M = 0.101;
const SLAT_GROOVE_M = 0.01;
const SLAT_DEPTH_M = 0.014;

/**
 * Cross-section for a platform `extraM` wider (or narrower) than the kit. What the kit marks to
 * move moves whole; a wider ceiling gets more slats, a narrower one closer slats.
 */
export function platformProfile(section: UndergroundSection, extraM: number): ProfilePoint[] {
  const points = pairs(section.points);
  const limit = section.widensBeyondM;
  const shift = section.frame === 'back' ? extraM : extraM / 2;
  if (limit === null) {
    return points.map(([u, v]) => ({ u, v, w: 0 }));
  }
  const reach = points.map(([u]) => Math.abs(u));
  const lo = Math.min(...reach);
  const hi = Math.max(...reach);
  const slot = section.frame === 'back' ? LAMP_SLOT_M.back : LAMP_SLOT_M.platform;
  const slatted = lo < slot && hi <= slot + 1e-6 && points.length > 8;
  if (slatted && shift < 0) {
    return points.map(([u, v]) => ({
      u,
      v,
      w: (Math.sign(u) * (Math.abs(u) - lo)) / Math.max(1e-6, hi - lo),
    }));
  }
  if (!slatted || shift <= SLAT_M) {
    return points.map(([u, v]) => ({ u, v, w: Math.abs(u) >= limit ? Math.sign(u) : 0 }));
  }
  // Part the ceiling in the middle of the slat next to the kit's own line, and fill in more slats.
  const slat = points.findIndex(([u, v], i) => {
    const next = points[i + 1];
    return next && next[1] === v && Math.abs(u - next[0]) > 0.05 && Math.abs(next[0]) <= limit;
  });
  const cut = slat < 0 ? points.length - 1 : slat;
  const [edgeU, faceV] = points[cut] as [number, number];
  const sign = Math.sign(edgeU);
  const grooveU = edgeU - sign * SLAT_GROOVE_M;
  const n = Math.round(shift / SLAT_M);
  const fill = Array.from({ length: n - 1 }, (_, i) => {
    const w = (sign * (n - 1 - i)) / n;
    return [
      { u: edgeU, v: faceV, w },
      { u: edgeU, v: faceV + SLAT_DEPTH_M, w },
      { u: grooveU, v: faceV + SLAT_DEPTH_M, w },
      { u: grooveU, v: faceV, w },
    ];
  }).flat();
  return [
    ...points.slice(0, cut + 1).map(([u, v]) => ({ u, v, w: sign })),
    ...fill,
    ...points.slice(cut + 1).map(([u, v]) => ({ u, v, w: 0 })),
  ];
}

/** Both halves of a double-track section stay with their track when the spacing changes. */
export function boxProfile(section: UndergroundSection): ProfilePoint[] {
  return pairs(section.points).map(([u, v]) => ({
    u,
    v,
    w: Math.abs(u) > 0.5 ? Math.sign(u) : 0,
  }));
}

/** A section that keeps its shape; `beyondM` moves with the platform edge on a curve. */
export function trackProfile(section: UndergroundSection, beyondM: number | null): ProfilePoint[] {
  return pairs(section.points).map(([u, v]) => ({
    u,
    v,
    w: beyondM !== null && u >= beyondM ? 1 : 0,
  }));
}

function pairs(flat: readonly number[]): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i + 1 < flat.length; i += 2) {
    out.push([flat[i] as number, flat[i + 1] as number]);
  }
  return out;
}

/** Where a profile lies on the cuts: its origin, the way its `u` points, and what `w` stands for. */
export interface ProfilePlacement {
  readonly originU: (section: CrossSection) => number;
  readonly direction: 1 | -1;
  readonly shiftM?: (section: CrossSection) => number;
  /** Height of `v = 0` above rail top. */
  readonly baseV?: number;
}

/**
 * Sweeps a profile along the cuts, each cut with its own width. Same conventions as `sweepProfile`:
 * the outward normal lies on the left of each edge, UVs are metres around the section and along the
 * track. Every edge keeps its own texture origin, so a wall does not shear where a floor widens.
 */
export function sweepAcross(
  cuts: readonly CrossSection[],
  profile: readonly ProfilePoint[],
  closed: boolean,
  placement: ProfilePlacement,
  out: GeometryBuffers,
): void {
  if (cuts.length < 2 || profile.length < 2) {
    return;
  }
  const { direction, originU, baseV = 0 } = placement;
  const points = direction === 1 ? profile : [...profile].reverse();
  const edges = closed ? points.length : points.length - 1;
  const origins = cuts.map(originU);
  const shifts = cuts.map((c) => placement.shiftM?.(c) ?? 0);
  let around = 0;
  for (let e = 0; e < edges; e += 1) {
    const a = points[e] as ProfilePoint;
    const b = points[(e + 1) % points.length] as ProfilePoint;
    const nominal = Math.hypot(b.u - a.u, b.v - a.v);
    if (nominal < 1e-9 && a.w === b.w) {
      continue;
    }
    const base = out.vertexCount;
    cuts.forEach((cut, k) => {
      const at = (p: ProfilePoint) =>
        (origins[k] as number) + direction * (p.u + p.w * (shifts[k] as number));
      const ua = at(a);
      const ub = at(b);
      const du = ub - ua;
      const dv = b.v - a.v;
      const len = Math.hypot(du, dv);
      const nu = len > 1e-9 ? -dv / len : 0;
      const nv = len > 1e-9 ? du / len : 1;
      for (const [u, v, t] of [
        [ua, a.v, around],
        [ub, b.v, around + len],
      ] as const) {
        out.positions.push(cut.x + cut.rx * u, cut.y + baseV + v, cut.z + cut.rz * u);
        out.normals.push(cut.rx * nu, nv, cut.rz * nu);
        out.uvs.push(t, cut.sM);
      }
    });
    for (let k = 0; k + 1 < cuts.length; k += 1) {
      const a0 = base + 2 * k;
      out.indices.push(a0, a0 + 1, a0 + 3, a0, a0 + 3, a0 + 2);
    }
    around += nominal;
  }
}

/** A flat wall across the tunnel at one cut, from (u0, v0) to (u1, v1), seen from one side. */
export function wallAcross(
  cut: CrossSection,
  corners: readonly (readonly [u: number, v: number])[],
  seenFrom: 'behind' | 'ahead',
  out: GeometryBuffers,
): void {
  // Forward is right turned a quarter anticlockwise seen from above.
  const fx = cut.rz;
  const fz = -cut.rx;
  const s = seenFrom === 'ahead' ? 1 : -1;
  const base = out.vertexCount;
  // Counterclockwise for someone behind looking ahead: right is +u, up is +v.
  const ring = area(corners) > 0 === (seenFrom === 'behind') ? corners : [...corners].reverse();
  for (const [u, v] of ring) {
    out.positions.push(cut.x + cut.rx * u, cut.y + v, cut.z + cut.rz * u);
    out.normals.push(fx * s, 0, fz * s);
    out.uvs.push(u, v);
  }
  for (let i = 1; i + 1 < ring.length; i += 1) {
    out.indices.push(base, base + i, base + i + 1);
  }
}

function area(ring: readonly (readonly [number, number])[]): number {
  let sum = 0;
  ring.forEach(([u, v], i) => {
    const [p, q] = ring[(i + 1) % ring.length] as readonly [number, number];
    sum += u * q - p * v;
  });
  return sum;
}

/** Edge of the platform against the kit's nominal 1.6 m, for parts that belong to the edge. */
export const edgeShift = (edgeM: number): number => edgeM - PLATFORM_EDGE_M;
