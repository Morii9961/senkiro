/**
 * The per-account operation log. Every guarantee the clients rely on is decided here:
 *
 * - Sequence numbers are assigned while holding the account's row lock and become visible at
 *   the commit that releases it, so a reader who sees number N has every number below N.
 * - An operation is stored once and never rewritten; tombstones are operations and stay.
 * - Every query is scoped by the account ID of the session, never by one from the request.
 */
import {
  checkSyncOp,
  isSameSyncOp,
  SYNC_MAX_PULL_LIMIT,
  type SyncOp,
  type SyncOpLogEntry,
  type SyncOpRejection,
  type SyncPullRequest,
  type SyncPullResponse,
  type SyncPushEnvelope,
  type SyncPushOpResult,
  type SyncPushResponse,
} from '@senkiro/contracts';
import { and, eq, gt, inArray, lte, or, sql } from 'drizzle-orm';
import { type Database, sqlState } from '../db/database.ts';
import { syncAccounts, syncDevices, syncOps } from '../db/schema.ts';
import { SyncRequestError } from '../errors.ts';
import { createLogEpoch, decodeCursor, encodeCursor } from './cursor.ts';

/** A B-tree index entry holds about 2.7 kB, and `op_id` and `device_id` are indexed. */
const MAX_ID_LENGTH = 512;
/** A page stops before this many payload bytes, but always carries at least one operation. */
export const PULL_PAGE_BYTES = 8 * 1024 * 1024;

export type Clock = () => number;

type StoredOp = typeof syncOps.$inferSelect;
type StoredLog = typeof syncAccounts.$inferSelect;

const accountGone = () => new SyncRequestError('UNAUTHENTICATED', 'This account no longer exists.');

/** PostgreSQL `text` holds no NUL, and UTF-8 has no form for a lone surrogate. */
function isStorableText(value: string): boolean {
  return !value.includes('\0') && !/\p{Surrogate}/u.test(value);
}

/** Deeper than any payload of this project; SQLite's own limit on the devices is 1000. */
const MAX_PAYLOAD_DEPTH = 200;

function isTooDeep(json: string): boolean {
  let depth = 0;
  let inString = false;
  for (let index = 0; index < json.length; index += 1) {
    const char = json[index];
    if (char === '"') {
      inString = !inString;
    } else if (inString) {
      // The escaped character cannot end the string.
      index += char === '\\' ? 1 : 0;
    } else if (char === '[' || char === '{') {
      depth += 1;
      if (depth > MAX_PAYLOAD_DEPTH) {
        return true;
      }
    } else if (char === ']' || char === '}') {
      depth -= 1;
    }
  }
  return false;
}

/**
 * Refuses text the database would alter or choke on. Letting it through would turn a later
 * retry of the identical operation into a conflict, or fail the whole batch with it.
 */
function checkStorable(op: SyncOp): SyncOpRejection | null {
  for (const key of ['opId', 'hlc', 'entityId'] as const) {
    if (op[key].length > MAX_ID_LENGTH) {
      return { code: 'MALFORMED_OP', message: `${key} is longer than ${MAX_ID_LENGTH} characters` };
    }
  }
  for (const key of ['opId', 'hlc', 'entityId', 'createdAt', 'payloadJson'] as const) {
    if (!isStorableText(op[key] ?? '')) {
      return { code: 'MALFORMED_OP', message: `${key} contains text that cannot be stored` };
    }
  }
  if (op.payloadJson !== null && isTooDeep(op.payloadJson)) {
    // A device could not insert it into its log, and every later pull would fail on it.
    return {
      code: 'INVALID_PAYLOAD',
      message: `payloadJson nests over ${MAX_PAYLOAD_DEPTH} levels`,
    };
  }
  return null;
}

export function toLogEntry(row: StoredOp): SyncOpLogEntry {
  const { opId, hlc, entityType, entityId, op, payloadJson, createdAt, syncedAt } = row;
  return {
    opId,
    hlc,
    entityType,
    entityId,
    op,
    payloadJson,
    syncedAt: syncedAt.toISOString(),
    createdAt,
  };
}

function requireStorableDevice(deviceId: string): void {
  if (deviceId.length > MAX_ID_LENGTH || !isStorableText(deviceId)) {
    throw new SyncRequestError('INVALID_REQUEST', 'deviceId cannot be stored');
  }
}

/** foreign_key_violation: the account was deleted after this request's session was read. */
async function unlessAccountGone(write: PromiseLike<unknown>): Promise<void> {
  try {
    await write;
  } catch (error) {
    throw sqlState(error) === '23503' ? accountGone() : error;
  }
}

/**
 * Reads the account's log and creates it on first contact. The insert is not tried up front:
 * even `ON CONFLICT DO NOTHING` waits for a transaction that is updating the existing row, so
 * every reader would queue behind the account's writers.
 */
async function openLog(db: Database, accountId: string, lock: boolean): Promise<StoredLog> {
  const read = async () => {
    const query = db.select().from(syncAccounts).where(eq(syncAccounts.accountId, accountId));
    return (await (lock ? query.for('no key update') : query))[0];
  };
  const existing = await read();
  if (existing !== undefined) {
    return existing;
  }
  await unlessAccountGone(
    db.insert(syncAccounts).values({ accountId, logEpoch: createLogEpoch() }).onConflictDoNothing(),
  );
  const created = await read();
  if (created === undefined) {
    throw accountGone();
  }
  return created;
}

async function recordDevice(db: Database, accountId: string, deviceId: string, at: Date) {
  await unlessAccountGone(
    db
      .insert(syncDevices)
      .values({ accountId, deviceId, firstSeenAt: at, lastSeenAt: at })
      .onConflictDoUpdate({
        target: [syncDevices.accountId, syncDevices.deviceId],
        set: { lastSeenAt: at },
      }),
  );
}

export async function pushOps(
  db: Database,
  accountId: string,
  request: SyncPushEnvelope,
  now: Clock,
): Promise<SyncPushResponse> {
  const nowMs = now();
  const serverTime = new Date(nowMs);
  // Parsing payloads is the slow part, so it happens before the lock is taken.
  const verdicts = request.ops.map(
    (op) => checkSyncOp(op, nowMs) ?? checkStorable(op as unknown as SyncOp),
  );
  requireStorableDevice(request.deviceId);
  const results = await db.transaction(
    async (tx) => {
      const log = await openLog(tx, accountId, true);
      // After the account's lock, in the order the deletion takes them too.
      await recordDevice(tx, accountId, request.deviceId, serverTime);

      // An operation already stored is a duplicate even if the clock check fails today.
      const known = new Map<string, SyncOp>();
      const opIds = request.ops
        .filter(
          (_op, index) =>
            (verdicts[index]?.code ?? 'CLOCK_TOO_FAR_AHEAD') === 'CLOCK_TOO_FAR_AHEAD',
        )
        .map(({ opId }) => opId)
        .filter((opId) => opId.length <= MAX_ID_LENGTH && isStorableText(opId));
      if (opIds.length > 0) {
        const stored = await tx
          .select()
          .from(syncOps)
          .where(and(eq(syncOps.accountId, accountId), inArray(syncOps.opId, opIds)));
        for (const row of stored) {
          known.set(row.opId, toLogEntry(row));
        }
      }

      const accepted: StoredOp[] = [];
      const answers = request.ops.map((candidate, index): SyncPushOpResult => {
        const { opId } = candidate;
        const rejection = verdicts[index] ?? null;
        const op = candidate as unknown as SyncOp;
        const existing = known.get(opId);
        if (existing !== undefined && isSameSyncOp(existing, op)) {
          return { opId, status: 'duplicate' };
        }
        if (rejection !== null) {
          return { opId, status: 'rejected', ...rejection };
        }
        if (existing !== undefined) {
          return {
            opId,
            status: 'rejected',
            code: 'OP_ID_CONFLICT',
            message: 'another operation is stored under this opId',
          };
        }
        known.set(opId, op);
        accepted.push({
          accountId,
          seq: log.lastSeq + accepted.length + 1,
          opId,
          hlc: op.hlc,
          entityType: op.entityType as StoredOp['entityType'],
          entityId: op.entityId,
          op: op.op,
          payloadJson: op.payloadJson,
          createdAt: op.createdAt,
          syncedAt: serverTime,
        });
        return { opId, status: 'accepted' };
      });
      if (accepted.length > 0) {
        await tx.insert(syncOps).values(accepted);
        await tx
          .update(syncAccounts)
          .set({ lastSeq: log.lastSeq + accepted.length })
          .where(eq(syncAccounts.accountId, accountId));
      }
      return answers;
      // Each statement must see what the previous holder of the lock committed.
    },
    { isolationLevel: 'read committed' },
  );
  return { results, serverTime: serverTime.toISOString() };
}

export async function pullOps(
  db: Database,
  accountId: string,
  request: SyncPullRequest,
  now: Clock,
  pageBytes = PULL_PAGE_BYTES,
): Promise<SyncPullResponse> {
  requireStorableDevice(request.deviceId);
  const log = await openLog(db, accountId, false);
  await recordDevice(db, accountId, request.deviceId, new Date(now()));
  const after = decodeCursor(request.cursor, log);
  // `lastSeq` was committed together with the operations up to it, so this later statement
  // sees all of them. Newer ones wait for the next page.
  const page = db.$with('page').as(
    db
      .select({
        seq: syncOps.seq,
        bytes:
          sql<number>`sum(octet_length(coalesce(${syncOps.payloadJson}, ''))) over (order by ${syncOps.seq})`.as(
            'bytes',
          ),
      })
      .from(syncOps)
      .where(
        and(
          eq(syncOps.accountId, accountId),
          gt(syncOps.seq, after),
          lte(syncOps.seq, log.lastSeq),
        ),
      )
      .orderBy(syncOps.seq)
      .limit(Math.min(request.limit, SYNC_MAX_PULL_LIMIT)),
  );
  const rows = await db
    .with(page)
    .select({ row: syncOps })
    .from(page)
    .innerJoin(syncOps, and(eq(syncOps.accountId, accountId), eq(syncOps.seq, page.seq)))
    .where(or(lte(page.bytes, pageBytes), eq(page.seq, after + 1)))
    .orderBy(syncOps.seq);
  const last = rows.at(-1)?.row.seq;
  if (last === undefined) {
    if (after < log.lastSeq) {
      throw accountGone();
    }
    return { ops: [], nextCursor: request.cursor, hasMore: false };
  }
  return {
    ops: rows.map(({ row }) => toLogEntry(row)),
    nextCursor: encodeCursor(log.logEpoch, last),
    hasMore: last < log.lastSeq,
  };
}
