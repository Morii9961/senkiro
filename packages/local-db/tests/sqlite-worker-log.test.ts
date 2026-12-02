import { afterEach, expect, it, vi } from 'vitest';
import type { WorkerRequest, WorkerResponse } from '../src/web-protocol.ts';

const initialize = vi.hoisted(() => vi.fn());
vi.mock('@sqlite.org/sqlite-wasm', () => ({ default: initialize }));
vi.mock('../src/wasm.ts', () => ({ createWasmTransport: vi.fn(() => ({})) }));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it('silences only the Journey pool lock during installation and restores console.error', async () => {
  const originalError = vi.spyOn(console, 'error').mockImplementation(() => {});
  const lock = new DOMException(
    'Failed to execute createSyncAccessHandle while another tab holds the file.',
    'NoModificationAllowedError',
  );
  const unexpected = new Error('Disk full');
  let sqliteError: Console['error'] = originalError;
  const install = vi.fn(async () => {
    sqliteError('senkiro-journey-sahpool:', lock);
    sqliteError('senkiro-journey-sahpool:', unexpected);
    sqliteError('another-pool:', lock);
    throw lock;
  });
  initialize.mockImplementation(async () => {
    const { error } = console;
    sqliteError = error.bind(console);
    sqliteError('senkiro-journey-sahpool:', lock);
    return {
      installOpfsSAHPoolVfs: install,
      oo1: { DB: class {} },
    };
  });

  let receive: ((event: MessageEvent<WorkerRequest>) => void) | undefined;
  const result = new Promise<WorkerResponse>((resolve) => {
    vi.stubGlobal('self', {
      addEventListener: (_name: string, listener: typeof receive) => {
        receive = listener;
      },
      postMessage: resolve,
    });
  });
  await import('../src/sqlite.worker.ts');
  receive?.(new MessageEvent('message', { data: { id: 1, operation: 'open', args: [] } }));
  await expect(result).resolves.toEqual({
    id: 1,
    value: 'memory-fallback',
    persistenceFallbackReason: 'pool-busy',
  });
  expect(install).toHaveBeenCalledOnce();
  expect(console).toHaveProperty('error', originalError);
  sqliteError('senkiro-journey-sahpool:', lock);
  expect(originalError.mock.calls).toEqual([
    ['senkiro-journey-sahpool:', lock],
    ['senkiro-journey-sahpool:', unexpected],
    ['another-pool:', lock],
    ['senkiro-journey-sahpool:', lock],
  ]);
});
