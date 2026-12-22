/**
 * `@senkiro/data-japan/municipalities` — every 市区町村 of KSJ N03-2026, with the wards of the
 * designated cities in place of the cities. Borders are in the tile pack, not here. Kansai ride
 * evidence keeps using the e-Stat 2020 catalogue of `@senkiro/data-kansai/municipalities`.
 */
import { type Municipality, makeLocalizedNames, type Provenance } from '@senkiro/contracts';
import {
  MUNICIPALITY_ROWS,
  NATIONAL_MUNICIPALITY_STATS,
} from './generated/national-municipalities.ts';
import { parseTable } from './table.ts';

export { NATIONAL_MUNICIPALITY_STATS };

export interface JapanMunicipality extends Municipality {
  /** City of a ward, e.g. 大阪市 for 大阪市北区. */
  readonly designatedCityJa: string | null;
  /** 郡 of a town or village. */
  readonly districtJa: string | null;
  /** Hokkaido 振興局. */
  readonly subprefectureJa: string | null;
  /** A point inside the largest part, for a map label. */
  readonly labelPoint: readonly [number, number];
}

const provenance: Provenance = {
  sourceIds: ['sk:source:jp:mlit-ksj-n03-2026'],
  dataNature: 'official',
  lastVerifiedAt: '2026-12-22',
};

export const JAPAN_MUNICIPALITIES: readonly JapanMunicipality[] = parseTable(MUNICIPALITY_ROWS).map(
  ([code = '', name = '', ward, district, subprefecture, lon, lat]) => ({
    municipalityCode: code,
    prefectureCode: code.slice(0, 2),
    names: makeLocalizedNames({ ja: `${name}${ward ?? ''}` }),
    provenance,
    validFrom: '2026-01-01',
    validTo: null,
    designatedCityJa: ward ? name : null,
    districtJa: district || null,
    subprefectureJa: subprefecture || null,
    labelPoint: [Number(lon), Number(lat)],
  }),
);

const byCode = new Map(JAPAN_MUNICIPALITIES.map((item) => [item.municipalityCode, item]));

export function getJapanMunicipality(code: string): JapanMunicipality | undefined {
  return byCode.get(code);
}
