import { MeshBasicMaterial, MeshStandardMaterial } from 'three';

export const Finish = { metal: 0, tile: 1, concrete: 2, ballast: 3, tactile: 4, glass: 5 } as const;

/** World-space joints remain aligned between neighboring decks, following Lab B's finish shader. */
export function architecturalMaterial(glass = false) {
  const material = new MeshStandardMaterial({
    roughness: 0.74,
    metalness: 0.04,
    ...(glass ? { transparent: true, opacity: 0.35, depthWrite: false } : {}),
  });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = `
attribute float finish;
attribute float ambientOcclusion;
varying float vAmbientOcclusion;
varying float vFinish;
varying vec3 vBuilding;
varying vec3 vFace;
varying float vHeight;
${shader.vertexShader}`.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      vFinish = finish;
      vAmbientOcclusion = ambientOcclusion;
      vBuilding = (instanceMatrix * vec4(position, 1.)).xyz;
      vFace = normalize(mat3(instanceMatrix) * normal);
      vHeight = position.y + .5;`,
    );
    shader.fragmentShader = `
varying float vAmbientOcclusion;
varying float vFinish;
varying vec3 vBuilding;
varying vec3 vFace;
varying float vHeight;
float surfaceHash(vec2 p) {
  p = fract(p * vec2(.1031, .11369)); p += dot(p, p.yx + 19.19);
  return fract((p.x + p.y) * p.x);
}
float tileJoint(vec2 uv, float halfWidth) {
  vec2 g = abs(fract(uv + .5) - .5);
  vec2 aa = max(fwidth(uv), vec2(.0001));
  vec2 edge = 1. - smoothstep(vec2(halfWidth), vec2(halfWidth) + aa, g);
  return max(edge.x, edge.y) * (1. - smoothstep(.10, .38, max(aa.x, aa.y)));
}
${shader.fragmentShader}`
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
      vec3 axis = abs(normalize(vFace));
      vec2 uv = axis.y > .55 ? vBuilding.xz : (axis.x > axis.z ? vBuilding.zy : vBuilding.xy);
      float grainFade = 1. - smoothstep(.03, .26, max(fwidth(uv.x), fwidth(uv.y)));
      float grain = surfaceHash(floor(uv * 25.));
      if (vFinish > .5 && vFinish < 2.5) {
        vec2 cell = uv * (vFinish < 1.5 ? vec2(1.45) : vec2(.72, .92));
        diffuseColor.rgb *= .98 + .045 * surfaceHash(floor(cell)) - .19 * tileJoint(cell, .012)
          + (grain - .5) * .08 * grainFade;
      } else if (vFinish > 2.5 && vFinish < 3.5) {
        diffuseColor.rgb *= .85 + .31 * mix(.5, surfaceHash(floor(uv * 8.)), grainFade);
      } else if (vFinish > 3.5 && vFinish < 4.5) {
        float bump = 1. - smoothstep(.18, .33, length(fract(uv * 10.) - .5));
        diffuseColor.rgb *= .91 + .19 * bump * grainFade;
      } else if (vFinish > 4.5) {
        diffuseColor.rgb *= .92 + .15 * sin(dot(uv, vec2(.54, 1.7)));
      }
      diffuseColor.rgb *= mix(vAmbientOcclusion, 1., smoothstep(0., .76, vHeight));`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
      roughnessFactor = vFinish < .5 ? .42 : (vFinish > 4.5 ? .22 : (vFinish < 1.5 ? .53 : .86));`,
      )
      .replace(
        '#include <tonemapping_fragment>',
        `#include <tonemapping_fragment>
      // A warm paper maquette receives diffuse bounce even on recessed surfaces.
      float shade = dot(gl_FragColor.rgb, vec3(.2126, .7152, .0722));
      if (shade < .119) {
        gl_FragColor.rgb += (.119 - shade) * mix(vec3(1.), normalize(diffuseColor.rgb + .001) * 1.73, .45);
      }`,
      );
  };
  material.customProgramCacheKey = () => 'senkiro-washi-architecture';
  return material;
}

export function contactMaterial() {
  const material = new MeshBasicMaterial({
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  });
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
      diffuseColor.a *= .19 * (1. - smoothstep(.10, .49, length(vContactUv - vec2(.5))));`,
    );
  };
  material.customProgramCacheKey = () => 'senkiro-contact-decal';
  return material;
}
