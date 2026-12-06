/**
 * Pure Route & Exit handoff contract for Atlas picks (P3.5-W1-S1).
 *
 * Converts a confirmed map/panel pick into a typed candidate for Route without modifying
 * the route planner or shell. Lines are never valid route endpoints and resolve to `null`.
 */
import type { SkId } from '@senkiro/contracts';
import type { SearchPatch } from '../../app/search.ts';
import { stationDisplayCodes } from './atlas-facts.ts';
import type { AtlasIndex } from './atlas-index.ts';
import type { AtlasPick } from './atlas-pick.ts';

export interface AtlasRouteStationCandidate {
  type: 'station';
  stationId: SkId<'station'>;
  operatorId: SkId<'operator'>;
  lineIds: SkId<'line'>[];
  codes: string[];
}

export interface AtlasRouteComplexCandidate {
  type: 'complex';
  complexId: SkId<'complex'>;
  members: AtlasRouteStationCandidate[];
  needsMember: true;
}

export type AtlasRouteCandidate = AtlasRouteStationCandidate | AtlasRouteComplexCandidate;

export type AtlasHandoffEvent =
  | { event: 'select'; candidate: AtlasRouteCandidate }
  | { event: 'cancel'; candidate: null; urlChanged: false };

function buildStationCandidate(
  stationId: SkId<'station'>,
  index: AtlasIndex,
): AtlasRouteStationCandidate | null {
  const station = index.stations.get(stationId);
  if (station === undefined) {
    return null;
  }
  const lineIds = [...(index.linesByStation.get(stationId) ?? [])].map((line) => line.id);
  const mergedLineIds = [...new Set([...station.railLineIds, ...lineIds])].sort() as SkId<'line'>[];
  return {
    type: 'station',
    stationId: station.id,
    operatorId: station.operatorId,
    lineIds: mergedLineIds,
    codes: stationDisplayCodes(station),
  };
}

/**
 * Turns a map `AtlasPick` into a typed Route candidate, or `null` when the pick is a line
 * (lines cannot be route endpoints) or missing from `index`.
 */
export function toRouteCandidate(pick: AtlasPick, index: AtlasIndex): AtlasRouteCandidate | null {
  if (pick.kind === 'station') {
    return buildStationCandidate(pick.id, index);
  }
  if (pick.kind === 'complex') {
    const complex = index.complexes.get(pick.id);
    if (complex === undefined) {
      return null;
    }
    const members = complex.stationIds
      .map((memberId) => buildStationCandidate(memberId, index))
      .filter((member): member is AtlasRouteStationCandidate => member !== null);
    return {
      type: 'complex',
      complexId: complex.id,
      members,
      needsMember: true,
    };
  }
  return null;
}

export function cancelRouteSelection(): AtlasHandoffEvent {
  return { event: 'cancel', candidate: null, urlChanged: false };
}

/** Converts an `AtlasPick` into the canonical URL search patch for Exit shell wiring. */
export function pickToSearchPatch(pick: AtlasPick): SearchPatch {
  if (pick.kind === 'station') {
    return { station: pick.id, complex: undefined, line: undefined };
  }
  if (pick.kind === 'complex') {
    return pick.hub === null
      ? { complex: pick.id, station: undefined, line: undefined }
      : { complex: pick.id, hub: pick.hub, station: undefined, line: undefined };
  }
  return { line: pick.id, station: undefined, complex: undefined };
}

/** Restores the typed `AtlasPick` from URL search params (round-trip inverse of `pickToSearchPatch`). */
export function searchToPick(
  search: Pick<SearchPatch, 'station' | 'complex' | 'line' | 'hub'>,
): AtlasPick | null {
  if (search.station !== undefined) {
    return { kind: 'station', id: search.station };
  }
  if (search.complex !== undefined) {
    return { kind: 'complex', id: search.complex, hub: search.hub ?? null };
  }
  if (search.line !== undefined) {
    return { kind: 'line', id: search.line };
  }
  return null;
}
