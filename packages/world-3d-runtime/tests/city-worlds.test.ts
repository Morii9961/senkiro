/** Every corridor outside Tokyo, built from the real packs; skipped where they are not installed. */
import { readdirSync } from 'node:fs';
import { GpuResourceRegistry, isZeroGpuResourceCounts } from '@senkiro/world-3d-renderer';
import * as THREE from 'three';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { RailAlignment } from '../src/rail-alignment.ts';
import {
  buildWorld,
  CITY,
  GlbSkeletonSource,
  packsInstalled,
  rawAlignment,
  stubDocument,
} from './helpers.ts';

beforeAll(() => {
  vi.stubGlobal('document', stubDocument());
});
afterAll(() => {
  vi.unstubAllGlobals();
});

const corridors = readdirSync(new URL('../rail-alignments/', import.meta.url))
  .map((f) => f.replace(/\.json$/, ''))
  .filter((id) => id !== CITY.cityId)
  .map((id) => [id, rawAlignment(id) as RailAlignment] as const);

describe('corridors outside Tokyo', () => {
  it('are seven, in six cities', () => {
    expect(corridors).toHaveLength(7);
    expect(new Set(corridors.map(([, a]) => a.cityId)).size).toBe(6);
  });
});

describe.each(corridors)('%s', (id, alignment) => {
  const service = alignment.tracks[0]?.service;
  const ready = packsInstalled(alignment.cityId, 'p4-station-kit', 'p4-fleet');

  it.skipIf(!ready)(
    'stands with its stations and train, and leaves nothing on the GPU',
    { timeout: 60_000 },
    async () => {
      const registry = new GpuResourceRegistry();
      const { world, free } = await buildWorld(registry, new GlbSkeletonSource(), 150, id);
      try {
        const stops = alignment.tracks[0]?.stops ?? [];
        expect(world.underground).toBe(alignment.platformEnvironment === 'underground');
        expect(world.train?.cars.length ?? 0).toBe(service?.fleetPack ? service.carCount : 0);
        for (const { anchorId } of stops) {
          const spot = world.platformSpot(anchorId);
          expect(spot, anchorId).not.toBeNull();
          const eye = (spot?.position ?? new THREE.Vector3()).clone();
          eye.y += 1.6;
          expect(world.space?.isBelow(eye) ?? false, anchorId).toBe(world.underground);
          expect(world.inStationHall(eye), anchorId).toBe(
            alignment.stationHalls?.includes(anchorId) ?? false,
          );
        }
        for (let t = 0; t < 40; t += 0.1) {
          world.run.update(0.1);
        }
        expect(world.run.telemetry().speedKmh).toBeGreaterThan(5);
      } finally {
        free();
      }
      expect(isZeroGpuResourceCounts(registry.getCounts())).toBe(true);
    },
  );
});
