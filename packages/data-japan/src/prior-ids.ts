/**
 * `@senkiro/data-japan/prior-ids` — how each Kansai and Kanto station was found in N02-25, for
 * audits and tests. The app does not need it: matched stations carry the same ID in both.
 */
import { NAMESAKE_ROWS, PRIOR_STATION_ROWS } from './generated/prior-station-ids.ts';
import { list, parseTable } from './table.ts';

export { N02_25_CORRECTIONS } from './generated/prior-station-ids.ts';

export type PriorStationStatus = 'matched' | 'matched-reviewed' | 'unmatched';

export interface PriorStationRecord {
  readonly id: string;
  readonly catalog: string;
  readonly status: PriorStationStatus;
  readonly stationCodes: readonly string[];
  readonly priorNameJa: string;
  readonly sourceNameJa: string | null;
  /** Prior coordinates to the nearest platform vertex. */
  readonly distanceMeters: number | null;
  readonly failingChecks: readonly string[];
  /** Why a person accepted a match with failing checks. */
  readonly reason: string | null;
}

export const PRIOR_STATION_RECORDS: readonly PriorStationRecord[] = parseTable(
  PRIOR_STATION_ROWS,
).map(([id = '', catalog = '', status, codes, prior = '', source, metres, failing, reason]) => ({
  id,
  catalog,
  status: status as PriorStationStatus,
  stationCodes: list(codes),
  priorNameJa: prior,
  sourceNameJa: source || null,
  distanceMeters: metres === undefined || metres === '' ? null : Number(metres),
  failingChecks: list(failing),
  reason: reason || null,
}));

/** Prior stations with no safe match in N02-25. Their IDs are not in the national catalogue. */
export const UNMATCHED_PRIOR_STATIONS: readonly PriorStationRecord[] = PRIOR_STATION_RECORDS.filter(
  (record) => record.status === 'unmatched',
);

export interface StationNamesake {
  readonly nationalId: string;
  readonly priorId: string;
  readonly nameJa: string;
  readonly meters: number;
}

/**
 * Stations with a new ID within 2 km of a kept one of the same operator and name. N02 lists them
 * in another station group; they are kept apart, not merged by guess.
 */
export const STATION_NAMESAKES: readonly StationNamesake[] = parseTable(NAMESAKE_ROWS).map(
  ([nationalId = '', priorId = '', nameJa = '', meters]) => ({
    nationalId,
    priorId,
    nameJa,
    meters: Number(meters),
  }),
);
