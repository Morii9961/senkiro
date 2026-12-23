import type {
  LocalizedNames,
  LonLat,
  Operator,
  PlatformTrack,
  RailLine,
  Station,
} from '@senkiro/contracts';
import {
  complexId,
  entity,
  ksjSource,
  lineId,
  operatorId,
  type ShinagawaOperator,
  stationId,
  wardOrCity,
} from './sources.ts';

export function operator(
  owner: ShinagawaOperator,
  label: LocalizedNames,
  category: Operator['category'],
  brandColor: string,
  sourceId: string,
): Operator {
  return {
    ...entity(operatorId(owner), label, [sourceId]),
    category,
    brandColor,
    coverageStatus: 'partial',
    coverageNotes: 'Shinagawa Station only.',
  };
}

export function line(
  slug: string,
  owner: ShinagawaOperator,
  label: LocalizedNames,
  color: string,
  stationCodePrefix: string | null,
  lineClass: RailLine['lineClass'],
  sourceId: string,
): RailLine {
  return {
    ...entity(lineId(slug), label, [sourceId]),
    operatorId: operatorId(owner),
    color,
    stationCodePrefix,
    lineClass,
    stationIds: [stationId(owner)],
    coverageStatus: 'partial',
  };
}

export function station(
  owner: ShinagawaOperator,
  label: LocalizedNames,
  ksj: string,
  coordinates: LonLat,
  stationCode: string | null,
  lines: readonly RailLine[],
  sourceIds: string[],
): Station {
  return {
    ...entity(stationId(owner), label, [ksjSource.id, ...sourceIds]),
    externalIds: { ksj, ksjGroup: '004095' },
    operatorId: operatorId(owner),
    railLineIds: lines.filter((l) => l.operatorId === operatorId(owner)).map((l) => l.id),
    stationComplexId: complexId,
    stationCode,
    coordinates,
    municipalityCode: null,
    wardOrCity,
    fareZoneTags: [],
  };
}

/** One direction printed for a track. */
export const service = (slug: string, towards: LocalizedNames) => ({
  railLineId: lineId(slug),
  towards,
});

export const doors = (
  status: 'installed' | 'none',
  since: string | null,
  sourceIds: string[],
  note = 'Door positions are schematic.',
): NonNullable<PlatformTrack['platformDoors']> => ({ status, since, sourceIds, note });
