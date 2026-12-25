import {
  decodeGiProbeVolume,
  encodeGiProbeVolume,
  GI_PROBE_DIRECTIONS,
  type GiProbeVolumeData,
  getBuiltinCityPack,
  toHalfFloat,
} from '@senkiro/city-3d-core';
import { HDRI_IDS, MissingRealWorldAssetError } from '@senkiro/world-3d-assets';
import {
  createNodeFsAssetReader,
  nodeSha256,
  WORLD_3D_ASSETS_DIR,
} from '@senkiro/world-3d-assets/node';
import jpeg from 'jpeg-js';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';

import {
  AERIAL_PERSPECTIVE_GLSL_CHUNK,
  AsymmetricLog2AutoExposure,
  AUTO_EXPOSURE_TAU_BRIGHT_TO_DARK_SEC,
  AUTO_EXPOSURE_TAU_DARK_TO_BRIGHT_SEC,
  buildSsrFragmentShader,
  computeRealHdriWeights,
  computeSolarEphemerisFromLocalTime,
  computeSsrStreakDepthWeight,
  DITHERING_EFFECT_FRAGMENT_SHADER,
  DUAL_HEIGHT_LAMPLIGHT_GLSL_CHUNK,
  DualHeightLamplightMap,
  DynamicResolutionScaler,
  evaluateAerialPerspectiveParams,
  evaluateStationReflectionBlend,
  GpuResourceRegistry,
  isValidSsrRayHit,
  isZeroGpuResourceCounts,
  type JpegPixelDecoder,
  loadRealWorldPbrLibrary,
  MIN_V3_BLOOM_THRESHOLD,
  PHYSICAL_ATMOSPHERE_FRAGMENT_SHADER,
  PHYSICAL_ATMOSPHERE_VERTEX_SHADER,
  PhysicalAtmosphereAndHdriRig,
  type RealWorldPbrLibrary,
  ScreenSpaceReflectionPass,
  SSR_TIER_POLICIES,
  SSR_VERTEX_SHADER,
  type StationCanopyProbeAnchor,
  StationReflectionProbeRig,
  VOLUMETRIC_GI_GLSL_CHUNK,
  VolumetricGiProbeVolume,
  validateGlslShaderSource,
  WORLD_POSTFX_POLICIES,
  type WorldComposerFactory,
  WorldPostFxPipeline,
  type WorldPostFxRendererLike,
} from '../src/index.ts';

const nodeJpegDecoder: JpegPixelDecoder = async (bytes, expectedWidth, expectedHeight) => {
  const decoded = jpeg.decode(bytes, { useTArray: true, formatAsRGBA: true });
  if (decoded.width !== expectedWidth || decoded.height !== expectedHeight) {
    throw new Error(`Unexpected JPEG size ${decoded.width}x${decoded.height}`);
  }
  return decoded.data;
};

function makeMockRenderer(): WorldPostFxRendererLike {
  return {
    render() {},
    toneMapping: THREE.AgXToneMapping,
    toneMappingExposure: 1.0,
    outputColorSpace: THREE.SRGBColorSpace,
    getDrawingBufferSize(target) {
      return target.set(1280, 720);
    },
  };
}

function makeTestComposerFactory(): WorldComposerFactory {
  return (ctx) => {
    const rtA = new THREE.WebGLRenderTarget(ctx.width, ctx.height, {
      type: ctx.frameBufferType,
    });
    const rtB = new THREE.WebGLRenderTarget(ctx.width, ctx.height, {
      type: ctx.frameBufferType,
    });
    const ssrPass = ctx.policy.ssr.enabled
      ? new ScreenSpaceReflectionPass(ctx.camera, {
          qualityTier: ctx.policy.tier,
          raySteps: ctx.policy.ssr.raySteps,
          binaryRefineSteps: ctx.policy.ssr.binaryRefineSteps,
          fallbackEnvTexture: ctx.fallbackEnvTexture,
          registry: ctx.registry,
        })
      : null;
    let disposed = false;
    return {
      passCount: 4,
      ssrPass,
      renderTargets: [rtA, rtB],
      render() {},
      setSize(w, h) {
        if (!disposed) {
          rtA.setSize(w, h);
          rtB.setSize(w, h);
          ssrPass?.setSize(w, h);
        }
      },
      setBloomThreshold() {},
      dispose() {
        if (disposed) {
          return;
        }
        disposed = true;
        ssrPass?.dispose();
      },
    };
  };
}

function createSampleGiVolume(): GiProbeVolumeData {
  const dims: [number, number, number] = [2, 2, 2];
  const probeCount = 8;
  const irradiance = new Uint16Array(probeCount * 6 * 3);
  const validity = new Uint8Array(probeCount).fill(1);
  // Bury probe index 7 inside geometry to verify validity normalization
  validity[7] = 0;

  // Assign distinct linear RGB per ambient-cube direction:
  // 0:+east=(0.8,0.1,0.1), 1:-east=(0.1,0.8,0.1), 2:+north=(0.1,0.1,0.9),
  // 3:-north=(0.9,0.9,0.1), 4:+up=(0.6,0.75,1.0), 5:-up=(0.25,0.2,0.15)
  const dirColors: readonly (readonly [number, number, number])[] = [
    [0.8, 0.1, 0.1],
    [0.1, 0.8, 0.1],
    [0.1, 0.1, 0.9],
    [0.9, 0.9, 0.1],
    [0.6, 0.75, 1.0],
    [0.25, 0.2, 0.15],
  ];

  for (let d = 0; d < 6; d += 1) {
    const col = dirColors[d] ?? [0, 0, 0];
    const base = d * probeCount * 3;
    for (let i = 0; i < probeCount; i += 1) {
      irradiance[base + i * 3] = toHalfFloat(col[0]);
      irradiance[base + i * 3 + 1] = toHalfFloat(col[1]);
      irradiance[base + i * 3 + 2] = toHalfFloat(col[2]);
    }
  }

  const raw: GiProbeVolumeData = {
    epsg: 6674,
    tile: { tx: 0, ty: 0 },
    packScope: false,
    meta: { cityId: 'test-city', attributionIds: ['test-attr'] },
    originEasting: 1000,
    originNorthing: 2000,
    originUpTp: 10,
    spacingM: [10, 10, 5],
    dims,
    irradiance,
    validity,
  };

  // Round-trip through real SENK3D v1 binary codec
  const encoded = encodeGiProbeVolume(raw);
  return decodeGiProbeVolume(encoded);
}

describe('M2 · Multi-City Solar Ephemeris, Physical Atmosphere & 3-Period Real HDRI PMREM', () => {
  it('computes distinct solar trajectories directly from CityPackConfig.originLonLat across Tokyo, Osaka and Sapporo', () => {
    const tokyo = getBuiltinCityPack('tokyo-yamanote-west');
    const osaka = getBuiltinCityPack('osaka-umeda-loop');
    const sapporo = getBuiltinCityPack('sapporo-chuo');

    const tokyoNoon = computeSolarEphemerisFromLocalTime({
      originLonLat: tokyo.originLonLat,
      localHour: 12,
      year: 2026,
      month: 10,
      day: 15,
      utcOffsetHours: 9,
    });
    const osakaNoon = computeSolarEphemerisFromLocalTime({
      originLonLat: osaka.originLonLat,
      localHour: 12,
      year: 2026,
      month: 10,
      day: 15,
      utcOffsetHours: 9,
    });
    const sapporoNoon = computeSolarEphemerisFromLocalTime({
      originLonLat: sapporo.originLonLat,
      localHour: 12,
      year: 2026,
      month: 10,
      day: 15,
      utcOffsetHours: 9,
    });

    // Higher latitude (Sapporo ~43°N) has ~7–8° lower solar noon altitude than Tokyo/Osaka (~35°N)
    expect(sapporoNoon.altitudeDeg).toBeLessThan(tokyoNoon.altitudeDeg - 6);
    expect(sapporoNoon.altitudeDeg).toBeLessThan(osakaNoon.altitudeDeg - 7);

    // At 12:00 JST, Osaka (135.5°E) is west of Tokyo (139.7°E), so sun azimuth is less past South
    expect(osakaNoon.azimuthDeg).toBeLessThan(tokyoNoon.azimuthDeg - 4);

    // Unit vector length & scene axes (+X East, +Y Up, -Z North -> South is +Z at solar noon)
    const [sx, sy, sz] = tokyoNoon.sunDirectionScene;
    expect(Math.hypot(sx, sy, sz)).toBeCloseTo(1.0, 5);
    expect(sy).toBeGreaterThan(0.5);
    expect(sz).toBeGreaterThan(0.5);
  });

  it('blends 3 real Poly Haven HDRI weights smoothly across 24 hours and rejects missing HDRIs', async () => {
    for (let alt = -25; alt <= 75; alt += 2.5) {
      const w = computeRealHdriWeights(alt);
      const sum = w.day_puresky + w.dusk_puresky + w.night_station;
      expect(sum).toBeCloseTo(1.0, 6);
      expect(w.day_puresky).toBeGreaterThanOrEqual(0);
      expect(w.dusk_puresky).toBeGreaterThanOrEqual(0);
      expect(w.night_station).toBeGreaterThanOrEqual(0);
    }

    expect(computeRealHdriWeights(35).day_puresky).toBeGreaterThan(0.95);
    expect(computeRealHdriWeights(1).dusk_puresky).toBeGreaterThan(0.6);
    expect(computeRealHdriWeights(-15).night_station).toBeGreaterThan(0.95);

    const dayAerial = evaluateAerialPerspectiveParams(40);
    const duskAerial = evaluateAerialPerspectiveParams(2);
    const nightAerial = evaluateAerialPerspectiveParams(-14);
    expect(dayAerial.sunIntensity).toBeGreaterThan(duskAerial.sunIntensity);
    expect(nightAerial.sunIntensity).toBe(0);
    // Dusk is warm where the sun goes down and blue everywhere else, never brown all around.
    expect(duskAerial.sky.glow[0]).toBeGreaterThan(2 * duskAerial.sky.glow[2]);
    expect(duskAerial.hazeColorLinear[2]).toBeGreaterThan(duskAerial.hazeColorLinear[0]);
    expect(duskAerial.hazeColorLinear).toEqual(duskAerial.sky.horizon);

    // Missing HDRI in library must throw MissingRealWorldAssetError
    const brokenLib = { hdris: {} } as unknown as RealWorldPbrLibrary;
    expect(() => new PhysicalAtmosphereAndHdriRig({ library: brokenLib })).toThrow(
      MissingRealWorldAssetError,
    );

    // Real disk HDRI load + rig update across Osaka & Sapporo
    const registry = new GpuResourceRegistry();
    const lib = await loadRealWorldPbrLibrary({
      read: createNodeFsAssetReader(WORLD_3D_ASSETS_DIR),
      sha256: nodeSha256,
      decodeJpeg: nodeJpegDecoder,
      registry,
    });
    const rig = new PhysicalAtmosphereAndHdriRig({ library: lib, registry });
    const noonRes = rig.updateForCityPack(getBuiltinCityPack('osaka-umeda-loop'), 12, {
      utcOffsetHours: 9,
    });
    expect(noonRes.activePrimaryHdri).toBe('day_puresky');

    const nightRes = rig.updateForCityPack(getBuiltinCityPack('sapporo-chuo'), 21.5, {
      utcOffsetHours: 9,
    });
    expect(nightRes.activePrimaryHdri).toBe('night_station');

    for (const id of HDRI_IDS) {
      expect(rig.getEnvironmentTexture(id)).toBeDefined();
    }

    rig.dispose();
    lib.dispose();
    expect(isZeroGpuResourceCounts(registry.getCounts())).toBe(true);
  });
});

describe('M2 · 2048² Dual-Layer Height-Encoded Lamplight Map (zero overpass/ground bleed)', () => {
  it('isolates elevated viaduct lamps from street-level surfaces even when vertically aligned', () => {
    const registry = new GpuResourceRegistry();
    const map = new DualHeightLamplightMap(
      { qualityTier: 'high', coverageM: 256, minHeightM: 0, maxHeightM: 60 },
      registry,
    );

    expect(map.resolution).toBe(2048);
    expect(map.texture).toBeInstanceOf(THREE.DataArrayTexture);
    expect(map.texture.image.depth).toBe(2);

    map.setGain(1.0);
    const updated = map.update(0, 0, [
      {
        positionScene: [0, 10, 0],
        radiusM: 12,
        colorLinear: [1.0, 0.5, 0.1], // Warm ground sodium
        intensity: 1.0,
        layer: 'ground',
      },
      {
        positionScene: [0, 18, 0],
        radiusM: 12,
        colorLinear: [0.1, 0.6, 1.0], // Cool elevated viaduct LED
        intensity: 1.0,
        layer: 'elevated',
      },
    ]);
    expect(updated).toBe(true);
    expect(map.totalUpdates).toBe(1);

    // Small camera move below hysteresis threshold does not re-rasterize
    expect(map.update(2, 2, [])).toBe(false);

    // Ground street (y = 10 m) receives ONLY warm ground lamp (R >> B)
    const groundSample = map.sampleCpu(0, 10, 0);
    expect(groundSample[0]).toBeGreaterThan(0.75);
    expect(groundSample[2]).toBeLessThan(0.18);

    // Elevated viaduct deck (y = 18 m) receives ONLY cool elevated lamp (B >> R)
    const elevatedSample = map.sampleCpu(0, 18, 0);
    expect(elevatedSample[2]).toBeGreaterThan(0.75);
    expect(elevatedSample[0]).toBeLessThan(0.18);

    // Mid-air between layers (y = 14 m, 4 m from both) receives exact 0 bleed
    const midSample = map.sampleCpu(0, 14, 0);
    expect(midSample[0]).toBe(0);
    expect(midSample[1]).toBe(0);
    expect(midSample[2]).toBe(0);

    map.dispose();
    expect(isZeroGpuResourceCounts(registry.getCounts())).toBe(true);
  });
});

describe('M2 · 6-Direction 3D Volumetric GI Probes & Station CubeCamera PMREM Blending', () => {
  it('uploads SENK3D v1 gi-probes.bin into 6 HalfFloat Data3DTextures and matches ENU-to-scene axes', () => {
    const registry = new GpuResourceRegistry();
    const decoded = createSampleGiVolume();
    const gi = new VolumetricGiProbeVolume(decoded, {
      packOriginJprcs: { easting: 1000, northing: 2000 },
      registry,
    });

    for (const dir of GI_PROBE_DIRECTIONS) {
      const tex = gi.textures[dir];
      expect(tex).toBeInstanceOf(THREE.Data3DTexture);
      expect(tex.type).toBe(THREE.HalfFloatType);
      expect(tex.format).toBe(THREE.RGBAFormat);
      expect(tex.image.width).toBe(2);
      expect(tex.image.height).toBe(2);
      expect(tex.image.depth).toBe(2);
    }

    // Scene (+X East, +Y Up, -Z North): probe (0,0,0) is at scene (0, 10, 0)
    const upSample = gi.sampleCpu([0, 10, 0], [0, 1, 0]);
    expect(upSample[0]).toBeCloseTo(0.6, 2);
    expect(upSample[1]).toBeCloseTo(0.75, 2);
    expect(upSample[2]).toBeCloseTo(1.0, 2);

    const eastSample = gi.sampleCpu([0, 10, 0], [1, 0, 0]);
    expect(eastSample[0]).toBeCloseTo(0.8, 2);
    expect(eastSample[1]).toBeCloseTo(0.1, 2);

    // Scene -Z corresponds to +north (0.1, 0.1, 0.9)
    const northSample = gi.sampleCpu([0, 10, 0], [0, 0, -1]);
    expect(northSample[2]).toBeCloseTo(0.9, 2);

    // Adjacent to buried probe index 7 (at scene [10, 15, -10]), midpoint [5, 12.5, -5]
    // stays normalized without collapsing to black
    const midSample = gi.sampleCpu([5, 12.5, -5], [0, 1, 0]);
    expect(midSample[2]).toBeGreaterThan(0.75);

    gi.dispose();
    expect(isZeroGpuResourceCounts(registry.getCounts())).toBe(true);
  });

  it('smoothly blends local station CubeCamera PMREM with outdoor HDRI by distance', () => {
    const anchors: StationCanopyProbeAnchor[] = [
      { id: 'platform-a', centerScene: [100, 12, -50], innerRadiusM: 18, outerRadiusM: 48 },
    ];
    const inside = evaluateStationReflectionBlend([102, 12, -50], anchors);
    const transition = evaluateStationReflectionBlend([133, 12, -50], anchors);
    const outside = evaluateStationReflectionBlend([220, 12, -50], anchors);

    expect(inside.localProbeWeight).toBeCloseTo(1.0, 5);
    expect(inside.outdoorHdriWeight).toBeCloseTo(0.0, 5);
    expect(inside.activeAnchorId).toBe('platform-a');

    expect(transition.localProbeWeight).toBeGreaterThan(0.35);
    expect(transition.localProbeWeight).toBeLessThan(0.65);
    expect(transition.localProbeWeight + transition.outdoorHdriWeight).toBeCloseTo(1.0, 6);

    expect(outside.localProbeWeight).toBe(0);
    expect(outside.activeAnchorId).toBeNull();
  });
});

describe('M2 · Auto-Exposure (0.365s / 0.76s), Dynamic Resolution Scaler, SSR & 10× Zero-Leak', () => {
  it('adapts faster dark→bright (0.365 s) than bright→dark (0.76 s) in log2 space and clamps safely', () => {
    expect(AUTO_EXPOSURE_TAU_DARK_TO_BRIGHT_SEC).toBeCloseTo(0.365, 4);
    expect(AUTO_EXPOSURE_TAU_BRIGHT_TO_DARK_SEC).toBeCloseTo(0.76, 4);

    const brightening = new AsymmetricLog2AutoExposure({ initialLog2Luminance: Math.log2(0.05) });
    const bStep = brightening.update(0.8, 0.365);
    // After 1*tau, remaining log2 distance is exp(-1) ≈ 0.3679 -> 63.21% adapted
    const expectedBrightLog2 =
      Math.log2(0.05) + (Math.log2(0.8) - Math.log2(0.05)) * (1 - Math.exp(-1));
    expect(bStep.adaptedLog2Luminance).toBeCloseTo(expectedBrightLog2, 4);
    expect(bStep.adaptingDirection).toBe('brightening');

    const darkening = new AsymmetricLog2AutoExposure({ initialLog2Luminance: Math.log2(0.8) });
    const dStep = darkening.update(0.05, 0.365);
    const brightFraction =
      Math.abs(bStep.adaptedLog2Luminance - Math.log2(0.05)) /
      Math.abs(Math.log2(0.8) - Math.log2(0.05));
    const darkFraction =
      Math.abs(dStep.adaptedLog2Luminance - Math.log2(0.8)) /
      Math.abs(Math.log2(0.05) - Math.log2(0.8));

    expect(brightFraction).toBeGreaterThan(darkFraction * 1.45);
    expect(dStep.adaptingDirection).toBe('darkening');

    // Clamping prevents extreme exposure blow-up or crush
    const extremeDark = new AsymmetricLog2AutoExposure({ minExposure: 0.55, maxExposure: 2.2 });
    const clampedHigh = extremeDark.resetToLuminance(0.0001);
    const clampedLow = extremeDark.resetToLuminance(50);
    expect(clampedHigh.exposure).toBe(2.2);
    expect(clampedLow.exposure).toBe(0.55);
  });

  it('scales render resolution smoothly under load and recovers when GPU headroom returns', () => {
    const scaler = new DynamicResolutionScaler({
      targetFrameMs: 16.67,
      minScale: 0.65,
      maxScale: 1.0,
      cooldownFrames: 4,
    });

    for (let i = 0; i < 20; i += 1) {
      scaler.recordFrame(28, 1920, 1080);
    }
    const downScale = scaler.scale;
    expect(downScale).toBeLessThan(0.95);
    expect(downScale).toBeGreaterThanOrEqual(0.65);

    for (let i = 0; i < 30; i += 1) {
      scaler.recordFrame(8, 1920, 1080);
    }
    expect(scaler.scale).toBeGreaterThan(downScale);
    expect(scaler.scale).toBeLessThanOrEqual(1.0);
  });

  it('enforces selective HDR Bloom threshold > 1.05, adaptive 32–56 SSR steps, and valid GLSL', () => {
    expect(SSR_TIER_POLICIES.high.raySteps).toBe(56);
    expect(SSR_TIER_POLICIES.default.raySteps).toBe(40);
    expect(SSR_TIER_POLICIES.compat.raySteps).toBe(32);

    for (const tier of ['high', 'default', 'compat'] as const) {
      const policy = WORLD_POSTFX_POLICIES[tier];
      expect(policy.bloom.luminanceThreshold).toBeGreaterThan(1.05);
      expect(policy.bloom.luminanceThreshold).toBeGreaterThanOrEqual(MIN_V3_BLOOM_THRESHOLD);
      expect(policy.toneMapping).toBe('AGX');
      expect(policy.ditheringEnabled).toBe(true);

      const ssrFrag = buildSsrFragmentShader(policy.ssr.raySteps, policy.ssr.binaryRefineSteps);
      const check = validateGlslShaderSource(ssrFrag, {
        requireMain: true,
        requiredTokens: [
          `#define SENK_SSR_STEPS ${policy.ssr.raySteps}`,
          'sampleEquirectFallback',
          'sampleEffectiveDepth',
          'foregroundOccluder',
          'frontSideCrossing',
          'depthTolerance',
          'mix(envFallback, ssrColor, ssrConfidence)',
        ],
      });
      expect(check.errors).toEqual([]);
    }

    // Foreground occlusion and streak depth consistency checks (prevents hanging sign ghosting)
    expect(
      isValidSsrRayHit({
        surfaceViewZ: -35,
        sceneViewZ: -4,
        rayViewZ: -4.2,
        prevDelta: -0.5,
        thicknessM: 0.6,
      }),
    ).toBe(false);
    expect(
      isValidSsrRayHit({
        surfaceViewZ: -35,
        sceneViewZ: -40,
        rayViewZ: -40.2,
        prevDelta: 0.4,
        thicknessM: 0.6,
      }),
    ).toBe(false);
    expect(
      isValidSsrRayHit({
        surfaceViewZ: -35,
        sceneViewZ: -40,
        rayViewZ: -40.2,
        prevDelta: -0.3,
        thicknessM: 0.6,
      }),
    ).toBe(true);
    expect(
      computeSsrStreakDepthWeight({
        surfaceViewZ: -35,
        hitViewZ: -40,
        tapDepth: 0.92,
        tapViewZ: -4,
      }),
    ).toBe(0);
    expect(
      computeSsrStreakDepthWeight({
        surfaceViewZ: -10,
        hitViewZ: -40,
        tapDepth: 0.95,
        tapViewZ: -20,
      }),
    ).toBe(0);
    expect(
      computeSsrStreakDepthWeight({
        surfaceViewZ: -35,
        hitViewZ: -40,
        tapDepth: 0.99,
        tapViewZ: -40.5,
      }),
    ).toBe(1);

    expect(validateGlslShaderSource(SSR_VERTEX_SHADER, { requireMain: true }).errors).toEqual([]);
    expect(
      validateGlslShaderSource(PHYSICAL_ATMOSPHERE_VERTEX_SHADER, { requireMain: true }).errors,
    ).toEqual([]);
    expect(
      validateGlslShaderSource(PHYSICAL_ATMOSPHERE_FRAGMENT_SHADER, {
        requireMain: true,
        requiredTokens: ['senkSkyGradient', 'henyeyGreensteinPhase', 'senkSkyHorizon'],
      }).errors,
    ).toEqual([]);
    expect(
      validateGlslShaderSource(AERIAL_PERSPECTIVE_GLSL_CHUNK, {
        requiredTokens: ['applyPhysicalAerialPerspective'],
      }).errors,
    ).toEqual([]);
    expect(
      validateGlslShaderSource(DUAL_HEIGHT_LAMPLIGHT_GLSL_CHUNK, {
        requiredTokens: ['sampler2DArray uDualLamplightArray', 'sampleDualHeightLamplight'],
      }).errors,
    ).toEqual([]);
    expect(
      validateGlslShaderSource(VOLUMETRIC_GI_GLSL_CHUNK, {
        requiredTokens: ['sampler3D uGiPosEast', 'sampleVolumetricGi'],
      }).errors,
    ).toEqual([]);
    expect(
      validateGlslShaderSource(DITHERING_EFFECT_FRAGMENT_SHADER, {
        requiredTokens: ['senkInterleavedGradientNoise', 'mainImage'],
      }).errors,
    ).toEqual([]);
  });

  it('recycles every GPU resource back to exact 0 across 10 consecutive mount/render/dispose cycles', async () => {
    const baseRegistry = new GpuResourceRegistry();
    const lib = await loadRealWorldPbrLibrary({
      read: createNodeFsAssetReader(WORLD_3D_ASSETS_DIR),
      sha256: nodeSha256,
      decodeJpeg: nodeJpegDecoder,
      registry: baseRegistry,
    });
    const giData = createSampleGiVolume();
    const mockRenderer = makeMockRenderer();
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.1, 5000);
    const factory = makeTestComposerFactory();

    for (let cycle = 0; cycle < 10; cycle += 1) {
      const cycleRegistry = new GpuResourceRegistry();
      const atmosphere = new PhysicalAtmosphereAndHdriRig({
        library: lib,
        registry: cycleRegistry,
      });
      const lamplight = new DualHeightLamplightMap(
        { resolution: 128, coverageM: 256 },
        cycleRegistry,
      );
      const gi = new VolumetricGiProbeVolume(giData, { registry: cycleRegistry });
      const stationProbe = new StationReflectionProbeRig({
        resolution: 64,
        registry: cycleRegistry,
      });
      const pipeline = new WorldPostFxPipeline(mockRenderer, scene, camera, cycleRegistry, {
        qualityTier: cycle % 2 === 0 ? 'high' : 'default',
        capabilities: {
          webgl2Supported: true,
          floatRenderTargetSupported: true,
          halfFloatLinearSupported: true,
          maxTextureSize: 8192,
          maxArrayTextureLayers: 256,
          max3DTextureSize: 256,
          maxAnisotropy: 16,
        },
        fallbackEnvTexture: lib.hdris.day_puresky.texture,
        composerFactory: factory,
      });

      // Exercise runtime state transitions
      atmosphere.updateForCityPack(getBuiltinCityPack('osaka-umeda-loop'), 8 + cycle, {
        utcOffsetHours: 9,
      });
      lamplight.update(0, 0, [], true);
      stationProbe.updateBlend([0, 10, 0], []);
      pipeline.setSize(1600, 900);
      pipeline.setQualityTier(cycle % 2 === 0 ? 'default' : 'compat');
      pipeline.renderFrame({ dtSec: 1 / 60, sceneLuminanceLinear: 0.25, lastFrameTimeMs: 16 });

      const activeCounts = cycleRegistry.getCounts();
      expect(activeCounts.textures).toBeGreaterThan(0);
      expect(activeCounts.renderTargets).toBeGreaterThan(0);

      // Deterministic teardown
      pipeline.dispose();
      stationProbe.dispose();
      gi.dispose();
      lamplight.dispose();
      atmosphere.dispose();

      expect(isZeroGpuResourceCounts(cycleRegistry.getCounts())).toBe(true);
    }

    lib.dispose();
    expect(isZeroGpuResourceCounts(baseRegistry.getCounts())).toBe(true);
  });
});
