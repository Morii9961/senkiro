import type { CityPackConfig } from '@senkiro/city-3d-core';
import { HDRI_IDS, type HdriId, MissingRealWorldAssetError } from '@senkiro/world-3d-assets';
import * as THREE from 'three';

import type { GpuResourceRegistry } from '../gpu/lifecycle.ts';
import type { RealWorldPbrLibrary } from '../materials/strict-pbr-library.ts';
import {
  computeSolarEphemerisFromLocalTime,
  type LocalSolarTimeInput,
  type SolarEphemerisState,
} from './solar-ephemeris.ts';

/**
 * Zero-external-dependency GPU Physical Rayleigh + Mie Atmospheric Scattering Sky Dome,
 * Sun Disk, Physical Aerial Perspective Fog, and 3-Period Real Poly Haven `.hdr` PMREM Blender
 * (`P3.5-3D-V3-W1-S2` M2).
 *
 * - 100% city-agnostic: sun position is driven exclusively by `CityPackConfig.originLonLat` + 24h
 *   local time (`computeSolarEphemerisFromLocalTime`) or explicit `SolarEphemerisState`.
 * - Strictly requires all 3 real Poly Haven `.hdr` maps (`day_puresky`, `dusk_puresky`,
 *   `night_station`) from `RealWorldPbrLibrary`; zero procedural sky-sphere IBL fallback exists.
 */

export type RealHdriWeights = Readonly<Record<HdriId, number>>;

export interface AerialPerspectiveParams {
  /** Linear in-scattering horizon haze color coupled to solar altitude & azimuth. */
  readonly hazeColorLinear: readonly [number, number, number];
  /** Linear zenith sky color for upper-hemisphere aerial scattering. */
  readonly zenithColorLinear: readonly [number, number, number];
  /** Exponential optical extinction density (1/m). */
  readonly extinctionDensity: number;
  /** Mie forward-scattering anisotropy g (`0.68..0.86`). */
  readonly mieG: number;
  /** Sun-glow forward scatter intensity. */
  readonly sunInscatterGain: number;
  /** Direct sun light color in linear RGB. */
  readonly sunColorLinear: readonly [number, number, number];
  /** Direct sun directional illuminance scale. */
  readonly sunIntensity: number;
  /** Ambient IBL environment intensity scale. */
  readonly environmentIntensity: number;
}

function clamp01(x: number): number {
  return Math.max(0, Math.min(1, x));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpRgb(
  a: readonly [number, number, number],
  b: readonly [number, number, number],
  t: number,
): [number, number, number] {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}

/**
 * Computes normalized continuous blend weights across the 3 verified Poly Haven `.hdr` slots
 * (`day_puresky`, `dusk_puresky`, `night_station`) from solar altitude in degrees.
 * Guaranteed: each weight in `[0, 1]` and `day_puresky + dusk_puresky + night_station === 1.0`.
 */
export function computeRealHdriWeights(solarAltitudeDeg: number): RealHdriWeights {
  // Day peaks above +14°, dusk peaks around -1°..+6°, night takes over below -8°.
  const dayWeight = smoothstep(3, 18, solarAltitudeDeg);
  const nightWeight = 1 - smoothstep(-10, -1, solarAltitudeDeg);
  const duskWeight = Math.max(0, 1 - dayWeight - nightWeight);

  const sum = dayWeight + duskWeight + nightWeight;
  if (sum <= 1e-6) {
    return { day_puresky: 0, dusk_puresky: 1, night_station: 0 };
  }
  return {
    day_puresky: dayWeight / sum,
    dusk_puresky: duskWeight / sum,
    night_station: nightWeight / sum,
  };
}

/**
 * Computes physical aerial perspective & direct solar lighting parameters from solar altitude.
 */
export function evaluateAerialPerspectiveParams(
  solarAltitudeDeg: number,
  turbidity = 2.4,
): AerialPerspectiveParams {
  const weights = computeRealHdriWeights(solarAltitudeDeg);
  const day = weights.day_puresky;
  const dusk = weights.dusk_puresky;
  const night = weights.night_station;

  const dayHorizon: readonly [number, number, number] = [0.56, 0.71, 0.88];
  const duskHorizon: readonly [number, number, number] = [0.95, 0.44, 0.19];
  const nightHorizon: readonly [number, number, number] = [0.028, 0.036, 0.062];

  const dayZenith: readonly [number, number, number] = [0.11, 0.29, 0.68];
  const duskZenith: readonly [number, number, number] = [0.09, 0.14, 0.34];
  const nightZenith: readonly [number, number, number] = [0.008, 0.013, 0.028];

  const hazeColorLinear: [number, number, number] = [
    dayHorizon[0] * day + duskHorizon[0] * dusk + nightHorizon[0] * night,
    dayHorizon[1] * day + duskHorizon[1] * dusk + nightHorizon[1] * night,
    dayHorizon[2] * day + duskHorizon[2] * dusk + nightHorizon[2] * night,
  ];
  const zenithColorLinear: [number, number, number] = [
    dayZenith[0] * day + duskZenith[0] * dusk + nightZenith[0] * night,
    dayZenith[1] * day + duskZenith[1] * dusk + nightZenith[1] * night,
    dayZenith[2] * day + duskZenith[2] * dusk + nightZenith[2] * night,
  ];

  // Direct sun color shifts via Rayleigh optical air-mass reddening near horizon
  const sunWarmth = clamp01(1 - smoothstep(0, 22, solarAltitudeDeg));
  const sunColorLinear = lerpRgb([1.0, 0.96, 0.91], [1.0, 0.48, 0.18], sunWarmth);
  const aboveHorizon = smoothstep(-2.5, 4.5, solarAltitudeDeg);
  const highAltitudeFactor = smoothstep(0, 45, solarAltitudeDeg);
  const sunIntensity = aboveHorizon * lerp(0.85, 3.8, highAltitudeFactor);

  // Optical extinction density increases gently with turbidity and low sun angle
  const clampedTurbidity = Math.max(1.0, Math.min(8.0, turbidity));
  const extinctionDensity =
    0.00018 * clampedTurbidity * lerp(0.85, 1.35, dusk) * lerp(1.0, 0.72, night);

  const mieG = lerp(0.76, 0.84, dusk);
  const sunInscatterGain = aboveHorizon * lerp(0.65, 1.35, dusk);
  const environmentIntensity = 0.95 * day + 0.68 * dusk + 0.38 * night;

  return {
    hazeColorLinear,
    zenithColorLinear,
    extinctionDensity,
    mieG,
    sunInscatterGain,
    sunColorLinear,
    sunIntensity,
    environmentIntensity,
  };
}

export const PHYSICAL_ATMOSPHERE_VERTEX_SHADER = /* glsl */ `#version 300 es
precision highp float;

in vec3 position;
uniform mat4 modelMatrix;
uniform mat4 viewMatrix;
uniform mat4 projectionMatrix;

out vec3 vWorldDir;

void main() {
  vec4 worldPos = modelMatrix * vec4(position, 1.0);
  vWorldDir = normalize(position);
  gl_Position = projectionMatrix * viewMatrix * worldPos;
}
`;

/**
 * Zero-dependency GPU physical Rayleigh + Mie + Ozone single-scattering atmosphere sky dome
 * with limb-darkened solar disk and astronomical twilight transition. Outputs linear HDR radiance.
 */
export const PHYSICAL_ATMOSPHERE_FRAGMENT_SHADER = /* glsl */ `#version 300 es
precision highp float;

in vec3 vWorldDir;
out vec4 fragColor;

uniform vec3 uSunDirection;
uniform float uSunAltitudeDeg;
uniform float uTurbidity;
uniform float uRayleighScale;
uniform float uMieScale;
uniform float uMieG;
uniform vec3 uNightZenithColor;
uniform vec3 uNightHorizonColor;
uniform float uSunIntensity;

const float PI = 3.14159265359;
// Physical Earth sea-level Rayleigh scattering coefficients (m^-1 scaled to atmosphere thickness)
const vec3 BETA_RAYLEIGH = vec3(5.802e-3, 13.558e-3, 33.100e-3);
// Ozone absorption creates authentic cobalt twilight / Chappuis band
const vec3 BETA_OZONE = vec3(0.650e-3, 1.881e-3, 0.085e-3);
const float BETA_MIE_BASE = 3.996e-3;

float rayleighPhase(float cosTheta) {
  return (3.0 / (16.0 * PI)) * (1.0 + cosTheta * cosTheta);
}

float henyeyGreensteinPhase(float cosTheta, float g) {
  float g2 = g * g;
  float denom = max(1e-4, pow(1.0 + g2 - 2.0 * g * cosTheta, 1.5));
  return (1.0 / (4.0 * PI)) * ((1.0 - g2) / denom);
}

// Kasten-Young optical air mass approximation
float opticalAirMass(float cosZenith) {
  float zenithDeg = degrees(acos(clamp(cosZenith, -1.0, 1.0)));
  if (zenithDeg >= 92.0) {
    return 38.0;
  }
  float elev = max(0.25, 90.0 - zenithDeg);
  return 1.0 / (max(0.02, cosZenith) + 0.50572 * pow(elev + 6.07995, -1.6364));
}

void main() {
  vec3 viewDir = normalize(vWorldDir);
  vec3 sunDir = normalize(uSunDirection);
  float viewY = max(0.002, viewDir.y);
  float cosTheta = dot(viewDir, sunDir);

  float viewAirMass = opticalAirMass(viewY);
  float sunCosZenith = max(-0.08, sunDir.y);
  float sunAirMass = opticalAirMass(max(0.01, sunCosZenith));

  vec3 rayleighCoeff = BETA_RAYLEIGH * max(0.25, uRayleighScale);
  float mieCoeff = BETA_MIE_BASE * max(0.2, uMieScale) * max(1.0, uTurbidity * 0.45);

  vec3 tauSun = (rayleighCoeff + BETA_OZONE) * sunAirMass * 8.2 + vec3(mieCoeff) * sunAirMass * 2.2;
  vec3 tauView = (rayleighCoeff + BETA_OZONE) * viewAirMass * 4.8 + vec3(mieCoeff) * viewAirMass * 1.4;

  vec3 sunTransmittance = exp(-tauSun);
  vec3 viewTransmittance = exp(-tauView);

  float pR = rayleighPhase(cosTheta);
  float pM = henyeyGreensteinPhase(cosTheta, clamp(uMieG, 0.0, 0.96));

  vec3 inScatterR = rayleighCoeff * pR;
  vec3 inScatterM = vec3(mieCoeff) * pM;
  vec3 totalCoeff = max(vec3(1e-4), rayleighCoeff + vec3(mieCoeff));

  float twilightFactor = smoothstep(-11.0, 5.0, uSunAltitudeDeg);
  vec3 scatteredSky =
    ((inScatterR + inScatterM) / totalCoeff) *
    (vec3(1.0) - viewTransmittance) *
    sunTransmittance *
    (12.5 * twilightFactor);

  // Subtle multi-scattering twilight bounce along horizon
  float horizonGlow = pow(1.0 - clamp(viewDir.y, 0.0, 1.0), 4.0);
  vec3 multiScatter =
    mix(vec3(0.14, 0.24, 0.48), vec3(0.95, 0.42, 0.16), smoothstep(14.0, -2.0, uSunAltitudeDeg)) *
    horizonGlow *
    twilightFactor *
    0.42;

  // Limb-darkened physical solar disk (~0.53° angular diameter -> cos(0.265°) ~ 0.999989)
  float sunCosRadius = 0.99992;
  float sunDiskMask = smoothstep(sunCosRadius - 0.00018, sunCosRadius + 0.00004, cosTheta);
  float aboveHorizonMask = smoothstep(-0.015, 0.02, viewDir.y) * smoothstep(-1.2, 1.5, uSunAltitudeDeg);
  vec3 sunDisk = sunTransmittance * sunDiskMask * aboveHorizonMask * (18.0 * max(0.1, uSunIntensity));

  // Deep physical night dome blended smoothly below twilight
  float nightMix = 1.0 - smoothstep(-10.0, -1.0, uSunAltitudeDeg);
  vec3 nightSky = mix(uNightHorizonColor, uNightZenithColor, pow(clamp(viewDir.y, 0.0, 1.0), 0.55));

  vec3 finalRadiance = scatteredSky + multiScatter + sunDisk + nightSky * nightMix;
  // Below-horizon ground hemisphere smoothly fades into horizon haze
  if (viewDir.y < 0.0) {
    float belowFade = smoothstep(0.0, -0.25, viewDir.y);
    finalRadiance = mix(finalRadiance, uNightHorizonColor * nightMix + multiScatter * 0.4, belowFade);
  }

  fragColor = vec4(max(vec3(0.0), finalRadiance), 1.0);
}
`;

/**
 * Reusable GLSL ES 3.00 physical aerial perspective fog chunk for city buildings, terrain, and rail.
 */
export const AERIAL_PERSPECTIVE_GLSL_CHUNK = /* glsl */ `
uniform vec3 uAerialHazeColor;
uniform vec3 uAerialZenithColor;
uniform vec3 uAerialSunDir;
uniform float uAerialExtinctionDensity;
uniform float uAerialMieG;
uniform float uAerialSunInscatterGain;

vec3 applyPhysicalAerialPerspective(vec3 surfaceRadiance, vec3 worldPos, vec3 camPos) {
  vec3 toFrag = worldPos - camPos;
  float distM = length(toFrag);
  if (distM <= 1.0 || uAerialExtinctionDensity <= 1e-7) {
    return surfaceRadiance;
  }
  vec3 viewDir = toFrag / distM;
  // Scale height attenuation (~1.6 km aerosol layer)
  float avgHeightM = max(0.0, 0.5 * (camPos.y + worldPos.y));
  float heightDensity = exp(-avgHeightM / 1600.0);
  float opticalDepth = distM * uAerialExtinctionDensity * heightDensity;
  float transmittance = exp(-opticalDepth);

  float cosTheta = dot(viewDir, normalize(uAerialSunDir));
  float g = clamp(uAerialMieG, 0.0, 0.94);
  float mieLobe = (1.0 - g * g) / max(0.05, pow(1.0 + g * g - 2.0 * g * cosTheta, 1.5));
  float elevBlend = clamp(viewDir.y * 1.4 + 0.15, 0.0, 1.0);
  vec3 baseFog = mix(uAerialHazeColor, uAerialZenithColor, elevBlend * 0.65);
  vec3 inScatter = baseFog + uAerialHazeColor * (mieLobe * 0.06 * uAerialSunInscatterGain);

  return surfaceRadiance * transmittance + inScatter * (1.0 - transmittance);
}
`;

export interface PhysicalAtmosphereAndHdriRigOptions {
  /** Required strict real-photo PBR/HDRI library carrying all 3 verified Poly Haven `.hdr` maps. */
  readonly library: RealWorldPbrLibrary;
  readonly registry?: GpuResourceRegistry;
  /** Optional WebGLRenderer for GPU PMREMGenerator prefiltering; omitted in headless tests. */
  readonly renderer?: THREE.WebGLRenderer | null;
  readonly domeRadiusM?: number;
  readonly turbidity?: number;
}

export interface AtmosphereRigUpdateResult {
  readonly solar: SolarEphemerisState;
  readonly aerial: AerialPerspectiveParams;
  readonly hdriWeights: RealHdriWeights;
  readonly activePrimaryHdri: HdriId;
}

/**
 * Runtime controller coordinating the GPU Rayleigh + Mie sky dome, aerial perspective uniforms,
 * and smooth 3-period real Poly Haven `.hdr` PMREM environment blending.
 */
export class PhysicalAtmosphereAndHdriRig {
  readonly skyMesh: THREE.Mesh<THREE.SphereGeometry, THREE.RawShaderMaterial>;
  readonly sunLight: THREE.DirectionalLight;
  readonly skyUniforms: {
    uSunDirection: { value: THREE.Vector3 };
    uSunAltitudeDeg: { value: number };
    uTurbidity: { value: number };
    uRayleighScale: { value: number };
    uMieScale: { value: number };
    uMieG: { value: number };
    uNightZenithColor: { value: THREE.Color };
    uNightHorizonColor: { value: THREE.Color };
    uSunIntensity: { value: number };
  };
  readonly aerialUniforms: {
    uAerialHazeColor: { value: THREE.Color };
    uAerialZenithColor: { value: THREE.Color };
    uAerialSunDir: { value: THREE.Vector3 };
    uAerialExtinctionDensity: { value: number };
    uAerialMieG: { value: number };
    uAerialSunInscatterGain: { value: number };
  };

  private readonly library: RealWorldPbrLibrary;
  private readonly registry: GpuResourceRegistry | undefined;
  private readonly turbidity: number;
  private readonly pmremGenerator: THREE.PMREMGenerator | null = null;
  private readonly pmremTargets = new Map<HdriId, THREE.WebGLRenderTarget>();
  private lastWeights: RealHdriWeights = { day_puresky: 1, dusk_puresky: 0, night_station: 0 };
  private disposed = false;

  constructor(options: PhysicalAtmosphereAndHdriRigOptions) {
    this.library = options.library;
    this.registry = options.registry;
    this.turbidity = options.turbidity ?? 2.4;

    // Hard check: all 3 real Poly Haven HDRIs MUST be present (zero fallback)
    for (const id of HDRI_IDS) {
      const entry = this.library.hdris[id];
      if (!entry?.texture) {
        throw new MissingRealWorldAssetError(
          'MISSING',
          `hdri/${id}.hdr`,
          'PhysicalAtmosphereAndHdriRig requires all 3 verified Poly Haven HDRIs.',
        );
      }
    }

    this.skyUniforms = {
      uSunDirection: { value: new THREE.Vector3(0, 1, 0) },
      uSunAltitudeDeg: { value: 35 },
      uTurbidity: { value: this.turbidity },
      uRayleighScale: { value: 1.0 },
      uMieScale: { value: 1.0 },
      uMieG: { value: 0.78 },
      uNightZenithColor: { value: new THREE.Color(0.008, 0.013, 0.028) },
      uNightHorizonColor: { value: new THREE.Color(0.028, 0.036, 0.062) },
      uSunIntensity: { value: 3.2 },
    };

    this.aerialUniforms = {
      uAerialHazeColor: { value: new THREE.Color(0.56, 0.71, 0.88) },
      uAerialZenithColor: { value: new THREE.Color(0.11, 0.29, 0.68) },
      uAerialSunDir: { value: new THREE.Vector3(0, 1, 0) },
      uAerialExtinctionDensity: { value: 0.0004 },
      uAerialMieG: { value: 0.78 },
      uAerialSunInscatterGain: { value: 0.75 },
    };

    const domeGeo = new THREE.SphereGeometry(options.domeRadiusM ?? 18_000, 32, 20);
    const domeMat = new THREE.RawShaderMaterial({
      name: 'senk-physical-atmosphere-dome',
      vertexShader: PHYSICAL_ATMOSPHERE_VERTEX_SHADER,
      fragmentShader: PHYSICAL_ATMOSPHERE_FRAGMENT_SHADER,
      uniforms: this.skyUniforms,
      side: THREE.BackSide,
      depthWrite: false,
      depthTest: true,
    });
    this.registry?.trackGeometry(domeGeo);
    this.registry?.trackMaterial(domeMat);

    this.skyMesh = new THREE.Mesh(domeGeo, domeMat);
    this.skyMesh.name = 'senk-physical-atmosphere-mesh';
    this.skyMesh.frustumCulled = false;

    this.sunLight = new THREE.DirectionalLight(0xffffff, 3.0);
    this.sunLight.name = 'senk-solar-directional-light';

    if (options.renderer) {
      this.pmremGenerator = new THREE.PMREMGenerator(options.renderer);
      this.pmremGenerator.compileEquirectangularShader();
      this.registry?.trackDisposable(this.pmremGenerator);

      for (const id of HDRI_IDS) {
        const rt = this.pmremGenerator.fromEquirectangular(this.library.hdris[id].texture);
        this.pmremTargets.set(id, rt);
        this.registry?.trackRenderTarget(rt);
      }
    }
  }

  get currentHdriWeights(): RealHdriWeights {
    return this.lastWeights;
  }

  /** Returns the prefiltered PMREM texture for a specific HDRI slot (or raw HDRI if headless). */
  getEnvironmentTexture(id: HdriId): THREE.Texture {
    return this.pmremTargets.get(id)?.texture ?? this.library.hdris[id].texture;
  }

  /**
   * Updates atmosphere, aerial perspective, directional sun light, and 3-HDRI weights directly
   * from a `CityPackConfig` + 24-hour local time.
   */
  updateForCityPack(
    cityPack: Pick<CityPackConfig, 'originLonLat'>,
    localHour: number,
    options: Omit<LocalSolarTimeInput, 'originLonLat' | 'localHour'> = {},
  ): AtmosphereRigUpdateResult {
    const solar = computeSolarEphemerisFromLocalTime({
      originLonLat: cityPack.originLonLat,
      localHour,
      ...options,
    });
    return this.updateFromSolar(solar);
  }

  /**
   * Updates all atmosphere & HDRI blend uniforms from a computed `SolarEphemerisState`.
   */
  updateFromSolar(solar: SolarEphemerisState): AtmosphereRigUpdateResult {
    const aerial = evaluateAerialPerspectiveParams(solar.apparentAltitudeDeg, this.turbidity);
    const hdriWeights = computeRealHdriWeights(solar.apparentAltitudeDeg);
    this.lastWeights = hdriWeights;

    const [sx, sy, sz] = solar.sunDirectionScene;
    this.skyUniforms.uSunDirection.value.set(sx, sy, sz);
    this.skyUniforms.uSunAltitudeDeg.value = solar.apparentAltitudeDeg;
    this.skyUniforms.uMieG.value = aerial.mieG;
    this.skyUniforms.uSunIntensity.value = aerial.sunIntensity;

    this.aerialUniforms.uAerialHazeColor.value.setRGB(...aerial.hazeColorLinear);
    this.aerialUniforms.uAerialZenithColor.value.setRGB(...aerial.zenithColorLinear);
    this.aerialUniforms.uAerialSunDir.value.set(sx, sy, sz);
    this.aerialUniforms.uAerialExtinctionDensity.value = aerial.extinctionDensity;
    this.aerialUniforms.uAerialMieG.value = aerial.mieG;
    this.aerialUniforms.uAerialSunInscatterGain.value = aerial.sunInscatterGain;

    this.sunLight.position.set(sx * 400, sy * 400, sz * 400);
    this.sunLight.color.setRGB(...aerial.sunColorLinear);
    this.sunLight.intensity = aerial.sunIntensity;

    let activePrimaryHdri: HdriId = 'day_puresky';
    if (
      hdriWeights.night_station >= hdriWeights.day_puresky &&
      hdriWeights.night_station >= hdriWeights.dusk_puresky
    ) {
      activePrimaryHdri = 'night_station';
    } else if (hdriWeights.dusk_puresky >= hdriWeights.day_puresky) {
      activePrimaryHdri = 'dusk_puresky';
    }

    return {
      solar,
      aerial,
      hdriWeights,
      activePrimaryHdri,
    };
  }

  /**
   * Applies the dominant PMREM environment map and environment intensity to a Three.js `Scene`.
   */
  applyToScene(scene: THREE.Scene, result: AtmosphereRigUpdateResult): void {
    scene.environment = this.getEnvironmentTexture(result.activePrimaryHdri);
    scene.environmentIntensity = result.aerial.environmentIntensity;
  }

  dispose(): void {
    if (this.disposed) {
      return;
    }
    this.disposed = true;

    for (const rt of this.pmremTargets.values()) {
      if (this.registry) {
        this.registry.untrackAndDisposeRenderTarget(rt);
      } else {
        rt.dispose();
      }
    }
    this.pmremTargets.clear();

    if (this.pmremGenerator) {
      if (this.registry) {
        this.registry.untrackAndDispose(this.pmremGenerator);
      } else {
        this.pmremGenerator.dispose();
      }
    }

    if (this.registry) {
      this.registry.untrackAndDisposeGeometry(this.skyMesh.geometry);
      this.registry.untrackAndDisposeMaterial(this.skyMesh.material);
    } else {
      this.skyMesh.geometry.dispose();
      this.skyMesh.material.dispose();
    }
  }
}
