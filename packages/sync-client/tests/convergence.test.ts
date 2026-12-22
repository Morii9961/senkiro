import { resolveSyncOps, type SyncOpLogEntry } from '@senkiro/contracts';
import { ensureInstallationId } from '@senkiro/local-db';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  type Device,
  type Fault,
  newCredentials,
  openDevice,
  ride,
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

/** mulberry32: the same seed always gives the same history. */
function createRandom(seed: number) {
  let state = seed;
  const next = () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const below = (limit: number) => Math.floor(next() * limit);
  return { below, pick: <T>(values: readonly T[]) => values[below(values.length)] as T };
}
type Random = ReturnType<typeof createRandom>;

const PLACES = ['27100', '26100', '28100'];

function randomRide(random: Random, slug: string) {
  return ride(slug, {
    travelDate: `2026-11-1${random.below(8)}`,
    notes: `note ${random.below(1_000_000)}`,
    municipality:
      random.below(3) === 0
        ? null
        : { code: random.pick(PLACES), name: `name ${random.below(1000)}` },
  });
}

/** One thing a person does, on whatever this device shows at the moment. */
async function write(random: Random, device: Device, step: number, tally: Map<string, number>) {
  const { rides, tickets } = await device.contents();
  const target = rides.length === 0 ? null : random.pick(rides);
  const roll = target === null ? 0 : random.below(12);
  let action: string;
  if (target === null || roll < 4) {
    action = 'add';
    const legs = Array.from({ length: 1 + random.below(2) }, (_unused, leg) =>
      randomRide(random, `s${step}-${leg}`),
    );
    const [first] = legs as [(typeof legs)[number]];
    unwrap(
      await device.store.confirmRides({
        confirmationKey: `step ${step}`,
        travelDate: first.ride.travelDate,
        legs: legs as [typeof first],
      }),
    );
  } else if (roll < 7) {
    action = 'edit';
    unwrap(await device.store.editRide(randomRide(random, target.id.split(':')[3] as string)));
  } else if (roll < 9) {
    // Nothing is left to undo once everything about the ride has been undone.
    const { ok } = await device.store.undoRide(target.id);
    action = ok ? 'undo' : 'nothing to undo';
  } else if (roll < 10) {
    action = 'delete';
    unwrap(await device.store.deleteRide(target.id));
  } else {
    action = 'ticket';
    unwrap(await device.store.saveTicket(ticket(`s${step}-${tickets.length}`, target.id)));
  }
  tally.set(action, (tally.get(action) ?? 0) + 1);
}

const LOCAL_FAILURES = [
  `BEFORE INSERT ON sync_state WHEN NEW.key = 'cursor'`,
  'BEFORE UPDATE ON sync_oplog',
  'BEFORE DELETE ON visited_stations',
];

/** A sync that may lose requests, answers or the database at any point. */
async function trySync(random: Random, device: Device, tally: Map<string, number>) {
  const faults: Fault[] = [null, null, null, 'request-lost', 'response-lost'];
  device.faults.push(...Array.from({ length: 6 }, () => random.pick(faults)));
  const sync = async () => {
    const { status } = await device.client.sync();
    tally.set(status, (tally.get(status) ?? 0) + 1);
  };
  if (random.below(5) === 0) {
    await withFailure(device.driver, random.pick(LOCAL_FAILURES), () =>
      sync().catch(() => {
        tally.set('database failed', (tally.get('database failed') ?? 0) + 1);
      }),
    );
  } else {
    await sync();
  }
  device.faults.length = 0;
}

const bare = ({ syncedAt: _syncedAt, ...op }: SyncOpLogEntry) => op;

describe('several devices with a random shared history', () => {
  const tally = new Map<string, number>();

  it.each([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])(
    'ends equal everywhere, seed %i',
    async (seed) => {
      const random = createRandom(seed);
      const credentials = newCredentials();
      const devices: Device[] = [];
      for (const signedIn of [true, true, false]) {
        const device = await openDevice(server, {
          pullLimit: 1 + random.below(9),
          skewMs: (random.below(9) - 4) * 60_000,
          // The third one used the app for a while before anyone thought of accounts.
          ...(signedIn ? {} : { installationId: null }),
        });
        if (signedIn) {
          await device.accounts
            .signIn(credentials)
            .catch(() => device.accounts.signUp(credentials));
        }
        devices.push(device);
      }
      const [, , late] = devices as [Device, Device, Device];
      /** Every operation that any device ever wrote. */
      const written = new Map<string, SyncOpLogEntry>();
      const lateId = await ensureInstallationId(late.driver);

      for (let step = 0; step < 70; step += 1) {
        const device = random.pick(devices);
        if (step === 35) {
          await late.accounts.signIn(credentials);
        }
        // Often no time passes at all, so that counters and node IDs have to decide.
        server.clock.now += random.pick([0, 0, 1, 40_000, 7_200_000]);
        if (random.below(20) === 0) {
          device.clock.skewMs = (random.below(9) - 4) * 60_000;
        }
        if (random.below(3) > 0) {
          await write(random, device, step, tally);
          for (const op of (await device.contents()).opLog) {
            written.set(op.opId.replace(/web_journey$/, lateId), op);
          }
        } else if (random.below(3) === 0) {
          await Promise.all(devices.map((each) => trySync(random, each, tally)));
        } else {
          await trySync(random, device, tally);
        }
      }

      for (const device of [...devices, ...devices]) {
        expect(await device.sync()).toMatchObject({ held: [], unreadable: [], pending: 0 });
      }
      const expected = await serverContents(devices[0] as Device);
      for (const device of devices) {
        expect(await device.contents()).toEqual(expected);
      }

      // Nothing was lost, changed or made up on the way.
      const renamed = [...written.values()].map((op) =>
        JSON.parse(JSON.stringify(bare(op)).replaceAll('web_journey', lateId)),
      );
      expect(expected.opLog.map(bare)).toEqual(renamed.sort((a, b) => (a.opId < b.opId ? -1 : 1)));

      // The tables say what the contract's merge rule says about those operations.
      const live = resolveSyncOps(renamed).filter(({ deleted }) => !deleted);
      const alive = live.filter(({ entityType }) => entityType === 'ride');
      expect(expected.rides).toEqual(
        alive.map(({ winner }) => JSON.parse(winner.payloadJson as string).ride),
      );
      const ids = new Set(alive.map(({ entityId }) => entityId));
      expect(expected.tickets.map(({ id, rideId }) => [id, rideId])).toEqual(
        live
          .filter(({ entityType }) => entityType === 'ticket')
          .map(({ winner }) => JSON.parse(winner.payloadJson as string).ticket)
          .map(({ id, rideId }) => [id, ids.has(rideId) ? rideId : null]),
      );

      // A new device gets the same from nothing but the server.
      const fresh = await openDevice(server, { pullLimit: 1 + random.below(30) });
      await fresh.accounts.signIn(credentials);
      await fresh.sync();
      expect(await fresh.contents()).toEqual(expected);
      await Promise.all([...devices, fresh].map((device) => device.close()));
    },
  );

  it('met every kind of write and every kind of failure on the way', () => {
    for (const kind of [
      ...['add', 'edit', 'undo', 'delete', 'ticket'],
      ...['synced', 'failed', 'signed-out', 'database failed'],
    ]) {
      expect(tally.get(kind) ?? 0, kind).toBeGreaterThan(5);
    }
  });
});
