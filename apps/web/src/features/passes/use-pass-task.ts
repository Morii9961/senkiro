import { useEffect, useState } from 'react';
import type { PassService, PassSheet } from './pass-engine.ts';
import { getPassService } from './pass-service.ts';

export type PassTask<T> = (
  | { status: 'loading' }
  | { status: 'ready'; value: T }
  | { status: 'error'; error: string }
) & { retry: () => void };

type Settled<T> = { task: string } & ({ value: T } | { error: string });

/**
 * One calculation of the pass Worker, named by `key`; `null` runs nothing. An answer that
 * arrives after the key changed is dropped, so an old result never stands for a new question.
 */
export function usePassTask<T>(
  key: string | null,
  run: (service: PassService) => Promise<T>,
): PassTask<T> {
  const [nonce, setNonce] = useState(0);
  const [settled, setSettled] = useState<Settled<T> | null>(null);
  const task = `${nonce} ${key}`;
  // biome-ignore lint/correctness/useExhaustiveDependencies: `task` stands for everything `run` reads.
  useEffect(() => {
    if (key === null) {
      return undefined;
    }
    let live = true;
    const settle = (result: { value: T } | { error: string }) => {
      if (live) {
        setSettled({ task, ...result });
      }
    };
    run(getPassService()).then(
      (value) => settle({ value }),
      (error: unknown) => settle({ error: error instanceof Error ? error.message : String(error) }),
    );
    return () => {
      live = false;
    };
  }, [task]);
  const retry = () => setNonce((value) => value + 1);
  if (settled === null || settled.task !== task) {
    return { status: 'loading', retry };
  }
  return 'error' in settled
    ? { status: 'error', error: settled.error, retry }
    : { status: 'ready', value: settled.value, retry };
}

export function usePassCatalogue(): PassTask<PassSheet[]> {
  return usePassTask('catalogue', (service) => service.catalogue());
}
