import { type ServerType, serve } from '@hono/node-server';
import { getConnInfo } from '@hono/node-server/conninfo';
import { sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import type { Context } from 'hono';
import { Pool } from 'pg';
import { createApp } from './app.ts';
import type { ServerConfig } from './config.ts';
import * as schema from './db/schema.ts';
import { describeError, type Log } from './log.ts';

/** Any constant works; it only has to be the same for every process that migrates. */
const MIGRATION_LOCK = 7_365_142_501;

async function prepareDatabase(pool: Pool, migrationsFolder: string): Promise<void> {
  const client = await pool.connect();
  try {
    const db = drizzle(client, { schema });
    const { rows } = await client.query<{ server_encoding: string }>('show server_encoding');
    if (rows[0]?.server_encoding !== 'UTF8') {
      throw new Error('The database must use the UTF8 encoding.');
    }
    await db.execute(sql`select pg_advisory_lock(${MIGRATION_LOCK})`);
    try {
      await migrate(db, { migrationsFolder });
    } finally {
      await db.execute(sql`select pg_advisory_unlock(${MIGRATION_LOCK})`);
    }
  } finally {
    client.release();
  }
}

/**
 * The last entry of `X-Forwarded-For` is the one the operator's own proxy added; the ones
 * before it are whatever the client claimed.
 */
export function readClientIp(c: Context, trustProxy: boolean): string {
  const forwarded = trustProxy
    ? c.req.header('x-forwarded-for')?.split(',').at(-1)?.trim()
    : undefined;
  return forwarded || (getConnInfo(c).remote.address ?? 'unknown');
}

export interface RunningServer {
  port: number;
  close(): Promise<void>;
}

export async function startServer(
  config: ServerConfig,
  log: Log,
  migrationsFolder: string,
): Promise<RunningServer> {
  const pool = new Pool({ connectionString: config.databaseUrl, max: 10 });
  // Without a listener, a connection lost while idle would end the process.
  pool.on('error', (error) => log('error', 'database', describeError(error)));
  let server: ServerType;
  try {
    await prepareDatabase(pool, migrationsFolder);
    const app = createApp({
      db: drizzle(pool, { schema }),
      auth: config.auth,
      log,
      clientIp: (c) => readClientIp(c, config.trustProxy),
    });
    server = await new Promise<ServerType>((resolve, reject) => {
      const started = serve({ fetch: app.fetch, hostname: config.host, port: config.port }, () =>
        resolve(started),
      );
      started.once('error', reject);
    });
  } catch (error) {
    await pool.end();
    throw error;
  }
  const address = server.address();
  const port = typeof address === 'object' && address !== null ? address.port : config.port;
  log('info', 'listening', { port });
  return {
    port,
    async close() {
      // Lets requests in progress finish, so that no push ends without its answer.
      await new Promise<void>((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
        if ('closeIdleConnections' in server) {
          server.closeIdleConnections();
        }
      });
      await pool.end();
    },
  };
}
