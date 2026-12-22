/** N02-25 station and line inputs with the published catalogues whose IDs must be kept. */
import type { TrackGraph } from '@senkiro/contracts';
import { kansaiTrackGraph } from '@senkiro/data-kansai';
import { kantoTrackGraph } from '@senkiro/data-kansai/kanto-preview';
import {
  type KsjNationalRailSection,
  type KsjNationalStationFeature,
  readKsjNationalRailSections,
  readKsjNationalStations,
} from '../../../data-pipeline/src/ksj-national-reader.ts';
import {
  buildNationalStations,
  ksjLineKey,
  type NationalStationBuild,
  type PriorStation,
  type ReviewedPriorMatch,
} from '../../../data-pipeline/src/ksj-national-stations.ts';
import { verifiedArchive } from './archives.ts';

const CATALOGS: readonly (readonly [string, TrackGraph])[] = [
  ['kansai', kansaiTrackGraph],
  ['kanto', kantoTrackGraph],
];

/** Matches checked by hand on 2026-12-22 against the N02-25 records and the prior catalogues. */
const REVIEWED_MATCHES: readonly ReviewedPriorMatch[] = [
  {
    id: 'sk:station:kansai:osaka-metro-namba',
    failingChecks: ['name'],
    reason:
      'Same three station codes, operator and platforms. N02 writes the name 難波; the catalogue uses the operator spelling なんば.',
  },
  {
    id: 'sk:station:kanto:toei-oedo-shinjuku',
    failingChecks: ['name'],
    stationCodes: ['003715'],
    reason:
      'Both Toei stations at 新宿 list codes 003708 and 003715. N02 gives 003715 to 12号線大江戸線, the only line of this station.',
  },
  {
    id: 'sk:station:kanto:keio-new-line-shinjuku',
    failingChecks: ['name', 'operator'],
    stationCodes: ['003708'],
    reason:
      'Both Toei stations at 新宿 list codes 003708 and 003715. N02 gives 003708 to 10号線新宿線, the only line of this station. N02 names 東京都 as operator; the catalogue names Keio, which runs the shared station.',
  },
];

/** N02-25 records whose attributes contradict the rest of the same file. */
export const N02_25_CORRECTIONS = [
  {
    kind: 'swapped-line-and-operator',
    source: { lineName: 'えちぜん鉄道', operatorName: '三国芦原線' },
    used: { lineName: '三国芦原線', operatorName: 'えちぜん鉄道' },
    reason:
      'Rail sections with 路線名 and 運営会社 exchanged; the same line appears the right way round in the other sections and in every station record.',
  },
] as const;

function correct<T extends KsjNationalRailSection | KsjNationalStationFeature>(record: T): T {
  const fix = N02_25_CORRECTIONS.find(
    ({ source }) =>
      source.lineName === record.lineName && source.operatorName === record.operatorName,
  );
  return fix === undefined ? record : { ...record, ...fix.used };
}

function priorStations(): PriorStation[] {
  return CATALOGS.flatMap(([catalog, graph]) => {
    const operators = new Map(graph.operators.map((item) => [item.id, item.externalIds.ksj]));
    return graph.stations.map((station): PriorStation => {
      const operatorName = operators.get(station.operatorId);
      if (operatorName === undefined || station.names.ja === null) {
        throw new Error(`${station.id}: no KSJ operator or Japanese name`);
      }
      return {
        id: station.id,
        catalog,
        nameJa: station.names.ja,
        operatorName,
        stationCodes: station.externalIds.ksj?.split(',').filter(Boolean) ?? [],
        coordinates: station.coordinates,
      };
    });
  });
}

/** KSJ operator name → published operator ID. */
function priorOperatorIds(): Map<string, string> {
  const ids = new Map<string, string>();
  for (const [, graph] of CATALOGS) {
    for (const { id, externalIds } of graph.operators) {
      const name = externalIds.ksj;
      if (name === undefined) {
        continue;
      }
      if ((ids.get(name) ?? id) !== id) {
        throw new Error(`Operator ${name} has two IDs: ${ids.get(name)} and ${id}`);
      }
      ids.set(name, id);
    }
  }
  return ids;
}

/** `operator::line` → IDs of the catalogue lines drawn from it (one KSJ line may give several). */
function relatedLineIds(): Map<string, string[]> {
  const related = new Map<string, string[]>();
  for (const [, graph] of CATALOGS) {
    const operators = new Map(graph.operators.map((item) => [item.id, item.externalIds.ksj]));
    for (const line of graph.lines) {
      const ksj = line.externalIds.ksj;
      if (ksj === undefined) {
        continue;
      }
      const key = ksj.includes('::') ? ksj : ksjLineKey(operators.get(line.operatorId) ?? '', ksj);
      related.set(key, [...(related.get(key) ?? []), line.id].sort());
    }
  }
  return related;
}

export interface NationalRailInputs {
  readonly stationFeatures: readonly KsjNationalStationFeature[];
  readonly sections: readonly KsjNationalRailSection[];
  readonly build: NationalStationBuild;
  readonly priorOperatorIds: ReadonlyMap<string, string>;
  readonly relatedLineIds: ReadonlyMap<string, readonly string[]>;
}

export function loadNationalRailInputs(): NationalRailInputs {
  const file = verifiedArchive('n02/N02-25_GML.zip');
  const stationFeatures = readKsjNationalStations(file).features.map(correct);
  const sections = readKsjNationalRailSections(file).sections.map(correct);
  return {
    stationFeatures,
    sections,
    build: buildNationalStations(stationFeatures, priorStations(), REVIEWED_MATCHES),
    priorOperatorIds: priorOperatorIds(),
    relatedLineIds: relatedLineIds(),
  };
}
