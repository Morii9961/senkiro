import type { SurfaceClass } from '@senkiro/data-tokyo-3d';
import * as THREE from 'three';

import type {
  ProceduralSurfaceTextureKind,
  SharedCityTextureLibrary,
} from '../city/procedural-textures.ts';
import {
  CITY_MATERIAL_SLOTS,
  type CityMaterialSlotName,
  type CityQualityTier,
  SURFACE_MATERIAL_SPECS,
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
 * WebGL2 Linear PBR Ground Surface & Underpass Cutout Shader (`W2-S2` M2).
 *
 * Addresses Lab A Symptoms #1 (White Ground), #3 (Z-fighting / Moiré), and #4 (Weak Blue Hour):
 * - Low-saturation realistic physical albedos (`[0.03, 0.82]` linear) with zero additive bias.
 * - Distance-attenuated high-frequency micro-grain to eliminate far-field texture shimmer.
 * - Height-encoded overhead streetlamp illumination (`mask = 1 - smoothstep(1.5, 3.5, Δy)`)
 *   guaranteeing zero cross-level bleed between depressed Ome-Kaido road and elevated O-Guard rail deck.
 * - Fresnel sky reflection on water surfaces (`mat_city_surface_water`).
 */

export const CITY_SURFACE_VERTEX_PARS = /* glsl */ `
varying vec3 vSurfaceWorldPos;
varying vec3 vSurfaceWorldNormal;
`;

export const CITY_SURFACE_VERTEX_BODY = /* glsl */ `
vec4 surfaceWorldPosition = modelMatrix * vec4(transformed, 1.0);
vSurfaceWorldPos = surfaceWorldPosition.xyz;
vSurfaceWorldNormal = normalize(mat3(modelMatrix) * objectNormal);
`;

export const CITY_SURFACE_FRAGMENT_PARS = /* glsl */ `
varying vec3 vSurfaceWorldPos;
varying vec3 vSurfaceWorldNormal;

uniform vec3 uSurfaceBaseTint;
uniform float uIsWaterSurface;
uniform vec3 uSkyTopColor;
uniform vec3 uSkyHorizonColor;
uniform float uLampReceiverWeight;
${GLSL_HEIGHT_ENCODED_LAMP_UNIFORMS}
${GLSL_HEIGHT_ENCODED_LAMP_FUNCTION}
`;

export const CITY_SURFACE_FRAGMENT_COLOR = /* glsl */ `
float surfCamDist = length(cameraPosition - vSurfaceWorldPos);
// Attenuate high-frequency surface texture contrast beyond 140 m to eliminate moire shimmer
float surfDetailKeep = 1.0 - smoothstep(120.0, 420.0, surfCamDist);
vec3 surfShaded = mix(uSurfaceBaseTint, diffuseColor.rgb, mix(0.45, 1.0, surfDetailKeep));

if (uIsWaterSurface > 0.5) {
  vec3 waterViewDir = normalize(cameraPosition - vSurfaceWorldPos);
  vec3 waterN = normalize(vSurfaceWorldNormal);
  float waterNdotV = clamp(dot(waterN, waterViewDir), 0.0, 1.0);
  float waterFresnel = 0.02 + 0.98 * pow(1.0 - waterNdotV, 5.0);
  vec3 waterSky = mix(uSkyHorizonColor, uSkyTopColor, 0.45);
  surfShaded = mix(surfShaded, waterSky * 0.78, waterFresnel * 0.82);
}

// Physical albedo ceiling guardrail: never emit pure white ground
diffuseColor.rgb = clamp(surfShaded, vec3(0.025), vec3(0.74));
`;

export const CITY_SURFACE_FRAGMENT_EMISSIVE = /* glsl */ `
totalEmissiveRadiance += sampleHeightEncodedLampRadiance(vSurfaceWorldPos, uLampReceiverWeight) * diffuseColor.rgb;
`;

const SURFACE_CLASS_TO_TEXTURE_KIND: Readonly<Record<SurfaceClass, ProceduralSurfaceTextureKind>> =
  Object.freeze({
    terrain: 'urban_earth',
    road: 'asphalt',
    sidewalk: 'concrete_tile',
    curb: 'curb_stone',
    rail_bed: 'ballast',
    water: 'water_ripple',
    plaza: 'plaza_paver',
  });

export interface CitySurfaceMaterialHandle {
  readonly materialSlot: CityMaterialSlotName;
  readonly material: THREE.MeshStandardMaterial;
  readonly uniforms: {
    readonly uSurfaceBaseTint: { value: THREE.Color };
    readonly uIsWaterSurface: { value: number };
    readonly uSkyTopColor: { value: THREE.Color };
    readonly uSkyHorizonColor: { value: THREE.Color };
    readonly uLampReceiverWeight: { value: number };
    readonly uLampMap: { value: THREE.Texture };
    readonly uHasLampMap: { value: number };
    readonly uLampGroundGain: { value: number };
    readonly uLampBoundsXZ: { value: THREE.Vector4 };
    readonly uLampHeightRange: { value: THREE.Vector2 };
  };
  updateLighting(state: CityLightingUniformState): void;
  dispose(): void;
}

export interface CitySurfaceMaterialOptions {
  readonly qualityTier?: CityQualityTier;
  readonly initialLighting?: CityLightingUniformState;
}

function buildSurfaceMaterialInternal(
  materialSlot: CityMaterialSlotName,
  baseColorHex: number,
  roughness: number,
  metalness: number,
  textureKind: ProceduralSurfaceTextureKind,
  isWater: boolean,
  lampReceiverWeight: number,
  useVertexColors: boolean,
  textureLibrary: SharedCityTextureLibrary,
  options: CitySurfaceMaterialOptions,
): CitySurfaceMaterialHandle {
  const tier = options.qualityTier ?? textureLibrary.tier;
  const initial = options.initialLighting ?? createCityLightingStateForPreset('noon', tier);
  const texSet = textureLibrary.sets[textureKind];
  const zeroTex = getSharedZeroDataTexture();
  const halfExt = Math.max(1, initial.lampMap.halfExtentM);

  const uniforms: CitySurfaceMaterialHandle['uniforms'] = {
    uSurfaceBaseTint: { value: new THREE.Color(baseColorHex) },
    uIsWaterSurface: { value: isWater ? 1.0 : 0.0 },
    uSkyTopColor: { value: initial.skyTopColor.clone() },
    uSkyHorizonColor: { value: initial.skyHorizonColor.clone() },
    uLampReceiverWeight: { value: lampReceiverWeight },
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

  // NOTE: Color textures carry their physical sRGB albedo directly; keep material.color neutral white
  // multiplier only on textured buckets where texture is already calibrated, or tinted lightly.
  const material = new THREE.MeshStandardMaterial({
    name: materialSlot,
    color: 0xffffff,
    map: texSet.albedoMap,
    roughnessMap: texSet.roughnessMap,
    normalMap: texSet.normalMap,
    roughness,
    metalness,
    vertexColors: useVertexColors,
    side: THREE.FrontSide,
  });

  material.customProgramCacheKey = () => `senkiro_city_surface_${materialSlot}_${tier}_v1`;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${CITY_SURFACE_VERTEX_PARS}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${CITY_SURFACE_VERTEX_BODY}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${CITY_SURFACE_FRAGMENT_PARS}`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>\n${CITY_SURFACE_FRAGMENT_COLOR}`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>\n${CITY_SURFACE_FRAGMENT_EMISSIVE}`,
      );
  };

  return {
    materialSlot,
    material,
    uniforms,
    updateLighting(state: CityLightingUniformState) {
      uniforms.uSkyTopColor.value.copy(state.skyTopColor);
      uniforms.uSkyHorizonColor.value.copy(state.skyHorizonColor);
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

/**
 * Creates a linear-PBR material for one of the 7 co-triangulated `SurfaceClass` categories.
 */
export function createCitySurfaceMaterial(
  surface: SurfaceClass,
  textureLibrary: SharedCityTextureLibrary,
  options: CitySurfaceMaterialOptions = {},
): CitySurfaceMaterialHandle {
  const spec = SURFACE_MATERIAL_SPECS[surface];
  const textureKind = SURFACE_CLASS_TO_TEXTURE_KIND[surface];
  const lampWeight =
    surface === 'road' || surface === 'sidewalk' || surface === 'plaza'
      ? 1.0
      : surface === 'curb'
        ? 0.85
        : surface === 'rail_bed'
          ? 0.25
          : surface === 'water'
            ? 0.4
            : 0.55;

  return buildSurfaceMaterialInternal(
    spec.materialSlot,
    spec.baseColorHex,
    spec.roughness,
    spec.metalness,
    textureKind,
    surface === 'water',
    lampWeight,
    true,
    textureLibrary,
    options,
  );
}

/**
 * Creates the linear-PBR material for recessed underpass retaining walls & sunken floors (`CutoutShellBoundary`).
 */
export function createCityCutoutMaterial(
  textureLibrary: SharedCityTextureLibrary,
  options: CitySurfaceMaterialOptions = {},
): CitySurfaceMaterialHandle {
  return buildSurfaceMaterialInternal(
    CITY_MATERIAL_SLOTS.cutoutWall,
    0x5e6268,
    0.88,
    0.02,
    'concrete_tile',
    false,
    0.9,
    false,
    textureLibrary,
    options,
  );
}
