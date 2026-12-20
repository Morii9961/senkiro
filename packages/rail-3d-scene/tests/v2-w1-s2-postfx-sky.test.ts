import { N8AOPostPass } from 'n8ao';
import {
  BloomEffect,
  EffectComposer,
  EffectPass,
  RenderPass,
  SMAAEffect,
  ToneMappingEffect,
  ToneMappingMode,
} from 'postprocessing';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';

import {
  computePresetSolarEphemeris,
  EXPOSURE_MAX,
  EXPOSURE_MIN,
  evaluateLightingFromSolar,
  GpuResourceRegistry,
  LIGHTING_PRESETS,
  type WebGL2Capabilities,
} from '../src/index.ts';
import {
  type ComposerBackendHandle,
  type ComposerFactory,
  computeEffectivePostFxPlan,
  computeHdriSlotWeights,
  createDefaultPostFxComposerBackend,
  evaluatePhysicalAtmosphere,
  MIN_SELECTIVE_BLOOM_THRESHOLD,
  PhysicalSkyAndHdriRig,
  type PostFxRendererLike,
  resolvePostFxFrameBufferType,
  resolveSelectiveBloomThreshold,
  V2_POSTFX_QUALITY_POLICIES,
  V2PostFxPipeline,
} from '../src/postfx/index.ts';

function makeCapabilities(floatRenderTargetSupported: boolean): WebGL2Capabilities {
  return {
    webgl2Supported: true,
    maxAnisotropy: 8,
    bptcSupported: true,
    rgtcSupported: true,
    etc2Supported: true,
    astcSupported: false,
    timerQuerySupported: true,
    floatRenderTargetSupported,
    textureFallbackMode: 'compressed',
    maxFallbackTextureSize: 2048,
    renderer: 'Mock WebGL2 GPU',
    vendor: 'Mock Vendor',
  };
}

function makeMockRenderer(): PostFxRendererLike & {
  directRenderCalls: number;
} {
  return {
    directRenderCalls: 0,
    toneMapping: THREE.AgXToneMapping,
    toneMappingExposure: 1.0,
    outputColorSpace: THREE.SRGBColorSpace,
    render() {
      this.directRenderCalls += 1;
    },
    getDrawingBufferSize(target: THREE.Vector2) {
      return target.set(1280, 720);
    },
  };
}

function makeHeadlessComposerFactory(tracker: {
  createdCount: number;
  disposedCount: number;
  renderCount: number;
  lastBloomThreshold: number;
  lastBloomIntensity: number;
  lastFrameBufferType: THREE.TextureDataType | null;
}): ComposerFactory {
  return (ctx): ComposerBackendHandle => {
    tracker.createdCount += 1;
    tracker.lastFrameBufferType = ctx.plan.frameBufferType;
    tracker.lastBloomThreshold = ctx.plan.bloomThreshold;
    tracker.lastBloomIntensity = ctx.plan.bloomIntensity;

    const rtA = new THREE.WebGLRenderTarget(ctx.width, ctx.height, {
      type: ctx.plan.frameBufferType,
    });
    const rtB = new THREE.WebGLRenderTarget(ctx.width, ctx.height, {
      type: ctx.plan.frameBufferType,
    });
    const auxTex = new THREE.DataTexture(new Uint8Array(16), 2, 2, THREE.RGBAFormat);
    auxTex.needsUpdate = true;
    const auxMat = new THREE.MeshBasicMaterial();

    let disposed = false;
    return {
      passCount: 1 + (ctx.plan.n8aoEnabled ? 1 : 0) + 1,
      renderTargets: [rtA, rtB],
      textures: [auxTex],
      materials: [auxMat],
      render() {
        if (!disposed) {
          tracker.renderCount += 1;
        }
      },
      setSize(w: number, h: number) {
        if (!disposed) {
          rtA.setSize(w, h);
          rtB.setSize(w, h);
        }
      },
      setBloomParams(threshold: number, intensity: number) {
        tracker.lastBloomThreshold = threshold;
        tracker.lastBloomIntensity = intensity;
      },
      dispose() {
        if (!disposed) {
          disposed = true;
          tracker.disposedCount += 1;
        }
      },
    };
  };
}

describe('P3.5-3D-V2-W1-S2 M3 · postprocessing / N8AO / Selective HDR Bloom & Physical Sky / HDRI Rig', () => {
  it('exposes real postprocessing (EffectComposer/Bloom/AgX/SMAA) and n8ao (N8AOPostPass) symbols cleanly', () => {
    expect(typeof EffectComposer).toBe('function');
    expect(typeof RenderPass).toBe('function');
    expect(typeof EffectPass).toBe('function');
    expect(typeof BloomEffect).toBe('function');
    expect(typeof ToneMappingEffect).toBe('function');
    expect(typeof SMAAEffect).toBe('function');
    expect(ToneMappingMode.AGX).toBeDefined();
    expect(typeof N8AOPostPass).toBe('function');
    expect(typeof createDefaultPostFxComposerBackend).toBe('function');
  });

  it('switches high / default / compat tiers cleanly and degrades HalfFloat -> LDR UnsignedByte when EXT_color_buffer_float is absent', () => {
    const hdrCaps = makeCapabilities(true);
    const ldrCaps = makeCapabilities(false);

    // High tier with float buffer: HalfFloat HDR + full-res N8AO + selective Bloom + SMAA HIGH + AgX
    const highPlan = computeEffectivePostFxPlan('high', hdrCaps, 45);
    expect(highPlan.composerEnabled).toBe(true);
    expect(highPlan.frameBufferType).toBe(THREE.HalfFloatType);
    expect(highPlan.hdrActive).toBe(true);
    expect(highPlan.n8aoEnabled).toBe(true);
    expect(highPlan.n8aoHalfRes).toBe(false);
    expect(highPlan.bloomEnabled).toBe(true);
    expect(highPlan.bloomThreshold).toBeGreaterThan(1.0);
    expect(highPlan.smaaEnabled).toBe(true);
    expect(highPlan.toneMapping).toBe('AGX');

    // Default tier with float buffer: HalfFloat HDR + halfRes N8AO + selective Bloom + SMAA MEDIUM
    const defaultPlan = computeEffectivePostFxPlan('default', hdrCaps, 2);
    expect(defaultPlan.frameBufferType).toBe(THREE.HalfFloatType);
    expect(defaultPlan.n8aoEnabled).toBe(true);
    expect(defaultPlan.n8aoHalfRes).toBe(true);
    expect(defaultPlan.bloomEnabled).toBe(true);
    expect(V2_POSTFX_QUALITY_POLICIES.default.smaa.preset).toBe('MEDIUM');

    // Compat tier: bypasses composer completely, disables N8AO & Bloom for integrated GPU smoothness
    const compatPlan = computeEffectivePostFxPlan('compat', hdrCaps, 2);
    expect(compatPlan.composerEnabled).toBe(false);
    expect(compatPlan.hdrActive).toBe(false);
    expect(compatPlan.n8aoEnabled).toBe(false);
    expect(compatPlan.bloomEnabled).toBe(false);
    expect(compatPlan.smaaEnabled).toBe(false);

    // Missing EXT_color_buffer_float -> graceful LDR fallback without throwing
    const fbFallback = resolvePostFxFrameBufferType('high', ldrCaps);
    expect(fbFallback.frameBufferType).toBe(THREE.UnsignedByteType);
    expect(fbFallback.hdrActive).toBe(false);
    expect(fbFallback.fallbackReason).toBe('missing_ext_color_buffer_float');

    const ldrPlan = computeEffectivePostFxPlan('high', ldrCaps, -15);
    expect(ldrPlan.composerEnabled).toBe(true);
    expect(ldrPlan.frameBufferType).toBe(THREE.UnsignedByteType);
    expect(ldrPlan.hdrActive).toBe(false);
    expect(ldrPlan.bloomEnabled).toBe(false);
    expect(ldrPlan.n8aoEnabled).toBe(true);
    expect(ldrPlan.smaaEnabled).toBe(true);

    // Runtime pipeline tier transitions + rendering verification
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 2000);
    const renderer = makeMockRenderer();
    const registry = new GpuResourceRegistry();
    const tracker = {
      createdCount: 0,
      disposedCount: 0,
      renderCount: 0,
      lastBloomThreshold: 0,
      lastBloomIntensity: 0,
      lastFrameBufferType: null as THREE.TextureDataType | null,
    };

    const pipeline = new V2PostFxPipeline(renderer, scene, camera, registry, {
      qualityTier: 'high',
      capabilities: hdrCaps,
      composerFactory: makeHeadlessComposerFactory(tracker),
    });

    expect(pipeline.getDiagnostics().activeMode).toBe('postfx_hdr');
    expect(pipeline.getDiagnostics().n8aoHalfRes).toBe(false);
    pipeline.render(0.016);
    expect(tracker.renderCount).toBe(1);
    expect(renderer.directRenderCalls).toBe(0);

    // Switch to compat -> releases composer targets and renders directly with AgX
    pipeline.setQualityTier('compat');
    expect(pipeline.getDiagnostics().activeMode).toBe('compat_direct');
    expect(pipeline.getDiagnostics().n8aoEnabled).toBe(false);
    expect(pipeline.getDiagnostics().bloomEnabled).toBe(false);
    expect(registry.getCounts().renderTargets).toBe(0);
    pipeline.render(0.016);
    expect(renderer.directRenderCalls).toBe(1);
    expect(renderer.toneMapping).toBe(THREE.AgXToneMapping);

    // Switch to default -> rebuilds composer with halfRes N8AO
    pipeline.setQualityTier('default');
    expect(pipeline.getDiagnostics().activeMode).toBe('postfx_hdr');
    expect(pipeline.getDiagnostics().n8aoHalfRes).toBe(true);
    expect(registry.getCounts().renderTargets).toBe(2);

    pipeline.dispose();
    registry.disposeAll();
    expect(registry.getCounts().renderTargets).toBe(0);
    expect(tracker.disposedCount).toBe(tracker.createdCount);
  });

  it('enforces selective HDR Bloom threshold strictly > 1.0 across all solar altitudes and never washes out daylight', () => {
    // Low/unsafe threshold requests are clamped above 1.0 even at night
    expect(resolveSelectiveBloomThreshold(0.2, -20)).toBeGreaterThanOrEqual(
      MIN_SELECTIVE_BLOOM_THRESHOLD,
    );
    expect(resolveSelectiveBloomThreshold(0.95, -5)).toBeGreaterThan(1.0);
    expect(resolveSelectiveBloomThreshold(1.0, 45)).toBeGreaterThanOrEqual(1.25);
    expect(resolveSelectiveBloomThreshold(Number.NaN, 15)).toBeGreaterThan(1.0);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera();
    const renderer = makeMockRenderer();
    const registry = new GpuResourceRegistry();
    const tracker = {
      createdCount: 0,
      disposedCount: 0,
      renderCount: 0,
      lastBloomThreshold: 0,
      lastBloomIntensity: 0,
      lastFrameBufferType: null as THREE.TextureDataType | null,
    };

    const pipeline = new V2PostFxPipeline(renderer, scene, camera, registry, {
      qualityTier: 'high',
      capabilities: makeCapabilities(true),
      composerFactory: makeHeadlessComposerFactory(tracker),
    });

    for (const preset of LIGHTING_PRESETS) {
      const solar = computePresetSolarEphemeris(preset);
      const lighting = evaluateLightingFromSolar(solar);
      const synced = pipeline.syncLighting(lighting, solar.altitudeDeg);
      expect(synced.bloomThreshold).toBeGreaterThan(1.0);
      expect(tracker.lastBloomThreshold).toBeGreaterThan(1.0);
    }

    pipeline.dispose();
    registry.disposeAll();
  });

  it('interpolates physical atmospheric sky & 4-period HDRI continuously with strict [0.88, 1.38] exposure clamping', async () => {
    // Check continuous 4-period HDRI weight normalization across full solar altitude sweep
    for (let alt = -30; alt <= 70; alt += 2.5) {
      const w = computeHdriSlotWeights(alt);
      const sum = w.noon_clear + w.golden_hour + w.blue_hour + w.night_sky;
      expect(sum).toBeCloseTo(1.0, 6);
      expect(w.noon_clear).toBeGreaterThanOrEqual(0);
      expect(w.golden_hour).toBeGreaterThanOrEqual(0);
      expect(w.blue_hour).toBeGreaterThanOrEqual(0);
      expect(w.night_sky).toBeGreaterThanOrEqual(0);
    }

    // Keyframe checks
    expect(computeHdriSlotWeights(45).noon_clear).toBe(1);
    expect(computeHdriSlotWeights(2).golden_hour).toBe(1);
    expect(computeHdriSlotWeights(-5).blue_hour).toBe(1);
    expect(computeHdriSlotWeights(-20).night_sky).toBe(1);

    // Mid-transition check (between sunset and noon)
    const midDay = computeHdriSlotWeights(11);
    expect(midDay.noon_clear).toBeCloseTo(0.5, 4);
    expect(midDay.golden_hour).toBeCloseTo(0.5, 4);

    // Atmospheric scattering shifts dramatically between noon and sunset/night
    const noonAtmo = evaluatePhysicalAtmosphere(45);
    const sunsetAtmo = evaluatePhysicalAtmosphere(2);
    const nightAtmo = evaluatePhysicalAtmosphere(-20);
    expect(sunsetAtmo.turbidity).toBeGreaterThan(noonAtmo.turbidity);
    expect(nightAtmo.nightMix).toBe(1);
    expect(noonAtmo.nightMix).toBe(0);

    // PhysicalSkyAndHdriRig continuous update + exposure bounds + real HDRI slot swap + fallback
    const scene = new THREE.Scene();
    const registry = new GpuResourceRegistry();
    let hdrLoadAttempts = 0;
    const rig = new PhysicalSkyAndHdriRig(scene, registry, {
      qualityTier: 'high',
      localHdriBaseUrl: '/assets/hdri-v2',
      hdrLoader: {
        async loadAsync(url: string) {
          hdrLoadAttempts += 1;
          if (url.includes('kloofendal_43d_clear_puresky')) {
            const buf = new Float32Array(16 * 8 * 4).fill(1.5);
            const tex = new THREE.DataTexture(buf, 16, 8, THREE.RGBAFormat, THREE.FloatType);
            tex.needsUpdate = true;
            return tex;
          }
          throw new Error('404 offline');
        },
      },
      proceduralHdriSize: [32, 16],
    });

    expect(scene.environment).not.toBeNull();
    expect(rig.cloudMesh.visible).toBe(true);
    expect(rig.preferredHdriResolution).toBe('2k');

    // Load real HDRI for noon_clear (succeeds) and golden_hour (fails -> stays procedural safely)
    const noonLoad = await rig.loadRealHdriSlot('noon_clear');
    expect(noonLoad.loadedFromRealHdr).toBe(true);
    const sunsetLoad = await rig.loadRealHdriSlot('golden_hour');
    expect(sunsetLoad.loadedFromRealHdr).toBe(false);
    expect(hdrLoadAttempts).toBe(2);

    // Verify all 4 periods & canopy factors enforce [0.88, 1.38] exposure clamp
    for (const preset of LIGHTING_PRESETS) {
      for (const canopy of [0, 0.5, 1.0]) {
        const res = rig.update({
          preset,
          rawCanopyFactor: canopy,
          dtSec: 0.25,
          steadyState: true,
        });
        expect(res.exposure.currentExposure).toBeGreaterThanOrEqual(EXPOSURE_MIN);
        expect(res.exposure.currentExposure).toBeLessThanOrEqual(EXPOSURE_MAX);
        expect(res.exposure.targetExposure).toBeGreaterThanOrEqual(EXPOSURE_MIN);
        expect(res.exposure.targetExposure).toBeLessThanOrEqual(EXPOSURE_MAX);
      }
    }

    // Compat tier hides cloud dome & uses 1k HDRI preference
    rig.setQualityTier('compat');
    expect(rig.cloudMesh.visible).toBe(false);
    expect(rig.preferredHdriResolution).toBe('1k');

    rig.dispose();
    registry.disposeAll();
    expect(scene.environment).toBeNull();
    expect(registry.getCounts().textures).toBe(0);
    expect(registry.getCounts().renderTargets).toBe(0);
    expect(registry.getCounts().geometries).toBe(0);
  });

  it('releases 100% of GPU resources back to exact zero across 10x create/dispose cycles of V2PostFxPipeline + PhysicalSkyAndHdriRig', () => {
    const registry = new GpuResourceRegistry();
    const hdrCaps = makeCapabilities(true);

    for (let cycle = 0; cycle < 10; cycle += 1) {
      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 4000);
      const renderer = makeMockRenderer();
      const tracker = {
        createdCount: 0,
        disposedCount: 0,
        renderCount: 0,
        lastBloomThreshold: 0,
        lastBloomIntensity: 0,
        lastFrameBufferType: null as THREE.TextureDataType | null,
      };

      const rig = new PhysicalSkyAndHdriRig(scene, registry, {
        qualityTier: cycle % 2 === 0 ? 'high' : 'default',
        proceduralHdriSize: [32, 16],
      });
      const pipeline = new V2PostFxPipeline(renderer, scene, camera, registry, {
        qualityTier: cycle % 2 === 0 ? 'high' : 'default',
        capabilities: hdrCaps,
        composerFactory: makeHeadlessComposerFactory(tracker),
      });

      const updateRes = rig.update({
        preset: LIGHTING_PRESETS[cycle % LIGHTING_PRESETS.length] ?? 'noon',
        arcSM: 1120,
        dtSec: 0.1,
      });
      pipeline.syncLighting(updateRes.lighting, updateRes.solar.altitudeDeg);
      pipeline.render(0.016);

      // Confirm resources were actively tracked during live frame
      expect(registry.getCounts().geometries).toBeGreaterThan(0);
      expect(registry.getCounts().materials).toBeGreaterThan(0);
      expect(registry.getCounts().textures).toBeGreaterThan(0);
      expect(registry.getCounts().renderTargets).toBeGreaterThan(0);

      // Dispose both systems and flush registry
      pipeline.dispose();
      rig.dispose();
      registry.disposeAll();

      expect(tracker.disposedCount).toBe(tracker.createdCount);
      expect(scene.environment).toBeNull();
      expect(scene.children).toHaveLength(0);
      expect(registry.getCounts()).toEqual({
        geometries: 0,
        materials: 0,
        textures: 0,
        renderTargets: 0,
        timerQueries: 0,
        domListeners: 0,
        inFlightJobs: 0,
      });
    }
  });
});
