import {
  type AccountDeletionResponse,
  type AccountExportResponse,
  checkSyncOp,
  isRetryableSyncRejection,
  SYNC_MAX_PUSH_OPS,
  SYNC_PROTOCOL_VERSION,
  type SyncOpLogEntry,
  type SyncPushResponse,
  type SyncRejectionCode,
} from '@senkiro/contracts';
import {
  bindSyncAccount,
  clearSyncBinding,
  completeLegacyTicketOps,
  createInstallationId,
  findSyntheticRides,
  initializeJourneySchema,
  type LocalDbConnection,
  type LocalDbDriver,
  listUnsyncedOps,
  markOpsSynced,
  mergePulledOps,
  readSyncBinding,
  readSyncOps,
  reconcileLogWithTables,
  refreshSyncedMunicipalities,
  rekeyConflictingOp,
  rekeySharedOps,
  repairFutureClock,
  requireInstallationId,
  resetSyncProgress,
  type SyncBinding,
  saveSyncCursor,
  type UnsyncedOp,
} from '@senkiro/local-db';
import { type SyncFailureReason, type SyncTransport, SyncTransportError } from './transport.ts';

/** An operation that stays on this device. The data itself is untouched and still usable. */
export interface HeldOp {
  opId: string;
  entityType: SyncOpLogEntry['entityType'];
  entityId: string;
  /** `REQUEST_TOO_LARGE`: the server takes no request of this size, not even for one. */
  code: SyncRejectionCode | 'REQUEST_TOO_LARGE';
  message: string;
  /** Whether a later sync can succeed without the user changing anything. */
  retryable: boolean;
}

export interface SyncReport {
  status: 'synced';
  accountId: string;
  /** Operations the server stored or confirmed in this run. */
  pushed: number;
  /** Operations that are new to this device. */
  pulled: number;
  held: HeldOp[];
  /** Pulled operations that this app version cannot show. They are kept for a later one. */
  unreadable: string[];
  /** Written while the sync was finishing; the next one sends them. */
  pending: number;
}

export type SyncFailure = {
  status: 'failed';
  reason: SyncFailureReason;
  message: string;
  retryAfterMs: number | null;
};
export type SignedOut = { status: 'signed-out' };

export type SyncOutcome =
  | SyncReport
  | SignedOut
  /**
   * The history on this device has been synced with another account. Nothing was sent. Going
   * on with `switchAccount` uploads all of it to the account that is signed in now.
   */
  | { status: 'account-changed'; boundAccountId: string; accountId: string }
  | SyncFailure;

export interface SyncClientOptions {
  driver: LocalDbDriver;
  transport: SyncTransport;
  now?: () => number;
  /** Random IDs of letters, digits and `_`, for platforms without `crypto.getRandomValues`. */
  createId?: () => string;
  /** Operations per page, up to 500. */
  pullLimit?: number;
}

export interface SyncClient {
  /**
   * Sends local operations, then stores those of other devices. Calls that arrive while one
   * is running share a single further run, so it may be called after every write. Rejects only
   * when the local database fails; everything else is an outcome.
   *
   * Afterwards read the journey again: rides may have changed.
   */
  sync(options?: { switchAccount?: boolean }): Promise<SyncOutcome>;
  /** Everything the server holds about the signed-in account. */
  exportAccount(): Promise<
    { status: 'exported'; data: AccountExportResponse } | SignedOut | SyncFailure
  >;
  /**
   * Deletes the account and all its data on the server, for good. The history on this device
   * stays and counts as never synced.
   */
  deleteAccount(
    confirmAccountId: string,
  ): Promise<({ status: 'deleted' } & AccountDeletionResponse) | SignedOut | SyncFailure>;
}

/** With escaping and at most 3 bytes per character this stays below the server's 8 MiB. */
const MAX_BATCH_LENGTH = 1_500_000;
/** Each only repeats after progress; the bounds end a dispute with a faulty server. */
const MAX_PUSH_PASSES = 20;
const MAX_ROUNDS = 5;
const MAX_RESTARTS = 3;

/** The log was replaced, or the server does not know our cursor: begin again. */
class StartOver extends Error {}

interface Session {
  accountId: string;
  bindingId: string;
  installationId: string;
  held: Map<string, HeldOp>;
}

function toBatches(ops: readonly UnsyncedOp[]): string[][] {
  const batches: string[][] = [];
  let batch: string[] = [];
  let length = 0;
  for (const { opId, payloadLength } of ops) {
    if (
      batch.length === SYNC_MAX_PUSH_OPS ||
      (batch.length > 0 && length + payloadLength > MAX_BATCH_LENGTH)
    ) {
      batches.push(batch);
      batch = [];
      length = 0;
    }
    batch.push(opId);
    length += payloadLength;
  }
  return batch.length > 0 ? [...batches, batch] : batches;
}

const describe = ({ opId, entityType, entityId }: SyncOpLogEntry) => ({
  opId,
  entityType,
  entityId,
});

export function createSyncClient({
  driver,
  transport,
  now = Date.now,
  createId = createInstallationId,
  pullLimit = 200,
}: SyncClientOptions): SyncClient {
  let queue: Promise<unknown> = Promise.resolve();
  let waiting: Promise<SyncOutcome> | null = null;
  let initialized: Promise<void> | null = null;

  function enqueue<T>(work: () => Promise<T>): Promise<T> {
    const result = queue.then(work);
    queue = result.catch(() => undefined);
    return result;
  }

  function initialize(): Promise<void> {
    initialized ??= initializeJourneySchema(driver).catch((error: unknown) => {
      initialized = null;
      throw error;
    });
    return initialized;
  }

  /** One transaction that only runs while the log still belongs to this session. */
  function within<T>(
    { bindingId }: Session,
    work: (connection: LocalDbConnection, binding: SyncBinding) => Promise<T>,
  ): Promise<T> {
    return driver.transaction(async (connection) => {
      const binding = await readSyncBinding(connection);
      if (binding?.bindingId !== bindingId) {
        throw new StartOver('The local log was replaced during the sync.');
      }
      return work(connection, binding);
    });
  }

  /** Joins the account and readies the log for it, or changes nothing. */
  function begin(
    accountId: string,
    switchAccount: boolean,
  ): Promise<Session | Extract<SyncOutcome, { status: 'account-changed' }>> {
    return driver.transaction(async (connection) => {
      const current = await readSyncBinding(connection);
      if (current !== null && current.accountId !== accountId && !switchAccount) {
        return { status: 'account-changed', boundAccountId: current.accountId, accountId };
      }
      const installationId = await requireInstallationId(connection, createId);
      const { binding, isNew } = await bindSyncAccount(connection, accountId, createId);
      await completeLegacyTicketOps(connection);
      await rekeySharedOps(connection, installationId);
      if (isNew) {
        await reconcileLogWithTables(connection, installationId, now());
      }
      return { accountId, bindingId: binding.bindingId, installationId, held: new Map() };
    });
  }

  /** The operations that may leave the device; the others are held. */
  async function selectSendable(session: Session, opIds: readonly string[]) {
    return within(session, async (connection) => {
      const ops = await readSyncOps(connection, opIds);
      // A synthetic ride never left the device, so neither does the news of its deletion.
      const synthetic = await findSyntheticRides(
        connection,
        ops.filter(({ op }) => op === 'delete').map(({ entityId }) => entityId),
      );
      const sendable: SyncOpLogEntry[] = [];
      const held: HeldOp[] = [];
      for (const op of ops) {
        // The device clock may be wrong itself, so the time is the server's to judge.
        const rejection =
          op.op === 'delete' && synthetic.has(op.entityId)
            ? ({ code: 'SYNTHETIC_RECORD', message: 'synthetic rides stay here' } as const)
            : checkSyncOp(op, Number.POSITIVE_INFINITY);
        if (rejection === null) {
          sendable.push(op);
        } else {
          held.push({ ...describe(op), ...rejection, retryable: false });
        }
      }
      return { sendable, held };
    });
  }

  /** Stores the server's verdicts. `renamed` tells that `opId`s listed before are outdated. */
  async function settle(
    session: Session,
    ops: readonly SyncOpLogEntry[],
    { results, serverTime }: SyncPushResponse,
  ) {
    const stored: string[] = [];
    const conflicts: string[] = [];
    const early: HeldOp[] = [];
    const held: HeldOp[] = [];
    for (const [index, result] of results.entries()) {
      if (result.status !== 'rejected') {
        stored.push(result.opId);
        continue;
      }
      const { code, message } = result;
      if (code === 'OP_ID_CONFLICT') {
        conflicts.push(result.opId);
        continue;
      }
      const op = {
        ...describe(ops[index] as SyncOpLogEntry),
        code,
        message,
        retryable: isRetryableSyncRejection(code),
      };
      (code === 'CLOCK_TOO_FAR_AHEAD' ? early : held).push(op);
    }
    const { installationId, repaired } = await within(session, async (connection) => {
      await markOpsSynced(connection, stored, serverTime);
      for (const opId of conflicts) {
        await rekeyConflictingOp(connection, opId, createId());
      }
      const id = await requireInstallationId(connection, createId);
      return {
        installationId: id,
        repaired:
          early.length === 0 ? 0 : await repairFutureClock(connection, id, Date.parse(serverTime)),
      };
    });
    session.installationId = installationId;
    for (const op of repaired > 0 ? held : [...held, ...early]) {
      session.held.set(op.opId, op);
    }
    return { stored: stored.length, renamed: conflicts.length > 0 || repaired > 0 };
  }

  async function push(session: Session): Promise<number> {
    let pushed = 0;
    for (let pass = 0; pass < MAX_PUSH_PASSES; pass += 1) {
      const unsynced = await within(session, async (connection) => {
        const ops = (await listUnsyncedOps(connection)).filter(
          ({ opId }) => !session.held.has(opId),
        );
        if (ops.length > 0) {
          // Local writes keep the names of whichever ride came first; replicas agree on one.
          await refreshSyncedMunicipalities(connection, null);
        }
        return ops;
      });
      if (unsynced.length === 0) {
        break;
      }
      const batches = toBatches(unsynced).reverse();
      for (let opIds = batches.pop(); opIds !== undefined; opIds = batches.pop()) {
        const { sendable: ops, held } = await selectSendable(session, opIds);
        for (const op of held) {
          session.held.set(op.opId, op);
        }
        if (ops.length === 0) {
          continue;
        }
        let response: SyncPushResponse;
        try {
          response = await transport.push(session.accountId, {
            protocolVersion: SYNC_PROTOCOL_VERSION,
            deviceId: session.installationId,
            ops,
          });
        } catch (error) {
          if (!(error instanceof SyncTransportError) || error.reason !== 'too-large') {
            throw error;
          }
          const [only, ...others] = ops;
          if (only !== undefined && others.length === 0) {
            session.held.set(only.opId, {
              ...describe(only),
              code: 'REQUEST_TOO_LARGE',
              message: error.message,
              retryable: false,
            });
          } else {
            const ids = ops.map(({ opId }) => opId);
            const half = Math.ceil(ids.length / 2);
            batches.push(ids.slice(half), ids.slice(0, half));
          }
          continue;
        }
        const { stored, renamed } = await settle(session, ops, response);
        pushed += stored;
        if (renamed) {
          break;
        }
      }
    }
    return pushed;
  }

  async function pull(session: Session): Promise<{ pulled: number; unreadable: string[] }> {
    let pulled = 0;
    const unreadable: string[] = [];
    let cursor = await within(session, async (_connection, binding) => binding.cursor);
    for (let hasMore = true; hasMore; ) {
      const page = await transport.pull(session.accountId, {
        protocolVersion: SYNC_PROTOCOL_VERSION,
        deviceId: session.installationId,
        cursor,
        limit: pullLimit,
      });
      const { nextCursor } = page;
      if (nextCursor !== null && nextCursor !== cursor) {
        await within(session, async (connection) => {
          const merged = await mergePulledOps(connection, page.ops, createId);
          await saveSyncCursor(connection, nextCursor);
          session.installationId = await requireInstallationId(connection, createId);
          pulled += merged.added;
          unreadable.push(...merged.unreadable);
        });
      }
      cursor = nextCursor;
      hasMore = page.hasMore;
    }
    return { pulled, unreadable };
  }

  async function exchangeAll(session: Session): Promise<SyncReport> {
    const total = { pushed: 0, pulled: 0, unreadable: [] as string[] };
    for (let round = 0; round < MAX_ROUNDS; round += 1) {
      const pushed = await push(session);
      total.pushed += pushed;
      if (round > 0 && pushed === 0) {
        break;
      }
      // Own operations come back as well: the cursor has to pass them, and a second push
      // round is due if one of the others took the name of an operation still waiting here.
      const { pulled, unreadable } = await pull(session);
      total.pulled += pulled;
      total.unreadable.push(...unreadable);
    }
    const left = await within(session, listUnsyncedOps);
    return {
      status: 'synced',
      accountId: session.accountId,
      ...total,
      held: [...session.held.values()],
      pending: left.filter(({ opId }) => !session.held.has(opId)).length,
    };
  }

  /** Turns what the server or the network did into an outcome; lets local failures through. */
  async function outcomeOf<T>(work: () => Promise<T>): Promise<T | SignedOut | SyncFailure> {
    try {
      return await work();
    } catch (error) {
      if (!(error instanceof SyncTransportError)) {
        throw error;
      }
      const { reason, message, retryAfterMs } = error;
      if (reason === 'signed-out') {
        return { status: 'signed-out' };
      }
      return {
        status: 'failed',
        reason: reason === 'invalid-cursor' || reason === 'too-large' ? 'server' : reason,
        message,
        retryAfterMs,
      };
    }
  }

  async function run(switchAccount: boolean): Promise<SyncOutcome> {
    const account = await transport.getAccount();
    if (account === null) {
      return { status: 'signed-out' };
    }
    await initialize();
    for (let attempt = 1; ; attempt += 1) {
      const session = await begin(account.accountId, switchAccount);
      if ('status' in session) {
        return session;
      }
      try {
        return await exchangeAll(session);
      } catch (error) {
        const lostCursor = error instanceof SyncTransportError && error.reason === 'invalid-cursor';
        if ((!lostCursor && !(error instanceof StartOver)) || attempt === MAX_RESTARTS) {
          throw error;
        }
        if (lostCursor) {
          // The server was restored from a backup and may lack operations it once confirmed.
          await driver.transaction(resetSyncProgress);
        }
      }
    }
  }

  return {
    sync({ switchAccount = false } = {}) {
      if (switchAccount) {
        return enqueue(() => outcomeOf(() => run(true)));
      }
      waiting ??= enqueue(() => {
        waiting = null;
        return outcomeOf(() => run(false));
      });
      return waiting;
    },

    exportAccount: () =>
      outcomeOf(async () => {
        const account = await transport.getAccount();
        return account === null
          ? { status: 'signed-out' as const }
          : {
              status: 'exported' as const,
              data: await transport.exportAccount(account.accountId),
            };
      }),

    deleteAccount: (confirmAccountId) =>
      enqueue(() =>
        outcomeOf(async () => {
          await initialize();
          const deletion = await transport.deleteAccount(confirmAccountId);
          await driver.transaction(async (connection) => {
            if ((await readSyncBinding(connection))?.accountId === confirmAccountId) {
              await clearSyncBinding(connection);
            }
          });
          return { status: 'deleted' as const, ...deletion };
        }),
      ),
  };
}
