import { describe, expect, it } from 'vitest';
import {
  buildSmoothTrack,
  createTrackSample,
  GAUSSIAN_EXP_DIVISOR,
  GAUSSIAN_HALF_TAPS,
  gaussianTrackKernel,
  simplifyProfile,
  TrackGeometryError,
  VerticalProfile,
} from '../src/index.ts';
import { allCityCorridors, circleLoop, jitter, straightArcStraight } from './helpers.ts';

describe('Gaussian kernel', () => {
  it('has 35 normalised taps exp(−a²/61) covering ±34 m at 2 m spacing', () => {
    const w = gaussianTrackKernel();
    expect(w.length).toBe(35);
    expect(GAUSSIAN_HALF_TAPS * 2).toBe(34);
    expect(w.reduce((s, v) => s + v, 0)).toBeCloseTo(1, 14);
    const centre = w[17] as number;
    for (let a = -17; a <= 17; a += 1) {
      expect((w[a + 17] as number) / centre).toBeCloseTo(
        Math.exp(-(a * a) / GAUSSIAN_EXP_DIVISOR),
        14,
      );
    }
  });
});

describe('SmoothTrack plan geometry', () => {
  it('keeps a straight line exactly straight with uniform ≈2 m nodes and fixed end points', () => {
    const track = buildSmoothTrack([
      { east: 10, north: -20, up: 5 },
      { east: 10 + 300 * Math.cos(1.1), north: -20 + 300 * Math.sin(1.1), up: 5 },
      { east: 10 + 1000 * Math.cos(1.1), north: -20 + 1000 * Math.sin(1.1), up: 5 },
    ]);
    expect(track.lengthM).toBeCloseTo(1000, 9);
    expect(track.spacingM).toBeCloseTo(2, 12);
    expect(track.diagnostics.maxAbsCurvature).toBeLessThan(1e-12);
    const s = createTrackSample();
    for (let c = 0; c <= 1000; c += 7.3) {
      track.sample(c, s);
      // Scene: x = east, z = −north.
      expect(s.x).toBeCloseTo(10 + c * Math.cos(1.1), 8);
      expect(s.z).toBeCloseTo(20 - c * Math.sin(1.1), 8);
      expect(s.y).toBe(5);
    }
    track.sample(0, s);
    expect(s.x).toBeCloseTo(10, 10);
    expect(s.z).toBeCloseTo(20, 10);
  });

  it('resamples at 2 m Float64 spacing (every interval equal)', () => {
    const track = buildSmoothTrack(straightArcStraight(400, Math.PI / 2));
    const n = Math.round(track.diagnostics.rawLengthM / 2);
    expect(Math.abs(track.diagnostics.resampleSpacingM - 2)).toBeLessThanOrEqual(1 / n);
    expect(Math.abs(track.spacingM - 2)).toBeLessThanOrEqual(2 / track.nodeCount);
    expect(track.nodeX).toBeInstanceOf(Float64Array);
    for (let j = 0; j + 1 < track.nodeCount; j += 1) {
      const d = Math.hypot(
        (track.nodeX[j + 1] as number) - (track.nodeX[j] as number),
        (track.nodeZ[j + 1] as number) - (track.nodeZ[j] as number),
      );
      expect(Math.abs(d - track.spacingM)).toBeLessThan(2e-5);
    }
  });

  it('removes a raw 90° polyline corner: continuous tangent and curvature', () => {
    const track = buildSmoothTrack([
      { east: 0, north: 0, up: 0 },
      { east: 300, north: 0, up: 0 },
      { east: 300, north: 300, up: 0 },
    ]);
    // The raw polyline turns π/2 in zero length; the smoothed one never turns > 0.2 rad per node.
    expect(track.diagnostics.maxHeadingStepRad).toBeLessThan(0.2);
    expect(track.diagnostics.maxCurvatureStep).toBeLessThan(0.025);
    // Hermite sampling is C¹ across node boundaries.
    const a = createTrackSample();
    const b = createTrackSample();
    for (let j = 100; j < 200; j += 1) {
      const s = j * track.spacingM;
      track.sample(s - 1e-9, a);
      track.sample(s + 1e-9, b);
      expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeLessThan(1e-8);
      expect(Math.abs(a.hx * b.hz - a.hz * b.hx)).toBeLessThan(1e-7);
    }
    // Left turn (east → north) has positive curvature.
    track.sample(300, a);
    expect(a.curvature).toBeGreaterThan(0);
  });

  it('preserves a 400 m circular arc radius in the arc body', () => {
    const track = buildSmoothTrack(straightArcStraight(400, Math.PI / 2));
    const s = createTrackSample();
    for (let c = 400 + 100; c <= 400 + 528; c += 4) {
      track.sample(c, s);
      expect(Math.abs(s.curvature * 400 - 1)).toBeLessThan(0.01);
    }
    expect(track.diagnostics.minRadiusM).toBeGreaterThan(396);
  });

  it('suppresses OSM-style node jitter spikes', () => {
    const raw = straightArcStraight(600, 0.8, 300, 300, 5).map((p, i) => ({
      ...p,
      east: p.east + 0.1 * jitter(i),
      north: p.north + 0.1 * jitter(i + 1000),
    }));
    // Discrete curvature of the raw polyline: turning angle / mean segment length.
    let rawMax = 0;
    for (let i = 1; i + 1 < raw.length; i += 1) {
      const p0 = raw[i - 1] as (typeof raw)[number];
      const p1 = raw[i] as (typeof raw)[number];
      const p2 = raw[i + 1] as (typeof raw)[number];
      const h0 = Math.atan2(p1.north - p0.north, p1.east - p0.east);
      const h1 = Math.atan2(p2.north - p1.north, p2.east - p1.east);
      const len =
        (Math.hypot(p1.east - p0.east, p1.north - p0.north) +
          Math.hypot(p2.east - p1.east, p2.north - p1.north)) /
        2;
      rawMax = Math.max(rawMax, Math.abs(Math.atan2(Math.sin(h1 - h0), Math.cos(h1 - h0)) / len));
    }
    const track = buildSmoothTrack(raw);
    expect(rawMax).toBeGreaterThan(0.01);
    expect(track.diagnostics.maxAbsCurvature).toBeLessThan(rawMax / 4);
    expect(track.diagnostics.maxAbsCurvature).toBeLessThan(1.3 / 600);
  });

  it('wraps closed loops circularly', () => {
    const track = buildSmoothTrack(circleLoop(500), { closed: true });
    expect(track.closed).toBe(true);
    expect(Math.abs(track.lengthM - 2 * Math.PI * 500) / (2 * Math.PI * 500)).toBeLessThan(1e-3);
    expect(Math.abs(track.diagnostics.maxAbsCurvature * 500 - 1)).toBeLessThan(0.002);
    const a = track.sample(10);
    const b = track.sample(10 + track.lengthM);
    const c = track.sample(10 - 3 * track.lengthM);
    expect(b.x).toBeCloseTo(a.x, 9);
    expect(c.z).toBeCloseTo(a.z, 9);
  });

  it('extrapolates open ends along the end tangent', () => {
    const track = buildSmoothTrack(straightArcStraight(300, 1));
    const p0 = track.sample(0);
    const before = track.sample(-25);
    expect(before.x).toBeCloseTo(p0.x - 25 * p0.hx, 9);
    expect(before.z).toBeCloseTo(p0.z - 25 * p0.hz, 9);
    expect(before.curvature).toBe(0);
  });

  it('rejects degenerate input with explicit codes', () => {
    expect(() => buildSmoothTrack([{ east: 0, north: 0, up: 0 }])).toThrow(TrackGeometryError);
    expect(() =>
      buildSmoothTrack([
        { east: 0, north: 0, up: 0 },
        { east: Number.NaN, north: 1, up: 0 },
      ]),
    ).toThrow(/NON_FINITE/);
    expect(() =>
      buildSmoothTrack([
        { east: 0, north: 0, up: 0 },
        { east: 1, north: 0, up: 0 },
      ]),
    ).toThrow(/TOO_SHORT/);
  });
});

describe('parabolic vertical curves', () => {
  const pts = [
    { east: 0, north: 0, up: 10 },
    { east: 300, north: 0, up: 10 },
    { east: 600, north: 0, up: 16 },
    { east: 1000, north: 0, up: 16 },
  ];

  it('joins 0‰ → 20‰ → 0‰ with R_v = 3000 m parabolas (mid-ordinate 0.15 m)', () => {
    const track = buildSmoothTrack(pts, { vertical: { radiusM: 3000 } });
    expect(track.vertical.curves).toHaveLength(2);
    for (const c of track.vertical.curves) {
      expect(c.lengthM).toBeCloseTo(60, 9);
      expect(c.effectiveRadiusM).toBeCloseTo(3000, 6);
    }
    expect(track.sample(300).y).toBeCloseTo(10.15, 9);
    expect(track.sample(600).y).toBeCloseTo(15.85, 9);
    expect(track.sample(285).verticalCurvature).toBeCloseTo(1 / 3000, 12);
    expect(track.sample(615).verticalCurvature).toBeCloseTo(-1 / 3000, 12);
    expect(track.sample(450).verticalCurvature).toBe(0);
    expect(track.sample(450).grade).toBeCloseTo(0.02, 12);
    // Grade is continuous everywhere (C¹ height).
    let maxJump = 0;
    let prev = track.sample(0).grade;
    for (let s = 0.1; s <= 1000; s += 0.1) {
      const g = track.sample(s).grade;
      maxJump = Math.max(maxJump, Math.abs(g - prev));
      prev = g;
    }
    expect(maxJump).toBeLessThan(0.1 / 3000 + 1e-12);
    // The 3D tangent carries the grade.
    const t = track.sample(450);
    expect(t.ty / Math.hypot(t.tx, t.tz)).toBeCloseTo(0.02, 12);
  });

  it('shortens curves that would overlap and reports the effective radius', () => {
    const profile = new VerticalProfile(
      [
        { chainageM: 0, heightM: 0 },
        { chainageM: 20, heightM: 0 },
        { chainageM: 40, heightM: 1 },
        { chainageM: 200, heightM: 1 },
      ],
      200,
      false,
      { radiusM: 3000 },
    );
    expect(profile.minEffectiveRadiusM).toBeLessThan(3000);
    for (const c of profile.curves) {
      expect(c.lengthM).toBeLessThanOrEqual(20 + 1e-12);
    }
  });

  it('drops noise-level grade breaks before forming PVIs', () => {
    const noisy = Array.from({ length: 101 }, (_, i) => ({
      chainageM: i * 10,
      heightM: 5 + 0.01 * jitter(i) + (i > 50 ? (i - 50) * 0.1 : 0),
    }));
    const kept = simplifyProfile(noisy, 0.05);
    expect(kept.length).toBeLessThanOrEqual(4);
  });
});

describe('multi-city corridors (same code path, any JPRCS zone)', () => {
  const corridors = allCityCorridors();

  it('builds every built-in corridor with continuous tangent and curvature', () => {
    expect(corridors.map((c) => [c.cityId, c.epsg])).toEqual([
      ['tokyo-yamanote-west', 6677],
      ['osaka-umeda-loop', 6674],
      ['sapporo-chuo', 6680],
      ['kyoto-station-shijo', 6674],
      ['yokohama-minatomirai', 6677],
      ['nagoya-meieki-sakae', 6675],
      ['osaka-namba', 6674],
      ['tokyo-yamanote-loop', 6677],
      ['osaka-loop-line', 6674],
    ]);
    for (const { track } of corridors) {
      expect(track.lengthM).toBeGreaterThan(500);
      expect(Math.abs(track.lengthM - track.diagnostics.rawLengthM) / track.lengthM).toBeLessThan(
        0.01,
      );
      expect(track.diagnostics.maxHeadingStepRad).toBeLessThan(0.05);
      expect(track.diagnostics.maxCurvatureStep).toBeLessThan(0.005);
      for (let j = 0; j < track.nodeCount; j += 1) {
        expect(Number.isFinite(track.nodeX[j] as number)).toBe(true);
        expect(Number.isFinite(track.nodeCurvature[j] as number)).toBe(true);
      }
    }
  });
});
