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
import type { Database } from '../src/db/database.ts';
import * as schema from '../src/db/schema.ts';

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
