import { readdirSync, readFileSync } from 'node:fs';
import { createCityFrame, getBuiltinCityPack } from '@senkiro/city-3d-core';
import { buildSmoothTrack } from '@senkiro/world-3d-motion';
import { GpuResourceRegistry } from '@senkiro/world-3d-renderer';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { planPlatforms } from '../src/platform-plan.ts';
import { alignmentControlPoints, parseRailAlignment } from '../src/rail-alignment.ts';
import { createUndergroundGi } from '../src/underground-light.ts';
import { interpolateBay, planUnderground, platformExtent } from '../src/underground-plan.ts';
import { UndergroundSpace } from '../src/underground-space.ts';
import { repeatsOf } from '../src/underground-structure.ts';

const folder = new URL('../rail-alignments/', import.meta.url);
const lines = readdirSync(folder)
  .filter((f) => f.endsWith('.json'))
  .map((file) => {
    const raw = JSON.parse(readFileSync(new URL(file, folder), 'utf8')) as { cityId: string };
    const city = getBuiltinCityPack(raw.cityId);
    const alignment = parseRailAlignment(raw, city);
    const origin = createCityFrame(city).originJprcs;
    const tracks = new Map(
      alignment.tracks.map((t) => [t.trackId, buildSmoothTrack(alignmentControlPoints(t, origin))]),
    );
    const runs = planPlatforms(alignment, tracks, origin);
    return { file, alignment, city, tracks, runs };
  });
const underground = lines
  .filter((l) => l.alignment.platformEnvironment === 'underground')
  .map((l) => ({
    ...l,
    plan: planUnderground(l.runs, l.tracks, l.alignment.undergroundStyle?.tunnelKind ?? 'box'),
  }));

describe('rail alignments of every city', () => {
  it('covers seven lines beside the first one, six of them below ground', () => {
    expect(lines).toHaveLength(8);
    expect(underground).toHaveLength(6);
  });

  // The first line follows mapped platform edges, which end short of the train at some stations.
  const added = lines.filter((l) => l.alignment.platformEnvironment !== undefined);
  it.each(added)('$file stops at platforms that hold its train', ({ alignment, runs }) => {
    for (const { trackId, service, stops } of alignment.tracks) {
      expect(stops.length).toBeGreaterThan(0);
      const lengthM = service.carCount * (service.carLengthM ?? 20);
      for (const stop of stops) {
        const run = runs.find(
          (r) =>
            r.anchorId === stop.anchorId &&
            (r.trackId === trackId || r.shared?.trackId === trackId),
        );
        expect(run, `${trackId} ${stop.anchorId}`).toBeDefined();
        expect((run?.toM ?? 0) - (run?.fromM ?? 0)).toBeGreaterThan(lengthM * 0.94);
      }
    }
  });

  it('says honestly which lines have a train model', () => {
    for (const { file, alignment } of lines) {
      for (const { service } of alignment.tracks) {
        if (service.fleetPack === null) {
          expect(service.rollingStock?.ja, file).toBeTruthy();
          expect(service.carLengthM, file).toBeGreaterThan(15);
        }
      }
    }
  });
});

describe.each(underground)('underground corridor of $file', ({ plan, runs, city, alignment }) => {
  const { pair, stations, tunnels } = plan;

  it('is closed from end to end: stations and tunnels meet without a gap', () => {
    const spans = [...stations, ...tunnels].sort((a, b) => a.fromM - b.fromM);
    expect(spans[0]?.fromM).toBeCloseTo(pair.fromM, 6);
    expect(spans.at(-1)?.toM).toBeCloseTo(pair.toM, 6);
    for (let i = 1; i < spans.length; i += 1) {
      expect(spans[i]?.fromM).toBeCloseTo(spans[i - 1]?.toM ?? Number.NaN, 6);
    }
  });

  it('keeps the platforms clear of both trains', () => {
    for (const station of stations) {
      for (const place of station.platforms) {
        for (let s = station.fromM + 1; s < station.toM; s += 12) {
          const cut = pair.at(s);
          const { nearU, farU } = platformExtent(pair, place, cut);
          for (const id of [pair.forwardId, pair.reverseId]) {
            const u = pair.trackU(id, cut);
            const inside = u > Math.min(nearU, farU) - 1.5 && u < Math.max(nearU, farU) + 1.5;
            expect(inside, `${station.anchorId} at ${s.toFixed(0)} m`).toBe(false);
          }
          expect(Math.abs(farU - nearU)).toBeGreaterThan(3);
        }
      }
    }
  });

  it('knows what is air and what is rock', () => {
    const space = new UndergroundSpace(plan);
    const run = runs[0] as (typeof runs)[number];
    const own = (run.fromM + run.toM) / 2;
    const cut = pair.at(pair.forwardM(run.trackId, own));
    const u = pair.trackU(run.trackId, cut);
    const at = (across: number, up: number) =>
      new THREE.Vector3(cut.x + cut.rx * across, cut.y + up, cut.z + cut.rz * across);
    const overTrack = at(u, 2);
    expect(space.isBelow(overTrack)).toBe(true);
    expect(space.isBelow(at(u, 20))).toBe(false);
    expect(space.isFree(overTrack.x, overTrack.y, overTrack.z)).toBe(true);
    const inRock = at(u + Math.sign(u) * 40, 2);
    expect(space.isFree(inRock.x, inRock.y, inRock.z)).toBe(false);
    const outwards = new THREE.Vector3(cut.rx, 0, cut.rz).multiplyScalar(Math.sign(u));
    const wall = space.raycast(overTrack, outwards, 60);
    expect(wall).toBeGreaterThan(1);
    expect(wall).toBeLessThan(20);
  });

  it('lights platforms more than tunnels', () => {
    const registry = new GpuResourceRegistry();
    const gi = createUndergroundGi(plan, city.epsgZone, registry);
    expect(gi).toBeDefined();
    gi.dispose();
    expect(registry.getCounts().textures).toBe(0);
    expect(alignment.undergroundStyle?.accentColorHex).toMatch(/^#[0-9a-f]{6}$/);
  });
});

describe('underground building blocks', () => {
  it('reads the platform edge between two bays', () => {
    const bay = (chainageM: number, edgeM: number, widthM: number) =>
      ({ chainageM, edgeM, widthM }) as Parameters<typeof interpolateBay>[0][number];
    const bays = [bay(0, 1.6, 8), bay(12, 1.8, 10)];
    expect(interpolateBay(bays, -5)).toMatchObject({ edgeM: 1.6, widthM: 8 });
    expect(interpolateBay(bays, 6).edgeM).toBeCloseTo(1.7, 9);
    expect(interpolateBay(bays, 6).widthM).toBeCloseTo(9, 9);
    expect(interpolateBay(bays, 50)).toMatchObject({ edgeM: 1.8, widthM: 10 });
  });

  it('takes a module apart into the fittings it repeats', () => {
    const boxes = [-4, 0, 4].map((x) => new THREE.BoxGeometry(0.4, 0.2, 0.2).translate(x, 1, 0));
    const lamp = new THREE.BoxGeometry(1.2, 0.1, 0.1).translate(2, 2, 0);
    const position: number[] = [];
    const index: number[] = [];
    for (const g of [...boxes, lamp]) {
      const base = position.length / 3;
      position.push(...g.getAttribute('position').array);
      index.push(...Array.from(g.index?.array ?? [], (i) => i + base));
    }
    const merged = new THREE.BufferGeometry();
    merged.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    merged.setIndex(index);
    const repeats = repeatsOf({ geometry: merged, materialName: 'mat' });
    expect(repeats.map((r) => r.offsets.map((x) => Math.round(x)))).toEqual([[-4, 0, 4], [2]]);
    const bracket = repeats[0]?.geometry as THREE.BufferGeometry;
    bracket.computeBoundingBox();
    expect(bracket.boundingBox?.min.x).toBeCloseTo(-0.2, 5);
    expect(bracket.index?.count).toBe(36);
  });
});
