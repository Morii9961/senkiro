/** Operator, line and station rows of the national catalogue, in a fixed order. */
import { createHash } from 'node:crypto';
import { haversineMeters, normalizeStationNameJa } from '@senkiro/domain-core';
import {
  ksjLineKey,
  type NationalStation,
  nationalStationId,
} from '../../../data-pipeline/src/ksj-national-stations.ts';
import type { NationalRailInputs } from './station-inputs.ts';

const compare = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);
const sorted = (values: Iterable<string>): string[] => [...new Set(values)].sort(compare);

/** Slug from the source's own key, so an ID changes only when the source renames the thing. */
export const keySlug = (key: string): string =>
  `ksj-${createHash('sha256').update(key).digest('hex').slice(0, 10)}`;

export interface OperatorRow {
  readonly id: string;
  readonly nameJa: string;
}

export interface LineRow {
  readonly id: string;
  readonly key: string;
  readonly nameJa: string;
  readonly operator: number;
  readonly operatorTypes: readonly string[];
  readonly railwayTypes: readonly string[];
  /** Published catalogue lines drawn from this N02 line. */
  readonly relatedLineIds: readonly string[];
}

export interface RailCatalogue {
  readonly operators: readonly OperatorRow[];
  readonly lines: readonly LineRow[];
  readonly lineIndex: ReadonlyMap<string, number>;
}

function assertUnique(ids: readonly string[], what: string): void {
  if (new Set(ids).size !== ids.length) {
    throw new Error(`Two ${what} share an ID`);
  }
}

export function buildRailCatalogue(inputs: NationalRailInputs): RailCatalogue {
  const records = [...inputs.sections, ...inputs.stationFeatures];
  const operators = sorted(records.map((r) => r.operatorName)).map((nameJa) => ({
    id: inputs.priorOperatorIds.get(nameJa) ?? `sk:operator:jp:${keySlug(nameJa)}`,
    nameJa,
  }));
  const operatorIndex = new Map(operators.map((item, i) => [item.nameJa, i]));
  const byKey = new Map<string, typeof records>();
  for (const record of records) {
    const key = ksjLineKey(record.operatorName, record.lineName);
    const list = byKey.get(key);
    if (list === undefined) {
      byKey.set(key, [record]);
    } else {
      list.push(record);
    }
  }
  const lines = sorted(byKey.keys()).map((key): LineRow => {
    const list = byKey.get(key) as typeof records;
    const first = list[0] as (typeof records)[number];
    return {
      id: `sk:line:jp:${keySlug(key)}`,
      key,
      nameJa: first.lineName,
      operator: operatorIndex.get(first.operatorName) as number,
      operatorTypes: sorted(list.map((r) => r.operatorType)),
      railwayTypes: sorted(list.map((r) => r.railwayType)),
      relatedLineIds: inputs.relatedLineIds.get(key) ?? [],
    };
  });
  assertUnique(
    operators.map((item) => item.id),
    'operators',
  );
  assertUnique(
    lines.map((item) => item.id),
    'lines',
  );
  return { operators, lines, lineIndex: new Map(lines.map((line, i) => [line.key, i])) };
}

export function operatorText(row: OperatorRow): string {
  return [row.id, row.nameJa].join('\t');
}

export function lineText(row: LineRow): string {
  return [
    row.id,
    row.nameJa,
    row.operator,
    row.operatorTypes.join(','),
    row.railwayTypes.join(','),
    row.relatedLineIds.join(','),
  ].join('\t');
}

/** The ID column is empty when it follows from the station codes. */
export function stationText(station: NationalStation, rail: RailCatalogue): string {
  const operator = rail.operators.findIndex((item) => item.nameJa === station.operatorName);
  return [
    station.id === nationalStationId(station.stationCodes) ? '' : station.id,
    station.nameJa,
    operator,
    ...station.coordinates,
    station.stationCodes.join(','),
    station.groupCodes.join(','),
    station.lineKeys.map((key) => rail.lineIndex.get(key)).join(','),
  ].join('\t');
}

export interface NamesakeRow {
  readonly nationalId: string;
  readonly priorId: string;
  readonly nameJa: string;
  readonly meters: number;
}

/** How far to look for a namesake that got its own ID next to a station with a kept ID. */
export const NAMESAKE_METERS = 2000;

/**
 * Stations with a new ID that share operator and name with a station whose ID was kept nearby.
 * N02 puts them in another station group, so they stay separate and are listed for review.
 */
export function newIdNamesakes(inputs: NationalRailInputs): NamesakeRow[] {
  const kept = new Set(
    inputs.build.priorMatches.filter((m) => m.status !== 'unmatched').map((m) => m.priorId),
  );
  const keyOf = (s: NationalStation) => `${s.operatorName}|${normalizeStationNameJa(s.nameJa)}`;
  const keptByName = new Map<string, NationalStation[]>();
  for (const station of inputs.build.stations.filter((s) => kept.has(s.id))) {
    keptByName.set(keyOf(station), [...(keptByName.get(keyOf(station)) ?? []), station]);
  }
  return inputs.build.stations
    .filter((s) => !kept.has(s.id))
    .flatMap((station) =>
      (keptByName.get(keyOf(station)) ?? []).map((other) => ({
        nationalId: station.id,
        priorId: other.id,
        nameJa: station.nameJa,
        meters: Math.round(haversineMeters([...station.coordinates], [...other.coordinates])),
      })),
    )
    .filter((row) => row.meters <= NAMESAKE_METERS);
}
