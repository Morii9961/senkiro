import { afterEach, describe, expect, it, vi } from 'vitest';
import { classifyOpfsFallback } from '../src/opfs-fallback.ts';
import { openWebLocalDb } from '../src/web.ts';
import type { WorkerRequest, WorkerSuccess } from '../src/web-protocol.ts';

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
