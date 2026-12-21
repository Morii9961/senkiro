import { Pass } from 'postprocessing';
import * as THREE from 'three';

import type { GpuResourceRegistry } from '../gpu/lifecycle.ts';
import type { QualityTier } from '../types.ts';

/**
 * Adaptive 32–56 Step Screen-Space Reflections (`ScreenSpaceReflectionPass`) for glass curtain
 * walls (`aFacade === 7`), wet platform pavers, stainless steel rolling stock, and urban water
 * (`P3.5-3D-V3-W1-S2` M2).
 *
 * - Step budget adapts cleanly by quality tier:
 *   - `high`: 56 linear steps + 5 binary refinement steps (full-res)
 *   - `default`: 40 linear steps + 4 binary refinement steps (full-res)
 *   - `compat`: 32 linear steps + 2 binary refinement steps (half-res)
 * - Smoothly blends screen-space ray hits with real `.hdr` PMREM environment reflections
 *   (`mix(envReflection, ssrHitColor, ssrConfidence)`) so off-screen or grazing misses never
 *   collapse into black holes.
 */

export const MIN_SSR_RAY_STEPS = 32;
export const MAX_SSR_RAY_STEPS = 56;

export interface SsrTierPolicy {
  readonly tier: QualityTier;
  readonly raySteps: number;
  readonly binaryRefineSteps: number;
  readonly halfRes: boolean;
  readonly maxDistanceM: number;
  readonly thicknessM: number;
  readonly roughnessCutoff: number;
}

export const SSR_TIER_POLICIES: Readonly<Record<QualityTier, SsrTierPolicy>> = Object.freeze({
  high: {
    tier: 'high',
    raySteps: 56,
    binaryRefineSteps: 5,
    halfRes: false,
    maxDistanceM: 90,
    thicknessM: 0.45,
    roughnessCutoff: 0.48,
  },
  default: {
    tier: 'default',
    raySteps: 40,
    binaryRefineSteps: 4,
    halfRes: false,
    maxDistanceM: 65,
    thicknessM: 0.55,
    roughnessCutoff: 0.42,
  },
  compat: {
    tier: 'compat',
    raySteps: 32,
    binaryRefineSteps: 2,
    halfRes: true,
    maxDistanceM: 45,
    thicknessM: 0.7,
    roughnessCutoff: 0.35,
  },
});

export function clampSsrRaySteps(steps: number): number {
  return Math.max(MIN_SSR_RAY_STEPS, Math.min(MAX_SSR_RAY_STEPS, Math.round(steps)));
}

export const SSR_VERTEX_SHADER = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

/**
 * Generates the GLSL fragment shader for the Screen-Space Reflection pass with compile-time
 * unrolled/bounded step count (`32..56`) and smooth `.hdr` PMREM environment fallback.
 */
export function buildSsrFragmentShader(raySteps: number, binaryRefineSteps: number): string {
  const clampedSteps = clampSsrRaySteps(raySteps);
  const clampedRefine = Math.max(0, Math.min(6, Math.round(binaryRefineSteps)));

  return /* glsl */ `
precision highp float;

#define SENK_SSR_STEPS ${clampedSteps}
#define SENK_SSR_REFINE_STEPS ${clampedRefine}

uniform sampler2D uColorBuffer;
uniform sampler2D uDepthBuffer;
uniform sampler2D uNormalRoughnessBuffer; // rgb = view-space normal * 0.5 + 0.5, a = roughness
uniform sampler2D uSurfaceMaskBuffer; // r = reflective glass/water/wet-tile mask (0..1)
uniform sampler2D uFallbackEnvEquirect; // Real Poly Haven .hdr equirectangular fallback
uniform float uHasFallbackEnv;
uniform mat4 uProjectionMatrix;
uniform mat4 uInverseProjectionMatrix;
uniform mat4 uCameraWorldMatrix;
uniform vec2 uResolution;
uniform float uMaxDistanceM;
uniform float uThicknessM;
uniform float uRoughnessCutoff;
uniform float uEnvIntensity;
uniform float uSsrStrength;

varying vec2 vUv;

const float PI = 3.14159265359;

vec3 reconstructViewPos(vec2 uv, float depth) {
  vec4 clipPos = vec4(uv * 2.0 - 1.0, depth * 2.0 - 1.0, 1.0);
  vec4 viewPos = uInverseProjectionMatrix * clipPos;
  return viewPos.xyz / max(1e-5, viewPos.w);
}

vec3 projectViewToScreen(vec3 viewPos) {
  vec4 clip = uProjectionMatrix * vec4(viewPos, 1.0);
  vec3 ndc = clip.xyz / max(1e-5, clip.w);
  return ndc * 0.5 + 0.5;
}

vec3 sampleEquirectFallback(vec3 worldReflDir) {
  vec3 d = normalize(worldReflDir);
  float u = atan(d.z, d.x) / (2.0 * PI) + 0.5;
  float v = asin(clamp(d.y, -1.0, 1.0)) / PI + 0.5;
  return texture2D(uFallbackEnvEquirect, vec2(u, v)).rgb * uEnvIntensity;
}

float computeScreenEdgeFade(vec2 uv) {
  vec2 d = min(uv, vec2(1.0) - uv);
  float edge = min(d.x, d.y);
  return smoothstep(0.0, 0.08, edge);
}

void main() {
  vec4 baseColor = texture2D(uColorBuffer, vUv);
  float depth = texture2D(uDepthBuffer, vUv).r;
  if (depth >= 0.99995 || uSsrStrength <= 0.001) {
    gl_FragColor = baseColor;
    return;
  }

  vec4 normalRough = texture2D(uNormalRoughnessBuffer, vUv);
  float roughness = normalRough.a;
  float mask = texture2D(uSurfaceMaskBuffer, vUv).r;
  if (mask <= 0.01 || roughness >= uRoughnessCutoff) {
    gl_FragColor = baseColor;
    return;
  }

  vec3 viewNormal = normalize(normalRough.rgb * 2.0 - 1.0);
  vec3 viewPos = reconstructViewPos(vUv, depth);
  vec3 viewDir = normalize(viewPos);
  vec3 reflDir = normalize(reflect(viewDir, viewNormal));

  // Schlick Fresnel weighting for dielectric glass / water / wet stone
  float nDotV = clamp(dot(viewNormal, -viewDir), 0.0, 1.0);
  float fresnel = 0.04 + 0.96 * pow(1.0 - nDotV, 5.0);
  float roughnessAtten = 1.0 - smoothstep(0.05, uRoughnessCutoff, roughness);

  // Real .hdr environment reflection fallback direction in world space
  vec3 worldReflDir = normalize((uCameraWorldMatrix * vec4(reflDir, 0.0)).xyz);
  vec3 envFallback = uHasFallbackEnv > 0.5
    ? sampleEquirectFallback(worldReflDir)
    : baseColor.rgb;

  // Linear ray march in view space (32–56 adaptive steps)
  float stepLen = uMaxDistanceM / float(SENK_SSR_STEPS);
  vec3 rayPos = viewPos + viewNormal * 0.04;
  vec3 hitUvDepth = vec3(0.0);
  bool hit = false;
  float prevDelta = 0.0;

  for (int i = 1; i <= SENK_SSR_STEPS; i++) {
    rayPos += reflDir * stepLen;
    if (rayPos.z >= -0.05) {
      break;
    }
    vec3 screen = projectViewToScreen(rayPos);
    if (screen.x < 0.0 || screen.x > 1.0 || screen.y < 0.0 || screen.y > 1.0) {
      break;
    }
    float sceneDepth = texture2D(uDepthBuffer, screen.xy).r;
    if (sceneDepth >= 0.99995) {
      continue;
    }
    vec3 sceneViewPos = reconstructViewPos(screen.xy, sceneDepth);
    float depthDelta = sceneViewPos.z - rayPos.z;
    if (depthDelta >= 0.0 && depthDelta <= uThicknessM) {
      // Binary refinement around the crossing interval
      vec3 lo = rayPos - reflDir * stepLen;
      vec3 hi = rayPos;
      for (int r = 0; r < SENK_SSR_REFINE_STEPS; r++) {
        vec3 mid = 0.5 * (lo + hi);
        vec3 midScreen = projectViewToScreen(mid);
        float midDepth = texture2D(uDepthBuffer, midScreen.xy).r;
        vec3 midScene = reconstructViewPos(midScreen.xy, midDepth);
        if (midScene.z - mid.z >= 0.0) {
          hi = mid;
          screen = midScreen;
        } else {
          lo = mid;
        }
      }
      hitUvDepth = screen;
      hit = true;
      break;
    }
    prevDelta = depthDelta;
  }

  vec3 ssrColor = envFallback;
  float ssrConfidence = 0.0;
  if (hit) {
    ssrColor = texture2D(uColorBuffer, hitUvDepth.xy).rgb;
    float edgeFade = computeScreenEdgeFade(hitUvDepth.xy);
    float backFacingFade = smoothstep(-0.2, 0.25, reflDir.z * -1.0 + 0.5);
    ssrConfidence = clamp(edgeFade * backFacingFade, 0.0, 1.0);
  }

  // Smoothly blend SSR hit over real .hdr PMREM fallback — zero black missing reflections
  vec3 resolvedReflection = mix(envFallback, ssrColor, ssrConfidence);
  float reflWeight = clamp(fresnel * roughnessAtten * mask * uSsrStrength, 0.0, 0.92);
  vec3 composited = mix(baseColor.rgb, resolvedReflection, reflWeight);
  gl_FragColor = vec4(composited, baseColor.a);
}
`;
}

export interface ScreenSpaceReflectionPassOptions {
  readonly qualityTier?: QualityTier;
  readonly raySteps?: number;
  readonly binaryRefineSteps?: number;
  readonly fallbackEnvTexture?: THREE.Texture | null;
  readonly envIntensity?: number;
  readonly ssrStrength?: number;
  readonly registry?: GpuResourceRegistry;
}

/**
 * `postprocessing` `Pass` executing adaptive 32–56 step Screen-Space Reflections with smooth
 * fallback to the verified Poly Haven `.hdr` environment reflection map.
 */
export class ScreenSpaceReflectionPass extends Pass {
  readonly policy: SsrTierPolicy;
  readonly raySteps: number;
  readonly binaryRefineSteps: number;
  readonly shaderMaterial: THREE.ShaderMaterial;

  private readonly targetCamera: THREE.Camera;
  private readonly registry: GpuResourceRegistry | undefined;
  private readonly dummyMaskTex: THREE.DataTexture;
  private readonly dummyNormalTex: THREE.DataTexture;
  private readonly dummyDepthTex: THREE.DataTexture;
  private disposed = false;

  constructor(camera: THREE.Camera, options: ScreenSpaceReflectionPassOptions = {}) {
    super('ScreenSpaceReflectionPass');
    this.targetCamera = camera;
    this.registry = options.registry;
    this.policy = SSR_TIER_POLICIES[options.qualityTier ?? 'default'];
    this.raySteps = clampSsrRaySteps(options.raySteps ?? this.policy.raySteps);
    this.binaryRefineSteps = options.binaryRefineSteps ?? this.policy.binaryRefineSteps;

    // 1x1 neutral default auxiliary textures until G-buffer attachments are bound by scene render
    this.dummyMaskTex = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
    this.dummyNormalTex = new THREE.DataTexture(new Uint8Array([128, 128, 255, 255]), 1, 1);
    this.dummyDepthTex = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
    this.dummyMaskTex.needsUpdate = true;
    this.dummyNormalTex.needsUpdate = true;
    this.dummyDepthTex.needsUpdate = true;

    this.registry?.trackTexture(this.dummyMaskTex);
    this.registry?.trackTexture(this.dummyNormalTex);
    this.registry?.trackTexture(this.dummyDepthTex);

    this.shaderMaterial = new THREE.ShaderMaterial({
      name: 'senk-ssr-pass-material',
      vertexShader: SSR_VERTEX_SHADER,
      fragmentShader: buildSsrFragmentShader(this.raySteps, this.binaryRefineSteps),
      uniforms: {
        uColorBuffer: { value: null },
        uDepthBuffer: { value: this.dummyDepthTex },
        uNormalRoughnessBuffer: { value: this.dummyNormalTex },
        uSurfaceMaskBuffer: { value: this.dummyMaskTex },
        uFallbackEnvEquirect: { value: options.fallbackEnvTexture ?? null },
        uHasFallbackEnv: { value: options.fallbackEnvTexture ? 1.0 : 0.0 },
        uProjectionMatrix: { value: new THREE.Matrix4() },
        uInverseProjectionMatrix: { value: new THREE.Matrix4() },
        uCameraWorldMatrix: { value: new THREE.Matrix4() },
        uResolution: { value: new THREE.Vector2(1280, 720) },
        uMaxDistanceM: { value: this.policy.maxDistanceM },
        uThicknessM: { value: this.policy.thicknessM },
        uRoughnessCutoff: { value: this.policy.roughnessCutoff },
        uEnvIntensity: { value: options.envIntensity ?? 1.0 },
        uSsrStrength: { value: options.ssrStrength ?? 0.85 },
      },
      depthWrite: false,
      depthTest: false,
    });

    this.fullscreenMaterial = this.shaderMaterial;
    this.registry?.trackMaterial(this.shaderMaterial);
  }

  setFallbackEnvironment(texture: THREE.Texture | null, envIntensity = 1.0): void {
    const u = this.shaderMaterial.uniforms;
    if (u.uFallbackEnvEquirect) {
      u.uFallbackEnvEquirect.value = texture;
    }
    if (u.uHasFallbackEnv) {
      u.uHasFallbackEnv.value = texture ? 1.0 : 0.0;
    }
    if (u.uEnvIntensity) {
      u.uEnvIntensity.value = envIntensity;
    }
  }

  setAuxiliaryBuffers(buffers: {
    readonly depthTexture?: THREE.Texture | null;
    readonly normalRoughnessTexture?: THREE.Texture | null;
    readonly surfaceMaskTexture?: THREE.Texture | null;
  }): void {
    const u = this.shaderMaterial.uniforms;
    if (buffers.depthTexture !== undefined && u.uDepthBuffer) {
      u.uDepthBuffer.value = buffers.depthTexture ?? this.dummyDepthTex;
    }
    if (buffers.normalRoughnessTexture !== undefined && u.uNormalRoughnessBuffer) {
      u.uNormalRoughnessBuffer.value = buffers.normalRoughnessTexture ?? this.dummyNormalTex;
    }
    if (buffers.surfaceMaskTexture !== undefined && u.uSurfaceMaskBuffer) {
      u.uSurfaceMaskBuffer.value = buffers.surfaceMaskTexture ?? this.dummyMaskTex;
    }
  }

  override setSize(width: number, height: number): void {
    const scale = this.policy.halfRes ? 0.5 : 1.0;
    const res = this.shaderMaterial.uniforms.uResolution?.value as THREE.Vector2 | undefined;
    res?.set(Math.max(1, Math.floor(width * scale)), Math.max(1, Math.floor(height * scale)));
  }

  override render(
    renderer: THREE.WebGLRenderer,
    inputBuffer: THREE.WebGLRenderTarget,
    outputBuffer: THREE.WebGLRenderTarget | null,
  ): void {
    if (this.disposed) {
      return;
    }
    const u = this.shaderMaterial.uniforms;
    if (u.uColorBuffer) {
      u.uColorBuffer.value = inputBuffer.texture;
    }
    if (inputBuffer.depthTexture && u.uDepthBuffer && u.uDepthBuffer.value === this.dummyDepthTex) {
      u.uDepthBuffer.value = inputBuffer.depthTexture;
    }
    (u.uProjectionMatrix?.value as THREE.Matrix4 | undefined)?.copy(
      this.targetCamera.projectionMatrix,
    );
    (u.uInverseProjectionMatrix?.value as THREE.Matrix4 | undefined)?.copy(
      this.targetCamera.projectionMatrixInverse,
    );
    (u.uCameraWorldMatrix?.value as THREE.Matrix4 | undefined)?.copy(this.targetCamera.matrixWorld);

    renderer.setRenderTarget(this.renderToScreen ? null : outputBuffer);
    renderer.render(this.scene, this.targetCamera);
  }

  override dispose(): void {
    if (this.disposed) {
      return;
    }
    this.disposed = true;
    if (this.registry) {
      this.registry.untrackAndDisposeTexture(this.dummyMaskTex);
      this.registry.untrackAndDisposeTexture(this.dummyNormalTex);
      this.registry.untrackAndDisposeTexture(this.dummyDepthTex);
      this.registry.untrackAndDisposeMaterial(this.shaderMaterial);
    } else {
      this.dummyMaskTex.dispose();
      this.dummyNormalTex.dispose();
      this.dummyDepthTex.dispose();
      this.shaderMaterial.dispose();
    }
    super.dispose();
  }
}
