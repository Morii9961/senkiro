import * as THREE from 'three';

import type { QualityTier, WebGL2Capabilities } from '../types.ts';

/**
 * Post-processing quality tier policy, HalfFloat/LDR fallback resolution,
 * and selective HDR Bloom luminance threshold guardrails (`P3.5-3D-V2-W1-S2` M3).
 */

/** Hard floor guaranteeing selective HDR Bloom never washes out daytime diffuse architecture. */
export const MIN_SELECTIVE_BLOOM_THRESHOLD = 1.05;
export const MAX_SELECTIVE_BLOOM_THRESHOLD = 1.65;

export type SmaaPresetName = 'LOW' | 'MEDIUM' | 'HIGH' | 'ULTRA';

export interface N8AOPolicy {
  readonly enabled: boolean;
  readonly halfRes: boolean;
  readonly aoRadius: number;
  readonly distanceFalloff: number;
  readonly intensity: number;
  readonly aoSamples: number;
  readonly denoiseSamples: number;
  readonly qualityMode: 'Performance' | 'Low' | 'Medium' | 'High';
}

export interface SelectiveBloomPolicy {
  readonly enabled: boolean;
  readonly luminanceThreshold: number;
  readonly luminanceSmoothing: number;
  readonly intensity: number;
  readonly mipmapBlur: boolean;
  readonly radius: number;
}

export interface SmaaPolicy {
  readonly enabled: boolean;
  readonly preset: SmaaPresetName;
}

export interface V2PostFxQualityPolicy {
  readonly tier: QualityTier;
  readonly composerEnabled: boolean;
  readonly hdrPreferred: boolean;
  readonly n8ao: N8AOPolicy;
  readonly bloom: SelectiveBloomPolicy;
  readonly smaa: SmaaPolicy;
  readonly toneMapping: 'AGX';
}

export const V2_POSTFX_QUALITY_POLICIES: Readonly<Record<QualityTier, V2PostFxQualityPolicy>> =
  Object.freeze({
    high: {
      tier: 'high',
      composerEnabled: true,
      hdrPreferred: true,
      n8ao: {
        enabled: true,
        halfRes: false,
        // W4 P1-6: wider/stronger contact AO grounds plinths, planters, benches and trunks.
        aoRadius: 2.4,
        distanceFalloff: 1.0,
        intensity: 2.3,
        aoSamples: 16,
        denoiseSamples: 8,
        qualityMode: 'Medium',
      },
      bloom: {
        enabled: true,
        luminanceThreshold: 1.15,
        luminanceSmoothing: 0.14,
        intensity: 0.36,
        mipmapBlur: true,
        radius: 0.65,
      },
      smaa: {
        enabled: true,
        preset: 'HIGH',
      },
      toneMapping: 'AGX',
    },
    default: {
      tier: 'default',
      composerEnabled: true,
      hdrPreferred: true,
      n8ao: {
        enabled: true,
        halfRes: true,
        aoRadius: 2.0,
        distanceFalloff: 1.0,
        intensity: 1.95,
        aoSamples: 8,
        denoiseSamples: 4,
        qualityMode: 'Performance',
      },
      bloom: {
        enabled: true,
        luminanceThreshold: 1.18,
        luminanceSmoothing: 0.12,
        intensity: 0.3,
        mipmapBlur: true,
        radius: 0.55,
      },
      smaa: {
        enabled: true,
        preset: 'MEDIUM',
      },
      toneMapping: 'AGX',
    },
    compat: {
      tier: 'compat',
      composerEnabled: false,
      hdrPreferred: false,
      n8ao: {
        enabled: false,
        halfRes: true,
        aoRadius: 1.0,
        distanceFalloff: 1.0,
        intensity: 0.0,
        aoSamples: 8,
        denoiseSamples: 4,
        qualityMode: 'Performance',
      },
      bloom: {
        enabled: false,
        luminanceThreshold: 1.35,
        luminanceSmoothing: 0.1,
        intensity: 0.0,
        mipmapBlur: true,
        radius: 0.4,
      },
      smaa: {
        enabled: false,
        preset: 'LOW',
      },
      toneMapping: 'AGX',
    },
  });

export interface FrameBufferResolution {
  readonly frameBufferType: THREE.TextureDataType;
  readonly hdrActive: boolean;
  readonly fallbackReason: string | null;
}

/**
 * Selects `THREE.HalfFloatType` when the tier wants HDR and `EXT_color_buffer_float` is supported;
 * automatically degrades to `THREE.UnsignedByteType` (LDR) otherwise without throwing.
 */
export function resolvePostFxFrameBufferType(
  tier: QualityTier,
  capabilities: Pick<WebGL2Capabilities, 'webgl2Supported' | 'floatRenderTargetSupported'>,
): FrameBufferResolution {
  const policy = V2_POSTFX_QUALITY_POLICIES[tier];
  if (!policy.composerEnabled || !policy.hdrPreferred) {
    return {
      frameBufferType: THREE.UnsignedByteType,
      hdrActive: false,
      fallbackReason: tier === 'compat' ? 'compat_tier_bypass' : 'ldr_policy',
    };
  }
  if (!capabilities.webgl2Supported) {
    return {
      frameBufferType: THREE.UnsignedByteType,
      hdrActive: false,
      fallbackReason: 'webgl2_unavailable',
    };
  }
  if (!capabilities.floatRenderTargetSupported) {
    return {
      frameBufferType: THREE.UnsignedByteType,
      hdrActive: false,
      fallbackReason: 'missing_ext_color_buffer_float',
    };
  }
  return {
    frameBufferType: THREE.HalfFloatType,
    hdrActive: true,
    fallbackReason: null,
  };
}

/**
 * Enforces `luminanceThreshold > 1.0` across all lighting conditions so HDR Bloom only activates
 * on emissive highlights (train headlights, ATOS LEDs, signs, night windows, footprint ribbons)
 * and NEVER washes out bright daytime concrete or architecture.
 */
export function resolveSelectiveBloomThreshold(
  requestedThreshold: number,
  solarAltitudeDeg = 20,
): number {
  const safeRequested = Number.isFinite(requestedThreshold) ? requestedThreshold : 1.15;
  // During bright daylight (sun altitude > 5°), raise floor further to keep sunlit concrete crisp
  const daylightBoost =
    solarAltitudeDeg > 5 ? Math.min(0.22, ((solarAltitudeDeg - 5) / 40) * 0.22) : 0;
  const floor = MIN_SELECTIVE_BLOOM_THRESHOLD + daylightBoost;
  return Math.max(floor, Math.min(MAX_SELECTIVE_BLOOM_THRESHOLD, Math.max(safeRequested, floor)));
}

export interface EffectivePostFxPlan {
  readonly tier: QualityTier;
  readonly composerEnabled: boolean;
  readonly frameBufferType: THREE.TextureDataType;
  readonly hdrActive: boolean;
  readonly fallbackReason: string | null;
  readonly n8aoEnabled: boolean;
  readonly n8aoHalfRes: boolean;
  readonly bloomEnabled: boolean;
  readonly bloomThreshold: number;
  readonly bloomIntensity: number;
  readonly smaaEnabled: boolean;
  readonly smaaPreset: SmaaPresetName;
  readonly toneMapping: 'AGX';
}

export function computeEffectivePostFxPlan(
  tier: QualityTier,
  capabilities: Pick<WebGL2Capabilities, 'webgl2Supported' | 'floatRenderTargetSupported'>,
  solarAltitudeDeg = 20,
): EffectivePostFxPlan {
  const policy = V2_POSTFX_QUALITY_POLICIES[tier];
  const fb = resolvePostFxFrameBufferType(tier, capabilities);
  // Selective HDR Bloom requires a floating-point linear buffer (>1.0 values cannot exist in LDR RGBA8)
  const bloomEnabled = policy.composerEnabled && policy.bloom.enabled && fb.hdrActive;
  const bloomThreshold = resolveSelectiveBloomThreshold(
    policy.bloom.luminanceThreshold,
    solarAltitudeDeg,
  );

  return {
    tier,
    composerEnabled: policy.composerEnabled && capabilities.webgl2Supported,
    frameBufferType: fb.frameBufferType,
    hdrActive: fb.hdrActive,
    fallbackReason: fb.fallbackReason,
    n8aoEnabled: policy.composerEnabled && policy.n8ao.enabled && capabilities.webgl2Supported,
    n8aoHalfRes: policy.n8ao.halfRes,
    bloomEnabled,
    bloomThreshold,
    bloomIntensity: bloomEnabled ? policy.bloom.intensity : 0,
    smaaEnabled: policy.composerEnabled && policy.smaa.enabled && capabilities.webgl2Supported,
    smaaPreset: policy.smaa.preset,
    toneMapping: policy.toneMapping,
  };
}
