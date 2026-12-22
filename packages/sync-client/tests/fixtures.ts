import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { type AuthConfig, createApp, createLog, type Database, schema } from '@senkiro/api';
import {
  COMMEMORATIVE_WATERMARK,
  type CommemorativeTicket,
  type JourneyResult,
  type JourneyRideInput,
  makeLocalizedNames,
  type SkId,
} from '@senkiro/contracts';
import { type JourneyStoreOptions, openJourneyStore } from '@senkiro/journey-store';
import {
  ensureInstallationId,
  type JourneyBackup,
  type LocalDbDriver,
  readSyncBinding,
} from '@senkiro/local-db';
import { openNodeLocalDb } from '@senkiro/local-db/node';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { expect } from 'vitest';
import {
  createAccountClient,
  createHttpTransport,
  createSyncClient,
  type SyncClientOptions,
  type SyncOutcome,
  type SyncReport,
} from '../src/index.ts';

export const API_URL = 'http://localhost:8787';
export const START = Date.parse('2026-12-01T00:00:00Z');

export interface TestServer {
  db: Database;
  client: PGlite;
  /** Server time; tests move it. */
  clock: { now: number };
  fetch(request: Request): Promise<Response>;
  /** JSON bodies of all pushes, as sent. */
  pushed: string[];
  close(): Promise<void>;
}

export async function startServer(oauth: AuthConfig['oauth'] = {}): Promise<TestServer> {
  const client = new PGlite();
  const db = drizzle(client, { schema }) as unknown as Database;
  await migrate(drizzle(client), {
    migrationsFolder: fileURLToPath(new URL('../../../apps/api/drizzle', import.meta.url)),
  });
  const clock = { now: START };
  const limit = { max: 1_000_000, windowMs: 60_000 };
  // The accounts library counts in one map per process, so every server has its own address.
  const address = `10.${[...randomBytes(3)].join('.')}`;
  const app = createApp({
    db,
    log: createLog(() => {}),
    clientIp: () => address,
    now: () => clock.now,
    limits: { perIp: limit, syncPerAccount: limit, accountDataPerAccount: limit },
    auth: {
      publicUrl: API_URL,
      secret: randomBytes(32).toString('hex'),
      webOrigins: [],
      passkeyRpId: 'localhost',
      allowSignUp: true,
      oauth,
      authRateLimit: { max: 1_000_000, windowSeconds: 60 },
    },
  });
  const pushed: string[] = [];
  return {
    db,
    client,
    clock,
    pushed,
    async fetch(request) {
      if (request.url.endsWith('/api/sync/push')) {
        pushed.push(await request.clone().text());
      }
      return app.fetch(request);
    },
    close: () => client.close(),
  };
}

export const newCredentials = () => ({
  email: `${crypto.randomUUID()}@example.test`,
  password: randomBytes(12).toString('hex'),
});

/** What happens to the next requests: `null` lets one through. */
export type Fault = 'request-lost' | 'response-lost' | null;

export function unwrap<T>(result: JourneyResult<T>): T {
  if (!result.ok) {
    throw new Error(`${result.code}: ${result.message}`);
  }
  return result.value;
}

export function assertSynced(outcome: SyncOutcome): SyncReport {
  if (outcome.status !== 'synced') {
    throw new Error(JSON.stringify(outcome));
  }
  return outcome;
}

export type DeviceOptions = Omit<Partial<SyncClientOptions>, 'driver'> &
  Pick<JourneyStoreOptions, 'catalogs'> & {
    /** Milliseconds this device's clock is ahead of the server's. */
    skewMs?: number;
    /** `null` opens the store the way the app did before installation IDs existed. */
    installationId?: string | null;
    driver?: LocalDbDriver;
  };

/** One browser profile: its own database, journey store, cookies and clock. */
export async function openDevice(server: TestServer, options: DeviceOptions = {}) {
  const { skewMs = 0, installationId, catalogs = [], ...clientOptions } = options;
  const driver = options.driver ?? (await openNodeLocalDb());
  const clock = { skewMs };
  const now = () => server.clock.now + clock.skewMs;
  const nodeId =
    installationId === null
      ? 'web_journey'
      : await ensureInstallationId(driver, installationId ? () => installationId : undefined);
  const store = await openJourneyStore(driver, { nodeId, now, catalogs });
  const cookies = new Map<string, string>();
  const faults: Fault[] = [];

  const browserFetch = async (input: string | URL | Request, init?: RequestInit) => {
    const request = new Request(input, init);
    request.headers.set('origin', API_URL);
    if (cookies.size > 0) {
      request.headers.set('cookie', [...cookies].map(([k, v]) => `${k}=${v}`).join('; '));
    }
    const fault = faults.shift() ?? null;
    if (fault === 'request-lost') {
      throw new TypeError('fetch failed');
    }
    const response = await server.fetch(request);
    if (fault === 'response-lost') {
      throw new TypeError('fetch failed');
    }
    for (const cookie of response.headers.getSetCookie()) {
      const [pair = ''] = cookie.split(';', 1);
      const name = pair.slice(0, pair.indexOf('='));
      if (/max-age=0/i.test(cookie)) {
        cookies.delete(name);
      } else {
        cookies.set(name, pair.slice(name.length + 1));
      }
    }
    return response;
  };
  const http = { baseUrl: API_URL, fetch: browserFetch as typeof fetch };
  const transport = options.transport ?? createHttpTransport(http);
  const client = createSyncClient({ now, ...clientOptions, driver, transport });

  return {
    driver,
    store,
    client,
    transport,
    accounts: createAccountClient(http),
    clock,
    cookies,
    faults,
    /** Syncs and insists that it worked. */
    sync: async (syncOptions?: { switchAccount?: boolean }) =>
      assertSynced(await client.sync(syncOptions)),
    contents: async (): Promise<JourneyBackup> => {
      const { text } = unwrap(await store.exportBackup('json')) as { text: string };
      return JSON.parse(text);
    },
    binding: () => readSyncBinding(driver),
    addRide: async (input: JourneyRideInput) =>
      unwrap(
        await store.confirmRides({
          confirmationKey: crypto.randomUUID(),
          travelDate: input.ride.travelDate,
          legs: [input],
        }),
      ),
    close: () => driver.close(),
  };
}

export type Device = Awaited<ReturnType<typeof openDevice>>;

/** The JSON backup inside the server's account export. */
export async function serverContents(device: Device): Promise<JourneyBackup> {
  const result = await device.client.exportAccount();
  if (result.status !== 'exported') {
    throw new Error(JSON.stringify(result));
  }
  return JSON.parse(result.data.backup.text);
}

export const rideId = (slug: string): SkId<'ride'> => `sk:ride:jp:${slug}`;
export const ticketId = (slug: string): SkId<'ticket'> => `sk:ticket:jp:${slug}`;
const station = (slug: string): SkId<'station'> => `sk:station:jp:test-${slug}`;

export interface RideOptions {
  travelDate?: string;
  notes?: string | null;
  /** Name of the municipality with this code that the ride brings along. */
  municipality?: { code: string; name: string } | null;
  synthetic?: boolean;
}

export function ride(
  slug: string,
  {
    travelDate = '2026-11-15',
    notes = null,
    municipality = null,
    synthetic = false,
  }: RideOptions = {},
): JourneyRideInput {
  const id = rideId(slug);
  const [from, to] = [station('a'), station('b')];
  const segmentId = 'sk:segment:jp:test-ab' as const;
  return {
    ride: {
      id,
      externalIds: {},
      names: makeLocalizedNames(),
      provenance: {
        sourceIds: ['sk:source:user:self-reported'],
        dataNature: synthetic ? 'synthetic' : 'unknown',
        lastVerifiedAt: null,
      },
      validFrom: null,
      validTo: null,
      travelDate,
      originStationId: from,
      destinationStationId: to,
      segmentIds: [segmentId],
      lineId: null,
      vehicleSeriesId: null,
      trainNumber: null,
      farePaidYen: 180,
      notes,
      createdAt: `${travelDate}T10:00:00.000Z`,
      updatedAt: `${travelDate}T10:00:00.000Z`,
    },
    segments: [{ rideId: id, segmentId, direction: 'forward', operatingKm: 3.2 }],
    visits: [
      { rideId: id, stationId: from, visitKind: 'boarded' },
      { rideId: id, stationId: to, visitKind: 'alighted' },
    ],
    municipalities:
      municipality === null
        ? []
        : [
            {
              stationId: from,
              municipalityCode: municipality.code,
              names: makeLocalizedNames({ ja: municipality.name }),
              prefectureCode: municipality.code.slice(0, 2),
            },
          ],
  };
}

export function ticket(slug: string, forRide: SkId<'ride'> | null): CommemorativeTicket {
  return {
    id: ticketId(slug),
    externalIds: {},
    names: makeLocalizedNames(),
    provenance: { sourceIds: [], dataNature: 'unknown', lastVerifiedAt: null },
    validFrom: null,
    validTo: null,
    rideId: forRide,
    templateId: 'jnr-seiji',
    displayOrigin: makeLocalizedNames({ ja: '大阪' }),
    displayDestination: makeLocalizedNames({ ja: '京都' }),
    travelDate: '2026-11-15',
    seatClassLabel: null,
    fareProductKind: null,
    face: null,
    partSet: null,
    nonValidWatermark: COMMEMORATIVE_WATERMARK,
    allowsBarcode: false,
  };
}

/** Makes statements fail inside whatever transaction runs `work`, then removes the trigger. */
export async function withFailure(
  driver: LocalDbDriver,
  trigger: string,
  work: () => Promise<void>,
): Promise<void> {
  await driver.execute(
    `CREATE TEMP TRIGGER fail ${trigger} BEGIN SELECT RAISE(ABORT, 'interrupted'); END`,
  );
  try {
    await work();
  } finally {
    await driver.execute('DROP TRIGGER fail');
  }
}

export const interrupted = {
  cause: { message: expect.stringContaining('interrupted') as string },
};
