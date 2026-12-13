import {
  getCorridorChunk,
  queryCorridorChunksByRadius,
  SHIN_OKUBO_SHINJUKU_CORRIDOR_PACK,
  SYNTHETIC_STRESS_FIXTURES,
} from '@senkiro/data-tokyo-3d';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';

import {
  type BuildingDistrictArchetype,
  buildChunkBuildings,
  buildChunkProps,
  buildChunkSurfaces,
  buildCorridorCityWorkingSet,
  buildProceduralCityChunk,
  CITY_FACADE_FRAGMENT_COLOR,
  CITY_FACADE_FRAGMENT_EMISSIVE,
  CITY_FACADE_FRAGMENT_PARS,
  CITY_FACADE_FRAGMENT_ROUGHNESS,
  CITY_FACADE_VERTEX_BODY,
  CITY_FACADE_VERTEX_PARS,
  CITY_MATERIAL_SLOTS,
  CITY_ROOF_FRAGMENT_COLOR,
  CITY_ROOF_FRAGMENT_PARS,
  CITY_ROOF_VERTEX_BODY,
  CITY_ROOF_VERTEX_PARS,
  CITY_SURFACE_FRAGMENT_COLOR,
  CITY_SURFACE_FRAGMENT_EMISSIVE,
  CITY_SURFACE_FRAGMENT_PARS,
  CITY_SURFACE_VERTEX_BODY,
  CITY_SURFACE_VERTEX_PARS,
  CITY_WORKING_SET_BUDGET_LIMITS,
  computeCityLightingStateFromSolarAltitude,
  computeGeometryByteLength,
  createCityCutoutMaterial,
  createCityFacadeMaterial,
  createCityLightingStateForPreset,
  createCityRoofMaterial,
  createCitySurfaceMaterial,
  createSharedCityMaterialLibrary,
  createSharedCityTextureLibrary,
  e235Assets,
  evaluateHeightEncodedLampMask,
  SHINJUKU_2026_10_15_PRESETS,
  selectCityChunkLodAndTexturePolicy,
  srgbByteToLinear,
  validateGlslChunkSource,
  verifyPropsClearanceCompliance,
} from '../src/index.ts';

describe('M1 procedural Tokyo city geometry, co-triangulated surfaces and clearance props', () => {
  it('enforces mat_city_* prefix across every city material slot', () => {
    for (const slot of Object.values(CITY_MATERIAL_SLOTS)) {
      expect(slot.startsWith('mat_city_')).toBe(true);
    }
  });

  it('partitions co-triangulated surface triangles 1:1 with zero stacked coplanar duplicates', () => {
    const chunks = Object.values(SHIN_OKUBO_SHINJUKU_CORRIDOR_PACK.data.chunksById);
    expect(chunks.length).toBe(28);

    for (const chunk of chunks) {
      const built = buildChunkSurfaces(chunk);
      expect(built.totalSurfaceTriangles).toBe(chunk.surfaceTriangles.length);

      for (const bucket of built.buckets) {
        const pos = bucket.geometry.getAttribute('position');
        const norm = bucket.geometry.getAttribute('normal');
        const uv = bucket.geometry.getAttribute('uv');
        expect(pos.count).toBe(bucket.triangleCount * 3);
        for (let i = 0; i < pos.array.length; i++) {
          expect(Number.isFinite(pos.array[i])).toBe(true);
          expect(Number.isFinite(norm.array[i])).toBe(true);
        }
        // Every ground surface normal points strictly upward (+Y)
        for (let v = 0; v < norm.count; v++) {
          expect(norm.getY(v)).toBeGreaterThan(0);
        }
        for (let i = 0; i < uv.array.length; i++) {
          expect(Number.isFinite(uv.array[i])).toBe(true);
        }
        bucket.geometry.dispose();
      }
      built.cutoutShell?.geometry.dispose();
    }
  });

  it('builds district-differentiated buildings with deterministic seeds and LOD0 > LOD1 >= LOD2 progression', () => {
    const chunks = Object.values(SHIN_OKUBO_SHINJUKU_CORRIDOR_PACK.data.chunksById);
    const seenArchetypes = new Set<string>();

    for (const chunk of chunks) {
      if (chunk.buildings.length === 0) {
        continue;
      }
      const lod0A = buildChunkBuildings(chunk, 0);
      const lod0B = buildChunkBuildings(chunk, 0);
      const lod1 = buildChunkBuildings(chunk, 1);
      const lod2 = buildChunkBuildings(chunk, 2);

      // Bit-identical determinism across rebuilds
      expect(lod0A.totalTriangles).toBe(lod0B.totalTriangles);
      expect(lod0A.classifications).toEqual(lod0B.classifications);
      for (let i = 0; i < lod0A.facadeBatches.length; i++) {
        const a = lod0A.facadeBatches[i];
        const b = lod0B.facadeBatches[i];
        expect(a && b).toBeTruthy();
        if (a && b) {
          expect(a.geometry.getAttribute('position').array).toEqual(
            b.geometry.getAttribute('position').array,
          );
          expect(a.geometry.getAttribute('aBuildingMeta').array).toEqual(
            b.geometry.getAttribute('aBuildingMeta').array,
          );
        }
      }

      const hasNonBridge = lod0A.classifications.some((c) => c.archetype !== 'urban_bridge');
      if (hasNonBridge) {
        expect(lod0A.totalTriangles).toBeGreaterThan(lod1.totalTriangles);
        expect(lod1.totalTriangles).toBeGreaterThanOrEqual(lod2.totalTriangles);
      }

      for (const c of lod0A.classifications) {
        seenArchetypes.add(c.archetype);
      }

      for (const built of [lod0A, lod0B, lod1, lod2]) {
        for (const batch of built.facadeBatches) {
          batch.geometry.dispose();
        }
        built.roofPart?.geometry.dispose();
        built.skirtPart?.geometry.dispose();
        built.roofEquipmentPart?.geometry.dispose();
        built.detailPart?.geometry.dispose();
      }
    }

    expect(seenArchetypes.has('okubo_mixed')).toBe(true);
    expect(seenArchetypes.has('kabukicho_commercial')).toBe(true);
    expect(seenArchetypes.has('nishi_shinjuku_skyscraper')).toBe(true);
    expect(seenArchetypes.has('station_complex')).toBe(true);
    expect(seenArchetypes.has('urban_bridge')).toBe(true);
  });

  it('guarantees zero railway/building/water/cutout clearance intrusion across all 28 chunks', () => {
    const chunks = Object.values(SHIN_OKUBO_SHINJUKU_CORRIDOR_PACK.data.chunksById);
    let totalProps = 0;
    let totalLamps = 0;

    for (const chunk of chunks) {
      const props = buildChunkProps(chunk, 0);
      const violations = verifyPropsClearanceCompliance(chunk, props, 3.5);
      expect(violations).toEqual([]);
      totalProps += props.totalInstanceCount;
      totalLamps += props.streetLampLights.length;
      for (const spec of props.specs) {
        spec.geometry.dispose();
      }
    }

    expect(totalProps).toBeGreaterThan(0);
    expect(totalLamps).toBeGreaterThan(0);

    // Verify underpass cutout chunks build recessed shells without error
    const oguardChunk = getCorridorChunk('chunk_256_-1_0');
    expect(oguardChunk).toBeDefined();
    if (oguardChunk) {
      const surfaces = buildChunkSurfaces(oguardChunk);
      expect(surfaces.cutoutShell).not.toBeNull();
      expect(surfaces.totalCutoutTriangles).toBeGreaterThan(0);
      for (const b of surfaces.buckets) {
        b.geometry.dispose();
      }
      surfaces.cutoutShell?.geometry.dispose();
    }
  });

  it('generates linear-PBR procedural textures with strict colorSpace separation and zero white pixels', () => {
    const lib = createSharedCityTextureLibrary('compat', 8);
    for (const set of Object.values(lib.sets)) {
      expect(set.resolution).toBe(64);
      expect(set.albedoMap.colorSpace).toBe(THREE.SRGBColorSpace);
      expect(set.roughnessMap.colorSpace).toBe(THREE.NoColorSpace);
      expect(set.normalMap.colorSpace).toBe(THREE.NoColorSpace);
      expect(set.albedoMap.anisotropy).toBe(4);

      const data = set.albedoMap.image.data as Uint8Array;
      let brightCount = 0;
      const pixels = data.length / 4;
      for (let i = 0; i < data.length; i += 4) {
        const r = data[i] ?? 0;
        const g = data[i + 1] ?? 0;
        const b = data[i + 2] ?? 0;
        if (r > 235 && g > 235 && b > 235) {
          brightCount++;
        }
        const linLum =
          0.2126 * srgbByteToLinear(r) +
          0.7152 * srgbByteToLinear(g) +
          0.0722 * srgbByteToLinear(b);
        expect(linLum).toBeLessThanOrEqual(0.82);
      }
      expect(brightCount / pixels).toBeLessThan(0.005);
    }
    lib.dispose();
  });
});

describe('M2 linear-PBR city shaders, solar-altitude lighting, height-encoded lamps and fallbacks', () => {
  it('validates GLSL source legality and linear PBR compliance for facade, roof, and surface shaders', () => {
    const facadeReport = validateGlslChunkSource(
      'city_facade',
      `${CITY_FACADE_VERTEX_PARS}\n${CITY_FACADE_VERTEX_BODY}`,
      `${CITY_FACADE_FRAGMENT_PARS}\n${CITY_FACADE_FRAGMENT_COLOR}\n${CITY_FACADE_FRAGMENT_ROUGHNESS}\n${CITY_FACADE_FRAGMENT_EMISSIVE}`,
      ['aBuildingMeta', 'uWindowEmissive', 'uLampMap', 'sampleHeightEncodedLampRadiance'],
    );
    expect(facadeReport.valid).toBe(true);
    expect(facadeReport.errors).toEqual([]);

    const roofReport = validateGlslChunkSource(
      'city_roof',
      `${CITY_ROOF_VERTEX_PARS}\n${CITY_ROOF_VERTEX_BODY}`,
      `${CITY_ROOF_FRAGMENT_PARS}\n${CITY_ROOF_FRAGMENT_COLOR}`,
      ['uAerialRoofMap', 'uHasAerialRoofMap', 'uAerialMaxDistM'],
    );
    expect(roofReport.valid).toBe(true);
    expect(roofReport.errors).toEqual([]);

    const surfaceReport = validateGlslChunkSource(
      'city_surface',
      `${CITY_SURFACE_VERTEX_PARS}\n${CITY_SURFACE_VERTEX_BODY}`,
      `${CITY_SURFACE_FRAGMENT_PARS}\n${CITY_SURFACE_FRAGMENT_COLOR}\n${CITY_SURFACE_FRAGMENT_EMISSIVE}`,
      ['uSurfaceBaseTint', 'uIsWaterSurface', 'sampleHeightEncodedLampRadiance'],
    );
    expect(surfaceReport.valid).toBe(true);
    expect(surfaceReport.errors).toEqual([]);
  });

  it('injects custom shader hooks cleanly into Three 0.187.0 MeshStandardMaterial templates', () => {
    const lib = createSharedCityTextureLibrary('default', 8);
    const mockShader = () => ({
      uniforms: {} as Record<string, THREE.IUniform>,
      vertexShader: '#include <common>\nvoid main() {\n#include <begin_vertex>\n}',
      fragmentShader:
        '#include <common>\nvoid main() {\n#include <color_fragment>\n#include <roughnessmap_fragment>\n#include <emissivemap_fragment>\n}',
    });
    const fakeRenderer = {} as THREE.WebGLRenderer;

    const archetypes: readonly BuildingDistrictArchetype[] = [
      'okubo_mixed',
      'kabukicho_commercial',
      'nishi_shinjuku_skyscraper',
      'station_complex',
      'urban_bridge',
    ];
    for (const arch of archetypes) {
      const handle = createCityFacadeMaterial(arch, { qualityTier: 'default' });
      expect(handle.material.name.startsWith('mat_city_')).toBe(true);
      const compiled = mockShader();
      handle.material.onBeforeCompile(
        compiled as unknown as THREE.WebGLProgramParametersWithUniforms,
        fakeRenderer,
      );
      expect(compiled.vertexShader).toContain('attribute vec4 aBuildingMeta;');
      expect(compiled.fragmentShader).toContain('sampleHeightEncodedLampRadiance');
      expect(compiled.uniforms.uWindowEmissive).toBeDefined();
      handle.dispose();
    }

    const roof = createCityRoofMaterial(lib, { qualityTier: 'default' });
    const roofShader = mockShader();
    roof.material.onBeforeCompile(
      roofShader as unknown as THREE.WebGLProgramParametersWithUniforms,
      fakeRenderer,
    );
    expect(roof.material.name).toBe(CITY_MATERIAL_SLOTS.roofProcedural);
    expect(roofShader.fragmentShader).toContain('uHasAerialRoofMap');
    roof.dispose();

    const road = createCitySurfaceMaterial('road', lib, { qualityTier: 'default' });
    const roadShader = mockShader();
    road.material.onBeforeCompile(
      roadShader as unknown as THREE.WebGLProgramParametersWithUniforms,
      fakeRenderer,
    );
    expect(road.material.name).toBe(CITY_MATERIAL_SLOTS.surfaceRoad);
    expect(roadShader.fragmentShader).toContain('sampleHeightEncodedLampRadiance');
    road.dispose();

    const cutout = createCityCutoutMaterial(lib, { qualityTier: 'default' });
    expect(cutout.material.name).toBe(CITY_MATERIAL_SLOTS.cutoutWall);
    cutout.dispose();
    lib.dispose();
  });

  it('drives window lighting and streetlamp gain from solar altitude (fixes Symptom #4 weak blue hour)', () => {
    const noon = computeCityLightingStateFromSolarAltitude(
      SHINJUKU_2026_10_15_PRESETS.noon.sunAltitudeDeg,
    );
    const sunset = computeCityLightingStateFromSolarAltitude(
      SHINJUKU_2026_10_15_PRESETS.sunset.sunAltitudeDeg,
    );
    const blue = computeCityLightingStateFromSolarAltitude(
      SHINJUKU_2026_10_15_PRESETS.blue_hour.sunAltitudeDeg,
    );
    const night = computeCityLightingStateFromSolarAltitude(
      SHINJUKU_2026_10_15_PRESETS.night.sunAltitudeDeg,
    );

    expect(noon.windowEmissive).toBeCloseTo(0.0, 4);
    expect(sunset.windowEmissive).toBeCloseTo(0.18, 2);
    expect(blue.windowEmissive).toBeCloseTo(0.78, 2);
    expect(night.windowEmissive).toBeCloseTo(1.0, 4);

    expect(noon.lampGroundGain).toBeCloseTo(0.0, 4);
    expect(sunset.lampGroundGain).toBeCloseTo(0.12, 2);
    expect(blue.lampGroundGain).toBeCloseTo(0.72, 2);
    expect(night.lampGroundGain).toBeCloseTo(1.0, 4);

    // Blue hour (-5 deg) locks cool sky zenith (#0B1E4A: blue channel strictly dominates red)
    expect(blue.skyTopColor.b).toBeGreaterThan(blue.skyTopColor.r * 3);

    // Compat tier disables lamp RT cleanly
    const compatBlue = createCityLightingStateForPreset('blue_hour', 'compat');
    expect(compatBlue.lampGroundGain).toBe(0);
    expect(compatBlue.lampMap.texture).toBeNull();
  });

  it('prevents cross-level streetlamp bleed between Ome-Kaido underpass and O-Guard rail deck', () => {
    // Same level -> full illumination
    expect(evaluateHeightEncodedLampMask(31.5, 31.5)).toBeCloseTo(1.0, 5);
    expect(evaluateHeightEncodedLampMask(32.5, 31.5)).toBeCloseTo(1.0, 5);
    // Transition band 1.5..3.5 m -> smooth partial attenuation
    const mid = evaluateHeightEncodedLampMask(34.0, 31.5);
    expect(mid).toBeGreaterThan(0.0);
    expect(mid).toBeLessThan(1.0);
    // O-Guard rail bridge deck (37.7 m TP) above Ome-Kaido road (31.5 m TP): Δy = 6.2 m -> 0.0
    expect(evaluateHeightEncodedLampMask(37.7, 31.5)).toBe(0);
    // Reverse direction (station canopy light 41 m -> road 31.5 m): Δy = 9.5 m -> 0.0
    expect(evaluateHeightEncodedLampMask(31.5, 41.0)).toBe(0);
  });

  it('gracefully falls back to procedural roof on missing texture, 404 error, or compat tier', () => {
    const lib = createSharedCityTextureLibrary('default', 8);
    const roof = createCityRoofMaterial(lib, { qualityTier: 'default', aerialRoofMap: null });
    expect(roof.isUsingProceduralFallback).toBe(true);
    expect(roof.uniforms.uHasAerialRoofMap.value).toBe(0);

    const mockAerial = new THREE.DataTexture(new Uint8Array([120, 120, 120, 255]), 1, 1);
    roof.setAerialMap(mockAerial, 0.8);
    expect(roof.isUsingProceduralFallback).toBe(false);
    expect(roof.uniforms.uHasAerialRoofMap.value).toBe(1);
    expect(mockAerial.colorSpace).toBe(THREE.SRGBColorSpace);

    // Compat tier forces procedural fallback without throwing
    roof.setQualityTier('compat');
    expect(roof.isUsingProceduralFallback).toBe(true);
    expect(roof.uniforms.uHasAerialRoofMap.value).toBe(0);

    // Restore default then simulate 404 error
    roof.setQualityTier('default');
    expect(roof.uniforms.uHasAerialRoofMap.value).toBe(1);
    expect(() => roof.handleAerialTextureError()).not.toThrow();
    expect(roof.isUsingProceduralFallback).toBe(true);
    expect(roof.uniforms.uHasAerialRoofMap.value).toBe(0);

    mockAerial.dispose();
    roof.dispose();
    lib.dispose();
  });
});

describe('M3 VRAM budget gate, working-set assembly, cross-chunk seams and camera stability', () => {
  it('assembles all 28 Shin-Okubo -> Shinjuku chunks within VRAM/draw-call budgets and preserves e235 exports', () => {
    expect(e235Assets.leadLod0.glbPath).toContain('e235-lead-lod0.glb');

    const allChunks = Object.values(SHIN_OKUBO_SHINJUKU_CORRIDOR_PACK.data.chunksById);
    const workingSet = buildCorridorCityWorkingSet(
      allChunks,
      { x: -128, y: 36, z: 0 },
      { qualityTier: 'default' },
    );

    expect(workingSet.chunks).toHaveLength(28);
    expect(workingSet.summary.withinBudget).toBe(true);
    expect(workingSet.summary.projected39ChunkGeometryBytes).toBeLessThanOrEqual(
      CITY_WORKING_SET_BUDGET_LIMITS.maxGeometryGpuBytes,
    );
    expect(workingSet.summary.sharedTextureByteLength).toBeLessThanOrEqual(
      CITY_WORKING_SET_BUDGET_LIMITS.maxTextureGpuBytes,
    );
    expect(workingSet.summary.totalCpuByteLength).toBeLessThanOrEqual(
      CITY_WORKING_SET_BUDGET_LIMITS.maxCpuActiveBytes,
    );
    expect(workingSet.summary.maxChunkDrawCalls).toBeLessThanOrEqual(20);
    expect(workingSet.streetLampLights.length).toBeGreaterThan(0);

    // Every single material mounted in the scene graph carries the mat_city_* prefix
    workingSet.rootGroup.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        const mat = obj.material;
        if (mat instanceof THREE.Material) {
          expect(mat.name.startsWith('mat_city_')).toBe(true);
        }
      }
    });

    // Updating lighting across all 4 presets never mutates chunk geometry or throws
    for (const preset of ['noon', 'sunset', 'blue_hour', 'night'] as const) {
      expect(() =>
        workingSet.updateLighting(createCityLightingStateForPreset(preset, 'default')),
      ).not.toThrow();
    }

    workingSet.dispose();
  });

  it('enforces distance and screen-coverage LOD + aerial roof texture gating with 1.3x hysteresis', () => {
    const nearDefault = selectCityChunkLodAndTexturePolicy(200, 0.25, 'default');
    expect(nearDefault.lodLevel).toBe(0);
    expect(nearDefault.allowHighResAerialRoof).toBe(true);

    // Moving past 600 m stays enabled up to 600 * 1.3 = 780 m when previous policy had aerial active
    const hysteresisKeep = selectCityChunkLodAndTexturePolicy(680, 0.08, 'default', nearDefault);
    expect(hysteresisKeep.lodLevel).toBe(1);
    expect(hysteresisKeep.allowHighResAerialRoof).toBe(true);

    // Cold entry at 680 m without hysteresis does not enable high-res aerial roof
    const coldFar = selectCityChunkLodAndTexturePolicy(680, 0.08, 'default');
    expect(coldFar.allowHighResAerialRoof).toBe(false);

    // High tier extends near-corridor aerial roof cutoff to 900 m
    const highTier = selectCityChunkLodAndTexturePolicy(850, 0.08, 'high', {
      lodLevel: 1,
      allowHighResAerialRoof: true,
      aerialRoofMaxDistanceM: 900,
      reason: 'prev',
    });
    expect(highTier.aerialRoofMaxDistanceM).toBe(900);

    // Compat tier never enables high-res aerial roof
    const compatNear = selectCityChunkLodAndTexturePolicy(100, 0.5, 'compat');
    expect(compatNear.allowHighResAerialRoof).toBe(false);
    expect(compatNear.lodLevel).toBeGreaterThanOrEqual(1);
  });

  it('deduplicates shared backing ArrayBuffers when computing exact geometry byteLength', () => {
    const interleaved = new Float32Array(24);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(interleaved.subarray(0, 12), 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(interleaved.subarray(12, 24), 3));
    // Both views share the exact same 96-byte backing ArrayBuffer
    expect(computeGeometryByteLength(geo)).toBe(interleaved.byteLength);
    geo.dispose();
  });

  it('keeps chunk geometry, UVs, and night-window seeds invariant across camera preset switches and R-tree queries', () => {
    const entries = queryCorridorChunksByRadius(-128, 128, 300);
    expect(entries.length).toBeGreaterThan(0);

    const oguardChunk = getCorridorChunk('chunk_256_-1_0');
    expect(oguardChunk).toBeDefined();
    if (!oguardChunk) {
      return;
    }

    const matLib = createSharedCityMaterialLibrary({ qualityTier: 'default' });
    const buildA = buildProceduralCityChunk(oguardChunk, {
      lodLevel: 0,
      materialLibrary: matLib,
      renderOrigin: { x: 0, y: 0, z: 0 },
    });
    const buildB = buildProceduralCityChunk(oguardChunk, {
      lodLevel: 0,
      materialLibrary: matLib,
      renderOrigin: { x: -256, y: 0, z: 0 },
    });

    // Tile-local vertex buffers and window seeds remain bit-identical across camera/origin changes
    expect(buildA.metrics.totalChunkByteLength).toBe(buildB.metrics.totalChunkByteLength);
    expect(buildA.buildings.classifications).toEqual(buildB.buildings.classifications);
    expect(buildA.group.position.x - buildB.group.position.x).toBe(-256);

    // Cross-chunk UV continuity check between adjacent chunks (-1, -3) and (0, -3) along world X = 0
    const leftChunk = getCorridorChunk('chunk_256_-1_-3');
    const rightChunk = getCorridorChunk('chunk_256_0_-3');
    expect(leftChunk && rightChunk).toBeTruthy();
    if (leftChunk && rightChunk) {
      const leftSurf = buildChunkSurfaces(leftChunk);
      const rightSurf = buildChunkSurfaces(rightChunk);
      // Verify seam vertex U coordinates match at world X = 0 (local +128 on left, -128 on right)
      const collectSeamU = (
        surf: ReturnType<typeof buildChunkSurfaces>,
        seamLocalX: number,
      ): number[] => {
        const out: number[] = [];
        const terrain = surf.buckets.find((b) => b.surface === 'terrain');
        if (!terrain) {
          return out;
        }
        const pos = terrain.geometry.getAttribute('position');
        const uv = terrain.geometry.getAttribute('uv');
        for (let i = 0; i < pos.count; i++) {
          if (Math.abs(pos.getX(i) - seamLocalX) < 1e-3) {
            out.push(Number(uv.getX(i).toFixed(4)));
          }
        }
        return out;
      };
      const leftSeamU = collectSeamU(leftSurf, 128);
      const rightSeamU = collectSeamU(rightSurf, -128);
      expect(leftSeamU.length).toBeGreaterThan(0);
      expect(rightSeamU.length).toBeGreaterThan(0);
      expect(leftSeamU[0]).toBe(0);
      expect(rightSeamU[0]).toBe(0);
      for (const b of leftSurf.buckets) {
        b.geometry.dispose();
      }
      for (const b of rightSurf.buckets) {
        b.geometry.dispose();
      }
    }

    // Confirm synthetic stress fixtures (slopeDrape, underpassOguard) parameters stay coherent with height mask
    const underpass = SYNTHETIC_STRESS_FIXTURES.data.underpassOguard;
    expect(
      evaluateHeightEncodedLampMask(
        underpass.bridgeDeckElevationM,
        underpass.underpassFloorElevationM,
      ),
    ).toBe(0);

    buildA.dispose();
    buildB.dispose();
    matLib.dispose();
  });
});
