import type { LocalMetricPosition } from '@senkiro/contracts';
import * as THREE from 'three';

import type { GpuResourceRegistry } from '../gpu/lifecycle.ts';
import type { LightingPresetId, QualityTier } from '../types.ts';
import { HeightEncodedLamplightMap, type StreetLampSource } from './lamplight-map.ts';
import {
  type CanopyZone,
  computeCanopyFactor,
  DEFAULT_SHINJUKU_CANOPY_ZONES,
  ExposureController,
  type ExposureState,
  evaluateLightingFromSolar,
  type LightingLookbookParams,
  QUALITY_PROFILES,
  type QualityTierProfile,
} from './presets-and-exposure.ts';
import {
  computePresetSolarEphemeris,
  computeSolarEphemeris,
  type SolarEphemerisResult,
  type SolarObserver,
} from './solar-ephemeris.ts';

const SKY_VERTEX_SHADER = /* glsl */ `
varying vec3 vWorldDir;
void main() {
  vec4 worldPos = modelMatrix * vec4(position, 1.0);
  vWorldDir = normalize(position);
  gl_Position = projectionMatrix * viewMatrix * worldPos;
}
`;

const SKY_FRAGMENT_SHADER = /* glsl */ `
uniform vec3 uSunDir;
uniform vec3 uSkyTop;
uniform vec3 uSkyHorizon;
uniform vec3 uSkyWestGlow;
uniform float uSunDiscIntensity;
varying vec3 vWorldDir;

void main() {
  vec3 dir = normalize(vWorldDir);
  float h = clamp(dir.y, 0.0, 1.0);
  vec3 base = mix(uSkyHorizon, uSkyTop, pow(h, 0.52));

  // Directional sunset/blue-hour western horizon glow aligned with uSunDir
  vec3 sunHoriz = normalize(vec3(uSunDir.x, 0.0001, uSunDir.z));
  float westAlign = max(dot(normalize(vec3(dir.x, 0.0001, dir.z)), sunHoriz), 0.0);
  float horizonBand = exp(-abs(dir.y) * 6.5);
  base = mix(base, uSkyWestGlow, pow(westAlign, 2.5) * horizonBand * 0.55);

  // Physical solar disc + Mie halo strictly driven by the same uSunDir as sunLight
  float sunCos = max(dot(dir, normalize(uSunDir)), 0.0);
  float mie = pow(sunCos, 24.0) * 0.35 * uSunDiscIntensity;
  float disc = smoothstep(0.9994, 0.99985, sunCos) * 2.2 * uSunDiscIntensity;
  vec3 color = base + vec3(1.0, 0.9, 0.72) * (mie + disc);

  gl_FragColor = vec4(color, 1.0);
}
`;

const ZENITH_URBAN_FILL_DIR: LocalMetricPosition = Object.freeze({
  // Elevation ~48° (>= 35° requirement), gently tilted from West-South urban glow
  x: -0.42,
  y: 0.743,
  z: 0.521,
});
const ZENITH_URBAN_FILL_VEC = new THREE.Vector3(
  ZENITH_URBAN_FILL_DIR.x,
  ZENITH_URBAN_FILL_DIR.y,
  ZENITH_URBAN_FILL_DIR.z,
).normalize();

const EMPTY_CANOPY_FILL_STATE: CanopyFillLightState = Object.freeze({
  activeCount: 0,
  totalIntensity: 0,
  peakIntensity: 0,
  positions: Object.freeze([]),
});

export interface LightingRigOptions {
  readonly qualityTier?: QualityTier;
  readonly observer?: SolarObserver;
  readonly canopyZones?: readonly CanopyZone[];
  readonly pmremAltitudeStepDeg?: number;
  readonly staticShadowSunStepDeg?: number;
}

export const STATION_CANOPY_FLUORESCENT_HEX = 0xebf3ff;
export const STATION_CANOPY_FILL_LIGHT_COUNT = 4;
export const STATION_CANOPY_FILL_DISTANCE_M = 46;
export const STATION_CANOPY_FIXTURE_OFFSET_Y_M = 3.15;

export interface CanopyFillLightState {
  readonly activeCount: number;
  readonly totalIntensity: number;
  readonly peakIntensity: number;
  readonly positions: readonly LocalMetricPosition[];
}

export interface LightingUpdateResult {
  readonly solar: SolarEphemerisResult;
  readonly params: LightingLookbookParams;
  readonly exposure: ExposureState;
  readonly canopyFill: CanopyFillLightState;
  readonly pmremRebuilt: boolean;
  readonly staticShadowRefreshed: boolean;
  readonly lamplightUpdated: boolean;
}

/**
 * Enforce linear PBR color-space rules on any Three.js material (visual-lighting-camera-spec §1.1):
 * - Color maps (map, emissiveMap) => SRGBColorSpace
 * - Data maps (normalMap, roughnessMap, metalnessMap, aoMap) => NoColorSpace
 */
export function enforceLinearPbrMaterial(material: THREE.Material, maxAnisotropy: number): void {
  const mat = material as unknown as Record<string, THREE.Texture | null | undefined>;
  const srgbKeys = ['map', 'emissiveMap'] as const;
  const linearKeys = ['normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'bumpMap'] as const;

  const targetAnisotropy = Math.max(1, Math.floor(maxAnisotropy));
  for (const key of srgbKeys) {
    const tex = mat[key];
    if (tex && 'isTexture' in tex) {
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = targetAnisotropy;
    }
  }
  for (const key of linearKeys) {
    const tex = mat[key];
    if (tex && 'isTexture' in tex) {
      tex.colorSpace = THREE.NoColorSpace;
      tex.anisotropy = targetAnisotropy;
    }
  }
}

export function configureLinearWebGLRenderer(
  renderer: Pick<
    THREE.WebGLRenderer,
    'outputColorSpace' | 'toneMapping' | 'toneMappingExposure' | 'shadowMap'
  >,
  exposure = 1.0,
): void {
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.AgXToneMapping;
  renderer.toneMappingExposure = exposure;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
}

export class SceneLightingRig {
  readonly root = new THREE.Group();
  readonly sunLight: THREE.DirectionalLight;
  readonly hemiLight: THREE.HemisphereLight;
  /** Low-overhead non-shadow cool-white fluorescent fill pool under station canopies (0 extra draw calls). */
  readonly canopyFillLights: readonly THREE.PointLight[];
  readonly skyMesh: THREE.Mesh;
  readonly skyMaterial: THREE.ShaderMaterial;
  readonly fog: THREE.FogExp2;
  readonly lamplightMap: HeightEncodedLamplightMap;
  readonly exposureController = new ExposureController();

  private qualityProfile: QualityTierProfile;
  private readonly observer: SolarObserver | undefined;
  private readonly canopyZones: readonly CanopyZone[];
  private readonly pmremAltitudeStepDeg: number;
  private readonly staticShadowSunStepDeg: number;
  private canopyFillAnchors: LocalMetricPosition[] = [];
  private lastCanopyFillState: CanopyFillLightState = EMPTY_CANOPY_FILL_STATE;
  private readonly topCanopyAnchors: Array<LocalMetricPosition | null> = new Array(
    STATION_CANOPY_FILL_LIGHT_COUNT,
  ).fill(null);
  private readonly topCanopyDists = new Float64Array(STATION_CANOPY_FILL_LIGHT_COUNT);
  private readonly tmpSunDir = new THREE.Vector3();
  private lastAppliedSolar: SolarEphemerisResult | null = null;
  private lastAppliedParams: LightingLookbookParams | null = null;
  private lastAppliedQualityTier: QualityTier | null = null;

  private currentSolar: SolarEphemerisResult;
  private currentParams: LightingLookbookParams;
  private lastPmremAltitudeDeg = Number.NaN;
  private lastShadowSunDir = new THREE.Vector3(0, 1, 0);
  private pmremBuildCount = 0;
  private staticShadowRefreshCount = 0;
  private pmremGenerator: THREE.PMREMGenerator | null = null;
  private pmremTarget: THREE.WebGLRenderTarget | null = null;
  private pmremSunDirection = new THREE.Vector3();

  constructor(
    private readonly scene: THREE.Scene,
    private readonly registry: GpuResourceRegistry,
    options: LightingRigOptions = {},
  ) {
    this.root.name = 'senkiro_lighting_rig';
    this.qualityProfile = QUALITY_PROFILES[options.qualityTier ?? 'default'];
    this.observer = options.observer;
    this.canopyZones = options.canopyZones ?? DEFAULT_SHINJUKU_CANOPY_ZONES;
    this.pmremAltitudeStepDeg = options.pmremAltitudeStepDeg ?? 2.0;
    this.staticShadowSunStepDeg = options.staticShadowSunStepDeg ?? 2.0;

    this.currentSolar = computePresetSolarEphemeris('noon', this.observer);
    this.currentParams = evaluateLightingFromSolar(this.currentSolar);

    this.sunLight = new THREE.DirectionalLight(
      this.currentParams.sunLightColorHex,
      this.currentParams.sunLightIntensity,
    );
    this.sunLight.name = 'senkiro_sun_light';
    this.sunLight.castShadow = this.qualityProfile.shadowEnabled;
    this.configureShadowFrustum();
    this.root.add(this.sunLight);
    this.root.add(this.sunLight.target);

    this.hemiLight = new THREE.HemisphereLight(
      this.currentParams.hemiSkyColorHex,
      this.currentParams.hemiGroundColorHex,
      this.currentParams.hemiIntensity,
    );
    this.hemiLight.name = 'senkiro_hemi_light';
    this.root.add(this.hemiLight);

    const fillPool: THREE.PointLight[] = [];
    for (let i = 0; i < STATION_CANOPY_FILL_LIGHT_COUNT; i += 1) {
      const light = new THREE.PointLight(
        STATION_CANOPY_FLUORESCENT_HEX,
        0,
        STATION_CANOPY_FILL_DISTANCE_M,
        2,
      );
      light.name = `senkiro_canopy_fill_${i}`;
      light.castShadow = false;
      this.root.add(light);
      fillPool.push(light);
    }
    this.canopyFillLights = fillPool;

    const skyGeo = this.registry.trackGeometry(new THREE.SphereGeometry(2800, 32, 16));
    this.skyMaterial = this.registry.trackMaterial(
      new THREE.ShaderMaterial({
        vertexShader: SKY_VERTEX_SHADER,
        fragmentShader: SKY_FRAGMENT_SHADER,
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: {
          uSunDir: { value: new THREE.Vector3() },
          uSkyTop: { value: new THREE.Color(this.currentParams.skyTopColorHex) },
          uSkyHorizon: { value: new THREE.Color(this.currentParams.skyHorizonColorHex) },
          uSkyWestGlow: { value: new THREE.Color(this.currentParams.skyWestGlowColorHex) },
          uSunDiscIntensity: { value: 1.0 },
        },
      }),
    );
    this.skyMesh = new THREE.Mesh(skyGeo, this.skyMaterial);
    this.skyMesh.name = 'senkiro_sky_dome';
    this.skyMesh.frustumCulled = false;
    this.skyMesh.renderOrder = -100;
    this.root.add(this.skyMesh);

    this.fog = new THREE.FogExp2(this.currentParams.fogColorHex, this.currentParams.fogDensity);
    this.scene.fog = this.fog;
    this.scene.add(this.root);

    this.lamplightMap = new HeightEncodedLamplightMap(
      {
        resolution: this.qualityProfile.lamplightEnabled ? this.qualityProfile.lamplightMapSize : 0,
        coverageM: 256,
        updateThresholdM: 8,
      },
      this.registry,
    );

    this.applySolarAndParams(this.currentSolar, this.currentParams, { x: 0, y: 38, z: 0 }, true);
  }

  get qualityTier(): QualityTier {
    return this.qualityProfile.tier;
  }

  get profile(): QualityTierProfile {
    return this.qualityProfile;
  }

  get solar(): SolarEphemerisResult {
    return this.currentSolar;
  }

  get params(): LightingLookbookParams {
    return this.currentParams;
  }

  get pmremRebuildCount(): number {
    return this.pmremBuildCount;
  }

  get staticShadowRefreshes(): number {
    return this.staticShadowRefreshCount;
  }

  /** Returns the unified sun direction vector used by Sky, SunLight (day), and PMREM. */
  getSkySunDirection(): THREE.Vector3 {
    const uniform = this.skyMaterial.uniforms.uSunDir as { value: THREE.Vector3 };
    return uniform.value.clone();
  }

  getPmremSunDirection(): THREE.Vector3 {
    return this.pmremSunDirection.clone();
  }

  getActiveDirectionalLightDirection(): THREE.Vector3 {
    return new THREE.Vector3()
      .subVectors(this.sunLight.position, this.sunLight.target.position)
      .normalize();
  }

  getCanopyFillLightState(): CanopyFillLightState {
    return this.lastCanopyFillState;
  }

  /**
   * Register world-space fluorescent fixture anchor positions underneath station canopies
   * (Shin-Okubo Track 2 & Shinjuku Track 14). The 4-light non-shadow pool binds dynamically
   * to the nearest anchors each frame with zero shader recompiles and zero extra draw calls.
   */
  setCanopyFillAnchors(anchors: readonly LocalMetricPosition[]): void {
    this.canopyFillAnchors = anchors.map((a) => ({ x: a.x, y: a.y, z: a.z }));
  }

  private updateCanopyFillLights(
    focus: LocalMetricPosition,
    baseIntensity: number,
  ): CanopyFillLightState {
    const tierScale = this.qualityProfile.tier === 'compat' ? 0.85 : 1.0;
    const targetIntensity = Math.max(0, baseIntensity * tierScale);

    if (targetIntensity <= 0.01 || this.canopyFillAnchors.length === 0) {
      if (this.lastCanopyFillState.activeCount > 0) {
        for (const light of this.canopyFillLights) {
          light.intensity = 0;
        }
      }
      this.lastCanopyFillState = EMPTY_CANOPY_FILL_STATE;
      return this.lastCanopyFillState;
    }

    const kMax = this.canopyFillLights.length;
    const topAnchors = this.topCanopyAnchors;
    const topDists = this.topCanopyDists;
    for (let i = 0; i < kMax; i += 1) {
      topAnchors[i] = null;
      topDists[i] = Number.POSITIVE_INFINITY;
    }

    for (let a = 0; a < this.canopyFillAnchors.length; a += 1) {
      const anchor = this.canopyFillAnchors[a] as LocalMetricPosition;
      const dist = Math.hypot(anchor.x - focus.x, anchor.z - focus.z);
      if (dist > 160 || dist >= (topDists[kMax - 1] as number)) {
        continue;
      }
      let insertAt = kMax - 1;
      while (insertAt > 0 && dist < (topDists[insertAt - 1] as number)) {
        topDists[insertAt] = topDists[insertAt - 1] as number;
        topAnchors[insertAt] = topAnchors[insertAt - 1] ?? null;
        insertAt -= 1;
      }
      topDists[insertAt] = dist;
      topAnchors[insertAt] = anchor;
    }

    let activeCount = 0;
    let totalIntensity = 0;
    let peakIntensity = 0;
    const positions: LocalMetricPosition[] = [];

    for (let i = 0; i < kMax; i += 1) {
      const light = this.canopyFillLights[i];
      const anchor = topAnchors[i];
      const dist = topDists[i] as number;
      if (!light) {
        continue;
      }
      if (!anchor || dist > 160) {
        light.intensity = 0;
        continue;
      }
      // Smooth fade between 110 m and 160 m from train/camera focus
      const fade = dist <= 110 ? 1 : Math.max(0, 1 - (dist - 110) / 50);
      const intensity = targetIntensity * fade;
      light.position.set(anchor.x, anchor.y, anchor.z);
      light.updateMatrix();
      light.matrixWorld.copy(light.matrix);
      light.intensity = intensity;
      if (intensity > 0.01) {
        activeCount += 1;
        totalIntensity += intensity;
        if (intensity > peakIntensity) {
          peakIntensity = intensity;
        }
        positions.push(anchor);
      }
    }

    this.lastCanopyFillState =
      activeCount === 0
        ? EMPTY_CANOPY_FILL_STATE
        : {
            activeCount,
            totalIntensity,
            peakIntensity,
            positions,
          };
    return this.lastCanopyFillState;
  }

  setQualityTier(tier: QualityTier): void {
    if (this.qualityProfile.tier === tier) {
      return;
    }
    this.qualityProfile = QUALITY_PROFILES[tier];
    this.configureShadowFrustum();
    this.lamplightMap.resize(
      this.qualityProfile.lamplightEnabled ? this.qualityProfile.lamplightMapSize : 0,
    );
    // Force PMREM bucket refresh on tier change
    this.lastPmremAltitudeDeg = Number.NaN;
  }

  private configureShadowFrustum(): void {
    const half = this.qualityProfile.shadowCoverageM * 0.5;
    this.sunLight.shadow.mapSize.set(
      this.qualityProfile.shadowMapSize,
      this.qualityProfile.shadowMapSize,
    );
    this.sunLight.shadow.camera.left = -half;
    this.sunLight.shadow.camera.right = half;
    this.sunLight.shadow.camera.top = half;
    this.sunLight.shadow.camera.bottom = -half;
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 220;
    this.sunLight.shadow.bias = -0.0004;
    this.sunLight.shadow.normalBias = 0.03;
    this.sunLight.shadow.camera.updateProjectionMatrix();
  }

  setPreset(preset: LightingPresetId): void {
    this.currentSolar = computePresetSolarEphemeris(preset, this.observer);
    this.currentParams = evaluateLightingFromSolar(this.currentSolar);
    // Force PMREM refresh on explicit preset change
    this.lastPmremAltitudeDeg = Number.NaN;
  }

  setSolarTime(dateOrIso: Date | string): void {
    this.currentSolar = computeSolarEphemeris(dateOrIso, this.observer);
    this.currentParams = evaluateLightingFromSolar(this.currentSolar);
  }

  update(options: {
    readonly focusPosition: LocalMetricPosition;
    readonly arcSM: number;
    readonly dtSec: number;
    readonly lamps?: readonly StreetLampSource[];
    readonly renderer?: THREE.WebGLRenderer | null;
    readonly steadyState?: boolean;
    readonly forceLamplight?: boolean;
  }): LightingUpdateResult {
    const { pmremRebuilt, staticShadowRefreshed } = this.applySolarAndParams(
      this.currentSolar,
      this.currentParams,
      options.focusPosition,
      false,
      options.renderer ?? null,
    );

    const rawCanopyFactor = computeCanopyFactor(options.arcSM, this.canopyZones);
    const exposure = this.exposureController.update({
      lighting: this.currentParams,
      solarAltitudeDeg: this.currentSolar.altitudeDeg,
      rawCanopyFactor,
      dtSec: options.dtSec,
      ...(options.steadyState !== undefined ? { steadyState: options.steadyState } : {}),
    });

    if (options.renderer) {
      options.renderer.toneMappingExposure = exposure.currentExposure;
    }

    const lamplightUpdated = this.lamplightMap.updateForCenter(
      options.focusPosition,
      options.lamps ?? [],
      options.forceLamplight === true,
    );

    const canopyFill = this.updateCanopyFillLights(
      options.focusPosition,
      this.currentParams.canopyFillLightIntensity,
    );

    return {
      solar: this.currentSolar,
      params: this.currentParams,
      exposure,
      canopyFill,
      pmremRebuilt,
      staticShadowRefreshed,
      lamplightUpdated,
    };
  }

  private applySolarAndParams(
    solar: SolarEphemerisResult,
    params: LightingLookbookParams,
    focus: LocalMetricPosition,
    initial: boolean,
    renderer: THREE.WebGLRenderer | null = null,
  ): { readonly pmremRebuilt: boolean; readonly staticShadowRefreshed: boolean } {
    const sunDir = this.tmpSunDir
      .set(solar.sunDirection.x, solar.sunDirection.y, solar.sunDirection.z)
      .normalize();

    const paramsChanged =
      initial ||
      solar !== this.lastAppliedSolar ||
      params !== this.lastAppliedParams ||
      this.qualityProfile.tier !== this.lastAppliedQualityTier;

    this.skyMesh.position.set(focus.x, focus.y, focus.z);
    this.skyMesh.updateMatrix();
    this.skyMesh.matrixWorld.copy(this.skyMesh.matrix);

    // Directional sun light: daytime uses exact same sunDir; below horizon uses elevated cool fill (no upward shadow!)
    const lightDir = params.directSunShadowActive ? sunDir : ZENITH_URBAN_FILL_VEC;

    const lightDistance = 110;
    this.sunLight.target.position.set(focus.x, focus.y, focus.z);
    this.sunLight.position.set(
      focus.x + lightDir.x * lightDistance,
      focus.y + lightDir.y * lightDistance,
      focus.z + lightDir.z * lightDistance,
    );
    this.sunLight.updateMatrix();
    this.sunLight.matrixWorld.copy(this.sunLight.matrix);
    this.sunLight.target.updateMatrix();
    this.sunLight.target.matrixWorld.copy(this.sunLight.target.matrix);

    if (paramsChanged) {
      this.lastAppliedSolar = solar;
      this.lastAppliedParams = params;
      this.lastAppliedQualityTier = this.qualityProfile.tier;

      // Sky dome always tracks true solar ephemeris vector
      const uSunDir = this.skyMaterial.uniforms.uSunDir as { value: THREE.Vector3 };
      const uSkyTop = this.skyMaterial.uniforms.uSkyTop as { value: THREE.Color };
      const uSkyHorizon = this.skyMaterial.uniforms.uSkyHorizon as { value: THREE.Color };
      const uSkyWestGlow = this.skyMaterial.uniforms.uSkyWestGlow as { value: THREE.Color };
      const uSunDiscIntensity = this.skyMaterial.uniforms.uSunDiscIntensity as { value: number };

      uSunDir.value.copy(sunDir);
      uSkyTop.value.setHex(params.skyTopColorHex);
      uSkyHorizon.value.setHex(params.skyHorizonColorHex);
      uSkyWestGlow.value.setHex(params.skyWestGlowColorHex);
      uSunDiscIntensity.value = Math.max(0, Math.min(1, (solar.altitudeDeg + 2.0) / 8.0));

      this.sunLight.color.setHex(params.sunLightColorHex);
      this.sunLight.intensity = params.sunLightIntensity;
      this.sunLight.castShadow = this.qualityProfile.shadowEnabled && params.directSunShadowActive;

      // Hemisphere & Fog
      this.hemiLight.color.setHex(params.hemiSkyColorHex);
      this.hemiLight.groundColor.setHex(params.hemiGroundColorHex);
      this.hemiLight.intensity = params.hemiIntensity;
      this.fog.color.setHex(params.fogColorHex);
      this.fog.density = params.fogDensity;
      this.scene.environmentIntensity = params.environmentIntensity;
    }

    // Static shadow refresh threshold (only refresh static part when sun moves >= threshold)
    const angleCos = Math.max(-1, Math.min(1, this.lastShadowSunDir.dot(lightDir)));
    const angleDeltaDeg = (Math.acos(angleCos) * 180) / Math.PI;
    let staticShadowRefreshed = false;
    if (initial || angleDeltaDeg >= this.staticShadowSunStepDeg) {
      this.lastShadowSunDir.copy(lightDir);
      this.staticShadowRefreshCount += 1;
      staticShadowRefreshed = true;
    }

    // Bucketed PMREM update: rebuild only when |Δalt| >= 2° (or on first/preset change)
    let pmremRebuilt = false;
    if (
      !Number.isFinite(this.lastPmremAltitudeDeg) ||
      Math.abs(solar.altitudeDeg - this.lastPmremAltitudeDeg) >= this.pmremAltitudeStepDeg
    ) {
      this.lastPmremAltitudeDeg = solar.altitudeDeg;
      this.pmremSunDirection.copy(sunDir);
      this.pmremBuildCount += 1;
      pmremRebuilt = true;

      if (renderer) {
        this.rebuildPmrem(renderer);
      }
    }

    return { pmremRebuilt, staticShadowRefreshed };
  }

  private rebuildPmrem(renderer: THREE.WebGLRenderer): void {
    if (!this.pmremGenerator) {
      this.pmremGenerator = new THREE.PMREMGenerator(renderer);
      this.pmremGenerator.compileEquirectangularShader();
    }
    const envScene = new THREE.Scene();
    const envSkyGeo = new THREE.SphereGeometry(50, 16, 8);
    const envSkyMat = this.skyMaterial.clone();
    const envSkyMesh = new THREE.Mesh(envSkyGeo, envSkyMat);
    envScene.add(envSkyMesh);

    const nextTarget = this.pmremGenerator.fromScene(envScene, 0.04);
    envSkyGeo.dispose();
    envSkyMat.dispose();

    if (this.pmremTarget) {
      this.registry.untrackAndDisposeRenderTarget(this.pmremTarget);
    }
    this.pmremTarget = this.registry.trackRenderTarget(nextTarget);
    this.scene.environment = nextTarget.texture;
  }

  dispose(): void {
    if (this.pmremTarget) {
      this.registry.untrackAndDisposeRenderTarget(this.pmremTarget);
      this.pmremTarget = null;
    }
    if (this.pmremGenerator) {
      this.pmremGenerator.dispose();
      this.pmremGenerator = null;
    }
    this.scene.environment = null;
    this.scene.fog = null;
    this.lamplightMap.dispose();
    this.scene.remove(this.root);
  }
}
