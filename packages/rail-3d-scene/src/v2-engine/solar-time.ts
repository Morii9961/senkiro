import type { LightingPresetId } from '../types.ts';

/** Reference autumn date used across SENKIRO 3D lighting regression fixtures. */
export const DEFAULT_V2_SOLAR_DATE_ISO = '2026-10-15';

/** Continuous JST minutes (0..1440) matching `SHINJUKU_PRESET_JST_ISO` exact seconds. */
export const V2_PRESET_SOLAR_MINUTES_JST: Readonly<Record<LightingPresetId, number>> =
  Object.freeze({
    noon: 12 * 60,
    sunset: 16 * 60 + 52 + 7 / 60,
    blue_hour: 17 * 60 + 27 + 3 / 60,
    night: 19 * 60 + 30,
  });

/** Clamp continuous JST minutes to `[0, 1440]`. */
export function clampSolarMinutesJst(minutes: number): number {
  if (!Number.isFinite(minutes)) {
    return V2_PRESET_SOLAR_MINUTES_JST.noon;
  }
  return Math.max(0, Math.min(1440, minutes));
}

/** Convert continuous JST minutes (`0..1440`) into an Asia/Tokyo ISO-8601 timestamp. */
export function solarMinutesJstToIso(
  minutes: number,
  dateIso: string = DEFAULT_V2_SOLAR_DATE_ISO,
): string {
  const clamped = clampSolarMinutesJst(minutes);
  // Keep 24:00 (1440) on the same reference day as 23:59:59 so solar ephemeris remains continuous.
  const totalSeconds = Math.min(86_399, Math.max(0, Math.round(clamped * 60)));
  const hh = Math.floor(totalSeconds / 3600);
  const mm = Math.floor((totalSeconds % 3600) / 60);
  const ss = totalSeconds % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${dateIso}T${pad(hh)}:${pad(mm)}:${pad(ss)}+09:00`;
}

/** Format JST minutes (`0..1440`) as `HH:MM` (allowing `24:00` at the top slider edge). */
export function formatSolarMinutesJst(minutes: number): string {
  const clamped = clampSolarMinutesJst(minutes);
  const roundedMin = Math.round(clamped);
  if (roundedMin >= 1440) {
    return '24:00';
  }
  const hh = Math.floor(roundedMin / 60);
  const mm = roundedMin % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}
