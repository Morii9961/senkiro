import { wgs84ToZone9 } from '@senkiro/rail-3d-core';
import * as THREE from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { GpuResourceRegistry } from '../src/gpu/lifecycle.ts';
import {
  classifyBoxAgainstHeroCutouts,
  convertPlateauEllipsoidalHeightToTp,
  evaluateHeroCutoutVisibilityFactor,
  extractStableBuildingSeed,
  GeoidDoubleSubtractionError,
  getHeroBoxSpec,
  getPlateauLayerByCatalogId,
  heroCutoutVolumeToLocalBox,
  inspectTileBinary,
  inspectTilesetFormat,
  TokyoPlateauCityLayer,
  zone9ToFloatingLocal,
} from '../src/plateau/index.ts';
import {
  createSyntheticGsiDemFixturePair,
  decodeGsiDemRgb,
  decodeGsiDemRgbTagged,
  encodeGsiDemRgb,
  GsiTokyoTerrainLayer,
  sampleTerrainElevationTpM,
} from '../src/terrain/index.ts';

function buildMinimalGlbBuffer(gltfJson: Record<string, unknown>): Uint8Array {
  const jsonStr = JSON.stringify(gltfJson);
  const rawJsonBytes = new TextEncoder().encode(jsonStr);
  const paddedLen = Math.ceil(rawJsonBytes.byteLength / 4) * 4;
  const totalLen = 12 + 8 + paddedLen;
  const buf = new ArrayBuffer(totalLen);
  const view = new DataView(buf);
  const bytes = new Uint8Array(buf);

  // Header: 'glTF', version 2, length
  bytes.set([0x67, 0x6c, 0x54, 0x46], 0);
  view.setUint32(4, 2, true);
  view.setUint32(8, totalLen, true);

  // JSON chunk
  view.setUint32(12, paddedLen, true);
  view.setUint32(16, 0x4e4f534a, true);
  bytes.set(rawJsonBytes, 20);
  for (let i = rawJsonBytes.byteLength; i < paddedLen; i += 1) {
    bytes[20 + i] = 0x20;
  }
  return bytes;
}

function buildMinimalB3dmBuffer(
  featureTableJson: Record<string, unknown>,
  embeddedGlb: Uint8Array,
): Uint8Array {
  const ftRaw = new TextEncoder().encode(JSON.stringify(featureTableJson));
  const ftPaddedLen = Math.ceil(ftRaw.byteLength / 8) * 8;
  const totalLen = 28 + ftPaddedLen + embeddedGlb.byteLength;
  const buf = new ArrayBuffer(totalLen);
  const view = new DataView(buf);
  const bytes = new Uint8Array(buf);

  // Magic 'b3dm', version 1, byteLength, ftJsonLen, ftBinLen, btJsonLen, btBinLen
  bytes.set([0x62, 0x33, 0x64, 0x6d], 0);
  view.setUint32(4, 1, true);
  view.setUint32(8, totalLen, true);
  view.setUint32(12, ftPaddedLen, true);
  view.setUint32(16, 0, true);
  view.setUint32(20, 0, true);
  view.setUint32(24, 0, true);

  bytes.set(ftRaw, 28);
  for (let i = ftRaw.byteLength; i < ftPaddedLen; i += 1) {
    bytes[28 + i] = 0x20;
  }
  bytes.set(embeddedGlb, 28 + ftPaddedLen);
  return bytes;
}

function makeBuildingGroup(
  name: string,
  centerX: number,
  centerZ: number,
  widthM = 20,
  heightM = 40,
  featureIds?: number[],
): THREE.Group {
  const group = new THREE.Group();
  group.name = name;
  const geom = new THREE.BoxGeometry(widthM, heightM, widthM);
  if (featureIds && featureIds.length > 0) {
    const count = geom.attributes.position?.count ?? 0;
    const arr = new Float32Array(count);
    for (let i = 0; i < count; i += 1) {
      arr[i] = featureIds[i % featureIds.length] ?? 0;
    }
    geom.setAttribute('_FEATURE_ID_0', new THREE.BufferAttribute(arr, 1));
  }
  const tex = new THREE.DataTexture(new Uint8Array(16 * 16 * 4), 16, 16, THREE.RGBAFormat);
  tex.needsUpdate = true;
  const mat = new THREE.MeshStandardMaterial({ color: 0xb0b5bd, map: tex });
  const mesh = new THREE.Mesh(geom, mat);
  mesh.name = `${name}_mesh`;
  mesh.position.set(centerX, 35 + heightM * 0.5, centerZ);
  group.add(mesh);
  return group;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('P3.5-3D-V2-W1-S1 M2 · Dual-track PLATEAU streaming, hero cutout & GSI 5 m terrain', () => {
  it('inspects 3D Tiles 1.0 (.b3dm + CESIUM_RTC + Draco/WebP) and 1.1 (.glb + EXT_mesh_features/EXT_structural_metadata)', () => {
    const v10Tileset = inspectTilesetFormat({
      asset: { version: '1.0' },
      root: {
        geometricError: 344.8,
        refine: 'REPLACE',
        boundingVolume: {
          region: [2.4377, 0.6226, 2.439, 0.6236, 53.0, 332.2],
        },
      },
    });
    expect(v10Tileset.assetVersion).toBe('1.0');
    expect(v10Tileset.preferredContainer).toBe('b3dm');
    expect(v10Tileset.supportsCesiumRtc).toBe(true);
    expect(v10Tileset.rootRegionDeg?.west).toBeCloseTo(139.67, 1);

    const v11Tileset = inspectTilesetFormat({
      asset: { version: '1.1' },
      extensionsUsed: ['3DTILES_metadata'],
      root: { geometricError: 1e100, refine: 'REPLACE' },
    });
    expect(v11Tileset.assetVersion).toBe('1.1');
    expect(v11Tileset.preferredContainer).toBe('glb');
    expect(v11Tileset.supportsStructuralMetadata).toBe(true);

    // Build synthetic 1.0 .b3dm with RTC_CENTER, Draco, and WebP
    const glb10 = buildMinimalGlbBuffer({
      asset: { version: '2.0' },
      extensionsUsed: ['CESIUM_RTC', 'KHR_draco_mesh_compression', 'EXT_texture_webp'],
      images: [{ mimeType: 'image/webp' }],
    });
    const b3dm = buildMinimalB3dmBuffer(
      { BATCH_LENGTH: 12, RTC_CENTER: [-3954000.25, 3352000.5, 3700000.75] },
      glb10,
    );
    const inspected10 = inspectTileBinary(b3dm);
    expect(inspected10.container).toBe('b3dm');
    expect(inspected10.formatVersion).toBe('1.0');
    expect(inspected10.usesCesiumRtc).toBe(true);
    expect(inspected10.usesDraco).toBe(true);
    expect(inspected10.usesWebpTexture).toBe(true);
    expect(inspected10.featureCount).toBe(12);
    expect(inspected10.rtcCenterEcef?.xM).toBeCloseTo(-3954000.25, 4);

    // Build synthetic 1.1 .glb with EXT_mesh_features & EXT_structural_metadata (Shibuya brid_lod2 / Taito)
    const glb11 = buildMinimalGlbBuffer({
      asset: { version: '2.0', generator: 'nusamai-gltf' },
      extensionsUsed: ['EXT_mesh_features', 'EXT_structural_metadata', 'EXT_texture_webp'],
      images: [{ mimeType: 'image/webp' }],
    });
    const inspected11 = inspectTileBinary(glb11);
    expect(inspected11.container).toBe('glb');
    expect(inspected11.formatVersion).toBe('1.1');
    expect(inspected11.usesMeshFeatures).toBe(true);
    expect(inspected11.usesStructuralMetadata).toBe(true);
    expect(inspected11.usesWebpTexture).toBe(true);
  });

  it('wires 3d-tiles-renderer with strict simple-CORS fetch and dual-track 1.0/1.1 tileset inspection', async () => {
    vi.stubGlobal('window', { location: { href: 'http://localhost:5173/' } });
    const shinjukuLod2 = getPlateauLayerByCatalogId('13104_bldg_lod2');
    const shibuyaBrid11 = getPlateauLayerByCatalogId('13113_brid_lod2');
    expect(shinjukuLod2).toBeDefined();
    expect(shibuyaBrid11).toBeDefined();
    if (!shinjukuLod2 || !shibuyaBrid11) {
      return;
    }

    const fetchedInits: RequestInit[] = [];
    const mockFetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      if (init) {
        fetchedInits.push(init);
      }
      const url = String(input);
      const isV11 = url === shibuyaBrid11.url;
      const body = JSON.stringify({
        asset: { version: isV11 ? '1.1' : '1.0' },
        geometricError: 300,
        root: {
          geometricError: 100,
          refine: 'REPLACE',
          boundingVolume: {
            region: [2.4377, 0.6226, 2.439, 0.6236, 53.0, 200.0],
          },
          children: [],
        },
      });
      return new Response(body, {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    });

    const layer = new TokyoPlateauCityLayer({
      layers: [shinjukuLod2, shibuyaBrid11],
      fetchImpl: mockFetch,
      dracoLoader: null,
      lazyInitializeRenderers: true,
    });

    const camera = new THREE.PerspectiveCamera(50, 16 / 9, 0.5, 10000);
    camera.position.set(0, 120, 400);
    camera.lookAt(0, 35, 0);
    camera.updateMatrixWorld();

    const r10 = layer.activateLayer(shinjukuLod2.catalogDatasetId);
    const r11 = layer.activateLayer(shibuyaBrid11.catalogDatasetId);
    expect(r10).not.toBeNull();
    expect(r11).not.toBeNull();

    r10?.setCamera(camera);
    r10?.setResolution(camera, 1280, 720);
    r11?.setCamera(camera);
    r11?.setResolution(camera, 1280, 720);
    r10?.update();
    r11?.update();

    await new Promise((resolve) => {
      setTimeout(resolve, 40);
    });

    expect(fetchedInits.length).toBeGreaterThanOrEqual(2);
    for (const init of fetchedInits) {
      expect(init.mode).toBe('cors');
      expect(init.credentials).toBe('omit');
      expect(init.headers).toBeUndefined();
    }

    expect(layer.getInspectedTilesetFormat(shinjukuLod2.catalogDatasetId)?.assetVersion).toBe(
      '1.0',
    );
    expect(layer.getInspectedTilesetFormat(shibuyaBrid11.catalogDatasetId)?.assetVersion).toBe(
      '1.1',
    );

    const stats = layer.getStats();
    expect(stats.activeVersions).toContain('1.0');
    expect(stats.activeVersions).toContain('1.1');

    layer.dispose();
    expect(layer.registry.getCounts()).toEqual({
      geometries: 0,
      materials: 0,
      textures: 0,
      renderTargets: 0,
      timerQueries: 0,
      domListeners: 0,
      inFlightJobs: 0,
    });
  });

  it('clips Shinjuku & Shibuya hero lobes cleanly while keeping surrounding skyline intact', () => {
    const layer = new TokyoPlateauCityLayer({
      scopePreset: 'shinjuku_window',
      dracoLoader: null,
      lazyInitializeRenderers: true,
    });

    const shinjukuSpec = getHeroBoxSpec('shinjuku');
    // W4 P1-5: the Shinjuku cutout is now tight lobes; the core lobe hugs the O-Guard block
    // (180 × 128 m centred at E -12100.538 / N -33997.805) instead of the 300 m envelope.
    const shinjukuCenterLocal = zone9ToFloatingLocal(
      { eastM: -12100.538, northM: -33997.805 },
      {
        heightKind: 'orthometric_tp',
        heightM: 35,
        geoidModelApplied: null,
      },
    );

    const shibuyaSpec = getHeroBoxSpec('shibuya');
    const shibuyaCenterLocal = zone9ToFloatingLocal(shibuyaSpec.center6677, {
      heightKind: 'orthometric_tp',
      heightM: 16,
      geoidModelApplied: null,
    });

    const insideShinjuku = makeBuildingGroup(
      'shinjuku_inside_bldg',
      shinjukuCenterLocal.x,
      shinjukuCenterLocal.z,
      24,
      50,
      [1, 2, 3],
    );
    const straddlingShinjuku = makeBuildingGroup(
      'shinjuku_border_bldg',
      shinjukuCenterLocal.x + 90,
      shinjukuCenterLocal.z,
      40,
      60,
    );
    const outsideSkyline = makeBuildingGroup(
      'west_shinjuku_tower',
      shinjukuCenterLocal.x - 600,
      shinjukuCenterLocal.z,
      45,
      200,
    );
    const insideShibuya = makeBuildingGroup(
      'shibuya_inside_bldg',
      shibuyaCenterLocal.x,
      shibuyaCenterLocal.z,
      24,
      45,
    );

    layer.mountDecodedTileScene({
      tileKey: 'sj_in',
      layerId: '13104_bldg_lod2',
      wardCode: '13104',
      formatVersion: '1.0',
      scene: insideShinjuku,
    });
    layer.mountDecodedTileScene({
      tileKey: 'sj_edge',
      layerId: '13104_bldg_lod2',
      wardCode: '13104',
      formatVersion: '1.0',
      scene: straddlingShinjuku,
    });
    layer.mountDecodedTileScene({
      tileKey: 'sj_skyline',
      layerId: '13104_bldg_lod2',
      wardCode: '13104',
      formatVersion: '1.0',
      scene: outsideSkyline,
    });
    layer.mountDecodedTileScene({
      tileKey: 'sb_in',
      layerId: '13113_bldg_lod2',
      wardCode: '13113',
      formatVersion: '1.0',
      scene: insideShibuya,
    });

    // Initially hero cutouts disabled: all buildings visible
    expect(insideShinjuku.visible).toBe(true);
    expect(outsideSkyline.visible).toBe(true);

    // Enable Shinjuku 300 m hero box
    layer.enableHeroCutout('shinjuku', true);
    expect(insideShinjuku.visible).toBe(false);
    expect(straddlingShinjuku.visible).toBe(true); // kept for seamless fragment cutout
    expect(outsideSkyline.visible).toBe(true);
    expect(insideShibuya.visible).toBe(true);

    // Enable Shibuya 300 m hero box simultaneously
    layer.enableHeroCutout('shibuya', true);
    expect(insideShibuya.visible).toBe(false);
    expect(layer.getStats().cpuCulledHeroTileCount).toBe(2);

    // Verify smoothstep visibility factor transitions 0 inside -> 1 beyond featherM
    const activeBoxes = layer.heroCutouts.getActiveLocalBoxes();
    // Shinjuku core + Platform 14 lobe + Shibuya
    expect(activeBoxes).toHaveLength(3);
    const shinjukuBox = heroCutoutVolumeToLocalBox(
      layer.heroCutouts.getVolumes().find((v) => v.id === 'shinjuku') ?? {
        id: 'shinjuku',
        labelZh: '新宿',
        extent6677: shinjukuSpec.extent6677,
        minHeightTpM: -50,
        maxHeightTpM: 450,
        featherM: 7,
        enabled: true,
      },
    );
    expect(
      evaluateHeroCutoutVisibilityFactor({ x: shinjukuCenterLocal.x, z: shinjukuCenterLocal.z }, [
        shinjukuBox,
      ]),
    ).toBe(0);
    const midFeather = evaluateHeroCutoutVisibilityFactor(
      { x: shinjukuBox.maxX + 3.5, z: shinjukuCenterLocal.z },
      [shinjukuBox],
    );
    expect(midFeather).toBeGreaterThan(0.1);
    expect(midFeather).toBeLessThan(0.9);
    expect(
      evaluateHeroCutoutVisibilityFactor({ x: shinjukuBox.maxX + 30, z: shinjukuCenterLocal.z }, [
        shinjukuBox,
      ]),
    ).toBe(1);

    // Straddling classification check
    const edgeBounds = new THREE.Box3().setFromObject(straddlingShinjuku);
    expect(classifyBoxAgainstHeroCutouts(edgeBounds, [shinjukuBox])).toBe('straddling');

    // Deterministic seed from _FEATURE_ID_0 stays invariant across repeated queries
    const seedA = extractStableBuildingSeed(insideShinjuku.children[0] ?? insideShinjuku, 'sj_in');
    const seedB = extractStableBuildingSeed(insideShinjuku.children[0] ?? insideShinjuku, 'sj_in');
    expect(seedA).toBe(seedB);

    layer.dispose();
  });

  it('enforces LRU GPU memory budget and hits exact zero GPU resources across 10x mount/dispose cycles', () => {
    const budgetedLayer = new TokyoPlateauCityLayer({
      scopePreset: 'shinjuku_window',
      maxGpuMemoryBytes: 20_000,
      maxLoadedTiles: 10,
      dracoLoader: null,
      lazyInitializeRenderers: true,
    });

    budgetedLayer.mountDecodedTileScene({
      tileKey: 'tile-1',
      layerId: '13104_bldg_lod2',
      wardCode: '13104',
      formatVersion: '1.0',
      scene: makeBuildingGroup('b1', 0, 0),
      estimatedGpuBytes: 9_000,
    });
    budgetedLayer.mountDecodedTileScene({
      tileKey: 'tile-2',
      layerId: '13104_bldg_lod2',
      wardCode: '13104',
      formatVersion: '1.0',
      scene: makeBuildingGroup('b2', 100, 0),
      estimatedGpuBytes: 9_000,
    });
    // Touch tile-1 so tile-2 becomes least-recently-used
    budgetedLayer.touchTile('tile-1');
    budgetedLayer.mountDecodedTileScene({
      tileKey: 'tile-3',
      layerId: '13104_bldg_lod2',
      wardCode: '13104',
      formatVersion: '1.0',
      scene: makeBuildingGroup('b3', 200, 0),
      estimatedGpuBytes: 9_000,
    });

    const stats = budgetedLayer.getStats();
    expect(stats.gpuBytesUsed).toBeLessThanOrEqual(20_000);
    expect(stats.evictedTileCount).toBe(1);
    expect(stats.loadedTileCount).toBe(2);
    budgetedLayer.dispose();

    // 10 consecutive mount/dispose cycles must leave exact zero resources in GpuResourceRegistry
    for (let cycle = 0; cycle < 10; cycle += 1) {
      const registry = new GpuResourceRegistry();
      const layer = new TokyoPlateauCityLayer({
        scopePreset: 'tokyo_core_7wards',
        registry,
        dracoLoader: null,
        lazyInitializeRenderers: true,
      });

      layer.mountDecodedTileScene({
        tileKey: `cycle_${cycle}_a`,
        layerId: '13104_bldg_lod2',
        wardCode: '13104',
        formatVersion: '1.0',
        scene: makeBuildingGroup(`c_${cycle}_a`, 10, 20),
      });
      layer.mountDecodedTileScene({
        tileKey: `cycle_${cycle}_b`,
        layerId: '13106_bldg_lod2',
        wardCode: '13106',
        formatVersion: '1.1',
        scene: makeBuildingGroup(`c_${cycle}_b`, 200, -150),
      });

      expect(registry.getCounts().geometries).toBeGreaterThanOrEqual(2);
      expect(registry.getCounts().textures).toBeGreaterThanOrEqual(3);

      layer.dispose();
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
    }
  });

  it('decodes GSI DEM5A/10B RGB (including negative elevations & 0x800000 NA), falls back bilinearly, preserves water mask, and never subtracts N', () => {
    // 0x800000 -> null (NEVER 0 m)
    expect(decodeGsiDemRgb(128, 0, 0)).toBeNull();
    expect(encodeGsiDemRgb(null)).toEqual([128, 0, 0]);

    // Positive TP elevation (37.52 m)
    const [rp, gp, bp] = encodeGsiDemRgb(37.52);
    expect(decodeGsiDemRgb(rp, gp, bp)).toBeCloseTo(37.52, 4);

    // Negative lowland elevation (-1.25 m near Sumida/Koto)
    const [rn, gn, bn] = encodeGsiDemRgb(-1.25);
    expect(decodeGsiDemRgb(rn, gn, bn)).toBeCloseTo(-1.25, 4);

    // Tagged GSI DEM output is orthometric_tp and refuses geoid N subtraction
    const tagged = decodeGsiDemRgbTagged(rp, gp, bp);
    expect(tagged.heightKind).toBe('orthometric_tp');
    expect(() =>
      convertPlateauEllipsoidalHeightToTp(tagged, { lon: 139.7005, lat: 35.695 }),
    ).toThrow(GeoidDoubleSubtractionError);

    // Full offline DEM5A + DEM10B fallback pair with Kanda River 0x800000 water strip
    const pair = createSyntheticGsiDemFixturePair({
      anchor: { lon: 139.7005, lat: 35.6937 },
      tileSize: 32,
      includeWaterNaStrip: true,
      includeBelowSeaLevelPatch: true,
    });
    expect(pair.synthetic).toBe(true);
    expect(pair.dem5a.naPixelCount).toBeGreaterThan(0);

    const terrain = new GsiTokyoTerrainLayer({ meshSegments: 16 });
    terrain.registerDem10bGrid(pair.dem10b);
    const merged = terrain.mountDecodedDem5aGrid(pair.dem5a);

    expect(merged.dem10bFallbackCount).toBe(pair.dem5a.naPixelCount);
    expect(merged.waterMaskPixelCount).toBe(pair.dem5a.naPixelCount);
    expect(merged.unresolvedGapCount).toBe(0);
    expect(terrain.getStats().waterMeshCount).toBe(1);

    // Sample on water strip: resolved smoothly via DEM10B bilinear interpolation AND flagged as waterMask
    const waterZone9 = wgs84ToZone9(pair.waterChannelCenter);
    const waterSample = terrain.sampleTerrainAtZone9(waterZone9.eastM, waterZone9.northM);
    expect(waterSample.isWaterMask).toBe(true);
    expect(waterSample.source).toBe('dem10b_fallback');
    expect(waterSample.elevationTpM).not.toBeNull();
    expect(waterSample.elevationTpM ?? 0).toBeGreaterThan(20); // Shinjuku upland ~35 m, definitely NOT 0 m

    // Functional helper sampleTerrainElevationTpM
    const landZone9 = wgs84ToZone9({ lon: 139.7005, lat: 35.695 });
    const landElev = sampleTerrainElevationTpM(terrain, landZone9.eastM, landZone9.northM);
    expect(landElev).not.toBeNull();
    expect(landElev ?? 0).toBeGreaterThan(25);

    // Outside loaded tiles strictly returns null (never fabricated 0 m)
    const farZone9 = wgs84ToZone9({ lon: 139.95, lat: 35.5 });
    expect(terrain.sampleTerrainElevationTpM(farZone9.eastM, farZone9.northM)).toBeNull();

    // Without DEM10B fallback, NA pixels MUST remain null/unresolved (never silently 0 m)
    const noFallbackTerrain = new GsiTokyoTerrainLayer({ meshSegments: 16 });
    const mergedNoFallback = noFallbackTerrain.mountDecodedDem5aGrid(pair.dem5a, null);
    expect(mergedNoFallback.unresolvedGapCount).toBe(pair.dem5a.naPixelCount);
    expect(
      noFallbackTerrain.sampleTerrainElevationTpM(waterZone9.eastM, waterZone9.northM),
    ).toBeNull();
    noFallbackTerrain.dispose();

    // 10x terrain mount/dispose cycle hits exact zero GPU resources
    terrain.dispose();
    for (let i = 0; i < 10; i += 1) {
      const reg = new GpuResourceRegistry();
      const t = new GsiTokyoTerrainLayer({ registry: reg, meshSegments: 12 });
      t.registerDem10bGrid(pair.dem10b);
      t.mountDecodedDem5aGrid(pair.dem5a);
      expect(reg.getCounts().geometries).toBe(2); // land + independent water mask
      t.dispose();
      reg.disposeAll();
      expect(reg.getCounts()).toEqual({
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
