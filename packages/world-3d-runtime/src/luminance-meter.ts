import type { GpuResourceRegistry } from '@senkiro/world-3d-renderer';
import * as THREE from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';

const W = 32;
const H = 18;

/** Mean of the log luminances between the 10th and 95th percentile, back in linear units. */
export function trimmedLogMean(log2Values: ArrayLike<number>, stride = 1): number | null {
  const v: number[] = [];
  for (let i = 0; i < log2Values.length; i += stride) {
    const x = log2Values[i] as number;
    if (Number.isFinite(x)) {
      v.push(x);
    }
  }
  if (v.length === 0) {
    return null;
  }
  v.sort((a, b) => a - b);
  const from = Math.floor(v.length * 0.1);
  const to = Math.max(from + 1, Math.ceil(v.length * 0.95));
  const kept = v.slice(from, to);
  return 2 ** (kept.reduce((s, x) => s + x, 0) / kept.length);
}

/** Measures the rendered HDR frame for auto exposure, without stalling on the readback. */
export class LuminanceMeter {
  readonly #target: THREE.WebGLRenderTarget;
  readonly #material: THREE.ShaderMaterial;
  readonly #quad: FullScreenQuad;
  readonly #registry: GpuResourceRegistry;
  readonly #buffer = new Float32Array(W * H * 4);
  #busy = false;
  #frame = 0;
  #value: number | null = null;
  #disposed = false;

  constructor(registry: GpuResourceRegistry) {
    this.#registry = registry;
    this.#target = registry.trackRenderTarget(
      new THREE.WebGLRenderTarget(W, H, {
        type: THREE.FloatType,
        depthBuffer: false,
        minFilter: THREE.NearestFilter,
        magFilter: THREE.NearestFilter,
      }),
    );
    this.#material = registry.trackMaterial(
      new THREE.ShaderMaterial({
        uniforms: { uFrame: { value: null } },
        vertexShader:
          'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
        fragmentShader: /* glsl */ `
uniform sampler2D uFrame;
varying vec2 vUv;
void main() {
  float sum = 0.0;
  for (int j = 0; j < 4; j++) {
    for (int i = 0; i < 4; i++) {
      vec2 o = (vec2(float(i), float(j)) - 1.5) / 4.0 / vec2(${W}.0, ${H}.0);
      vec3 c = max(texture2D(uFrame, vUv + o).rgb, vec3(0.0));
      sum += log2(clamp(dot(c, vec3(0.2126, 0.7152, 0.0722)), 1e-4, 64.0));
    }
  }
  gl_FragColor = vec4(sum / 16.0);
}`,
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    this.#quad = new FullScreenQuad(this.#material);
  }

  get value(): number | null {
    return this.#value;
  }

  /** Call after the frame; samples every eighth one. */
  sample(renderer: THREE.WebGLRenderer, frame: THREE.Texture | undefined): void {
    this.#frame += 1;
    if (!frame || this.#busy || this.#disposed || this.#frame % 8 !== 0) {
      return;
    }
    this.#busy = true;
    (this.#material.uniforms.uFrame as THREE.IUniform).value = frame;
    const previous = renderer.getRenderTarget();
    renderer.setRenderTarget(this.#target);
    this.#quad.render(renderer);
    renderer.setRenderTarget(previous);
    renderer
      .readRenderTargetPixelsAsync(this.#target, 0, 0, W, H, this.#buffer)
      .then(() => {
        this.#value = trimmedLogMean(this.#buffer, 4) ?? this.#value;
      })
      .catch(() => {
        // A lost context ends the loop elsewhere; the last measured value stays in use.
      })
      .finally(() => {
        this.#busy = false;
      });
  }

  dispose(): void {
    this.#disposed = true;
    this.#quad.dispose();
    this.#registry.untrackAndDisposeMaterial(this.#material);
    this.#registry.untrackAndDisposeRenderTarget(this.#target);
  }
}
