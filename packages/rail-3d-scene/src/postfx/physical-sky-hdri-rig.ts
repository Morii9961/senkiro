import {
  DEFAULT_V2_PBR_HDRI_MANIFEST,
  getV2HdriEntryBySlot,
  resolveV2HdriFile,
  V2_HDRI_SLOTS,
  type V2HdriSlotId,
  type V2PbrHdriManifest,
  type V2TextureResolution,
} from '@senkiro/rail-3d-assets/materials-v2';
import * as THREE from 'three';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';
import { Sky } from 'three/examples/jsm/objects/Sky.js';

import type { GpuResourceRegistry } from '../gpu/lifecycle.ts';
import {
  type CanopyZone,
  clampExposure,
  computeCanopyFactor,
  DEFAULT_SHINJUKU_CANOPY_ZONES,
  EXPOSURE_MAX,
  EXPOSURE_MIN,
  ExposureController,
  type ExposureState,
  evaluateLightingFromSolar,
  type LightingLookbookParams,
} from '../lighting/presets-and-exposure.ts';
import {
  computePresetSolarEphemeris,
  computeSolarEphemeris,
  type SolarEphemerisResult,
  type SolarObserver,
} from '../lighting/solar-ephemeris.ts';
import type { LightingPresetId, QualityTier } from '../types.ts';

/**
 * Physical atmospheric scattering sky + soft volumetric cloud dome + 4-period HDRI PMREM blender
 * (`P3.5-3D-V2-W1-S2` M3).
 *
 * - Drives Three.js `Sky` (Rayleigh / Mie physical scattering) continuously from solar altitude &
 *   azimuth (`computeSolarEphemeris`), smoothly transitioning to a deep night dome below horizon.
 * - Adds a subtle procedural volumetric cloud dome lit by forward Mie solar scattering (hidden in `compat`).
 * - Smoothly blends the 4 CC0 HDRIs from `v2-pbr-hdri-manifest.json` (`noon_clear`, `golden_hour`,
 *   `blue_hour`, `night_sky`) into a prefiltered `PMREM` environment map for stainless-steel E235
 *   bodywork & glazing reflections, with deterministic procedural HDRI fallback when offline/headless.
 * - Preserves strict `[0.88, 1.38]` canopy exposure clamping and exact 0-resource `GpuResourceRegistry`
 *   cleanup across 10x create/dispose cycles.
 */

export type HdriSlotWeights = Readonly<Record<V2HdriSlotId, number>>;

export interface HdriLoaderAdapter {
  loadAsync(url: string): Promise<THREE.DataTexture>;
}

export interface PhysicalSkyAtmosphereParams {
  readonly turbidity: number;
  readonly rayleigh: number;
  readonly mieCoefficient: number;
  readonly mieDirectionalG: number;
  readonly skyExposureWeight: number;
  readonly nightMix: number;
}

export interface PhysicalSkyAndHdriRigOptions {
  readonly qualityTier?: QualityTier;
  readonly manifest?: V2PbrHdriManifest;
  readonly observer?: SolarObserver;
  readonly canopyZones?: readonly CanopyZone[];
  /** Optional local base URL hosting pre-downloaded `.hdr` files (e.g. '/assets/hdri-v2'). */
  readonly localHdriBaseUrl?: string | null;
  /** Allow loading remote Poly Haven `.hdr` URLs from manifest. Default: false (offline-safe). */
  readonly allowRemoteHdriFetch?: boolean;
  readonly hdrLoader?: HdriLoaderAdapter | null;
  /** Optional renderer for GPU PMREMGenerator prefiltering; omitted in headless tests. */
  readonly renderer?: THREE.WebGLRenderer | null;
  /** Equirectangular resolution for procedural HDRI synthesis fallback. Default: [64, 32]. */
  readonly proceduralHdriSize?: readonly [number, number];
}

export interface PhysicalSkyUpdateInput {
  readonly solar?: SolarEphemerisResult;
  readonly preset?: LightingPresetId;
  readonly timestampIso?: string;
  readonly arcSM?: number;
  readonly rawCanopyFactor?: number;
  readonly dtSec?: number;
  readonly steadyState?: boolean;
}

export interface PhysicalSkyUpdateResult {
  readonly solar: SolarEphemerisResult;
  readonly lighting: LightingLookbookParams;
  readonly atmosphere: PhysicalSkyAtmosphereParams;
  readonly hdriWeights: HdriSlotWeights;
  readonly exposure: ExposureState;
  readonly environmentIntensity: number;
  readonly cloudsVisible: boolean;
}

const CLOUD_VERTEX_SHADER = /* glsl */ `
varying vec3 vWorldDir;
void main() {
  vWorldDir = normalize(position);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

/**
 * Procedural soft volumetric-feel high-altitude cloud layer with Mie forward silver lining.
 * Zero manual gamma `pow(..., 2.2)` hacks; linear HDR output.
 */
const CLOUD_FRAGMENT_SHADER = /* glsl */ `
uniform vec3 uSunDir;
uniform vec3 uCloudLitColor;
uniform vec3 uCloudShadowColor;
uniform float uTimeSec;
uniform float uCloudOpacity;
uniform float uSunGlowStrength;

varying vec3 vWorldDir;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float valueNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float fbm(vec2 p) {
  float sum = 0.0;
  float amp = 0.52;
  for (int i = 0; i < 4; i++) {
    sum += amp * valueNoise(p);
    p = p * 2.03 + vec2(17.1, 31.7);
    amp *= 0.5;
  }
  return sum;
}

void main() {
  vec3 dir = normalize(vWorldDir);
  if (dir.y <= 0.03) {
    discard;
  }
  vec2 projUv = dir.xz / (dir.y + 0.18) * 1.45 + vec2(uTimeSec * 0.008, uTimeSec * 0.003);
  float density = fbm(projUv);
  float detail = fbm(projUv * 2.4 - vec2(uTimeSec * 0.012, 0.0));
  float cloudMask = smoothstep(0.46, 0.78, density * 0.72 + detail * 0.28);

  float horizonFade = smoothstep(0.03, 0.24, dir.y);
  float alpha = cloudMask * horizonFade * uCloudOpacity;
  if (alpha < 0.004) {
    discard;
  }

  float sunAlign = max(dot(dir, normalize(uSunDir)), 0.0);
  float silverLining = pow(sunAlign, 8.0) * 0.55 * uSunGlowStrength;
  float selfShade = smoothstep(0.42, 0.85, detail);
  vec3 cloudColor = mix(uCloudShadowColor, uCloudLitColor, selfShade) + uCloudLitColor * silverLining;

  gl_FragColor = vec4(cloudColor, alpha);
}
`;

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Computes continuous normalized weights across the 4 CC0 HDRI periods (`sum === 1.0`)
 * strictly from solar altitude:
 * - `>= 20°`: 100% `noon_clear`
 * - `2°..20°`: smooth blend `golden_hour` <-> `noon_clear`
 * - `-5°..2°`: smooth blend `blue_hour` <-> `golden_hour`
 * - `-15°..-5°`: smooth blend `night_sky` <-> `blue_hour`
 * - `<= -15°`: 100% `night_sky`
 */
export function computeHdriSlotWeights(solarAltitudeDeg: number): HdriSlotWeights {
  const alt = Number.isFinite(solarAltitudeDeg) ? solarAltitudeDeg : 30;
  if (alt >= 20) {
    return { noon_clear: 1, golden_hour: 0, blue_hour: 0, night_sky: 0 };
  }
  if (alt >= 2) {
    const t = clamp01((alt - 2) / 18);
    return { noon_clear: t, golden_hour: 1 - t, blue_hour: 0, night_sky: 0 };
  }
  if (alt >= -5) {
    const t = clamp01((alt + 5) / 7);
    return { noon_clear: 0, golden_hour: t, blue_hour: 1 - t, night_sky: 0 };
  }
  if (alt >= -15) {
    const t = clamp01((alt + 15) / 10);
    return { noon_clear: 0, golden_hour: 0, blue_hour: t, night_sky: 1 - t };
  }
  return { noon_clear: 0, golden_hour: 0, blue_hour: 0, night_sky: 1 };
}

/**
 * Evaluates Rayleigh / Mie physical sky shader parameters from continuous solar altitude.
 */
export function evaluatePhysicalAtmosphere(solarAltitudeDeg: number): PhysicalSkyAtmosphereParams {
  const alt = Number.isFinite(solarAltitudeDeg) ? solarAltitudeDeg : 30;
  const dayFactor = clamp01((alt + 2) / 28);
  const sunsetBell = Math.exp(-(((alt - 2.5) / 8.5) ** 2));
  const nightMix = clamp01((-2 - alt) / 12);

  return {
    turbidity: lerp(2.2, 8.6, sunsetBell) + (1 - dayFactor) * 1.4,
    rayleigh: lerp(0.45, 2.85, sunsetBell * 0.75 + dayFactor * 0.25) * (1 - nightMix * 0.85),
    mieCoefficient: lerp(0.0025, 0.011, sunsetBell) * (1 - nightMix * 0.75),
    mieDirectionalG: lerp(0.78, 0.9, sunsetBell),
    skyExposureWeight: lerp(1.0, 0.14, nightMix),
    nightMix,
  };
}

interface HdriPeriodPalette {
  readonly zenith: readonly [number, number, number];
  readonly horizon: readonly [number, number, number];
  readonly ground: readonly [number, number, number];
  readonly sunGlow: readonly [number, number, number];
  readonly sunPitchRad: number;
  readonly sunAzimuthRad: number;
  readonly sunIntensity: number;
}

const PROCEDURAL_HDRI_PALETTES: Readonly<Record<V2HdriSlotId, HdriPeriodPalette>> = Object.freeze({
  noon_clear: {
    zenith: [0.35, 0.72, 1.45],
    horizon: [1.15, 1.32, 1.55],
    ground: [0.22, 0.22, 0.21],
    sunGlow: [6.5, 6.0, 5.2],
    sunPitchRad: (45 * Math.PI) / 180,
    sunAzimuthRad: (192 * Math.PI) / 180,
    sunIntensity: 1.0,
  },
  golden_hour: {
    zenith: [0.22, 0.34, 0.76],
    horizon: [1.65, 0.78, 0.36],
    ground: [0.16, 0.12, 0.11],
    sunGlow: [5.5, 2.6, 0.95],
    sunPitchRad: (4 * Math.PI) / 180,
    sunAzimuthRad: (258 * Math.PI) / 180,
    sunIntensity: 0.95,
  },
  blue_hour: {
    zenith: [0.06, 0.13, 0.36],
    horizon: [0.26, 0.32, 0.56],
    ground: [0.12, 0.1, 0.14],
    sunGlow: [1.4, 0.72, 0.44],
    sunPitchRad: (2 * Math.PI) / 180,
    sunAzimuthRad: (264 * Math.PI) / 180,
    sunIntensity: 0.45,
  },
  night_sky: {
    zenith: [0.02, 0.04, 0.1],
    horizon: [0.08, 0.12, 0.22],
    ground: [0.06, 0.07, 0.1],
    sunGlow: [0.32, 0.38, 0.55],
    sunPitchRad: (38 * Math.PI) / 180,
    sunAzimuthRad: (210 * Math.PI) / 180,
    sunIntensity: 0.2,
  },
});

/**
 * Generates a linear Float32 equirectangular HDRI texture for offline / headless PMREM fallback.
 */
export function createProceduralHdriEquirectTexture(
  slot: V2HdriSlotId,
  width = 64,
  height = 32,
): THREE.DataTexture {
  const palette = PROCEDURAL_HDRI_PALETTES[slot];
  const data = new Float32Array(width * height * 4);
  const sunDir = new THREE.Vector3(
    Math.cos(palette.sunPitchRad) * Math.sin(palette.sunAzimuthRad),
    Math.sin(palette.sunPitchRad),
    -Math.cos(palette.sunPitchRad) * Math.cos(palette.sunAzimuthRad),
  ).normalize();

  const dir = new THREE.Vector3();
  for (let y = 0; y < height; y += 1) {
    const v = (y + 0.5) / height;
    const theta = (1 - v) * Math.PI; // 0 = zenith, PI = nadir
    const sinTheta = Math.sin(theta);
    const cosTheta = Math.cos(theta);
    for (let x = 0; x < width; x += 1) {
      const u = (x + 0.5) / width;
      const phi = u * Math.PI * 2;
      dir.set(sinTheta * Math.sin(phi), cosTheta, -sinTheta * Math.cos(phi));

      let r: number;
      let g: number;
      let b: number;
      if (dir.y >= 0) {
        const k = dir.y ** 0.55;
        r = lerp(palette.horizon[0], palette.zenith[0], k);
        g = lerp(palette.horizon[1], palette.zenith[1], k);
        b = lerp(palette.horizon[2], palette.zenith[2], k);
      } else {
        const k = clamp01(-dir.y * 2.5);
        r = lerp(palette.horizon[0] * 0.5, palette.ground[0], k);
        g = lerp(palette.horizon[1] * 0.5, palette.ground[1], k);
        b = lerp(palette.horizon[2] * 0.5, palette.ground[2], k);
      }

      const sunCos = Math.max(0, dir.dot(sunDir));
      const lobe = sunCos ** 32 * palette.sunIntensity;
      const offset = (y * width + x) * 4;
      data[offset] = r + palette.sunGlow[0] * lobe;
      data[offset + 1] = g + palette.sunGlow[1] * lobe;
      data[offset + 2] = b + palette.sunGlow[2] * lobe;
      data[offset + 3] = 1.0;
    }
  }

  const texture = new THREE.DataTexture(data, width, height, THREE.RGBAFormat, THREE.FloatType);
  texture.mapping = THREE.EquirectangularReflectionMapping;
  texture.colorSpace = THREE.LinearSRGBColorSpace;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  texture.name = `hdri_v2_proc_${slot}`;
  return texture;
}

/**
 * Physical atmospheric scattering sky, volumetric cloud layer, 4-period HDRI PMREM blender,
 * and `[0.88, 1.38]` canopy exposure rig tracked cleanly in `GpuResourceRegistry`.
 */
export class PhysicalSkyAndHdriRig {
  readonly root = new THREE.Group();
  readonly sky: Sky;
  readonly cloudMesh: THREE.Mesh;
  readonly cloudMaterial: THREE.ShaderMaterial;
  readonly exposureController = new ExposureController();

  private readonly manifest: V2PbrHdriManifest;
  private readonly observer: SolarObserver | undefined;
  private readonly canopyZones: readonly CanopyZone[];
  private readonly localHdriBaseUrl: string | null;
  private readonly allowRemoteHdriFetch: boolean;
  private readonly hdrLoader: HdriLoaderAdapter;
  private readonly renderer: THREE.WebGLRenderer | null;
  private readonly proceduralWidth: number;
  private readonly proceduralHeight: number;

  private qualityTier: QualityTier;
  private currentSolar: SolarEphemerisResult;
  private currentLighting: LightingLookbookParams;
  private currentAtmosphere: PhysicalSkyAtmosphereParams;
  private currentHdriWeights: HdriSlotWeights;
  private currentExposureState: ExposureState;

  private readonly slotSources = new Map<V2HdriSlotId, THREE.DataTexture>();
  private readonly blendedEquirect: THREE.DataTexture;
  private readonly blendedData: Float32Array;
  private pmremGenerator: THREE.PMREMGenerator | null = null;
  private pmremRenderTarget: THREE.WebGLRenderTarget | null = null;
  private lastWeightSignature = '';
  private cloudTimeSec = 0;
  private disposed = false;

  constructor(
    private readonly scene: THREE.Scene,
    private readonly registry: GpuResourceRegistry,
    options: PhysicalSkyAndHdriRigOptions = {},
  ) {
    this.root.name = 'senkiro_v2_physical_sky_hdri_rig';
    this.qualityTier = options.qualityTier ?? 'default';
    this.manifest = options.manifest ?? DEFAULT_V2_PBR_HDRI_MANIFEST;
    this.observer = options.observer;
    this.canopyZones = options.canopyZones ?? DEFAULT_SHINJUKU_CANOPY_ZONES;
    this.localHdriBaseUrl = options.localHdriBaseUrl
      ? options.localHdriBaseUrl.replace(/\/+$/, '')
      : null;
    this.allowRemoteHdriFetch = options.allowRemoteHdriFetch ?? false;
    this.hdrLoader = options.hdrLoader ?? (new HDRLoader() as unknown as HdriLoaderAdapter);
    this.renderer = options.renderer ?? null;
    this.proceduralWidth = Math.max(16, Math.floor(options.proceduralHdriSize?.[0] ?? 64));
    this.proceduralHeight = Math.max(8, Math.floor(options.proceduralHdriSize?.[1] ?? 32));

    // 1. Physical Rayleigh/Mie atmospheric scattering sky dome (Three.js Sky)
    this.sky = new Sky();
    this.sky.name = 'senkiro_v2_physical_sky';
    this.sky.scale.setScalar(12_000);
    this.sky.frustumCulled = false;
    this.sky.renderOrder = -120;
    this.registry.trackGeometry(this.sky.geometry);
    this.registry.trackMaterial(this.sky.material);
    this.root.add(this.sky);

    // 2. Soft volumetric-feel cloud layer dome
    const cloudGeo = this.registry.trackGeometry(new THREE.SphereGeometry(6_500, 32, 16));
    this.cloudMaterial = this.registry.trackMaterial(
      new THREE.ShaderMaterial({
        name: 'mat_v2_volumetric_clouds',
        vertexShader: CLOUD_VERTEX_SHADER,
        fragmentShader: CLOUD_FRAGMENT_SHADER,
        transparent: true,
        depthWrite: false,
        side: THREE.BackSide,
        uniforms: {
          uSunDir: { value: new THREE.Vector3(0, 1, 0) },
          uCloudLitColor: { value: new THREE.Color(0xfff7ec) },
          uCloudShadowColor: { value: new THREE.Color(0x6e85a6) },
          uTimeSec: { value: 0 },
          uCloudOpacity: { value: 0.42 },
          uSunGlowStrength: { value: 1.0 },
        },
      }),
    );
    this.cloudMesh = new THREE.Mesh(cloudGeo, this.cloudMaterial);
    this.cloudMesh.name = 'senkiro_v2_cloud_dome';
    this.cloudMesh.frustumCulled = false;
    this.cloudMesh.renderOrder = -110;
    this.cloudMesh.visible = this.qualityTier !== 'compat';
    this.root.add(this.cloudMesh);

    this.scene.add(this.root);

    // 3. Four-period procedural HDRI base maps + blended equirectangular target
    for (const slot of V2_HDRI_SLOTS) {
      const tex = createProceduralHdriEquirectTexture(
        slot,
        this.proceduralWidth,
        this.proceduralHeight,
      );
      this.registry.trackTexture(tex);
      this.slotSources.set(slot, tex);
    }

    this.blendedData = new Float32Array(this.proceduralWidth * this.proceduralHeight * 4);
    this.blendedEquirect = this.registry.trackTexture(
      new THREE.DataTexture(
        this.blendedData,
        this.proceduralWidth,
        this.proceduralHeight,
        THREE.RGBAFormat,
        THREE.FloatType,
      ),
    );
    this.blendedEquirect.mapping = THREE.EquirectangularReflectionMapping;
    this.blendedEquirect.colorSpace = THREE.LinearSRGBColorSpace;
    this.blendedEquirect.magFilter = THREE.LinearFilter;
    this.blendedEquirect.minFilter = THREE.LinearFilter;
    this.blendedEquirect.name = 'hdri_v2_blended_equirect';

    if (this.renderer) {
      this.pmremGenerator = new THREE.PMREMGenerator(this.renderer);
      this.pmremGenerator.compileEquirectangularShader();
    }

    // Initialize at Shinjuku noon
    this.currentSolar = computePresetSolarEphemeris('noon', this.observer);
    this.currentLighting = evaluateLightingFromSolar(this.currentSolar);
    this.currentAtmosphere = evaluatePhysicalAtmosphere(this.currentSolar.altitudeDeg);
    this.currentHdriWeights = computeHdriSlotWeights(this.currentSolar.altitudeDeg);
    this.currentExposureState = this.exposureController.update({
      lighting: this.currentLighting,
      solarAltitudeDeg: this.currentSolar.altitudeDeg,
      rawCanopyFactor: 0,
      dtSec: 0,
      steadyState: true,
    });

    this.applySolarState(this.currentSolar, this.currentLighting, true);
  }

  get tier(): QualityTier {
    return this.qualityTier;
  }

  get solar(): SolarEphemerisResult {
    return this.currentSolar;
  }

  get hdriWeights(): HdriSlotWeights {
    return this.currentHdriWeights;
  }

  get atmosphere(): PhysicalSkyAtmosphereParams {
    return this.currentAtmosphere;
  }

  get exposureState(): ExposureState {
    return this.currentExposureState;
  }

  get preferredHdriResolution(): V2TextureResolution {
    return this.qualityTier === 'compat' ? '1k' : '2k';
  }

  setQualityTier(tier: QualityTier): void {
    if (this.disposed) {
      return;
    }
    this.qualityTier = tier;
    this.cloudMesh.visible = tier !== 'compat';
  }

  /**
   * Resolves the URL to attempt loading a real `.hdr` file for a given period slot.
   */
  resolveHdriUrl(slot: V2HdriSlotId): string | null {
    const entry = getV2HdriEntryBySlot(slot, this.manifest);
    const res = this.preferredHdriResolution;
    if (this.localHdriBaseUrl) {
      return `${this.localHdriBaseUrl}/${entry.id}_${res}.hdr`;
    }
    if (this.allowRemoteHdriFetch) {
      return resolveV2HdriFile(entry, res, 'hdr')?.url ?? null;
    }
    return null;
  }

  /**
   * Lazily fetches and swaps a real CC0 `.hdr` equirectangular map into the 4-period blender.
   * Silently falls back to the procedural HDRI map on offline/network errors without failing.
   */
  async loadRealHdriSlot(slot: V2HdriSlotId): Promise<{
    readonly slot: V2HdriSlotId;
    readonly loadedFromRealHdr: boolean;
    readonly urlAttempted: string | null;
  }> {
    if (this.disposed) {
      return { slot, loadedFromRealHdr: false, urlAttempted: null };
    }
    const url = this.resolveHdriUrl(slot);
    if (!url) {
      return { slot, loadedFromRealHdr: false, urlAttempted: null };
    }
    try {
      const loadedTex = await this.hdrLoader.loadAsync(url);
      if (this.disposed) {
        loadedTex.dispose();
        return { slot, loadedFromRealHdr: false, urlAttempted: url };
      }
      loadedTex.mapping = THREE.EquirectangularReflectionMapping;
      loadedTex.colorSpace = THREE.LinearSRGBColorSpace;
      loadedTex.name = `hdri_v2_real_${slot}`;
      this.registry.trackTexture(loadedTex);

      const previous = this.slotSources.get(slot);
      this.slotSources.set(slot, loadedTex);
      if (previous) {
        this.registry.untrackAndDisposeTexture(previous);
      }

      // Force environment refresh if this slot contributes non-zero weight
      this.lastWeightSignature = '';
      this.rebuildBlendedEnvironment(this.currentHdriWeights);
      return { slot, loadedFromRealHdr: true, urlAttempted: url };
    } catch {
      return { slot, loadedFromRealHdr: false, urlAttempted: url };
    }
  }

  /**
   * Updates continuous solar position, physical scattering uniforms, volumetric clouds,
   * 4-period HDRI PMREM blending, and `[0.88, 1.38]` canopy exposure clamping.
   */
  update(input: PhysicalSkyUpdateInput = {}): PhysicalSkyUpdateResult {
    if (this.disposed) {
      return {
        solar: this.currentSolar,
        lighting: this.currentLighting,
        atmosphere: this.currentAtmosphere,
        hdriWeights: this.currentHdriWeights,
        exposure: this.currentExposureState,
        environmentIntensity: this.scene.environmentIntensity,
        cloudsVisible: false,
      };
    }

    const dtSec = Math.max(0, Number.isFinite(input.dtSec) ? (input.dtSec ?? 0) : 0);
    this.cloudTimeSec += dtSec;

    if (input.solar) {
      this.currentSolar = input.solar;
    } else if (input.preset) {
      this.currentSolar = computePresetSolarEphemeris(input.preset, this.observer);
    } else if (input.timestampIso) {
      this.currentSolar = computeSolarEphemeris(input.timestampIso, this.observer);
    }

    this.currentLighting = evaluateLightingFromSolar(this.currentSolar);
    const rawCanopy =
      typeof input.rawCanopyFactor === 'number'
        ? input.rawCanopyFactor
        : typeof input.arcSM === 'number'
          ? computeCanopyFactor(input.arcSM, this.canopyZones)
          : 0;

    const rawExposureState = this.exposureController.update({
      lighting: this.currentLighting,
      solarAltitudeDeg: this.currentSolar.altitudeDeg,
      rawCanopyFactor: rawCanopy,
      dtSec,
      ...(input.steadyState !== undefined ? { steadyState: input.steadyState } : {}),
    });

    // Double-lock [0.88, 1.38] exposure clamp
    this.currentExposureState = {
      ...rawExposureState,
      targetExposure: clampExposure(rawExposureState.targetExposure),
      currentExposure: clampExposure(rawExposureState.currentExposure),
    };

    this.applySolarState(this.currentSolar, this.currentLighting, false);

    if (this.renderer) {
      this.renderer.toneMappingExposure = this.currentExposureState.currentExposure;
    }

    return {
      solar: this.currentSolar,
      lighting: this.currentLighting,
      atmosphere: this.currentAtmosphere,
      hdriWeights: this.currentHdriWeights,
      exposure: this.currentExposureState,
      environmentIntensity: this.scene.environmentIntensity,
      cloudsVisible: this.cloudMesh.visible,
    };
  }

  private applySolarState(
    solar: SolarEphemerisResult,
    lighting: LightingLookbookParams,
    forceHdriBlend: boolean,
  ): void {
    this.currentAtmosphere = evaluatePhysicalAtmosphere(solar.altitudeDeg);
    this.currentHdriWeights = computeHdriSlotWeights(solar.altitudeDeg);

    // Update Three.js physical Sky shader uniforms
    const skyUniforms = this.sky.material.uniforms;
    const sunVec = new THREE.Vector3(
      solar.sunDirection.x,
      solar.sunDirection.y,
      solar.sunDirection.z,
    ).normalize();
    if (skyUniforms.turbidity) {
      skyUniforms.turbidity.value = this.currentAtmosphere.turbidity;
    }
    if (skyUniforms.rayleigh) {
      skyUniforms.rayleigh.value = this.currentAtmosphere.rayleigh;
    }
    if (skyUniforms.mieCoefficient) {
      skyUniforms.mieCoefficient.value = this.currentAtmosphere.mieCoefficient;
    }
    if (skyUniforms.mieDirectionalG) {
      skyUniforms.mieDirectionalG.value = this.currentAtmosphere.mieDirectionalG;
    }
    if (skyUniforms.sunPosition) {
      (skyUniforms.sunPosition.value as THREE.Vector3).copy(sunVec);
    }

    // Update volumetric cloud dome uniforms
    const cloudUniforms = this.cloudMaterial.uniforms;
    (cloudUniforms.uSunDir as THREE.IUniform<THREE.Vector3>).value.copy(sunVec);
    (cloudUniforms.uTimeSec as THREE.IUniform<number>).value = this.cloudTimeSec;
    (cloudUniforms.uCloudLitColor as THREE.IUniform<THREE.Color>).value.setHex(
      lighting.sunLightColorHex,
    );
    (cloudUniforms.uCloudShadowColor as THREE.IUniform<THREE.Color>).value.setHex(
      lighting.hemiSkyColorHex,
    );
    (cloudUniforms.uCloudOpacity as THREE.IUniform<number>).value = lerp(
      0.46,
      0.16,
      this.currentAtmosphere.nightMix,
    );
    (cloudUniforms.uSunGlowStrength as THREE.IUniform<number>).value =
      1 - this.currentAtmosphere.nightMix * 0.85;

    // Blend 4-period HDRI and apply to scene.environment
    const sig = `${this.currentHdriWeights.noon_clear.toFixed(3)}|${this.currentHdriWeights.golden_hour.toFixed(3)}|${this.currentHdriWeights.blue_hour.toFixed(3)}|${this.currentHdriWeights.night_sky.toFixed(3)}`;
    if (forceHdriBlend || sig !== this.lastWeightSignature) {
      this.lastWeightSignature = sig;
      this.rebuildBlendedEnvironment(this.currentHdriWeights);
    }

    this.scene.environmentIntensity = lighting.environmentIntensity;
  }

  private rebuildBlendedEnvironment(weights: HdriSlotWeights): void {
    const out = this.blendedData;
    out.fill(0);

    // Bilinearly resample if any loaded real HDRI differs in resolution from the blend buffer
    for (const slot of V2_HDRI_SLOTS) {
      const w = weights[slot];
      if (w <= 1e-4) {
        continue;
      }
      const srcTex = this.slotSources.get(slot);
      if (!srcTex) {
        continue;
      }
      const srcImg = srcTex.image as { width?: number; height?: number; data?: ArrayLike<number> };
      const srcData = srcImg.data;
      const srcW = srcImg.width ?? this.proceduralWidth;
      const srcH = srcImg.height ?? this.proceduralHeight;
      if (!srcData) {
        continue;
      }

      if (srcW === this.proceduralWidth && srcH === this.proceduralHeight) {
        for (let i = 0; i < out.length; i += 4) {
          out[i] = (out[i] ?? 0) + (srcData[i] ?? 0) * w;
          out[i + 1] = (out[i + 1] ?? 0) + (srcData[i + 1] ?? 0) * w;
          out[i + 2] = (out[i + 2] ?? 0) + (srcData[i + 2] ?? 0) * w;
          out[i + 3] = 1.0;
        }
      } else {
        for (let y = 0; y < this.proceduralHeight; y += 1) {
          const sy = Math.min(srcH - 1, Math.floor(((y + 0.5) / this.proceduralHeight) * srcH));
          for (let x = 0; x < this.proceduralWidth; x += 1) {
            const sx = Math.min(srcW - 1, Math.floor(((x + 0.5) / this.proceduralWidth) * srcW));
            const sIdx = (sy * srcW + sx) * 4;
            const dIdx = (y * this.proceduralWidth + x) * 4;
            out[dIdx] = (out[dIdx] ?? 0) + (srcData[sIdx] ?? 0) * w;
            out[dIdx + 1] = (out[dIdx + 1] ?? 0) + (srcData[sIdx + 1] ?? 0) * w;
            out[dIdx + 2] = (out[dIdx + 2] ?? 0) + (srcData[sIdx + 2] ?? 0) * w;
            out[dIdx + 3] = 1.0;
          }
        }
      }
    }

    this.blendedEquirect.needsUpdate = true;

    if (this.pmremGenerator) {
      const nextTarget = this.pmremGenerator.fromEquirectangular(this.blendedEquirect);
      this.registry.trackRenderTarget(nextTarget);
      const prevTarget = this.pmremRenderTarget;
      this.pmremRenderTarget = nextTarget;
      this.scene.environment = nextTarget.texture;
      if (prevTarget) {
        this.registry.untrackAndDisposeRenderTarget(prevTarget);
      }
    } else {
      // Headless / WebGL-less mode: allocate a tracked proxy renderTarget & bind blended equirect
      if (!this.pmremRenderTarget) {
        this.pmremRenderTarget = this.registry.trackRenderTarget(
          new THREE.WebGLRenderTarget(this.proceduralWidth, this.proceduralHeight, {
            type: THREE.HalfFloatType,
          }),
        );
      }
      this.scene.environment = this.blendedEquirect;
    }
  }

  getExposureBounds(): { readonly min: number; readonly max: number } {
    return { min: EXPOSURE_MIN, max: EXPOSURE_MAX };
  }

  dispose(): void {
    if (this.disposed) {
      return;
    }
    this.disposed = true;

    this.scene.remove(this.root);
    if (
      this.scene.environment === this.blendedEquirect ||
      (this.pmremRenderTarget && this.scene.environment === this.pmremRenderTarget.texture)
    ) {
      this.scene.environment = null;
    }

    if (this.pmremRenderTarget) {
      this.registry.untrackAndDisposeRenderTarget(this.pmremRenderTarget);
      this.pmremRenderTarget = null;
    }
    if (this.pmremGenerator) {
      this.pmremGenerator.dispose();
      this.pmremGenerator = null;
    }

    this.registry.untrackAndDisposeTexture(this.blendedEquirect);
    for (const tex of this.slotSources.values()) {
      this.registry.untrackAndDisposeTexture(tex);
    }
    this.slotSources.clear();

    this.registry.untrackAndDisposeGeometry(this.sky.geometry);
    this.registry.untrackAndDisposeGeometry(this.cloudMesh.geometry);
    this.sky.material.dispose();
    this.cloudMaterial.dispose();
  }
}
