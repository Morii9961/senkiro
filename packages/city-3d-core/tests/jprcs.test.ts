import { describe, expect, it } from 'vitest';
import {
  assertPlausibleZone,
  getJprcsZone,
  getJprcsZoneByEpsg,
  JPRCS_EPSG_CODES,
  JPRCS_SCALE_FACTOR,
  JPRCS_ZONES,
  JprcsError,
  type JprcsZoneNumber,
  projectLonLatArray,
  projectToJprcs,
  unprojectFromJprcs,
  unprojectJprcsArray,
} from '../src/index.ts';

/**
 * Reference values from the GSI surveying calculator (国土地理院 測量計算サイト), retrieved
 * 2026-12-21 through its JSON endpoints:
 *   https://vldb.gsi.go.jp/sokuchi/surveycalc/surveycalc/bl2xy.pl?outputType=json&refFrame=2&zone=…
 *   https://vldb.gsi.go.jp/sokuchi/surveycalc/surveycalc/xy2bl.pl?outputType=json&refFrame=2&zone=…
 * publicX = northing, publicY = easting (metres, rounded to 0.1 mm); gridConv in degrees.
 */
const GSI_FORWARD: readonly {
  zone: JprcsZoneNumber;
  lat: number;
  lon: number;
  x: number;
  y: number;
  conv: number;
  scale: number;
}[] = [
  {
    zone: 9,
    lat: 35.68976,
    lon: 139.70061,
    x: -34411.4702,
    y: -12012.3221,
    conv: 0.077430556,
    scale: 0.99990178,
  },
  {
    zone: 9,
    lat: 35.65785,
    lon: 139.70174,
    x: -37951.7659,
    y: -11914.7914,
    conv: 0.076711111,
    scale: 0.99990175,
  },
  {
    zone: 6,
    lat: 34.7025,
    lon: 135.4961111,
    x: -143823.8236,
    y: -46160.5551,
    conv: 0.286877778,
    scale: 0.99992625,
  },
  {
    zone: 6,
    lat: 34.985849,
    lon: 135.758767,
    x: -112481.8518,
    y: -22023.3295,
    conv: 0.138316667,
    scale: 0.99990598,
  },
  {
    zone: 12,
    lat: 43.06861111,
    lon: 141.35077778,
    x: -103077.4404,
    y: -73234.6966,
    conv: 0.614083333,
    scale: 0.99996596,
  },
  {
    zone: 12,
    lat: 43.06027778,
    lon: 141.35222222,
    x: -104004.3985,
    y: -73126.9627,
    conv: 0.613,
    scale: 0.99996576,
  },
  {
    zone: 7,
    lat: 35.170694,
    lon: 136.881637,
    x: -91966.2112,
    y: -25963.1267,
    conv: 0.164183333,
    scale: 0.9999083,
  },
  {
    zone: 2,
    lat: 33.589728,
    lon: 130.420727,
    x: 65550.3993,
    y: -53766.9012,
    conv: 0.320486111,
    scale: 0.99993563,
  },
  {
    zone: 1,
    lat: 32.75,
    lon: 129.87,
    x: -27662.2242,
    y: 34671.5091,
    conv: -0.200163889,
    scale: 0.99991482,
  },
  {
    zone: 19,
    lat: 24.28,
    lon: 153.98,
    x: -190513.8506,
    y: -2030.4052,
    conv: 0.008225,
    scale: 0.99990005,
  },
];

const GSI_INVERSE: readonly {
  zone: JprcsZoneNumber;
  x: number;
  y: number;
  lat: number;
  lon: number;
}[] = [
  { zone: 9, x: -34411.4702, y: -12012.3221, lat: 35.68976, lon: 139.70061 },
  { zone: 6, x: -143823.8236, y: -46160.5551, lat: 34.7025, lon: 135.4961111 },
  { zone: 12, x: -103077.4404, y: -73234.6966, lat: 43.06861111, lon: 141.35077778 },
  { zone: 7, x: -91966.2112, y: -25963.1267, lat: 35.170694, lon: 136.881637 },
  { zone: 2, x: 65550.3993, y: -53766.9012, lat: 33.589728, lon: 130.420727 },
  { zone: 12, x: 50000, y: 100000, lat: 44.44311315, lon: 143.50629676 },
];

describe('JPRCS zone table', () => {
  it('defines all nineteen JGD2011 zones on EPSG:6669–6687', () => {
    expect(JPRCS_ZONES).toHaveLength(19);
    expect(JPRCS_ZONES.map((z) => z.epsg)).toEqual([...JPRCS_EPSG_CODES]);
    JPRCS_ZONES.forEach((zone, i) => {
      expect(zone.zone).toBe(i + 1);
      expect(getJprcsZoneByEpsg(zone.epsg)).toBe(zone);
    });
  });

  it.each([
    [9, 6677, 36, 139 + 50 / 60],
    [6, 6674, 36, 136],
    [12, 6680, 44, 142 + 15 / 60],
    [7, 6675, 36, 137 + 10 / 60],
    [2, 6670, 33, 131],
    [1, 6669, 33, 129.5],
    [19, 6687, 26, 154],
  ] as const)('zone %i (EPSG:%i) has origin %f°N %f°E', (zone, epsg, lat, lon) => {
    const z = getJprcsZone(zone);
    expect(z.epsg).toBe(epsg);
    expect(z.originLatDeg).toBe(lat);
    expect(z.originLonDeg).toBeCloseTo(lon, 12);
  });

  it('rejects unknown zones and EPSG codes', () => {
    expect(() => getJprcsZone(20 as JprcsZoneNumber)).toThrow(JprcsError);
    expect(() => getJprcsZoneByEpsg(6668)).toThrow(JprcsError);
    expect(() => getJprcsZoneByEpsg(6688)).toThrow(JprcsError);
    expect(() => getJprcsZoneByEpsg(2451)).toThrow(/not a JGD2011/);
  });
});

describe('forward projection against the GSI calculator', () => {
  it.each(GSI_FORWARD)('zone $zone ($lat, $lon)', (ref) => {
    const p = projectToJprcs(ref.zone, ref.lon, ref.lat);
    expect(Math.abs(p.northing - ref.x)).toBeLessThan(3e-4);
    expect(Math.abs(p.easting - ref.y)).toBeLessThan(3e-4);
    expect(Math.abs(p.gridConvergenceDeg - ref.conv)).toBeLessThan(5e-6);
    expect(Math.abs(p.scaleFactor - ref.scale)).toBeLessThan(2e-8);
  });

  it('accepts the EPSG code or the zone object in place of the zone number', () => {
    const byZone = projectToJprcs(9, 139.70061, 35.68976);
    expect(projectToJprcs(6677, 139.70061, 35.68976)).toEqual(byZone);
    expect(projectToJprcs(getJprcsZone(9), 139.70061, 35.68976)).toEqual(byZone);
  });

  it('maps every zone origin to (0, 0) with the central-meridian scale', () => {
    for (const zone of JPRCS_ZONES) {
      const p = projectToJprcs(zone, zone.originLonDeg, zone.originLatDeg);
      expect(Math.abs(p.easting)).toBeLessThan(1e-9);
      expect(Math.abs(p.northing)).toBeLessThan(1e-9);
      expect(p.scaleFactor).toBeCloseTo(JPRCS_SCALE_FACTOR, 12);
      expect(Math.abs(p.gridConvergenceDeg)).toBeLessThan(1e-12);
    }
  });
});

describe('inverse projection against the GSI calculator', () => {
  it.each(GSI_INVERSE)('zone $zone (X $x, Y $y)', (ref) => {
    const g = unprojectFromJprcs(ref.zone, ref.y, ref.x);
    expect(Math.abs(g.latDeg - ref.lat)).toBeLessThan(2e-8);
    expect(Math.abs(g.lonDeg - ref.lon)).toBeLessThan(2e-8);
  });
});

describe('round trips stay below 1e-6 m', () => {
  const KEY_ZONES: readonly JprcsZoneNumber[] = [9, 6, 12, 7, 2];

  function maxRoundTripErrorM(zone: JprcsZoneNumber): number {
    const z = getJprcsZone(zone);
    let worst = 0;
    for (let i = -6; i <= 6; i += 1) {
      for (let j = -6; j <= 6; j += 1) {
        const lon = z.originLonDeg + i * 0.25;
        const lat = z.originLatDeg + j * 0.25;
        const p = projectToJprcs(zone, lon, lat);
        const g = unprojectFromJprcs(zone, p.easting, p.northing);
        const q = projectToJprcs(zone, g.lonDeg, g.latDeg);
        worst = Math.max(worst, Math.hypot(q.easting - p.easting, q.northing - p.northing));
        // Plane-first direction: E/N → lon/lat → E/N on a ±150 km lattice.
        const e = i * 25_000;
        const n = j * 25_000;
        const back = unprojectFromJprcs(zone, e, n);
        const again = projectToJprcs(zone, back.lonDeg, back.latDeg);
        worst = Math.max(worst, Math.hypot(again.easting - e, again.northing - n));
      }
    }
    return worst;
  }

  it.each(KEY_ZONES)('zone %i', (zone) => {
    expect(maxRoundTripErrorM(zone)).toBeLessThan(1e-6);
  });

  it('holds for every one of the nineteen zones', () => {
    for (const zone of JPRCS_ZONES) {
      expect(maxRoundTripErrorM(zone.zone)).toBeLessThan(1e-6);
    }
  });
});

describe('batch helpers', () => {
  it('match the single-point functions bit for bit', () => {
    const lonLat = [139.70061, 35.68976, 139.70174, 35.65785, 139.70275, 35.67156];
    const en = projectLonLatArray(6677, lonLat);
    for (let i = 0; i < lonLat.length; i += 2) {
      const p = projectToJprcs(9, lonLat[i] as number, lonLat[i + 1] as number);
      expect(en[i]).toBe(p.easting);
      expect(en[i + 1]).toBe(p.northing);
    }
    const ll = unprojectJprcsArray(9, en);
    for (let i = 0; i < lonLat.length; i += 1) {
      expect(Math.abs((ll[i] as number) - (lonLat[i] as number))).toBeLessThan(1e-12);
    }
  });

  it('rejects odd-length input and short output buffers', () => {
    expect(() => projectLonLatArray(9, [139.7])).toThrow(JprcsError);
    expect(() => projectLonLatArray(9, [139.7, 35.7], new Float64Array(1))).toThrow(JprcsError);
    expect(() => unprojectJprcsArray(9, [0, 0, 0])).toThrow(JprcsError);
  });
});

describe('input guards', () => {
  it('rejects non-finite and polar input', () => {
    expect(() => projectToJprcs(9, Number.NaN, 35)).toThrow(JprcsError);
    expect(() => projectToJprcs(9, 139, Number.POSITIVE_INFINITY)).toThrow(JprcsError);
    expect(() => projectToJprcs(9, 139, 90)).toThrow(/outside/);
    expect(() => unprojectFromJprcs(9, Number.NaN, 0)).toThrow(JprcsError);
  });

  it('refuses to project far from the central meridian', () => {
    expect(() => projectToJprcs(9, 160, 35)).toThrow(/central meridian/);
  });

  it('flags a zone that is implausible for a location', () => {
    // A Kansai location forced into Zone IX lands ~400 km west of that origin.
    expect(() => assertPlausibleZone(6677, 135.494912, 34.702479)).toThrow(/implausible/);
    expect(assertPlausibleZone(6674, 135.494912, 34.702479).easting).toBeLessThan(0);
  });
});
