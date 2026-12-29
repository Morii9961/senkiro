/** Every corridor outside Tokyo, built from the real packs; skipped where they are not installed. */
import { readdirSync } from 'node:fs';
import { p4FleetLod } from '@senkiro/rail-3d-assets/p4-fleet-lod';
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
  it('cover eight corridors in seven city packs', () => {
    expect(corridors).toHaveLength(8);
    expect(corridors.map(([id]) => id).sort()).toEqual([
      'kyoto-hankyu-karasuma',
      'kyoto-station-shijo',
      'nagoya-meieki-sakae',
      'osaka-loop-line',
      'osaka-namba',
      'osaka-umeda-loop',
      'sapporo-chuo',
      'yokohama-minatomirai',
    ]);
    expect(new Set(corridors.map(([, a]) => a.cityId)).size).toBe(7);
  });

  // Needs no packs. With another version the train still runs, but only with its originals.
  it('name the version of a train that its levels of detail were made from', () => {
    const trains = corridors.flatMap(([id, a]) =>
      a.tracks.flatMap(({ service }) => (service.fleetPack ? [{ id, ...service.fleetPack }] : [])),
    );
    expect(trains.length).toBeGreaterThan(0);
    for (const { id, series, version } of trains) {
      expect(version, `${id}: ${series}`).toBe(p4FleetLod[series]?.sourceVersion);
    }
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
        expect(new Set(world.hubs.map((h) => h.hubId))).toEqual(
          new Set(stops.map((s) => s.anchorId)),
        );
        for (const { anchorId } of stops) {
          const spot = world.platformSpot(anchorId);
          expect(spot, anchorId).not.toBeNull();
          const eye = (spot?.position ?? new THREE.Vector3()).clone();
          eye.y += 1.6;
          // The station beside a platform is its own one, not another line's across the street.
          const near = world.hubs.map((h) => ({
            id: h.hubId,
            d: Math.hypot(h.scene[0] - eye.x, h.scene[2] - eye.z),
          }));
          expect(near.reduce((a, b) => (b.d < a.d ? b : a)).id).toBe(anchorId);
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
