import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import {
  makeLocalizedNames,
  type RideUpsertPayload,
  type SkId,
  type SyncOpLogEntry,
} from '@senkiro/contracts';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { type AppOptions, createApp } from '../src/app.ts';
import type { AuthConfig } from '../src/auth.ts';
import type { Database } from '../src/db/database.ts';
import * as schema from '../src/db/schema.ts';
import { createLog } from '../src/log.ts';

export const MIGRATIONS = fileURLToPath(new URL('../drizzle', import.meta.url));
export const NOW = Date.parse('2026-12-22T00:00:00Z');

export interface TestDatabase {
  db: Database;
  close(): Promise<void>;
}

export async function openTestDatabase(): Promise<TestDatabase> {
  const client = new PGlite();
  const db = drizzle(client, { schema });
  await migrate(db, { migrationsFolder: MIGRATIONS });
  return { db: db as unknown as Database, close: () => client.close() };
}

/** A random address in a reserved domain; nothing here belongs to a real account. */
export const fakeEmail = () => `${crypto.randomUUID()}@example.test`;

export const fakePassword = () => randomBytes(12).toString('hex');

export async function insertUser(db: Database): Promise<string> {
  const id = crypto.randomUUID();
  await db.insert(schema.user).values({ id, name: '', email: fakeEmail() });
  return id;
}

export const rideId = (slug: string): SkId<'ride'> => `sk:ride:jp:${slug}`;

export function ridePayload(
  id: SkId<'ride'>,
  ride: Partial<RideUpsertPayload['ride']> = {},
): RideUpsertPayload {
  return {
    ride: {
      id,
      externalIds: {},
      names: makeLocalizedNames(),
      provenance: {
        sourceIds: ['sk:source:jp:test-fixture'],
        dataNature: 'manual-verified',
        lastVerifiedAt: null,
      },
      validFrom: null,
      validTo: null,
      travelDate: '2026-12-01',
      originStationId: 'sk:station:jp:test-a',
      destinationStationId: 'sk:station:jp:test-b',
      segmentIds: [],
      lineId: null,
      vehicleSeriesId: null,
      trainNumber: null,
      farePaidYen: null,
      notes: null,
      createdAt: '2026-12-01T00:00:00.000Z',
      updatedAt: '2026-12-01T00:00:00.000Z',
      ...ride,
    },
    segments: [],
    visits: [],
    municipalityVisits: [],
  };
}

let counter = 0;

export function rideOp(overrides: Partial<SyncOpLogEntry> = {}): SyncOpLogEntry {
  counter += 1;
  const hlc = overrides.hlc ?? `${NOW - 86_400_000}-${counter}-node_a`;
  const entityId = overrides.entityId ?? rideId(`test-${counter}`);
  const op = overrides.op ?? 'upsert';
  return {
    opId: `${op}:${hlc}`,
    hlc,
    entityType: 'ride',
    entityId,
    op,
    payloadJson: op === 'delete' ? null : JSON.stringify(ridePayload(entityId as SkId<'ride'>)),
    syncedAt: null,
    createdAt: '2026-12-21T00:00:00.000Z',
    ...overrides,
  };
}

export const ORIGIN = 'http://localhost:5173';
export const API_URL = 'http://localhost:8787';

export interface TestServer {
  app: ReturnType<typeof createApp>;
  /** Everything written to the log so far. */
  lines: string[];
}

export function startTestApp(
  db: Database,
  options: Partial<Omit<AppOptions, 'auth'>> & { auth?: Partial<AuthConfig> } = {},
): TestServer {
  const lines: string[] = [];
  // Better Auth counts in one map per process, so every server gets an address of its own.
  const address = `10.${[...randomBytes(3)].join('.')}`;
  const app = createApp({
    db,
    log: createLog((line) => lines.push(line)),
    clientIp: () => address,
    now: () => NOW,
    ...options,
    auth: {
      publicUrl: API_URL,
      secret: randomBytes(32).toString('hex'),
      webOrigins: [ORIGIN],
      passkeyRpId: 'localhost',
      allowSignUp: true,
      oauth: {},
      authRateLimit: { max: 10_000, windowSeconds: 60 },
      ...options.auth,
    },
  });
  return { app, lines };
}

/** Sends requests as one browser profile would: with an origin and its own cookies. */
export class TestBrowser {
  readonly cookies = new Map<string, string>();
  private readonly server: TestServer;
  private readonly origin: string | null;

  constructor(server: TestServer, origin: string | null = ORIGIN) {
    this.server = server;
    this.origin = origin;
  }

  readonly fetch = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const request = new Request(
      new URL(input instanceof Request ? input.url : input, API_URL),
      init,
    );
    if (this.origin !== null) {
      request.headers.set('origin', this.origin);
    }
    if (this.cookies.size > 0) {
      request.headers.set('cookie', [...this.cookies].map(([k, v]) => `${k}=${v}`).join('; '));
    }
    const response = await this.server.app.fetch(request);
    for (const cookie of response.headers.getSetCookie()) {
      const [pair = ''] = cookie.split(';', 1);
      const name = pair.slice(0, pair.indexOf('='));
      if (/max-age=0/i.test(cookie)) {
        this.cookies.delete(name);
      } else {
        this.cookies.set(name, pair.slice(name.length + 1));
      }
    }
    return response;
  };

  post(path: string, body: unknown, headers: Record<string, string> = {}): Promise<Response> {
    return this.fetch(path, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...headers },
      body: typeof body === 'string' ? body : JSON.stringify(body),
    });
  }

  async signUp(email = fakeEmail(), password = fakePassword()) {
    const response = await this.post('/api/auth/sign-up/email', { email, password, name: 'x' });
    const { user } = (await response.json()) as { user: { id: string } };
    return { email, password, accountId: user.id, response };
  }
}
