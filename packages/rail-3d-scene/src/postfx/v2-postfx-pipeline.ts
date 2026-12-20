import { N8AOPostPass } from 'n8ao';
import {
  BlendFunction,
  BloomEffect,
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

import { detectWebGL2Capabilities } from '../gpu/capabilities.ts';
import type { GpuResourceRegistry } from '../gpu/lifecycle.ts';
import type { LightingLookbookParams } from '../lighting/presets-and-exposure.ts';
import type { QualityTier, WebGL2Capabilities } from '../types.ts';
import {
  computeEffectivePostFxPlan,
  type EffectivePostFxPlan,
  resolveSelectiveBloomThreshold,
  type SmaaPresetName,
  V2_POSTFX_QUALITY_POLICIES,
} from './quality-policy.ts';

/**
 * Film-grade post-processing pipeline (`P3.5-3D-V2-W1-S2` M3):
 * - `EffectComposer` with adaptive `HalfFloatType` (automatically degrades to `UnsignedByteType` LDR
 *   when `EXT_color_buffer_float` is missing).
 * - `N8AOPostPass` contact shadows (`high`: full-res, `default`: halfRes, `compat`: off).
 * - Selective `HDR Bloom` (`luminanceThreshold > 1.0`, `mipmapBlur: true`, never washes out daylight).
 * - `AgX` ToneMapping + `SMAA` anti-aliasing.
 * - Full `GpuResourceRegistry` tracking so 10x create/dispose cycles return exact 0 resources.
 */

export interface PostFxRendererLike {
  render(scene: THREE.Scene, camera: THREE.Camera): void;
  getContext?: () => WebGL2RenderingContext | WebGLRenderingContext | null;
  getDrawingBufferSize?: (target: THREE.Vector2) => THREE.Vector2;
  toneMapping: THREE.ToneMapping;
  toneMappingExposure: number;
  outputColorSpace: THREE.ColorSpace;
}

export interface ComposerBackendHandle {
  readonly passCount: number;
  readonly renderTargets: readonly THREE.WebGLRenderTarget[];
  readonly materials: readonly THREE.Material[];
  readonly textures: readonly THREE.Texture[];
  render(deltaSec?: number): void;
  setSize(width: number, height: number): void;
  setBloomParams(threshold: number, intensity: number): void;
  dispose(): void;
}

export interface ComposerFactoryContext {
  readonly renderer: PostFxRendererLike;
  readonly scene: THREE.Scene;
  readonly camera: THREE.Camera;
  readonly plan: EffectivePostFxPlan;
  readonly width: number;
  readonly height: number;
}

export type ComposerFactory = (ctx: ComposerFactoryContext) => ComposerBackendHandle;

export interface V2PostFxPipelineOptions {
  readonly qualityTier?: QualityTier;
  readonly capabilities?: WebGL2Capabilities;
  readonly width?: number;
  readonly height?: number;
  readonly initialSolarAltitudeDeg?: number;
  readonly composerFactory?: ComposerFactory;
}

export interface V2PostFxDiagnostics {
  readonly tier: QualityTier;
  readonly activeMode: 'postfx_hdr' | 'postfx_ldr_fallback' | 'compat_direct';
  readonly frameBufferType: THREE.TextureDataType;
  readonly hdrActive: boolean;
  readonly fallbackReason: string | null;
  readonly n8aoEnabled: boolean;
  readonly n8aoHalfRes: boolean;
  readonly bloomEnabled: boolean;
  readonly bloomThreshold: number;
  readonly bloomIntensity: number;
  readonly smaaEnabled: boolean;
  readonly toneMapping: 'AGX';
  readonly passCount: number;
  readonly width: number;
  readonly height: number;
  readonly disposed: boolean;
}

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
 * Default production backend wiring `postprocessing` (`EffectComposer`, `RenderPass`, `EffectPass`,
 * `BloomEffect`, `ToneMappingEffect(AGX)`, `SMAAEffect`) + `n8ao` (`N8AOPostPass`).
 */
export function createDefaultPostFxComposerBackend(
  ctx: ComposerFactoryContext,
): ComposerBackendHandle {
  const { renderer, scene, camera, plan, width, height } = ctx;
  const policy = V2_POSTFX_QUALITY_POLICIES[plan.tier];

  const composer = new EffectComposer(renderer as unknown as THREE.WebGLRenderer, {
    frameBufferType: plan.frameBufferType,
    multisampling: 0,
  });
  composer.setSize(width, height, false);

  const passes: Pass[] = [];
  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);
  passes.push(renderPass);

  let n8aoPass: N8AOPostPass | null = null;
  if (plan.n8aoEnabled) {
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

  let bloomEffect: BloomEffect | null = null;
  const effects: Array<BloomEffect | ToneMappingEffect | SMAAEffect> = [];

  if (plan.bloomEnabled) {
    bloomEffect = new BloomEffect({
      blendFunction: BlendFunction.ADD,
      mipmapBlur: policy.bloom.mipmapBlur,
      luminanceThreshold: plan.bloomThreshold,
      luminanceSmoothing: policy.bloom.luminanceSmoothing,
      intensity: plan.bloomIntensity,
      radius: policy.bloom.radius,
    });
    effects.push(bloomEffect);
  }

  const toneMappingEffect = new ToneMappingEffect({
    mode: ToneMappingMode.AGX,
  });
  effects.push(toneMappingEffect);

  if (plan.smaaEnabled) {
    const smaaEffect = new SMAAEffect({
      preset: mapSmaaPreset(plan.smaaPreset),
    });
    effects.push(smaaEffect);
  }

  const effectPass = new EffectPass(camera, ...effects);
  composer.addPass(effectPass);
  passes.push(effectPass);

  // Track primary composer buffers so GpuResourceRegistry reflects active post-processing targets
  const trackedTargets: THREE.WebGLRenderTarget[] = [];
  if (composer.inputBuffer) {
    trackedTargets.push(composer.inputBuffer);
  }
  if (composer.outputBuffer) {
    trackedTargets.push(composer.outputBuffer);
  }

  let disposed = false;
  return {
    passCount: passes.length,
    renderTargets: trackedTargets,
    materials: [],
    textures: [],
    render(deltaSec?: number) {
      if (!disposed) {
        composer.render(deltaSec);
      }
    },
    setSize(nextW: number, nextH: number) {
      if (!disposed) {
        composer.setSize(nextW, nextH, false);
        n8aoPass?.setSize(nextW, nextH);
      }
    },
    setBloomParams(threshold: number, intensity: number) {
      if (!disposed && bloomEffect) {
        bloomEffect.luminanceMaterial.threshold = threshold;
        bloomEffect.intensity = intensity;
      }
    },
    dispose() {
      if (disposed) {
        return;
      }
      disposed = true;
      n8aoPass?.dispose();
      composer.dispose();
    },
  };
}

export class V2PostFxPipeline {
  private readonly capabilities: WebGL2Capabilities;
  private readonly composerFactory: ComposerFactory;
  private tier: QualityTier;
  private width: number;
  private height: number;
  private solarAltitudeDeg: number;
  private plan: EffectivePostFxPlan;
  private backend: ComposerBackendHandle | null = null;
  private trackedTargets: THREE.WebGLRenderTarget[] = [];
  private trackedMaterials: THREE.Material[] = [];
  private trackedTextures: THREE.Texture[] = [];
  private bloomThresholdOverride: number | null = null;
  private bloomIntensityOverride: number | null = null;
  private disposed = false;

  constructor(
    private readonly renderer: PostFxRendererLike,
    private readonly scene: THREE.Scene,
    private readonly camera: THREE.Camera,
    private readonly registry: GpuResourceRegistry,
    options: V2PostFxPipelineOptions = {},
  ) {
    this.tier = options.qualityTier ?? 'default';
    this.solarAltitudeDeg = options.initialSolarAltitudeDeg ?? 20;
    this.composerFactory = options.composerFactory ?? createDefaultPostFxComposerBackend;

    if (options.capabilities) {
      this.capabilities = options.capabilities;
    } else {
      const gl = this.renderer.getContext?.() ?? null;
      this.capabilities = detectWebGL2Capabilities(gl);
    }

    const sizeVec = new THREE.Vector2(options.width ?? 1280, options.height ?? 720);
    if (!options.width && !options.height && this.renderer.getDrawingBufferSize) {
      this.renderer.getDrawingBufferSize(sizeVec);
    }
    this.width = Math.max(1, Math.floor(sizeVec.x || 1280));
    this.height = Math.max(1, Math.floor(sizeVec.y || 720));

    this.plan = computeEffectivePostFxPlan(this.tier, this.capabilities, this.solarAltitudeDeg);
    this.rebuildBackend();
  }

  get qualityTier(): QualityTier {
    return this.tier;
  }

  get currentPlan(): EffectivePostFxPlan {
    return this.plan;
  }

  setQualityTier(nextTier: QualityTier): EffectivePostFxPlan {
    if (this.disposed) {
      return this.plan;
    }
    if (nextTier === this.tier && this.plan.tier === nextTier) {
      return this.plan;
    }
    this.tier = nextTier;
    this.plan = computeEffectivePostFxPlan(this.tier, this.capabilities, this.solarAltitudeDeg);
    this.rebuildBackend();
    return this.plan;
  }

  setSize(width: number, height: number): void {
    if (this.disposed) {
      return;
    }
    const nextW = Math.max(1, Math.floor(width));
    const nextH = Math.max(1, Math.floor(height));
    if (nextW === this.width && nextH === this.height) {
      return;
    }
    this.width = nextW;
    this.height = nextH;
    this.backend?.setSize(this.width, this.height);
  }

  /**
   * Synchronizes selective HDR Bloom threshold and intensity with the continuous lighting lookbook.
   * Always enforces `bloomThreshold > 1.0` to prevent daytime diffuse washout.
   */
  syncLighting(
    lighting: Pick<LightingLookbookParams, 'bloomThreshold' | 'bloomStrength'>,
    solarAltitudeDeg: number,
  ): { readonly bloomThreshold: number; readonly bloomIntensity: number } {
    this.solarAltitudeDeg = solarAltitudeDeg;
    const enforcedThreshold = resolveSelectiveBloomThreshold(
      lighting.bloomThreshold,
      solarAltitudeDeg,
    );
    const tierBloomPolicy = V2_POSTFX_QUALITY_POLICIES[this.tier].bloom;
    const scaledIntensity = this.plan.bloomEnabled
      ? Math.max(
          0,
          Math.min(0.65, lighting.bloomStrength * 1.65 + tierBloomPolicy.intensity * 0.35),
        )
      : 0;

    this.bloomThresholdOverride = enforcedThreshold;
    this.bloomIntensityOverride = scaledIntensity;

    this.plan = {
      ...this.plan,
      bloomThreshold: enforcedThreshold,
      bloomIntensity: scaledIntensity,
    };

    this.backend?.setBloomParams(enforcedThreshold, scaledIntensity);
    return {
      bloomThreshold: enforcedThreshold,
      bloomIntensity: scaledIntensity,
    };
  }

  render(deltaSec = 1 / 60): void {
    if (this.disposed) {
      return;
    }
    // Always enforce AgX + sRGB output on renderer in direct/compat mode; EffectPass handles AgX in composer mode
    if (!this.backend || !this.plan.composerEnabled) {
      this.renderer.outputColorSpace = THREE.SRGBColorSpace;
      this.renderer.toneMapping = THREE.AgXToneMapping;
      this.renderer.render(this.scene, this.camera);
      return;
    }

    // Prevent double tone-mapping when ToneMappingEffect(AGX) runs inside EffectComposer
    const prevToneMapping = this.renderer.toneMapping;
    this.renderer.toneMapping = THREE.NoToneMapping;
    try {
      this.backend.render(deltaSec);
    } finally {
      this.renderer.toneMapping = prevToneMapping;
    }
  }

  getDiagnostics(): V2PostFxDiagnostics {
    const activeMode: V2PostFxDiagnostics['activeMode'] =
      !this.plan.composerEnabled || !this.backend
        ? 'compat_direct'
        : this.plan.hdrActive
          ? 'postfx_hdr'
          : 'postfx_ldr_fallback';

    return {
      tier: this.tier,
      activeMode,
      frameBufferType: this.plan.frameBufferType,
      hdrActive: this.plan.hdrActive,
      fallbackReason: this.plan.fallbackReason,
      n8aoEnabled: this.plan.n8aoEnabled && this.backend !== null,
      n8aoHalfRes: this.plan.n8aoHalfRes,
      bloomEnabled: this.plan.bloomEnabled && this.backend !== null,
      bloomThreshold: this.bloomThresholdOverride ?? this.plan.bloomThreshold,
      bloomIntensity: this.bloomIntensityOverride ?? this.plan.bloomIntensity,
      smaaEnabled: this.plan.smaaEnabled && this.backend !== null,
      toneMapping: this.plan.toneMapping,
      passCount: this.backend?.passCount ?? 0,
      width: this.width,
      height: this.height,
      disposed: this.disposed,
    };
  }

  private releaseBackend(): void {
    if (this.backend) {
      this.backend.dispose();
      this.backend = null;
    }
    for (const rt of this.trackedTargets) {
      this.registry.untrackAndDisposeRenderTarget(rt);
    }
    this.trackedTargets = [];

    for (const tex of this.trackedTextures) {
      this.registry.untrackAndDisposeTexture(tex);
    }
    this.trackedTextures = [];

    for (const mat of this.trackedMaterials) {
      // Remove from registry by disposing via standard path; trackMaterial has no untrack helper,
      // so we dispose directly and rely on registry lifecycle when scene resets.
      mat.dispose();
    }
    this.trackedMaterials = [];
  }

  private rebuildBackend(): void {
    this.releaseBackend();

    if (!this.plan.composerEnabled) {
      this.renderer.toneMapping = THREE.AgXToneMapping;
      this.renderer.outputColorSpace = THREE.SRGBColorSpace;
      return;
    }

    const handle = this.composerFactory({
      renderer: this.renderer,
      scene: this.scene,
      camera: this.camera,
      plan: this.plan,
      width: this.width,
      height: this.height,
    });
    this.backend = handle;

    for (const rt of handle.renderTargets) {
      this.trackedTargets.push(this.registry.trackRenderTarget(rt));
    }
    for (const tex of handle.textures) {
      this.trackedTextures.push(this.registry.trackTexture(tex));
    }
    for (const mat of handle.materials) {
      this.trackedMaterials.push(this.registry.trackMaterial(mat));
    }

    if (this.bloomThresholdOverride !== null && this.bloomIntensityOverride !== null) {
      handle.setBloomParams(this.bloomThresholdOverride, this.bloomIntensityOverride);
    }
  }

  dispose(): void {
    if (this.disposed) {
      return;
    }
    this.disposed = true;
    this.releaseBackend();
  }
}
