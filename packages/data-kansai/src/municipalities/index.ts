import {
  type Municipality,
  makeLocalizedNames,
  type Provenance,
  type SkId,
  type SourceRecord,
  type StationMunicipalityEvidence,
} from '@senkiro/contracts';
import { KANSAI_SOURCES } from '../kansai/catalog.ts';
import { namesByCode } from './generated/catalog.ts';
import { stationCodes, unresolvedStations } from './generated/stations.ts';

export type { UnresolvedStationMunicipality } from './types.ts';

export const KANSAI_MUNICIPALITY_VERSION = 'estat-a002005212020-v1';
export const KANSAI_MUNICIPALITY_DATE = '2020-10-01';

const censusSource: SourceRecord = {
  id: 'sk:source:jp:estat-census-small-areas-2020',
  title: '令和２年国勢調査 町丁・字等境界データ',
  publisher: '総務省統計局 / 政府統計の総合窓口（e-Stat）',
  url: 'https://www.e-stat.go.jp/help/data-definition-information/download',
  retrievedAt: '2026-12-03',
  sourceDate: KANSAI_MUNICIPALITY_DATE,
  license: 'e-Stat terms of use (CC BY 4.0 compatible)',
  licenseUrl: 'https://www.e-stat.go.jp/terms-of-use',
  commercialUse: 'conditional',
  redistribution: 'conditional',
  shareAlike: false,
  attributionText: '総務省「令和２年国勢調査 町丁・字等境界データ」（e-Stat）を加工して作成',
  notes:
    'Dissolved census areas by five-digit municipality code, transformed to WGS 84 and simplified for display. Statistical boundaries may differ from legal boundaries.',
};

const statBureauChangeSource: SourceRecord = {
  id: 'sk:source:jp:stat-census-2025-municipality-changes',
  title: '市区町村の変更情報一覧及び境界変更による組替人口の増減一覧（令和7年国勢調査）',
  publisher: '総務省統計局',
  url: 'https://www.stat.go.jp/data/kokusei/2025/kekka/zuhyou/ap_munis_2025.xlsx',
  retrievedAt: '2026-12-03',
  sourceDate: '2022-08-20',
  license: 'Official statistics publication; facts only',
  licenseUrl: 'https://www.stat.go.jp/rijou.html',
  commercialUse: 'conditional',
  redistribution: 'conditional',
  shareAlike: false,
  attributionText:
    '総務省統計局「市区町村の変更情報一覧及び境界変更による組替人口の増減一覧」（京都府行・2022-08-20 境界変更）',
  notes:
    'Primary Statistics Bureau table (Kyoto Prefecture rows) recording the 2022-08-20 ward boundary change between Minami-ku (26107) and Fushimi-ku (26109).',
};

const kyotoChangeSource: SourceRecord = {
  id: 'sk:source:kyoto:municipal-boundary-history',
  title: '京都市・行政区の区域',
  publisher: '京都市',
  url: 'https://www2.city.kyoto.lg.jp/sogo/toukei/Publish/YearBook/Data/chap02/02.pdf',
  retrievedAt: '2026-12-03',
  sourceDate: null,
  license: 'Official publication; facts only',
  licenseUrl: null,
  commercialUse: 'conditional',
  redistribution: 'no',
  shareAlike: false,
  attributionText: '京都市統計書 行政区の区域（変更日を参照）',
  notes:
    'The ward boundary change on 2022-08-20 ends use of the 2020 polygons for Minami and Fushimi.',
};

export const KANSAI_MUNICIPALITY_SOURCES: readonly SourceRecord[] = [
  censusSource,
  statBureauChangeSource,
  kyotoChangeSource,
  ...KANSAI_SOURCES.filter(
    ({ id }) =>
      id === 'sk:source:jp:mlit-ksj-n02-24' || id === 'sk:source:kansai:manual-verified-ref',
  ),
];

const kyotoChangedWards = new Set(['26107', '26109']);

const provenance: Provenance = {
  sourceIds: [censusSource.id],
  dataNature: 'derived',
  lastVerifiedAt: censusSource.retrievedAt,
  note: 'Census-area polygons dissolved by municipality code.',
};

export const kansaiMunicipalities: ReadonlyMap<string, Municipality> = new Map(
  Object.entries(namesByCode).map(([municipalityCode, ja]) => {
    const boundaryChanged = kyotoChangedWards.has(municipalityCode);
    return [
      municipalityCode,
      {
        municipalityCode,
        prefectureCode: municipalityCode.slice(0, 2),
        names: makeLocalizedNames({ ja }),
        provenance: boundaryChanged
          ? {
              ...provenance,
              sourceIds: [censusSource.id, statBureauChangeSource.id, kyotoChangeSource.id],
            }
          : provenance,
        validFrom: KANSAI_MUNICIPALITY_DATE,
        validTo: boundaryChanged ? '2022-08-20' : null,
      },
    ];
  }),
);

/** Full 878-station index for this track catalog, including explicit nulls. */
export const kansaiStationMunicipalityCodes = stationCodes;
export const unresolvedKansaiStationMunicipalities = unresolvedStations;

/** Separate supplement for this version, with precedence over the baseline null station field. */
export function getKansaiStationMunicipality(
  stationId: SkId<'station'>,
  date: string,
  version: string,
): Municipality | null {
  const day = new Date(date);
  if (
    version !== KANSAI_MUNICIPALITY_VERSION ||
    !Number.isFinite(day.getTime()) ||
    day.toISOString().slice(0, 10) !== date
  ) {
    return null;
  }
  const code = stationCodes.get(stationId);
  const entry = code === null || code === undefined ? undefined : kansaiMunicipalities.get(code);
  if (!entry || date < entry.validFrom || (entry.validTo !== null && date >= entry.validTo)) {
    return null;
  }
  return entry;
}

export function getKansaiStationMunicipalityEvidence(
  stationId: SkId<'station'>,
  date: string,
  version: string,
): StationMunicipalityEvidence | null {
  const entry = getKansaiStationMunicipality(stationId, date, version);
  if (!entry) {
    return null;
  }
  const { municipalityCode, names, prefectureCode } = entry;
  return { stationId, municipalityCode, names, prefectureCode };
}

/** Load the display geometry only for a map feature that needs it. */
export async function loadKansaiMunicipalityBoundaries() {
  return (await import('./generated/boundaries.ts')).boundaries;
}
