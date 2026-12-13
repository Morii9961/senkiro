import * as THREE from 'three';

import type { SharedCityTextureLibrary } from '../city/procedural-textures.ts';
import { CITY_MATERIAL_SLOTS, type CityQualityTier } from '../city/types.ts';
import { getSharedZeroDataTexture } from './lighting-uniforms.ts';

/**
 * WebGL2 Linear PBR Roof Shader with Authorized Aerial Blend + Seamless Procedural Fallback (`W2-S2` M2).
 *
 * - Supports blending an optional authorized aerial roof texture (`THREE.SRGBColorSpace`)
 *   within distance/quality budget gates (`600 m` default / `900 m` high; disabled in `compat`).
 * - When the aerial texture is absent, fails with HTTP 404, or exceeds distance budget,
 *   `uHasAerialMap` cleanly drops to `0.0` and renders metric procedural waterproof membrane
 *   + parapet edge AO weathering with zero thrown errors and linear albedo <= 0.82.
 */

export const CITY_ROOF_VERTEX_PARS = /* glsl */ `
varying vec2 vRoofAerialUv;
varying vec3 vRoofWorldPos;
`;

export const CITY_ROOF_VERTEX_BODY = /* glsl */ `
vRoofAerialUv = uv;
vec4 roofWorldPosition = modelMatrix * vec4(transformed, 1.0);
vRoofWorldPos = roofWorldPosition.xyz;
`;

export const CITY_ROOF_FRAGMENT_PARS = /* glsl */ `
varying vec2 vRoofAerialUv;
varying vec3 vRoofWorldPos;

uniform sampler2D uAerialRoofMap;
uniform float uHasAerialRoofMap;
uniform float uAerialRoofBlend;
uniform float uAerialMaxDistM;
uniform float uAerialFadeBandM;
`;

export const CITY_ROOF_FRAGMENT_COLOR = /* glsl */ `
// Metric procedural roof seam + subtle parapet perimeter AO so fallback roofs look crisp
vec2 roofEdgeDist = min(vRoofAerialUv, vec2(1.0) - vRoofAerialUv);
float roofEdgeAo = mix(0.76, 1.0, smoothstep(0.0, 0.08, min(roofEdgeDist.x, roofEdgeDist.y)));
vec2 roofTile = fract(vRoofWorldPos.xz * 0.25);
float roofSeam = smoothstep(0.0, 0.025, roofTile.x) * smoothstep(0.0, 0.025, roofTile.y);
vec3 proceduralRoofColor = diffuseColor.rgb * roofEdgeAo * mix(0.88, 1.0, roofSeam);

vec3 finalRoofColor = proceduralRoofColor;
if (uHasAerialRoofMap > 0.5 && uAerialRoofBlend > 0.001) {
  float camDist = length(cameraPosition - vRoofWorldPos);
  float distFade = 1.0 - smoothstep(
    max(10.0, uAerialMaxDistM - uAerialFadeBandM),
    max(20.0, uAerialMaxDistM),
    camDist
  );
  vec4 aerialSample = texture2D(uAerialRoofMap, clamp(vRoofAerialUv, vec2(0.0), vec2(1.0)));
  // Three.js decodes SRGBColorSpace textures to linear automatically; guard against white blowout
  vec3 clampedAerial = clamp(aerialSample.rgb, vec3(0.03), vec3(0.78));
  float mixWeight = clamp(uAerialRoofBlend * distFade * aerialSample.a, 0.0, 1.0);
  finalRoofColor = mix(proceduralRoofColor, clampedAerial * roofEdgeAo, mixWeight);
}
diffuseColor.rgb = clamp(finalRoofColor, vec3(0.03), vec3(0.82));
`;

export interface CityRoofMaterialHandle {
  readonly material: THREE.MeshStandardMaterial;
  readonly uniforms: {
    readonly uAerialRoofMap: { value: THREE.Texture };
    readonly uHasAerialRoofMap: { value: number };
    readonly uAerialRoofBlend: { value: number };
    readonly uAerialMaxDistM: { value: number };
    readonly uAerialFadeBandM: { value: number };
  };
  /** Binds or removes an authorized aerial roof texture; `null` cleanly falls back to procedural. */
  setAerialMap(texture: THREE.Texture | null, blendStrength?: number): void;
  /** Zero-throw 404 / load-failure handler that immediately activates procedural fallback. */
  handleAerialTextureError(): void;
  /** Updates distance gate when camera distance or quality tier changes. */
  setQualityTier(tier: CityQualityTier): void;
  readonly isUsingProceduralFallback: boolean;
  dispose(): void;
}

export interface CityRoofMaterialOptions {
  readonly qualityTier?: CityQualityTier;
  readonly aerialRoofMap?: THREE.Texture | null;
  readonly aerialBlend?: number;
}

function maxAerialDistForTier(tier: CityQualityTier): number {
  switch (tier) {
    case 'compat':
      return 0;
    case 'default':
      return 600;
    case 'high':
      return 900;
  }
}

/**
 * Creates the linear-PBR roof material (`mat_city_roof_procedural`) with optional aerial blend
 * and zero-error procedural fallback.
 */
export function createCityRoofMaterial(
  textureLibrary: SharedCityTextureLibrary,
  options: CityRoofMaterialOptions = {},
): CityRoofMaterialHandle {
  let currentTier: CityQualityTier = options.qualityTier ?? textureLibrary.tier;
  let boundAerialMap: THREE.Texture | null = options.aerialRoofMap ?? null;
  const zeroTex = getSharedZeroDataTexture();

  if (boundAerialMap && boundAerialMap.colorSpace !== THREE.SRGBColorSpace) {
    boundAerialMap.colorSpace = THREE.SRGBColorSpace;
  }

  const roofSet = textureLibrary.sets.roof_membrane;
  const material = new THREE.MeshStandardMaterial({
    name: CITY_MATERIAL_SLOTS.roofProcedural,
    color: 0xb6b8bc,
    map: roofSet.albedoMap,
    roughnessMap: roofSet.roughnessMap,
    normalMap: roofSet.normalMap,
    roughness: 0.88,
    metalness: 0.04,
    side: THREE.FrontSide,
  });

  const canUseAerial = (): boolean => currentTier !== 'compat' && boundAerialMap !== null;

  const uniforms: CityRoofMaterialHandle['uniforms'] = {
    uAerialRoofMap: { value: canUseAerial() && boundAerialMap ? boundAerialMap : zeroTex },
    uHasAerialRoofMap: { value: canUseAerial() ? 1.0 : 0.0 },
    uAerialRoofBlend: { value: options.aerialBlend ?? 0.72 },
    uAerialMaxDistM: { value: maxAerialDistForTier(currentTier) },
    uAerialFadeBandM: { value: 120.0 },
  };

  material.customProgramCacheKey = () => `senkiro_city_roof_${currentTier}_v1`;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${CITY_ROOF_VERTEX_PARS}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${CITY_ROOF_VERTEX_BODY}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${CITY_ROOF_FRAGMENT_PARS}`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>\n${CITY_ROOF_FRAGMENT_COLOR}`,
      );
  };

  const syncUniforms = () => {
    const active = canUseAerial();
    uniforms.uAerialRoofMap.value = active && boundAerialMap ? boundAerialMap : zeroTex;
    uniforms.uHasAerialRoofMap.value = active ? 1.0 : 0.0;
    uniforms.uAerialMaxDistM.value = maxAerialDistForTier(currentTier);
  };

  return {
    material,
    uniforms,
    setAerialMap(texture: THREE.Texture | null, blendStrength?: number) {
      boundAerialMap = texture;
      if (boundAerialMap && boundAerialMap.colorSpace !== THREE.SRGBColorSpace) {
        boundAerialMap.colorSpace = THREE.SRGBColorSpace;
      }
      if (blendStrength !== undefined && Number.isFinite(blendStrength)) {
        uniforms.uAerialRoofBlend.value = Math.max(0, Math.min(1, blendStrength));
      }
      syncUniforms();
    },
    handleAerialTextureError() {
      boundAerialMap = null;
      syncUniforms();
    },
    setQualityTier(tier: CityQualityTier) {
      currentTier = tier;
      syncUniforms();
    },
    get isUsingProceduralFallback() {
      return !canUseAerial();
    },
    dispose() {
      material.dispose();
    },
  };
}
