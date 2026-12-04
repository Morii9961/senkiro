import { JourneyBackupError } from './backup-error.ts';
import { createManagedDriver } from './driver.ts';
import type {
  WorkerOperations,
  WorkerRequest,
  WorkerResponse,
  WorkerSuccess,
} from './web-protocol.ts';

export async function openWebLocalDb() {
  const worker = new Worker(new URL('./sqlite.worker.js', import.meta.url), { type: 'module' });
  let nextId = 0;
  let failure: Error | undefined;
  const pending = new Map<
    number,
    { resolve: (response: WorkerSuccess) => void; reject: (error: Error) => void }
  >();

  function fail(error: Error) {
    failure = error;
    for (const { reject } of pending.values()) {
      reject(error);
    }
    pending.clear();
    worker.terminate();
  }

  worker.addEventListener('error', ({ message }) =>
    fail(new Error(message || 'SQLite worker failed to load.')),
  );
  worker.addEventListener('messageerror', () =>
    fail(new Error('SQLite worker response could not be decoded.')),
  );
  worker.addEventListener('message', ({ data }: MessageEvent<WorkerResponse>) => {
    const request = pending.get(data.id);
    if (!request) {
      return;
    }
    pending.delete(data.id);
    if ('error' in data) {
      request.reject(
        data.backupErrorCode
          ? new JourneyBackupError(data.backupErrorCode, data.error)
          : new Error(data.error),
      );
    } else {
      request.resolve(data);
    }
  });

  function call<K extends keyof WorkerOperations>(
    operation: K,
    ...args: WorkerOperations[K]['args']
  ): Promise<WorkerSuccess<K>> {
    return new Promise<WorkerSuccess>((resolve, reject) => {
      if (failure) {
        reject(failure);
        return;
      }
      const id = ++nextId;
      pending.set(id, { resolve, reject });
      try {
        worker.postMessage({ id, operation, args } as WorkerRequest);
      } catch (error) {
        pending.delete(id);
        reject(error);
      }
    }) as Promise<WorkerSuccess<K>>;
  }

  try {
    const { value: persistenceMode, persistenceFallbackReason } = await call('open');
    return createManagedDriver(
      {
        execute: (sql, parameters = []) =>
          call('execute', sql, parameters).then(({ value }) => value),
        exportSQLite: () => call('exportSQLite').then(({ value }) => value),
        inspectSQLite: (bytes) => call('inspectSQLite', bytes).then(({ value }) => value),
        importSQLite: (bytes) => call('importSQLite', bytes).then(({ value }) => value),
        async close() {
          try {
            await call('close');
          } finally {
            worker.terminate();
          }
        },
      },
      persistenceMode,
      persistenceFallbackReason,
    );
  } catch (error) {
    worker.terminate();
    throw error;
  }
}
