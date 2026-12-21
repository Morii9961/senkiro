import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { BuildingRecord } from '@senkiro/city-3d-core';
import {
  BUILDING_PBR_SET_IDS,
  GROUND_PBR_SET_IDS,
  HDRI_IDS,
  MissingRealWorldAssetError,
  PBR_TEXTURE_SIZE,
} from '@senkiro/world-3d-assets';
import {
  createNodeFsAssetReader,
  nodeSha256,
  WORLD_3D_ASSETS_DIR,
} from '@senkiro/world-3d-assets/node';
import jpeg from 'jpeg-js';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';

import {
  BUILDING_DIFFUSE_TARGET_LINEAR_MEAN,
  BUILT_SURFACE_CONTACT_AO_HEIGHT_M,
  BUILT_SURFACE_GLSL_CHUNK,
  BUILT_SURFACE_MICRO_BEVEL_M,
  buildBuildingMetadataTexture,
  buildCityBuildingShaderSources,
  computeBuildingDirectTintLinear,
  computeBuiltSurfaceContactAo,
  createCityBuildingMaterial,
  createGroundSurfaceMaterials,
  evaluateInteriorRoomParams,
  evaluateNightRoomLitFactor,
  GpuResourceRegistry,
  INTERIOR_COLOR_TEMP_LINEAR_RGB,
  INTERIOR_PARALLAX_GLSL_CHUNK,
  isZeroGpuResourceCounts,
  type JpegPixelDecoder,
  loadRealWorldPbrLibrary,
  validateGlslShaderSource,
} from '../src/index.ts';

const nodeJpegDecoder: JpegPixelDecoder = async (bytes, expectedWidth, expectedHeight) => {
  const decoded = jpeg.decode(bytes, { useTArray: true, formatAsRGBA: true });
  if (decoded.width !== expectedWidth || decoded.height !== expectedHeight) {
    throw new Error(`Unexpected JPEG dimensions ${decoded.width}x${decoded.height}`);
  }
  return decoded.data;
};

const SRGB_TO_LINEAR = Float64Array.from({ length: 256 }, (_, i) => {
  const c = i / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
});

describe('M1 · Strict Poly Haven PBR DataArrayTexture & HDRI Loader (zero fallback)', () => {
  it('loads all 10 real PBR sets (6 building DataArrayTexture + 4 ground) and 3 real HDRIs from disk', async () => {
    const registry = new GpuResourceRegistry();
    const lib = await loadRealWorldPbrLibrary({
      read: createNodeFsAssetReader(WORLD_3D_ASSETS_DIR),
      sha256: nodeSha256,
      decodeJpeg: nodeJpegDecoder,
      registry,
    });

    expect(lib.buildingDiffuseTargetLinearMean).toBeCloseTo(0.2158605, 7);
    expect(lib.buildingLayerIds).toEqual(BUILDING_PBR_SET_IDS);
    expect(lib.buildingLayerIds).toHaveLength(6);

    // 6 building sets packed into 1024×1024×6 DataArrayTextures
    expect(lib.buildingAlbedoArray).toBeInstanceOf(THREE.DataArrayTexture);
    expect(lib.buildingAlbedoArray.colorSpace).toBe(THREE.SRGBColorSpace);
    expect(lib.buildingAlbedoArray.image.width).toBe(PBR_TEXTURE_SIZE);
    expect(lib.buildingAlbedoArray.image.height).toBe(PBR_TEXTURE_SIZE);
    expect(lib.buildingAlbedoArray.image.depth).toBe(6);

    expect(lib.buildingNormalArray.colorSpace).toBe(THREE.NoColorSpace);
    expect(lib.buildingNormalArray.image.depth).toBe(6);
    expect(lib.buildingRoughnessArray.colorSpace).toBe(THREE.NoColorSpace);
    expect(lib.buildingRoughnessArray.image.depth).toBe(6);

    // Verify real wall_concrete diffuse layer 0 mean-normalization matches 0.2158605
    const albedoBytes = lib.buildingAlbedoArray.image.data as Uint8Array;
    const layerPixels = PBR_TEXTURE_SIZE * PBR_TEXTURE_SIZE;
    let sumLin = 0;
    for (let i = 0; i < layerPixels; i += 1) {
      sumLin += SRGB_TO_LINEAR[albedoBytes[i * 4] ?? 0] ?? 0;
    }
    const meanLin = sumLin / layerPixels;
    expect(meanLin).toBeGreaterThan(0.21);
    expect(meanLin).toBeLessThan(0.222);

    // Verify 4 ground PBR sets & W0 honest metadata notes (pavers_tactile & metal_plate_brushed)
    for (const id of GROUND_PBR_SET_IDS) {
      const set = lib.groundSets[id];
      expect(set.diffuseMap.colorSpace).toBe(THREE.SRGBColorSpace);
      expect(set.normalMap.colorSpace).toBe(THREE.NoColorSpace);
      expect(set.roughnessMap.colorSpace).toBe(THREE.NoColorSpace);
      expect(set.diffuseMap.image.width).toBe(PBR_TEXTURE_SIZE);
    }
    expect(lib.groundSets.pavers_tactile.entry.polyHavenId).toBe('interlocking_concrete_pavers');
    expect(lib.groundSets.metal_plate_brushed.entry.polyHavenId).toBe('metal_plate');

    // Verify 3 real Radiance .hdr maps decode with genuine HDR peak > 1.0
    for (const id of HDRI_IDS) {
      const hdri = lib.hdris[id];
      expect(hdri.width).toBe(1024);
      expect(hdri.height).toBe(512);
      expect(hdri.maxLuminance).toBeGreaterThan(1.0);
      expect(hdri.texture.mapping).toBe(THREE.EquirectangularReflectionMapping);
      expect(hdri.texture.colorSpace).toBe(THREE.LinearSRGBColorSpace);
      expect(hdri.texture.type).toBe(THREE.HalfFloatType);
    }

    // 3 building DataArrayTextures + 4*3 ground textures + 3 HDRI textures = 18 textures
    expect(registry.getCounts().textures).toBe(18);

    // Build city building single-draw-call material and ground surface materials
    const sampleRecords: BuildingRecord[] = [
      {
        gmlId: 'bldg-001',
        usage: 'office',
        measuredHeightM: 42,
        groundTpM: 34.5,
        storeysAboveGround: 12,
        facadeClass: 1,
        roofClass: 6,
        baseColorRgba8: 0xd8cfc4ff,
      },
      {
        gmlId: 'bldg-002',
        usage: 'commercial',
        measuredHeightM: 88,
        groundTpM: 35.0,
        storeysAboveGround: 24,
        facadeClass: 7,
        roofClass: 6,
        baseColorRgba8: 0x8ea8c2ff,
      },
    ];
    const metaTex = buildBuildingMetadataTexture(sampleRecords, registry);
    const bldgMat = createCityBuildingMaterial({
      library: lib,
      metadataTexture: metaTex,
      registry,
    });
    const groundMats = createGroundSurfaceMaterials(lib, registry);

    expect(bldgMat.uniforms.uBuildingAlbedoArray.value).toBe(lib.buildingAlbedoArray);
    expect(bldgMat.uniforms.uBuiltContactAoHeightM.value).toBeCloseTo(0.12, 5);
    expect(bldgMat.uniforms.uBuiltMicroBevelRadiusM.value).toBeCloseTo(0.0029, 6);
    expect(groundMats.materials.pavers_tactile.userData.polyHavenId).toBe(
      'interlocking_concrete_pavers',
    );
    expect(groundMats.materials.metal_plate_brushed.userData.polyHavenId).toBe('metal_plate');

    // Clean disposal returns every tracked GPU resource to exact 0
    groundMats.dispose();
    bldgMat.dispose();
    registry.untrackAndDisposeTexture(metaTex);
    lib.dispose();
    expect(isZeroGpuResourceCounts(registry.getCounts())).toBe(true);
  });

  it('throws MissingRealWorldAssetError with zero fallback when any PBR or HDRI file is missing or corrupt', async () => {
    const baseReader = createNodeFsAssetReader(WORLD_3D_ASSETS_DIR);

    // Case 1: Missing building PBR diffuse texture
    const registry1 = new GpuResourceRegistry();
    await expect(
      loadRealWorldPbrLibrary({
        read: async (path) => (path === 'pbr/wall_brick/diff.jpg' ? null : baseReader(path)),
        sha256: nodeSha256,
        decodeJpeg: nodeJpegDecoder,
        registry: registry1,
      }),
    ).rejects.toSatisfy(
      (err: unknown) => err instanceof MissingRealWorldAssetError && err.code === 'MISSING',
    );
    // Rollback must leave 0 leaked GPU textures
    expect(isZeroGpuResourceCounts(registry1.getCounts())).toBe(true);

    // Case 2: Missing HDRI file
    const registry2 = new GpuResourceRegistry();
    await expect(
      loadRealWorldPbrLibrary({
        read: async (path) => (path === 'hdri/dusk_puresky.hdr' ? null : baseReader(path)),
        sha256: nodeSha256,
        decodeJpeg: nodeJpegDecoder,
        registry: registry2,
      }),
    ).rejects.toSatisfy(
      (err: unknown) => err instanceof MissingRealWorldAssetError && err.code === 'MISSING',
    );
    expect(isZeroGpuResourceCounts(registry2.getCounts())).toBe(true);

    // Case 3: Dev-server HTML fallback served in place of a JPEG
    const htmlFallback = new TextEncoder().encode('<!doctype html><html><body>404</body></html>');
    await expect(
      loadRealWorldPbrLibrary({
        read: async (path) =>
          path === 'pbr/asphalt_worn/nor.jpg' ? htmlFallback : baseReader(path),
        sha256: nodeSha256,
        decodeJpeg: nodeJpegDecoder,
      }),
    ).rejects.toSatisfy(
      (err: unknown) => err instanceof MissingRealWorldAssetError && err.code === 'BAD_HEADER',
    );

    // Case 4: Tampered byte inside a verified file triggers HASH_MISMATCH
    await expect(
      loadRealWorldPbrLibrary({
        read: async (path) => {
          const bytes = await baseReader(path);
          if (!bytes || path !== 'pbr/wall_concrete/rough.jpg') {
            return bytes;
          }
          const tampered = bytes.slice();
          const mid = Math.floor(tampered.length / 2);
          tampered[mid] = (tampered[mid] ?? 0) ^ 0x5a;
          return tampered;
        },
        sha256: nodeSha256,
        decodeJpeg: nodeJpegDecoder,
      }),
    ).rejects.toSatisfy(
      (err: unknown) => err instanceof MissingRealWorldAssetError && err.code === 'HASH_MISMATCH',
    );
  });
});

describe('M1 · Built-Surface Direct Tint (0.2158605), 12 cm Contact AO & 2.9 mm Micro-Bevel', () => {
  it('reproduces buildingColorLinear exactly when texLinear equals 0.2158605', () => {
    const base: [number, number, number] = [0.62, 0.54, 0.45];
    const tinted = computeBuildingDirectTintLinear(base, [
      BUILDING_DIFFUSE_TARGET_LINEAR_MEAN,
      BUILDING_DIFFUSE_TARGET_LINEAR_MEAN,
      BUILDING_DIFFUSE_TARGET_LINEAR_MEAN,
    ]);
    expect(tinted[0]).toBeCloseTo(base[0], 6);
    expect(tinted[1]).toBeCloseTo(base[1], 6);
    expect(tinted[2]).toBeCloseTo(base[2], 6);
  });

  it('computes monotonic 12 cm contact AO from base to full illumination', () => {
    expect(BUILT_SURFACE_CONTACT_AO_HEIGHT_M).toBeCloseTo(0.12, 6);
    expect(BUILT_SURFACE_MICRO_BEVEL_M).toBeCloseTo(0.0029, 6);
    const atGround = computeBuiltSurfaceContactAo(0);
    const atMid = computeBuiltSurfaceContactAo(0.06);
    const aboveBand = computeBuiltSurfaceContactAo(0.12);
    expect(atGround).toBeCloseTo(0.66, 4);
    expect(atMid).toBeGreaterThan(atGround);
    expect(atMid).toBeLessThan(aboveBand);
    expect(aboveBand).toBeCloseTo(1.0, 6);
  });
});

describe('M1 · Ray-Boxed Interior Parallax, Blinds & Gradual Sunset Lighting', () => {
  it('produces diverse room depths, curtain ratios, and 2700K/4200K/6500K temperatures across rooms', () => {
    const depths = new Set<number>();
    const blinds = new Set<number>();
    const temps = new Set<number>();
    const styles = new Set<string>();

    for (let b = 0; b < 8; b += 1) {
      for (let f = 0; f < 10; f += 1) {
        for (let bay = 0; bay < 6; bay += 1) {
          const p = evaluateInteriorRoomParams(b, f, bay);
          expect(p.depthM).toBeGreaterThanOrEqual(2.2);
          expect(p.depthM).toBeLessThanOrEqual(5.8);
          expect(p.blindOcclusion).toBeGreaterThanOrEqual(0);
          expect(p.blindOcclusion).toBeLessThanOrEqual(0.85);
          expect(INTERIOR_COLOR_TEMP_LINEAR_RGB[p.colorTempK]).toBeDefined();
          depths.add(Math.round(p.depthM * 10));
          blinds.add(Math.round(p.blindOcclusion * 10));
          temps.add(p.colorTempK);
          styles.add(p.blindStyle);
        }
      }
    }

    expect(depths.size).toBeGreaterThan(10);
    expect(blinds.size).toBeGreaterThan(5);
    expect([...temps].sort((a, b) => a - b)).toEqual([2700, 4200, 6500]);
    expect(styles.has('roller')).toBe(true);
    expect(styles.has('curtain')).toBe(true);
  });

  it('staggers sunset-to-night activation smoothly without snapping at a single clock hour', () => {
    const noon = evaluateNightRoomLitFactor(45, 0.3);
    const sunset = evaluateNightRoomLitFactor(0, 0.3);
    const civilTwilight = evaluateNightRoomLitFactor(-4, 0.3);
    const deepNight = evaluateNightRoomLitFactor(-14, 0.3);

    expect(noon.nightProgress).toBe(0);
    expect(noon.roomLit).toBe(0);
    expect(sunset.nightProgress).toBeGreaterThan(0.1);
    expect(sunset.nightProgress).toBeLessThan(0.6);
    expect(civilTwilight.nightProgress).toBeGreaterThan(sunset.nightProgress);
    expect(deepNight.nightProgress).toBe(1);
    expect(deepNight.roomLit).toBeGreaterThan(sunset.roomLit);
  });
});

describe('M1 · GLSL ES 3.00 Validation & City-Agnostic / Zero-Fallback Source Audit', () => {
  it('validates all M1 GLSL shader sources and checks required WebGL2 constructs', () => {
    const builtCheck = validateGlslShaderSource(BUILT_SURFACE_GLSL_CHUNK, {
      requiredTokens: [
        '0.2158605',
        'applyMeanNormalizedBuildingTint',
        'computeBuiltSurfaceContactAo',
        'applyBuiltSurfaceMicroBevelNormal',
        'applyBuiltSurfacePatina',
        'blendRoofWithGsiOrtho',
      ],
    });
    expect(builtCheck.errors).toEqual([]);
    expect(builtCheck.valid).toBe(true);

    const interiorCheck = validateGlslShaderSource(INTERIOR_PARALLAX_GLSL_CHUNK, {
      requiredTokens: ['evaluateRayBoxedInterior', 'uSunAltitudeDeg', 'senkInteriorColorTempRgb'],
    });
    expect(interiorCheck.errors).toEqual([]);
    expect(interiorCheck.valid).toBe(true);

    const { vertexGlsl, fragmentGlsl } = buildCityBuildingShaderSources();
    const vertCheck = validateGlslShaderSource(vertexGlsl, {
      requireMain: true,
      requiredTokens: ['#version 300 es', 'aFacade', 'aBldg', 'vWorldTangent'],
    });
    const fragCheck = validateGlslShaderSource(fragmentGlsl, {
      requireMain: true,
      requiredTokens: [
        '#version 300 es',
        'sampler2DArray uBuildingAlbedoArray',
        'sampler2DArray uBuildingNormalArray',
        'sampler2DArray uBuildingRoughnessArray',
        '0.2158605',
        'evaluateRayBoxedInterior',
        'applyBuiltSurfaceMicroBevelNormal',
        'computeBuiltSurfaceContactAo',
        'blendRoofWithGsiOrtho',
      ],
    });
    expect(vertCheck.errors).toEqual([]);
    expect(fragCheck.errors).toEqual([]);
  });

  it('keeps src/** 100% city-agnostic and free of procedural fallback texture synthesis', () => {
    const srcRoot = resolve(fileURLToPath(new URL('../src', import.meta.url)));
    const forbiddenCityPattern = /\b(tokyo|shinjuku|shibuya|harajuku|osaka|umeda|sapporo)\b/i;
    const forbiddenCoordsPattern =
      /\b(35\.68|35\.69|139\.70|139\.76|34\.70|135\.49|43\.06|141\.35)\b/;
    const forbiddenFallbackPattern =
      /\b(proceduralFallback|fallbackNoise|dummyTexture|placeholderTexture)\b/i;

    const walk = (dir: string): string[] => {
      const files: string[] = [];
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const full = join(dir, entry.name);
        if (entry.isDirectory()) {
          files.push(...walk(full));
        } else if (entry.name.endsWith('.ts')) {
          files.push(full);
        }
      }
      return files;
    };

    const sourceFiles = walk(srcRoot);
    expect(sourceFiles.length).toBeGreaterThan(0);
    for (const file of sourceFiles) {
      const content = readFileSync(file, 'utf8');
      expect(forbiddenCityPattern.test(content), `City name leaked in ${file}`).toBe(false);
      expect(forbiddenCoordsPattern.test(content), `City coord leaked in ${file}`).toBe(false);
      expect(forbiddenFallbackPattern.test(content), `Fallback symbol in ${file}`).toBe(false);
    }
  });
});
