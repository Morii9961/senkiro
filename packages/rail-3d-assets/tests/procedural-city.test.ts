import { getCorridorChunk, SHIN_OKUBO_SHINJUKU_CORRIDOR_PACK } from '@senkiro/data-tokyo-3d';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';

import {
  buildChunkBuildings,
  buildChunkProps,
  buildChunkSurfaces,
  CITY_MATERIAL_SLOTS,
  createSharedCityTextureLibrary,
  srgbByteToLinear,
  verifyPropsClearanceCompliance,
} from '../src/city/index.ts';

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
