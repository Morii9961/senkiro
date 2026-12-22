/** The generated national station catalogue, and that every published station ID survives in it. */
import { isSkId } from '@senkiro/contracts';
import { kansaiTrackGraph } from '@senkiro/data-kansai';
import { kantoTrackGraph } from '@senkiro/data-kansai/kanto-preview';
import { describe, expect, it } from 'vitest';
import { JAPAN_LINES, JAPAN_OPERATORS } from '../src/lines.ts';
import {
  PRIOR_STATION_RECORDS,
  STATION_NAMESAKES,
  UNMATCHED_PRIOR_STATIONS,
} from '../src/prior-ids.ts';
import {
  getJapanStation,
  getJapanStationByCode,
  JAPAN_STATIONS,
  NATIONAL_STATION_STATS,
} from '../src/stations.ts';

const published = [...kansaiTrackGraph.stations, ...kantoTrackGraph.stations];

describe('national station catalogue', () => {
  it('has the recorded size, valid unique IDs and points in Japan', () => {
    expect(JAPAN_STATIONS).toHaveLength(NATIONAL_STATION_STATS.stations);
    expect(NATIONAL_STATION_STATS).toMatchObject({ stations: 9515, stationGroups: 9046 });
    expect(new Set(JAPAN_STATIONS.map((s) => s.id)).size).toBe(JAPAN_STATIONS.length);
    const codes = JAPAN_STATIONS.flatMap((s) => s.stationCodes);
    expect(new Set(codes).size).toBe(codes.length);
    expect(codes).toHaveLength(NATIONAL_STATION_STATS.stationCodes);
    const broken = JAPAN_STATIONS.filter(
      ({ id, nameJa, lineIds, coordinates: [lon, lat] }) =>
        !isSkId(id, 'station') ||
        nameJa === '' ||
        lineIds.length === 0 ||
        !(lon > 127 && lon < 146 && lat > 26 && lat < 46),
    );
    expect(broken).toEqual([]);
  });

  it('reads the first record whole although its ID column is empty', () => {
    expect(JAPAN_STATIONS[0]).toMatchObject({
      id: 'sk:station:jp:ksj-000001',
      nameJa: '稚内',
      operatorNameJa: '北海道旅客鉄道',
    });
  });
});

describe('published Kansai and Kanto IDs', () => {
  it('accounts for every published station exactly once', () => {
    expect(PRIOR_STATION_RECORDS.map((r) => r.id).sort()).toEqual(
      published.map((s) => s.id).sort(),
    );
  });

  it('keeps every matched ID and reuses no unmatched one', () => {
    const unmatched = new Set(UNMATCHED_PRIOR_STATIONS.map((r) => r.id));
    for (const { id } of published) {
      expect(getJapanStation(id) !== undefined, id).toBe(!unmatched.has(id));
    }
    expect(unmatched.size).toBe(NATIONAL_STATION_STATS.priorUnmatched);
  });

  it('gives a kept station the operator and N02 codes it was published with', () => {
    const operators = new Map(
      [...kansaiTrackGraph.operators, ...kantoTrackGraph.operators].map((o) => [
        o.id as string,
        o.externalIds.ksj,
      ]),
    );
    const reviewed = PRIOR_STATION_RECORDS.filter((r) => r.status === 'matched-reviewed');
    expect(reviewed.map((r) => r.id)).toEqual([
      'sk:station:kansai:osaka-metro-namba',
      'sk:station:kanto:keio-new-line-shinjuku',
      'sk:station:kanto:toei-oedo-shinjuku',
    ]);
    for (const record of reviewed) {
      expect(record.reason).toBeTruthy();
    }
    const skip = new Set(reviewed.map((r) => r.id));
    for (const station of published.filter((s) => !skip.has(s.id))) {
      const national = getJapanStation(station.id);
      expect(national?.operatorNameJa, station.id).toBe(operators.get(station.operatorId));
      for (const code of station.externalIds.ksj?.split(',') ?? []) {
        expect(getJapanStationByCode(code)?.id, `${station.id} ${code}`).toBe(station.id);
      }
    }
  });

  it('separates the two Toei stations at 新宿 that were published with the same codes', () => {
    expect(getJapanStationByCode('003708')?.id).toBe('sk:station:kanto:keio-new-line-shinjuku');
    expect(getJapanStationByCode('003715')?.id).toBe('sk:station:kanto:toei-oedo-shinjuku');
  });

  it('lists nearby namesakes with a new ID instead of merging them', () => {
    expect(STATION_NAMESAKES).toEqual([
      {
        nationalId: 'sk:station:jp:ksj-004297',
        priorId: 'sk:station:kanto:jr-east-musashi-kosugi',
        nameJa: '武蔵小杉',
        meters: 393,
      },
    ]);
  });
});

describe('operators and lines', () => {
  it('keeps published operator IDs and gives everything a valid unique ID', () => {
    expect(JAPAN_OPERATORS).toHaveLength(176);
    expect(JAPAN_LINES).toHaveLength(596);
    expect(JAPAN_OPERATORS.every((o) => isSkId(o.id, 'operator'))).toBe(true);
    expect(JAPAN_LINES.every((l) => isSkId(l.id, 'line'))).toBe(true);
    const byName = new Map(JAPAN_OPERATORS.map((o) => [o.nameJa, o.id]));
    for (const { id, externalIds } of [
      ...kansaiTrackGraph.operators,
      ...kantoTrackGraph.operators,
    ]) {
      expect(byName.get(externalIds.ksj ?? ''), id).toBe(id);
    }
  });

  it('finds the N02 line of every published line that names one', () => {
    // The four JR Kobe/Kyoto/Biwako/Tokaido entries are service names without an N02 key.
    const keyed = [...kansaiTrackGraph.lines, ...kantoTrackGraph.lines]
      .filter((l) => l.externalIds.ksj !== undefined)
      .map((l) => l.id as string);
    const related = new Set(JAPAN_LINES.flatMap((l) => l.relatedLineIds));
    expect([...related].sort()).toEqual(keyed.sort());
  });

  it('repairs the one えちぜん鉄道 record with line and operator exchanged', () => {
    expect(JAPAN_OPERATORS.some((o) => o.nameJa === '三国芦原線')).toBe(false);
    expect(
      JAPAN_LINES.filter((l) => l.operatorNameJa === 'えちぜん鉄道').map((l) => l.nameJa),
    ).toEqual(['三国芦原線', '勝山永平寺線'].sort());
  });
});
