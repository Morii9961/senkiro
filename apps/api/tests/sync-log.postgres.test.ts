/**
 * The visibility order of sequence numbers under real concurrency. PGlite runs one connection,
 * so it cannot show the fault. Give a disposable database:
 *
 *     TEST_DATABASE_URL=postgres://… pnpm --filter @senkiro/api test
 *
 * Without it these tests are skipped, and the guarantee is unverified on that machine.
 */
import type { SyncCursor, SyncOpLogEntry } from '@senkiro/contracts';
import { sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { deleteAccount } from '../src/account.ts';
import type { Database } from '../src/db/database.ts';
import * as schema from '../src/db/schema.ts';
import { pullOps, pushOps } from '../src/sync/store.ts';
import { insertUser, MIGRATIONS, NOW, rideOp } from './fixtures.ts';

const url = process.env.TEST_DATABASE_URL;

describe.skipIf(url === undefined)('sequence numbers on PostgreSQL', () => {
  let pool: Pool;
  let db: Database;

  beforeAll(async () => {
    pool = new Pool({ connectionString: url, max: 12 });
    const connection = drizzle(pool, { schema });
    await migrate(connection, { migrationsFolder: MIGRATIONS });
    db = connection;
  });
  afterAll(() => pool.end());

  const push = (accountId: string, ops: SyncOpLogEntry[], on: Database = db) =>
    pushOps(
      on,
      accountId,
      { protocolVersion: 1, deviceId: 'writer', ops: ops as never },
      () => NOW,
    );
  const pull = (accountId: string, cursor: SyncCursor | null, limit = 500) =>
    pullOps(db, accountId, { protocolVersion: 1, deviceId: 'reader', cursor, limit }, () => NOW);

  /** True once some session waits for a lock, so the interleaving is forced and not timed. */
  async function someoneWaits(): Promise<boolean> {
    const { rows } = await pool.query(
      "select 1 from pg_stat_activity where datname = current_database() and wait_event_type = 'Lock'",
    );
    return rows.length > 0;
  }

  it('never shows a number while a lower one is still uncommitted', async () => {
    const accountId = await insertUser(db);
    await push(accountId, [rideOp()]);
    const { nextCursor } = await pull(accountId, null);
    const slow = rideOp();
    const fast = rideOp();

    let release = () => {};
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    let entered = () => {};
    const inside = new Promise<void>((resolve) => {
      entered = resolve;
    });
    // `slow` takes its number first, and its transaction then stays open.
    const first = db.transaction(async (tx) => {
      await push(accountId, [slow], tx as unknown as Database);
      entered();
      await held;
    });
    await inside;
    let finished = false;
    const second = push(accountId, [fast]).then(() => {
      finished = true;
    });
    while (!(await someoneWaits())) {
      expect(finished, 'the second writer must wait for the first').toBe(false);
    }
    const during = await pull(accountId, nextCursor);
    expect(during.ops).toEqual([]);
    release();
    await Promise.all([first, second]);
    const after = await pull(accountId, during.nextCursor);
    expect(after.ops.map(({ opId }) => opId)).toEqual([slow.opId, fast.opId]);
  });

  it('would skip an operation with a plain sequence, so the test above can fail', async () => {
    await pool.query('drop table if exists naive_ops');
    await pool.query('create table naive_ops (seq bigserial primary key, name text)');
    const slow = await pool.connect();
    try {
      await slow.query('begin');
      await slow.query("insert into naive_ops (name) values ('slow')");
      await pool.query("insert into naive_ops (name) values ('fast')");
      const read = async (after: string) =>
        (await pool.query('select seq, name from naive_ops where seq > $1 order by seq', [after]))
          .rows as { seq: string; name: string }[];
      const seen = await read('0');
      await slow.query('commit');
      const later = await read(seen.at(-1)?.seq ?? '0');
      expect([...seen, ...later].map(({ name }) => name)).toEqual(['fast']);
    } finally {
      slow.release();
      await pool.query('drop table naive_ops');
    }
  });

  it('delivers every operation of competing writers to a reader that keeps up', async () => {
    const accountId = await insertUser(db);
    const writers = Array.from({ length: 6 }, () =>
      Array.from({ length: 25 }, () => [rideOp(), rideOp()]),
    );
    const received: string[] = [];
    let writing = true;
    const reader = (async () => {
      let cursor: SyncCursor | null = null;
      for (;;) {
        const lastRound = !writing;
        const page = await pull(accountId, cursor, 7);
        received.push(...page.ops.map(({ opId }) => opId));
        cursor = page.nextCursor;
        if (lastRound && !page.hasMore) {
          return;
        }
      }
    })();
    await Promise.all(
      writers.map(async (batches) => {
        for (const batch of batches) {
          await push(accountId, batch);
        }
      }),
    );
    writing = false;
    await reader;
    const sent = writers.flat(2).map(({ opId }) => opId);
    expect(received).toHaveLength(sent.length);
    expect(new Set(received)).toEqual(new Set(sent));
    const { rows } = (await db.execute<{ gaps: string }>(
      sql`select max(seq) - count(*) as gaps from sync_ops where account_id = ${accountId}`,
    )) as unknown as { rows: { gaps: string }[] };
    expect(Number(rows[0]?.gaps)).toBe(0);
  });

  it('leaves nothing behind when an account is deleted under running pushes', async () => {
    for (let round = 0; round < 5; round += 1) {
      const accountId = await insertUser(db);
      const outcomes = await Promise.all([
        ...Array.from({ length: 6 }, (_, writer) =>
          (async () => {
            for (let index = 0; index < 20; index += 1) {
              // Some writers make first contact while the deletion is running.
              await push(accountId, [rideOp()]).catch((error: { code?: string }) => {
                expect(error.code, `writer ${writer}`).toBe('UNAUTHENTICATED');
              });
            }
          })(),
        ),
        new Promise((resolve) => setTimeout(resolve, round * 8)).then(() =>
          deleteAccount(db, accountId, () => NOW),
        ),
      ]);
      expect(outcomes).toHaveLength(7);
      const { rows } = await pool.query(
        `select (select count(*) from sync_ops where account_id = $1)
              + (select count(*) from sync_devices where account_id = $1)
              + (select count(*) from sync_accounts where account_id = $1) as rest`,
        [accountId],
      );
      expect(Number(rows[0]?.rest)).toBe(0);
    }
  });
});
