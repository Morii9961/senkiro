import type * as THREE from 'three';

/** Canopy tubes in bay coordinates (X along the track, Z across), from the platform bay model. */
const TUBE_Y_M = 3.42;
const TUBE_Z_M = 2.39;
const TUBE_X_M = 3;
const TUBE_HALF_M = 2.14;

function extend(
  material: THREE.MeshStandardMaterial,
  key: string,
  change: (shader: THREE.WebGLProgramParametersWithUniforms) => void,
): void {
  const previous = material.onBeforeCompile;
  const previousKey = material.customProgramCacheKey.call(material);
  material.onBeforeCompile = (shader, renderer) => {
    previous.call(material, shader, renderer);
    change(shader);
  };
  material.customProgramCacheKey = () => `${previousKey}|${key}`;
}

/**
 * Standing seams are a few centimetres wide. Once a pixel covers several of them their steep sides
 * beat against the pixel grid and draw zebra stripes, so the sheet is shaded as one plane from there
 * on: normals turn towards the plane of the roof and the sheen widens with the pixel.
 */
export function calmFarNormals(material: THREE.MeshStandardMaterial): void {
  extend(material, 'senk-calm-roof', (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <normal_fragment_maps>',
      `#include <normal_fragment_maps>
{
  vec3 senkEyeWorld = cameraPosition - vSenkLightWorldPos;
  float senkPixelM = max(length(dFdx(vViewPosition)), length(dFdy(vViewPosition)));
  float senkCalm = smoothstep(0.004, 0.015, senkPixelM);
  vec3 senkPlane = (viewMatrix * vec4(0.0, senkEyeWorld.y > 0.0 ? 1.0 : -1.0, 0.0, 0.0)).xyz;
  normal = normalize(mix(normal, senkPlane, senkCalm));
  nonPerturbedNormal = normal;
  roughnessFactor = max(roughnessFactor, mix(0.5, 0.82, senkCalm));
  metalnessFactor *= mix(1.0, 0.45, senkCalm);
}`,
    );
  });
}

/**
 * Honed granite: every slab took its polish a little differently, between 0.22 and 0.42. The sky
 * photo that lights the scene knows no canopy, so little of it is left in the sheen.
 */
export function polishStone(material: THREE.MeshStandardMaterial): void {
  extend(material, 'senk-honed-stone', (shader) => {
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
{
  vec2 senkSlab = floor(vSenkLightWorldPos.xz / vec2(0.62, 0.41));
  float senkPolish = fract(sin(dot(senkSlab, vec2(41.31, 289.17))) * 24634.6345);
  float senkStonePixel = max(length(dFdx(vViewPosition)), length(dFdy(vViewPosition)));
  float senkFarCalm = smoothstep(0.06, 0.28, senkStonePixel);
  senkPolish = mix(senkPolish, 0.5, smoothstep(0.12, 0.5, senkStonePixel));
  normal = normalize(mix(normal, nonPerturbedNormal, senkFarCalm * 0.85));
  roughnessFactor = mix(0.30, 0.48, senkPolish);
}`,
      )
      .replace(
        '#include <lights_fragment_maps>',
        '#include <lights_fragment_maps>\nradiance *= 0.3;',
      );
  });
}

/** Worn stone mirrors the tubes above it as soft streaks, strongest at a grazing view. */
export function reflectCanopyTubes(
  material: THREE.MeshStandardMaterial,
  glow: { value: number },
): void {
  extend(material, 'senk-tube-floor', (shader) => {
    shader.uniforms.uSenkTubeGlow = glow;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
#ifndef USE_INSTANCING
attribute vec3 aPlatCoord;
attribute vec3 aPlatTangent;
#endif
varying vec3 vSenkBay;
varying vec3 vSenkBayEye;`,
      )
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
#ifdef USE_INSTANCING
{
  mat4 senkBay = modelMatrix * instanceMatrix;
  vec3 senkToEye = cameraPosition - (senkBay * vec4(transformed, 1.0)).xyz;
  vSenkBay = transformed;
  vSenkBayEye = vec3(
    dot(senkToEye, senkBay[0].xyz) / dot(senkBay[0].xyz, senkBay[0].xyz),
    dot(senkToEye, senkBay[1].xyz) / dot(senkBay[1].xyz, senkBay[1].xyz),
    dot(senkToEye, senkBay[2].xyz) / dot(senkBay[2].xyz, senkBay[2].xyz)
  );
}
#else
{
  vec3 senkWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;
  vec3 senkToEye = cameraPosition - senkWorld;
  vec3 senkT = normalize(aPlatTangent);
  vec3 senkUp = vec3(0.0, 1.0, 0.0);
  vec3 senkRight = normalize(cross(senkT, senkUp));
  vSenkBay = vec3(aPlatCoord.x, 0.0, aPlatCoord.y);
  vSenkBayEye = vec3(
    dot(senkToEye, senkT),
    dot(senkToEye, senkUp),
    dot(senkToEye, senkRight) * aPlatCoord.z
  );
}
#endif`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform float uSenkTubeGlow;\nvarying vec3 vSenkBay;\nvarying vec3 vSenkBayEye;',
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
{
  vec3 senkRay = normalize(vSenkBayEye);
  if (senkRay.y > 0.02) {
    float senkT = (${TUBE_Y_M.toFixed(2)} - vSenkBay.y) / senkRay.y;
    vec2 senkHit = vSenkBay.xz - senkRay.xz * senkT;
    float senkAlong = abs(abs(mod(senkHit.x + 6.0, 12.0) - 6.0) - ${TUBE_X_M.toFixed(1)}) - ${TUBE_HALF_M.toFixed(2)};
    float senkAcross = abs(senkHit.y) - ${TUBE_Z_M.toFixed(2)};
    // The stone is not polished: the image of a tube widens with its distance from the surface.
    float senkBlur = 0.07 + 0.085 * senkT;
    float senkStreak = exp(-(senkAcross * senkAcross) / (senkBlur * senkBlur))
      * (1.0 - smoothstep(-senkBlur, senkBlur, senkAlong));
    float senkFresnel = 0.035 + 0.965 * pow(1.0 - senkRay.y, 5.0);
    vec2 senkStone = floor(vSenkBay.xz / vec2(0.6, 0.3));
    float senkWear = 0.55 + 0.45 * fract(sin(dot(senkStone, vec2(12.9898, 78.233))) * 43758.5453);
    totalEmissiveRadiance += vec3(1.0, 0.95, 0.86) *
      (uSenkTubeGlow * senkWear * senkFresnel * senkStreak * 0.58 / (0.3 + senkBlur));
  }
}`,
      );
  });
}
