import { assertOdbLIsolation } from '@senkiro/contracts';
import { TrackGraphIndex } from '@senkiro/domain-core';
import { describe, expect, it } from 'vitest';
import { kansaiTrackGraph } from '../src/index.ts';
import { kansaiStations as generatedStations } from '../src/kansai/generated/kansai-stations.ts';
import {
  KANSAI_COVERAGE_STATION_NAMES,
  KANSAI_STATION_NAME_SOURCES,
} from '../src/kansai/manual/station-names.ts';

const KANSAI_COVERAGE_METRO_LINES = new Set([
  'sk:line:kansai:osaka-metro-tanimachi',
  'sk:line:kansai:osaka-metro-yotsubashi',
  'sk:line:kansai:osaka-metro-sakaisuji',
]);

describe('Kansai M3 trilingual station name overlay', () => {
  it('covers 359 stations, incl. 日根野・临空城・関西空港 (operating-km.ts jrWestAirport)', () => {
    const coverageStationIds = new Set<string>();
    for (const seg of kansaiTrackGraph.segments) {
      if (
        seg.operatingKm !== null ||
        seg.railLineIds.some((lineId) => KANSAI_COVERAGE_METRO_LINES.has(lineId))
      ) {
        coverageStationIds.add(seg.fromStationId);
        coverageStationIds.add(seg.toStationId);
      }
    }
    // operating-km.ts jrWestAirport covers 日根野, 临空城 and 関西空港.
    expect(coverageStationIds.size).toBe(359);

    const stationIds = new Set(kansaiTrackGraph.stations.map((s) => s.id));
    const overlayIds = Object.keys(KANSAI_COVERAGE_STATION_NAMES);
    expect(overlayIds).toHaveLength(310);

    for (const id of overlayIds) {
      expect(stationIds.has(id as never)).toBe(true);
      expect(coverageStationIds.has(id)).toBe(true);
    }
  });

  it('never overwrites existing pre-populated names on the 54 baseline stations', () => {
    const byId = new Map(kansaiTrackGraph.stations.map((s) => [s.id, s]));
    const prePopulated = generatedStations.filter(
      (s) => s.names.ja_kana !== null && s.names.en !== null && s.names.zh !== null,
    );
    expect(prePopulated).toHaveLength(54);

    for (const base of prePopulated) {
      const merged = byId.get(base.id);
      expect(merged?.names).toEqual(base.names);
    }
  });

  it('validates hiragana readings, non-empty EN/ZH strings, and official non-ODbL sources', () => {
    const allowedSourceIds = new Set(KANSAI_STATION_NAME_SOURCES.map((s) => s.id));
    for (const src of KANSAI_STATION_NAME_SOURCES) {
      expect(src.redistribution).toBe('no');
      expect(src.shareAlike).toBe(false);
    }

    for (const [id, entry] of Object.entries(KANSAI_COVERAGE_STATION_NAMES)) {
      if (entry.ja_kana !== undefined) {
        expect(entry.ja_kana, id).toMatch(/^[ぁ-んゔー・]+$/);
      }
      if (entry.en !== undefined) {
        expect(entry.en.trim().length, id).toBeGreaterThan(0);
      }
      if (entry.zh !== undefined) {
        expect(entry.zh.trim().length, id).toBeGreaterThan(0);
      }
      expect(entry.sourceIds.length, id).toBeGreaterThan(0);
      for (const sid of entry.sourceIds) {
        expect(allowedSourceIds.has(sid)).toBe(true);
      }
    }
  });

  it('preserves ODbL isolation and zero TrackGraphIndex issues across all 878 stations', () => {
    const index = new TrackGraphIndex(kansaiTrackGraph);
    expect(index.issues).toEqual([]);
    expect(() =>
      assertOdbLIsolation({
        sources: kansaiTrackGraph.sources,
        records: [...kansaiTrackGraph.stations],
      }),
    ).not.toThrow();

    let withKana = 0;
    let withEn = 0;
    let withZh = 0;
    for (const station of kansaiTrackGraph.stations) {
      if (station.names.ja_kana !== null) {
        withKana++;
      }
      if (station.names.en !== null) {
        withEn++;
      }
      if (station.names.zh !== null) {
        withZh++;
      }
    }
    expect(withKana).toBe(265);
    expect(withEn).toBe(364);
    expect(withZh).toBe(363);
  });
});
