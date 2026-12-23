/**
 * Light motion blur for a scene where one thing moves: a train, and the eye that rides on it or
 * watches it go by. The smear follows from the speed and an exposure time, not from the distance
 * between two frames, so it looks the same at any frame rate and never reacts to turning the head.
 */
import { Pass } from 'postprocessing';
import * as THREE from 'three';

import type { GpuResourceRegistry } from '../gpu/lifecycle.ts';

/** Exposure of a hand-held video: half of a sixtieth of a second. */
export const MOTION_BLUR_EXPOSURE_S = 1 / 120;
export const MOTION_BLUR_MAX_MOVERS = 16;
/** Longest smear as a share of the picture's height. */
const MAX_SMEAR = 0.045;
/** Slower than this nothing is smeared by even a pixel worth seeing. */
const MIN_SPEED_MPS = 2;

const VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = position.xy * 0.5 + 0.5;
  gl_Position = vec4(position.xy, 1.0, 1.0);
}
`;

const fragment = (samples: number) => /* glsl */ `
uniform sampler2D uColorBuffer;
uniform sampler2D uSceneDepth;
uniform mat4 uProjection;
uniform mat4 uInverseProjection;
uniform mat4 uCameraWorld;
uniform mat4 uMoverInverse[${MOTION_BLUR_MAX_MOVERS}];
uniform int uMoverCount;
/** half length, half width, bottom, top */
uniform vec4 uMoverBox;
/** Where a point was relative to the eye when the shutter opened, minus where it is now. */
uniform vec3 uWorldStep;
uniform vec3 uMoverStep;
uniform vec2 uResolution;
varying vec2 vUv;

vec3 viewAt(vec2 uv, float depth) {
  vec4 p = uInverseProjection * vec4(vec3(uv, depth) * 2.0 - 1.0, 1.0);
  return p.xyz / p.w;
}

bool onMover(vec3 world) {
  for (int i = 0; i < ${MOTION_BLUR_MAX_MOVERS}; i++) {
    if (i >= uMoverCount) {
      break;
    }
    vec3 p = (uMoverInverse[i] * vec4(world, 1.0)).xyz;
    if (abs(p.x) < uMoverBox.x && abs(p.z) < uMoverBox.y && p.y > uMoverBox.z && p.y < uMoverBox.w) {
      return true;
    }
  }
  return false;
}

void main() {
  vec4 base = textureLod(uColorBuffer, vUv, 0.0);
  gl_FragColor = base;
  float depth = textureLod(uSceneDepth, vUv, 0.0).r;
  if (depth >= 0.99999) {
    return;
  }
  vec3 here = viewAt(vUv, depth);
  vec3 moved = onMover((uCameraWorld * vec4(here, 1.0)).xyz) ? uMoverStep : uWorldStep;
  vec4 before = uProjection * vec4(here + moved, 1.0);
  if (dot(moved, moved) < 1e-8 || before.w < 0.05) {
    return;
  }
  vec2 span = before.xy / before.w * 0.5 + 0.5 - vUv;
  float pixels = length(span * uResolution);
  if (pixels < 0.75) {
    return;
  }
  span *= min(1.0, uResolution.y * ${MAX_SMEAR.toFixed(3)} / pixels);
  float jitter = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5;
  vec3 sum = base.rgb;
  float count = 1.0;
  for (int i = 0; i < ${samples}; i++) {
    vec2 uv = vUv + span * ((float(i) + 0.5 + jitter) / ${samples.toFixed(1)} - 0.5);
    if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) {
      continue;
    }
    // What stands in front, such as a window frame, keeps its edge and its colour to itself.
    float z = viewAt(uv, textureLod(uSceneDepth, uv, 0.0).r).z;
    if (z > here.z + max(0.4, -0.12 * here.z)) {
      continue;
    }
    sum += textureLod(uColorBuffer, uv, 0.0).rgb;
    count += 1.0;
  }
  gl_FragColor = vec4(sum / count, base.a);
}
`;

export interface MoverBox {
  readonly halfLengthM: number;
  readonly halfWidthM: number;
  readonly bottomM: number;
  readonly topM: number;
}

export interface MotionBlurInput {
  /** Speed and direction of the movers, metres per second. */
  readonly velocity: THREE.Vector3;
  /** The eye rides along, so the movers stand still in the picture and the world streams past. */
  readonly riding: boolean;
  /** Local-to-scene matrices: x along the body, y up. */
  readonly movers: readonly THREE.Matrix4[];
  readonly box: MoverBox;
}

/** How far still things and movers slid past the eye while the shutter was open, in metres. */
export function motionSteps(
  velocity: THREE.Vector3,
  riding: boolean,
): { readonly world: THREE.Vector3; readonly mover: THREE.Vector3 } {
  const step = velocity.clone().multiplyScalar(MOTION_BLUR_EXPOSURE_S);
  if (velocity.length() < MIN_SPEED_MPS) {
    step.set(0, 0, 0);
  }
  return riding
    ? { world: step, mover: new THREE.Vector3() }
    : { world: new THREE.Vector3(), mover: step.negate() };
}

export class MotionBlurPass extends Pass {
  readonly uniforms = {
    uColorBuffer: { value: null as THREE.Texture | null },
    uSceneDepth: { value: null as THREE.Texture | null },
    uProjection: { value: new THREE.Matrix4() },
    uInverseProjection: { value: new THREE.Matrix4() },
    uCameraWorld: { value: new THREE.Matrix4() },
    uMoverInverse: {
      value: Array.from({ length: MOTION_BLUR_MAX_MOVERS }, () => new THREE.Matrix4()),
    },
    uMoverCount: { value: 0 },
    uMoverBox: { value: new THREE.Vector4() },
    uWorldStep: { value: new THREE.Vector3() },
    uMoverStep: { value: new THREE.Vector3() },
    uResolution: { value: new THREE.Vector2(1280, 720) },
  };
  readonly shaderMaterial: THREE.ShaderMaterial;
  readonly #camera: THREE.Camera;
  readonly #registry: GpuResourceRegistry | undefined;
  readonly #toView = new THREE.Matrix3();
  #disposed = false;

  constructor(camera: THREE.Camera, samples: number, registry?: GpuResourceRegistry) {
    super('MotionBlurPass');
    this.needsDepthTexture = true;
    this.enabled = false;
    this.#camera = camera;
    this.#registry = registry;
    this.shaderMaterial = new THREE.ShaderMaterial({
      name: 'senk-motion-blur-material',
      vertexShader: VERTEX,
      fragmentShader: fragment(samples),
      uniforms: this.uniforms,
      depthWrite: false,
      depthTest: false,
    });
    this.fullscreenMaterial = this.shaderMaterial;
    registry?.trackMaterial(this.shaderMaterial);
  }

  /** Call after the camera has its place for this frame; `null` or a standstill costs nothing. */
  setMotion(input: MotionBlurInput | null): void {
    const steps = input && motionSteps(input.velocity, input.riding);
    this.enabled = steps !== null && steps.world.lengthSq() + steps.mover.lengthSq() > 0;
    if (!this.enabled || !input || !steps) {
      return;
    }
    const u = this.uniforms;
    this.#toView.setFromMatrix4(this.#camera.matrixWorld).transpose();
    u.uWorldStep.value.copy(steps.world).applyMatrix3(this.#toView);
    u.uMoverStep.value.copy(steps.mover).applyMatrix3(this.#toView);
    const inverse = u.uMoverInverse.value;
    const count = Math.min(input.movers.length, MOTION_BLUR_MAX_MOVERS);
    for (let i = 0; i < count; i += 1) {
      inverse[i]?.copy(input.movers[i] as THREE.Matrix4).invert();
    }
    u.uMoverCount.value = count;
    const { halfLengthM, halfWidthM, bottomM, topM } = input.box;
    u.uMoverBox.value.set(halfLengthM, halfWidthM, bottomM, topM);
  }

  override setDepthTexture(depthTexture: THREE.Texture): void {
    this.uniforms.uSceneDepth.value = depthTexture;
  }

  override setSize(width: number, height: number): void {
    this.uniforms.uResolution.value.set(width, height);
  }

  override render(
    renderer: THREE.WebGLRenderer,
    inputBuffer: THREE.WebGLRenderTarget,
    outputBuffer: THREE.WebGLRenderTarget | null,
  ): void {
    const u = this.uniforms;
    u.uColorBuffer.value = inputBuffer.texture;
    u.uProjection.value.copy(this.#camera.projectionMatrix);
    u.uInverseProjection.value.copy(this.#camera.projectionMatrixInverse);
    u.uCameraWorld.value.copy(this.#camera.matrixWorld);
    renderer.setRenderTarget(this.renderToScreen ? null : outputBuffer);
    renderer.render(this.scene, this.#camera);
  }

  override dispose(): void {
    if (this.#disposed) {
      return;
    }
    this.#disposed = true;
    if (this.#registry) {
      this.#registry.untrackAndDisposeMaterial(this.shaderMaterial);
    } else {
      this.shaderMaterial.dispose();
    }
    super.dispose();
  }
}
