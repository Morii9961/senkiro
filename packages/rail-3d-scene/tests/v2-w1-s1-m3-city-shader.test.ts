import * as THREE from 'three';
import { describe, expect, it } from 'vitest';

import { GpuResourceRegistry } from '../src/gpu/lifecycle.ts';
import {
  computeHeightBleedMask,
  HeightEncodedLamplightMap,
} from '../src/lighting/lamplight-map.ts';
import {
  computePresetSolarEphemeris,
  computeSolarEphemeris,
} from '../src/lighting/solar-ephemeris.ts';
import {
  applyPlateauCityShaderToMaterial,
  evaluateBuildingWindowEmissiveCpu,
  evaluatePlateauCityShaderStateForPreset,
  evaluatePlateauCityShaderStateFromAltitudeDeg,
  TokyoPlateauCityLayer,
  validatePlateauCityShaderGlsl,
} from '../src/plateau/index.ts';
import { createSyntheticGsiDemFixturePair, GsiTokyoTerrainLayer } from '../src/terrain/index.ts';

describe('P3.5-3D-V2-W1-S1 M3 · Four-period realistic city shader, HDR bloom & lamplight', () => {
  it('passes static WebGL2 linear-PBR GLSL compliance checks (zero manual gamma, balanced chunks)', () => {
    const audit = validatePlateauCityShaderGlsl();
    expect(audit.errors).toEqual([]);
    expect(audit.valid).toBe(true);
  });

  it('drives noon/sunset/blue_hour/night strictly from solar altitude with HDR bloom headroom and zero clock hardcoding', () => {
    const noon = evaluatePlateauCityShaderStateForPreset('noon', 'default');
    const sunset = evaluatePlateauCityShaderStateForPreset('sunset', 'default');
    const blueHour = evaluatePlateauCityShaderStateForPreset('blue_hour', 'default');
    const night = evaluatePlateauCityShaderStateForPreset('night', 'default');

    expect(noon.windowEmissive).toBe(0);
    expect(noon.lampGroundGain).toBe(0);
    expect(sunset.windowEmissive).toBeCloseTo(0.18, 2);
    expect(blueHour.windowEmissive).toBeCloseTo(0.78, 2);
    expect(night.windowEmissive).toBeCloseTo(1.0, 2);

    // Strictly monotonic across solar descent
    expect(noon.windowEmissive).toBeLessThan(sunset.windowEmissive);
    expect(sunset.windowEmissive).toBeLessThan(blueHour.windowEmissive);
    expect(blueHour.windowEmissive).toBeLessThan(night.windowEmissive);

    // Identical solar altitude produces identical shader parameters regardless of season/clock hour
    const winterAlt = evaluatePlateauCityShaderStateFromAltitudeDeg(-5.0, 'default');
    expect(winterAlt.windowEmissive).toBeCloseTo(blueHour.windowEmissive, 4);
    expect(winterAlt.lampGroundGain).toBeCloseTo(blueHour.lampGroundGain, 4);

    // Sample a grid of deterministic facade windows across multiple buildings
    const sampleBuildingGrid = (
      state: ReturnType<typeof evaluatePlateauCityShaderStateForPreset>,
    ) => {
      let litCount = 0;
      let bloomExceedCount = 0;
      let maxRadiance = 0;
      for (let b = 0; b < 6; b += 1) {
        const seed = (b + 1) * 0.137;
        for (let floor = 0; floor < 8; floor += 1) {
          for (let bay = 0; bay < 6; bay += 1) {
            const res = evaluateBuildingWindowEmissiveCpu({
              buildingSeed: seed,
              worldPos: { x: bay * 3.2 + 1.6, y: floor * 3.4 + 1.7, z: 10 },
              worldNormal: { x: 0, y: 0, z: 1 },
              state,
            });
            if (res.litMask > 0.5) {
              litCount += 1;
            }
            if (res.exceedsBloomThreshold) {
              bloomExceedCount += 1;
            }
            if (res.peakLinearRadiance > maxRadiance) {
              maxRadiance = res.peakLinearRadiance;
            }
          }
        }
      }
      return { litCount, bloomExceedCount, maxRadiance };
    };

    const noonGrid = sampleBuildingGrid(noon);
    const sunsetGrid = sampleBuildingGrid(sunset);
    const blueGrid = sampleBuildingGrid(blueHour);
    const nightGrid = sampleBuildingGrid(night);

    expect(noonGrid.litCount).toBe(0);
    expect(noonGrid.maxRadiance).toBe(0);
    expect(sunsetGrid.litCount).toBeGreaterThan(0);
    expect(blueGrid.litCount).toBeGreaterThan(sunsetGrid.litCount);
    expect(nightGrid.litCount).toBeGreaterThanOrEqual(blueGrid.litCount);

    // Blue hour and night highlight windows exceed HDR bloom threshold cleanly for V2-W1-S2 Bloom
    expect(blueGrid.bloomExceedCount).toBeGreaterThan(0);
    expect(nightGrid.bloomExceedCount).toBeGreaterThan(0);
    expect(nightGrid.maxRadiance).toBeGreaterThan(night.bloomThreshold);

    // Roof normals never emit architectural facade windows
    const roofEval = evaluateBuildingWindowEmissiveCpu({
      buildingSeed: 0.42,
      worldPos: { x: 1.6, y: 42.5, z: 10 },
      worldNormal: { x: 0, y: 1, z: 0 },
      state: night,
    });
    expect(roofEval.litMask).toBe(0);
    expect(roofEval.peakLinearRadiance).toBe(0);

    // Deterministic stability across repeated evaluations (zero flicker on camera switch)
    const repeatA = evaluateBuildingWindowEmissiveCpu({
      buildingSeed: 0.42,
      worldPos: { x: 4.8, y: 15.3, z: 10 },
      worldNormal: { x: 0, y: 0, z: 1 },
      state: night,
    });
    const repeatB = evaluateBuildingWindowEmissiveCpu({
      buildingSeed: 0.42,
      worldPos: { x: 4.8, y: 15.3, z: 10 },
      worldNormal: { x: 0, y: 0, z: 1 },
      state: night,
    });
    expect(repeatA).toEqual(repeatB);
  });

  it('wires onBeforeCompile preserving LOD2 textures, supports height-encoded lamplight anti-bleed, and simplifies compat tier', () => {
    const registry = new GpuResourceRegistry();

    // Verify textured LOD2 building preserves original texture map while untextured sets uPlateauHasAlbedoMap=0
    const lod2Tex = new THREE.DataTexture(new Uint8Array(8 * 8 * 4), 8, 8, THREE.RGBAFormat);
    lod2Tex.needsUpdate = true;
    registry.trackTexture(lod2Tex);

    const texturedMat = new THREE.MeshStandardMaterial({ map: lod2Tex });
    const untexturedMat = new THREE.MeshStandardMaterial({ color: 0xa0a4ab });
    registry.trackMaterial(texturedMat);
    registry.trackMaterial(untexturedMat);

    const texBinding = applyPlateauCityShaderToMaterial(texturedMat, {
      isBuilding: true,
      buildingSeed: 0.31,
      registry,
    });
    const plainBinding = applyPlateauCityShaderToMaterial(untexturedMat, {
      isBuilding: true,
      buildingSeed: 0.77,
      registry,
    });

    expect(texturedMat.map).toBe(lod2Tex);
    expect(texBinding.uniforms.uPlateauHasAlbedoMap.value).toBe(1);
    expect(plainBinding.uniforms.uPlateauHasAlbedoMap.value).toBe(0);

    // Simulate Three.js shader compilation hook
    const mockShader = {
      uniforms: {} as Record<string, unknown>,
      vertexShader: '#include <common>\nvoid main() {\n#include <begin_vertex>\n}',
      fragmentShader:
        '#include <common>\nvoid main() {\n#include <color_fragment>\n#include <emissivemap_fragment>\n}',
    };
    texturedMat.onBeforeCompile(mockShader as never, {} as never);
    expect(mockShader.vertexShader).toContain('vPlateauWorldPos');
    expect(mockShader.fragmentShader).toContain('uPlateauWindowEmissive');
    expect(mockShader.fragmentShader).toContain('uHeroCutoutBoxes');
    expect(mockShader.fragmentShader).toContain('plateauSampleLamplight');
    expect(mockShader.uniforms.uPlateauWindowEmissive).toBe(
      texBinding.uniforms.uPlateauWindowEmissive,
    );

    // Height-encoded streetlamp map integration on both PLATEAU city & GSI terrain layers
    const lampMap = new HeightEncodedLamplightMap(
      { resolution: 64, coverageM: 256, minHeightM: 20, maxHeightM: 60 },
      registry,
    );
    lampMap.updateForCenter(
      { x: 0, y: 31.5, z: 0 },
      [{ position: { x: 0, y: 31.5, z: 0 }, radiusM: 22, colorHex: 0xffaa55, intensity: 1.0 }],
      true,
    );

    // Ground street (31.5 m) receives full lamp spill; elevated O-Guard deck (37.7 m) receives zero bleed
    expect(computeHeightBleedMask(31.5, 31.5)).toBe(1);
    expect(computeHeightBleedMask(37.7, 31.5)).toBe(0);
    const groundSample = lampMap.sampleAt({ x: 0, y: 31.5, z: 0 }, 1.0);
    const deckSample = lampMap.sampleAt({ x: 0, y: 37.7, z: 0 }, 1.0);
    expect(groundSample.r).toBeGreaterThan(0.5);
    expect(deckSample.r).toBe(0);

    // Propagate night lighting + lamplight map through TokyoPlateauCityLayer & GsiTokyoTerrainLayer
    const nightSolar = computePresetSolarEphemeris('night');
    const cityLayer = new TokyoPlateauCityLayer({
      scopePreset: 'shinjuku_window',
      registry,
      dracoLoader: null,
      lazyInitializeRenderers: true,
    });
    const bldgGroup = new THREE.Group();
    const bldgMat = new THREE.MeshStandardMaterial({ color: 0x999ea6 });
    const bldgMesh = new THREE.Mesh(new THREE.BoxGeometry(20, 45, 20), bldgMat);
    bldgGroup.add(bldgMesh);
    cityLayer.mountDecodedTileScene({
      tileKey: 'shader-test-bldg',
      layerId: '13104_bldg_lod2',
      wardCode: '13104',
      formatVersion: '1.0',
      scene: bldgGroup,
    });
    cityLayer.updateLighting(nightSolar, { lamplightMap: lampMap, qualityTier: 'default' });
    expect(cityLayer.currentShaderState.windowEmissive).toBe(1.0);
    expect(cityLayer.currentShaderState.lampGroundGain).toBe(1.0);
    expect(cityLayer.currentShaderState.compatMode).toBe(false);

    // Switching to compat tier disables lamplight map sampling cleanly
    cityLayer.updateLighting(nightSolar, { lamplightMap: lampMap, qualityTier: 'compat' });
    expect(cityLayer.currentShaderState.compatMode).toBe(true);
    expect(cityLayer.currentShaderState.lampGroundGain).toBe(0);

    // Verify compat uniform directly on binding
    const compatState = evaluatePlateauCityShaderStateForPreset('night', 'compat');
    texBinding.updateState(compatState, { lamplightMap: lampMap });
    expect(texBinding.uniforms.uPlateauCompatMode.value).toBe(1);
    expect(texBinding.uniforms.uLamplightBounds.value.w).toBe(0);

    // Terrain layer accepts solar lighting from arbitrary date timestamps too
    const terrainLayer = new GsiTokyoTerrainLayer({ registry, meshSegments: 12 });
    const pair = createSyntheticGsiDemFixturePair({ tileSize: 16 });
    terrainLayer.registerDem10bGrid(pair.dem10b);
    terrainLayer.mountDecodedDem5aGrid(pair.dem5a);
    const duskSolar = computeSolarEphemeris('2026-12-20T16:40:00+09:00');
    terrainLayer.updateLighting(duskSolar, { lamplightMap: lampMap, qualityTier: 'default' });

    cityLayer.dispose();
    terrainLayer.dispose();
    lampMap.dispose();
    registry.disposeAll();
    expect(registry.getCounts()).toEqual({
      geometries: 0,
      materials: 0,
      textures: 0,
      renderTargets: 0,
      timerQueries: 0,
      domListeners: 0,
      inFlightJobs: 0,
    });
  });
});
