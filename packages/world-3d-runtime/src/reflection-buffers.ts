import type { GpuResourceRegistry, ScreenSpaceReflectionPass } from '@senkiro/world-3d-renderer';
import * as THREE from 'three';
import { CORRIDOR_CUT_GLSL } from './corridor-envelope.ts';

/** Everything is on layer 0; mirrors (curtain walls, water) are on this layer as well. */
export const MIRROR_LAYER = 2;
/** Values of `aFacade` on mirrors: 7 is the glass class of the tile format, the others are ours. */
export const MIRROR_CLASS = { glass: 7, satinFloor: 8, water: 9 } as const;
/** Small parts no mirror can resolve: seen by the camera, left out of the auxiliary buffers. */
export const DETAIL_LAYER = 3;
/** Sky and light effects: seen by the camera, left out of the auxiliary buffers. */
export const SKY_LAYER = 1;

const VERTEX = /* glsl */ `
#include <common>
#ifdef SENK_MIRROR
attribute float aFacade;
varying float vFacade;
#endif
varying vec3 vN;
varying vec3 vWorldPos;
void main() {
  #ifdef SENK_MIRROR
    vFacade = aFacade;
  #endif
  #include <beginnormal_vertex>
  #include <defaultnormal_vertex>
  vN = transformedNormal;
  #include <begin_vertex>
  #include <project_vertex>
  vWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
}`;
const FRAGMENT = /* glsl */ `
layout(location = 0) out vec4 outNormal;
layout(location = 1) out vec4 outMask;
varying vec3 vN;
varying vec3 vWorldPos;
uniform sampler2D uCorridorMask;
uniform vec3 uCorridorBounds;
uniform float uCorridorCut;
#ifdef SENK_MIRROR
varying float vFacade;
#endif
void main() {
  if (uCorridorCut > 0.5) ${CORRIDOR_CUT_GLSL}
  float mirror = 0.0;
  float satin = 0.0;
  float f0 = 0.0;
  #ifdef SENK_MIRROR
    mirror = step(6.5, vFacade);
    satin = step(7.5, vFacade) * step(vFacade, 8.5);
    f0 = mix(vFacade > 8.5 ? 0.03 : 0.17, 0.06, satin);
  #endif
  outNormal = vec4(normalize(vN) * 0.5 + 0.5, mix(1.0, mix(0.07, 0.29, satin), mirror));
  outMask = vec4(mirror, f0 * mirror, satin, 1.0);
}`;

/** Where a building tile is opened for the railway. */
export interface ReflectionOpening {
  readonly mask: THREE.Texture;
  readonly minX: number;
  readonly minZ: number;
  readonly sizeM: number;
}

/**
 * A building must have the same visible faces in these buffers as on screen: open where the railway
 * passes, and nothing of its walls seen from behind. Otherwise a wall that is not drawn stays there
 * as an invisible mirror in front of the track.
 */
export function matchBuildingInReflections(
  mesh: THREE.Mesh,
  opening: ReflectionOpening | null,
): void {
  const uniformsOf = (material: THREE.Material) => {
    const shader = material as THREE.ShaderMaterial;
    if (!shader.isShaderMaterial || !shader.uniforms.uCorridorCut) {
      return null;
    }
    shader.uniformsNeedUpdate = true;
    return shader.uniforms as Record<
      'uCorridorMask' | 'uCorridorBounds' | 'uCorridorCut',
      THREE.IUniform
    >;
  };
  mesh.onBeforeRender = (_renderer, _scene, _camera, _geometry, material) => {
    const u = uniformsOf(material);
    if (!u) {
      return;
    }
    material.side = THREE.FrontSide;
    if (opening) {
      u.uCorridorMask.value = opening.mask;
      u.uCorridorBounds.value.set(opening.minX, opening.minZ, 1 / opening.sizeM);
      u.uCorridorCut.value = 1;
    }
  };
  mesh.onAfterRender = (_renderer, _scene, _camera, _geometry, material) => {
    const u = uniformsOf(material);
    if (u) {
      material.side = THREE.DoubleSide;
      u.uCorridorMask.value = null;
      u.uCorridorCut.value = 0;
    }
  };
}

/** Half-resolution normal, roughness, mirror mask and depth for the screen-space reflections. */
export class ReflectionBuffers {
  readonly #target: THREE.WebGLRenderTarget;
  readonly #plain: THREE.ShaderMaterial;
  readonly #mirror: THREE.ShaderMaterial;
  readonly #registry: GpuResourceRegistry;
  readonly #layers = new THREE.Layers();

  constructor(registry: GpuResourceRegistry) {
    this.#registry = registry;
    this.#target = registry.trackRenderTarget(
      new THREE.WebGLRenderTarget(2, 2, {
        count: 2,
        minFilter: THREE.NearestFilter,
        magFilter: THREE.NearestFilter,
        depthTexture: new THREE.DepthTexture(2, 2, THREE.UnsignedIntType),
      }),
    );
    const make = (defines: Record<string, string>) =>
      registry.trackMaterial(
        new THREE.ShaderMaterial({
          glslVersion: THREE.GLSL3,
          vertexShader: VERTEX,
          fragmentShader: FRAGMENT,
          defines,
          uniforms: {
            uCorridorMask: { value: null },
            uCorridorBounds: { value: new THREE.Vector3() },
            uCorridorCut: { value: 0 },
          },
          side: THREE.DoubleSide,
        }),
      );
    this.#plain = make({});
    this.#mirror = make({ SENK_MIRROR: '' });
  }

  setSize(width: number, height: number): void {
    this.#target.setSize(Math.max(1, width >> 1), Math.max(1, height >> 1));
  }

  render(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.Camera,
    pass: ScreenSpaceReflectionPass,
  ): void {
    const previousTarget = renderer.getRenderTarget();
    const { overrideMaterial, background } = scene;
    const autoClear = renderer.autoClear;
    const shadows = renderer.shadowMap.autoUpdate;
    this.#layers.mask = camera.layers.mask;
    renderer.shadowMap.autoUpdate = false;
    renderer.autoClear = false;
    scene.background = null;
    renderer.setRenderTarget(this.#target);
    renderer.clear();
    camera.layers.set(0);
    scene.overrideMaterial = this.#plain;
    renderer.render(scene, camera);
    camera.layers.set(MIRROR_LAYER);
    scene.overrideMaterial = this.#mirror;
    renderer.render(scene, camera);
    camera.layers.mask = this.#layers.mask;
    scene.overrideMaterial = overrideMaterial;
    scene.background = background;
    renderer.autoClear = autoClear;
    renderer.shadowMap.autoUpdate = shadows;
    renderer.setRenderTarget(previousTarget);
    pass.setAuxiliaryBuffers({
      depthTexture: this.#target.depthTexture,
      normalRoughnessTexture: this.#target.textures[0] ?? null,
      surfaceMaskTexture: this.#target.textures[1] ?? null,
    });
  }

  dispose(): void {
    this.#registry.untrackAndDisposeMaterial(this.#plain);
    this.#registry.untrackAndDisposeMaterial(this.#mirror);
    this.#target.depthTexture?.dispose();
    this.#registry.untrackAndDisposeRenderTarget(this.#target);
  }
}
