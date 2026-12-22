/** What this installation knows about its own identity and about the account it syncs with. */
import { asSyncCursor, type SyncCursor } from '@senkiro/contracts';
import { eq, inArray, isNotNull } from 'drizzle-orm';
import { createJourneyDb, type JourneyDb } from './db.ts';
import { INSTALLATION_ID_KEY, initializeJourneySchema } from './ddl.ts';
import type { LocalDbConnection, LocalDbDriver } from './driver.ts';
import { syncOpLog, syncState } from './schema.ts';

const ACCOUNT_KEY = 'account_id';
const BINDING_KEY = 'binding_id';
const CURSOR_KEY = 'cursor';
const UNREADABLE_KEY = 'unreadable_ops';

/**
 * 128 random bits in the character set of HLC node IDs. Platforms without
 * `crypto.getRandomValues` pass a generator of their own.
 */
export function createInstallationId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

async function readState(db: JourneyDb): Promise<Map<string, string>> {
  const rows = await db.select().from(syncState);
  return new Map(rows.map(({ key, value }) => [key, value]));
}

async function writeState(db: JourneyDb, key: string, value: string): Promise<void> {
  await db
    .insert(syncState)
    .values({ key, value })
    .onConflictDoUpdate({ target: syncState.key, set: { value } });
}

/**
 * The node ID for this installation's operations, generated once and kept across restores.
 * Call it before `openJourneyStore` and pass the result as `nodeId`: two devices that share a
 * node ID can mint the same `opId` for different operations.
 */
export async function ensureInstallationId(
  driver: LocalDbDriver,
  createId: () => string = createInstallationId,
): Promise<string> {
  await initializeJourneySchema(driver);
  return driver.transaction((connection) => requireInstallationId(connection, createId));
}

export async function requireInstallationId(
  connection: LocalDbConnection,
  createId: () => string = createInstallationId,
): Promise<string> {
  const db = createJourneyDb(connection);
  const stored = (await readState(db)).get(INSTALLATION_ID_KEY);
  return stored ?? replaceInstallationId(connection, createId());
}

/** For a copied profile, where two installations found out that they share one ID. */
export async function replaceInstallationId(
  connection: LocalDbConnection,
  id: string,
): Promise<string> {
  if (!/^[A-Za-z0-9_]+$/.test(id)) {
    throw new Error('An installation ID may only contain letters, digits, and underscores.');
  }
  await writeState(createJourneyDb(connection), INSTALLATION_ID_KEY, id);
  return id;
}

export interface SyncBinding {
  accountId: string;
  /**
   * New for every binding. Work that spans several transactions compares it to notice that
   * the log was replaced or bound to another account in the meantime.
   */
  bindingId: string;
  cursor: SyncCursor | null;
}

export async function readSyncBinding(connection: LocalDbConnection): Promise<SyncBinding | null> {
  const state = await readState(createJourneyDb(connection));
  const accountId = state.get(ACCOUNT_KEY);
  const bindingId = state.get(BINDING_KEY);
  const cursor = state.get(CURSOR_KEY);
  return accountId === undefined || bindingId === undefined
    ? null
    : { accountId, bindingId, cursor: cursor === undefined ? null : asSyncCursor(cursor) };
}

/** Forgets what the server has, so that everything is sent and read again. Keeps all data. */
export async function resetSyncProgress(connection: LocalDbConnection): Promise<void> {
  const db = createJourneyDb(connection);
  await db.delete(syncState).where(inArray(syncState.key, [CURSOR_KEY]));
  await db.update(syncOpLog).set({ syncedAt: null }).where(isNotNull(syncOpLog.syncedAt));
}

/** After an account deletion, or before joining another account. Keeps all journey data. */
export async function clearSyncBinding(connection: LocalDbConnection): Promise<void> {
  await resetSyncProgress(connection);
  await createJourneyDb(connection)
    .delete(syncState)
    .where(inArray(syncState.key, [ACCOUNT_KEY, BINDING_KEY]));
}

/** Joins an account, starting over unless the installation already belongs to it. */
export async function bindSyncAccount(
  connection: LocalDbConnection,
  accountId: string,
  createId: () => string = createInstallationId,
): Promise<{ binding: SyncBinding; isNew: boolean }> {
  const current = await readSyncBinding(connection);
  if (current?.accountId === accountId) {
    return { binding: current, isNew: false };
  }
  await clearSyncBinding(connection);
  const db = createJourneyDb(connection);
  const binding: SyncBinding = { accountId, bindingId: createId(), cursor: null };
  await writeState(db, ACCOUNT_KEY, accountId);
  await writeState(db, BINDING_KEY, binding.bindingId);
  return { binding, isNew: true };
}

/** Call it in the transaction that stores the page the cursor came with. */
export async function saveSyncCursor(
  connection: LocalDbConnection,
  cursor: SyncCursor,
): Promise<void> {
  await writeState(createJourneyDb(connection), CURSOR_KEY, cursor);
}

/** `opId`s that would decide what an entity looks like, if this app version could read them. */
export async function readUnreadableOps(connection: LocalDbConnection): Promise<string[]> {
  const stored = (await readState(createJourneyDb(connection))).get(UNREADABLE_KEY);
  return stored === undefined ? [] : (JSON.parse(stored) as string[]);
}

export async function saveUnreadableOps(
  connection: LocalDbConnection,
  opIds: readonly string[],
): Promise<void> {
  const db = createJourneyDb(connection);
  if (opIds.length === 0) {
    await db.delete(syncState).where(eq(syncState.key, UNREADABLE_KEY));
  } else {
    await writeState(db, UNREADABLE_KEY, JSON.stringify(opIds));
  }
}
