import sqlite3InitModule from '@sqlite.org/sqlite-wasm';
import { JourneyBackupError } from './backup-error.ts';
import type { WebPersistenceFallbackReason } from './driver.ts';
import { classifyOpfsFallback } from './opfs-fallback.ts';
import { createWasmTransport } from './wasm.ts';
import type { WorkerRequest, WorkerResponse, WorkerSuccess } from './web-protocol.ts';

const scope = self as DedicatedWorkerGlobalScope;
let transport: ReturnType<typeof createWasmTransport> | undefined;
let pausePool: (() => void) | undefined;

const POOL_NAME = 'senkiro-journey-sahpool';

async function openPool() {
  const { error: originalError } = console;
  let installing = false;
  // SQLite binds its logger at bootstrap. The bound wrapper only filters during installation.
  console.error = (...args: unknown[]) => {
    if (
      installing &&
      args[0] === `${POOL_NAME}:` &&
      classifyOpfsFallback(args[1]) === 'pool-busy'
    ) {
      return;
    }
    originalError.apply(console, args);
  };
  try {
    const sqlite = await sqlite3InitModule();
    let persistenceFallbackReason: WebPersistenceFallbackReason = 'unknown';
    installing = true;
    const pool = await sqlite
      .installOpfsSAHPoolVfs({
        name: POOL_NAME,
        directory: `.${POOL_NAME}`,
        preserveOnInitFailure: true,
      })
      .catch((error: unknown) => {
        persistenceFallbackReason = classifyOpfsFallback(error);
        return null;
      });
    return { sqlite, pool, persistenceFallbackReason };
  } finally {
    installing = false;
    console.error = originalError;
  }
}

async function open(): Promise<Omit<WorkerSuccess<'open'>, 'id'>> {
  const { sqlite, pool, persistenceFallbackReason } = await openPool();
  const db = pool ? new pool.OpfsSAHPoolDb('/journeys.sqlite') : new sqlite.oo1.DB(':memory:');
  transport = createWasmTransport(sqlite, db);
  pausePool = pool
    ? () => {
        pool.pauseVfs();
      }
    : undefined;
  return pool ? { value: 'opfs-sahpool' } : { value: 'memory-fallback', persistenceFallbackReason };
}

async function invoke(request: WorkerRequest): Promise<Omit<WorkerSuccess, 'id'>> {
  if (request.operation === 'open') {
    if (transport) {
      throw new Error('SQLite worker is already open.');
    }
    return open();
  }
  if (!transport) {
    throw new Error('SQLite worker is closed.');
  }
  switch (request.operation) {
    case 'execute':
      return { value: await transport.execute(...request.args) };
    case 'exportSQLite':
      return { value: await transport.exportSQLite() };
    case 'inspectSQLite':
      await transport.inspectSQLite(...request.args);
      return { value: undefined };
    case 'importSQLite':
      await transport.importSQLite(...request.args);
      return { value: undefined };
    case 'close':
      await transport.close();
      transport = undefined;
      pausePool?.();
      pausePool = undefined;
      return { value: undefined };
  }
}

let queue = Promise.resolve();
scope.addEventListener('message', ({ data }: MessageEvent<WorkerRequest>) => {
  queue = queue.then(async () => {
    try {
      const result = await invoke(data);
      const { value } = result;
      const response: WorkerResponse = { id: data.id, ...result };
      scope.postMessage(response, value instanceof Uint8Array ? [value.buffer] : []);
    } catch (error) {
      const response: WorkerResponse = {
        id: data.id,
        error: error instanceof Error ? error.message : String(error),
        ...(error instanceof JourneyBackupError && { backupErrorCode: error.code }),
      };
      scope.postMessage(response);
    }
  });
});
