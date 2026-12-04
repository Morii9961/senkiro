import { afterEach, describe, expect, it, vi } from 'vitest';
import { JourneyBackupError } from '../src/backup-error.ts';
import { classifyOpfsFallback } from '../src/opfs-fallback.ts';
import { openWebLocalDb } from '../src/web.ts';
import type { WorkerRequest, WorkerResponse, WorkerSuccess } from '../src/web-protocol.ts';

describe('OPFS fallback classification', () => {
  it.each([
    [new Error('Missing required OPFS APIs.'), 'unsupported'],
    [new TypeError('file.createSyncAccessHandle is not a function'), 'unsupported'],
    [new TypeError('navigator.storage.getDirectory is not a function'), 'unsupported'],
    [new Error('The local OPFS API is too old for opfs-sahpool'), 'unsupported'],
    [new DOMException('The browser does not support it', 'NotSupportedError'), 'unsupported'],
    [new DOMException('Cannot take an exclusive lock', 'NoModificationAllowedError'), 'pool-busy'],
    [new DOMException('Cannot open AccessHandle in this state', 'InvalidStateError'), 'pool-busy'],
    [new Error('SAH pool already active in another tab'), 'pool-busy'],
    [new Error('SQLite state file lock conflict'), 'pool-busy'],
    [new DOMException('Invalid database state', 'InvalidStateError'), 'unknown'],
    [new DOMException('Disk full', 'QuotaExceededError'), 'unknown'],
    [null, 'unknown'],
  ])('classifies %s as %s', (error, reason) => {
    expect(classifyOpfsFallback(error)).toBe(reason);
  });
});

describe('web persistence protocol', () => {
  afterEach(() => vi.unstubAllGlobals());

  it.each([
    { value: 'opfs-sahpool' },
    { value: 'memory-fallback' },
    { value: 'memory-fallback', persistenceFallbackReason: 'unsupported' },
    { value: 'memory-fallback', persistenceFallbackReason: 'pool-busy' },
    { value: 'memory-fallback', persistenceFallbackReason: 'unknown' },
  ] satisfies Omit<WorkerSuccess<'open'>, 'id'>[])(
    'opens with $value and optional reason $persistenceFallbackReason',
    async (reply) => {
      const terminate = vi.fn();
      vi.stubGlobal(
        'Worker',
        class extends EventTarget {
          terminate = terminate;

          postMessage({ id, operation }: WorkerRequest) {
            const data: WorkerSuccess = {
              id,
              ...(operation === 'open' ? reply : { value: undefined }),
            };
            queueMicrotask(() => this.dispatchEvent(new MessageEvent('message', { data })));
          }
        },
      );

      const driver = await openWebLocalDb();
      expect(driver.persistenceMode).toBe(reply.value);
      expect(driver.persistenceFallbackReason).toBe(reply.persistenceFallbackReason);
      expect(Object.hasOwn(driver, 'persistenceFallbackReason')).toBe(
        reply.persistenceFallbackReason !== undefined,
      );
      await driver.close();
      expect(terminate).toHaveBeenCalledOnce();
    },
  );
});

it('keeps backup preflight failure codes and export available in memory-fallback mode', async () => {
  const backup = new Uint8Array([1, 2, 3]);
  const messages: WorkerRequest[] = [];
  const terminate = vi.fn();
  vi.stubGlobal(
    'Worker',
    class extends EventTarget {
      terminate = terminate;
      postMessage(message: WorkerRequest) {
        messages.push(message);
        const { id, operation } = message;
        const replies: Partial<Record<WorkerRequest['operation'], WorkerResponse>> = {
          open: { id, value: 'memory-fallback', persistenceFallbackReason: 'pool-busy' },
          inspectSQLite: {
            id,
            error: 'Unsupported version',
            backupErrorCode: 'UNSUPPORTED_VERSION',
          },
          exportSQLite: { id, value: backup },
        };
        const data: WorkerResponse = replies[operation] ?? { id, value: undefined };
        queueMicrotask(() => this.dispatchEvent(new MessageEvent('message', { data })));
      }
    },
  );
  try {
    const driver = await openWebLocalDb();
    try {
      expect(driver.persistenceFallbackReason).toBe('pool-busy');
      const inspection = driver.inspectSQLite?.(backup);
      expect(inspection).toBeDefined();
      await expect(inspection).rejects.toEqual(
        new JourneyBackupError('UNSUPPORTED_VERSION', 'Unsupported version'),
      );
      await expect(driver.exportSQLite()).resolves.toEqual(backup);
      expect(messages.map(({ operation }) => operation)).toEqual([
        'open',
        'inspectSQLite',
        'exportSQLite',
      ]);
    } finally {
      await driver.close();
    }
    expect(terminate).toHaveBeenCalledOnce();
  } finally {
    vi.unstubAllGlobals();
  }
});
