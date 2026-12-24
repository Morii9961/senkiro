import type { BuildingRecord } from '@senkiro/city-3d-core';
import * as THREE from 'three';

import type { GpuResourceRegistry } from '../gpu/lifecycle.ts';
import type { SkyGradientUniforms } from '../lighting/physical-atmosphere.ts';
import { SKY_GRADIENT_GLSL_CHUNK, skyPaletteAt } from '../lighting/sky-palette.ts';
import { INTERIOR_PARALLAX_GLSL_CHUNK } from '../shaders/interior-parallax.ts';
import {
  BUILT_SURFACE_GLSL_CHUNK,
  type BuiltSurfaceConfig,
  DEFAULT_BUILT_SURFACE_CONFIG,
} from './built-surface-shader.ts';
import type { GroundPbrSetId, RealWorldPbrLibrary } from './strict-pbr-library.ts';

/**
 * Single-draw-call `SENK3D v1` building tile material and real-photo ground/rail PBR materials
 * (`P3.5-3D-V3-W1-S2` M1).
 *
 * Building tiles carry per-vertex `aFacade` (1–6 = Poly Haven PBR layers in DataArrayTexture,
 * 7 = glass curtain wall with Ray-Boxed interior parallax) and `aBldg` (building record index).
 * Per-building linear base color & ground T.P. elevation are packed into a compact `RGBA32F`
 * lookup DataTexture so an entire 256 m city tile renders in one draw call.
 */

export const CITY_BUILDING_METADATA_ROW_WIDTH = 256;

function srgbByteToLinear(byteVal: number): number {
  const c = Math.max(0, Math.min(255, byteVal)) / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

/**
 * Packs `SENK3D v1` `BuildingRecord[]` into an `RGBAFloat` lookup texture indexed by `aBldg`:
 * - RGB: building linear base color (decoded from `baseColorRgba8` sRGB or linear workflow bytes)
 * - A: `groundTpM` (orthometric base elevation in metres, used by 12 cm wall-foot contact AO)
 */
export function buildBuildingMetadataTexture(
  records: readonly BuildingRecord[],
  registry?: GpuResourceRegistry,
): THREE.DataTexture {
  const count = Math.max(1, records.length);
  const width = CITY_BUILDING_METADATA_ROW_WIDTH;
  const height = Math.max(1, Math.ceil(count / width));
  const data = new Float32Array(width * height * 4);

  for (let i = 0; i < records.length; i += 1) {
    const rec = records[i];
    if (!rec) {
      continue;
    }
    const rgba = rec.baseColorRgba8 >>> 0;
    const rByte = (rgba >>> 24) & 0xff;
    const gByte = (rgba >>> 16) & 0xff;
    const bByte = (rgba >>> 8) & 0xff;

    const offset = i * 4;
    data[offset] = srgbByteToLinear(rByte);
    data[offset + 1] = srgbByteToLinear(gByte);
    data[offset + 2] = srgbByteToLinear(bByte);
    data[offset + 3] = rec.groundTpM ?? 0;
  }

  // Fallback entry 0 when an empty record list is supplied (neutral architectural stone linear)
  if (records.length === 0) {
    data[0] = 0.45;
    data[1] = 0.44;
    data[2] = 0.42;
    data[3] = 0;
  }

  const tex = new THREE.DataTexture(data, width, height, THREE.RGBAFormat, THREE.FloatType);
  tex.colorSpace = THREE.NoColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  registry?.trackTexture(tex);
  return tex;
}

export interface CityBuildingMaterialUniforms {
  uBuildingAlbedoArray: { value: THREE.DataArrayTexture };
  uBuildingNormalArray: { value: THREE.DataArrayTexture };
  uBuildingRoughnessArray: { value: THREE.DataArrayTexture };
  uBuildingLayerScales: { value: THREE.Vector2[] };
  uBuildingMetaTex: { value: THREE.DataTexture };
  uBuildingMetaTexSize: { value: THREE.Vector2 };
  uBuiltContactAoHeightM: { value: number };
  uBuiltContactAoStrength: { value: number };
  uBuiltMicroBevelRadiusM: { value: number };
  uBuiltMicroBevelStrength: { value: number };
  uBuiltPatinaStrength: { value: number };
  uRoofOrthoAtlas: { value: THREE.Texture | null };
  uRoofOrthoBounds: { value: THREE.Vector4 };
  uRoofOrthoBlend: { value: number };
  uSunAltitudeDeg: { value: number };
  uInteriorEmissiveGain: { value: number };
  uInteriorFloorHeightM: { value: number };
  uInteriorBayWidthM: { value: number };
  uSkyZenith: { value: THREE.Color };
  uSkyHorizon: { value: THREE.Color };
  uSkyGlow: { value: THREE.Color };
  uSkyShape: { value: THREE.Vector3 };
  uSkySunDir: { value: THREE.Vector3 };
  uPunchedWindowStrength: { value: number };
}

export interface CityBuildingMaterialOptions {
  readonly library: RealWorldPbrLibrary;
  readonly metadataTexture: THREE.DataTexture;
  readonly builtSurface?: Partial<BuiltSurfaceConfig>;
  readonly roofOrthoAtlas?: THREE.Texture | null;
  /** `[minX, minZ, spanX, spanZ]` in scene metres for the tile's GSI aerial ortho atlas. */
  readonly roofOrthoBoundsM?: readonly [number, number, number, number] | null;
  readonly initialSunAltitudeDeg?: number;
  readonly floorHeightM?: number;
  readonly bayWidthM?: number;
  readonly registry?: GpuResourceRegistry;
}

export const CITY_BUILDING_VERTEX_PARS = /* glsl */ `
attribute float aFacade;
attribute float aBldg;

varying float vFacadeClass;
varying float vBuildingId;
varying vec2 vMetricUv;
varying vec3 vWorldPos;
varying vec3 vWorldNormal;
varying vec3 vWorldTangent;
varying vec3 vWorldBitangent;
`;

export const CITY_BUILDING_VERTEX_BODY = /* glsl */ `
vFacadeClass = aFacade;
vBuildingId = aBldg;
vMetricUv = uv;

vec4 senkWorldPos = modelMatrix * vec4(transformed, 1.0);
vWorldPos = senkWorldPos.xyz;
vec3 senkWorldN = normalize(mat3(modelMatrix) * objectNormal);
vWorldNormal = senkWorldN;

// Construct stable architectural wall tangent frame (+tangent horizontal, +bitangent vertical)
vec3 senkUpRef = abs(senkWorldN.y) < 0.92 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
vec3 senkTangent = normalize(cross(senkUpRef, senkWorldN));
vWorldTangent = senkTangent;
vWorldBitangent = normalize(cross(senkWorldN, senkTangent));
`;

export const CITY_BUILDING_FRAGMENT_PARS = /* glsl */ `
precision highp sampler2DArray;

uniform sampler2DArray uBuildingAlbedoArray;
uniform sampler2DArray uBuildingNormalArray;
uniform sampler2DArray uBuildingRoughnessArray;
uniform vec2 uBuildingLayerScales[6];
uniform sampler2D uBuildingMetaTex;
uniform vec2 uBuildingMetaTexSize;
uniform float uPunchedWindowStrength;
uniform vec3 uSkySunDir;

varying float vFacadeClass;
varying float vBuildingId;
varying vec2 vMetricUv;
varying vec3 vWorldPos;
varying vec3 vWorldNormal;
varying vec3 vWorldTangent;
varying vec3 vWorldBitangent;

${BUILT_SURFACE_GLSL_CHUNK}

${INTERIOR_PARALLAX_GLSL_CHUNK}

${SKY_GRADIENT_GLSL_CHUNK}

/** Panes never hang exactly in one plane: each mirrors a slightly different piece of sky. */
vec3 senkPaneNormal(vec3 n, vec3 t, vec3 b, vec2 uvM, float buildingId) {
  vec2 pane = floor(uvM / vec2(max(1.8, uInteriorBayWidthM), max(2.6, uInteriorFloorHeightM)));
  float a = senkInteriorHash21(pane * 1.37 + buildingId * 0.713);
  float c = senkInteriorHash21(pane * 2.11 + buildingId * 0.317 + 9.7);
  float near = 1.0 - smoothstep(0.35, 1.4, senkInteriorPixelM);
  return normalize(n + (t * (a - 0.5) + b * (c - 0.5)) * 0.022 * near);
}

vec4 fetchBuildingMetadata(float buildingId) {
  float idx = floor(max(0.0, buildingId) + 0.5);
  float width = max(1.0, uBuildingMetaTexSize.x);
  float col = mod(idx, width);
  float row = floor(idx / width);
  vec2 metaUv = (vec2(col, row) + 0.5) / uBuildingMetaTexSize;
  return texture(uBuildingMetaTex, metaUv);
}
`;

export const CITY_BUILDING_FRAGMENT_COLOR_BODY = /* glsl */ `
vec4 senkMeta = fetchBuildingMetadata(vBuildingId);
vec3 senkBldgColorLinear = senkMeta.rgb;
float senkGroundTpY = senkMeta.a;
vec3 senkWorldN = normalize(vWorldNormal);
vec3 senkTangent = normalize(vWorldTangent);
vec3 senkBitangent = normalize(vWorldBitangent);
vec2 senkMetricUv = vMetricUv;
// Surveys file the steep faces of a tapering tower under "roof", and an aerial photo smeared over
// one is a pale blank. High above the street a leaning face is a curtain wall.
bool senkLeans = senkWorldN.y > 0.035 && senkWorldN.y < 0.6 && vWorldPos.y - senkGroundTpY > 14.0;
if (senkLeans) {
  senkTangent = normalize(vec3(-senkWorldN.z, 0.0, senkWorldN.x));
  senkBitangent = cross(senkWorldN, senkTangent);
  senkBitangent *= sign(senkBitangent.y);
  senkMetricUv = vec2(dot(vWorldPos, senkTangent), vWorldPos.y - senkGroundTpY);
}
// Taken before any branch, where derivatives are defined; the window frames use it to stay smooth.
senkInteriorPixelM = max(0.002, max(length(dFdx(senkMetricUv)), length(dFdy(senkMetricUv))));

int senkFacadeId = senkLeans ? 7 : int(floor(vFacadeClass + 0.5));
bool senkIsGlassCurtain = (senkFacadeId == 7);
int senkLayerIdx = clamp(senkFacadeId - 1, 0, 5);
vec2 senkPhysSize = max(vec2(0.25), uBuildingLayerScales[senkLayerIdx]);
vec2 senkTiledUv = senkMetricUv / senkPhysSize;

vec3 senkBeveledN = applyBuiltSurfaceMicroBevelNormal(vWorldPos, senkWorldN);
float senkIsRoof = (senkFacadeId == 6) ? 1.0 : smoothstep(0.62, 0.84, senkWorldN.y);
vec3 senkWorldViewDir = normalize(cameraPosition - vWorldPos);

// Tangent-space view direction for Ray-Boxed interior rooms
vec3 senkViewDirTS = vec3(
  dot(senkWorldViewDir, senkTangent),
  dot(senkWorldViewDir, senkBitangent),
  dot(senkWorldViewDir, senkBeveledN)
);

vec3 senkTexLinear = texture(uBuildingAlbedoArray, vec3(senkTiledUv, float(senkLayerIdx))).rgb;
float senkRoughSample = texture(uBuildingRoughnessArray, vec3(senkTiledUv, float(senkLayerIdx))).g;
vec3 senkNormalTS = texture(uBuildingNormalArray, vec3(senkTiledUv, float(senkLayerIdx))).xyz * 2.0 - 1.0;

// Exact W0 neutral-gray building diffuse direct tint: albedo = buildingColorLinear * texLinear / 0.2158605
vec3 senkAlbedo = applyMeanNormalizedBuildingTint(senkBldgColorLinear, senkTexLinear);
float senkRoughness = clamp(senkRoughSample, 0.08, 0.96);

// Roof GSI aerial ortho photo blending
senkAlbedo = blendRoofWithGsiOrtho(senkAlbedo, vWorldPos, senkIsRoof);

// Built-surface 12 cm plinth contact AO + restrained weathering patina
float senkContactAo = computeBuiltSurfaceContactAo(vWorldPos.y, senkGroundTpY);
applyBuiltSurfacePatina(vWorldPos, senkGroundTpY, vBuildingId, senkIsRoof, senkAlbedo, senkRoughness);
senkAlbedo *= senkContactAo;

// Evaluate Ray-Boxed interior room parallax on glass curtain walls (aFacade == 7)
// and upper-storey punched windows on vertical walls (aFacade 1..5).
vec3 senkInteriorEmissive = vec3(0.0);
// Share of glass in this pixel and how strongly it mirrors: coated curtain walls more than sashes.
float senkGlassShare = 0.0;
float senkGlassF0 = 0.04;
if (senkIsGlassCurtain) {
  InteriorParallaxResult senkGlass = evaluateRayBoxedInterior(
    senkMetricUv,
    senkViewDirTS,
    vBuildingId,
    1.0
  );
  vec3 mullionAlbedo = senkBldgColorLinear * 0.22 * senkContactAo;
  // Glass has no colour of its own in daylight: the pane is dark, and the sky in it is a reflection.
  senkAlbedo = mix(mullionAlbedo, vec3(0.012, 0.015, 0.018), senkGlass.windowMask);
  senkAlbedo = mix(senkAlbedo, vec3(0.03, 0.032, 0.036), senkGlass.frameMask);
  senkRoughness = mix(0.32, senkGlass.glassRoughness, senkGlass.windowMask);
  senkInteriorEmissive = senkGlass.interiorRadiance * senkGlass.windowMask;
  senkGlassShare = senkGlass.windowMask;
  senkGlassF0 = 0.17;
} else if (senkIsRoof < 0.25 && uPunchedWindowStrength > 0.01 && (vWorldPos.y - senkGroundTpY) > 3.2) {
  InteriorParallaxResult senkWin = evaluateRayBoxedInterior(
    senkMetricUv,
    senkViewDirTS,
    vBuildingId,
    0.0
  );
  float winWeight = senkWin.windowMask * clamp(uPunchedWindowStrength, 0.0, 1.0);
  senkAlbedo = mix(senkAlbedo, vec3(0.014, 0.016, 0.018), winWeight);
  senkRoughness = mix(senkRoughness, senkWin.glassRoughness, winWeight);
  senkAlbedo = mix(senkAlbedo, vec3(0.035, 0.037, 0.04), senkWin.frameMask);
  senkRoughness = mix(senkRoughness, 0.42, senkWin.frameMask);
  senkInteriorEmissive = senkWin.interiorRadiance * winWeight;
  senkGlassShare = winWeight;
  senkGlassF0 = 0.09;
}

diffuseColor.rgb = senkAlbedo;
`;

export const CITY_BUILDING_FRAGMENT_ROUGHNESS_BODY = /* glsl */ `
roughnessFactor = senkRoughness;
`;

export const CITY_BUILDING_FRAGMENT_NORMAL_BODY = /* glsl */ `
if (!senkIsGlassCurtain) {
  vec3 senkPerturbedWorldN = normalize(
    senkTangent * (senkNormalTS.x * 0.85) +
    senkBitangent * (senkNormalTS.y * 0.85) +
    senkBeveledN * max(0.25, senkNormalTS.z)
  );
  normal = normalize((viewMatrix * vec4(senkPerturbedWorldN, 0.0)).xyz);
} else {
  vec3 senkPaneN = senkPaneNormal(senkBeveledN, senkTangent, senkBitangent, senkMetricUv, vBuildingId);
  normal = normalize((viewMatrix * vec4(senkPaneN, 0.0)).xyz);
}
`;

export const CITY_BUILDING_FRAGMENT_EMISSIVE_BODY = /* glsl */ `
totalEmissiveRadiance += senkInteriorEmissive;
`;

/** Runs once the material is set up and before any light is added. */
export const CITY_BUILDING_FRAGMENT_GLASS_F0_BODY = /* glsl */ `
material.specularColor = mix(material.specularColor, vec3(senkGlassF0), senkGlassShare);
material.specularColorBlended = mix(material.specularColorBlended, vec3(senkGlassF0), senkGlassShare);
`;

/**
 * Panes mirror the sky of the scene, not the photo of another sky that lights the walls. Around the
 * lower floors other buildings stand in front of it.
 */
export const CITY_BUILDING_FRAGMENT_GLASS_SKY_BODY = /* glsl */ `
#if defined( RE_IndirectSpecular )
if (senkGlassShare > 0.01) {
  vec3 senkMirrorDir = reflect(-senkWorldViewDir, inverseTransformDirection(normal, viewMatrix));
  float senkSkyline = clamp((24.0 - (vWorldPos.y - senkGroundTpY)) / 46.0, -0.04, 0.46);
  radiance = mix(
    radiance, senkMirroredSky(senkMirrorDir, normalize(uSkySunDir), senkSkyline), senkGlassShare);
}
#endif
`;

/**
 * Returns self-contained GLSL ES 3.00 shader snippets representing the full city building shader
 * pipeline for static syntax verification and shader inspection.
 */
export function buildCityBuildingShaderSources(): {
  readonly vertexGlsl: string;
  readonly fragmentGlsl: string;
} {
  const vertexGlsl = /* glsl */ `#version 300 es
precision highp float;
uniform mat4 modelMatrix;
uniform mat4 viewMatrix;
uniform mat4 projectionMatrix;
in vec3 position;
in vec3 normal;
in vec2 uv;
${CITY_BUILDING_VERTEX_PARS}
void main() {
  vec3 transformed = position;
  vec3 objectNormal = normal;
  ${CITY_BUILDING_VERTEX_BODY}
  gl_Position = projectionMatrix * viewMatrix * senkWorldPos;
}
`;

  const fragmentGlsl = /* glsl */ `#version 300 es
precision highp float;
uniform mat4 viewMatrix;
uniform vec3 cameraPosition;
out vec4 fragColor;
${CITY_BUILDING_FRAGMENT_PARS}
void main() {
  vec4 diffuseColor = vec4(1.0);
  float roughnessFactor = 0.8;
  vec3 normal = normalize((viewMatrix * vec4(vWorldNormal, 0.0)).xyz);
  vec3 totalEmissiveRadiance = vec3(0.0);
  ${CITY_BUILDING_FRAGMENT_COLOR_BODY}
  ${CITY_BUILDING_FRAGMENT_ROUGHNESS_BODY}
  ${CITY_BUILDING_FRAGMENT_NORMAL_BODY}
  ${CITY_BUILDING_FRAGMENT_EMISSIVE_BODY}
  fragColor = vec4(diffuseColor.rgb + totalEmissiveRadiance, 1.0);
}
`;

  return { vertexGlsl, fragmentGlsl };
}

export interface CityBuildingMaterialHandle {
  readonly material: THREE.MeshStandardMaterial;
  readonly uniforms: CityBuildingMaterialUniforms;
  setSunAltitudeDeg(altitudeDeg: number): void;
  /** Brightness of lit rooms, 1 by default. */
  setInteriorEmissiveGain(gain: number): void;
  /** Takes over the scene's sky; its values are read every frame. */
  bindSky(sky: SkyGradientUniforms, sunDirection: { value: THREE.Vector3 }): void;
  setRoofOrthoAtlas(
    texture: THREE.Texture | null,
    boundsM: readonly [number, number, number, number] | null,
    blend?: number,
  ): void;
  dispose(): void;
}

/**
 * Creates a single-draw-call WebGL2 `MeshStandardMaterial` for `SENK3D v1` building meshes using
 * the 6-layer Poly Haven `DataArrayTexture`, exact `0.2158605` direct tint, `built-surface`
 * 12 cm contact AO + 2.9 mm micro-bevel + patina, roof GSI ortho blending, and Ray-Boxed interior
 * room parallax / curtains.
 */
export function createCityBuildingMaterial(
  options: CityBuildingMaterialOptions,
): CityBuildingMaterialHandle {
  const cfg: BuiltSurfaceConfig = {
    ...DEFAULT_BUILT_SURFACE_CONFIG,
    ...options.builtSurface,
  };

  const layerScales = options.library.buildingLayerPhysicalSizesM.map(
    ([w, h]) => new THREE.Vector2(w, h),
  );
  while (layerScales.length < 6) {
    layerScales.push(new THREE.Vector2(2, 2));
  }

  const metaImg = options.metadataTexture.image as { width?: number; height?: number } | undefined;
  const metaSize = new THREE.Vector2(
    metaImg?.width ?? CITY_BUILDING_METADATA_ROW_WIDTH,
    metaImg?.height ?? 1,
  );

  const bounds = options.roofOrthoBoundsM;
  const roofOrthoBounds = bounds
    ? new THREE.Vector4(
        bounds[0],
        bounds[1],
        bounds[2] > 0 ? 1 / bounds[2] : 0,
        bounds[3] > 0 ? 1 / bounds[3] : 0,
      )
    : new THREE.Vector4(0, 0, 0, 0);

  const noon = skyPaletteAt(45);
  const uniforms: CityBuildingMaterialUniforms = {
    uBuildingAlbedoArray: { value: options.library.buildingAlbedoArray },
    uBuildingNormalArray: { value: options.library.buildingNormalArray },
    uBuildingRoughnessArray: { value: options.library.buildingRoughnessArray },
    uBuildingLayerScales: { value: layerScales },
    uBuildingMetaTex: { value: options.metadataTexture },
    uBuildingMetaTexSize: { value: metaSize },
    uBuiltContactAoHeightM: { value: cfg.contactAoHeightM },
    uBuiltContactAoStrength: { value: cfg.contactAoStrength },
    uBuiltMicroBevelRadiusM: { value: cfg.microBevelRadiusM },
    uBuiltMicroBevelStrength: { value: cfg.microBevelStrength },
    uBuiltPatinaStrength: { value: cfg.patinaStrength },
    uRoofOrthoAtlas: { value: options.roofOrthoAtlas ?? null },
    uRoofOrthoBounds: { value: roofOrthoBounds },
    uRoofOrthoBlend: { value: options.roofOrthoAtlas ? cfg.roofOrthoBlend : 0 },
    uSunAltitudeDeg: { value: options.initialSunAltitudeDeg ?? 25 },
    uInteriorEmissiveGain: { value: 1.0 },
    uInteriorFloorHeightM: { value: options.floorHeightM ?? 3.6 },
    uInteriorBayWidthM: { value: options.bayWidthM ?? 2.1 },
    uSkyZenith: { value: new THREE.Color(...noon.zenith) },
    uSkyHorizon: { value: new THREE.Color(...noon.horizon) },
    uSkyGlow: { value: new THREE.Color(...noon.glow) },
    uSkyShape: { value: new THREE.Vector3(noon.glowAmount, noon.glowFalloff, noon.riseFalloff) },
    uSkySunDir: { value: new THREE.Vector3(0, 1, 0) },
    uPunchedWindowStrength: { value: 0.72 },
  };

  const material = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.85,
    metalness: 0.04,
  });
  material.customProgramCacheKey = () => 'senkiro-v3-city-building-pbr-v2';

  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);

    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${CITY_BUILDING_VERTEX_PARS}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${CITY_BUILDING_VERTEX_BODY}`);

    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${CITY_BUILDING_FRAGMENT_PARS}`)
      .replace('#include <map_fragment>', CITY_BUILDING_FRAGMENT_COLOR_BODY)
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>\n${CITY_BUILDING_FRAGMENT_ROUGHNESS_BODY}`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>\n${CITY_BUILDING_FRAGMENT_NORMAL_BODY}`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>\n${CITY_BUILDING_FRAGMENT_EMISSIVE_BODY}`,
      )
      .replace(
        '#include <lights_physical_fragment>',
        `#include <lights_physical_fragment>\n${CITY_BUILDING_FRAGMENT_GLASS_F0_BODY}`,
      )
      .replace(
        '#include <lights_fragment_maps>',
        `#include <lights_fragment_maps>\n${CITY_BUILDING_FRAGMENT_GLASS_SKY_BODY}`,
      );
  };

  options.registry?.trackMaterial(material);

  let disposed = false;
  return {
    material,
    uniforms,
    setInteriorEmissiveGain(gain: number) {
      uniforms.uInteriorEmissiveGain.value = Math.max(0, gain);
    },
    setSunAltitudeDeg(altitudeDeg: number) {
      uniforms.uSunAltitudeDeg.value = altitudeDeg;
    },
    bindSky(sky, sunDirection) {
      Object.assign(uniforms, sky, { uSkySunDir: sunDirection });
    },
    setRoofOrthoAtlas(texture, boundsM, blend = cfg.roofOrthoBlend) {
      uniforms.uRoofOrthoAtlas.value = texture;
      if (texture && boundsM && boundsM[2] > 0 && boundsM[3] > 0) {
        uniforms.uRoofOrthoBounds.value.set(boundsM[0], boundsM[1], 1 / boundsM[2], 1 / boundsM[3]);
        uniforms.uRoofOrthoBlend.value = blend;
      } else {
        uniforms.uRoofOrthoBounds.value.set(0, 0, 0, 0);
        uniforms.uRoofOrthoBlend.value = 0;
      }
    },
    dispose() {
      if (disposed) {
        return;
      }
      disposed = true;
      if (options.registry) {
        options.registry.untrackAndDisposeMaterial(material);
      } else {
        material.dispose();
      }
    },
  };
}

export interface GroundSurfaceMaterialSet {
  readonly materials: Readonly<Record<GroundPbrSetId, THREE.MeshStandardMaterial>>;
  dispose(): void;
}

/**
 * Creates the 4 real-photo ground & rail PBR `MeshStandardMaterial`s directly backed by verified
 * Poly Haven textures (`asphalt_worn`, `pavers_tactile`, `gravel_ballast`, `metal_plate_brushed`).
 *
 * Explicitly honors W0 manifest semantics:
 * - `pavers_tactile` is real interlocking concrete pavers (no fake tactile bumps synthesized)
 * - `metal_plate_brushed` is real treaded metal plate
 * - Original sRGB diffuse colors are preserved without neutral-gray division.
 */
export function createGroundSurfaceMaterials(
  library: RealWorldPbrLibrary,
  registry?: GpuResourceRegistry,
): GroundSurfaceMaterialSet {
  const buildMat = (
    id: GroundPbrSetId,
    metalness: number,
    roughnessScale: number,
    normalStrength: number,
  ): THREE.MeshStandardMaterial => {
    const triplet = library.groundSets[id];
    const mat = new THREE.MeshStandardMaterial({
      name: `senk-ground-${id}`,
      map: triplet.diffuseMap,
      normalMap: triplet.normalMap,
      normalScale: new THREE.Vector2(normalStrength, normalStrength),
      roughnessMap: triplet.roughnessMap,
      roughness: roughnessScale,
      metalness,
    });
    mat.userData.physicalSizeM = triplet.physicalSizeM;
    mat.userData.polyHavenId = triplet.entry.polyHavenId;
    mat.userData.manifestNotes = triplet.entry.notes;
    registry?.trackMaterial(mat);
    return mat;
  };

  const materials: Record<GroundPbrSetId, THREE.MeshStandardMaterial> = {
    asphalt_worn: buildMat('asphalt_worn', 0.0, 0.94, 0.9),
    pavers_tactile: buildMat('pavers_tactile', 0.0, 0.9, 0.85),
    gravel_ballast: buildMat('gravel_ballast', 0.0, 0.96, 1.0),
    metal_plate_brushed: buildMat('metal_plate_brushed', 0.82, 0.62, 0.95),
  };

  let disposed = false;
  return {
    materials,
    dispose() {
      if (disposed) {
        return;
      }
      disposed = true;
      for (const mat of Object.values(materials)) {
        if (registry) {
          registry.untrackAndDisposeMaterial(mat);
        } else {
          mat.dispose();
        }
      }
    },
  };
}
