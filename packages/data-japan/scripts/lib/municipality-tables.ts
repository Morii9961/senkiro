/** Generated tables of the municipality catalogue and of the stations assigned to it. */
import type { NationalStation } from '../../../data-pipeline/src/ksj-national-stations.ts';
import { tableLiteral, writeGenerated } from './archives.ts';
import type { MunicipalityData } from './municipality-step.ts';

export function writeMunicipalityTables(
  data: MunicipalityData,
  stations: readonly NationalStation[],
): Record<string, number> {
  const byId = new Map(stations.map((s) => [s.id, s]));
  const unresolved = data.stations.filter((s) => s.code === null);
  const count = (reason: string) => unresolved.filter((s) => s.reason === reason).length;
  const wards = data.municipalities.filter((m) => m.wardNameJa !== null);
  const stats = {
    municipalities: data.municipalities.length,
    wards: wards.length,
    designatedCities: new Set(wards.map((m) => `${m.prefectureNameJa}${m.nameJa}`)).size,
    unownedLandCodes: data.unowned.length,
    stations: data.stations.length,
    stationsAssigned: data.stations.length - unresolved.length,
    stationsNearBorder: count('border'),
    stationsOutside: count('outside'),
    stationsOnUnownedLand: count('unowned-land'),
  };
  const statsText = Object.entries(stats)
    .map(([key, value]) => `  ${key}: ${value},\n`)
    .join('');
  writeGenerated(
    'national-municipalities.ts',
    `export const NATIONAL_MUNICIPALITY_STATS = {\n${statsText}} as const;

/** code, 市区町村 name, ward, 郡, 振興局, label lon, label lat */
export const MUNICIPALITY_ROWS = ${tableLiteral(
      data.municipalities.map((m) =>
        [
          m.code,
          m.nameJa,
          m.wardNameJa ?? '',
          m.districtNameJa ?? '',
          m.subprefectureNameJa ?? '',
          ...m.labelPoint,
        ].join('\t'),
      ),
    )};
`,
  );
  const codeOf = (id: string): string => byId.get(id)?.stationCodes[0] ?? '';
  writeGenerated(
    'station-municipalities.ts',
    `/** lowest station code, municipality code */
export const STATION_MUNICIPALITY_ROWS = ${tableLiteral(
      data.stations
        .filter((s) => s.code !== null)
        .map((s) => [codeOf(s.stationId), s.code].join('\t')),
    )};

/** lowest station code, reason, candidates as code:i(nside)|n(ear):metres to the border */
export const UNRESOLVED_STATION_ROWS = ${tableLiteral(
      unresolved.map((s) =>
        [
          codeOf(s.stationId),
          s.reason,
          s.candidates.map((c) => `${c.code}:${c.inside ? 'i' : 'n'}:${c.meters}`).join(','),
        ].join('\t'),
      ),
    )};
`,
  );
  return stats;
}
