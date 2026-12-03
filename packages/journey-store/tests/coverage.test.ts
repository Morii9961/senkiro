import type { JourneyQuery, JourneyResult, JourneyRideInput } from '@senkiro/contracts';
import { kansaiTrackGraph } from '@senkiro/data-kansai';
import {
  getKansaiStationMunicipalityEvidence,
  KANSAI_MUNICIPALITY_VERSION,
  kansaiMunicipalities,
} from '@senkiro/data-kansai/municipalities';
import { openNodeLocalDb } from '@senkiro/local-db/node';
import { expect, it } from 'vitest';
import { type JourneyCatalog, openJourneyStore } from '../src/index.ts';
import { catalogFor, query } from './catalog-fixture.ts';
import { date, line, now, operator, rideInput, segment, station } from './fixtures.ts';

function value<T>(result: JourneyResult<T>): T {
  if (!result.ok) {
    throw new Error(result.message);
  }
  return result.value;
}

it('counts 1/5 as 20%, deduplicates the return trip, and attributes a through ride per segment', async () => {
  const outbound = rideInput('outbound', 'a');
  const inbound = rideInput('inbound', 'a', '11111', date, 'unknown');
  const through = rideInput('through', 'a');
  const lineB = line('b');
  const opB = operator('other');
  const base = catalogFor(outbound);
  const segments = [
    { id: segment('a'), operatingKm: 1, railLineIds: [line('a')], operatorId: operator('main') },
    { id: segment('b'), operatingKm: 1, railLineIds: [line('a')], operatorId: operator('main') },
    { id: segment('c'), operatingKm: 2, railLineIds: [line('a')], operatorId: operator('main') },
    { id: segment('d'), operatingKm: null, railLineIds: [lineB], operatorId: opB },
    { id: segment('e'), operatingKm: null, railLineIds: [lineB], operatorId: opB },
  ].map((row) => ({ ...row, validFrom: null, validTo: null }));
  const catalog: JourneyCatalog = {
    ...base,
    segments,
    lines: [...base.lines, { id: lineB, operatorId: opB }],
  };
  const driver = await openNodeLocalDb();
  try {
    const store = await openJourneyStore(driver, { nodeId: 'coverage', now, catalogs: [catalog] });
    async function confirm(input: JourneyRideInput) {
      value(
        await store.confirmRides({
          confirmationKey: input.ride.id,
          travelDate: date,
          legs: [input],
        }),
      );
    }
    await confirm(outbound);
    await confirm({
      ...inbound,
      ride: { ...inbound.ride, vehicleSeriesId: null, trainNumber: 'unconfirmed-series' },
      segments: inbound.segments.map((row) => ({ ...row, direction: 'reverse' })),
    });
    const one = value(await store.readJourney(query));
    expect(one.coverage).toEqual({
      totalSegments: 5,
      riddenSegments: 1,
      segmentRatio: 0.2,
      isComplete: false,
      knownTotalKm: 4,
      knownRiddenKm: 1,
      unknownKmSegments: 2,
      knownKmRatio: 0.25,
    });
    expect(one.timeline.map(({ ride }) => ride.id)).toEqual([inbound.ride.id, outbound.ride.id]);
    expect(one.highlights.stationIds).toEqual([station('a-a'), station('a-b')]);
    expect(one.highlights.stationIds).not.toContain(station('a-intermediate'));
    expect(one.counts.vehicleSeries).toBe(1);

    await confirm({
      ...through,
      ride: { ...through.ride, segmentIds: [segment('a'), segment('d')] },
      segments: [
        ...through.segments,
        {
          rideId: through.ride.id,
          segmentId: segment('d'),
          direction: 'forward',
          operatingKm: null,
        },
      ],
    });
    const all = value(await store.readJourney(query));
    expect(all.coverage).toMatchObject({
      totalSegments: 5,
      riddenSegments: 2,
      segmentRatio: 0.4,
      knownTotalKm: 4,
      knownRiddenKm: 1,
      unknownKmSegments: 2,
      knownKmRatio: 0.25,
    });
    const crossOperator = value(
      await store.readJourney({ ...query, lineIds: [lineB], operatorIds: [opB] }),
    );
    expect(crossOperator.highlights.segmentIds).toEqual([segment('d')]);
    expect(crossOperator.timeline.map(({ ride }) => ride.id)).toEqual([through.ride.id]);
    expect(crossOperator.coverage).toMatchObject({
      totalSegments: 2,
      riddenSegments: 1,
      knownTotalKm: 0,
      knownRiddenKm: 0,
      knownKmRatio: null,
    });
    const empty = value(
      await store.readJourney({ ...query, lineIds: [line('a')], operatorIds: [opB] }),
    );
    expect(empty.timeline).toEqual([]);
    expect(empty.coverage).toMatchObject({
      totalSegments: 0,
      riddenSegments: 0,
      segmentRatio: 0,
      knownKmRatio: null,
      isComplete: false,
    });
    const wrongVersion = value(await store.readJourney({ ...query, trackVersion: 'missing' }));
    expect(wrongVersion.timeline).toEqual([]);
    expect(wrongVersion.coverage.totalSegments).toBe(0);
  } finally {
    await driver.close();
  }
});

it('includes the 44 Osaka Metro null distances in the segment denominator only', async () => {
  const lines = [
    'sk:line:kansai:osaka-metro-tanimachi',
    'sk:line:kansai:osaka-metro-yotsubashi',
    'sk:line:kansai:osaka-metro-sakaisuji',
  ] as const;
  const stationMunicipality: JourneyCatalog['stationMunicipality'] = (id, day) =>
    getKansaiStationMunicipalityEvidence(id, day, KANSAI_MUNICIPALITY_VERSION);
  const osakaQuery: JourneyQuery = { ...query, municipalityVersion: KANSAI_MUNICIPALITY_VERSION };
  const catalog: JourneyCatalog = {
    ...osakaQuery,
    ...kansaiTrackGraph,
    municipalities: kansaiMunicipalities,
    stationMunicipality,
  };
  const driver = await openNodeLocalDb();
  try {
    const store = await openJourneyStore(driver, { nodeId: 'osaka', now, catalogs: [catalog] });
    const unknownOnly = value(await store.readJourney({ ...osakaQuery, lineIds: lines }));
    expect(unknownOnly.coverage).toMatchObject({
      totalSegments: 44,
      riddenSegments: 0,
      unknownKmSegments: 44,
      knownTotalKm: 0,
      knownKmRatio: null,
    });
    const mixed = value(
      await store.readJourney({
        ...osakaQuery,
        lineIds: [...lines, 'sk:line:kansai:osaka-metro-midosuji'],
      }),
    );
    expect(mixed.coverage).toMatchObject({
      totalSegments: 63,
      unknownKmSegments: 44,
      knownRiddenKm: 0,
      knownKmRatio: 0,
    });
    expect(mixed.coverage.knownTotalKm).toBeCloseTo(24.5);
  } finally {
    await driver.close();
  }
});

it('links only sourced unambiguous historical segments effective on the ride date', async () => {
  const old = rideInput('old', 'former');
  const unmapped = rideInput('unmapped', 'unmapped');
  const ambiguous = rideInput('ambiguous', 'ambiguous');
  const outOfTime = rideInput('out-of-time', 'later');
  const base = catalogFor(
    old,
    unmapped,
    ambiguous,
    outOfTime,
    rideInput('current', 'current'),
    rideInput('other', 'other'),
  );
  const provenance = {
    sourceIds: ['alignment-fixture'],
    dataNature: 'derived' as const,
    lastVerifiedAt: null,
  };
  const mapping = { validFrom: '2020-01-01', validTo: '2027-01-01', provenance };
  const catalog: JourneyCatalog = {
    ...base,
    segments: base.segments.filter(({ id }) => [segment('current'), segment('other')].includes(id)),
    segmentMappings: [
      { historicalId: segment('former'), currentId: segment('current'), ...mapping },
      { historicalId: segment('ambiguous'), currentId: segment('current'), ...mapping },
      { historicalId: segment('ambiguous'), currentId: segment('other'), ...mapping },
      {
        historicalId: segment('later'),
        currentId: segment('other'),
        ...mapping,
        validFrom: '2026-12-01',
      },
      {
        historicalId: segment('unmapped'),
        currentId: segment('other'),
        ...mapping,
        provenance: { ...provenance, sourceIds: [] },
      },
    ],
  };
  const driver = await openNodeLocalDb();
  try {
    const store = await openJourneyStore(driver, { nodeId: 'history', now, catalogs: [catalog] });
    value(
      await store.confirmRides({
        confirmationKey: 'history',
        travelDate: date,
        legs: [old, unmapped, ambiguous, outOfTime],
      }),
    );
    const snapshot = value(await store.readJourney({ ...query, catalogDate: '2027-01-15' }));
    expect(snapshot.highlights.segmentIds).toEqual([segment('current')]);
    expect(snapshot.coverage.riddenSegments).toBe(1);
    expect(snapshot.timeline.map(({ ride }) => ride.id)).toEqual([
      ambiguous.ride.id,
      old.ride.id,
      outOfTime.ride.id,
      unmapped.ride.id,
    ]);
    expect(snapshot.timeline.find(({ ride }) => ride.id === old.ride.id)?.segments).toEqual(
      old.segments,
    );
  } finally {
    await driver.close();
  }
});
