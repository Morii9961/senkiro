import { describe, expect, it } from 'vitest';
import { measureObjectTrianglesAndBounds } from '../src/builders/primitives.ts';
import {
  buildVehicleModel,
  disposeObject3DResources,
  inspectGlbBinary,
  MemoryGlbStore,
  parseGlbToGroup,
  RollingStockGlbCache,
  serializeObject3DToGlb,
} from '../src/index.ts';

describe('S1 GLB serializer and cache reopen lifecycle', () => {
  it('serializes valid Khronos glTF 2.0 binary headers and round-trips triangles', () => {
    const built = buildVehicleModel('sk:vehicle:jp:shinkansen-n700s', 'high');
    const bytes = serializeObject3DToGlb(built.group);
    const inspection = inspectGlbBinary(bytes);

    expect(inspection.validMagic).toBe(true);
    expect(inspection.magicText).toBe('glTF');
    expect(inspection.version).toBe(2);
    expect(inspection.totalByteLength).toBe(bytes.byteLength);
    expect(inspection.meshCount).toBe(built.meshCount);
    expect(inspection.nodeNames).toContain('N700S_Shell');
    expect(inspection.nodeNames).toContain('BlueStripeMain_L');

    const restored = parseGlbToGroup(bytes);
    const measured = measureObjectTrianglesAndBounds(restored);
    expect(measured.triangles).toBe(built.triangles);

    disposeObject3DResources(built.group);
    disposeObject3DResources(restored);
  });

  it('caches generated GLBs lazily and hits persistent store across cache reopen', () => {
    const persistentBacking = new MemoryGlbStore();
    const cache1 = new RollingStockGlbCache(persistentBacking);

    // Initially empty — nothing built on import.
    expect(cache1.getStats().builds).toBe(0);
    expect(cache1.has('sk:vehicle:jp:keihan-8000', 'medium')).toBe(false);

    const first = cache1.instantiateFromCache('sk:vehicle:jp:keihan-8000', 'medium');
    expect(first.source).toBe('generated');
    expect(first.byteLength).toBeGreaterThan(1000);
    disposeObject3DResources(first.group);

    const second = cache1.instantiateFromCache('sk:vehicle:jp:keihan-8000', 'medium');
    expect(second.source).toBe('memory-hit');
    expect(cache1.getStats().builds).toBe(1);
    expect(cache1.getStats().memoryHits).toBe(1);
    disposeObject3DResources(second.group);

    // Simulate page reopen with new in-memory cache backed by same persisted store
    const cache2 = new RollingStockGlbCache(persistentBacking);
    const reopened = cache2.instantiateFromCache('sk:vehicle:jp:keihan-8000', 'medium');
    expect(reopened.source).toBe('store-hit');
    expect(cache2.getStats().builds).toBe(0);
    expect(cache2.getStats().persistedHits).toBe(1);
    disposeObject3DResources(reopened.group);

    cache2.evict('sk:vehicle:jp:keihan-8000', 'medium');
    expect(cache2.has('sk:vehicle:jp:keihan-8000', 'medium')).toBe(false);
  });
});
