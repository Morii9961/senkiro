/**
 * `@senkiro/data-japan/stations` — every station of KSJ N02-25, one per operator and N02 station
 * group. Stations of the Kansai and Kanto catalogues keep their published IDs, so ride records
 * stay attached; the others use `sk:station:jp:ksj-<lowest station code>`. Load it on demand.
 */
import { NATIONAL_STATION_STATS, STATION_ROWS } from './generated/national-stations.ts';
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
}

export const JAPAN_STATIONS: readonly JapanStation[] = parseTable(STATION_ROWS).map(
  ([id = '', nameJa = '', operator, lon, lat, codes, groups, lines]) => {
    const stationCodes = list(codes);
    const owner = JAPAN_OPERATORS[Number(operator)];
    if (owner === undefined) {
      throw new Error(`${nameJa} ${codes}: unknown operator row ${operator}`);
    }
    return {
      id: id === '' ? `sk:station:jp:ksj-${stationCodes[0]}` : id,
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
