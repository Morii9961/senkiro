/**
 * `@senkiro/data-japan/stations` — every station of KSJ N02-25, one per operator and N02 station
 * group. Stations of the Kansai and Kanto catalogues keep their published IDs, so ride records
 * stay attached; the others use `sk:station:jp:ksj-<lowest station code>`. Load it on demand.
 */
import { NATIONAL_STATION_STATS, STATION_ROWS } from './generated/national-stations.ts';
import {
  STATION_MUNICIPALITY_ROWS,
  UNRESOLVED_STATION_ROWS,
} from './generated/station-municipalities.ts';
import { JAPAN_LINES, JAPAN_OPERATORS } from './lines.ts';
import { list, parseTable } from './table.ts';

export { NATIONAL_STATION_STATS };

export interface JapanStation {
  readonly id: string;
  /** As N02 spells it. */
  readonly nameJa: string;
  readonly operatorId: string;
  readonly operatorNameJa: string;
  /** `[lon, lat]` of a platform midpoint. */
  readonly coordinates: readonly [number, number];
  /** N02_005c, one per line. */
  readonly stationCodes: readonly string[];
  /** N02_005g: stations with the same name within 300 m share one, whatever the operator. */
  readonly groupCodes: readonly string[];
  readonly lineIds: readonly string[];
  /**
   * 市区町村 (ward in a designated city) of {@link coordinates} by N03-2026, or `null` when
   * another one lies within 50 m; see {@link UNRESOLVED_STATION_MUNICIPALITIES}.
   */
  readonly municipalityCode: string | null;
  /** Also known near a municipal border when both sides are in one prefecture. */
  readonly prefectureCode: string | null;
}

export interface MunicipalityCandidate {
  readonly municipalityCode: string;
  readonly inside: boolean;
  readonly metersToBorder: number;
}

export interface UnresolvedStationMunicipality {
  /** Lowest N02 station code of the station. */
  readonly stationCode: string;
  readonly reason: 'border' | 'outside' | 'unowned-land';
  readonly candidates: readonly MunicipalityCandidate[];
}

export const UNRESOLVED_STATION_MUNICIPALITIES: readonly UnresolvedStationMunicipality[] =
  parseTable(UNRESOLVED_STATION_ROWS).map(([stationCode = '', reason, candidates]) => ({
    stationCode,
    reason: reason as UnresolvedStationMunicipality['reason'],
    candidates: list(candidates).map((item) => {
      const [municipalityCode = '', side, meters] = item.split(':');
      return { municipalityCode, inside: side === 'i', metersToBorder: Number(meters) };
    }),
  }));

const assigned = new Map(
  parseTable(STATION_MUNICIPALITY_ROWS).map(([code, municipality]) => [code, municipality]),
);
const commonPrefecture = new Map(
  UNRESOLVED_STATION_MUNICIPALITIES.map(({ stationCode, candidates }) => {
    const codes = new Set(candidates.map((c) => c.municipalityCode.slice(0, 2)));
    return [stationCode, codes.size === 1 ? [...codes][0] : undefined];
  }),
);

export const JAPAN_STATIONS: readonly JapanStation[] = parseTable(STATION_ROWS).map(
  ([id = '', nameJa = '', operator, lon, lat, codes, groups, lines]) => {
    const stationCodes = list(codes);
    const owner = JAPAN_OPERATORS[Number(operator)];
    if (owner === undefined) {
      throw new Error(`${nameJa} ${codes}: unknown operator row ${operator}`);
    }
    const lowest = stationCodes[0] ?? '';
    const municipalityCode = assigned.get(lowest) ?? null;
    return {
      id: id === '' ? `sk:station:jp:ksj-${lowest}` : id,
      nameJa,
      operatorId: owner.id,
      operatorNameJa: owner.nameJa,
      coordinates: [Number(lon), Number(lat)],
      stationCodes,
      groupCodes: list(groups),
      lineIds: list(lines).map((index) => {
        const line = JAPAN_LINES[Number(index)];
        if (line === undefined) {
          throw new Error(`${nameJa} ${codes}: unknown line row ${index}`);
        }
        return line.id;
      }),
      municipalityCode,
      prefectureCode: municipalityCode?.slice(0, 2) ?? commonPrefecture.get(lowest) ?? null,
    };
  },
);

const byId = new Map(JAPAN_STATIONS.map((station) => [station.id, station]));
const byCode = new Map(
  JAPAN_STATIONS.flatMap((station) => station.stationCodes.map((code) => [code, station])),
);

export function getJapanStation(id: string): JapanStation | undefined {
  return byId.get(id);
}

/** Station of an N02-25 station code (N02_005c). */
export function getJapanStationByCode(code: string): JapanStation | undefined {
  return byCode.get(code);
}
