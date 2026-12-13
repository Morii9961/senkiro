import * as THREE from 'three';
import { describe, expect, it } from 'vitest';

import {
  clampExposure,
  computeCanopyFactor,
  computeHeightBleedMask,
  computePresetSolarEphemeris,
  computeSolarEphemeris,
  EXPOSURE_MAX,
  EXPOSURE_MIN,
  ExposureController,
  enforceLinearPbrMaterial,
  evaluateLightingFromSolar,
  GpuResourceRegistry,
  HeightEncodedLamplightMap,
  LAMPLIGHT_GLSL_CHUNK,
  LIGHTING_PRESETS,
  QUALITY_PROFILES,
  SceneLightingRig,
} from '../src/index.ts';

describe('M2 · Four-period astronomical solar lighting, IBL, shadows, lamplight, and exposure', () => {
  it('computes accurate 2026-10-15 Shinjuku four-period solar altitudes, azimuths, and unit vectors', () => {
    const noon = computePresetSolarEphemeris('noon');
    expect(noon.altitudeDeg).toBeCloseTo(45.15, 1);
    expect(noon.azimuthDeg).toBeCloseTo(191.59, 0);
    expect(noon.sunDirection.x).toBeCloseTo(-0.1418, 2);
    expect(noon.sunDirection.y).toBeCloseTo(0.7089, 2);
    expect(noon.sunDirection.z).toBeCloseTo(0.6909, 2);

    const sunset = computePresetSolarEphemeris('sunset');
    expect(sunset.altitudeDeg).toBeCloseTo(2.0, 1);
    expect(sunset.azimuthDeg).toBeCloseTo(257.97, 0);
    expect(sunset.sunDirection.x).toBeCloseTo(-0.9774, 2);
    expect(sunset.sunDirection.y).toBeCloseTo(0.0349, 2);
    expect(sunset.sunDirection.z).toBeCloseTo(0.2084, 2);

    const blueHour = computePresetSolarEphemeris('blue_hour');
    expect(blueHour.altitudeDeg).toBeCloseTo(-5.0, 1);
    expect(blueHour.azimuthDeg).toBeCloseTo(263.03, 0);
    expect(blueHour.sunDirection.x).toBeCloseTo(-0.9888, 2);
    expect(blueHour.sunDirection.y).toBeCloseTo(-0.0872, 2);
    expect(blueHour.sunDirection.z).toBeCloseTo(0.1209, 2);

    const night = computePresetSolarEphemeris('night');
    expect(night.altitudeDeg).toBeLessThan(-15.0);
    expect(night.altitudeDeg).toBeCloseTo(-29.86, 1);
    expect(night.azimuthDeg).toBeCloseTo(281.54, 0);
    expect(night.sunDirection.x).toBeCloseTo(-0.8497, 2);
    expect(night.sunDirection.y).toBeCloseTo(-0.4979, 2);
    expect(night.sunDirection.z).toBeCloseTo(-0.1735, 2);

    for (const preset of LIGHTING_PRESETS) {
      const s = computePresetSolarEphemeris(preset);
      const len = Math.hypot(s.sunDirection.x, s.sunDirection.y, s.sunDirection.z);
      expect(len).toBeCloseTo(1.0, 6);
    }
  });

  it('keeps sky uSunDir, sunLight direction, and PMREM sun direction strictly aligned and disables upward shadows at night', () => {
    const scene = new THREE.Scene();
    const registry = new GpuResourceRegistry();
    const rig = new SceneLightingRig(scene, registry, { qualityTier: 'default' });
    const focus = { x: 0, y: 38, z: 400 };

    for (const dayPreset of ['noon', 'sunset'] as const) {
      rig.setPreset(dayPreset);
      rig.update({ focusPosition: focus, arcSM: 300, dtSec: 0.016, steadyState: true });
      const skyDir = rig.getSkySunDirection();
      const lightDir = rig.getActiveDirectionalLightDirection();
      const pmremDir = rig.getPmremSunDirection();
      expect(skyDir.dot(lightDir)).toBeGreaterThan(0.999999);
      expect(skyDir.dot(pmremDir)).toBeGreaterThan(0.999999);
      expect(rig.sunLight.castShadow).toBe(true);
    }

    for (const darkPreset of ['blue_hour', 'night'] as const) {
      rig.setPreset(darkPreset);
      rig.update({ focusPosition: focus, arcSM: 300, dtSec: 0.016, steadyState: true });
      expect(rig.sunLight.castShadow).toBe(false);
      expect(rig.sunLight.intensity).toBeLessThanOrEqual(0.18);
      // Night/blue-hour zenith fill stays elevated >= 35° so no upward ground shadow ever happens
      const fillDir = rig.getActiveDirectionalLightDirection();
      const fillAltDeg = (Math.asin(fillDir.y) * 180) / Math.PI;
      expect(fillAltDeg).toBeGreaterThanOrEqual(35);
    }

    // Blue-hour contrast check: high cool sky hemi + strong early window/lamp gain
    rig.setPreset('blue_hour');
    const bh = evaluateLightingFromSolar(rig.solar);
    expect(bh.hemiIntensity).toBeCloseTo(0.78, 2);
    expect(bh.windowEmissive).toBeGreaterThanOrEqual(0.75);
    expect(bh.lampGroundGain).toBeGreaterThanOrEqual(0.7);

    rig.dispose();
    registry.disposeAll();
    expect(registry.getCounts().geometries).toBe(0);
    expect(registry.getCounts().textures).toBe(0);
  });

  it('buckets PMREM rebuilds by solar altitude step (>= 2 deg) and updates quality tiers cleanly', () => {
    const scene = new THREE.Scene();
    const registry = new GpuResourceRegistry();
    const rig = new SceneLightingRig(scene, registry, {
      qualityTier: 'default',
      pmremAltitudeStepDeg: 2.0,
    });
    const focus = { x: 0, y: 38, z: 200 };

    const initialBuilds = rig.pmremRebuildCount;
    // Small 2-minute step (< 2 deg altitude change): must NOT rebuild PMREM
    rig.setSolarTime('2026-10-15T12:02:00+09:00');
    const r1 = rig.update({ focusPosition: focus, arcSM: 200, dtSec: 0.016 });
    expect(r1.pmremRebuilt).toBe(false);
    expect(rig.pmremRebuildCount).toBe(initialBuilds);

    // Large afternoon step (> 10 deg altitude change): MUST rebuild PMREM
    rig.setSolarTime('2026-10-15T15:00:00+09:00');
    const r2 = rig.update({ focusPosition: focus, arcSM: 200, dtSec: 0.016 });
    expect(r2.pmremRebuilt).toBe(true);
    expect(rig.pmremRebuildCount).toBe(initialBuilds + 1);

    // Quality tier switching: compat -> high -> default
    rig.setQualityTier('compat');
    expect(rig.profile).toEqual(QUALITY_PROFILES.compat);
    expect(rig.lamplightMap.currentResolution).toBe(0);
    expect(rig.sunLight.shadow.mapSize.x).toBe(1024);

    rig.setQualityTier('high');
    expect(rig.profile).toEqual(QUALITY_PROFILES.high);
    expect(rig.lamplightMap.currentResolution).toBe(1024);
    expect(rig.sunLight.shadow.mapSize.x).toBe(2048);

    rig.setQualityTier('default');
    expect(rig.lamplightMap.currentResolution).toBe(512);

    rig.dispose();
    registry.disposeAll();
    expect(registry.getCounts().textures).toBe(0);
  });

  it('clamps exposure strictly within [0.88, 1.38] with smooth canopy transition and cabin glass balance', () => {
    expect(clampExposure(0.1)).toBe(EXPOSURE_MIN);
    expect(clampExposure(3.5)).toBe(EXPOSURE_MAX);
    expect(clampExposure(Number.NaN)).toBe(1.0);

    // Open-air vs O-Guard vs Shinjuku Track 14 canopy probe
    expect(computeCanopyFactor(350)).toBe(0);
    expect(computeCanopyFactor(835)).toBeGreaterThan(0.8);
    expect(computeCanopyFactor(1150)).toBe(1.0);

    const controller = new ExposureController();
    for (const preset of LIGHTING_PRESETS) {
      const solar = computePresetSolarEphemeris(preset);
      const lighting = evaluateLightingFromSolar(solar);
      for (const canopy of [0, 0.5, 1.0]) {
        const state = controller.update({
          lighting,
          solarAltitudeDeg: solar.altitudeDeg,
          rawCanopyFactor: canopy,
          dtSec: 0.5,
          steadyState: true,
        });
        expect(state.currentExposure).toBeGreaterThanOrEqual(EXPOSURE_MIN);
        expect(state.currentExposure).toBeLessThanOrEqual(EXPOSURE_MAX);
        expect(state.targetExposure).toBeGreaterThanOrEqual(EXPOSURE_MIN);
        expect(state.targetExposure).toBeLessThanOrEqual(EXPOSURE_MAX);
        expect(state.cabinInnerGlassEnvMapIntensity).toBeLessThanOrEqual(0.25);
        if (preset === 'night' || canopy === 1.0) {
          expect(state.cabinInnerGlassEnvMapIntensity).toBeCloseTo(0.12, 2);
        }
      }
    }

    // Verify exponential smoothing advances monotonically toward steady state
    const noonSolar = computeSolarEphemeris('2026-10-15T12:00:00+09:00');
    const noonParams = evaluateLightingFromSolar(noonSolar);
    controller.reset(noonParams.baseExposure, 0);
    const step1 = controller.update({
      lighting: noonParams,
      solarAltitudeDeg: noonSolar.altitudeDeg,
      rawCanopyFactor: 1.0,
      dtSec: 0.2,
    });
    const step2 = controller.update({
      lighting: noonParams,
      solarAltitudeDeg: noonSolar.altitudeDeg,
      rawCanopyFactor: 1.0,
      dtSec: 0.2,
    });
    expect(step1.currentExposure).toBeGreaterThan(noonParams.baseExposure);
    expect(step2.currentExposure).toBeGreaterThan(step1.currentExposure);
    expect(step2.currentExposure).toBeLessThanOrEqual(EXPOSURE_MAX);
  });

  it('suppresses overpass height cross-bleed in height-encoded lamplight map and enforces PBR texture color spaces', () => {
    expect(computeHeightBleedMask(31.5, 31.5)).toBe(1);
    expect(computeHeightBleedMask(34.0, 31.5)).toBeCloseTo(0.5, 2);
    expect(computeHeightBleedMask(37.7, 31.5)).toBe(0);
    expect(LAMPLIGHT_GLSL_CHUNK).toContain('sampleHeightEncodedLamplight');

    const registry = new GpuResourceRegistry();
    const map = new HeightEncodedLamplightMap({ resolution: 128, coverageM: 128 }, registry);

    // Streetlamp underneath O-Guard on Ome-kaido road surface (Y = 31.5 m)
    const lamps = [
      {
        position: { x: 10, y: 31.5, z: 100 },
        radiusM: 18,
        colorHex: 0xffaa55,
        intensity: 1.0,
      },
    ];

    expect(map.updateForCenter({ x: 10, y: 37.7, z: 100 }, lamps)).toBe(true);
    // Moving < 8 m should NOT re-rasterize
    expect(map.updateForCenter({ x: 12, y: 37.7, z: 103 }, lamps)).toBe(false);
    expect(map.totalUpdates).toBe(1);
    // Moving >= 8 m triggers incremental update
    expect(map.updateForCenter({ x: 10, y: 37.7, z: 110 }, lamps)).toBe(true);
    expect(map.totalUpdates).toBe(2);

    // Road level (Y = 31.5 m) receives strong warm sodium illumination
    const onRoad = map.sampleAt({ x: 10, y: 31.5, z: 100 }, 1.0);
    expect(onRoad.heightMask).toBeGreaterThan(0.95);
    expect(onRoad.r).toBeGreaterThan(0.7);
    expect(onRoad.g).toBeGreaterThan(0.4);

    // Yamanote viaduct trackbed above O-Guard (Y = 37.7 m, Δy = 6.2 m) gets ZERO bleed!
    const onBridge = map.sampleAt({ x: 10, y: 37.7, z: 100 }, 1.0);
    expect(onBridge.heightMask).toBe(0);
    expect(onBridge.r).toBe(0);
    expect(onBridge.g).toBe(0);
    expect(onBridge.b).toBe(0);

    // Linear PBR color-space helper check
    const albedo = registry.trackTexture(new THREE.DataTexture(new Uint8Array(4), 1, 1));
    const normal = registry.trackTexture(new THREE.DataTexture(new Uint8Array(4), 1, 1));
    const rough = registry.trackTexture(new THREE.DataTexture(new Uint8Array(4), 1, 1));
    const mat = registry.trackMaterial(
      new THREE.MeshStandardMaterial({ map: albedo, normalMap: normal, roughnessMap: rough }),
    );
    enforceLinearPbrMaterial(mat, 8);
    expect(albedo.colorSpace).toBe(THREE.SRGBColorSpace);
    expect(normal.colorSpace).toBe(THREE.NoColorSpace);
    expect(rough.colorSpace).toBe(THREE.NoColorSpace);
    expect(albedo.anisotropy).toBe(8);

    map.dispose();
    registry.disposeAll();
    expect(registry.getCounts().textures).toBe(0);
  });
});
