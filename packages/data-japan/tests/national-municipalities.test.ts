/** Municipality catalogue and the municipality of every station, against independent data. */
import { kansaiStationMunicipalityCodes } from '@senkiro/data-kansai/municipalities';
import { describe, expect, it } from 'vitest';
import { getJapanPrefecture, JAPAN_PREFECTURES, KANTO_STATION_PREFECTURES } from '../src/index.ts';
import {
  getJapanMunicipality,
  JAPAN_MUNICIPALITIES,
  NATIONAL_MUNICIPALITY_STATS,
} from '../src/municipalities.ts';
import {
  getJapanStation,
  JAPAN_STATIONS,
  UNRESOLVED_STATION_MUNICIPALITIES,
} from '../src/stations.ts';
import { STATION_SAMPLES } from './station-samples.ts';

const fullName = (code: string | null): string | null => {
  const item = code === null ? undefined : getJapanMunicipality(code);
  return item === undefined
    ? null
    : `${getJapanPrefecture(item.prefectureCode)?.names.ja}${item.names.ja}`;
};

describe('municipality catalogue', () => {
  it('agrees with the official count of 1,741', () => {
    // 1,741 = 1,718 市町村 + 23 特別区. N03 lists the 171 wards instead of the 20 designated
    // cities and adds the six villages of the Northern Territories.
    expect(NATIONAL_MUNICIPALITY_STATS).toMatchObject({ wards: 171, designatedCities: 20 });
    expect(JAPAN_MUNICIPALITIES).toHaveLength(1741 - 20 + 171 + 6);
    expect(new Set(JAPAN_MUNICIPALITIES.map((m) => m.municipalityCode)).size).toBe(1898);
  });

  it('covers all 47 prefectures and joins ward names to their city', () => {
    const codes = new Set(JAPAN_MUNICIPALITIES.map((m) => m.prefectureCode));
    expect([...codes]).toEqual(JAPAN_PREFECTURES.map((p) => p.code));
    expect(getJapanMunicipality('27127')).toMatchObject({
      names: { ja: '大阪市北区' },
      designatedCityJa: '大阪市',
    });
    expect(getJapanMunicipality('01101')?.names.ja).toBe('札幌市中央区');
  });
});

describe('municipality of a station', () => {
  it.each(STATION_SAMPLES)('$nameJa ($operatorJa) → $municipality', (sample) => {
    const found = JAPAN_STATIONS.filter(
      (s) =>
        s.nameJa === sample.nameJa &&
        s.operatorNameJa === sample.operatorJa &&
        fullName(s.municipalityCode) === sample.municipality,
    );
    expect(found).toHaveLength(1);
  });

  it('is null exactly for the listed stations', () => {
    const missing = JAPAN_STATIONS.filter((s) => s.municipalityCode === null);
    expect(missing.map((s) => s.stationCodes[0]).sort()).toEqual(
      UNRESOLVED_STATION_MUNICIPALITIES.map((u) => u.stationCode).sort(),
    );
    expect(missing).toHaveLength(223);
    for (const { candidates, reason, stationCode } of UNRESOLVED_STATION_MUNICIPALITIES) {
      expect(candidates.length, stationCode).toBeGreaterThanOrEqual(reason === 'border' ? 2 : 1);
    }
    // 大井競馬場前 stands over the canal, one metre outside 品川区.
    expect(UNRESOLVED_STATION_MUNICIPALITIES.filter((u) => u.reason === 'outside')).toHaveLength(1);
  });

  it('agrees with the Kanto prefecture table wherever both decide', () => {
    const both = Object.entries(KANTO_STATION_PREFECTURES)
      .map(([id, code]) => [id, code, getJapanStation(id)?.prefectureCode ?? null] as const)
      .filter(([, before, now]) => before !== null && now !== null);
    expect(both.length).toBeGreaterThan(470);
    expect(both.filter(([, before, now]) => before !== now)).toEqual([]);
  });

  it('differs from the Kansai census assignment only for four stations beside a border', () => {
    const both = [...kansaiStationMunicipalityCodes]
      .map(([id, code]) => [id, code, getJapanStation(id)?.municipalityCode ?? null] as const)
      .filter(([, before, now]) => before !== null && now !== null);
    expect(both.length).toBeGreaterThan(750);
    // Another edition of the borders (2020 census) and of the station points (N02-24).
    expect(both.filter(([, before, now]) => before !== now)).toEqual([
      ['sk:station:kansai:jr-west-ksj-006178', '26107', '26208'],
      ['sk:station:kansai:jr-west-ksj-006624', '28217', '28207'],
      ['sk:station:kansai:osaka-metro-ksj-007306', '27109', '27128'],
      ['sk:station:kansai:osaka-metro-tennoji', '27119', '27109'],
    ]);
  });
});
