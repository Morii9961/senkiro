import * as THREE from 'three';

import {
  type BuildingDistrictArchetype,
  type CityQualityTier,
  DISTRICT_FACADE_SPECS,
} from '../city/types.ts';
import {
  GLSL_HEIGHT_ENCODED_LAMP_FUNCTION,
  GLSL_HEIGHT_ENCODED_LAMP_UNIFORMS,
} from './glsl-validation.ts';
import {
  type CityLightingUniformState,
  createCityLightingStateForPreset,
  getSharedZeroDataTexture,
} from './lighting-uniforms.ts';

/**
 * WebGL2 Linear PBR Tokyo City Facade Shader (`W2-S2` M2).
 *
 * Compatible with Three.js `0.187.0` `MeshStandardMaterial` linear workflow:
 * 1. Metric facade module grid (`floorHeightM` x `bayWidthM` from `aBuildingMeta`) -> zero stretching.
 * 2. Single-layer room depth parallax (Interior Mapping) inside each window opening.
 * 3. Deterministic curtain/blind drop & glass roughness mask (`0.08..0.14` glass vs `0.44..0.86` masonry)
 *    with Schlick Fresnel sky tint reflection.
 * 4. Stable-seed night window emissive system driven by solar altitude (`uWindowEmissive`) and
 *    immutable `(buildingSeed, floorIndex, bayIndex)` — camera switches never re-randomize.
 * 5. Height-encoded streetlamp spill on ground-level facades (zero elevated cross-level bleed).
 */

export const CITY_FACADE_VERTEX_PARS = /* glsl */ `
attribute vec4 aBuildingMeta;
varying vec2 vCityMetricUv;
varying vec4 vCityBuildingMeta;
varying vec3 vCityWorldPos;
varying vec3 vCityWorldNormal;
`;

export const CITY_FACADE_VERTEX_BODY = /* glsl */ `
vCityMetricUv = uv;
vCityBuildingMeta = aBuildingMeta;
vec4 cityWorldPosition = modelMatrix * vec4(transformed, 1.0);
vCityWorldPos = cityWorldPosition.xyz;
vCityWorldNormal = normalize(mat3(modelMatrix) * objectNormal);
`;

export const CITY_FACADE_FRAGMENT_PARS = /* glsl */ `
varying vec2 vCityMetricUv;
varying vec4 vCityBuildingMeta;
varying vec3 vCityWorldPos;
varying vec3 vCityWorldNormal;

uniform vec3 uCityWallColor;
uniform vec3 uCityMullionColor;
uniform vec2 uCityWindowRatio;
uniform float uCityWallRoughness;
uniform float uCityGlassRoughness;
uniform float uCityNightActivityBias;
uniform float uWindowEmissive;
uniform vec3 uSkyTopColor;
uniform vec3 uSkyHorizonColor;
uniform float uEnableInteriorParallax;
${GLSL_HEIGHT_ENCODED_LAMP_UNIFORMS}

float cityHash21(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float cityWindowSeed(float buildingSeed, float floorIdx, float bayIdx) {
  float bId = floor(buildingSeed * 4096.0 + 0.5);
  return cityHash21(vec2(bId * 0.371 + bayIdx * 13.7, floorIdx * 19.3 + bId * 0.193));
}
${GLSL_HEIGHT_ENCODED_LAMP_FUNCTION}
`;

export const CITY_FACADE_FRAGMENT_COLOR = /* glsl */ `
float cityBuildingSeed = vCityBuildingMeta.x;
float cityFloorH = max(2.2, vCityBuildingMeta.y);
float cityBayW = max(1.8, vCityBuildingMeta.z);
float cityArchetype = vCityBuildingMeta.w;

// Bridge structures (archetype >= 3.5) skip architectural windows and use ribbed steel/concrete finish
bool cityIsBridge = cityArchetype > 3.5;

float cityBayIdx = floor(vCityMetricUv.x / cityBayW);
float cityFloorIdx = floor(vCityMetricUv.y / cityFloorH);
vec2 cityCellUv = vec2(fract(vCityMetricUv.x / cityBayW), fract(vCityMetricUv.y / cityFloorH));

// Per-building subtle tint variation strictly inside physical linear albedo bounds [0.03, 0.82]
float cityToneVar = (cityHash21(vec2(cityBuildingSeed * 1024.0, 3.17)) - 0.5) * 0.16;
vec3 cityBaseWall = clamp(uCityWallColor * (1.0 + cityToneVar), vec3(0.03), vec3(0.76));

// Ground floor podium darker stone/retail plinth
float cityIsGroundFloor = step(cityFloorIdx, 0.5);
cityBaseWall = mix(cityBaseWall, cityBaseWall * 0.72, cityIsGroundFloor * 0.65);

// Window aperture mask
vec2 cityHalfWin = uCityWindowRatio * 0.5;
vec2 cityWinMin = vec2(0.5 - cityHalfWin.x, 0.52 - cityHalfWin.y);
vec2 cityWinMax = vec2(0.5 + cityHalfWin.x, 0.52 + cityHalfWin.y);
vec2 cityInMin = step(cityWinMin, cityCellUv);
vec2 cityInMax = step(cityCellUv, cityWinMax);
float cityIsWindow = cityIsBridge ? 0.0 : (cityInMin.x * cityInMin.y * cityInMax.x * cityInMax.y);

// Thin mullion frame around window opening
vec2 cityFrameMin = step(cityWinMin - vec2(0.045, 0.055), cityCellUv);
vec2 cityFrameMax = step(cityCellUv, cityWinMax + vec2(0.045, 0.055));
float cityIsFrame = cityIsBridge ? 0.0 : clamp((cityFrameMin.x * cityFrameMin.y * cityFrameMax.x * cityFrameMax.y) - cityIsWindow, 0.0, 1.0);

// Normalized UV inside the window glass pane [0..1]
vec2 cityWinLocalUv = clamp((cityCellUv - cityWinMin) / max(vec2(0.001), cityWinMax - cityWinMin), 0.0, 1.0);

// Deterministic per-room attributes (stable across camera switches)
float cityRoomRand = cityWindowSeed(cityBuildingSeed, cityFloorIdx, cityBayIdx);
float cityRoomTempRand = cityWindowSeed(cityBuildingSeed + 0.17, cityFloorIdx + 7.0, cityBayIdx + 11.0);
float cityBlindDrop = smoothstep(0.35, 0.92, cityWindowSeed(cityBuildingSeed + 0.31, cityFloorIdx + 3.0, cityBayIdx + 5.0)) * 0.62;
float cityIsBlind = step(1.0 - cityBlindDrop, cityWinLocalUv.y);

// Single-layer Interior Mapping (room depth parallax) in wall tangent frame
vec3 cityViewDirW = normalize(cameraPosition - vCityWorldPos);
vec3 cityN = normalize(vCityWorldNormal);
vec3 cityUp = vec3(0.0, 1.0, 0.0);
vec3 cityTangent = normalize(cross(cityUp, cityN) + vec3(0.0001, 0.0, 0.0));
vec3 cityViewLocal = vec3(
  dot(-cityViewDirW, cityTangent),
  dot(-cityViewDirW, cityUp),
  max(0.18, abs(dot(-cityViewDirW, cityN)))
);
float cityRoomDepth = 1.45;
vec2 cityParallaxOffset = (cityViewLocal.xy / cityViewLocal.z) * (cityRoomDepth * 0.32 * uEnableInteriorParallax);
vec2 cityBackWallUv = clamp(cityWinLocalUv + cityParallaxOffset, 0.0, 1.0);
float cityInteriorAO = 0.42 + 0.58 * (1.0 - abs(cityBackWallUv.x - 0.5) * 0.9) * (0.55 + 0.45 * cityBackWallUv.y);

// Fresnel sky reflection on glass panes
float cityNdotV = clamp(dot(cityN, cityViewDirW), 0.0, 1.0);
float cityFresnel = 0.04 + 0.96 * pow(1.0 - cityNdotV, 5.0);
vec3 citySkyRefl = mix(uSkyHorizonColor, uSkyTopColor, clamp(cityViewDirW.y * 0.5 + 0.35, 0.0, 1.0));
vec3 cityGlassBase = mix(vec3(0.04, 0.055, 0.075) * cityInteriorAO, vec3(0.24, 0.23, 0.21), cityIsBlind * 0.65);
vec3 cityGlassColor = mix(cityGlassBase, citySkyRefl * 0.72, cityFresnel * (1.0 - cityIsBlind * 0.5));

// Subtle horizontal concrete slab line between floors
float citySlabLine = smoothstep(0.0, 0.04, cityCellUv.y) * smoothstep(1.0, 0.96, cityCellUv.y);
vec3 cityMasonry = mix(uCityMullionColor * 0.75, cityBaseWall, citySlabLine);

vec3 cityFinalAlbedo = mix(cityMasonry, uCityMullionColor, cityIsFrame);
cityFinalAlbedo = mix(cityFinalAlbedo, cityGlassColor, cityIsWindow);

diffuseColor.rgb = clamp(cityFinalAlbedo, vec3(0.03), vec3(0.82));
`;

export const CITY_FACADE_FRAGMENT_ROUGHNESS = /* glsl */ `
float cityGlassRough = mix(uCityGlassRoughness, 0.58, cityIsBlind * 0.75);
roughnessFactor = mix(uCityWallRoughness, cityGlassRough, cityIsWindow);
`;

export const CITY_FACADE_FRAGMENT_EMISSIVE = /* glsl */ `
if (!cityIsBridge && cityIsWindow > 0.5 && uWindowEmissive > 0.001) {
  // Staggered activation by solar altitude + archetype activity bias:
  // Commercial/station floors light earlier at sunset/blue hour; residential fills in across twilight.
  float cityClusterRand = cityWindowSeed(cityBuildingSeed, floor(cityFloorIdx * 0.5), floor(cityBayIdx * 0.25));
  float cityCombinedRank = mix(cityRoomRand, cityClusterRand, 0.42);
  float cityOnThreshold = mix(0.96, 0.14, clamp(uWindowEmissive * (0.62 + 0.52 * uCityNightActivityBias), 0.0, 1.0));
  float cityLitMask = smoothstep(cityOnThreshold - 0.04, cityOnThreshold + 0.04, cityCombinedRank);

  // Ground-floor storefronts stay active earliest during blue hour
  cityLitMask = max(cityLitMask, cityIsGroundFloor * smoothstep(0.15, 0.55, uWindowEmissive) * step(0.28, cityRoomRand));

  // Warm tungsten (2700K), warm office fluorescent (3500K), neutral white (4200K)
  vec3 cityWarm2700 = vec3(1.0, 0.72, 0.36);
  vec3 cityWarm3500 = vec3(1.0, 0.86, 0.62);
  vec3 cityOffice4200 = vec3(0.86, 0.92, 1.0);
  vec3 cityWindowTint = cityRoomTempRand < 0.45
    ? mix(cityWarm2700, cityWarm3500, cityRoomTempRand / 0.45)
    : mix(cityWarm3500, cityOffice4200, (cityRoomTempRand - 0.45) / 0.55);

  // Blind attenuates interior luminance softly; interior depth shades top/bottom
  float cityBlindAtten = mix(1.0, 0.42, cityIsBlind);
  float cityRoomShade = 0.65 + 0.35 * cityInteriorAO;
  totalEmissiveRadiance += cityWindowTint * (cityLitMask * uWindowEmissive * cityBlindAtten * cityRoomShade * 1.15);
}

// Height-encoded streetlamp spill on street-level facade walls (zero bleed to elevated viaducts)
totalEmissiveRadiance += sampleHeightEncodedLampRadiance(vCityWorldPos, 0.38) * diffuseColor.rgb;
`;

export interface CityFacadeMaterialHandle {
  readonly archetype: BuildingDistrictArchetype;
  readonly material: THREE.MeshStandardMaterial;
  readonly uniforms: {
    readonly uCityWallColor: { value: THREE.Color };
    readonly uCityMullionColor: { value: THREE.Color };
    readonly uCityWindowRatio: { value: THREE.Vector2 };
    readonly uCityWallRoughness: { value: number };
    readonly uCityGlassRoughness: { value: number };
    readonly uCityNightActivityBias: { value: number };
    readonly uWindowEmissive: { value: number };
    readonly uSkyTopColor: { value: THREE.Color };
    readonly uSkyHorizonColor: { value: THREE.Color };
    readonly uEnableInteriorParallax: { value: number };
    readonly uLampMap: { value: THREE.Texture };
    readonly uHasLampMap: { value: number };
    readonly uLampGroundGain: { value: number };
    readonly uLampBoundsXZ: { value: THREE.Vector4 };
    readonly uLampHeightRange: { value: THREE.Vector2 };
  };
  updateLighting(state: CityLightingUniformState): void;
  dispose(): void;
}

export interface CityFacadeMaterialOptions {
  readonly qualityTier?: CityQualityTier;
  readonly initialLighting?: CityLightingUniformState;
}

/**
 * Creates a linear-PBR WebGL2 Three.js `MeshStandardMaterial` for a Tokyo district facade archetype.
 */
export function createCityFacadeMaterial(
  archetype: BuildingDistrictArchetype,
  options: CityFacadeMaterialOptions = {},
): CityFacadeMaterialHandle {
  const tier = options.qualityTier ?? 'default';
  const spec = DISTRICT_FACADE_SPECS[archetype];
  const initial = options.initialLighting ?? createCityLightingStateForPreset('noon', tier);

  const zeroTex = getSharedZeroDataTexture();
  const halfExt = Math.max(1, initial.lampMap.halfExtentM);

  const uniforms: CityFacadeMaterialHandle['uniforms'] = {
    uCityWallColor: { value: new THREE.Color(spec.wallColorHex) },
    uCityMullionColor: { value: new THREE.Color(spec.mullionColorHex) },
    uCityWindowRatio: { value: new THREE.Vector2(spec.windowWidthRatio, spec.windowHeightRatio) },
    uCityWallRoughness: { value: spec.wallRoughness },
    uCityGlassRoughness: { value: spec.glassRoughness },
    uCityNightActivityBias: { value: spec.nightActivityBias },
    uWindowEmissive: { value: initial.windowEmissive },
    uSkyTopColor: { value: initial.skyTopColor.clone() },
    uSkyHorizonColor: { value: initial.skyHorizonColor.clone() },
    uEnableInteriorParallax: { value: tier === 'compat' ? 0.0 : 1.0 },
    uLampMap: { value: initial.lampMap.texture ?? zeroTex },
    uHasLampMap: { value: tier !== 'compat' && initial.lampMap.texture !== null ? 1.0 : 0.0 },
    uLampGroundGain: { value: initial.lampGroundGain },
    uLampBoundsXZ: {
      value: new THREE.Vector4(
        initial.lampMap.centerX,
        initial.lampMap.centerZ,
        halfExt,
        1 / (2 * halfExt),
      ),
    },
    uLampHeightRange: {
      value: new THREE.Vector2(
        initial.lampMap.heightMinM,
        Math.max(1, initial.lampMap.heightMaxM - initial.lampMap.heightMinM),
      ),
    },
  };

  const material = new THREE.MeshStandardMaterial({
    name: spec.materialSlot,
    color: spec.wallColorHex,
    roughness: spec.wallRoughness,
    metalness: spec.wallMetalness,
    side: THREE.FrontSide,
  });

  material.customProgramCacheKey = () => `senkiro_city_facade_${archetype}_${tier}_v1`;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${CITY_FACADE_VERTEX_PARS}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${CITY_FACADE_VERTEX_BODY}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${CITY_FACADE_FRAGMENT_PARS}`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>\n${CITY_FACADE_FRAGMENT_COLOR}`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>\n${CITY_FACADE_FRAGMENT_ROUGHNESS}`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>\n${CITY_FACADE_FRAGMENT_EMISSIVE}`,
      );
  };

  return {
    archetype,
    material,
    uniforms,
    updateLighting(state: CityLightingUniformState) {
      uniforms.uWindowEmissive.value = state.windowEmissive;
      uniforms.uSkyTopColor.value.copy(state.skyTopColor);
      uniforms.uSkyHorizonColor.value.copy(state.skyHorizonColor);
      uniforms.uEnableInteriorParallax.value = state.qualityTier === 'compat' ? 0.0 : 1.0;

      const allowLamp = state.qualityTier !== 'compat' && state.lampMap.texture !== null;
      uniforms.uLampMap.value =
        allowLamp && state.lampMap.texture ? state.lampMap.texture : zeroTex;
      uniforms.uHasLampMap.value = allowLamp ? 1.0 : 0.0;
      uniforms.uLampGroundGain.value = allowLamp ? state.lampGroundGain : 0.0;

      const he = Math.max(1, state.lampMap.halfExtentM);
      uniforms.uLampBoundsXZ.value.set(
        state.lampMap.centerX,
        state.lampMap.centerZ,
        he,
        1 / (2 * he),
      );
      uniforms.uLampHeightRange.value.set(
        state.lampMap.heightMinM,
        Math.max(1, state.lampMap.heightMaxM - state.lampMap.heightMinM),
      );
    },
    dispose() {
      material.dispose();
    },
  };
}
