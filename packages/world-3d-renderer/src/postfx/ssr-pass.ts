import { Pass } from 'postprocessing';
import * as THREE from 'three';

import type { GpuResourceRegistry } from '../gpu/lifecycle.ts';
import type { SkyGradientUniforms } from '../lighting/physical-atmosphere.ts';
import { SKY_GRADIENT_GLSL_CHUNK } from '../lighting/sky-palette.ts';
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
/** View-space Z margin (m) beyond which a surface closer to the camera is treated as a foreground occluder. */
export const SSR_FOREGROUND_OCCLUDER_MARGIN_M = 0.05;

/**
 * Pure reference check for the SSR ray-march hit rule:
 * rejects foreground occluders closer to the camera than the reflective surface (`sceneViewZ > surfaceViewZ + 0.05`),
 * rejects back-side exits where the ray was already behind geometry (`prevDelta > 0`),
 * and requires the crossing depth delta to lie within `[0, thicknessM]`.
 */
export function isValidSsrRayHit(params: {
  readonly surfaceViewZ: number;
  readonly sceneViewZ: number;
  readonly rayViewZ: number;
  readonly prevDelta: number;
  readonly thicknessM: number;
}): boolean {
  if (params.sceneViewZ > params.surfaceViewZ + SSR_FOREGROUND_OCCLUDER_MARGIN_M) {
    return false;
  }
  if (params.prevDelta > 0.0) {
    return false;
  }
  const depthDelta = params.sceneViewZ - params.rayViewZ;
  return depthDelta >= 0.0 && depthDelta <= params.thicknessM;
}

/**
 * Pure reference check for the satin-floor SSR streak blur depth weight:
 * returns `0` for sky taps, foreground occluders (`tapViewZ > surfaceViewZ + 0.05`), or taps whose
 * view-space depth diverges from `hitViewZ` beyond `max(1.5, |hitViewZ| * 0.12)`.
 */
export function computeSsrStreakDepthWeight(params: {
  readonly surfaceViewZ: number;
  readonly hitViewZ: number;
  readonly tapDepth: number;
  readonly tapViewZ: number;
}): number {
  if (params.tapDepth >= 0.99995) {
    return 0.0;
  }
  if (params.tapViewZ > params.surfaceViewZ + SSR_FOREGROUND_OCCLUDER_MARGIN_M) {
    return 0.0;
  }
  const tolerance = Math.max(1.5, Math.abs(params.hitViewZ) * 0.12);
  const diff = Math.abs(params.tapViewZ - params.hitViewZ);
  if (diff >= tolerance) {
    return 0.0;
  }
  const half = tolerance * 0.5;
  if (diff <= half) {
    return 1.0;
  }
  const t = (diff - half) / (tolerance - half);
  return 1.0 - t * t * (3.0 - 2.0 * t);
}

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
uniform sampler2D uSceneDepth; // full scene, small parts included
uniform float uHasSceneDepth;
uniform sampler2D uSurfaceMaskBuffer; // r = mirror mask, g = F0, b = satin floor (0..1)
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
uniform float uHasSky;
uniform vec3 uSkySunDir;
${SKY_GRADIENT_GLSL_CHUNK}

varying vec2 vUv;

const float PI = 3.14159265359;
const float SENK_SSR_FOREGROUND_MARGIN_M = ${SSR_FOREGROUND_OCCLUDER_MARGIN_M.toFixed(2)};

vec3 reconstructViewPos(vec2 uv, float depth) {
  vec4 clipPos = vec4(uv * 2.0 - 1.0, depth * 2.0 - 1.0, 1.0);
  vec4 viewPos = uInverseProjectionMatrix * clipPos;
  return viewPos.xyz / max(1e-5, viewPos.w);
}

// Frontmost visible depth at uv across both auxiliary G-buffer and full scene depth
// (including DETAIL_LAYER suspended station signs and fixtures).
float sampleEffectiveDepth(vec2 uv) {
  float d = textureLod(uDepthBuffer, uv, 0.0).r;
  if (uHasSceneDepth > 0.5) {
    d = min(d, textureLod(uSceneDepth, uv, 0.0).r);
  }
  return d;
}

vec3 projectViewToScreen(vec3 viewPos) {
  vec4 clip = uProjectionMatrix * vec4(viewPos, 1.0);
  vec3 ndc = clip.xyz / max(1e-5, clip.w);
  return ndc * 0.5 + 0.5;
}

vec3 sampleEquirectFallback(vec3 worldReflDir) {
  vec3 d = normalize(worldReflDir);
  if (uHasSky > 0.5) {
    return senkMirroredSky(d, uSkySunDir, 0.0);
  }
  float u = atan(d.z, d.x) / (2.0 * PI) + 0.5;
  float v = asin(clamp(d.y, -1.0, 1.0)) / PI + 0.5;
  return textureLod(uFallbackEnvEquirect, vec2(u, v), 0.0).rgb * uEnvIntensity;
}

float computeScreenEdgeFade(vec2 uv) {
  vec2 d = min(uv, vec2(1.0) - uv);
  float edge = min(d.x, d.y);
  return smoothstep(0.0, 0.08, edge);
}

void main() {
  vec4 baseColor = textureLod(uColorBuffer, vUv, 0.0);
  float depth = textureLod(uDepthBuffer, vUv, 0.0).r;
  if (depth >= 0.99995 || uSsrStrength <= 0.001) {
    gl_FragColor = baseColor;
    return;
  }

  vec4 normalRough = textureLod(uNormalRoughnessBuffer, vUv, 0.0);
  float roughness = normalRough.a;
  vec3 surface = textureLod(uSurfaceMaskBuffer, vUv, 0.0).rgb;
  float mask = surface.r;
  if (mask <= 0.01 || roughness >= uRoughnessCutoff) {
    gl_FragColor = baseColor;
    return;
  }

  vec3 viewNormal = normalize(normalRough.rgb * 2.0 - 1.0);
  vec3 viewPos = reconstructViewPos(vUv, depth);
  if (uHasSceneDepth > 0.5) {
    // Something that is not in the buffers may stand in front of the mirror.
    vec3 seen = reconstructViewPos(vUv, textureLod(uSceneDepth, vUv, 0.0).r);
    if (abs(dot(seen - viewPos, viewNormal)) > 0.16 + 0.004 * abs(viewPos.z)) {
      gl_FragColor = baseColor;
      return;
    }
  }
  vec3 viewDir = normalize(viewPos);
  vec3 reflDir = normalize(reflect(viewDir, viewNormal));

  // Schlick Fresnel weighting for dielectric glass / water / wet stone
  float nDotV = clamp(dot(viewNormal, -viewDir), 0.0, 1.0);
  float f0 = surface.g > 0.0 ? surface.g : 0.04;
  float fresnel = f0 + (1.0 - f0) * pow(1.0 - nDotV, 5.0);
  float roughnessAtten = 1.0 - smoothstep(0.6 * uRoughnessCutoff, uRoughnessCutoff, roughness);

  // Real .hdr environment reflection fallback direction in world space
  vec3 worldReflDir = normalize((uCameraWorldMatrix * vec4(reflDir, 0.0)).xyz);
  vec3 envFallback = uHasFallbackEnv > 0.5
    ? sampleEquirectFallback(worldReflDir)
    : baseColor.rgb;

  // Linear ray march in view space (32–56 adaptive steps)
  float stepLen = uMaxDistanceM / float(SENK_SSR_STEPS);
  // Every pixel starts at its own phase, or large façades show the steps as stripes.
  float phase = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  vec3 rayPos = viewPos + viewNormal * 0.04 - reflDir * stepLen * phase * 0.9;
  vec3 hitUvDepth = vec3(0.0);
  vec3 hitViewPos = vec3(0.0);
  bool hit = false;
  float prevDelta = -1.0;

  for (int i = 1; i <= SENK_SSR_STEPS; i++) {
    rayPos += reflDir * stepLen;
    if (rayPos.z >= -0.05) {
      break;
    }
    vec3 screen = projectViewToScreen(rayPos);
    if (screen.x < 0.0 || screen.x > 1.0 || screen.y < 0.0 || screen.y > 1.0) {
      break;
    }
    float sceneDepth = sampleEffectiveDepth(screen.xy);
    if (sceneDepth >= 0.99995) {
      prevDelta = -1.0;
      continue;
    }
    vec3 sceneViewPos = reconstructViewPos(screen.xy, sceneDepth);
    float depthDelta = sceneViewPos.z - rayPos.z;
    // Reject foreground occluders closer to camera than the reflecting surface and non-front crossings.
    bool foregroundOccluder = sceneViewPos.z > viewPos.z + SENK_SSR_FOREGROUND_MARGIN_M;
    bool frontSideCrossing = prevDelta <= 0.0;
    if (!foregroundOccluder && frontSideCrossing && depthDelta >= 0.0 && depthDelta <= uThicknessM) {
      // Binary refinement around the crossing interval
      vec3 lo = rayPos - reflDir * stepLen;
      vec3 hi = rayPos;
      for (int r = 0; r < SENK_SSR_REFINE_STEPS; r++) {
        vec3 mid = 0.5 * (lo + hi);
        vec3 midScreen = projectViewToScreen(mid);
        float midDepth = sampleEffectiveDepth(midScreen.xy);
        vec3 midScene = reconstructViewPos(midScreen.xy, midDepth);
        if (midDepth < 0.99995 && midScene.z <= viewPos.z + SENK_SSR_FOREGROUND_MARGIN_M && midScene.z - mid.z >= 0.0) {
          hi = mid;
          screen = midScreen;
        } else {
          lo = mid;
        }
      }
      float refinedDepth = sampleEffectiveDepth(screen.xy);
      vec3 refinedViewPos = reconstructViewPos(screen.xy, refinedDepth);
      float refinedDelta = refinedViewPos.z - hi.z;
      if (
        refinedDepth < 0.99995 &&
        refinedViewPos.z <= viewPos.z + SENK_SSR_FOREGROUND_MARGIN_M &&
        refinedDelta >= -uThicknessM &&
        refinedDelta <= uThicknessM
      ) {
        hitUvDepth = screen;
        hitViewPos = refinedViewPos;
        hit = true;
        break;
      }
    }
    prevDelta = depthDelta;
  }

  vec3 ssrColor = envFallback;
  float ssrConfidence = 0.0;
  if (hit) {
    ssrColor = textureLod(uColorBuffer, hitUvDepth.xy, 0.0).rgb;
    if (roughness > 0.14) {
      // A satin floor draws lamps out into streaks towards the viewer.
      vec2 streak = (hitUvDepth.xy - vUv) * roughness * 0.55;
      // Smooth continuous luminance cap across the full platform length (no 30 m jump).
      vec3 ceiling = vec3(mix(1.6, 4.5, smoothstep(12.0, 65.0, -viewPos.z)));
      float depthTolerance = max(1.5, abs(hitViewPos.z) * 0.12);
      vec3 sum = min(ssrColor, ceiling);
      float weight = 1.0;
      for (int k = -4; k <= 4; k++) {
        float at = (float(k) + phase - 0.5) / 4.0;
        vec2 uvAt = hitUvDepth.xy + streak * at;
        float inBounds = step(0.0, min(min(uvAt.x, uvAt.y), min(1.0 - uvAt.x, 1.0 - uvAt.y)));
        float tapDepth = sampleEffectiveDepth(uvAt);
        vec3 tapViewPos = reconstructViewPos(uvAt, tapDepth);
        // Zero out any tap hitting sky, a foreground occluder, or geometry at an inconsistent depth.
        float depthValid = step(tapDepth, 0.99995)
          * step(tapViewPos.z, viewPos.z + SENK_SSR_FOREGROUND_MARGIN_M)
          * (1.0 - smoothstep(depthTolerance * 0.5, depthTolerance, abs(tapViewPos.z - hitViewPos.z)));
        float w = (1.0 - at * at * 0.7) * inBounds * depthValid;
        sum += min(textureLod(uColorBuffer, uvAt, 0.0).rgb, ceiling) * w;
        weight += w;
      }
      ssrColor = sum / weight;
    }
    float edgeFade = computeScreenEdgeFade(hitUvDepth.xy);
    float backFacingFade = smoothstep(-0.2, 0.25, reflDir.z * -1.0 + 0.5);
    ssrConfidence = clamp(edgeFade * backFacingFade, 0.0, 1.0);
  }

  // Smoothly blend SSR hit over real .hdr PMREM fallback — zero black missing reflections
  vec3 resolvedReflection = mix(envFallback, ssrColor, ssrConfidence);
  float reflWeight = clamp(fresnel * roughnessAtten * mask * uSsrStrength, 0.0, 0.92);
  vec3 composited = mix(baseColor.rgb, resolvedReflection, reflWeight);
  if (surface.b > 0.5) {
    // A floor under a roof: only what is really seen in it, on top of its own colour.
    composited = baseColor.rgb + ssrColor * (ssrConfidence * reflWeight);
  } else if (uHasSky > 0.5) {
    // Glass and water already show this sky; a hit takes its place. A tilted pane may show a darker
    // part of it than the flat normal here predicts, and must not be driven to black.
    composited = max(
      baseColor.rgb * 0.4, baseColor.rgb + (resolvedReflection - envFallback) * reflWeight);
  }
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
    this.needsDepthTexture = true;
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
        // Hits count as thick as one step of the march; anything thinner leaves gaps.
        uThicknessM: {
          value: Math.max(
            this.policy.thicknessM,
            (this.policy.maxDistanceM / this.raySteps) * 1.15,
          ),
        },
        uRoughnessCutoff: { value: this.policy.roughnessCutoff },
        uEnvIntensity: { value: options.envIntensity ?? 1.0 },
        uSsrStrength: { value: options.ssrStrength ?? 0.85 },
        uSceneDepth: { value: this.dummyDepthTex },
        uHasSceneDepth: { value: 0 },
        uHasSky: { value: 0 },
        uSkySunDir: { value: new THREE.Vector3(0, 1, 0) },
        uSkyZenith: { value: new THREE.Color() },
        uSkyHorizon: { value: new THREE.Color() },
        uSkyGlow: { value: new THREE.Color() },
        uSkyShape: { value: new THREE.Vector3() },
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

  override setDepthTexture(depthTexture: THREE.Texture): void {
    Object.assign(this.shaderMaterial.uniforms, {
      uSceneDepth: { value: depthTexture },
      uHasSceneDepth: { value: 1 },
    });
  }

  /** Rays that hit nothing see the scene's own sky instead of the fallback photo. */
  setSky(sky: SkyGradientUniforms, sunDirection: { value: THREE.Vector3 }): void {
    Object.assign(this.shaderMaterial.uniforms, sky, {
      uSkySunDir: sunDirection,
      uHasSky: { value: 1 },
    });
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
