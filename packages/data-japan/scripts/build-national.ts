/**
 * Builds the national catalogues of P4-S1 from the checked KSJ archives. Every step can run on
 * its own; `artifacts/japan-national` holds the slow municipality results between runs.
 *
 * Run: `pnpm --filter @senkiro/data-japan run national:build [step…]` (all steps by default).
 */
import { log, tableLiteral, writeGenerated } from './lib/archives.ts';
import {
  buildRailCatalogue,
  lineText,
  newIdNamesakes,
  operatorText,
  stationText,
} from './lib/rail-catalogue.ts';
import { loadNationalRailInputs, N02_25_CORRECTIONS } from './lib/station-inputs.ts';

function buildStations(): void {
  const inputs = loadNationalRailInputs();
  const rail = buildRailCatalogue(inputs);
  const { stations, priorMatches, groupCount } = inputs.build;
  const namesakes = newIdNamesakes(inputs);
  const stats = {
    stations: stations.length,
    stationGroups: groupCount,
    sourceFeatures: inputs.stationFeatures.length,
    stationCodes: new Set(inputs.stationFeatures.map((f) => f.stationCode)).size,
    operators: rail.operators.length,
    lines: rail.lines.length,
    priorStations: priorMatches.length,
    priorMatched: priorMatches.filter((m) => m.status === 'matched').length,
    priorMatchedReviewed: priorMatches.filter((m) => m.status === 'matched-reviewed').length,
    priorUnmatched: priorMatches.filter((m) => m.status === 'unmatched').length,
  };
  const bytes = [
    writeGenerated(
      'national-rail.ts',
      `/** id, name */
export const OPERATOR_ROWS = ${tableLiteral(rail.operators.map(operatorText))};

/** id, name, operator row, operator types, railway types, related catalogue lines */
export const LINE_ROWS = ${tableLiteral(rail.lines.map(lineText))};
`,
    ),
    writeGenerated(
      'national-stations.ts',
      `export const NATIONAL_STATION_STATS = ${JSON.stringify(stats, null, 2)} as const;

/** id (empty: from the lowest code), name, operator row, lon, lat, codes, groups, line rows */
export const STATION_ROWS = ${tableLiteral(stations.map((s) => stationText(s, rail)))};
`,
    ),
    writeGenerated(
      'prior-station-ids.ts',
      `/** prior id, catalogue, status, codes, prior name, N02 name, metres, failing checks, reason */
export const PRIOR_STATION_ROWS = ${tableLiteral(
        priorMatches.map((m) =>
          [
            m.priorId,
            m.catalog,
            m.status,
            m.stationCodes.join(','),
            m.priorNameJa,
            m.sourceNameJa ?? '',
            m.distanceMeters ?? '',
            m.failingChecks.join(','),
            m.reason ?? '',
          ].join('\t'),
        ),
      )};

/** national id, prior id, name, metres: same operator and name, another N02 station group */
export const NAMESAKE_ROWS = ${tableLiteral(
        namesakes.map((n) => [n.nationalId, n.priorId, n.nameJa, n.meters].join('\t')),
      )};

export const N02_25_CORRECTIONS = ${JSON.stringify(N02_25_CORRECTIONS, null, 2)} as const;
`,
    ),
  ];
  log(`[national] stations: ${JSON.stringify(stats)}; ${namesakes.length} namesakes; ${bytes} B`);
}

const STEPS: Readonly<Record<string, () => void | Promise<void>>> = {
  stations: buildStations,
};

const requested = process.argv.slice(2);
for (const step of requested.length > 0 ? requested : Object.keys(STEPS)) {
  const run = STEPS[step];
  if (run === undefined) {
    throw new Error(`Unknown step ${step}; use ${Object.keys(STEPS).join(', ')}`);
  }
  const started = Date.now();
  await run();
  log(`[national] ${step} done in ${((Date.now() - started) / 1000).toFixed(1)} s`);
}
