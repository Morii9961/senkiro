import { N8AOPostPass } from 'n8ao';
import {
  BlendFunction,
  BloomEffect,
  Effect,
  EffectComposer,
  EffectPass,
  type Pass,
  RenderPass,
  SMAAEffect,
  SMAAPreset,
  ToneMappingEffect,
  ToneMappingMode,
} from 'postprocessing';
import * as THREE from 'three';

import { detectWebGL2Capabilities, type GpuResourceRegistry } from '../gpu/lifecycle.ts';
import type { QualityTier, WebGL2Capabilities } from '../types.ts';
import {
  AsymmetricLog2AutoExposure,
  type AutoExposureConfig,
  type AutoExposureState,
  DynamicResolutionScaler,
  type DynamicResolutionScalerConfig,
  type DynamicResolutionState,
} from './auto-exposure-and-scaler.ts';
import { MotionBlurPass } from './motion-blur-pass.ts';
import { ScreenSpaceReflectionPass, SSR_TIER_POLICIES } from './ssr-pass.ts';

/**
 * Full V3 Post-Processing Pipeline (`P3.5-3D-V3-W1-S2` M2):
 * - `N8AO` (`high`: full-res, `default`: half-res, `compat`: downsampled half-res performance)
 * - `SSR` (`ScreenSpaceReflectionPass`: 56 / 40 / 32 adaptive ray steps + `.hdr` PMREM fallback)
 * - Light motion blur of a passing train or a passing city (`high` only, switchable)
 * - Restrained selective `HDR Bloom` (`luminanceThreshold > 1.05`, never washes out daylight)
 * - `SMAA` anti-aliasing (`HIGH` / `MEDIUM` / `LOW`)
 * - 8-bit Triangular-PDF Dithering (`DitheringEffect`) eliminating sky/fog gradient banding
 * - `AgX` Filmic Tone Mapping
 * - Log2 Asymmetric Human-Eye Auto-Exposure (`0.365 s` dark→bright, `0.76 s` bright→dark)
 * - Dynamic Resolution Scaler + deterministic `GpuResourceRegistry` 10× zero-leak disposal.
 */

/** Hard floor ensuring selective HDR Bloom strictly exceeds 1.05 linear luminance. */
export const MIN_V3_BLOOM_THRESHOLD = 1.06;

export type SmaaPresetName = 'LOW' | 'MEDIUM' | 'HIGH' | 'ULTRA';

export interface WorldPostFxQualityPolicy {
  readonly tier: QualityTier;
  readonly hdrPreferred: boolean;
  readonly n8ao: {
    readonly enabled: boolean;
    readonly halfRes: boolean;
    readonly aoRadius: number;
    readonly distanceFalloff: number;
    readonly intensity: number;
    readonly aoSamples: number;
    readonly denoiseSamples: number;
    readonly qualityMode: 'Performance' | 'Low' | 'Medium' | 'High';
  };
  readonly ssr: {
    readonly enabled: boolean;
    readonly raySteps: number;
    readonly binaryRefineSteps: number;
    readonly halfRes: boolean;
  };
  readonly bloom: {
    readonly enabled: boolean;
    readonly luminanceThreshold: number;
    readonly luminanceSmoothing: number;
    readonly intensity: number;
    readonly mipmapBlur: boolean;
    readonly radius: number;
  };
  readonly smaa: {
    readonly enabled: boolean;
    readonly preset: SmaaPresetName;
  };
  readonly motionBlur: { readonly enabled: boolean; readonly samples: number };
  readonly ditheringEnabled: boolean;
  readonly toneMapping: 'AGX';
}

export const WORLD_POSTFX_POLICIES: Readonly<Record<QualityTier, WorldPostFxQualityPolicy>> =
  Object.freeze({
    high: {
      tier: 'high',
      hdrPreferred: true,
      n8ao: {
        enabled: true,
        halfRes: false,
        aoRadius: 2.2,
        distanceFalloff: 1.0,
        intensity: 2.1,
        aoSamples: 16,
        denoiseSamples: 8,
        qualityMode: 'High',
      },
      ssr: {
        enabled: true,
        raySteps: SSR_TIER_POLICIES.high.raySteps,
        binaryRefineSteps: SSR_TIER_POLICIES.high.binaryRefineSteps,
        halfRes: false,
      },
      bloom: {
        enabled: true,
        luminanceThreshold: 1.12,
        luminanceSmoothing: 0.14,
        intensity: 0.34,
        mipmapBlur: true,
        radius: 0.62,
      },
      smaa: {
        enabled: true,
        preset: 'HIGH',
      },
      motionBlur: { enabled: true, samples: 10 },
      ditheringEnabled: true,
      toneMapping: 'AGX',
    },
    default: {
      tier: 'default',
      hdrPreferred: true,
      n8ao: {
        enabled: true,
        halfRes: true,
        aoRadius: 2.0,
        distanceFalloff: 1.0,
        intensity: 1.85,
        aoSamples: 8,
        denoiseSamples: 4,
        qualityMode: 'Medium',
      },
      ssr: {
        enabled: true,
        raySteps: SSR_TIER_POLICIES.default.raySteps,
        binaryRefineSteps: SSR_TIER_POLICIES.default.binaryRefineSteps,
        halfRes: false,
      },
      bloom: {
        enabled: true,
        luminanceThreshold: 1.15,
        luminanceSmoothing: 0.12,
        intensity: 0.28,
        mipmapBlur: true,
        radius: 0.54,
      },
      smaa: {
        enabled: true,
        preset: 'MEDIUM',
      },
      motionBlur: { enabled: false, samples: 0 },
      ditheringEnabled: true,
      toneMapping: 'AGX',
    },
    compat: {
      tier: 'compat',
      hdrPreferred: true,
      n8ao: {
        enabled: true,
        halfRes: true,
        aoRadius: 1.6,
        distanceFalloff: 1.1,
        intensity: 1.45,
        aoSamples: 8,
        denoiseSamples: 4,
        qualityMode: 'Performance',
      },
      ssr: {
        enabled: true,
        raySteps: SSR_TIER_POLICIES.compat.raySteps,
        binaryRefineSteps: SSR_TIER_POLICIES.compat.binaryRefineSteps,
        halfRes: true,
      },
      bloom: {
        enabled: true,
        luminanceThreshold: 1.2,
        luminanceSmoothing: 0.1,
        intensity: 0.22,
        mipmapBlur: true,
        radius: 0.48,
      },
      smaa: {
        enabled: true,
        preset: 'LOW',
      },
      motionBlur: { enabled: false, samples: 0 },
      ditheringEnabled: true,
      toneMapping: 'AGX',
    },
  });

/**
 * 8-bit Triangular-PDF Interleaved Gradient Noise Dithering GLSL fragment shader for `postprocessing`.
 * Breaks up 8-bit quantization banding across physical Rayleigh/Mie twilight skies and aerial fog.
 */
export const DITHERING_EFFECT_FRAGMENT_SHADER = /* glsl */ `
float senkInterleavedGradientNoise(vec2 fragCoord) {
  vec3 magic = vec3(0.06711056, 0.00583715, 52.9829189);
  return fract(magic.z * fract(dot(fragCoord, magic.xy)));
}

void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
  float n1 = senkInterleavedGradientNoise(gl_FragCoord.xy);
  float n2 = senkInterleavedGradientNoise(gl_FragCoord.xy + vec2(47.0, 17.0));
  // Triangular probability distribution in [-1, +1] LSB of 8-bit sRGB output
  float triNoise = (n1 + n2 - 1.0) * (1.0 / 255.0);
  outputColor = vec4(clamp(inputColor.rgb + vec3(triNoise), 0.0, 1.0), inputColor.a);
}
`;

export class DitheringEffect extends Effect {
  constructor() {
    super('DitheringEffect', DITHERING_EFFECT_FRAGMENT_SHADER, {
      blendFunction: BlendFunction.NORMAL,
    });
  }
}

export interface WorldPostFxRendererLike {
  render(scene: THREE.Scene, camera: THREE.Camera): void;
  getContext?: () => WebGL2RenderingContext | WebGLRenderingContext | null;
  getDrawingBufferSize?: (target: THREE.Vector2) => THREE.Vector2;
  toneMapping: THREE.ToneMapping;
  toneMappingExposure: number;
  outputColorSpace: THREE.ColorSpace;
}

export interface WorldComposerBackendHandle {
  readonly passCount: number;
  readonly ssrPass: ScreenSpaceReflectionPass | null;
  readonly motionBlurPass?: MotionBlurPass | null;
  readonly renderTargets: readonly THREE.WebGLRenderTarget[];
  render(deltaSec?: number): void;
  setSize(width: number, height: number): void;
  setBloomThreshold(threshold: number, intensity?: number): void;
  dispose(): void;
}

export interface WorldComposerFactoryContext {
  readonly renderer: WorldPostFxRendererLike;
  readonly scene: THREE.Scene;
  readonly camera: THREE.Camera;
  readonly policy: WorldPostFxQualityPolicy;
  readonly frameBufferType: THREE.TextureDataType;
  readonly width: number;
  readonly height: number;
  readonly fallbackEnvTexture: THREE.Texture | null;
  readonly registry: GpuResourceRegistry;
}

export type WorldComposerFactory = (ctx: WorldComposerFactoryContext) => WorldComposerBackendHandle;

function mapSmaaPreset(preset: SmaaPresetName): SMAAPreset {
  switch (preset) {
    case 'LOW':
      return SMAAPreset.LOW;
    case 'MEDIUM':
      return SMAAPreset.MEDIUM;
    case 'HIGH':
      return SMAAPreset.HIGH;
    case 'ULTRA':
      return SMAAPreset.ULTRA;
  }
}

/**
 * Default production backend assembling:
 * `RenderPass` → `N8AOPostPass` → `ScreenSpaceReflectionPass` → `MotionBlurPass` → `EffectPass(Bloom + AgX + SMAA + 8-bit Dithering)`.
 */
export function createDefaultWorldComposerBackend(
  ctx: WorldComposerFactoryContext,
): WorldComposerBackendHandle {
  const { renderer, scene, camera, policy, frameBufferType, width, height, registry } = ctx;

  const composer = new EffectComposer(renderer as unknown as THREE.WebGLRenderer, {
    frameBufferType,
    multisampling: 0,
  });
  composer.setSize(width, height, false);

  const passes: Pass[] = [];
  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);
  passes.push(renderPass);

  let n8aoPass: N8AOPostPass | null = null;
  if (policy.n8ao.enabled) {
    n8aoPass = new N8AOPostPass(scene, camera, width, height);
    n8aoPass.setQualityMode(policy.n8ao.qualityMode);
    n8aoPass.configuration.halfRes = policy.n8ao.halfRes;
    n8aoPass.configuration.aoRadius = policy.n8ao.aoRadius;
    n8aoPass.configuration.distanceFalloff = policy.n8ao.distanceFalloff;
    n8aoPass.configuration.intensity = policy.n8ao.intensity;
    n8aoPass.configuration.aoSamples = policy.n8ao.aoSamples;
    n8aoPass.configuration.denoiseSamples = policy.n8ao.denoiseSamples;
    n8aoPass.configuration.gammaCorrection = false;
    composer.addPass(n8aoPass);
    passes.push(n8aoPass);
  }

  let ssrPass: ScreenSpaceReflectionPass | null = null;
  if (policy.ssr.enabled) {
    ssrPass = new ScreenSpaceReflectionPass(camera, {
      qualityTier: policy.tier,
      raySteps: policy.ssr.raySteps,
      binaryRefineSteps: policy.ssr.binaryRefineSteps,
      fallbackEnvTexture: ctx.fallbackEnvTexture,
      registry,
    });
    ssrPass.setSize(width, height);
    composer.addPass(ssrPass);
    passes.push(ssrPass);
  }

  let motionBlurPass: MotionBlurPass | null = null;
  if (policy.motionBlur.enabled) {
    motionBlurPass = new MotionBlurPass(camera, policy.motionBlur.samples, registry);
    motionBlurPass.setSize(width, height);
    composer.addPass(motionBlurPass);
    passes.push(motionBlurPass);
  }

  let bloomEffect: BloomEffect | null = null;
  const effects: Effect[] = [];

  if (policy.bloom.enabled) {
    bloomEffect = new BloomEffect({
      blendFunction: BlendFunction.ADD,
      mipmapBlur: policy.bloom.mipmapBlur,
      luminanceThreshold: Math.max(MIN_V3_BLOOM_THRESHOLD, policy.bloom.luminanceThreshold),
      luminanceSmoothing: policy.bloom.luminanceSmoothing,
      intensity: policy.bloom.intensity,
      radius: policy.bloom.radius,
    });
    effects.push(bloomEffect);
  }

  const toneMappingEffect = new ToneMappingEffect({
    mode: ToneMappingMode.AGX,
  });
  effects.push(toneMappingEffect);

  if (policy.smaa.enabled) {
    effects.push(new SMAAEffect({ preset: mapSmaaPreset(policy.smaa.preset) }));
  }

  if (policy.ditheringEnabled) {
    effects.push(new DitheringEffect());
  }

  const effectPass = new EffectPass(camera, ...effects);
  composer.addPass(effectPass);
  passes.push(effectPass);

  const renderTargets: THREE.WebGLRenderTarget[] = [];
  if (composer.inputBuffer) {
    renderTargets.push(composer.inputBuffer);
  }
  if (composer.outputBuffer) {
    renderTargets.push(composer.outputBuffer);
  }

  let disposed = false;
  return {
    passCount: passes.length,
    ssrPass,
    motionBlurPass,
    renderTargets,
    render(deltaSec?: number) {
      if (!disposed) {
        composer.render(deltaSec);
      }
    },
    setSize(nextW: number, nextH: number) {
      if (!disposed) {
        composer.setSize(nextW, nextH, false);
        n8aoPass?.setSize(nextW, nextH);
        ssrPass?.setSize(nextW, nextH);
        motionBlurPass?.setSize(nextW, nextH);
      }
    },
    setBloomThreshold(threshold: number, intensity?: number) {
      if (!disposed && bloomEffect) {
        bloomEffect.luminanceMaterial.threshold = Math.max(MIN_V3_BLOOM_THRESHOLD, threshold);
        if (intensity !== undefined) {
          bloomEffect.intensity = Math.max(0, intensity);
        }
      }
    },
    dispose() {
      if (disposed) {
        return;
      }
      disposed = true;
      motionBlurPass?.dispose();
      ssrPass?.dispose();
      n8aoPass?.dispose();
      composer.dispose();
    },
  };
}

export interface WorldPostFxPipelineOptions {
  readonly qualityTier?: QualityTier;
  readonly capabilities?: WebGL2Capabilities;
  readonly width?: number;
  readonly height?: number;
  readonly fallbackEnvTexture?: THREE.Texture | null;
  readonly autoExposure?: AutoExposureConfig;
  readonly resolutionScaler?: DynamicResolutionScalerConfig;
  readonly composerFactory?: WorldComposerFactory;
}

export interface WorldPostFxDiagnostics {
  readonly tier: QualityTier;
  readonly hdrActive: boolean;
  readonly frameBufferType: THREE.TextureDataType;
  readonly n8aoEnabled: boolean;
  readonly n8aoHalfRes: boolean;
  readonly ssrEnabled: boolean;
  readonly ssrRaySteps: number;
  readonly bloomEnabled: boolean;
  readonly bloomThreshold: number;
  readonly smaaEnabled: boolean;
  readonly ditheringEnabled: boolean;
  readonly toneMapping: 'AGX';
  readonly exposure: number;
  readonly resolutionScale: number;
  readonly width: number;
  readonly height: number;
  readonly passCount: number;
  readonly disposed: boolean;
}

/**
 * Complete V3 post-processing orchestrator combining N8AO + adaptive SSR + selective HDR Bloom +
 * SMAA + 8-bit dithering + AgX tone mapping + log2 asymmetric human-eye auto-exposure + dynamic
 * resolution scaling, with full `GpuResourceRegistry` tracking for 10× mount/unmount zero-leak.
 */
export class WorldPostFxPipeline {
  readonly autoExposure: AsymmetricLog2AutoExposure;
  readonly resolutionScaler: DynamicResolutionScaler;

  private readonly capabilities: WebGL2Capabilities;
  private readonly composerFactory: WorldComposerFactory;
  private tier: QualityTier;
  private policy: WorldPostFxQualityPolicy;
  private frameBufferType: THREE.TextureDataType;
  private hdrActive: boolean;
  private baseWidth: number;
  private baseHeight: number;
  private scaledWidth: number;
  private scaledHeight: number;
  private fallbackEnvTexture: THREE.Texture | null;
  private backend: WorldComposerBackendHandle | null = null;
  private trackedTargets: THREE.WebGLRenderTarget[] = [];
  private disposed = false;

  constructor(
    private readonly renderer: WorldPostFxRendererLike,
    private readonly scene: THREE.Scene,
    private readonly camera: THREE.Camera,
    private readonly registry: GpuResourceRegistry,
    options: WorldPostFxPipelineOptions = {},
  ) {
    this.tier = options.qualityTier ?? 'default';
    this.policy = WORLD_POSTFX_POLICIES[this.tier];
    this.composerFactory = options.composerFactory ?? createDefaultWorldComposerBackend;
    this.fallbackEnvTexture = options.fallbackEnvTexture ?? null;

    this.capabilities =
      options.capabilities ?? detectWebGL2Capabilities(this.renderer.getContext?.() ?? null);

    this.hdrActive =
      this.policy.hdrPreferred &&
      this.capabilities.webgl2Supported &&
      this.capabilities.floatRenderTargetSupported;
    this.frameBufferType = this.hdrActive ? THREE.HalfFloatType : THREE.UnsignedByteType;

    const sizeVec = new THREE.Vector2(options.width ?? 1280, options.height ?? 720);
    if (!options.width && !options.height && this.renderer.getDrawingBufferSize) {
      this.renderer.getDrawingBufferSize(sizeVec);
    }
    this.baseWidth = Math.max(1, Math.floor(sizeVec.x || 1280));
    this.baseHeight = Math.max(1, Math.floor(sizeVec.y || 720));

    this.autoExposure = new AsymmetricLog2AutoExposure(options.autoExposure);
    this.resolutionScaler = new DynamicResolutionScaler(options.resolutionScaler);
    this.scaledWidth = Math.max(1, Math.round(this.baseWidth * this.resolutionScaler.scale));
    this.scaledHeight = Math.max(1, Math.round(this.baseHeight * this.resolutionScaler.scale));

    this.renderer.toneMapping = THREE.AgXToneMapping;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMappingExposure = this.autoExposure.getState().exposure;

    this.rebuildBackend();
  }

  private rebuildBackend(): void {
    this.teardownBackend();
    if (this.disposed) {
      return;
    }
    const handle = this.composerFactory({
      renderer: this.renderer,
      scene: this.scene,
      camera: this.camera,
      policy: this.policy,
      frameBufferType: this.frameBufferType,
      width: this.scaledWidth,
      height: this.scaledHeight,
      fallbackEnvTexture: this.fallbackEnvTexture,
      registry: this.registry,
    });
    this.backend = handle;
    this.trackedTargets = [...handle.renderTargets];
    for (const rt of this.trackedTargets) {
      this.registry.trackRenderTarget(rt);
    }
  }

  private teardownBackend(): void {
    for (const rt of this.trackedTargets) {
      this.registry.untrackAndDisposeRenderTarget(rt);
    }
    this.trackedTargets = [];
    if (this.backend) {
      this.backend.dispose();
      this.backend = null;
    }
  }

  setFallbackEnvironment(texture: THREE.Texture | null, envIntensity = 1.0): void {
    this.fallbackEnvTexture = texture;
    this.backend?.ssrPass?.setFallbackEnvironment(texture, envIntensity);
  }

  setQualityTier(tier: QualityTier): void {
    if (this.disposed || tier === this.tier) {
      return;
    }
    this.tier = tier;
    this.policy = WORLD_POSTFX_POLICIES[tier];
    this.hdrActive =
      this.policy.hdrPreferred &&
      this.capabilities.webgl2Supported &&
      this.capabilities.floatRenderTargetSupported;
    this.frameBufferType = this.hdrActive ? THREE.HalfFloatType : THREE.UnsignedByteType;
    this.rebuildBackend();
  }

  setSize(width: number, height: number): void {
    if (this.disposed) {
      return;
    }
    this.baseWidth = Math.max(1, Math.floor(width));
    this.baseHeight = Math.max(1, Math.floor(height));
    this.scaledWidth = Math.max(1, Math.round(this.baseWidth * this.resolutionScaler.scale));
    this.scaledHeight = Math.max(1, Math.round(this.baseHeight * this.resolutionScaler.scale));
    this.backend?.setSize(this.scaledWidth, this.scaledHeight);
  }

  /**
   * Steps auto-exposure, dynamic resolution scaling, and renders the full post-processing stack.
   */
  renderFrame(input: {
    readonly dtSec: number;
    readonly sceneLuminanceLinear?: number;
    readonly lastFrameTimeMs?: number;
  }): {
    readonly exposureState: AutoExposureState;
    readonly resolutionState: DynamicResolutionState;
  } {
    const exposureState =
      input.sceneLuminanceLinear !== undefined
        ? this.autoExposure.update(input.sceneLuminanceLinear, input.dtSec)
        : this.autoExposure.getState();

    this.renderer.toneMappingExposure = exposureState.exposure;

    const resolutionState = this.resolutionScaler.recordFrame(
      input.lastFrameTimeMs ?? input.dtSec * 1000,
      this.baseWidth,
      this.baseHeight,
    );

    if (
      resolutionState.changed &&
      (resolutionState.scaledWidth !== this.scaledWidth ||
        resolutionState.scaledHeight !== this.scaledHeight)
    ) {
      this.scaledWidth = resolutionState.scaledWidth;
      this.scaledHeight = resolutionState.scaledHeight;
      this.backend?.setSize(this.scaledWidth, this.scaledHeight);
    }

    if (!this.disposed) {
      if (this.backend) {
        this.backend.render(input.dtSec);
      } else {
        this.renderer.render(this.scene, this.camera);
      }
    }

    return { exposureState, resolutionState };
  }

  getDiagnostics(): WorldPostFxDiagnostics {
    return {
      tier: this.tier,
      hdrActive: this.hdrActive,
      frameBufferType: this.frameBufferType,
      n8aoEnabled: this.policy.n8ao.enabled,
      n8aoHalfRes: this.policy.n8ao.halfRes,
      ssrEnabled: this.policy.ssr.enabled,
      ssrRaySteps: this.policy.ssr.raySteps,
      bloomEnabled: this.policy.bloom.enabled,
      bloomThreshold: this.policy.bloom.luminanceThreshold,
      smaaEnabled: this.policy.smaa.enabled,
      ditheringEnabled: this.policy.ditheringEnabled,
      toneMapping: this.policy.toneMapping,
      exposure: this.autoExposure.getState().exposure,
      resolutionScale: this.resolutionScaler.scale,
      width: this.scaledWidth,
      height: this.scaledHeight,
      passCount: this.backend?.passCount ?? 0,
      disposed: this.disposed,
    };
  }

  dispose(): void {
    if (this.disposed) {
      return;
    }
    this.disposed = true;
    this.teardownBackend();
  }
}
