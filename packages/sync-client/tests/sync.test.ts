import { schema } from '@senkiro/api';
import {
  type CommemorativeTicket,
  type JourneyRideInput,
  resolveSyncOps,
  type SkId,
  type SyncOpLogEntry,
  type TrackSegment,
} from '@senkiro/contracts';
import { kansaiTrackGraph } from '@senkiro/data-kansai';
import {
  createJourneyDb,
  ensureInstallationId,
  type JourneyBackup,
  syncOpLog,
} from '@senkiro/local-db';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { SyncTransportError } from '../src/index.ts';
import {
  type Device,
  type DeviceOptions,
  interrupted,
  newCredentials,
  openDevice,
  ride,
  rideId,
  serverContents,
  startServer,
  type TestServer,
  ticket,
  unwrap,
  withFailure,
} from './fixtures.ts';

let server: TestServer;
beforeAll(async () => {
  server = await startServer();
});
afterAll(() => server.close());

const HOUR = 3_600_000;

/** A device that is signed in to a new account, or to the one of `credentials`. */
async function signedIn(credentials = newCredentials(), options: DeviceOptions = {}) {
  const device = await openDevice(server, options);
  await device.accounts.signIn(credentials).catch(() => device.accounts.signUp(credentials));
  const account = await device.transport.getAccount();
  return Object.assign(device, { credentials, accountId: account?.accountId as string });
}

const withoutMarkers = ({ opLog, ...tables }: JourneyBackup) => ({
  ...tables,
  opLog: opLog.map((op) => ({ ...op, syncedAt: null })),
});
const markers = async (device: Device) =>
  (await device.contents()).opLog.map(({ syncedAt }) => syncedAt);

async function expectConverged(...devices: Device[]) {
  const [first, ...others] = await Promise.all(devices.map((device) => device.contents()));
  for (const contents of others) {
    expect(contents).toEqual(first);
  }
  expect(await serverContents(devices[0] as Device)).toEqual(first);
}

describe('first sign-in', () => {
  it('uploads the history written before any account existed; a second device gets all of it', async () => {
    // As the app runs today: every installation writes under the same node ID.
    const device = await openDevice(server, { installationId: null });
    await device.addRide(ride('home', { municipality: { code: '27100', name: '大阪市' } }));
    await device.addRide(ride('work', { travelDate: '2026-11-16' }));
    server.clock.now += HOUR;
    unwrap(await device.store.editRide(ride('home', { notes: 'edited' })));
    unwrap(await device.store.saveTicket(ticket('home', rideId('home'))));
    await device.addRide(ride('mistake'));
    unwrap(await device.store.undoRide(rideId('mistake')));
    expect(await device.client.sync()).toEqual({ status: 'signed-out' });
    const before = await device.contents();

    const credentials = newCredentials();
    await device.accounts.signUp(credentials);
    expect(await device.sync()).toMatchObject({ pushed: 6, pulled: 0, held: [], pending: 0 });
    const after = await device.contents();
    const id = await ensureInstallationId(device.driver);
    expect(withoutMarkers(after)).toEqual(
      JSON.parse(JSON.stringify(withoutMarkers(before)).replaceAll('web_journey', id)),
    );

    const second = await signedIn(credentials);
    expect(await second.sync()).toMatchObject({ pushed: 0, pulled: 6 });
    await expectConverged(device, second);
    // The other device can undo what this one did.
    unwrap(await second.store.undoRide(rideId('home')));
    await second.sync();
    await device.sync();
    await expectConverged(device, second);
    expect((await device.contents()).rides.map(({ notes }) => notes)).toEqual([null, null]);
  });

  it('sends rows that a restored backup holds without their history', async () => {
    const device = await signedIn();
    await device.addRide(ride('old'));
    unwrap(await device.store.saveTicket(ticket('old', rideId('old'))));
    const { opLog: _lost, ...tables } = await device.contents();
    unwrap(
      await device.store.restoreBackup({
        backup: { format: 'json', text: JSON.stringify({ ...tables, opLog: [] }) },
        confirmReplace: true,
      }),
    );
    expect(await device.sync()).toMatchObject({ pushed: 2 });
    const second = await signedIn(device.credentials);
    await second.sync();
    expect((await second.contents()).rides).toEqual(tables.rides);
    expect((await second.contents()).tickets).toEqual(tables.tickets);
    await expectConverged(device, second);
  });

  it('completes ticket operations from schema version 1', async () => {
    const device = await signedIn();
    unwrap(await device.store.saveTicket(ticket('v1', null)));
    await device.driver.execute(
      `UPDATE sync_oplog SET payload_json =
        json_remove(payload_json, '$.ticket.fareProductKind', '$.ticket.face', '$.ticket.partSet')`,
    );
    expect(await device.sync()).toMatchObject({ pushed: 1, held: [] });
    const second = await signedIn(device.credentials);
    await second.sync();
    await expectConverged(device, second);
    expect((await second.contents()).tickets).toEqual([ticket('v1', null)]);
  });
});

describe('merging', () => {
  it('lets the later change win, deletions included, and unlinks tickets of deleted rides', async () => {
    const a = await signedIn();
    const b = await signedIn(a.credentials);
    for (const slug of ['deleted', 'revived']) {
      await a.addRide(ride(slug));
      unwrap(await a.store.saveTicket(ticket(slug, rideId(slug))));
    }
    await a.sync();
    await b.sync();
    // Offline on both sides, in this order.
    server.clock.now += HOUR;
    unwrap(await a.store.editRide(ride('deleted', { notes: 'edited too early' })));
    unwrap(await b.store.deleteRide(rideId('revived')));
    server.clock.now += HOUR;
    unwrap(await b.store.deleteRide(rideId('deleted')));
    unwrap(await a.store.editRide(ride('revived', { notes: 'still needed' })));
    await b.sync();
    await a.sync();
    await b.sync();
    await expectConverged(a, b);
    const { rides, tickets } = await b.contents();
    expect(rides.map(({ id, notes }) => [id, notes])).toEqual([
      [rideId('revived'), 'still needed'],
    ]);
    expect(tickets.map((row) => row.rideId)).toEqual([null, rideId('revived')]);
  });

  it('agrees on the name of a municipality that several rides brought along', async () => {
    const a = await signedIn();
    const b = await signedIn(a.credentials);
    const place = (name: string) => ({ municipality: { code: '26100', name } });
    await a.addRide(ride('earlier', { travelDate: '2026-11-10', ...place('earlier') }));
    await a.addRide(ride('later', { travelDate: '2026-11-20', ...place('later') }));
    unwrap(await a.store.deleteRide(rideId('earlier')));
    // The journey store moves the row to the next ride and leaves the name behind.
    expect((await a.contents()).municipalityVisits[0]?.names.ja).toBe('earlier');
    await a.sync();
    await b.sync();
    await expectConverged(a, b);
    expect((await b.contents()).municipalityVisits).toMatchObject([
      { names: { ja: 'later' }, firstVisitedAt: '2026-11-20' },
    ]);
  });

  it('carries connection tickets with their coverage', async () => {
    const legs: [SkId<'segment'>, SkId<'segment'>] = [
      'sk:segment:kansai:jr-west-loop-jr-west-ksj-007434-jr-west-tennoji',
      'sk:segment:kansai:kintetsu-minamiosaka-kintetsu-osaka-abenobashi-kintetsu-ksj-007470',
    ];
    const query = {
      region: 'kansai' as const,
      trackVersion: 'track',
      municipalityVersion: 'areas',
      catalogDate: '2026-11-15',
    };
    const catalogs = [
      {
        ...query,
        segments: kansaiTrackGraph.segments,
        stations: kansaiTrackGraph.stations,
        lines: kansaiTrackGraph.lines,
        connectionGraph: kansaiTrackGraph,
        municipalities: new Map(),
        stationMunicipality: () => null,
      },
    ];
    const a = await signedIn(undefined, { catalogs });
    const b = await signedIn(a.credentials, { catalogs });
    const inputs = legs.map((id, index): JourneyRideInput => {
      const segment = kansaiTrackGraph.segments.find((item) => item.id === id) as TrackSegment;
      const input = ride(`leg-${index}`);
      const [from, to] = [segment.fromStationId, segment.toStationId];
      return {
        ride: {
          ...input.ride,
          originStationId: from,
          destinationStationId: to,
          segmentIds: [id],
          lineId: segment.railLineIds[0] ?? null,
        },
        segments: [
          {
            rideId: input.ride.id,
            segmentId: id,
            direction: 'forward',
            operatingKm: segment.operatingKm,
          },
        ],
        visits: [
          { rideId: input.ride.id, stationId: from, visitKind: 'boarded' },
          { rideId: input.ride.id, stationId: to, visitKind: 'alighted' },
        ],
      };
    }) as [JourneyRideInput, JourneyRideInput];
    unwrap(
      await a.store.confirmRides({
        confirmationKey: 'trip',
        travelDate: '2026-11-15',
        legs: inputs,
      }),
    );
    const rideIds = inputs.map((input) => input.ride.id);
    const coverage = unwrap(await a.store.readConnectionCoverage(query, rideIds));
    const missing = { value: null, status: 'missing', sourceRef: null } as const;
    const draft: CommemorativeTicket = {
      ...ticket('connection', null),
      fareProductKind: 'jr-fare',
      face: {
        kind: 'jr-fare',
        styleId: 'renraku-jr-private',
        issuerLabel: missing,
        trainName: missing,
        departureTime: missing,
        arrivalTime: missing,
        car: missing,
        seat: missing,
        amountYen: missing,
      },
      displayOrigin: coverage.legs[0].originNames,
      displayDestination: coverage.legs[1].destinationNames,
    };
    unwrap(await a.store.saveConnectionTicket({ query, coverage, ticket: draft }));
    await a.sync();
    await b.sync();
    await expectConverged(a, b);
    expect(unwrap(await b.store.listTicketAlbum())).toEqual(
      unwrap(await a.store.listTicketAlbum()),
    );
    expect(unwrap(await b.store.listTicketAlbum()).coverage.get(draft.id)).toEqual(coverage);
    // Deleting a covered ride elsewhere must not make the album or a backup unreadable.
    unwrap(await b.store.deleteRide(rideIds[0] as SkId<'ride'>));
    await b.sync();
    await a.sync();
    await expectConverged(a, b);
    unwrap(await a.store.listTicketAlbum());
    const backup = unwrap(await a.store.exportBackup('json'));
    unwrap(await b.store.restoreBackup({ backup, confirmReplace: true }));
    await b.sync();
    await expectConverged(a, b);
  });
});

describe('interruptions', () => {
  it('goes on after requests and responses were lost, without duplicates', async () => {
    const a = await signedIn();
    const b = await signedIn(a.credentials, { pullLimit: 2 });
    for (let index = 0; index < 5; index += 1) {
      await a.addRide(ride(`r${index}`));
    }
    a.faults.push(null, 'request-lost');
    expect(await a.client.sync()).toMatchObject({ status: 'failed', reason: 'offline' });
    a.faults.push(null, 'response-lost');
    expect(await a.client.sync()).toMatchObject({ status: 'failed', reason: 'offline' });
    expect(await markers(a)).toEqual(Array(5).fill(null));
    expect(await a.sync()).toMatchObject({ pushed: 5, pulled: 0 });

    b.faults.push(null, null, 'response-lost');
    expect(await b.client.sync()).toMatchObject({ status: 'failed', reason: 'offline' });
    expect((await b.contents()).rides).toHaveLength(2);
    expect(await b.sync()).toMatchObject({ pushed: 0, pulled: 3 });
    await expectConverged(a, b);
  });

  it('stores a page completely or not at all when the database fails', async () => {
    const a = await signedIn();
    await a.addRide(ride('one'));
    await a.addRide(ride('two'));
    await a.sync();
    const b = await signedIn(a.credentials);
    await withFailure(b.driver, `BEFORE INSERT ON sync_state WHEN NEW.key = 'cursor'`, async () => {
      await expect(b.client.sync()).rejects.toMatchObject(interrupted);
    });
    expect((await b.contents()).opLog).toEqual([]);
    await b.sync();
    await expectConverged(a, b);
  });

  it('stops at an expired session and continues after the next sign-in', async () => {
    const a = await signedIn();
    await a.addRide(ride('one'));
    const real = a.transport.push;
    a.transport.push = async (...args) => {
      a.cookies.clear();
      return real(...args);
    };
    expect(await a.client.sync()).toEqual({ status: 'signed-out' });
    expect(await a.binding()).toMatchObject({ accountId: a.accountId });
    a.transport.push = real;
    await a.accounts.signIn(a.credentials);
    expect(await a.sync()).toMatchObject({ pushed: 1 });
    await a.accounts.signOut();
    expect(await a.client.sync()).toEqual({ status: 'signed-out' });
    expect(await a.binding()).toMatchObject({ accountId: a.accountId, cursor: expect.any(String) });
  });

  it('starts over when the log is replaced while a request is under way', async () => {
    const a = await signedIn();
    await a.addRide(ride('cloud'));
    await a.sync();
    const other = await openDevice(server);
    await other.addRide(ride('from-backup'));
    const backup = unwrap(await other.store.exportBackup('json'));
    await a.addRide(ride('unsent'));
    const real = a.transport.push;
    a.transport.push = async (...args) => {
      const response = await real(...args);
      a.transport.push = real;
      unwrap(await a.store.restoreBackup({ backup, confirmReplace: true }));
      return response;
    };
    await a.sync();
    expect((await a.contents()).rides.map(({ id }) => id)).toEqual(
      ['cloud', 'from-backup', 'unsent'].map(rideId),
    );
    await expectConverged(a);
  });

  it('sends everything again to a server that was restored from an older backup', async () => {
    const a = await signedIn();
    const b = await signedIn(a.credentials, { pullLimit: 1 });
    await a.addRide(ride('early'));
    await a.sync();
    await b.sync();
    await a.addRide(ride('lost-by-server'));
    await a.sync();
    // What the restore instructions in apps/api/README.md do: old data, new log epoch.
    await server.db.execute(`
      DELETE FROM sync_ops WHERE account_id = '${a.accountId}' AND seq > 1;`);
    await server.db.execute(`
      UPDATE sync_accounts SET log_epoch = gen_random_uuid()::text, last_seq = 1
      WHERE account_id = '${a.accountId}'`);
    await b.addRide(ride('after-restore'));
    await b.addRide(ride('after-restore-2'));
    await b.sync();
    await a.sync();
    await b.sync();
    await expectConverged(a, b);
    expect((await serverContents(a)).rides).toHaveLength(4);
    // The new epoch is an ordinary one from here on.
    expect(await a.sync()).toMatchObject({ pushed: 0, pulled: 0 });
  });

  it('shares one further run between calls made during a sync', async () => {
    const a = await signedIn();
    let runs = 0;
    const real = a.transport.getAccount;
    a.transport.getAccount = () => {
      runs += 1;
      return real();
    };
    const first = a.client.sync();
    await a.addRide(ride('meanwhile'));
    const [second, third] = [a.client.sync(), a.client.sync()];
    expect(await second).toBe(await third);
    await first;
    expect(runs).toBeLessThanOrEqual(2);
    expect(await markers(a)).toEqual([expect.any(String)]);
  });
});

describe('operations that stay on the device', () => {
  it('never sends synthetic rides, not even their deletion', async () => {
    const a = await signedIn();
    await a.addRide(ride('self-check', { synthetic: true, notes: 'only here' }));
    await a.addRide(ride('self-check-2', { synthetic: true }));
    unwrap(await a.store.deleteRide(rideId('self-check-2')));
    await a.addRide(ride('real'));
    const { pushed, held } = await a.sync();
    expect(pushed).toBe(1);
    expect(held.map(({ code, retryable }) => [code, retryable])).toEqual(
      Array(3).fill(['SYNTHETIC_RECORD', false]),
    );
    expect(server.pushed.join('')).toContain(rideId('real'));
    expect(server.pushed.join('')).not.toContain('self-check');
    expect((await a.contents()).rides).toHaveLength(2);
    expect((await serverContents(a)).rides.map(({ id }) => id)).toEqual([rideId('real')]);
  });

  it('sends the others of a batch in which one is refused', async () => {
    const a = await signedIn();
    await a.addRide(ride('good'));
    // A type that local code has never written: legal in the table, unknown to the server.
    const odd: SyncOpLogEntry = {
      opId: 'upsert:5-0-x',
      hlc: '5-0-x',
      entityType: 'ride_segment',
      entityId: 'sk:segment:jp:odd',
      op: 'upsert',
      payloadJson: '{}',
      syncedAt: null,
      createdAt: '2026-01-01T00:00:00.000Z',
    };
    await createJourneyDb(a.driver).insert(syncOpLog).values(odd);
    for (const _again of [1, 2]) {
      const { held } = await a.sync();
      expect(held).toMatchObject([{ opId: odd.opId, code: 'UNSUPPORTED_ENTITY_TYPE' }]);
    }
    expect((await a.contents()).opLog.find(({ opId }) => opId === odd.opId)).toEqual(odd);
    expect((await serverContents(a)).rides).toHaveLength(1);
  });

  it('divides a batch the server finds too large, down to the one to blame', async () => {
    const a = await signedIn();
    for (let index = 0; index < 7; index += 1) {
      await a.addRide(ride(`p${index}`, { notes: index === 4 ? 'x'.repeat(5000) : null }));
    }
    const real = a.transport.push;
    a.transport.push = async (accountId, request) => {
      if (JSON.stringify(request).length > 6000) {
        throw new SyncTransportError('too-large', 'too large');
      }
      return real(accountId, request);
    };
    const { pushed, held } = await a.sync();
    expect(pushed).toBe(6);
    expect(held).toMatchObject([{ entityId: rideId('p4'), code: 'REQUEST_TOO_LARGE' }]);
  });
});

describe('clocks and identities', () => {
  it('moves operations of a clock that ran a year ahead back to the present', async () => {
    const a = await signedIn();
    const b = await signedIn(a.credentials);
    await a.addRide(ride('before'));
    a.clock.skewMs = 365 * 24 * HOUR;
    unwrap(await a.store.editRide(ride('before', { notes: 'first' })));
    unwrap(await a.store.editRide(ride('before', { notes: 'second' })));
    await a.addRide(ride('removed'));
    unwrap(await a.store.deleteRide(rideId('removed')));
    a.clock.skewMs = 0;
    const state = async (device: Device) =>
      (await device.contents()).rides.map(({ id, notes }) => [id, notes]);
    const before = await state(a);
    expect(await a.sync()).toMatchObject({ pushed: 5, held: [], pending: 0 });
    expect(await state(a)).toEqual(before);
    await b.sync();
    await expectConverged(a, b);
    // The other device's edits are not shut out for a year.
    server.clock.now += HOUR;
    unwrap(await b.store.editRide(ride('before', { notes: 'from b' })));
    await b.sync();
    await a.sync();
    expect(await state(a)).toEqual([[rideId('before'), 'from b']]);
    await expectConverged(a, b);
  });

  it('accepts a device clock that is far behind', async () => {
    const a = await signedIn();
    const b = await signedIn(a.credentials, { skewMs: -400 * 24 * HOUR });
    await a.addRide(ride('shared', { notes: 'a' }));
    await a.sync();
    await b.sync();
    unwrap(await b.store.editRide(ride('shared', { notes: 'b' })));
    await b.sync();
    await a.sync();
    await expectConverged(a, b);
    expect((await a.contents()).rides.map(({ notes }) => notes)).toEqual(['b']);
  });

  it('keeps the rides of two devices that share an installation ID', async () => {
    const a = await signedIn(undefined, { installationId: 'copied' });
    const b = await signedIn(a.credentials, { installationId: 'copied' });
    // Same time, counter and node: the same name for two different operations.
    await a.addRide(ride('on-a'));
    await b.addRide(ride('on-b'));
    await a.sync();
    await b.sync();
    expect(await ensureInstallationId(b.driver)).not.toBe('copied');
    // Still open under the old ID, as the app is until it restarts.
    await a.addRide(ride('on-a-2'));
    await b.addRide(ride('on-b-2'));
    await b.sync();
    await a.sync();
    await b.sync();
    await a.sync();
    await expectConverged(a, b);
    expect((await a.contents()).rides).toHaveLength(4);
  });
});

describe('accounts', () => {
  it('keeps the data of two accounts apart', async () => {
    const [a, b] = [await signedIn(), await signedIn()];
    await a.addRide(ride('of-a'));
    await b.addRide(ride('of-b'));
    await a.sync();
    await b.sync();
    expect((await serverContents(a)).rides.map(({ id }) => id)).toEqual([rideId('of-a')]);
    expect((await serverContents(b)).rides.map(({ id }) => id)).toEqual([rideId('of-b')]);
    // Another tab signs in as b while this one still believes to be a.
    await a.accounts.signIn(b.credentials);
    const request = { protocolVersion: 1, deviceId: 'x', cursor: null, limit: 10 } as const;
    await expect(a.transport.pull(a.accountId, request)).rejects.toMatchObject({
      reason: 'signed-out',
    });
    await expect(a.transport.exportAccount(a.accountId)).rejects.toMatchObject({
      reason: 'signed-out',
    });
    await expect(a.transport.deleteAccount(a.accountId)).rejects.toMatchObject({
      reason: 'signed-out',
    });
  });

  it('sends nothing to another account until told to, then everything', async () => {
    const a = await signedIn();
    await a.addRide(ride('first'));
    await a.sync();
    await a.addRide(ride('second'));
    const other = await signedIn();
    await other.addRide(ride('of-other'));
    await other.sync();
    await a.accounts.signIn(other.credentials);
    const before = await a.contents();
    expect(await a.client.sync()).toEqual({
      status: 'account-changed',
      boundAccountId: a.accountId,
      accountId: other.accountId,
    });
    expect(await a.contents()).toEqual(before);

    // The change of accounts fails halfway: still wholly the old account's device.
    const binding = await a.binding();
    await withFailure(
      a.driver,
      `BEFORE INSERT ON sync_state WHEN NEW.key = 'account_id'`,
      async () => {
        await expect(a.client.sync({ switchAccount: true })).rejects.toMatchObject(interrupted);
      },
    );
    expect(await a.contents()).toEqual(before);
    expect(await a.binding()).toEqual(binding);

    expect(await a.sync({ switchAccount: true })).toMatchObject({ pushed: 2, pulled: 1 });
    await other.sync();
    await expectConverged(a, other);
    expect((await a.contents()).rides).toHaveLength(3);
  });

  it('deletes everything on the server and nothing on the device', async () => {
    const a = await signedIn();
    await a.addRide(ride('kept', { municipality: { code: '27100', name: '大阪市' } }));
    await a.sync();
    const before = await a.contents();
    const binding = await a.binding();

    expect(await a.client.deleteAccount('someone-else')).toMatchObject({ status: 'signed-out' });
    a.faults.push('request-lost');
    expect(await a.client.deleteAccount(a.accountId)).toMatchObject({ reason: 'offline' });
    // The deletion fails inside the server's transaction.
    await server.db.execute(`
      CREATE FUNCTION refuse() RETURNS trigger LANGUAGE plpgsql AS
      $$ BEGIN RAISE EXCEPTION 'interrupted'; END $$`);
    await server.db.execute(
      'CREATE TRIGGER refuse BEFORE DELETE ON auth_user FOR EACH ROW EXECUTE FUNCTION refuse()',
    );
    expect(await a.client.deleteAccount(a.accountId)).toMatchObject({
      status: 'failed',
      reason: 'server',
    });
    await server.db.execute('DROP FUNCTION refuse CASCADE');
    expect(await a.contents()).toEqual(before);
    expect(await a.binding()).toEqual(binding);
    expect((await serverContents(a)).rides).toHaveLength(1);

    expect(await a.client.deleteAccount(a.accountId)).toMatchObject({
      status: 'deleted',
      accountId: a.accountId,
      deletedOps: 1,
    });
    expect(await a.binding()).toBeNull();
    expect(await a.contents()).toEqual(withoutMarkers(before));
    expect(await a.client.sync()).toEqual({ status: 'signed-out' });
    expect(
      await server.db
        .select()
        .from(schema.syncOps)
        .where(eq(schema.syncOps.accountId, a.accountId)),
    ).toEqual([]);

    const next = newCredentials();
    await a.accounts.signUp(next);
    expect(await a.sync()).toMatchObject({ pushed: 1 });
    const second = await signedIn(next);
    await second.sync();
    await expectConverged(a, second);
  });

  it('leaves the device as it was when only the local part of a deletion fails', async () => {
    const a = await signedIn();
    await a.addRide(ride('kept'));
    await a.sync();
    const [before, binding] = [await a.contents(), await a.binding()];
    await withFailure(
      a.driver,
      `BEFORE DELETE ON sync_state WHEN OLD.key = 'account_id'`,
      async () => {
        await expect(a.client.deleteAccount(a.accountId)).rejects.toMatchObject(interrupted);
      },
    );
    expect([await a.contents(), await a.binding()]).toEqual([before, binding]);
    // The next account is a different one, so the usual question comes up.
    await a.accounts.signUp(newCredentials());
    expect(await a.client.sync()).toMatchObject({ status: 'account-changed' });
    expect(await a.sync({ switchAccount: true })).toMatchObject({ pushed: 1 });
  });

  it('exports a backup that another installation can restore', async () => {
    const a = await signedIn();
    await a.addRide(ride('one', { municipality: { code: '27100', name: '大阪市' } }));
    await a.sync();
    const result = await a.client.exportAccount();
    if (result.status !== 'exported') {
      throw new Error(result.status);
    }
    expect(result.data.account).toMatchObject({ email: a.credentials.email });
    expect(result.data.devices).toMatchObject([{ deviceId: await ensureInstallationId(a.driver) }]);
    const other = await openDevice(server);
    unwrap(await other.store.restoreBackup({ backup: result.data.backup, confirmReplace: true }));
    expect(await other.contents()).toEqual(await a.contents());
    await a.accounts.signOut();
    expect(await a.client.exportAccount()).toEqual({ status: 'signed-out' });
  });
});

describe('server log and tables', () => {
  it('hold what the merge rule of the contract says', async () => {
    const a = await signedIn();
    await a.addRide(ride('x', { notes: '1' }));
    unwrap(await a.store.editRide(ride('x', { notes: '2' })));
    await a.sync();
    const { opLog, rides } = await serverContents(a);
    const [winner] = resolveSyncOps(opLog.map(({ syncedAt: _syncedAt, ...op }) => op));
    expect(JSON.parse(winner?.winner.payloadJson as string).ride).toEqual(rides[0]);
  });
});
