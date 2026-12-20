import type { LocalMetricPosition } from '@senkiro/contracts';
import * as THREE from 'three';

import type { GpuResourceRegistry } from '../gpu/lifecycle.ts';
import type { HeightEncodedLamplightMap } from '../lighting/lamplight-map.ts';
import {
  evaluateLightingFromSolar,
  type LightingLookbookParams,
} from '../lighting/presets-and-exposure.ts';
import {
  computePresetSolarEphemeris,
  computeSolarEphemeris,
  type SolarEphemerisResult,
} from '../lighting/solar-ephemeris.ts';
import type { LightingPresetId, QualityTier } from '../types.ts';
import { type HeroCutoutUniformValues, MAX_ACTIVE_HERO_CUTOUTS } from './hero-cutout.ts';

/**
 * Unified Four-Time-Of-Day Realistic Tokyo City Shader (`P3.5-3D-V2-W1-S1` M3).
 *
 * Designed for both textured PLATEAU LOD2 buildings, untextured LOD1/LOD2 buildings,
 * bridges, and GSI 5 m terrain surfaces:
 * - Strictly driven by real astronomical `sunAltitudeDeg` (no fixed clock hours, no summer solstice bias).
 * - Linear PBR workflow compatible with Three.js `MeshStandardMaterial` (no manual `pow(..., 2.2)`).
 * - Preserves real LOD2 roof/facade textures while clamping albedo within physical low-saturation bounds
 *   (`[0.03, 0.78]` buildings, `[0.025, 0.72]` terrain) — zero white ground / zero shimmer.
 * - Stable per-building / per-floor deterministic night windows (warm 2700K/3500K + office 4200K)
 *   with HDR emissive peak exceeding `bloomThreshold` for `V2-W1-S2` selective HDR Bloom.
 * - Height-encoded streetlamp spill (`mask = 1 - smoothstep(1.5, 3.5, |y_frag - y_lamp|)`) preventing
 *   cross-level bleed between elevated viaducts and ground streets.
 * - Seamless Hero Cutout Volume fragment clipping for Shinjuku / Shibuya 300 m hero boxes.
 * - `compat` quality tier disables expensive Fresnel & lamplight map sampling cleanly.
 */

export const PLATEAU_CITY_VERTEX_PARS = /* glsl */ `
varying vec3 vPlateauWorldPos;
varying vec3 vPlateauWorldNormal;
`;

export const PLATEAU_CITY_VERTEX_BODY = /* glsl */ `
vec4 plateauWorldPosition = modelMatrix * vec4(transformed, 1.0);
vPlateauWorldPos = plateauWorldPosition.xyz;
vPlateauWorldNormal = normalize(mat3(modelMatrix) * objectNormal);
`;

export const PLATEAU_CITY_FRAGMENT_PARS = /* glsl */ `
varying vec3 vPlateauWorldPos;
varying vec3 vPlateauWorldNormal;

uniform float uPlateauBuildingSeed;
uniform float uPlateauIsBuilding;
uniform float uPlateauHasAlbedoMap;
uniform float uPlateauWindowEmissive;
uniform float uPlateauWindowBloomBoost;
uniform float uPlateauSunAltitudeDeg;
uniform float uPlateauCompatMode;
uniform vec3 uPlateauSkyTopColor;
uniform vec3 uPlateauSkyHorizonColor;
uniform vec3 uPlateauUntexturedWallTint;
uniform vec3 uPlateauUntexturedRoofTint;

uniform int uHeroCutoutCount;
uniform vec4 uHeroCutoutBoxes[${MAX_ACTIVE_HERO_CUTOUTS}];
uniform float uHeroCutoutFeatherM;

uniform sampler2D uLamplightMap;
uniform vec4 uLamplightBounds;
uniform vec2 uLamplightHeightRange;

float plateauHash21(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float plateauBuildingWindowRank(float buildingSeed, float floorIdx, float bayIdx) {
  float bKey = floor(buildingSeed * 4096.0 + 0.5);
  float localRand = plateauHash21(vec2(bKey * 0.371 + bayIdx * 13.7, floorIdx * 19.3 + bKey * 0.193));
  float clusterRand = plateauHash21(vec2(bKey * 0.521 + floor(bayIdx * 0.25) * 7.1, floor(floorIdx * 0.5) * 11.3));
  return mix(localRand, clusterRand, 0.42);
}

vec3 plateauSampleLamplight(vec3 worldPos) {
  if (uPlateauCompatMode > 0.5 || uLamplightBounds.w <= 0.001) {
    return vec3(0.0);
  }
  vec2 uv = (worldPos.xz - uLamplightBounds.xy) / max(1.0, uLamplightBounds.z) + 0.5;
  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) {
    return vec3(0.0);
  }
  vec4 encoded = texture2D(uLamplightMap, uv);
  if (encoded.r + encoded.g + encoded.b <= 0.001) {
    return vec3(0.0);
  }
  float lampY = mix(uLamplightHeightRange.x, uLamplightHeightRange.y, encoded.a);
  float deltaY = abs(worldPos.y - lampY);
  float heightMask = 1.0 - smoothstep(1.5, 3.5, deltaY);
  vec2 edgeDist = min(uv, vec2(1.0) - uv);
  float edgeMask = smoothstep(0.0, 0.06, min(edgeDist.x, edgeDist.y));
  return encoded.rgb * (heightMask * edgeMask * uLamplightBounds.w);
}
`;

export const PLATEAU_CITY_FRAGMENT_COLOR = /* glsl */ `
if (uPlateauIsBuilding > 0.5 && uHeroCutoutCount > 0) {
  for (int i = 0; i < ${MAX_ACTIVE_HERO_CUTOUTS}; i++) {
    if (i >= uHeroCutoutCount) {
      break;
    }
    vec4 box = uHeroCutoutBoxes[i];
    if (
      vPlateauWorldPos.x >= box.x &&
      vPlateauWorldPos.x <= box.z &&
      vPlateauWorldPos.z >= box.y &&
      vPlateauWorldPos.z <= box.w
    ) {
      discard;
    }
  }
}

vec3 plateauN = normalize(vPlateauWorldNormal);
float plateauIsRoof = smoothstep(0.55, 0.78, abs(plateauN.y));
float plateauCamDist = length(cameraPosition - vPlateauWorldPos);
float plateauDetailKeep = 1.0 - smoothstep(140.0, 520.0, plateauCamDist);

// Per-building subtle architectural variation anchored to stable seed
float plateauToneVar = (plateauHash21(vec2(uPlateauBuildingSeed * 1024.0, 5.13)) - 0.5) * 0.14;
vec3 plateauNeutralFallback = mix(
  uPlateauUntexturedWallTint * (1.0 + plateauToneVar),
  uPlateauUntexturedRoofTint * (1.0 + plateauToneVar * 0.6),
  plateauIsRoof
);

// Preserve real PLATEAU LOD2 texture detail while suppressing far-field moire and harsh saturation
vec3 plateauBaseAlbedo = uPlateauHasAlbedoMap > 0.5
  ? mix(plateauNeutralFallback, diffuseColor.rgb, mix(0.58, 1.0, plateauDetailKeep))
  : plateauNeutralFallback;

// Gentle daytime sky Fresnel sheen on upper glass facades (disabled in compat tier)
if (uPlateauIsBuilding > 0.5 && uPlateauCompatMode < 0.5 && plateauIsRoof < 0.5) {
  vec3 plateauViewDir = normalize(cameraPosition - vPlateauWorldPos);
  float plateauNdotV = clamp(dot(plateauN, plateauViewDir), 0.0, 1.0);
  float plateauFresnel = 0.04 + 0.96 * pow(1.0 - plateauNdotV, 5.0);
  vec3 plateauSkyRefl = mix(uPlateauSkyHorizonColor, uPlateauSkyTopColor, clamp(plateauViewDir.y * 0.5 + 0.35, 0.0, 1.0));
  float plateauGlassMask = smoothstep(0.2, 0.85, fract(vPlateauWorldPos.y / 3.4));
  plateauBaseAlbedo = mix(plateauBaseAlbedo, plateauSkyRefl * 0.62, plateauFresnel * plateauGlassMask * 0.28);
}

// Physical linear albedo ceiling: eliminates white ground / blown-out concrete
vec3 plateauMaxAlbedo = uPlateauIsBuilding > 0.5 ? vec3(0.78) : vec3(0.72);
diffuseColor.rgb = clamp(plateauBaseAlbedo, vec3(0.025), plateauMaxAlbedo);
`;

export const PLATEAU_CITY_FRAGMENT_EMISSIVE = /* glsl */ `
if (uPlateauIsBuilding > 0.5 && uPlateauWindowEmissive > 0.001) {
  vec3 plateauEmN = normalize(vPlateauWorldNormal);
  float plateauWallMask = 1.0 - smoothstep(0.45, 0.70, abs(plateauEmN.y));
  if (plateauWallMask > 0.05) {
    // World-space architectural grid immune to oblique PLATEAU UV distortion
    float plateauFloorH = 3.4;
    float plateauBayW = 3.2;
    float plateauHorizCoord = abs(plateauEmN.x) > abs(plateauEmN.z)
      ? vPlateauWorldPos.z
      : vPlateauWorldPos.x;
    float plateauFloorIdx = floor(max(0.0, vPlateauWorldPos.y) / plateauFloorH);
    float plateauBayIdx = floor(plateauHorizCoord / plateauBayW);
    vec2 plateauCellUv = vec2(
      fract(plateauHorizCoord / plateauBayW),
      fract(max(0.0, vPlateauWorldPos.y) / plateauFloorH)
    );

    float plateauInWinX = step(0.16, plateauCellUv.x) * step(plateauCellUv.x, 0.84);
    float plateauInWinY = step(0.24, plateauCellUv.y) * step(plateauCellUv.y, 0.80);
    float plateauWindowPane = plateauInWinX * plateauInWinY;

    if (plateauWindowPane > 0.5) {
      float plateauRank = plateauBuildingWindowRank(uPlateauBuildingSeed, plateauFloorIdx, plateauBayIdx);
      float plateauBuildingActivity = 0.55 + 0.45 * plateauHash21(vec2(uPlateauBuildingSeed * 2048.0, 9.7));
      float plateauThreshold = mix(0.95, 0.22, clamp(uPlateauWindowEmissive * plateauBuildingActivity, 0.0, 1.0));
      float plateauLit = smoothstep(plateauThreshold - 0.04, plateauThreshold + 0.04, plateauRank);

      // Ground-floor retail podium lights up slightly earlier during sunset / blue hour
      float plateauGroundFloor = step(plateauFloorIdx, 1.5);
      plateauLit = max(
        plateauLit,
        plateauGroundFloor * smoothstep(0.14, 0.50, uPlateauWindowEmissive) * step(0.32, plateauRank)
      );

      // Deterministic warm tungsten (2700K), warm office (3500K), cool office (4200K)
      float plateauTempRand = plateauHash21(vec2(uPlateauBuildingSeed * 512.0 + plateauBayIdx * 3.1, plateauFloorIdx * 5.7));
      vec3 plateauWarm2700 = vec3(1.0, 0.72, 0.36);
      vec3 plateauWarm3500 = vec3(1.0, 0.87, 0.64);
      vec3 plateauCool4200 = vec3(0.84, 0.91, 1.0);
      vec3 plateauWinColor = plateauTempRand < 0.48
        ? mix(plateauWarm2700, plateauWarm3500, plateauTempRand / 0.48)
        : mix(plateauWarm3500, plateauCool4200, (plateauTempRand - 0.48) / 0.52);

      // Selective HDR boost on top 25% bright windows so V2-W1-S2 Bloom triggers cleanly at blue_hour/night
      float plateauHighlight = smoothstep(0.75, 0.96, plateauRank);
      float plateauRadiance = uPlateauWindowEmissive * mix(0.85, uPlateauWindowBloomBoost, plateauHighlight);
      totalEmissiveRadiance += plateauWinColor * (plateauLit * plateauWallMask * plateauRadiance);
    }
  }
}

// Height-encoded streetlamp spill (disabled cleanly in compat tier)
float plateauLampWeight = uPlateauIsBuilding > 0.5 ? 0.36 : 0.92;
totalEmissiveRadiance += plateauSampleLamplight(vPlateauWorldPos) * (diffuseColor.rgb * plateauLampWeight);
`;

export interface PlateauCityShaderState {
  readonly presetHint: LightingPresetId;
  readonly sunAltitudeDeg: number;
  readonly windowEmissive: number;
  /** Peak HDR radiance multiplier on highlighted windows (> bloomThreshold at blue_hour/night). */
  readonly windowBloomBoost: number;
  readonly bloomThreshold: number;
  readonly lampGroundGain: number;
  readonly skyTopColor: THREE.Color;
  readonly skyHorizonColor: THREE.Color;
  readonly qualityTier: QualityTier;
  readonly compatMode: boolean;
}

export interface PlateauCityShaderUniforms {
  readonly uPlateauBuildingSeed: { value: number };
  readonly uPlateauIsBuilding: { value: number };
  readonly uPlateauHasAlbedoMap: { value: number };
  readonly uPlateauWindowEmissive: { value: number };
  readonly uPlateauWindowBloomBoost: { value: number };
  readonly uPlateauSunAltitudeDeg: { value: number };
  readonly uPlateauCompatMode: { value: number };
  readonly uPlateauSkyTopColor: { value: THREE.Color };
  readonly uPlateauSkyHorizonColor: { value: THREE.Color };
  readonly uPlateauUntexturedWallTint: { value: THREE.Color };
  readonly uPlateauUntexturedRoofTint: { value: THREE.Color };
  readonly uHeroCutoutCount: { value: number };
  readonly uHeroCutoutBoxes: {
    value: readonly [THREE.Vector4, THREE.Vector4, THREE.Vector4, THREE.Vector4];
  };
  readonly uHeroCutoutFeatherM: { value: number };
  readonly uLamplightMap: { value: THREE.Texture };
  readonly uLamplightBounds: { value: THREE.Vector4 };
  readonly uLamplightHeightRange: { value: THREE.Vector2 };
}

export interface PlateauShaderMaterialBinding {
  readonly material: THREE.MeshStandardMaterial;
  readonly uniforms: PlateauCityShaderUniforms;
  updateState(
    state: PlateauCityShaderState,
    options?: {
      readonly lamplightMap?: HeightEncodedLamplightMap | null;
      readonly heroCutouts?: HeroCutoutUniformValues | null;
    },
  ): void;
}

function createZeroLamplightTexture(registry?: GpuResourceRegistry): THREE.DataTexture {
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
  registry?.trackTexture(tex);
  return tex;
}

/**
 * Computes four-period city shader parameters strictly from astronomical solar altitude.
 * Guarantees HDR window bloom peak exceeds `lookbook.bloomThreshold` during `blue_hour` and `night`,
 * stays zero at `noon`, and disables lamplight / high-cost features on `compat` tier.
 */
export function evaluatePlateauCityShaderStateFromSolar(
  solar: SolarEphemerisResult,
  qualityTier: QualityTier = 'default',
  lookbookOverride?: LightingLookbookParams,
): PlateauCityShaderState {
  const lookbook = lookbookOverride ?? evaluateLightingFromSolar(solar);
  const compatMode = qualityTier === 'compat';

  // Ensure bright night/blue-hour windows cross HDR bloomThreshold (>= 1.45 linear) while noon stays 0.
  const windowBloomBoost = compatMode
    ? 1.05
    : lookbook.presetHint === 'night'
      ? 1.85
      : lookbook.presetHint === 'blue_hour'
        ? 1.65
        : lookbook.presetHint === 'sunset'
          ? 1.35
          : 1.0;

  const windowEmissive = lookbook.windowEmissive < 0.001 ? 0 : lookbook.windowEmissive;
  const lampGroundGain =
    compatMode || lookbook.lampGroundGain < 0.001 ? 0 : lookbook.lampGroundGain;

  return {
    presetHint: lookbook.presetHint,
    sunAltitudeDeg: solar.altitudeDeg,
    windowEmissive,
    windowBloomBoost,
    bloomThreshold: lookbook.bloomThreshold,
    lampGroundGain,
    skyTopColor: new THREE.Color(lookbook.skyTopColorHex),
    skyHorizonColor: new THREE.Color(lookbook.skyHorizonColorHex),
    qualityTier,
    compatMode,
  };
}

export function evaluatePlateauCityShaderStateFromAltitudeDeg(
  altitudeDeg: number,
  qualityTier: QualityTier = 'default',
): PlateauCityShaderState {
  const syntheticSolar: SolarEphemerisResult = {
    timestampUtcIso: '2026-10-15T00:00:00.000Z',
    jstIso: '2026-10-15T09:00:00+09:00',
    altitudeDeg,
    apparentAltitudeDeg: altitudeDeg,
    azimuthDeg: 180,
    sunDirection: {
      x: 0,
      y: Math.sin((altitudeDeg * Math.PI) / 180),
      z: Math.cos((altitudeDeg * Math.PI) / 180),
    },
  };
  return evaluatePlateauCityShaderStateFromSolar(syntheticSolar, qualityTier);
}

export function evaluatePlateauCityShaderStateForPreset(
  preset: LightingPresetId,
  qualityTier: QualityTier = 'default',
): PlateauCityShaderState {
  const solar = computePresetSolarEphemeris(preset);
  return evaluatePlateauCityShaderStateFromSolar(solar, qualityTier);
}

export function evaluatePlateauCityShaderStateForTimestamp(
  dateOrIso: Date | string,
  qualityTier: QualityTier = 'default',
): PlateauCityShaderState {
  const solar = computeSolarEphemeris(dateOrIso);
  return evaluatePlateauCityShaderStateFromSolar(solar, qualityTier);
}

function fract(x: number): number {
  return x - Math.floor(x);
}

function clamp(x: number, minVal: number, maxVal: number): number {
  return Math.max(minVal, Math.min(maxVal, x));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function cpuHash21(px: number, py: number): number {
  let x = fract(px * 0.1031);
  let y = fract(py * 0.1031);
  let z = fract(px * 0.1031);
  const d = x * (y + 33.33) + y * (z + 33.33) + z * (x + 33.33);
  x += d;
  y += d;
  z += d;
  return fract((x + y) * z);
}

/**
 * Deterministic CPU reference matching `PLATEAU_CITY_FRAGMENT_EMISSIVE` for offline unit tests.
 */
export function evaluateBuildingWindowEmissiveCpu(params: {
  readonly buildingSeed: number;
  readonly worldPos: LocalMetricPosition;
  readonly worldNormal: LocalMetricPosition;
  readonly state: PlateauCityShaderState;
}): {
  readonly litMask: number;
  readonly peakLinearRadiance: number;
  readonly exceedsBloomThreshold: boolean;
} {
  const { buildingSeed, worldPos, worldNormal, state } = params;
  if (state.windowEmissive <= 0.001) {
    return { litMask: 0, peakLinearRadiance: 0, exceedsBloomThreshold: false };
  }
  const nLen = Math.hypot(worldNormal.x, worldNormal.y, worldNormal.z) || 1;
  const ny = Math.abs(worldNormal.y / nLen);
  const nx = Math.abs(worldNormal.x / nLen);
  const nz = Math.abs(worldNormal.z / nLen);
  const wallMask = 1 - smoothstep(0.45, 0.7, ny);
  if (wallMask <= 0.05) {
    return { litMask: 0, peakLinearRadiance: 0, exceedsBloomThreshold: false };
  }

  const floorH = 3.4;
  const bayW = 3.2;
  const horiz = nx > nz ? worldPos.z : worldPos.x;
  const floorIdx = Math.floor(Math.max(0, worldPos.y) / floorH);
  const bayIdx = Math.floor(horiz / bayW);
  const cellX = fract(horiz / bayW);
  const cellY = fract(Math.max(0, worldPos.y) / floorH);
  const inWin = cellX >= 0.16 && cellX <= 0.84 && cellY >= 0.24 && cellY <= 0.8;
  if (!inWin) {
    return { litMask: 0, peakLinearRadiance: 0, exceedsBloomThreshold: false };
  }

  const bKey = Math.floor(buildingSeed * 4096 + 0.5);
  const localRand = cpuHash21(bKey * 0.371 + bayIdx * 13.7, floorIdx * 19.3 + bKey * 0.193);
  const clusterRand = cpuHash21(
    bKey * 0.521 + Math.floor(bayIdx * 0.25) * 7.1,
    Math.floor(floorIdx * 0.5) * 11.3,
  );
  const rank = localRand * 0.58 + clusterRand * 0.42;
  const activity = 0.55 + 0.45 * cpuHash21(buildingSeed * 2048, 9.7);
  const threshold = 0.95 + (0.22 - 0.95) * clamp(state.windowEmissive * activity, 0, 1);
  let lit = smoothstep(threshold - 0.04, threshold + 0.04, rank);
  const groundFloor = floorIdx <= 1 ? 1 : 0;
  lit = Math.max(
    lit,
    groundFloor * smoothstep(0.14, 0.5, state.windowEmissive) * (rank >= 0.32 ? 1 : 0),
  );

  const highlight = smoothstep(0.75, 0.96, rank);
  const radiance =
    state.windowEmissive * (0.85 + (state.windowBloomBoost - 0.85) * highlight) * lit * wallMask;
  return {
    litMask: lit,
    peakLinearRadiance: radiance,
    exceedsBloomThreshold: radiance >= state.bloomThreshold,
  };
}

export interface ApplyPlateauCityShaderOptions {
  readonly isBuilding: boolean;
  readonly buildingSeed?: number;
  readonly initialState?: PlateauCityShaderState;
  readonly registry?: GpuResourceRegistry;
  readonly sharedZeroLamplightTexture?: THREE.DataTexture;
  readonly untexturedWallHex?: number;
  readonly untexturedRoofHex?: number;
}

/**
 * Upgrades any Three.js `MeshStandardMaterial` (preserving original PLATEAU LOD2 textures when present)
 * with the unified four-period Tokyo city shader hook (`onBeforeCompile`).
 */
export function applyPlateauCityShaderToMaterial(
  material: THREE.MeshStandardMaterial,
  options: ApplyPlateauCityShaderOptions,
): PlateauShaderMaterialBinding {
  const initial =
    options.initialState ?? evaluatePlateauCityShaderStateForPreset('noon', 'default');
  const zeroTex =
    options.sharedZeroLamplightTexture ?? createZeroLamplightTexture(options.registry);

  const uniforms: PlateauCityShaderUniforms = {
    uPlateauBuildingSeed: { value: options.buildingSeed ?? 0.5 },
    uPlateauIsBuilding: { value: options.isBuilding ? 1.0 : 0.0 },
    uPlateauHasAlbedoMap: { value: material.map ? 1.0 : 0.0 },
    uPlateauWindowEmissive: { value: initial.windowEmissive },
    uPlateauWindowBloomBoost: { value: initial.windowBloomBoost },
    uPlateauSunAltitudeDeg: { value: initial.sunAltitudeDeg },
    uPlateauCompatMode: { value: initial.compatMode ? 1.0 : 0.0 },
    uPlateauSkyTopColor: { value: initial.skyTopColor.clone() },
    uPlateauSkyHorizonColor: { value: initial.skyHorizonColor.clone() },
    uPlateauUntexturedWallTint: {
      value: new THREE.Color(options.untexturedWallHex ?? 0x8e939a),
    },
    uPlateauUntexturedRoofTint: {
      value: new THREE.Color(options.untexturedRoofHex ?? 0x676d75),
    },
    uHeroCutoutCount: { value: 0 },
    uHeroCutoutBoxes: {
      value: [
        new THREE.Vector4(0, 0, 0, 0),
        new THREE.Vector4(0, 0, 0, 0),
        new THREE.Vector4(0, 0, 0, 0),
        new THREE.Vector4(0, 0, 0, 0),
      ],
    },
    uHeroCutoutFeatherM: { value: 0 },
    uLamplightMap: { value: zeroTex },
    uLamplightBounds: { value: new THREE.Vector4(0, 0, 256, 0) },
    uLamplightHeightRange: { value: new THREE.Vector2(15, 60) },
  };

  // Ensure low-glare architectural roughness defaults on raw PLATEAU materials
  material.roughness = Math.max(0.55, Math.min(0.95, material.roughness || 0.78));
  material.metalness = Math.min(0.25, material.metalness || 0.06);

  const kindTag = options.isBuilding ? 'bldg' : 'terrain';
  material.customProgramCacheKey = () =>
    `senkiro_plateau_city_${kindTag}_${initial.compatMode ? 'compat' : 'pbr'}_v2`;

  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${PLATEAU_CITY_VERTEX_PARS}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${PLATEAU_CITY_VERTEX_BODY}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${PLATEAU_CITY_FRAGMENT_PARS}`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>\n${PLATEAU_CITY_FRAGMENT_COLOR}`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>\n${PLATEAU_CITY_FRAGMENT_EMISSIVE}`,
      );
  };
  material.needsUpdate = true;

  return {
    material,
    uniforms,
    updateState(state, updateOpts) {
      uniforms.uPlateauWindowEmissive.value = state.windowEmissive;
      uniforms.uPlateauWindowBloomBoost.value = state.windowBloomBoost;
      uniforms.uPlateauSunAltitudeDeg.value = state.sunAltitudeDeg;
      uniforms.uPlateauCompatMode.value = state.compatMode ? 1.0 : 0.0;
      uniforms.uPlateauSkyTopColor.value.copy(state.skyTopColor);
      uniforms.uPlateauSkyHorizonColor.value.copy(state.skyHorizonColor);
      uniforms.uPlateauHasAlbedoMap.value = material.map ? 1.0 : 0.0;

      const lampMap = updateOpts?.lamplightMap;
      if (!state.compatMode && lampMap?.mapTexture && state.lampGroundGain > 0.001) {
        const center = lampMap.centerXZ;
        uniforms.uLamplightMap.value = lampMap.mapTexture;
        uniforms.uLamplightBounds.value.set(
          center.x,
          center.z,
          lampMap.coverageM,
          state.lampGroundGain,
        );
        uniforms.uLamplightHeightRange.value.set(lampMap.minHeightM, lampMap.maxHeightM);
      } else {
        uniforms.uLamplightMap.value = zeroTex;
        uniforms.uLamplightBounds.value.set(0, 0, 256, 0);
      }

      const cutouts = updateOpts?.heroCutouts;
      if (cutouts) {
        uniforms.uHeroCutoutCount.value = cutouts.count;
        uniforms.uHeroCutoutFeatherM.value = cutouts.featherM;
        for (let i = 0; i < MAX_ACTIVE_HERO_CUTOUTS; i += 1) {
          const src = cutouts.boxes[i];
          const dst = uniforms.uHeroCutoutBoxes.value[i];
          if (src && dst) {
            dst.copy(src);
          }
        }
      }
    },
  };
}

export interface PlateauGlslAuditResult {
  readonly valid: boolean;
  readonly errors: readonly string[];
}

/**
 * Static headless GLSL compliance audit for the unified four-period PLATEAU city shader.
 */
export function validatePlateauCityShaderGlsl(): PlateauGlslAuditResult {
  const errors: string[] = [];
  const vertexSource = `${PLATEAU_CITY_VERTEX_PARS}\n${PLATEAU_CITY_VERTEX_BODY}`;
  const fragmentSource = `${PLATEAU_CITY_FRAGMENT_PARS}\n${PLATEAU_CITY_FRAGMENT_COLOR}\n${PLATEAU_CITY_FRAGMENT_EMISSIVE}`;

  const checkBalanced = (label: string, src: string) => {
    let brace = 0;
    let paren = 0;
    for (let i = 0; i < src.length; i += 1) {
      const c = src[i];
      if (c === '{') {
        brace += 1;
      } else if (c === '}') {
        brace -= 1;
      } else if (c === '(') {
        paren += 1;
      } else if (c === ')') {
        paren -= 1;
      }
      if (brace < 0 || paren < 0) {
        errors.push(`${label}: unbalanced delimiters`);
        return;
      }
    }
    if (brace !== 0 || paren !== 0) {
      errors.push(`${label}: unclosed delimiters (brace=${brace}, paren=${paren})`);
    }
  };

  checkBalanced('vertex', vertexSource);
  checkBalanced('fragment', fragmentSource);

  if (/pow\s*\([^;]*,\s*(?:vec3\s*\(\s*)?(?:2\.2|0\.4545)/.test(fragmentSource)) {
    errors.push('fragment: prohibited manual gamma pow(2.2/0.4545) in linear PBR workflow');
  }
  if (/sRGBTransferOETF|gl_FragColor\s*=/.test(fragmentSource)) {
    errors.push('fragment: prohibited manual sRGB display encoding');
  }

  for (const sym of [
    'uPlateauWindowEmissive',
    'uPlateauWindowBloomBoost',
    'uPlateauCompatMode',
    'uHeroCutoutCount',
    'uHeroCutoutBoxes',
    'plateauSampleLamplight',
    'smoothstep(1.5, 3.5, deltaY)',
  ]) {
    if (!fragmentSource.includes(sym)) {
      errors.push(`fragment: missing required symbol ${sym}`);
    }
  }

  return { valid: errors.length === 0, errors };
}
