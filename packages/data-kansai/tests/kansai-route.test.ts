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

  it.each([
    'keihan-limited-express-forward',
    'keihan-limited-express-reverse',
    'keihan-nakanoshima-local-forward',
    'keihan-nakanoshima-local-reverse',
    'kintetsu-hinotori-forward',
  ])('keeps ordinary intermediate stops boardable and alightable for %s', (key) => {
    const frequency = frequencies.find(
      ({ servicePatternId }) => servicePatternId === `sk:service:kansai:${key}`,
    );
    expect(frequency).toBeDefined();
    const offsets = frequency?.stopOffsets ?? [];
    expect(offsets.length).toBeGreaterThan(2);
    expect(offsets[0]?.arrivalOffsetMinutes).toBeNull();
    expect(offsets.at(-1)?.departureOffsetMinutes).toBeNull();
    for (const stop of offsets.slice(1, -1)) {
      expect(stop.arrivalOffsetMinutes, stop.stationId).not.toBeNull();
      expect(stop.departureOffsetMinutes, stop.stationId).not.toBeNull();
    }
    if (key.startsWith('keihan-limited-express')) {
      for (const id of ['keihan-gion-shijo', 'keihan-shichijo']) {
        expect(
          offsets.find((stop) => stop.stationId === `sk:station:kansai:${id}`)
            ?.arrivalOffsetMinutes,
        ).toEqual(expect.any(Number));
      }
    }
  });

  it.each(['nozomi', 'hikari', 'kodama'])('covers both directions of the %s at midday', (key) => {
    for (const direction of ['forward', 'reverse']) {
      const id = `sk:service:kansai:jr-central-${key}-${direction}`;
      const pattern = servicePatterns.find((candidate) => candidate.id === id);
      const frequency = frequencies.find(({ servicePatternId }) => servicePatternId === id);
      if (!pattern || !frequency) {
        throw new Error(`Missing Shinkansen data for ${id}`);
      }
      assertServiceFrequency(frequency, pattern);
      expect(frequency.stopOffsets[0]?.departureOffsetMinutes).toBe(0);
      expect(frequency.stopOffsets.at(-1)?.arrivalOffsetMinutes).toBeGreaterThan(0);
      for (const dayType of ['weekday', 'saturday_holiday']) {
        expect(
          frequency.headways.some(
            (band) => band.dayType === dayType && band.fromTime <= '12:00' && '12:00' < band.toTime,
          ),
          `${id} ${dayType}`,
        ).toBe(true);
      }
    }
  });

  it('connects every consecutive stop pair over its service lines', () => {
    type StationId = SkId<'station'>;
    const stations = new Map(kansaiTrackGraph.stations.map((station) => [station.id, station]));
    const lines = new Set(kansaiTrackGraph.lines.map(({ id }) => id));
    const through = new Map(throughServices.map((item) => [item.id, item]));
    const complexesByStation = new Map<StationId, Set<SkId<'complex'>>>();
    for (const complex of kansaiTrackGraph.complexes) {
      for (const stationId of complex.stationIds) {
        const set = complexesByStation.get(stationId) ?? new Set<SkId<'complex'>>();
        set.add(complex.id);
        complexesByStation.set(stationId, set);
      }
    }
    const approvedBoundaryPairs = new Set([
      'sk:station:kansai:hankyu-tenjimbashisuji-rokuchome|sk:station:kansai:osaka-metro-tenjimbashisuji-rokuchome',
      'sk:station:kansai:kintetsu-takeda|sk:station:kansai:kyoto-subway-takeda',
      'sk:station:kansai:keihan-misasagi|sk:station:kansai:kyoto-subway-misasagi',
      'sk:station:kansai:hanshin-osaka-namba|sk:station:kansai:kintetsu-osaka-namba',
    ]);

    for (const pattern of servicePatterns) {
      expect(isSkId(pattern.id, 'service')).toBe(true);
      expect(pattern.railLineIds.every((line) => lines.has(line))).toBe(true);
      expect(pattern.stopStationIds.every((station) => stations.has(station))).toBe(true);
      expect(pattern.stopStationIds.length).toBeGreaterThanOrEqual(2);
      const throughSpec =
        pattern.throughServiceId === null ? undefined : through.get(pattern.throughServiceId);
      if (pattern.throughServiceId !== null) {
        expect(throughSpec).toBeDefined();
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
        if (to !== undefined && reachable.has(to)) {
          continue;
        }
        const fromStation = stations.get(from);
        const toStation = to === undefined ? undefined : stations.get(to);
        const fromComplexes = complexesByStation.get(from);
        const toComplexes = to === undefined ? undefined : complexesByStation.get(to);
        const sameComplex =
          fromComplexes !== undefined &&
          toComplexes !== undefined &&
          [...fromComplexes].some((id) => toComplexes.has(id));
        const pairKey = to === undefined ? '' : [from, to].sort().join('|');
        const isApprovedHandover =
          to !== undefined &&
          throughSpec !== undefined &&
          sameComplex &&
          (throughSpec.boundaryStationId === from || throughSpec.boundaryStationId === to) &&
          fromStation !== undefined &&
          toStation !== undefined &&
          fromStation.operatorId !== toStation.operatorId &&
          throughSpec.operatorIds.includes(fromStation.operatorId) &&
          throughSpec.operatorIds.includes(toStation.operatorId) &&
          approvedBoundaryPairs.has(pairKey);

        expect(isApprovedHandover, `${pattern.id}: ${from} → ${to}`).toBe(true);
      }
    }
  });

  it('covers all four cross-operator through-service boundaries with equal StopOffsets', () => {
    const boundaryPairs: Record<string, readonly [SkId<'station'>, SkId<'station'>]> = {
      'sk:through:kansai:hankyu-kyoto-senri-osaka-metro-sakaisuji': [
        'sk:station:kansai:hankyu-tenjimbashisuji-rokuchome',
        'sk:station:kansai:osaka-metro-tenjimbashisuji-rokuchome',
      ],
      'sk:through:kansai:kintetsu-kyoto-kyoto-subway-karasuma': [
        'sk:station:kansai:kyoto-subway-takeda',
        'sk:station:kansai:kintetsu-takeda',
      ],
      'sk:through:kansai:keihan-keishin-kyoto-subway-tozai': [
        'sk:station:kansai:keihan-misasagi',
        'sk:station:kansai:kyoto-subway-misasagi',
      ],
      'sk:through:kansai:hanshin-namba-kintetsu-nara': [
        'sk:station:kansai:hanshin-osaka-namba',
        'sk:station:kansai:kintetsu-osaka-namba',
      ],
    };
    const frequenciesByPattern = new Map(
      frequencies.map((frequency) => [frequency.servicePatternId, frequency]),
    );

    for (const [throughId, [stationA, stationB]] of Object.entries(boundaryPairs)) {
      const throughSpec = throughServices.find(({ id }) => id === throughId);
      expect(throughSpec, `Missing ThroughService ${throughId}`).toBeDefined();
      const matching = servicePatterns.filter(
        ({ throughServiceId }) => throughServiceId === throughId,
      );
      expect(
        matching.some(({ id }) => id.endsWith('-forward')),
        `${throughId} forward`,
      ).toBe(true);
      expect(
        matching.some(({ id }) => id.endsWith('-reverse')),
        `${throughId} reverse`,
      ).toBe(true);

      for (const pattern of matching) {
        if (!throughSpec) {
          continue;
        }
        expect(pattern.railLineIds).toContain(throughSpec.fromRailLineId);
        expect(pattern.railLineIds).toContain(throughSpec.toRailLineId);
        const idxA = pattern.stopStationIds.indexOf(stationA);
        const idxB = pattern.stopStationIds.indexOf(stationB);
        expect(idxA).toBeGreaterThanOrEqual(0);
        expect(idxB).toBeGreaterThanOrEqual(0);
        expect(Math.abs(idxA - idxB)).toBe(1);

        const freq = frequenciesByPattern.get(pattern.id);
        expect(freq, `Missing ServiceFrequency for ${pattern.id}`).toBeDefined();
        if (freq) {
          const offsetA = freq.stopOffsets[idxA];
          const offsetB = freq.stopOffsets[idxB];
          expect(offsetA?.arrivalOffsetMinutes).toBe(offsetB?.arrivalOffsetMinutes);
          expect(offsetA?.departureOffsetMinutes).toBe(offsetB?.departureOffsetMinutes);
        }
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
