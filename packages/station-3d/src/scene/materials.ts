import { MeshBasicMaterial, MeshStandardMaterial } from 'three';

/** Seam spacing is in the shared maquette coordinate system, never a texture or a survey. */
export function deckMaterial() {
  const material = new MeshStandardMaterial({ roughness: 0.88 });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = `varying vec3 vDeckPosition;
varying float vDeckSurface;
varying float vDeckRoot;
${shader.vertexShader}`.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      vDeckPosition = position;
      vDeckSurface = 0.0;
      vDeckRoot = (1.0 - abs(normal.y)) * (1.0 - smoothstep(-.5, .25, position.y));
      #ifdef USE_INSTANCING
        vDeckPosition = (instanceMatrix * vec4(position, 1.0)).xyz;
        vDeckSurface = step(1.0, min(length(instanceMatrix[0].xyz), length(instanceMatrix[2].xyz)))
          * (1.0 - step(.48, length(instanceMatrix[1].xyz)));
      #endif`,
    );
    shader.fragmentShader = `varying vec3 vDeckPosition;
varying float vDeckSurface;
varying float vDeckRoot;
${shader.fragmentShader}`.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      vec2 tile = vDeckPosition.xz / 2.5;
      vec2 aa = max(fwidth(tile), vec2(.0001));
      vec2 distanceToSeam = abs(fract(tile + .5) - .5);
      vec2 seam = 1.0 - smoothstep(vec2(.012), vec2(.012) + aa, distanceToSeam);
      float resolved = 1.0 - smoothstep(.055, .16, max(aa.x, aa.y));
      float grain = sin(vDeckPosition.x * 2.7) * sin(vDeckPosition.z * 2.1) * .009;
      diffuseColor.rgb *= 1.0 - vDeckSurface * (max(seam.x, seam.y) * resolved * .13 + grain + vDeckRoot * .19);`,
    );
  };
  material.customProgramCacheKey = () => 'senkiro-washi-deck';
  return material;
}

export function contactMaterial() {
  const material = new MeshBasicMaterial({ transparent: true, opacity: 0.25, depthWrite: false });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = `varying vec2 vContactUv;
${shader.vertexShader}`.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\nvContactUv = uv;',
    );
    shader.fragmentShader = `varying vec2 vContactUv;
${shader.fragmentShader}`.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      diffuseColor.a *= 1.0 - smoothstep(.12, .49, length(vContactUv - vec2(.5)));`,
    );
  };
  material.customProgramCacheKey = () => 'senkiro-device-contact';
  return material;
}
