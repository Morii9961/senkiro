import type { AccountDeletionResponse, AccountExportResponse } from '@senkiro/contracts';
import { buildJourneyBackup } from '@senkiro/local-db';
import { count, eq, sql } from 'drizzle-orm';
import type { Database } from './db/database.ts';
import {
  account,
  passkey,
  session,
  syncAccounts,
  syncDevices,
  syncOps,
  user,
  verification,
} from './db/schema.ts';
import { SyncRequestError } from './errors.ts';
import { type Clock, toLogEntry } from './sync/store.ts';

const accountGone = () => new SyncRequestError('UNAUTHENTICATED', 'This account no longer exists.');

export async function exportAccount(
  db: Database,
  accountId: string,
  now: Clock,
): Promise<AccountExportResponse> {
  const { owner, devices, ops } = await db.transaction(
    async (tx) => ({
      owner: (await tx.select().from(user).where(eq(user.id, accountId)))[0],
      devices: await tx
        .select()
        .from(syncDevices)
        .where(eq(syncDevices.accountId, accountId))
        .orderBy(syncDevices.firstSeenAt, syncDevices.deviceId),
      ops: await tx
        .select()
        .from(syncOps)
        .where(eq(syncOps.accountId, accountId))
        .orderBy(syncOps.seq),
    }),
    // One snapshot, so that the parts describe the same moment.
    { isolationLevel: 'repeatable read', accessMode: 'read only' },
  );
  if (owner === undefined) {
    throw accountGone();
  }
  return {
    generatedAt: new Date(now()).toISOString(),
    account: { accountId, email: owner.email, createdAt: owner.createdAt.toISOString() },
    devices: devices.map(({ deviceId, firstSeenAt, lastSeenAt }) => ({
      deviceId,
      firstSeenAt: firstSeenAt.toISOString(),
      lastSeenAt: lastSeenAt.toISOString(),
    })),
    backup: { format: 'json', text: JSON.stringify(buildJourneyBackup(ops.map(toLogEntry))) },
  };
}

/** Removes every row about the account; the caller answers only after this has committed. */
export async function deleteAccount(
  db: Database,
  accountId: string,
  now: Clock,
): Promise<AccountDeletionResponse> {
  const deletedOps = await db.transaction(
    async (tx) => {
      // Blocks new sessions and a first push, both of which reference this row. A push that
      // already holds the log's lock finishes first, and its operations are counted below.
      const [owner] = await tx.select().from(user).where(eq(user.id, accountId)).for('update');
      if (owner === undefined) {
        throw accountGone();
      }
      await tx
        .select({ accountId: syncAccounts.accountId })
        .from(syncAccounts)
        .where(eq(syncAccounts.accountId, accountId))
        .for('update');
      const [ops] = await tx
        .select({ total: count() })
        .from(syncOps)
        .where(eq(syncOps.accountId, accountId));
      await tx.delete(syncOps).where(eq(syncOps.accountId, accountId));
      await tx.delete(syncDevices).where(eq(syncDevices.accountId, accountId));
      await tx.delete(syncAccounts).where(eq(syncAccounts.accountId, accountId));
      await tx.delete(passkey).where(eq(passkey.userId, accountId));
      await tx.delete(session).where(eq(session.userId, accountId));
      await tx.delete(account).where(eq(account.userId, accountId));
      // Pending passkey and OAuth challenges name the account inside their text.
      const pending = sql`lower(${verification.identifier} || ' ' || ${verification.value})`;
      await tx
        .delete(verification)
        .where(
          sql`position(lower(${accountId}) in ${pending}) > 0 or position(lower(${owner.email}) in ${pending}) > 0`,
        );
      await tx.delete(user).where(eq(user.id, accountId));
      return ops?.total ?? 0;
    },
    { isolationLevel: 'read committed' },
  );
  return { accountId, deletedAt: new Date(now()).toISOString(), deletedOps };
}
