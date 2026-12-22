import type { GpuResourceRegistry, ScreenSpaceReflectionPass } from '@senkiro/world-3d-renderer';
import * as THREE from 'three';

/** Everything is on layer 0; mirrors (curtain walls, water) are on this layer as well. */
export const MIRROR_LAYER = 2;
/** Sky and light effects: seen by the camera, left out of the auxiliary buffers. */
export const SKY_LAYER = 1;

const VERTEX = /* glsl */ `
#include <common>
#ifdef SENK_MIRROR
attribute float aFacade;
varying float vFacade;
#endif
varying vec3 vN;
void main() {
  #ifdef SENK_MIRROR
    vFacade = aFacade;
  #endif
  #include <beginnormal_vertex>
  #include <defaultnormal_vertex>
  vN = transformedNormal;
  #include <begin_vertex>
  #include <project_vertex>
}`;
const FRAGMENT = /* glsl */ `
layout(location = 0) out vec4 outNormal;
layout(location = 1) out vec4 outMask;
varying vec3 vN;
#ifdef SENK_MIRROR
varying float vFacade;
#endif
void main() {
  float mirror = 0.0;
  #ifdef SENK_MIRROR
    mirror = step(6.5, vFacade);
  #endif
  outNormal = vec4(normalize(vN) * 0.5 + 0.5, mix(1.0, 0.07, mirror));
  outMask = vec4(mirror);
}`;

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
