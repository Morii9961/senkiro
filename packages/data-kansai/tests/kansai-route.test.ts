import { assertOdbLIsolation, assertServiceFrequency, isSkId, type SkId } from '@senkiro/contracts';
import { describe, expect, it } from 'vitest';
import { kansaiTrackGraph } from '../src/index.ts';
import { kansaiRouteNetwork, kansaiRouteSources } from '../src/route.ts';

const { serviceGraph, areas } = kansaiRouteNetwork;
const { servicePatterns, frequencies = [], throughServices } = serviceGraph;

describe('Kansai route data', () => {
  it('records licensed provenance and valid frequency contracts', () => {
    const patterns = new Map(servicePatterns.map((pattern) => [pattern.id, pattern]));
    expect(patterns.size).toBe(servicePatterns.length);
    expect(frequencies.length).toBeGreaterThan(0);
    expect(new Set(frequencies.map((frequency) => frequency.servicePatternId)).size).toBe(
      frequencies.length,
    );
    for (const frequency of frequencies) {
      const pattern = patterns.get(frequency.servicePatternId);
      if (!pattern) {
        throw new Error(`Missing pattern ${frequency.servicePatternId}`);
      }
      assertServiceFrequency(frequency, pattern);
    }
    expect(kansaiRouteSources.every((source) => source.redistribution === 'no')).toBe(true);
    expect(() =>
      assertOdbLIsolation({
        sources: [...kansaiTrackGraph.sources, ...kansaiRouteSources],
        records: [...servicePatterns, ...frequencies, ...areas],
      }),
    ).not.toThrow();
    expect(serviceGraph.trips).toEqual([]);
    expect(serviceGraph.stopTimes).toEqual([]);
  });

  it('connects every consecutive stop pair over its service lines', () => {
    type StationId = SkId<'station'>;
    const stations = new Set(kansaiTrackGraph.stations.map(({ id }) => id));
    const lines = new Set(kansaiTrackGraph.lines.map(({ id }) => id));
    const through = new Set(throughServices.map(({ id }) => id));

    for (const pattern of servicePatterns) {
      expect(isSkId(pattern.id, 'service')).toBe(true);
      expect(pattern.railLineIds.every((line) => lines.has(line))).toBe(true);
      expect(pattern.stopStationIds.every((station) => stations.has(station))).toBe(true);
      expect(pattern.stopStationIds.length).toBeGreaterThanOrEqual(2);
      if (pattern.throughServiceId !== null) {
        expect(through.has(pattern.throughServiceId)).toBe(true);
      }
      const adjacency = new Map<StationId, StationId[]>();
      for (const segment of kansaiTrackGraph.segments) {
        if (!segment.railLineIds.some((line) => pattern.railLineIds.includes(line))) {
          continue;
        }
        for (const [from, to] of [
          [segment.fromStationId, segment.toStationId],
          [segment.toStationId, segment.fromStationId],
        ] as const) {
          const neighbors = adjacency.get(from) ?? [];
          neighbors.push(to);
          adjacency.set(from, neighbors);
        }
      }
      for (const [index, from] of pattern.stopStationIds.slice(0, -1).entries()) {
        const to = pattern.stopStationIds[index + 1];
        const reachable = new Set([from]);
        for (const station of reachable) {
          for (const neighbor of adjacency.get(station) ?? []) {
            reachable.add(neighbor);
          }
        }
        expect(to !== undefined && reachable.has(to), `${pattern.id}: ${from} → ${to}`).toBe(true);
      }
    }
  });

  it('preserves both required Hinotori seat tiers', () => {
    const hinotori = servicePatterns.filter(({ id }) =>
      id.startsWith('sk:service:kansai:kintetsu-hinotori-'),
    );
    expect(hinotori).toHaveLength(2);
    for (const pattern of hinotori) {
      expect(pattern.fareProducts?.required).toEqual([
        ['kintetsu_limited_express'],
        ['hinotori_regular', 'hinotori_premium'],
      ]);
    }
  });

  it('uses exactly the complex members as each area core and verifies nearby notes', () => {
    const reference = [
      ['sk:area:kansai:osaka-umeda', 'sk:complex:kansai:osaka-umeda'],
      ['sk:area:kansai:kyoto-station', 'sk:complex:kansai:kyoto'],
      ['sk:area:kansai:kyoto-shijo', 'sk:complex:kansai:shijo-kawaramachi'],
    ] as const;
    const stations = new Set(kansaiTrackGraph.stations.map(({ id }) => id));
    expect(areas.map(({ id }) => id)).toEqual(reference.map(([area]) => area));
    for (const [areaId, complexId] of reference) {
      const area = areas.find(({ id }) => id === areaId);
      const complex = kansaiTrackGraph.complexes.find(({ id }) => id === complexId);
      if (!area || !complex) {
        throw new Error(`Missing area ${areaId} or complex ${complexId}`);
      }
      expect(
        area.members.filter(({ role }) => role === 'core').map(({ stationId }) => stationId),
      ).toEqual(complex.stationIds);
      for (const member of area.members) {
        expect(stations.has(member.stationId)).toBe(true);
        if (member.role === 'nearby') {
          expect(member.accessNote?.ja).toBeTruthy();
          expect(member.accessNote?.en).toBeTruthy();
          expect(member.accessNote?.zh).toBeTruthy();
        }
      }
    }
  });
});
