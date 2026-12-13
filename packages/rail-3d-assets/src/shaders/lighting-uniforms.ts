import * as THREE from 'three';

import type { CityQualityTier, CityTimeOfDayPreset } from '../city/types.ts';

/**
 * Astronomical solar-altitude-driven four-time-of-day lighting state (`W0-S3` §2.1 & §2.2).
 *
 * Root fix for Lab A Symptom #4 ("Weak Blue Hour"):
 * Completely abolishes fixed clock-hour factors (`17:25` / `18:25` summer solstice assumptions).
 * Window lighting, streetlamp ground radiance, and sky Fresnel tint are driven exclusively by
 * real solar altitude angle `sunAltitudeDeg` (`2026-10-15` Shinjuku `Asia/Tokyo`).
 */

export interface CityTimeOfDayLightingPreset {
  readonly id: CityTimeOfDayPreset;
  readonly labelZh: string;
  readonly jstTime: string;
  readonly sunAltitudeDeg: number;
  readonly sunAzimuthDeg: number;
  /** Unit vector pointing toward the sun in local metric `(+X East, +Y Up, +Z South)`. */
  readonly sunDirection: readonly [number, number, number];
  readonly skyTopHex: number;
  readonly skyHorizonHex: number;
  readonly hemiSkyHex: number;
  readonly hemiGroundHex: number;
  readonly windowEmissive: number;
  readonly lampGroundGain: number;
  readonly exposure: number;
}

export const SHINJUKU_2026_10_15_PRESETS: Readonly<
  Record<CityTimeOfDayPreset, CityTimeOfDayLightingPreset>
> = Object.freeze({
  noon: {
    id: 'noon',
    labelZh: '正午',
    jstTime: '12:00:00',
    sunAltitudeDeg: 45.15,
    sunAzimuthDeg: 191.59,
    sunDirection: [-0.1418, 0.7089, 0.6909],
    skyTopHex: 0x235fa8,
    skyHorizonHex: 0xcfe0f0,
    hemiSkyHex: 0x8fc0f5,
    hemiGroundHex: 0x5a5650,
    windowEmissive: 0.0,
    lampGroundGain: 0.0,
    exposure: 1.0,
  },
  sunset: {
    id: 'sunset',
    labelZh: '落日 (+2°)',
    jstTime: '16:52:07',
    sunAltitudeDeg: 2.0,
    sunAzimuthDeg: 257.97,
    sunDirection: [-0.9774, 0.0349, 0.2084],
    skyTopHex: 0x1c3d7a,
    skyHorizonHex: 0xf5924c,
    hemiSkyHex: 0x6b8cc9,
    hemiGroundHex: 0x3c333b,
    windowEmissive: 0.18,
    lampGroundGain: 0.12,
    exposure: 1.05,
  },
  blue_hour: {
    id: 'blue_hour',
    labelZh: '蓝调 (-5°)',
    jstTime: '17:27:03',
    sunAltitudeDeg: -5.0,
    sunAzimuthDeg: 263.03,
    sunDirection: [-0.9888, -0.0872, 0.1209],
    skyTopHex: 0x0b1e4a,
    skyHorizonHex: 0x4b587a,
    hemiSkyHex: 0x2e569e,
    hemiGroundHex: 0x1d2230,
    windowEmissive: 0.78,
    lampGroundGain: 0.72,
    exposure: 1.12,
  },
  night: {
    id: 'night',
    labelZh: '夜景 (≤-15°)',
    jstTime: '19:30:00',
    sunAltitudeDeg: -29.86,
    sunAzimuthDeg: 281.54,
    sunDirection: [-0.8497, -0.4979, -0.1735],
    skyTopHex: 0x050b18,
    skyHorizonHex: 0x14233c,
    hemiSkyHex: 0x162745,
    hemiGroundHex: 0x0e1118,
    windowEmissive: 1.0,
    lampGroundGain: 1.0,
    exposure: 1.18,
  },
});

export interface HeightEncodedLampMapConfig {
  /** Overhead orthographic RenderTarget texture (`RGBA`: RGB = radiance, A = normalized y_lamp). */
  readonly texture: THREE.Texture | null;
  /** World-local center X of the overhead lamp projection (m). */
  readonly centerX: number;
  /** World-local center Z of the overhead lamp projection (m). */
  readonly centerZ: number;
  /** Half-extent of the square projection (default `128 m` for `256 m × 256 m` per `W0-S3` §2.3). */
  readonly halfExtentM: number;
  /** Minimum TP elevation represented by `A = 0.0` (m). */
  readonly heightMinM: number;
  /** Maximum TP elevation represented by `A = 1.0` (m). */
  readonly heightMaxM: number;
}

export interface CityLightingUniformState {
  readonly sunAltitudeDeg: number;
  readonly sunDirection: THREE.Vector3;
  readonly skyTopColor: THREE.Color;
  readonly skyHorizonColor: THREE.Color;
  readonly windowEmissive: number;
  readonly lampGroundGain: number;
  readonly qualityTier: CityQualityTier;
  readonly lampMap: HeightEncodedLampMapConfig;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  if (edge0 === edge1) {
    return x < edge0 ? 0 : 1;
  }
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

/**
 * Evaluates the exact height-encoded streetlamp anti-bleed mask (`W0-S3` §2.3):
 * `mask = 1 - smoothstep(1.5 m, 3.5 m, |y_frag - y_lamp|)`.
 *
 * Ensures Ome-Kaido underpass lamps (31.5 m TP) never bleed upward onto the O-Guard
 * rail overpass deck (37.7 m TP, Δy = 6.2 m -> mask = 0.0).
 */
export function evaluateHeightEncodedLampMask(
  fragmentElevationM: number,
  lampElevationM: number,
): number {
  const dy = Math.abs(fragmentElevationM - lampElevationM);
  return 1 - smoothstep(1.5, 3.5, dy);
}

/**
 * Computes continuous, solar-altitude-driven lighting uniform values matching the
 * four `2026-10-15` Shinjuku key points (`+45.15°`, `+2°`, `-5°`, `<= -15°`).
 */
export function computeCityLightingStateFromSolarAltitude(
  sunAltitudeDeg: number,
  sunDirection: readonly [number, number, number] = [-0.9888, -0.0872, 0.1209],
  qualityTier: CityQualityTier = 'default',
  lampMap?: Partial<HeightEncodedLampMapConfig>,
): CityLightingUniformState {
  // Piecewise smooth interpolation anchored cleanly to W0-S3 §2.2 lookbook keyframes:
  // >= +10°: 0.00 | +2°: 0.18 | -5°: 0.78 | <= -15°: 1.00
  let windowEmissive: number;
  let lampGroundGain: number;
  const skyTopColor = new THREE.Color();
  const skyHorizonColor = new THREE.Color();

  const noon = SHINJUKU_2026_10_15_PRESETS.noon;
  const sunset = SHINJUKU_2026_10_15_PRESETS.sunset;
  const blue = SHINJUKU_2026_10_15_PRESETS.blue_hour;
  const night = SHINJUKU_2026_10_15_PRESETS.night;

  if (sunAltitudeDeg >= sunset.sunAltitudeDeg) {
    const t = smoothstep(sunset.sunAltitudeDeg, 12.0, sunAltitudeDeg);
    windowEmissive = sunset.windowEmissive * (1 - t);
    lampGroundGain = sunset.lampGroundGain * (1 - t);
    skyTopColor.setHex(sunset.skyTopHex).lerp(new THREE.Color(noon.skyTopHex), t);
    skyHorizonColor.setHex(sunset.skyHorizonHex).lerp(new THREE.Color(noon.skyHorizonHex), t);
  } else if (sunAltitudeDeg >= blue.sunAltitudeDeg) {
    const t = smoothstep(sunset.sunAltitudeDeg, blue.sunAltitudeDeg, sunAltitudeDeg);
    windowEmissive = sunset.windowEmissive + (blue.windowEmissive - sunset.windowEmissive) * t;
    lampGroundGain = sunset.lampGroundGain + (blue.lampGroundGain - sunset.lampGroundGain) * t;
    skyTopColor.setHex(sunset.skyTopHex).lerp(new THREE.Color(blue.skyTopHex), t);
    skyHorizonColor.setHex(sunset.skyHorizonHex).lerp(new THREE.Color(blue.skyHorizonHex), t);
  } else {
    const t = smoothstep(blue.sunAltitudeDeg, -15.0, sunAltitudeDeg);
    windowEmissive = blue.windowEmissive + (night.windowEmissive - blue.windowEmissive) * t;
    lampGroundGain = blue.lampGroundGain + (night.lampGroundGain - blue.lampGroundGain) * t;
    skyTopColor.setHex(blue.skyTopHex).lerp(new THREE.Color(night.skyTopHex), t);
    skyHorizonColor.setHex(blue.skyHorizonHex).lerp(new THREE.Color(night.skyHorizonHex), t);
  }

  const dir = new THREE.Vector3(sunDirection[0], sunDirection[1], sunDirection[2]);
  if (dir.lengthSq() > 1e-8) {
    dir.normalize();
  } else {
    dir.set(0, 1, 0);
  }

  return {
    sunAltitudeDeg,
    sunDirection: dir,
    skyTopColor,
    skyHorizonColor,
    windowEmissive,
    lampGroundGain: qualityTier === 'compat' ? 0.0 : lampGroundGain,
    qualityTier,
    lampMap: {
      texture: qualityTier === 'compat' ? null : (lampMap?.texture ?? null),
      centerX: lampMap?.centerX ?? 0,
      centerZ: lampMap?.centerZ ?? 0,
      halfExtentM: lampMap?.halfExtentM ?? 128,
      heightMinM: lampMap?.heightMinM ?? 15.0,
      heightMaxM: lampMap?.heightMaxM ?? 60.0,
    },
  };
}

export function createCityLightingStateForPreset(
  presetId: CityTimeOfDayPreset,
  qualityTier: CityQualityTier = 'default',
  lampMap?: Partial<HeightEncodedLampMapConfig>,
): CityLightingUniformState {
  const preset = SHINJUKU_2026_10_15_PRESETS[presetId];
  return {
    sunAltitudeDeg: preset.sunAltitudeDeg,
    sunDirection: new THREE.Vector3(
      preset.sunDirection[0],
      preset.sunDirection[1],
      preset.sunDirection[2],
    ).normalize(),
    skyTopColor: new THREE.Color(preset.skyTopHex),
    skyHorizonColor: new THREE.Color(preset.skyHorizonHex),
    windowEmissive: preset.windowEmissive,
    lampGroundGain: qualityTier === 'compat' ? 0.0 : preset.lampGroundGain,
    qualityTier,
    lampMap: {
      texture: qualityTier === 'compat' ? null : (lampMap?.texture ?? null),
      centerX: lampMap?.centerX ?? 0,
      centerZ: lampMap?.centerZ ?? 0,
      halfExtentM: lampMap?.halfExtentM ?? 128,
      heightMinM: lampMap?.heightMinM ?? 15.0,
      heightMaxM: lampMap?.heightMaxM ?? 60.0,
    },
  };
}

let cachedFallbackBlackTexture: THREE.DataTexture | null = null;

/**
 * Returns a shared 1x1 linear zero DataTexture (`THREE.NoColorSpace`) used as a safe
 * sampler binding when optional lamp RT or aerial roof maps are absent/404.
 */
export function getSharedZeroDataTexture(): THREE.DataTexture {
  if (!cachedFallbackBlackTexture) {
    const tex = new THREE.DataTexture(
      new Uint8Array([0, 0, 0, 0]),
      1,
      1,
      THREE.RGBAFormat,
      THREE.UnsignedByteType,
    );
    tex.colorSpace = THREE.NoColorSpace;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    tex.needsUpdate = true;
    cachedFallbackBlackTexture = tex;
  }
  return cachedFallbackBlackTexture;
}
