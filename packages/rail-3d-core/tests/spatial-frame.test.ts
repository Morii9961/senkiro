import { describe, expect, it, vi } from 'vitest';

import {
  decodeTilePosition,
  ecefToGeodetic,
  ellipsoidalToOrthometric,
  localToWgs84,
  nextRenderOrigin,
  quantizeTilePosition,
  TOKYO_CORRIDOR_FRAME,
  tileIndexAt,
  wgs84ToLocal,
  wgs84ToZone9,
  zone9ToWgs84,
} from '../src/index.ts';

const tp = { heightKind: 'orthometric_tp', heightM: 37.5, geoidModelApplied: null } as const;

describe('Zone IX and Tokyo Peil frame', () => {
  it('uses named Zone IX axes and a double-precision Tokyo corridor round trip', () => {
    expect(wgs84ToZone9({ lon: 139 + 50 / 60, lat: 36 })).toEqual({ eastM: 0, northM: 0 });
    for (const point of [
      { lon: 139.70019, lat: 35.70011 },
      { lon: 139.69978, lat: 35.69372 },
      { lon: 139.70061, lat: 35.68976 },
      { lon: 139.79, lat: 35.76 },
    ]) {
      const zone = wgs84ToZone9(point);
      const fromZone = zone9ToWgs84(zone);
      const local = wgs84ToLocal(point, tp);
      const fromLocal = localToWgs84(local);
      for (const roundTrip of [fromZone, fromLocal]) {
        expect(
          Math.hypot((point.lon - roundTrip.lon) * 90406, (point.lat - roundTrip.lat) * 110965),
        ).toBeLessThanOrEqual(0.01);
      }
      expect(fromLocal.heightM).toBe(tp.heightM);
      expect(Math.sign(local.x)).toBe(Math.sign(point.lon - 139.7005));
      expect(Math.sign(local.z)).toBe(Math.sign(35.695 - point.lat));
    }
  });

  it('agrees with independently calculated absolute easting and northing', () => {
    // Redfearn longitude series with directly integrated GRS80 meridian arc.
    for (const [lon, lat, eastM, northM] of [
      [139.7005, 35.695, -12021.491538, -33830.119062],
      [139.70061, 35.68976, -12012.322149, -34411.470222],
      [139.79, 35.76, -3918.505342, -26626.097864],
    ] as const) {
      const xy = wgs84ToZone9({ lon, lat });
      expect(Math.hypot(xy.eastM - eastM, xy.northM - northM)).toBeLessThanOrEqual(0.01);
    }
  });

  it('samples the chosen geoid once and refuses unknown or duplicate subtraction', () => {
    const position = { lon: 139.7005, lat: 35.695 };
    const h = { heightKind: 'ellipsoidal_h', heightM: 74.5, geoidModelApplied: null } as const;
    const geoid = vi.fn(() => 37);
    expect(wgs84ToLocal(position, h, geoid)).toEqual({ x: 0, y: 37.5, z: 0 });
    expect(geoid).toHaveBeenLastCalledWith(position, 'GSIGEO2011');
    const frame = { ...TOKYO_CORRIDOR_FRAME, geoidModel: 'JPGEO2024' } as const;
    expect(wgs84ToLocal(position, h, geoid, frame).y).toBe(37.5);
    expect(geoid).toHaveBeenLastCalledWith(position, 'JPGEO2024');
    expect(wgs84ToLocal(position, tp, geoid, frame).y).toBe(37.5);
    expect(geoid).toHaveBeenCalledTimes(2);
    expect(() => ellipsoidalToOrthometric(ellipsoidalToOrthometric(h, 37), 37)).toThrow(
      /unconverted/,
    );
    expect(() =>
      wgs84ToLocal(position, { heightKind: 'unknown', heightM: null, geoidModelApplied: null }),
    ).toThrow(/TP/);
  });

  it('recovers an off-axis ECEF observation using GRS80', () => {
    const origin = ecefToGeodetic({ xM: 6378157, yM: 0, zM: 0 });
    expect(origin).toEqual({
      lon: 0,
      lat: 0,
      heightM: 20,
      heightKind: 'ellipsoidal_h',
      geoidModelApplied: null,
    });
    const a = 6378137;
    const f = 1 / 298.257222101;
    const lat = (35.695 * Math.PI) / 180;
    const lon = (139.7005 * Math.PI) / 180;
    const normal = a / Math.sqrt(1 - f * (2 - f) * Math.sin(lat) ** 2);
    const point = ecefToGeodetic({
      xM: (normal + 80) * Math.cos(lat) * Math.cos(lon),
      yM: (normal + 80) * Math.cos(lat) * Math.sin(lon),
      zM: (normal * (1 - f * (2 - f)) + 80) * Math.sin(lat),
    });
    expect(point.lon).toBeCloseTo(139.7005, 9);
    expect(point.lat).toBeCloseTo(35.695, 9);
    expect(point.heightM).toBeCloseTo(80, 6);
  });

  it('preserves shared edges at negative tiles and snaps render origins after 8 km', () => {
    const point = { x: -256, y: 39.12345, z: 8001.1234 };
    const right = tileIndexAt(point);
    expect(right).toEqual({ ix: -1, iz: 31 });
    const left = { ...right, ix: -2 };
    const a = decodeTilePosition(quantizeTilePosition(point, left), left);
    const b = decodeTilePosition(quantizeTilePosition(point, right), right);
    expect(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)).toBeLessThanOrEqual(0.02);
    expect(Math.hypot(a.x - point.x, a.y - point.y, a.z - point.z)).toBeLessThanOrEqual(0.01);
    const initial = { x: 0, y: 0, z: 0 };
    expect(nextRenderOrigin({ ...point, z: 8000 }, initial)).toBe(initial);
    expect(nextRenderOrigin(point, initial)).toEqual({ x: -256, y: 0, z: 7936 });
  });
});
