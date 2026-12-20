import type {
  CommemorativeTicket,
  JourneyResult,
  JourneyRideInput,
  SkId,
  TrackSegment,
} from '@senkiro/contracts';
import { kansaiTrackGraph } from '@senkiro/data-kansai';
import { appendSyncOperation, createJourneyDb, type JourneyBackup } from '@senkiro/local-db';
import { openNodeLocalDb } from '@senkiro/local-db/node';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { encodeJourneyCsv } from '../src/csv.ts';
import {
  type JourneyCatalog,
  openJourneyStore,
  type SaveConnectionTicketInput,
} from '../src/index.ts';
import { query } from './catalog-fixture.ts';
import { now, rideInput, ticketFor } from './fixtures.ts';

const jr: SkId<'segment'> = 'sk:segment:kansai:jr-west-loop-jr-west-ksj-007434-jr-west-tennoji';
const adjacentJr: SkId<'segment'> =
  'sk:segment:kansai:jr-west-loop-jr-west-ksj-007380-jr-west-ksj-007434';
const privateRail: SkId<'segment'> =
  'sk:segment:kansai:kintetsu-minamiosaka-kintetsu-osaka-abenobashi-kintetsu-ksj-007470';
const edge: SkId<'interchange'> =
  'sk:interchange:kansai:jr-west-tennoji--kintetsu-osaka-abenobashi';

function actual(slug: string, id: SkId<'segment'>, reverse = false): JourneyRideInput {
  const segment = kansaiTrackGraph.segments.find((item) => item.id === id) as TrackSegment;
  const [from, to] = reverse
    ? [segment.toStationId, segment.fromStationId]
    : [segment.fromStationId, segment.toStationId];
  const { ride } = rideInput(slug);
  return {
    ride: {
      ...ride,
      originStationId: from,
      destinationStationId: to,
      provenance: {
        dataNature: 'unknown',
        sourceIds: ['sk:source:user:self-reported'],
        lastVerifiedAt: null,
      },
      segmentIds: [id],
      lineId: segment.railLineIds[0] ?? null,
      farePaidYen: 150,
    },
    segments: [
      {
        rideId: ride.id,
        segmentId: id,
        operatingKm: segment.operatingKm,
        direction: reverse ? 'reverse' : 'forward',
      },
    ],
    visits: [
      { rideId: ride.id, stationId: from, visitKind: 'boarded' },
      { rideId: ride.id, stationId: to, visitKind: 'alighted' },
    ],
  };
}

const first = actual('jr', jr);
const last = actual('private', privateRail);
const ids = [first.ride.id, last.ride.id] as const;
const catalog: JourneyCatalog = {
  ...query,
  segments: kansaiTrackGraph.segments,
  stations: kansaiTrackGraph.stations,
  lines: kansaiTrackGraph.lines,
  connectionGraph: kansaiTrackGraph,
  municipalities: new Map(),
  stationMunicipality: () => null,
};
const missing = { value: null, status: 'missing', sourceRef: null } as const;

function value<T>(result: JourneyResult<T>): T {
  if (!result.ok) {
    throw new Error(`${result.code}: ${result.message}`);
  }
  return result.value;
}

describe('confirmed connection-ticket coverage', () => {
  let driver: Awaited<ReturnType<typeof openNodeLocalDb>>;
  let store: Awaited<ReturnType<typeof openJourneyStore>>;

  beforeEach(async () => {
    driver = await openNodeLocalDb();
    store = await openJourneyStore(driver, { nodeId: 'connection', now, catalogs: [catalog] });
  });

  afterEach(async () => driver.close());

  async function record(key: string, legs: readonly [JourneyRideInput, ...JourneyRideInput[]]) {
    value(
      await store.confirmRides({ confirmationKey: key, travelDate: legs[0].ride.travelDate, legs }),
    );
  }

  async function draft(
    selected: readonly SkId<'ride'>[] = ids,
  ): Promise<SaveConnectionTicketInput> {
    const coverage = value(await store.readConnectionCoverage(query, selected));
    const [start, second, ...rest] = coverage.legs;
    const end = rest.at(-1) ?? second;
    const kind = start.operatorCategory === 'jr' ? 'jr-fare' : 'private-fare';
    const ticket: CommemorativeTicket = {
      ...ticketFor(null),
      fareProductKind: kind,
      face: {
        kind,
        styleId: 'renraku-jr-private',
        issuerLabel: missing,
        trainName: missing,
        departureTime: missing,
        arrivalTime: missing,
        car: missing,
        seat: missing,
        amountYen: missing,
      },
      displayOrigin: start.originNames,
      displayDestination: end.destinationNames,
    };
    return { coverage, ticket, query };
  }

  it('collects only the chosen contiguous subrange and preserves existing records', async () => {
    const before = actual('earlier-jr', adjacentJr);
    const after = actual(
      'later-private',
      'sk:segment:kansai:kintetsu-minamiosaka-kintetsu-ksj-007470-kintetsu-ksj-007502',
    );
    await record('full-entry', [before, first, last, after]);
    const request = await draft();
    expect(request.coverage.legs.map(({ rideId }) => rideId)).toEqual(ids);
    expect(request.coverage.legs[1].interchangeId).toBe(edge);
    expect(value(await store.saveConnectionTicket(request))).toEqual(request.ticket);
    expect(value(await store.saveConnectionTicket(request))).toEqual(request.ticket);
    expect(await store.saveTicket(request.ticket)).toMatchObject({ ok: false, code: 'CONFLICT' });
    expect(
      await store.saveConnectionTicket({
        ...request,
        ticket: { ...request.ticket, names: { ...request.ticket.names, en: 'Other' } },
      }),
    ).toMatchObject({ ok: false, code: 'CONFLICT' });
    expect(value(await store.readJourney(query)).timeline).toHaveLength(4);
    expect(value(await store.listTicketAlbum())).toEqual({
      tickets: [request.ticket],
      coverage: new Map([[request.ticket.id, request.coverage]]),
    });
  });

  it('accepts the reverse path and independently recorded rides after explicit selection', async () => {
    const privateFirst = actual('reverse-private', privateRail, true);
    const jrLast = actual('reverse-jr', jr, true);
    await record('private', [privateFirst]);
    await record('jr', [jrLast]);
    expect(value(await store.listTickets())).toEqual([]);
    const request = await draft([privateFirst.ride.id, jrLast.ride.id]);
    expect(request.coverage.legs.map(({ operatorCategory }) => operatorCategory)).toEqual([
      'private',
      'jr',
    ]);
    expect(value(await store.saveConnectionTicket(request)).fareProductKind).toBe('private-fare');
  });

  it('leaves single-ride and separately collected records alone, and rejects wrong order and uncertain data', async () => {
    const wrongDay = actual('wrong-day', privateRail);
    wrongDay.ride.travelDate = '2026-11-16';
    const unknown = actual('unknown', privateRail);
    unknown.ride.provenance = { ...unknown.ride.provenance, sourceIds: ['unknown-import'] };
    const synthetic = actual('synthetic', privateRail);
    synthetic.ride.provenance = { ...synthetic.ride.provenance, dataNature: 'synthetic' };
    const broken = actual('broken', privateRail);
    const piece = broken.segments[0];
    if (piece) {
      broken.segments = [{ ...piece, direction: 'unknown' }];
    }
    await record('initial', [first, last, wrongDay, unknown, synthetic, broken]);
    const ordinary = ticketFor(first.ride.id);
    value(await store.saveTicket(ordinary));
    for (const selection of [
      [first.ride.id],
      [first.ride.id, first.ride.id],
      [last.ride.id, first.ride.id],
      [first.ride.id, wrongDay.ride.id],
      [first.ride.id, unknown.ride.id],
      [first.ride.id, synthetic.ride.id],
      [first.ride.id, broken.ride.id],
    ]) {
      expect(await store.readConnectionCoverage(query, selection)).toMatchObject({
        ok: false,
        code: 'INVALID_INPUT',
      });
    }
    expect(
      await store.saveConnectionTicket({ ...(await draft()), ticket: ordinary }),
    ).toMatchObject({ ok: false, code: 'INVALID_INPUT' });
    expect(value(await store.listTicketAlbum())).toEqual({
      tickets: [ordinary],
      coverage: new Map(),
    });
  });

  it('keeps a legacy manual C13 detached without assigning coverage', async () => {
    await record('manual', [first, last]);
    const request = await draft();
    const original = { ...request.ticket, rideId: first.ride.id };
    value(await store.saveTicket(original));
    value(await store.deleteRide(first.ride.id));
    expect(await store.saveConnectionTicket(request)).toMatchObject({
      ok: false,
      code: 'CONFLICT',
    });
    const backup = value(await store.exportBackup('sqlite'));
    value(await store.restoreBackup({ backup, confirmReplace: true }));
    expect(value(await store.listTicketAlbum())).toEqual({
      tickets: [{ ...original, rideId: null }],
      coverage: new Map(),
    });
  });

  it('rejects a skipped middle ride even when the selected endpoints still have a direct transfer', async () => {
    const lap = actual('middle', jr, true);
    await record('with-middle', [first, lap, last]);
    expect(await store.readConnectionCoverage(query, ids)).toMatchObject({
      ok: false,
      message: expect.stringContaining('skips'),
    });
  });

  it('rejects stale or removed facts and rolls back when writing the coverage event fails', async () => {
    await record('to-save', [first, last]);
    const stale = await draft();
    value(
      await store.editRide({ ...last, ride: { ...last.ride, updatedAt: '2026-11-30T00:00:00Z' } }),
    );
    expect(await store.saveConnectionTicket(stale)).toMatchObject({ ok: false, code: 'CONFLICT' });
    const current = await draft();
    await driver.execute(`CREATE TEMP TRIGGER fail_collection BEFORE INSERT ON sync_oplog
      WHEN NEW.entity_type = 'ticket' BEGIN SELECT RAISE(ABORT, 'coverage write failed'); END`);
    expect(await store.saveConnectionTicket(current)).toMatchObject({
      ok: false,
      code: 'STORAGE_FAILURE',
    });
    expect(value(await store.listTickets())).toEqual([]);
    await driver.execute('DROP TRIGGER fail_collection');
    value(await store.deleteRide(last.ride.id));
    expect(await store.saveConnectionTicket(current)).toMatchObject({
      ok: false,
      code: 'INVALID_INPUT',
    });
    expect(value(await store.listTickets())).toEqual([]);
  });

  it.each(['json', 'csv', 'sqlite'] as const)(
    'retains coverage in %s after undoing and deleting original rides',
    async (format) => {
      await record('protected', [first, last]);
      const request = await draft();
      value(await store.saveConnectionTicket(request));
      value(await store.undoRide(first.ride.id));
      value(await store.deleteRide(last.ride.id));
      expect(value(await store.saveConnectionTicket(request))).toEqual(request.ticket);
      const backup = value(await store.exportBackup(format));
      value(await store.restoreBackup({ backup, confirmReplace: true }));
      expect(value(await store.readJourney(query)).timeline).toEqual([]);
      expect(value(await store.listTicketAlbum())).toEqual({
        tickets: [request.ticket],
        coverage: new Map([[request.ticket.id, request.coverage]]),
      });
    },
  );

  it('rejects malformed marked coverage and ambiguous ordinary collects without replacing the database', async () => {
    await record('backup', [first, last]);
    const request = await draft();
    value(await store.saveConnectionTicket(request));
    const backup = value(await store.exportBackup('json'));
    if (backup.format !== 'json') {
      throw new Error('Expected JSON');
    }
    const corrupt = JSON.parse(backup.text) as JourneyBackup;
    const event = corrupt.opLog.find((op) => op.entityId === request.ticket.id);
    if (!event) {
      throw new Error('Missing collection event');
    }
    const ambiguous = {
      ...corrupt,
      opLog: [
        ...corrupt.opLog.map((op) => ({ ...op })),
        {
          ...event,
          opId: 'ordinary-conflict',
          payloadJson: JSON.stringify({ action: 'collect', ticket: request.ticket }),
        },
      ],
    };
    event.payloadJson = JSON.stringify({
      action: 'collect',
      ticket: request.ticket,
      connectionCoverage: null,
    });
    expect(
      await store.restoreBackup({
        backup: { format: 'json', text: JSON.stringify(corrupt) },
        confirmReplace: true,
      }),
    ).toMatchObject({ ok: false, code: 'INVALID_BACKUP' });
    expect(
      await store.restoreBackup({
        backup: { format: 'csv', text: encodeJourneyCsv(ambiguous) },
        confirmReplace: true,
      }),
    ).toMatchObject({ ok: false, code: 'INVALID_BACKUP' });
    expect(value(await store.listTickets())).toEqual([request.ticket]);
    await driver.transaction((connection) =>
      appendSyncOperation(
        createJourneyDb(connection),
        'conflict',
        now(),
        'ticket',
        request.ticket.id,
        { action: 'collect', ticket: request.ticket },
      ),
    );
    expect(await store.listTicketAlbum()).toMatchObject({ ok: false, code: 'STORAGE_FAILURE' });
  });
});
