import type { LocalMetricPosition } from '@senkiro/contracts';

import type { LightingPresetId } from '../types.ts';

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;

export interface SolarObserver {
  readonly latDeg: number;
  readonly lonDeg: number;
}

export interface SolarEphemerisResult {
  readonly timestampUtcIso: string;
  readonly jstIso: string;
  readonly altitudeDeg: number;
  readonly apparentAltitudeDeg: number;
  readonly azimuthDeg: number;
  /** Right-handed local metric unit vector pointing TOWARD the sun: +X East, +Y Up, +Z South. */
  readonly sunDirection: LocalMetricPosition;
}

/** Shinjuku Station north corridor reference point (visual-lighting-camera-spec.md §2.1). */
export const SHINJUKU_REFERENCE_OBSERVER: SolarObserver = Object.freeze({
  latDeg: 35.6909,
  lonDeg: 139.7003,
});

/** Verified 2026-10-15 Asia/Tokyo (UTC+9) four-period regression timestamps. */
export const SHINJUKU_PRESET_JST_ISO: Readonly<Record<LightingPresetId, string>> = Object.freeze({
  noon: '2026-10-15T12:00:00+09:00',
  sunset: '2026-10-15T16:52:07+09:00',
  blue_hour: '2026-10-15T17:27:03+09:00',
  night: '2026-10-15T19:30:00+09:00',
});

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
  } else {
    refractionArcsec = -20.774 / tanAlt;
  }
  return refractionArcsec / 3600;
}

function formatJstIso(date: Date): string {
  const jstMs = date.getTime() + 9 * 3600 * 1000;
  const d = new Date(jstMs);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}T${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}+09:00`;
}

/**
 * NOAA / Meeus solar ephemeris calculation.
 * Returns exact solar altitude, apparent altitude, clockwise-from-North azimuth,
 * and unified right-handed (+X East, +Y Up, +Z South) unit sun direction vector.
 */
export function computeSolarEphemeris(
  dateOrIso: Date | string,
  observer: SolarObserver = SHINJUKU_REFERENCE_OBSERVER,
): SolarEphemerisResult {
  const date = typeof dateOrIso === 'string' ? new Date(dateOrIso) : dateOrIso;
  const unixMs = date.getTime();
  if (!Number.isFinite(unixMs)) {
    throw new RangeError('Invalid date for solar ephemeris');
  }

  // Julian Day & Julian Century (from J2000.0)
  const jd = unixMs / 86_400_000 + 2440587.5;
  const T = (jd - 2451545.0) / 36525.0;

  // Geometric Mean Longitude & Mean Anomaly of the Sun (deg)
  const L0 = normalizeDegrees(280.46646 + T * (36000.76983 + T * 0.0003032));
  const M = 357.52911 + T * (35999.05029 - 0.0001537 * T);
  const Mrad = M * DEG_TO_RAD;

  // Eccentricity of Earth's orbit
  const ecc = 0.016708634 - T * (0.000042037 + 0.0000001267 * T);

  // Sun's Equation of Center (deg)
  const C =
    Math.sin(Mrad) * (1.914602 - T * (0.004817 + 0.000014 * T)) +
    Math.sin(2 * Mrad) * (0.019993 - 0.000101 * T) +
    Math.sin(3 * Mrad) * 0.000289;

  // Sun's True Longitude & Apparent Longitude (deg)
  const trueLong = L0 + C;
  const omega = 125.04 - 1934.136 * T;
  const apparentLong = trueLong - 0.00569 - 0.00478 * Math.sin(omega * DEG_TO_RAD);

  // Mean & Corrected Obliquity of the Ecliptic (deg)
  const meanObliq = 23 + (26 + (21.448 - T * (46.815 + T * (0.00059 - T * 0.001813))) / 60) / 60;
  const obliqCorr = meanObliq + 0.00256 * Math.cos(omega * DEG_TO_RAD);
  const obliqRad = obliqCorr * DEG_TO_RAD;

  // Sun Declination (rad)
  const declRad = Math.asin(Math.sin(obliqRad) * Math.sin(apparentLong * DEG_TO_RAD));

  // Equation of Time (minutes)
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

  // True Solar Time (minutes from UTC midnight)
  const utcMinutes =
    date.getUTCHours() * 60 +
    date.getUTCMinutes() +
    (date.getUTCSeconds() + date.getUTCMilliseconds() / 1000) / 60;
  const trueSolarTimeMin = (utcMinutes + eqTimeMin + 4 * observer.lonDeg + 1440) % 1440;

  // Hour Angle (deg, -180..+180)
  const rawHa = trueSolarTimeMin / 4 - 180;
  const haRad = rawHa * DEG_TO_RAD;
  const latRad = observer.latDeg * DEG_TO_RAD;

  // Solar Zenith & Geometric Altitude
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

  // Solar Azimuth clockwise from true North (0°=N, 90°=E, 180°=S, 270°=W)
  const sinZenith = Math.sin(zenithRad);
  let azimuthDeg = 180;
  if (sinZenith > 1e-8) {
    const cosAzRaw =
      (Math.sin(latRad) * cosZenith - Math.sin(declRad)) / (Math.cos(latRad) * sinZenith);
    const azFromSouthDeg = Math.acos(Math.max(-1, Math.min(1, cosAzRaw))) * RAD_TO_DEG;
    azimuthDeg =
      rawHa > 0 ? normalizeDegrees(azFromSouthDeg + 180) : normalizeDegrees(540 - azFromSouthDeg);
  }

  // Convert (altitude, azimuth) to local metric (+X East, +Y Up, +Z South)
  const altRad = altitudeDeg * DEG_TO_RAD;
  const azRad = azimuthDeg * DEG_TO_RAD;
  const cosAlt = Math.cos(altRad);
  const sunDirection: LocalMetricPosition = {
    x: cosAlt * Math.sin(azRad),
    y: Math.sin(altRad),
    z: -cosAlt * Math.cos(azRad),
  };

  return {
    timestampUtcIso: date.toISOString(),
    jstIso: formatJstIso(date),
    altitudeDeg,
    apparentAltitudeDeg,
    azimuthDeg,
    sunDirection,
  };
}

export function computePresetSolarEphemeris(
  preset: LightingPresetId,
  observer: SolarObserver = SHINJUKU_REFERENCE_OBSERVER,
): SolarEphemerisResult {
  return computeSolarEphemeris(SHINJUKU_PRESET_JST_ISO[preset], observer);
}
