/** What is known about the four timetable packs before one is downloaded. */
import type { AppRegion } from '@senkiro/contracts';
import { TIMETABLE_CATALOG_DATA } from './catalog.generated.ts';

export type TimetableOperator = 'toei' | 'kobe' | 'nagoya' | 'fukuoka';

export interface TimetablePackIndex {
  schemaVersion: number;
  packId: string;
  kind: string;
  version: string;
  files: { path: string; bytes: number; sha256: string; mediaType: string }[];
  attributions: { text: string; url: string; license: string }[];
  builtFrom: { commit: string; command: string };
}

export interface TimetableCatalogEntry {
  index: TimetablePackIndex;
  source: {
    publisher: string;
    title: string;
    url: string;
    license: string;
    licenseUrl: string;
    /** The day the timetable was compared with the operator's current one. */
    retrievedAt: string;
    attributionText: string;
  };
  /** Station ID → name as the operator spells it. */
  stations: Record<string, string>;
  /** Stations of a line in running order. */
  lines: { name: string; stationIds: string[] }[];
}

export type TimetableCatalog = Record<TimetableOperator, TimetableCatalogEntry>;

export const TIMETABLE_CATALOG = TIMETABLE_CATALOG_DATA;

/** Whose trains the Route page can look up in each region. */
export const ROUTE_TIMETABLE: Readonly<Record<AppRegion, TimetableOperator>> = {
  kansai: 'kobe',
  kanto: 'toei',
};

/** Operators whose stations are on no Atlas map, so their timetable is the whole entry. */
export const STATION_TIMETABLES = ['fukuoka', 'nagoya'] as const;

export function stationTimetableOperator(stationId: string): TimetableOperator | null {
  return (
    STATION_TIMETABLES.find((id) => TIMETABLE_CATALOG[id].stations[stationId] !== undefined) ?? null
  );
}
