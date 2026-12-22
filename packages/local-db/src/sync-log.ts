/**
 * Repairs of operations that no server has seen yet. Each function runs inside the caller's
 * transaction, so a failure leaves the log exactly as it was.
 */
import {
  compareSyncOps,
  type HlcTimestamp,
  isHlcTooFarAhead,
  parseHlc,
  readHlcTimestamp,
  type SyncOp,
  type SyncOpLogEntry,
} from '@senkiro/contracts';
import { and, eq, inArray, isNull, sql } from 'drizzle-orm';
import { createJourneyDb, type JourneyDb } from './db.ts';
import type { LocalDbConnection } from './driver.ts';
import { syncOpLog } from './schema.ts';
import { replaceInstallationId, requireInstallationId } from './sync-state.ts';

/** Node IDs that every installation used before `ensureInstallationId` existed. */
export const SHARED_NODE_IDS: readonly string[] = ['web_journey', 'web_probe'];

type OpHead = Pick<SyncOpLogEntry, 'opId' | 'hlc' | 'entityType' | 'entityId' | 'op' | 'syncedAt'>;

function readHeads(db: JourneyDb): Promise<OpHead[]> {
  const { opId, hlc, entityType, entityId, op, syncedAt } = syncOpLog;
  return db.select({ opId, hlc, entityType, entityId, op, syncedAt }).from(syncOpLog);
}

function requireTimestamp(hlc: string): HlcTimestamp {
  const timestamp = readHlcTimestamp(hlc);
  if (timestamp === null) {
    throw new Error(`Invalid sync HLC: ${hlc}`);
  }
  return timestamp;
}

/** Gives operations a new HLC and `opId`, and follows the references that undo entries hold. */
async function reissue(db: JourneyDb, hlcs: ReadonlyMap<OpHead, string>): Promise<void> {
  if (hlcs.size === 0) {
    return;
  }
  const renamed = new Map<string, string>();
  for (const [{ opId, op }, hlc] of hlcs) {
    const next = `${op}:${hlc}`;
    renamed.set(opId, next);
    await db.update(syncOpLog).set({ opId: next, hlc }).where(eq(syncOpLog.opId, opId));
  }
  const undone = await db
    .select({ opId: syncOpLog.opId, payloadJson: syncOpLog.payloadJson })
    .from(syncOpLog)
    .where(
      and(
        isNull(syncOpLog.syncedAt),
        sql`json_extract(${syncOpLog.payloadJson}, '$.action') = 'undo'`,
      ),
    );
  for (const { opId, payloadJson } of undone) {
    const payload = JSON.parse(payloadJson as string) as { reverses?: string };
    const reverses = renamed.get(payload.reverses ?? '');
    if (reverses !== undefined) {
      await db
        .update(syncOpLog)
        .set({ payloadJson: JSON.stringify({ ...payload, reverses }) })
        .where(eq(syncOpLog.opId, opId));
    }
  }
}

/**
 * Moves unsent operations from a shared node ID to this installation's own, keeping time and
 * counter and therefore their order. Returns how many changed.
 */
export async function rekeySharedOps(
  connection: LocalDbConnection,
  installationId: string,
): Promise<number> {
  const db = createJourneyDb(connection);
  const heads = await readHeads(db);
  const shared = new Set(SHARED_NODE_IDS);
  // Equal time and counter are ordered by node ID, which is about to change. One log never
  // produces that for one entity; if a crafted backup did, those operations keep their names.
  const position = ({ hlc, entityType, entityId }: OpHead) => {
    const { timeMs, counter } = requireTimestamp(hlc);
    return `${timeMs}-${counter}-${entityType}-${entityId}`;
  };
  const occupied = new Map<string, number>();
  for (const head of heads) {
    const key = position(head);
    occupied.set(key, (occupied.get(key) ?? 0) + 1);
  }
  const hlcs = new Map<OpHead, string>();
  for (const head of heads) {
    const parsed = parseHlc(head.hlc);
    if (
      parsed !== null &&
      head.syncedAt === null &&
      shared.has(parsed.nodeId) &&
      occupied.get(position(head)) === 1
    ) {
      hlcs.set(head, `${parsed.time}-${parsed.counter}-${installationId}`);
    }
  }
  await reissue(db, hlcs);
  return hlcs.size;
}

/**
 * Takes one operation out of another's way: same time and counter under a fresh node ID. For an
 * `opId` that names something else on the server. If it was made here, another installation has
 * our ID, as copied browser profiles do; the fresh one then becomes ours.
 */
export async function rekeyConflictingOp(
  connection: LocalDbConnection,
  opId: string,
  nodeId: string,
): Promise<void> {
  const db = createJourneyDb(connection);
  const head = (await readHeads(db)).find((row) => row.opId === opId);
  const parsed = head === undefined ? null : parseHlc(head.hlc);
  if (head === undefined || parsed === null) {
    throw new Error('The conflicting operation is no longer in the log.');
  }
  if (parsed.nodeId === (await requireInstallationId(connection))) {
    await replaceInstallationId(connection, nodeId);
  }
  await db.update(syncOpLog).set({ syncedAt: null }).where(eq(syncOpLog.opId, opId));
  await reissue(db, new Map([[head, `${parsed.time}-${parsed.counter}-${nodeId}`]]));
}

/**
 * Brings back unsent operations written while the device clock ran far ahead. They move to the
 * reference time, in their order and after everything else in the log, so each entity keeps the
 * state it has now. Without this every later operation would inherit the future timestamp, too.
 * Returns how many changed; 0 as well when an already synced operation is itself in the future,
 * because nothing can be placed after that one yet.
 */
export async function repairFutureClock(
  connection: LocalDbConnection,
  installationId: string,
  referenceMs: number,
): Promise<number> {
  const db = createJourneyDb(connection);
  const future: OpHead[] = [];
  let last = { timeMs: Math.trunc(referenceMs), counter: -1 };
  for (const head of await readHeads(db)) {
    if (isHlcTooFarAhead(head.hlc, referenceMs)) {
      if (head.syncedAt !== null) {
        return 0;
      }
      future.push(head);
      continue;
    }
    const at = requireTimestamp(head.hlc);
    if (at.timeMs > last.timeMs || (at.timeMs === last.timeMs && at.counter > last.counter)) {
      last = at;
    }
  }
  const { timeMs, counter } = last;
  await reissue(
    db,
    new Map(
      future
        .sort(compareSyncOps)
        .map((head, index) => [head, `${timeMs}-${counter + 1 + index}-${installationId}`]),
    ),
  );
  return future.length;
}

const TICKET_COLUMNS_SINCE_V2 = { fareProductKind: null, face: null, partSet: null };

/**
 * Completes unsent ticket operations from before schema version 2 with the `null` columns that
 * the migration gave their rows. The sync contract refuses them as they are.
 */
export async function completeLegacyTicketOps(connection: LocalDbConnection): Promise<number> {
  const db = createJourneyDb(connection);
  const rows = await db
    .select({ opId: syncOpLog.opId, payloadJson: syncOpLog.payloadJson })
    .from(syncOpLog)
    .where(
      and(
        isNull(syncOpLog.syncedAt),
        eq(syncOpLog.entityType, 'ticket'),
        eq(syncOpLog.op, 'upsert'),
      ),
    );
  let changed = 0;
  for (const { opId, payloadJson } of rows) {
    const payload: unknown = payloadJson === null ? null : JSON.parse(payloadJson);
    if (typeof payload !== 'object' || payload === null) {
      continue;
    }
    const { action, ticket } = payload as { action?: unknown; ticket?: unknown };
    const target = action === 'collect' ? ticket : payload;
    if (
      typeof target !== 'object' ||
      target === null ||
      Object.keys(TICKET_COLUMNS_SINCE_V2).every((key) => Object.hasOwn(target, key))
    ) {
      continue;
    }
    const complete = { ...TICKET_COLUMNS_SINCE_V2, ...target };
    await db
      .update(syncOpLog)
      .set({
        payloadJson: JSON.stringify(
          action === 'collect' ? { ...payload, ticket: complete } : complete,
        ),
      })
      .where(eq(syncOpLog.opId, opId));
    changed += 1;
  }
  return changed;
}

export interface UnsyncedOp {
  opId: string;
  payloadLength: number;
}

/** Everything the server has not confirmed, oldest first, without the payloads. */
export async function listUnsyncedOps(connection: LocalDbConnection): Promise<UnsyncedOp[]> {
  const { opId, hlc } = syncOpLog;
  const rows = await createJourneyDb(connection)
    .select({
      opId,
      hlc,
      payloadLength: sql<number>`coalesce(length(${syncOpLog.payloadJson}), 0)`,
    })
    .from(syncOpLog)
    .where(isNull(syncOpLog.syncedAt));
  return rows
    .sort(compareSyncOps)
    .map((row) => ({ opId: row.opId, payloadLength: row.payloadLength }));
}

/** The named operations that exist, in the order asked for. */
export async function readSyncOps(
  connection: LocalDbConnection,
  opIds: readonly string[],
): Promise<SyncOpLogEntry[]> {
  const rows = new Map<string, SyncOpLogEntry>();
  const db = createJourneyDb(connection);
  for (let index = 0; index < opIds.length; index += 500) {
    const chunk = opIds.slice(index, index + 500);
    for (const row of await db.select().from(syncOpLog).where(inArray(syncOpLog.opId, chunk))) {
      rows.set(row.opId, row);
    }
  }
  return opIds.flatMap((opId) => rows.get(opId) ?? []);
}

export async function markOpsSynced(
  connection: LocalDbConnection,
  opIds: readonly string[],
  syncedAt: string,
): Promise<void> {
  const db = createJourneyDb(connection);
  for (let index = 0; index < opIds.length; index += 500) {
    await db
      .update(syncOpLog)
      .set({ syncedAt })
      .where(inArray(syncOpLog.opId, opIds.slice(index, index + 500)));
  }
}

/** Rides among `rideIds` of which the log only ever held synthetic states. */
export async function findSyntheticRides(
  connection: LocalDbConnection,
  rideIds: readonly string[],
): Promise<Set<string>> {
  if (rideIds.length === 0) {
    return new Set();
  }
  const rows = await createJourneyDb(connection)
    .select({ id: syncOpLog.entityId })
    .from(syncOpLog)
    .where(
      and(
        eq(syncOpLog.entityType, 'ride'),
        eq(syncOpLog.op, 'upsert'),
        inArray(syncOpLog.entityId, [...new Set(rideIds)]),
      ),
    )
    .groupBy(syncOpLog.entityId)
    .having(
      sql`min(json_extract(${syncOpLog.payloadJson}, '$.ride.provenance.dataNature') IS 'synthetic') = 1`,
    );
  return new Set(rows.map(({ id }) => id));
}

/** Strips the local marker, which other replicas do not share. */
export function toSyncOp({ syncedAt: _syncedAt, ...op }: SyncOpLogEntry): SyncOp {
  return op;
}
