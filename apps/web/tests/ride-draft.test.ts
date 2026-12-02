import {
  assertRouteItinerary,
  DEFAULT_ROUTE_QUERY_OPTIONS,
  parseSkId,
  type SkId,
} from '@senkiro/contracts';
import { kansaiTrackGraph } from '@senkiro/data-kansai';
import { kansaiRouteNetwork } from '@senkiro/data-kansai/route';
import { TrackGraphIndex } from '@senkiro/domain-core';
import { calculateItineraryFare, createFareEngineContext } from '@senkiro/fare-engine';
import { createKansaiFarePacks } from '@senkiro/fare-engine/packs/kansai';
import { buildRouteNetwork, hubTransferProfiles, planRoute } from '@senkiro/route-engine';
import { describe, expect, it } from 'vitest';
import { itineraryToRideDrafts } from '../src/features/route/ride-draft.ts';
import { rideLegs } from '../src/features/route/route-query.ts';

const travelDate = '2026-12-05';
const graph = new TrackGraphIndex(kansaiTrackGraph);
const fareContext = {
  ...createFareEngineContext(graph, createKansaiFarePacks(graph)),
  serviceFareProducts: new Map(
    kansaiRouteNetwork.serviceGraph.servicePatterns.flatMap(({ id, fareProducts }) =>
      fareProducts === undefined ? [] : [[id, fareProducts]],
    ),
  ),
};
const network = buildRouteNetwork({
  ...kansaiRouteNetwork,
  region: 'kansai',
  trackGraph: kansaiTrackGraph,
  hubTransferProfiles,
});

function plan(from: string, to: string) {
  const station = (slug: string) => `sk:station:kansai:${slug}` as SkId<'station'>;
  const result = planRoute(
    network,
    {
      ...DEFAULT_ROUTE_QUERY_OPTIONS,
      region: 'kansai',
      origin: { kind: 'station', stationId: station(from) },
      destination: { kind: 'station', stationId: station(to) },
      time: { kind: 'depart_at', date: travelDate, time: '12:00' },
      ticketType: 'ordinary_paper',
    },
    { fareCalculator: (request) => calculateItineraryFare(request, fareContext) },
  );
  expect(result.status).toBe('OK');
  return result.itineraries;
}

describe('itineraryToRideDrafts with the published Kansai network', () => {
  it('copies a single priced ride and its verified segments', () => {
    const itinerary = plan('jr-west-osaka', 'jr-west-kyoto').find(
      (candidate) => candidate.transfers === 0 && candidate.fare?.status === 'OK',
    );
    if (itinerary === undefined) {
      throw new Error('Expected a priced direct JR ride.');
    }
    assertRouteItinerary(itinerary);
    const [leg] = rideLegs(itinerary);
    if (leg === undefined) {
      throw new Error('Expected a ride leg.');
    }
    const { drafts, skipped } = itineraryToRideDrafts(itinerary, travelDate);
    expect(skipped).toEqual([]);
    expect(drafts).toEqual([
      {
        travelDate,
        originStationId: leg.boardStationId,
        destinationStationId: leg.alightStationId,
        segmentIds: leg.segmentIds,
        lineId: leg.railLineIds[0],
        vehicleSeriesId: null,
        trainNumber: null,
        farePaidYen: itinerary.fare?.totalAmountYen,
        notes: null,
        externalIds: {},
        names: { ja: null, ja_kana: null, en: null, zh: null },
        provenance: leg.provenance,
        validFrom: null,
        validTo: null,
      },
    ]);
    expect(leg.segmentIds.length).toBeGreaterThan(0);
    for (const segment of leg.segmentIds) {
      expect(() => parseSkId(segment, 'segment')).not.toThrow();
    }
    expect(drafts[0]?.segmentIds).not.toBe(leg.segmentIds);
    expect(itineraryToRideDrafts(itinerary, travelDate)).toEqual({ drafts, skipped });
  });

  it('keeps each ride in a transfer plan and leaves individual fares unknown', () => {
    const itinerary = plan('jr-west-osaka', 'kyoto-subway-shijo').find(
      (candidate) => candidate.transfers === 1 && candidate.fare?.status === 'OK',
    );
    if (itinerary === undefined) {
      throw new Error('Expected a priced Kyoto transfer.');
    }
    assertRouteItinerary(itinerary);
    const { drafts, skipped } = itineraryToRideDrafts(itinerary, travelDate);
    expect(skipped).toEqual([]);
    expect(drafts).toHaveLength(2);
    expect(
      drafts.map(({ originStationId, destinationStationId, segmentIds, farePaidYen }) => ({
        originStationId,
        destinationStationId,
        segmentIds,
        farePaidYen,
      })),
    ).toEqual(
      rideLegs(itinerary).map((leg) => ({
        originStationId: leg.boardStationId,
        destinationStationId: leg.alightStationId,
        segmentIds: leg.segmentIds,
        farePaidYen: null,
      })),
    );
  });

  it('reports an ambiguous real through ride without inventing segments', () => {
    const itinerary = plan('kintetsu-kintetsu-nara', 'hanshin-ksj-006981').find(
      (candidate) =>
        candidate.transfers === 0 && rideLegs(candidate).some((leg) => leg.segmentIds.length === 0),
    );
    if (itinerary === undefined) {
      throw new Error('Expected an ambiguous Hanshin through ride.');
    }
    assertRouteItinerary(itinerary);
    expect(itinerary.fare?.status).toBe('MISSING_DATA');
    expect(itineraryToRideDrafts(itinerary, travelDate)).toEqual({
      drafts: [],
      skipped: [{ legId: rideLegs(itinerary)[0]?.id, reason: 'missing-segments' }],
    });
  });
});
