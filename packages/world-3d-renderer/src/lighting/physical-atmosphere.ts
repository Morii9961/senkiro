import type { CityPackConfig } from '@senkiro/city-3d-core';
import { HDRI_IDS, type HdriId, MissingRealWorldAssetError } from '@senkiro/world-3d-assets';
import * as THREE from 'three';

import type { GpuResourceRegistry } from '../gpu/lifecycle.ts';
import type { RealWorldPbrLibrary } from '../materials/strict-pbr-library.ts';
import { SKY_GRADIENT_GLSL_CHUNK, type SkyPalette, skyPaletteAt } from './sky-palette.ts';
import {
  computeSolarEphemerisFromLocalTime,
  type LocalSolarTimeInput,
  type SolarEphemerisState,
} from './solar-ephemeris.ts';

/**
 * Sky dome with sun disk, aerial perspective and 3-period real Poly Haven `.hdr` PMREM blending
 * (`P3.5-3D-V3-W1-S2` M2; sky colours from `sky-palette.ts` since `P3.5-3D-V3-W3`).
 *
 * - 100% city-agnostic: sun position is driven exclusively by `CityPackConfig.originLonLat` + 24h
 *   local time (`computeSolarEphemerisFromLocalTime`) or explicit `SolarEphemerisState`.
 * - Strictly requires all 3 real Poly Haven `.hdr` maps (`day_puresky`, `dusk_puresky`,
 *   `night_station`) from `RealWorldPbrLibrary`; zero procedural sky-sphere IBL fallback exists.
 */

export type RealHdriWeights = Readonly<Record<HdriId, number>>;

export interface AerialPerspectiveParams {
  /** Linear in-scattering haze: the horizon away from the sun. */
  readonly hazeColorLinear: readonly [number, number, number];
  /** Linear zenith sky color for upper-hemisphere aerial scattering. */
  readonly zenithColorLinear: readonly [number, number, number];
  /** The whole sky the haze belongs to. */
  readonly sky: SkyPalette;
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

  // Far buildings fade into the horizon behind them, so the haze is the horizon colour itself.
  const sky = skyPaletteAt(solarAltitudeDeg);

  // Direct sun color shifts via Rayleigh optical air-mass reddening near the
  // horizon; the last hour of sun is gold rather than white.
  const sunWarmth = clamp01(1 - smoothstep(0, 24, solarAltitudeDeg));
  const golden = smoothstep(14, 6, solarAltitudeDeg) * smoothstep(-1, 3, solarAltitudeDeg);
  const sunColorLinear = lerpRgb(
    lerpRgb([1.0, 0.93, 0.82], [1.0, 0.48, 0.18], sunWarmth),
    [1, 0.5, 0.19],
    0.6 * golden,
  );
  const aboveHorizon = smoothstep(-2.5, 4.5, solarAltitudeDeg);
  const highAltitudeFactor = smoothstep(0, 45, solarAltitudeDeg);
  const sunIntensity = aboveHorizon * lerp(0.85, 3.8, highAltitudeFactor) * (1 + 0.9 * golden);

  // Tuned for the several kilometres one sees across a clear city, not for tens of them.
  const clampedTurbidity = Math.max(1.0, Math.min(8.0, turbidity));
  const extinctionDensity =
    0.000076 * clampedTurbidity * lerp(0.55, 0.62, dusk) * lerp(1.0, 0.72, night);

  const mieG = lerp(0.76, 0.84, dusk);
  const sunInscatterGain = aboveHorizon * lerp(0.4, 0.55, dusk);
  const environmentIntensity = 0.95 * day + 0.68 * dusk + 0.38 * night;

  return {
    hazeColorLinear: sky.horizon,
    zenithColorLinear: sky.zenith,
    sky,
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
 * Sky dome: the palette gradient, a Mie halo and a limb-darkened solar disk. Below the horizon it
 * shows the haze the far city fades into, not a dark void. Outputs linear HDR radiance.
 */
export const PHYSICAL_ATMOSPHERE_FRAGMENT_SHADER = /* glsl */ `#version 300 es
precision highp float;

in vec3 vWorldDir;
out vec4 fragColor;

uniform vec3 uSunDirection;
uniform float uSunAltitudeDeg;
uniform float uMieG;
uniform vec3 uSunColor;
uniform float uSunIntensity;

const float PI = 3.14159265359;
${SKY_GRADIENT_GLSL_CHUNK}

float henyeyGreensteinPhase(float cosTheta, float g) {
  float g2 = g * g;
  float denom = max(1e-4, pow(1.0 + g2 - 2.0 * g * cosTheta, 1.5));
  return (1.0 / (4.0 * PI)) * ((1.0 - g2) / denom);
}

void main() {
  vec3 viewDir = normalize(vWorldDir);
  vec3 sunDir = normalize(uSunDirection);
  float cosTheta = dot(viewDir, sunDir);
  vec3 sky = senkSkyGradient(viewDir, sunDir);
  // A clear sky is darkest at a right angle to the sun.
  sky *= 0.9 + 0.1 * cosTheta * cosTheta;

  float up = smoothstep(-0.015, 0.02, viewDir.y);
  float sunUp = smoothstep(-1.2, 1.5, uSunAltitudeDeg);
  float halo = henyeyGreensteinPhase(cosTheta, clamp(uMieG, 0.0, 0.96));
  sky += uSunColor * (halo * 0.16 * uSunIntensity * up * smoothstep(-4.0, 4.0, uSunAltitudeDeg));

  // Solar disk of 0.53 degrees with a darker limb.
  float disk = smoothstep(0.99974, 0.99996, cosTheta);
  sky += uSunColor * (disk * up * sunUp * 18.0 * max(0.1, uSunIntensity));

  vec3 ground = senkSkyHorizon(viewDir, sunDir) * mix(1.0, 0.55, smoothstep(0.0, -0.5, viewDir.y));
  sky = mix(ground, sky, smoothstep(-0.04, 0.01, viewDir.y));
  fragColor = vec4(max(vec3(0.0), sky), 1.0);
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
${SKY_GRADIENT_GLSL_CHUNK}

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
  vec3 sunDir = normalize(uAerialSunDir);
  // The sun lights the air right in front of us. Once it is down the glow belongs to the far
  // horizon only, and the air over the next few blocks has the colour of the sky.
  float glowShare = max(smoothstep(0.08, 0.7, 1.0 - transmittance), 1.6 * uAerialSunInscatterGain);
  vec3 horizon = mix(uSkyHorizon, senkSkyHorizon(viewDir, sunDir), min(1.0, glowShare));
  vec3 baseFog = mix(
    horizon, uAerialZenithColor, clamp(viewDir.y * 1.4, 0.0, 1.0) * 0.5);
  vec3 inScatter = baseFog * (1.0 + mieLobe * 0.05 * uAerialSunInscatterGain);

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

export interface SkyGradientUniforms {
  [uniform: string]: THREE.IUniform;
  uSkyZenith: { value: THREE.Color };
  uSkyHorizon: { value: THREE.Color };
  uSkyGlow: { value: THREE.Color };
  uSkyShape: { value: THREE.Vector3 };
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
    [uniform: string]: THREE.IUniform;
    uSunDirection: { value: THREE.Vector3 };
    uSunAltitudeDeg: { value: number };
    uMieG: { value: number };
    uSunColor: { value: THREE.Color };
    uSunIntensity: { value: number };
  } & SkyGradientUniforms;
  readonly aerialUniforms: {
    uAerialHazeColor: { value: THREE.Color };
    uAerialZenithColor: { value: THREE.Color };
    uAerialSunDir: { value: THREE.Vector3 };
    uAerialExtinctionDensity: { value: number };
    uAerialMieG: { value: number };
    uAerialSunInscatterGain: { value: number };
  } & SkyGradientUniforms;
  /** Shared by the dome, the haze and whatever mirrors the sky. */
  readonly skyGradient: SkyGradientUniforms = {
    uSkyZenith: { value: new THREE.Color() },
    uSkyHorizon: { value: new THREE.Color() },
    uSkyGlow: { value: new THREE.Color() },
    uSkyShape: { value: new THREE.Vector3() },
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
      uMieG: { value: 0.78 },
      uSunColor: { value: new THREE.Color(1, 0.93, 0.82) },
      uSunIntensity: { value: 3.2 },
      ...this.skyGradient,
    };

    this.aerialUniforms = {
      uAerialHazeColor: { value: new THREE.Color(0.56, 0.71, 0.88) },
      uAerialZenithColor: { value: new THREE.Color(0.11, 0.29, 0.68) },
      uAerialSunDir: { value: new THREE.Vector3(0, 1, 0) },
      uAerialExtinctionDensity: { value: 0.0004 },
      uAerialMieG: { value: 0.78 },
      uAerialSunInscatterGain: { value: 0.4 },
      ...this.skyGradient,
    };

    const domeGeo = new THREE.SphereGeometry(options.domeRadiusM ?? 18_000, 32, 20);
    // three writes its own defines first, so the version line has to come from `glslVersion`.
    const withoutVersion = (source: string) => source.replace(/^\s*#version 300 es\s*/, '');
    const domeMat = new THREE.RawShaderMaterial({
      name: 'senk-physical-atmosphere-dome',
      glslVersion: THREE.GLSL3,
      vertexShader: withoutVersion(PHYSICAL_ATMOSPHERE_VERTEX_SHADER),
      fragmentShader: withoutVersion(PHYSICAL_ATMOSPHERE_FRAGMENT_SHADER),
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
    this.skyUniforms.uSunColor.value.setRGB(...aerial.sunColorLinear);
    this.skyGradient.uSkyZenith.value.setRGB(...aerial.sky.zenith);
    this.skyGradient.uSkyHorizon.value.setRGB(...aerial.sky.horizon);
    this.skyGradient.uSkyGlow.value.setRGB(...aerial.sky.glow);
    this.skyGradient.uSkyShape.value.set(
      aerial.sky.glowAmount,
      aerial.sky.glowFalloff,
      aerial.sky.riseFalloff,
    );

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
