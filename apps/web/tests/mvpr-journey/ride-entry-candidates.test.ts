import {
  DEFAULT_ROUTE_QUERY_OPTIONS,
  type RouteItinerary,
  type RouteQuery,
} from '@senkiro/contracts';
import { kansaiTrackGraph } from '@senkiro/data-kansai';
import { kansaiRouteNetwork } from '@senkiro/data-kansai/route';
import { buildRouteNetwork, hubTransferProfiles, planRoute } from '@senkiro/route-engine';
import { describe, expect, it } from 'vitest';
import { buildAtlasIndex } from '../../src/features/atlas/atlas-index.ts';
import {
  candidateKey,
  findRideEntryCandidates,
  rideEntryLegChoices,
  splitRouteCandidate,
} from '../../src/features/journey/ride-entry-candidates.ts';
import type { StationId } from '../../src/features/journey/ride-entry-paths.ts';
import { findMappedTrackCandidate } from '../../src/features/journey/ride-entry-track-candidate.ts';

const graph = kansaiTrackGraph;
const index = buildAtlasIndex({
  region: 'kansai',
  trackGraph: graph,
  throughServices: [],
  pmtilesUrl: '',
});
const network = buildRouteNetwork({
  region: 'kansai',
  trackGraph: graph,
  serviceGraph: kansaiRouteNetwork.serviceGraph,
  areas: kansaiRouteNetwork.areas,
  hubTransferProfiles,
});
const from = 'sk:station:kansai:osaka-metro-ksj-007395';
const to = 'sk:station:kansai:osaka-metro-ksj-007464';
const transfer = 'sk:station:kansai:osaka-metro-ksj-007195';
const date = '2026-12-05';
const midosuji = 'sk:line:kansai:osaka-metro-midosuji';
const yotsubashi = 'sk:line:kansai:osaka-metro-yotsubashi';
const chuo = 'sk:line:kansai:osaka-metro-chuo';

function plan(origin: StationId, destination: StationId) {
  const query: RouteQuery = {
    ...DEFAULT_ROUTE_QUERY_OPTIONS,
    region: 'kansai',
    origin: { kind: 'station', stationId: origin },
    destination: { kind: 'station', stationId: destination },
    time: { kind: 'any_time', date },
    sort: 'fewest_transfers',
  };
  return planRoute(network, query).itineraries;
}

describe('ride entry candidates', () => {
  it('splits at a recorded interchange and offers only substitute legs with the same endpoints', () => {
    const results = plan(from, to);
    const options = findRideEntryCandidates(index, [], results, from, to, null, date, null);
    const chosen = options.find(({ legs }) => legs[0]?.lineIds[0] === yotsubashi);
    expect(chosen).toBeDefined();
    if (!chosen?.legs[0]) {
      throw new Error('Expected the published Yotsubashi and Chuo route.');
    }
    expect(chosen.legs.map(({ lineIds }) => lineIds[0])).toEqual([yotsubashi, chuo]);
    expect(chosen.transfers).toEqual([{ fromStationId: transfer, toStationId: transfer }]);
    const alternatives = rideEntryLegChoices(index, [], options, chosen.legs[0], date, null);
    expect(alternatives.map(({ lineIds }) => lineIds[0])).toContain(midosuji);
    for (const { path } of alternatives) {
      expect(path.stationIds[0]).toBe(from);
      expect(path.stationIds.at(-1)).toBe(transfer);
      expect(path.segmentIds).not.toHaveLength(0);
    }
  });

  it('filters synthetic, incomplete and mismatched paths, then groups and ranks by transfers and duration', () => {
    const [sample, other] = plan(from, to);
    if (!sample || !other) {
      throw new Error('Expected both published Metro options.');
    }
    const copy = (template: RouteItinerary, minutes: number): RouteItinerary => ({
      ...template,
      duration: { ...template.duration, minMinutes: minutes, expectedMinutes: minutes },
    });
    const longer = copy(sample, 40);
    const shorter = copy(sample, 22);
    const alternative = copy(other, 25);
    const synthetic: RouteItinerary = {
      ...sample,
      provenance: { ...sample.provenance, dataNature: 'synthetic' },
    };
    const incomplete: RouteItinerary = {
      ...sample,
      legs: sample.legs.map((leg) => (leg.kind === 'ride' ? { ...leg, segmentIds: [] } : leg)),
    };
    expect(splitRouteCandidate(graph, synthetic, from, to, null)).toBeNull();
    expect(splitRouteCandidate(graph, incomplete, from, to, null)).toBeNull();
    expect(splitRouteCandidate(graph, sample, transfer, to, null)).toBeNull();
    expect(
      splitRouteCandidate(graph, sample, from, to, 'sk:station:kansai:jr-west-kyoto'),
    ).toBeNull();
    const candidates = findRideEntryCandidates(
      index,
      [],
      [longer, synthetic, alternative, incomplete, shorter],
      from,
      to,
      null,
      date,
      null,
    );
    expect(candidates.map(({ minutes }) => minutes)).toEqual([22, 25]);
    expect(new Set(candidates.map(candidateKey)).size).toBe(2);

    const kyoto = 'sk:station:kansai:jr-west-kyoto';
    const osaka = 'sk:station:kansai:jr-west-osaka';
    const direct = findRideEntryCandidates(
      index,
      [],
      plan(kyoto, osaka),
      kyoto,
      osaka,
      null,
      date,
      null,
    );
    expect(direct[0]?.transfers).toEqual([]);
    expect(direct[0]?.legs[0]?.lineIds[0]).toBe('sk:line:kansai:jr-west-kyoto');
  });
  it('finds an unverified transfer recording from mapped tracks when Route lacks service coverage', () => {
    const origin = 'sk:station:kansai:osaka-metro-yodoyabashi';
    const destination = 'sk:station:kansai:jr-west-ksj-007958';
    expect(plan(origin, destination)).toEqual([]);
    const candidate = findMappedTrackCandidate(graph, origin, destination, null, 3);
    expect(candidate?.minutes).toBeNull();
    expect(candidate?.legs.map(({ lineIds }) => lineIds[0])).toEqual([
      midosuji,
      'sk:line:kansai:jr-west-hanwa',
      'sk:line:kansai:jr-west-kansai-airport',
    ]);
    expect(candidate?.transfers).toEqual([
      {
        fromStationId: 'sk:station:kansai:osaka-metro-tennoji',
        toStationId: 'sk:station:kansai:jr-west-tennoji',
      },
      {
        fromStationId: 'sk:station:kansai:jr-west-ksj-008072',
        toStationId: 'sk:station:kansai:jr-west-ksj-008072',
      },
    ]);
    expect(findMappedTrackCandidate(graph, origin, destination, null, 1)).toBeNull();
  });
});
