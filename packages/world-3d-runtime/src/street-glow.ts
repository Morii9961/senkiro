import type * as THREE from 'three';

/**
 * Open data maps only some of the street lamps. The mapped ones are in the lamplight map; the rest
 * of a Tokyo street is lit by shop fronts and lamps on power poles nobody surveyed. This stands in
 * for them: soft pools about every 24 m on mapped roads and pavements, and nowhere else. It is
 * representative, not a survey.
 */
const POOLS_GLSL = /* glsl */ `
uniform float uSenkStreetNight;
vec2 senkPoolHash(vec2 c) {
  vec3 h = fract(vec3(c.xyx) * vec3(0.1031, 0.1030, 0.0973));
  h += dot(h, h.yzx + 33.33);
  return fract((h.xx + h.yz) * h.zy);
}
vec3 senkStreetPools(vec2 p) {
  const float cell = 24.0;
  vec2 at = floor(p / cell);
  vec3 sum = vec3(0.0);
  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      vec2 c = at + vec2(float(i), float(j));
      vec2 h = senkPoolHash(c);
      vec2 d = p - (c + 0.2 + 0.6 * h) * cell;
      float f = max(0.0, 1.0 - dot(d, d) / 260.0);
      // LED white on most poles, warmer in front of shops.
      vec3 tone = mix(vec3(1.0, 0.9, 0.74), vec3(1.0, 0.7, 0.42), step(0.6, h.x));
      sum += tone * (f * f * (0.45 + 0.75 * h.y));
    }
  }
  return sum;
}
`;

function extend(
  material: THREE.Material,
  key: string,
  night: { value: number },
  body: string,
  world: string,
): void {
  const previous = material.onBeforeCompile;
  const previousKey = material.customProgramCacheKey.call(material);
  material.onBeforeCompile = (shader, renderer) => {
    previous.call(material, shader, renderer);
    shader.uniforms.uSenkStreetNight = night;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${POOLS_GLSL}`)
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
if (uSenkStreetNight > 0.01) {
  vec3 senkAt = ${world};
  ${body}
}`,
      );
  };
  material.customProgramCacheKey = () => `${previousKey}|${key}`;
}

export function applyStreetGlow(material: THREE.Material, night: { value: number }): void {
  extend(
    material,
    'senk-street-glow',
    night,
    'totalEmissiveRadiance += diffuseColor.rgb * senkStreetPools(senkAt.xz) * (0.75 * uSenkStreetNight);',
    'vSenkLightWorldPos',
  );
}

/** The foot of the walls along those streets, fading out by the third floor. */
export function applyStreetGlowOnWalls(material: THREE.Material, night: { value: number }): void {
  extend(
    material,
    'senk-street-glow-wall',
    night,
    `float senkUp = max(0.0, senkAt.y - senkGroundTpY);
  totalEmissiveRadiance += diffuseColor.rgb * senkStreetPools(senkAt.xz + senkWorldN.xz * 4.0)
    * (0.42 * uSenkStreetNight * exp(-senkUp / 5.0) * (1.0 - senkIsRoof));`,
    'vWorldPos',
  );
}
