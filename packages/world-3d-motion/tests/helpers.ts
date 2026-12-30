import { readFileSync } from 'node:fs';
import { builtinCityPacks, type CityPackConfig, createCityFrame } from '@senkiro/city-3d-core';
import { buildSmoothTrack, type SmoothTrack, type TrackControlPoint } from '../src/index.ts';

/** Straight run, then a circular arc of radius `r` turning by `turnRad` (+ = left), then straight. */
export function straightArcStraight(
  r: number,
  turnRad: number,
  leadM = 400,
  tailM = 400,
  stepM = 5,
  up = 0,
): TrackControlPoint[] {
  const pts: TrackControlPoint[] = [];
  // Heading north-east-ish to make sure nothing assumes axis-aligned input.
  let heading = 0.3;
  let e = 0;
  let n = 0;
  const push = () => pts.push({ east: e, north: n, up });
  push();
  for (let d = stepM; d <= leadM; d += stepM) {
    e += Math.cos(heading) * stepM;
    n += Math.sin(heading) * stepM;
    push();
  }
  const arcLen = Math.abs(turnRad) * r;
  const steps = Math.max(1, Math.round(arcLen / stepM));
  const dPsi = turnRad / steps;
  const chord = 2 * r * Math.sin(Math.abs(dPsi) / 2);
  for (let i = 0; i < steps; i += 1) {
    heading += dPsi / 2;
    e += Math.cos(heading) * chord;
    n += Math.sin(heading) * chord;
    heading += dPsi / 2;
    push();
  }
  for (let d = stepM; d <= tailM; d += stepM) {
    e += Math.cos(heading) * stepM;
    n += Math.sin(heading) * stepM;
    push();
  }
  return pts;
}

/** S-curve: left arc then right arc of the same radius, with straights around. */
export function sCurve(r: number, turnRad: number): TrackControlPoint[] {
  const first = straightArcStraight(r, turnRad, 300, 0);
  const last = first[first.length - 1] as TrackControlPoint;
  const second = straightArcStraight(r, -turnRad, 0, 400);
  // Re-anchor the second piece at the end of the first, rotated to the current heading.
  const prev = first[first.length - 2] as TrackControlPoint;
  const heading = Math.atan2(last.north - prev.north, last.east - prev.east);
  const rot = heading - 0.3;
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  const out = [...first];
  for (const p of second.slice(1)) {
    out.push({
      east: last.east + p.east * c - p.north * s,
      north: last.north + p.east * s + p.north * c,
      up: p.up,
    });
  }
  return out;
}

export function circleLoop(r: number, stepM = 5): TrackControlPoint[] {
  const n = Math.round((2 * Math.PI * r) / stepM);
  return Array.from({ length: n }, (_, i) => {
    const a = (2 * Math.PI * i) / n;
    return { east: r * Math.cos(a), north: r * Math.sin(a), up: 0 };
  });
}

/** Deterministic pseudo-random in [−1, 1]. */
export function jitter(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return 2 * (x - Math.floor(x)) - 1;
}

/** Each built-in city pack's first rail corridor as a control polyline through its hero anchors. */
export function corridorControlPoints(pack: CityPackConfig): TrackControlPoint[] {
  const frame = createCityFrame(pack);
  const corridor = pack.railCorridors[0];
  if (!corridor) {
    throw new Error(`${pack.cityId} has no rail corridor`);
  }
  if (corridor.anchorSequence[0] === corridor.anchorSequence.at(-1)) {
    const file = new URL(
      `../../world-3d-runtime/rail-alignments/${pack.cityId}.json`,
      import.meta.url,
    );
    const doc = JSON.parse(readFileSync(file, 'utf8'));
    return doc.tracks[0].points.map(([e, n, up]: number[]) => ({
      east: (e as number) - frame.originJprcs.easting,
      north: (n as number) - frame.originJprcs.northing,
      up: up as number,
    }));
  }
  return corridor.anchorSequence.map((id) => {
    const anchor = pack.stationHeroAnchors.find((a) => a.anchorId === id);
    if (!anchor) {
      throw new Error(`missing anchor ${id}`);
    }
    const local = frame.lonLatToLocal(anchor.lonLat[0], anchor.lonLat[1]);
    return { east: local.east, north: local.north, up: 0 };
  });
}

export function allCityCorridors(): Array<{ cityId: string; epsg: number; track: SmoothTrack }> {
  return builtinCityPacks().map((pack) => ({
    cityId: pack.cityId,
    epsg: pack.epsgZone,
    track: buildSmoothTrack(corridorControlPoints(pack)),
  }));
}

export interface Rect2 {
  cx: number;
  cz: number;
  ax: number;
  az: number;
  halfLength: number;
  halfWidth: number;
}

/** Separating-axis overlap test for two oriented rectangles on the plan (x, z). */
export function rectsOverlap(a: Rect2, b: Rect2): boolean {
  const axes: Array<[number, number]> = [
    [a.ax, a.az],
    [-a.az, a.ax],
    [b.ax, b.az],
    [-b.az, b.ax],
  ];
  const project = (r: Rect2, nx: number, nz: number): [number, number] => {
    const c = r.cx * nx + r.cz * nz;
    const e =
      Math.abs(r.halfLength * (r.ax * nx + r.az * nz)) +
      Math.abs(r.halfWidth * (-r.az * nx + r.ax * nz));
    return [c - e, c + e];
  };
  for (const [nx, nz] of axes) {
    const [a0, a1] = project(a, nx, nz);
    const [b0, b1] = project(b, nx, nz);
    if (a1 < b0 || b1 < a0) {
      return false;
    }
  }
  return true;
}
