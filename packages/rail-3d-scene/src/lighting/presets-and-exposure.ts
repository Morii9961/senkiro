import * as THREE from 'three';

import type { LightingPresetId, QualityTier } from '../types.ts';
import type { SolarEphemerisResult } from './solar-ephemeris.ts';

export const EXPOSURE_MIN = 0.88;
export const EXPOSURE_MAX = 1.38;
export const CANOPY_EXPOSURE_TAU_SEC = 0.65;

export interface LightingLookbookParams {
  readonly presetHint: LightingPresetId;
  readonly sunLightColorHex: number;
  readonly sunLightIntensity: number;
  readonly directSunShadowActive: boolean;
  readonly hemiSkyColorHex: number;
  readonly hemiGroundColorHex: number;
  readonly hemiIntensity: number;
  readonly environmentIntensity: number;
  readonly skyTopColorHex: number;
  readonly skyHorizonColorHex: number;
  readonly skyWestGlowColorHex: number;
  readonly fogColorHex: number;
  readonly fogDensity: number;
  readonly windowEmissive: number;
  readonly lampGroundGain: number;
  readonly canopyEmissiveIntensity: number;
  /** Local cool-white fluorescent PointLight intensity (candela, decay=2) under station canopies. */
  readonly canopyFillLightIntensity: number;
  readonly headlightEmissive: number;
  readonly taillightEmissive: number;
  readonly baseExposure: number;
  readonly bloomThreshold: number;
  readonly bloomStrength: number;
}

export interface QualityTierProfile {
  readonly tier: QualityTier;
  readonly maxDpr: number;
  readonly shadowEnabled: boolean;
  readonly shadowMapSize: number;
  readonly shadowCoverageM: number;
  readonly pmremSize: number;
  readonly lamplightEnabled: boolean;
  readonly lamplightMapSize: number;
  readonly bloomEnabled: boolean;
  readonly maxAnisotropy: number;
  readonly roofHighResDistanceM: number;
}

export const QUALITY_PROFILES: Readonly<Record<QualityTier, QualityTierProfile>> = Object.freeze({
  compat: {
    tier: 'compat',
    maxDpr: 1.0,
    shadowEnabled: true,
    shadowMapSize: 1024,
    shadowCoverageM: 48,
    pmremSize: 64,
    lamplightEnabled: false,
    lamplightMapSize: 0,
    bloomEnabled: false,
    maxAnisotropy: 4,
    roofHighResDistanceM: 400,
  },
  default: {
    tier: 'default',
    maxDpr: 1.5,
    shadowEnabled: true,
    shadowMapSize: 2048,
    shadowCoverageM: 60,
    pmremSize: 128,
    lamplightEnabled: true,
    lamplightMapSize: 512,
    bloomEnabled: true,
    maxAnisotropy: 8,
    roofHighResDistanceM: 600,
  },
  high: {
    tier: 'high',
    maxDpr: 2.0,
    shadowEnabled: true,
    shadowMapSize: 2048,
    shadowCoverageM: 60,
    pmremSize: 256,
    lamplightEnabled: true,
    lamplightMapSize: 1024,
    bloomEnabled: true,
    maxAnisotropy: 8,
    roofHighResDistanceM: 900,
  },
});

/** Exact visual-lighting-camera-spec.md §2.2 lookbook keyframes indexed by solar altitude. */
interface AltitudeKeyframe {
  readonly altitudeDeg: number;
  readonly params: LightingLookbookParams;
}

export const LIGHTING_LOOKBOOK_PRESETS: Readonly<Record<LightingPresetId, LightingLookbookParams>> =
  Object.freeze({
    noon: {
      presetHint: 'noon',
      sunLightColorHex: 0xfff6ea,
      sunLightIntensity: 2.8,
      directSunShadowActive: true,
      hemiSkyColorHex: 0x8fc0f5,
      hemiGroundColorHex: 0x5a5650,
      hemiIntensity: 0.68,
      environmentIntensity: 0.95,
      skyTopColorHex: 0x235fa8,
      skyHorizonColorHex: 0xcfe0f0,
      skyWestGlowColorHex: 0xdfe9f5,
      fogColorHex: 0xcddceb,
      fogDensity: 0.00018,
      windowEmissive: 0.0,
      lampGroundGain: 0.0,
      canopyEmissiveIntensity: 0.35,
      canopyFillLightIntensity: 0.0,
      headlightEmissive: 0.6,
      taillightEmissive: 0.5,
      baseExposure: 1.0,
      bloomThreshold: 1.35,
      bloomStrength: 0.04,
    },
    sunset: {
      presetHint: 'sunset',
      sunLightColorHex: 0xff9642,
      sunLightIntensity: 2.35,
      directSunShadowActive: true,
      hemiSkyColorHex: 0x6b8cc9,
      hemiGroundColorHex: 0x3c333b,
      hemiIntensity: 0.58,
      environmentIntensity: 1.05,
      skyTopColorHex: 0x1c3d7a,
      skyHorizonColorHex: 0xf5924c,
      skyWestGlowColorHex: 0xffa65c,
      fogColorHex: 0xb58e82,
      fogDensity: 0.00028,
      windowEmissive: 0.18,
      lampGroundGain: 0.12,
      canopyEmissiveIntensity: 0.85,
      canopyFillLightIntensity: 14.0,
      headlightEmissive: 1.4,
      taillightEmissive: 1.2,
      baseExposure: 1.05,
      bloomThreshold: 1.15,
      bloomStrength: 0.1,
    },
    blue_hour: {
      presetHint: 'blue_hour',
      sunLightColorHex: 0x5a7ec8,
      sunLightIntensity: 0.15,
      directSunShadowActive: false,
      hemiSkyColorHex: 0x2e569e,
      hemiGroundColorHex: 0x1d2230,
      hemiIntensity: 0.78,
      environmentIntensity: 0.92,
      skyTopColorHex: 0x0b1e4a,
      skyHorizonColorHex: 0x4b587a,
      skyWestGlowColorHex: 0xa8624a,
      fogColorHex: 0x273e68,
      fogDensity: 0.00032,
      windowEmissive: 0.78,
      lampGroundGain: 0.72,
      canopyEmissiveIntensity: 1.45,
      canopyFillLightIntensity: 42.0,
      headlightEmissive: 2.1,
      taillightEmissive: 1.8,
      baseExposure: 1.12,
      bloomThreshold: 1.05,
      bloomStrength: 0.16,
    },
    night: {
      presetHint: 'night',
      sunLightColorHex: 0x3b588c,
      sunLightIntensity: 0.12,
      directSunShadowActive: false,
      hemiSkyColorHex: 0x162745,
      hemiGroundColorHex: 0x0e1118,
      hemiIntensity: 0.36,
      environmentIntensity: 0.48,
      skyTopColorHex: 0x050b18,
      skyHorizonColorHex: 0x14233c,
      skyWestGlowColorHex: 0x182946,
      fogColorHex: 0x101b2e,
      fogDensity: 0.00035,
      windowEmissive: 1.0,
      lampGroundGain: 1.0,
      canopyEmissiveIntensity: 1.75,
      canopyFillLightIntensity: 72.0,
      headlightEmissive: 2.5,
      taillightEmissive: 2.1,
      baseExposure: 1.18,
      bloomThreshold: 1.0,
      bloomStrength: 0.2,
    },
  });

const ALTITUDE_KEYFRAMES: readonly AltitudeKeyframe[] = [
  { altitudeDeg: -15.0, params: LIGHTING_LOOKBOOK_PRESETS.night },
  { altitudeDeg: -5.0, params: LIGHTING_LOOKBOOK_PRESETS.blue_hour },
  { altitudeDeg: 2.0, params: LIGHTING_LOOKBOOK_PRESETS.sunset },
  { altitudeDeg: 45.15, params: LIGHTING_LOOKBOOK_PRESETS.noon },
];

const colorA = new THREE.Color();
const colorB = new THREE.Color();
const colorOut = new THREE.Color();

function lerpColorHex(aHex: number, bHex: number, t: number): number {
  colorA.setHex(aHex);
  colorB.setHex(bHex);
  colorOut.copy(colorA).lerp(colorB, t);
  return colorOut.getHex();
}

function lerpNum(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Evaluate lighting parameters strictly from solar altitude (never fixed clock hours).
 * Guarantees exact lookbook parameter values at noon (+45.15°), sunset (+2°),
 * blue_hour (-5°), and night (<=-15°).
 */
export function evaluateLightingFromSolar(solar: SolarEphemerisResult): LightingLookbookParams {
  const alt = solar.altitudeDeg;
  const first = ALTITUDE_KEYFRAMES[0];
  const last = ALTITUDE_KEYFRAMES[ALTITUDE_KEYFRAMES.length - 1];
  if (!first || !last) {
    return LIGHTING_LOOKBOOK_PRESETS.noon;
  }

  if (alt <= first.altitudeDeg) {
    return first.params;
  }
  if (alt >= last.altitudeDeg) {
    return last.params;
  }

  let lo = first;
  let hi = last;
  for (let i = 0; i < ALTITUDE_KEYFRAMES.length - 1; i += 1) {
    const a = ALTITUDE_KEYFRAMES[i];
    const b = ALTITUDE_KEYFRAMES[i + 1];
    if (a && b && alt >= a.altitudeDeg && alt <= b.altitudeDeg) {
      lo = a;
      hi = b;
      break;
    }
  }

  const span = hi.altitudeDeg - lo.altitudeDeg;
  const t = span > 1e-6 ? Math.max(0, Math.min(1, (alt - lo.altitudeDeg) / span)) : 0;

  // Direct sun fades smoothly across [+1.5°, -1.5°] down to zenith urban/moon fill (<= 0.18).
  const directSunGate = smoothstep(-1.5, 1.5, alt);
  const rawIntensity = lerpNum(lo.params.sunLightIntensity, hi.params.sunLightIntensity, t);
  const sunLightIntensity =
    alt < 1.5 && alt > -1.5
      ? lerpNum(0.15, Math.max(0.15, rawIntensity), directSunGate)
      : rawIntensity;

  const presetHint: LightingPresetId =
    alt <= -10 ? 'night' : alt <= -1.5 ? 'blue_hour' : alt <= 12 ? 'sunset' : 'noon';

  return {
    presetHint,
    sunLightColorHex: lerpColorHex(lo.params.sunLightColorHex, hi.params.sunLightColorHex, t),
    sunLightIntensity,
    directSunShadowActive: alt > 0.0,
    hemiSkyColorHex: lerpColorHex(lo.params.hemiSkyColorHex, hi.params.hemiSkyColorHex, t),
    hemiGroundColorHex: lerpColorHex(lo.params.hemiGroundColorHex, hi.params.hemiGroundColorHex, t),
    hemiIntensity: lerpNum(lo.params.hemiIntensity, hi.params.hemiIntensity, t),
    environmentIntensity: lerpNum(
      lo.params.environmentIntensity,
      hi.params.environmentIntensity,
      t,
    ),
    skyTopColorHex: lerpColorHex(lo.params.skyTopColorHex, hi.params.skyTopColorHex, t),
    skyHorizonColorHex: lerpColorHex(lo.params.skyHorizonColorHex, hi.params.skyHorizonColorHex, t),
    skyWestGlowColorHex: lerpColorHex(
      lo.params.skyWestGlowColorHex,
      hi.params.skyWestGlowColorHex,
      t,
    ),
    fogColorHex: lerpColorHex(lo.params.fogColorHex, hi.params.fogColorHex, t),
    fogDensity: lerpNum(lo.params.fogDensity, hi.params.fogDensity, t),
    windowEmissive: lerpNum(lo.params.windowEmissive, hi.params.windowEmissive, t),
    lampGroundGain: lerpNum(lo.params.lampGroundGain, hi.params.lampGroundGain, t),
    canopyEmissiveIntensity: lerpNum(
      lo.params.canopyEmissiveIntensity,
      hi.params.canopyEmissiveIntensity,
      t,
    ),
    canopyFillLightIntensity: lerpNum(
      lo.params.canopyFillLightIntensity,
      hi.params.canopyFillLightIntensity,
      t,
    ),
    headlightEmissive: lerpNum(lo.params.headlightEmissive, hi.params.headlightEmissive, t),
    taillightEmissive: lerpNum(lo.params.taillightEmissive, hi.params.taillightEmissive, t),
    baseExposure: lerpNum(lo.params.baseExposure, hi.params.baseExposure, t),
    bloomThreshold: lerpNum(lo.params.bloomThreshold, hi.params.bloomThreshold, t),
    bloomStrength: lerpNum(lo.params.bloomStrength, hi.params.bloomStrength, t),
  };
}

export interface CanopyZone {
  readonly id: string;
  readonly startSM: number;
  readonly endSM: number;
  readonly rampM: number;
  readonly peakOcclusion: number;
}

/**
 * Spatial canopy/overpass probe zones along Shin-Okubo -> Shinjuku Track 14:
 * - Shin-Okubo platform canopy (partial)
 * - Shinjuku O-Guard bridge approach/underpass framing
 * - Shinjuku Track 14 platform roof canopy
 */
export const DEFAULT_SHINJUKU_CANOPY_ZONES: readonly CanopyZone[] = Object.freeze([
  { id: 'shin-okubo-canopy', startSM: 15, endSM: 110, rampM: 18, peakOcclusion: 0.65 },
  { id: 'shinjuku-o-guard', startSM: 815, endSM: 855, rampM: 12, peakOcclusion: 0.85 },
  { id: 'shinjuku-track14-canopy', startSM: 1055, endSM: 1265, rampM: 22, peakOcclusion: 1.0 },
]);

export function computeCanopyFactor(
  arcSM: number,
  zones: readonly CanopyZone[] = DEFAULT_SHINJUKU_CANOPY_ZONES,
): number {
  if (!Number.isFinite(arcSM)) {
    return 0;
  }
  let maxFactor = 0;
  for (const zone of zones) {
    const ramp = Math.max(1e-3, zone.rampM);
    if (arcSM < zone.startSM - ramp || arcSM > zone.endSM + ramp) {
      continue;
    }
    const enter = smoothstep(zone.startSM - ramp, zone.startSM, arcSM);
    const exit = 1 - smoothstep(zone.endSM, zone.endSM + ramp, arcSM);
    maxFactor = Math.max(maxFactor, enter * exit * zone.peakOcclusion);
  }
  return Math.max(0, Math.min(1, maxFactor));
}

export function clampExposure(exposure: number): number {
  if (!Number.isFinite(exposure)) {
    return 1.0;
  }
  return Math.max(EXPOSURE_MIN, Math.min(EXPOSURE_MAX, exposure));
}

export interface ExposureState {
  readonly canopyFactor: number;
  readonly targetExposure: number;
  readonly currentExposure: number;
  readonly cabinLightIntensity: number;
  readonly cabinInnerGlassEnvMapIntensity: number;
}

/**
 * Pure deterministic spatial-probe exposure smoother (no GPU readback auto-exposure jitter).
 * Strictly enforces toneMappingExposure ∈ [0.88, 1.38].
 */
export class ExposureController {
  private currentCanopy = 0;
  private currentExposure = 1.0;

  constructor(private readonly tauSec = CANOPY_EXPOSURE_TAU_SEC) {}

  reset(exposure = 1.0, canopyFactor = 0): void {
    this.currentCanopy = Math.max(0, Math.min(1, canopyFactor));
    this.currentExposure = clampExposure(exposure);
  }

  update(params: {
    readonly lighting: LightingLookbookParams;
    readonly solarAltitudeDeg: number;
    readonly rawCanopyFactor: number;
    readonly dtSec: number;
    readonly steadyState?: boolean;
  }): ExposureState {
    const targetCanopy = Math.max(0, Math.min(1, params.rawCanopyFactor));
    const dt = Math.max(0, params.dtSec);
    const alpha =
      params.steadyState || dt <= 0
        ? params.steadyState
          ? 1
          : 0
        : 1 - Math.exp(-dt / Math.max(1e-3, this.tauSec));

    this.currentCanopy += (targetCanopy - this.currentCanopy) * alpha;

    // Daytime/sunset canopy compensation up to +0.28; blue_hour/night converges to +0.08 (lit canopies).
    const daylightWeight = smoothstep(-2.0, 2.0, params.solarAltitudeDeg);
    const maxCanopyBoost = lerpNum(0.08, 0.28, daylightWeight);
    const targetExposure = clampExposure(
      params.lighting.baseExposure + this.currentCanopy * maxCanopyBoost,
    );

    this.currentExposure = clampExposure(
      this.currentExposure + (targetExposure - this.currentExposure) * alpha,
    );

    // Cabin interior/exterior balance (§2.4):
    // Noon keeps modest fill (wall linear ~0.18-0.32) so exterior landmarks stay crisp;
    // canopy or dusk/night raises neutral 4200K cabin strips and lowers inner glass reflection <= 0.12.
    const darkFactor = Math.max(1 - daylightWeight, this.currentCanopy);
    const cabinLightIntensity = lerpNum(0.42, 1.15, darkFactor);
    const cabinInnerGlassEnvMapIntensity = lerpNum(0.25, 0.12, darkFactor);

    return {
      canopyFactor: this.currentCanopy,
      targetExposure,
      currentExposure: this.currentExposure,
      cabinLightIntensity,
      cabinInnerGlassEnvMapIntensity,
    };
  }
}
