import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';

import rawManifestJson from '../../../docs/3d-research/v2-pbr-hdri-manifest.json';
import {
  createJisTactilePavingTextureSet,
  createRailBallastTextureSet,
  DEFAULT_V2_PBR_HDRI_MANIFEST,
  enforceV2PbrColorSpaces,
  getV2HdriEntryBySlot,
  getV2PbrMaterialEntry,
  type PbrFallbackEvent,
  parseV2PbrHdriManifest,
  resolveV2HdriFile,
  resolveV2MaterialRemoteFile,
  type TextureLoaderAdapter,
  V2_HDRI_CATALOG,
  V2_HDRI_SLOTS,
  V2_PBR_MATERIAL_CATALOG,
  V2_PBR_MATERIAL_IDS,
  V2PbrMaterialLoader,
} from '../src/materials-v2/index.ts';

function makeStubTexture(label: string, initialColorSpace: THREE.ColorSpace): THREE.DataTexture {
  const data = new Uint8Array([
    120, 128, 255, 255, 110, 140, 255, 255, 130, 120, 255, 255, 128, 128, 255, 255,
  ]);
  const tex = new THREE.DataTexture(data, 2, 2, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.name = label;
  tex.colorSpace = initialColorSpace;
  tex.needsUpdate = true;
  return tex;
}

describe('P3.5-3D-V2-W1-S2 M1 · CC0 PBR manifest catalog, 3-tier fallback loader & toktx script', () => {
  it('parses docs/3d-research/v2-pbr-hdri-manifest.json and stays 100% synchronized with built-in catalog', () => {
    const parsed = parseV2PbrHdriManifest(rawManifestJson);

    expect(parsed.licenseName).toContain('CC0');
    expect(parsed.materials).toHaveLength(8);
    expect(parsed.hdris).toHaveLength(4);
    expect(V2_PBR_MATERIAL_CATALOG).toHaveLength(8);
    expect(V2_HDRI_CATALOG).toHaveLength(4);

    for (const id of V2_PBR_MATERIAL_IDS) {
      const fromJson = getV2PbrMaterialEntry(id, parsed);
      const fromBuiltIn = getV2PbrMaterialEntry(id, DEFAULT_V2_PBR_HDRI_MANIFEST);
      expect(fromJson.license).toBe('CC0');
      expect(fromBuiltIn.id).toBe(fromJson.id);
      expect(fromBuiltIn.recommendedRuntimeResolution).toBe(fromJson.recommendedRuntimeResolution);
      expect(fromBuiltIn.intendedUse).toBe(fromJson.intendedUse);

      for (const ch of ['albedo', 'normal', 'arm'] as const) {
        const jsonFile = resolveV2MaterialRemoteFile(fromJson, ch);
        const builtInFile = resolveV2MaterialRemoteFile(fromBuiltIn, ch);
        expect(jsonFile).not.toBeNull();
        expect(builtInFile).not.toBeNull();
        expect(builtInFile?.url).toBe(jsonFile?.url);
        expect(builtInFile?.md5).toBe(jsonFile?.md5);
      }
    }

    for (const slot of V2_HDRI_SLOTS) {
      const fromJson = getV2HdriEntryBySlot(slot, parsed);
      const fromBuiltIn = getV2HdriEntryBySlot(slot, DEFAULT_V2_PBR_HDRI_MANIFEST);
      expect(fromJson.license).toBe('CC0');
      expect(fromBuiltIn.id).toBe(fromJson.id);
      expect(fromBuiltIn.timeOfDaySlot).toBe(fromJson.timeOfDaySlot);
      expect(resolveV2HdriFile(fromBuiltIn, '2k', 'hdr')?.url).toBe(
        resolveV2HdriFile(fromJson, '2k', 'hdr')?.url,
      );
      expect(resolveV2HdriFile(fromBuiltIn, '1k', 'hdr')?.md5).toBe(
        resolveV2HdriFile(fromJson, '1k', 'hdr')?.md5,
      );
    }
  });

  it('executes Tier 1 (KTX2) -> Tier 2 (WebP/PNG) -> Tier 3 (Procedural PBR) degradation cleanly with strict color-space separation', async () => {
    const ktx2Calls: string[] = [];
    const rasterCalls: string[] = [];
    const fallbackEvents: PbrFallbackEvent[] = [];

    // Scenario A: KTX2 succeeds (deliberately return wrong initial colorSpaces to prove enforcement)
    const ktx2OkLoader: TextureLoaderAdapter = {
      async loadAsync(url: string) {
        ktx2Calls.push(url);
        return makeStubTexture(`ktx2:${url}`, THREE.LinearSRGBColorSpace);
      },
    };
    const loaderA = new V2PbrMaterialLoader({
      qualityTier: 'high',
      ktx2BaseUrl: '/assets/pbr-v2/ktx2',
      rasterBaseUrl: '/assets/pbr-v2/webp',
      ktx2Loader: ktx2OkLoader,
      rasterLoader: {
        async loadAsync(url: string) {
          rasterCalls.push(url);
          return makeStubTexture(`raster:${url}`, THREE.SRGBColorSpace);
        },
      },
    });

    const matKtx2 = await loaderA.loadMaterial('asphalt_02');
    expect(matKtx2.resolvedTier).toBe('ktx2');
    expect(matKtx2.channelTiers).toEqual({ albedo: 'ktx2', normal: 'ktx2', arm: 'ktx2' });
    expect(ktx2Calls).toHaveLength(3);
    expect(rasterCalls).toHaveLength(0);
    // Strict color-space separation enforced even when loader returned wrong colorSpace
    expect(matKtx2.material.map?.colorSpace).toBe(THREE.SRGBColorSpace);
    expect(matKtx2.material.normalMap?.colorSpace).toBe(THREE.NoColorSpace);
    expect(matKtx2.material.aoMap?.colorSpace).toBe(THREE.NoColorSpace);
    expect(matKtx2.material.roughnessMap?.colorSpace).toBe(THREE.NoColorSpace);
    expect(matKtx2.material.metalnessMap?.colorSpace).toBe(THREE.NoColorSpace);
    loaderA.disposeAll();

    // Scenario B: KTX2 fails -> degrades cleanly to Tier 2 WebP/PNG
    const loaderB = new V2PbrMaterialLoader({
      qualityTier: 'default',
      ktx2BaseUrl: '/assets/pbr-v2/ktx2',
      rasterBaseUrl: '/assets/pbr-v2/webp',
      ktx2Loader: {
        async loadAsync() {
          throw new Error('404 KTX2 not found');
        },
      },
      rasterLoader: {
        async loadAsync(url: string) {
          rasterCalls.push(url);
          return makeStubTexture(`raster:${url}`, THREE.SRGBColorSpace);
        },
      },
      onFallback(event) {
        fallbackEvents.push(event);
      },
    });

    const matRaster = await loaderB.loadMaterial('concrete_wall_007');
    expect(matRaster.resolvedTier).toBe('raster');
    expect(matRaster.channelTiers).toEqual({ albedo: 'raster', normal: 'raster', arm: 'raster' });
    expect(
      fallbackEvents.some((e) => e.attemptedTier === 'ktx2' && e.fallbackToTier === 'raster'),
    ).toBe(true);
    expect(matRaster.material.map?.colorSpace).toBe(THREE.SRGBColorSpace);
    expect(matRaster.material.normalMap?.colorSpace).toBe(THREE.NoColorSpace);
    expect(matRaster.material.roughnessMap?.colorSpace).toBe(THREE.NoColorSpace);
    loaderB.disposeAll();

    // Scenario C: Both KTX2 & raster fail -> zero-failure Tier 3 upgraded procedural PBR across all 8 materials
    const loaderC = new V2PbrMaterialLoader({
      qualityTier: 'compat',
      ktx2BaseUrl: '/assets/pbr-v2/ktx2',
      rasterBaseUrl: '/assets/pbr-v2/webp',
      ktx2Loader: {
        async loadAsync() {
          throw new Error('offline');
        },
      },
      rasterLoader: {
        async loadAsync() {
          throw new Error('offline');
        },
      },
    });

    const allMaterials = await loaderC.preloadAll();
    expect(allMaterials.size).toBe(8);
    expect(loaderC.getCachedCount()).toBe(8);
    for (const [id, loaded] of allMaterials) {
      expect(loaded.resolvedTier).toBe('procedural');
      expect(loaded.resolution).toBe('1k');
      expect(loaded.material.map?.colorSpace).toBe(THREE.SRGBColorSpace);
      expect(loaded.material.normalMap?.colorSpace).toBe(THREE.NoColorSpace);
      expect(loaded.material.aoMap?.colorSpace).toBe(THREE.NoColorSpace);
      expect(loaded.material.roughnessMap?.colorSpace).toBe(THREE.NoColorSpace);
      expect(loaded.material.metalnessMap?.colorSpace).toBe(THREE.NoColorSpace);
      if (id === 'rusty_metal_02') {
        expect(loaded.material.metalness).toBe(1.0);
      } else {
        expect(loaded.material.metalness).toBe(0.0);
      }
    }
    loaderC.disposeAll();
    expect(loaderC.getCachedCount()).toBe(0);
  });

  it('produces physically distinct JIS yellow tactile paving (dots & lines) and angular rail ballast proxy enhancements', () => {
    const dots = createJisTactilePavingTextureSet('dots', { resolution: 64 });
    const lines = createJisTactilePavingTextureSet('lines', { resolution: 64 });
    const ballast = createRailBallastTextureSet({ resolution: 64 });

    expect(dots.enhancementApplied).toBe('jis_tactile_dots');
    expect(lines.enhancementApplied).toBe('jis_tactile_lines');
    expect(ballast.enhancementApplied).toBe('rail_ballast');

    expect(dots.albedoMap.colorSpace).toBe(THREE.SRGBColorSpace);
    expect(dots.normalMap.colorSpace).toBe(THREE.NoColorSpace);
    expect(dots.armMap.colorSpace).toBe(THREE.NoColorSpace);

    // Verify JIS safety yellow dominance (R > G >> B) on tactile albedo
    const dotsData = dots.albedoMap.image.data as Uint8Array;
    const linesData = lines.albedoMap.image.data as Uint8Array;
    let sumR = 0;
    let sumG = 0;
    let sumB = 0;
    let diffCount = 0;
    const pixels = dotsData.length / 4;
    for (let i = 0; i < pixels; i += 1) {
      const o = i * 4;
      sumR += dotsData[o] ?? 0;
      sumG += dotsData[o + 1] ?? 0;
      sumB += dotsData[o + 2] ?? 0;
      if (Math.abs((dotsData[o] ?? 0) - (linesData[o] ?? 0)) > 4) {
        diffCount += 1;
      }
    }
    const meanR = sumR / pixels;
    const meanG = sumG / pixels;
    const meanB = sumB / pixels;
    expect(meanR).toBeGreaterThan(150);
    expect(meanG).toBeGreaterThan(120);
    expect(meanB).toBeLessThan(80);
    expect(diffCount).toBeGreaterThan(100);

    // Verify ballast normal map has steep multi-directional rock facets (non-flat Z/X/Y variance)
    const ballastNormal = ballast.normalMap.image.data as Uint8Array;
    let minNx = 255;
    let maxNx = 0;
    for (let i = 0; i < ballastNormal.length; i += 4) {
      const nx = ballastNormal[i] ?? 128;
      if (nx < minNx) {
        minNx = nx;
      }
      if (nx > maxNx) {
        maxNx = nx;
      }
    }
    expect(maxNx - minNx).toBeGreaterThan(80);

    // Verify enforceV2PbrColorSpaces fixes misconfigured textures
    const mat = new THREE.MeshStandardMaterial({
      map: dots.albedoMap,
      normalMap: dots.normalMap,
      roughnessMap: dots.armMap,
    });
    dots.albedoMap.colorSpace = THREE.NoColorSpace;
    dots.normalMap.colorSpace = THREE.SRGBColorSpace;
    enforceV2PbrColorSpaces(mat, 8);
    expect(dots.albedoMap.colorSpace).toBe(THREE.SRGBColorSpace);
    expect(dots.normalMap.colorSpace).toBe(THREE.NoColorSpace);
    expect(dots.armMap.colorSpace).toBe(THREE.NoColorSpace);

    mat.dispose();
    dots.dispose();
    lines.dispose();
    ballast.dispose();
  });

  it('runs build-v2-pbr-ktx2.mjs safely when toktx is absent: prints clear instructions and never fabricates .ktx2 files', () => {
    const scriptPath = resolve(import.meta.dirname, '..', 'scripts', 'build-v2-pbr-ktx2.mjs');
    const outTmp = mkdtempSync(join(tmpdir(), 'senkiro-ktx2-test-'));

    try {
      // Run dry-run first: always exits 0 and lists all 24 encoding commands (8 materials x 3 maps)
      const dryRun = spawnSync(
        process.execPath,
        [scriptPath, '--dry-run', '--output-dir', outTmp],
        { encoding: 'utf8' },
      );
      expect(dryRun.status).toBe(0);
      expect(dryRun.stdout).toContain('jobs=24');
      expect(dryRun.stdout).toContain('asphalt_02_diff_2k.ktx2');
      expect(dryRun.stdout).toContain('anti_slip_concrete_nor_gl_1k.ktx2');

      // Run with empty PATH so toktx is guaranteed absent regardless of host machine
      const missingRun = spawnSync(process.execPath, [scriptPath, '--output-dir', outTmp], {
        encoding: 'utf8',
        env: { ...process.env, PATH: '', Path: '' },
      });
      expect(missingRun.status).toBe(0);
      expect(missingRun.stdout).toContain('toktx (KTX-Software) not found in PATH');
      expect(missingRun.stdout).toContain('NO fake or placeholder .ktx2 files were generated');
      expect(missingRun.stdout).toContain('winget install KhronosGroup.KTX-Software');
      expect(existsSync(outTmp)).toBe(true);
      expect(readdirSync(outTmp)).toHaveLength(0);

      // Strict mode exits non-zero (2) when toktx is absent
      const strictRun = spawnSync(
        process.execPath,
        [scriptPath, '--strict', '--output-dir', outTmp],
        {
          encoding: 'utf8',
          env: { ...process.env, PATH: '', Path: '' },
        },
      );
      expect(strictRun.status).toBe(2);
    } finally {
      rmSync(outTmp, { recursive: true, force: true });
    }
  });
});
