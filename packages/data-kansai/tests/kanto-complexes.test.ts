import { assertOdbLIsolation } from '@senkiro/contracts';
import { shinjukuHubDataset } from '@senkiro/data-stations/shinjuku';
import { describe, expect, it } from 'vitest';
import { kantoTrackGraph, kantoVerticalLayer } from '../src/kanto-preview/index.ts';

/**
 * P1-W2 M1 (dispatch README §5.3 item 7): the Kanto preview keeps only real multi-station
 * complexes; Lab A's single-station "complexes" are gone and their stations are standalone.
 */
describe('Kanto preview keeps only multi-station complexes', () => {
  const complexIds = new Set(kantoTrackGraph.complexes.map((cx) => cx.id));

  it('has no complex with fewer than two stations', () => {
    expect(kantoTrackGraph.complexes.length).toBeGreaterThan(0);
    expect(kantoTrackGraph.complexes.length).toBeLessThan(401);
    for (const cx of kantoTrackGraph.complexes) {
      expect(cx.stationIds.length, cx.id).toBeGreaterThanOrEqual(2);
    }
  });

  it('leaves no station or interchange pointing at a removed complex', () => {
    for (const st of kantoTrackGraph.stations) {
      if (st.stationComplexId !== null) {
        expect(complexIds.has(st.stationComplexId), st.id).toBe(true);
      }
    }
    for (const ic of kantoTrackGraph.interchanges) {
      expect(complexIds.has(ic.stationComplexId), ic.id).toBe(true);
    }
    expect(kantoTrackGraph.stations.some((st) => st.stationComplexId === null)).toBe(true);
  });

  it('keeps Shinjuku at exactly the ten hub stations', () => {
    const shinjuku = kantoTrackGraph.complexes.find((cx) => cx.id === 'sk:complex:kanto:shinjuku');
    expect(shinjuku?.stationIds).toHaveLength(10);
    expect([...(shinjuku?.stationIds ?? [])].sort()).toEqual(
      [...shinjukuHubDataset.complex.stationIds].sort(),
    );
    const members = kantoTrackGraph.stations
      .filter((st) => st.stationComplexId === 'sk:complex:kanto:shinjuku')
      .map((st) => st.id)
      .sort();
    expect(members).toEqual([...shinjukuHubDataset.complex.stationIds].sort());
  });

  it('still passes assertOdbLIsolation', () => {
    expect(() =>
      assertOdbLIsolation({
        sources: kantoTrackGraph.sources,
        records: [
          ...kantoTrackGraph.operators,
          ...kantoTrackGraph.lines,
          ...kantoTrackGraph.stations,
          ...kantoTrackGraph.segments,
          ...kantoTrackGraph.complexes,
          ...kantoTrackGraph.interchanges,
        ],
      }),
    ).not.toThrow();
    expect(kantoVerticalLayer.sources.every((s) => s.shareAlike === true)).toBe(true);
  });
});
