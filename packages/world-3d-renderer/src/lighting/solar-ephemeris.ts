import type { CityPackConfig } from '@senkiro/city-3d-core';

/**
 * 100% city-agnostic astronomical solar ephemeris (NOAA / Meeus equations).
 * Computes sun altitude, apparent refracted altitude, clockwise-from-North azimuth,
 * and Three.js scene unit vector (+X East, +Y Up, -Z North — matching `enuToSceneXYZ`)
 * from any `CityPackConfig.originLonLat` and 24-hour local time or UTC timestamp.
 *
 * Zero hardcoded city coordinates or timezone assumptions live here.
 */

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;

export interface GeographicObserver {
  readonly lonDeg: number;
  readonly latDeg: number;
}

export interface LocalSolarTimeInput {
  /** `[lonDeg, latDeg]` directly compatible with `CityPackConfig.originLonLat`. */
  readonly originLonLat: readonly [number, number];
  /** Local clock hour in `[0, 24)` (may be fractional, e.g. 17.5 = 17:30). */
  readonly localHour: number;
  /** Calendar year (e.g. 2026). Default: 2026. */
  readonly year?: number;
  /** Calendar month 1–12. Default: 10 (mid-autumn equinox-adjacent reference). */
  readonly month?: number;
  /** Day of month 1–31. Default: 15. */
  readonly day?: number;
  /** Local standard UTC offset in hours (e.g. +9 for JST, 0 for UTC). Default: `Math.round(lonDeg / 15)`. */
  readonly utcOffsetHours?: number;
}

export interface SolarEphemerisState {
  readonly timestampUtcIso: string;
  readonly observer: GeographicObserver;
  /** Geometric solar elevation above horizon, degrees (`-90..+90`). */
  readonly altitudeDeg: number;
  /** Apparent solar elevation including atmospheric refraction, degrees. */
  readonly apparentAltitudeDeg: number;
  /** Solar azimuth clockwise from true North, degrees (`0..360`). */
  readonly azimuthDeg: number;
  /**
   * Unit vector pointing TOWARD the sun in Three.js scene axes matching `@senkiro/city-3d-core`
   * `enuToSceneXYZ`: `+X` East, `+Y` Up, `-Z` North (`+Z` South).
   */
  readonly sunDirectionScene: readonly [number, number, number];
}

function normalizeDegrees(deg: number): number {
  const m = deg % 360;
  return m < 0 ? m + 360 : m;
}

function atmosphericRefractionDeg(geometricAltitudeDeg: number): number {
  if (geometricAltitudeDeg > 85) {
    return 0;
  }
  const tanAlt = Math.tan(geometricAltitudeDeg * DEG_TO_RAD);
  let refractionArcsec = 0;
  if (geometricAltitudeDeg > 5) {
    refractionArcsec = 58.1 / tanAlt - 0.07 / tanAlt ** 3 + 0.000086 / tanAlt ** 5;
  } else if (geometricAltitudeDeg > -0.575) {
    refractionArcsec =
      1735 +
      geometricAltitudeDeg *
        (-518.2 +
          geometricAltitudeDeg *
            (103.4 + geometricAltitudeDeg * (-12.79 + geometricAltitudeDeg * 0.711)));
  } else if (geometricAltitudeDeg > -5) {
    refractionArcsec = -20.774 / tanAlt;
  } else {
    return 0;
  }
  return refractionArcsec / 3600;
}

/**
 * Extracts a `GeographicObserver` from any `CityPackConfig`.
 */
export function observerFromCityPack(
  config: Pick<CityPackConfig, 'originLonLat'>,
): GeographicObserver {
  return {
    lonDeg: config.originLonLat[0],
    latDeg: config.originLonLat[1],
  };
}

/**
 * Computes solar ephemeris from an explicit UTC `Date` (or ISO string) and geographic observer.
 */
export function computeSolarEphemeris(
  dateOrIso: Date | string,
  observer: GeographicObserver,
): SolarEphemerisState {
  const date = typeof dateOrIso === 'string' ? new Date(dateOrIso) : dateOrIso;
  const unixMs = date.getTime();
  if (!Number.isFinite(unixMs)) {
    throw new RangeError('Invalid timestamp for solar ephemeris calculation.');
  }
  if (
    !Number.isFinite(observer.latDeg) ||
    !Number.isFinite(observer.lonDeg) ||
    observer.latDeg < -90 ||
    observer.latDeg > 90 ||
    observer.lonDeg < -180 ||
    observer.lonDeg > 180
  ) {
    throw new RangeError(
      `Invalid observer coordinates (${observer.lonDeg}, ${observer.latDeg}) for solar ephemeris.`,
    );
  }

  // Julian Day & Julian Century from J2000.0
  const jd = unixMs / 86_400_000 + 2440587.5;
  const T = (jd - 2451545.0) / 36525.0;

  const L0 = normalizeDegrees(280.46646 + T * (36000.76983 + T * 0.0003032));
  const M = 357.52911 + T * (35999.05029 - 0.0001537 * T);
  const Mrad = M * DEG_TO_RAD;

  const ecc = 0.016708634 - T * (0.000042037 + 0.0000001267 * T);
  const C =
    Math.sin(Mrad) * (1.914602 - T * (0.004817 + 0.000014 * T)) +
    Math.sin(2 * Mrad) * (0.019993 - 0.000101 * T) +
    Math.sin(3 * Mrad) * 0.000289;

  const trueLong = L0 + C;
  const omega = 125.04 - 1934.136 * T;
  const apparentLong = trueLong - 0.00569 - 0.00478 * Math.sin(omega * DEG_TO_RAD);

  const meanObliq = 23 + (26 + (21.448 - T * (46.815 + T * (0.00059 - T * 0.001813))) / 60) / 60;
  const obliqCorr = meanObliq + 0.00256 * Math.cos(omega * DEG_TO_RAD);
  const obliqRad = obliqCorr * DEG_TO_RAD;

  const declRad = Math.asin(Math.sin(obliqRad) * Math.sin(apparentLong * DEG_TO_RAD));

  const yVar = Math.tan(obliqRad / 2) ** 2;
  const L0rad = L0 * DEG_TO_RAD;
  const eqTimeMin =
    4 *
    RAD_TO_DEG *
    (yVar * Math.sin(2 * L0rad) -
      2 * ecc * Math.sin(Mrad) +
      4 * ecc * yVar * Math.sin(Mrad) * Math.cos(2 * L0rad) -
      0.5 * yVar * yVar * Math.sin(4 * L0rad) -
      1.25 * ecc * ecc * Math.sin(2 * Mrad));

  const utcMinutes =
    date.getUTCHours() * 60 +
    date.getUTCMinutes() +
    (date.getUTCSeconds() + date.getUTCMilliseconds() / 1000) / 60;
  const trueSolarTimeMin = (utcMinutes + eqTimeMin + 4 * observer.lonDeg + 1440) % 1440;

  const rawHa = trueSolarTimeMin / 4 - 180;
  const haRad = rawHa * DEG_TO_RAD;
  const latRad = observer.latDeg * DEG_TO_RAD;

  const cosZenith = Math.max(
    -1,
    Math.min(
      1,
      Math.sin(latRad) * Math.sin(declRad) + Math.cos(latRad) * Math.cos(declRad) * Math.cos(haRad),
    ),
  );
  const zenithRad = Math.acos(cosZenith);
  const altitudeDeg = 90 - zenithRad * RAD_TO_DEG;
  const apparentAltitudeDeg = altitudeDeg + atmosphericRefractionDeg(altitudeDeg);

  // Azimuth clockwise from true North (0 = North, 90 = East, 180 = South, 270 = West)
  const sinZenith = Math.sin(zenithRad);
  let azimuthDeg = 180;
  if (sinZenith > 1e-6 && Math.cos(latRad) > 1e-6) {
    const cosAz = Math.max(
      -1,
      Math.min(
        1,
        (Math.sin(latRad) * cosZenith - Math.sin(declRad)) / (Math.cos(latRad) * sinZenith),
      ),
    );
    const baseAz = Math.acos(cosAz) * RAD_TO_DEG;
    azimuthDeg = rawHa > 0 ? normalizeDegrees(baseAz + 180) : normalizeDegrees(540 - baseAz);
  }

  // Convert (apparentAltitude, azimuthCWFromNorth) to ENU then Three.js scene (+X E, +Y Up, -Z N)
  const altRad = apparentAltitudeDeg * DEG_TO_RAD;
  const azRad = azimuthDeg * DEG_TO_RAD;
  const cosAlt = Math.cos(altRad);
  const east = cosAlt * Math.sin(azRad);
  const north = cosAlt * Math.cos(azRad);
  const up = Math.sin(altRad);
  const len = Math.hypot(east, up, -north) || 1;

  return {
    timestampUtcIso: date.toISOString(),
    observer,
    altitudeDeg,
    apparentAltitudeDeg,
    azimuthDeg,
    sunDirectionScene: [east / len, up / len, -north / len],
  };
}

/**
 * Convenience entry computing solar ephemeris directly from any `CityPackConfig.originLonLat`
 * and a 24-hour local clock hour.
 */
export function computeSolarEphemerisFromLocalTime(
  input: LocalSolarTimeInput,
): SolarEphemerisState {
  const [lonDeg, latDeg] = input.originLonLat;
  const year = input.year ?? 2026;
  const month = input.month ?? 10;
  const day = input.day ?? 15;
  const utcOffsetHours = input.utcOffsetHours ?? Math.round(lonDeg / 15);

  const normalizedHour = ((input.localHour % 24) + 24) % 24;
  const utcMs =
    Date.UTC(year, month - 1, day, 0, 0, 0, 0) + (normalizedHour - utcOffsetHours) * 3_600_000;

  return computeSolarEphemeris(new Date(utcMs), { lonDeg, latDeg });
}
