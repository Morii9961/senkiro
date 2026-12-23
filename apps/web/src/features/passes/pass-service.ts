/** The pass Worker as a {@link PassService}: one call is one message there and one back. */
import type { PassService } from './pass-engine.ts';

export interface PassWorkerRequest {
  id: number;
  method: keyof PassService;
  args: unknown[];
}

export type PassWorkerResponse =
  | { id: number; ok: true; value: unknown }
  | { id: number; ok: false; message: string };

interface PassPort {
  postMessage(message: PassWorkerRequest): void;
  onmessage: ((event: MessageEvent<PassWorkerResponse>) => unknown) | null;
  onerror: ((event: ErrorEvent) => unknown) | null;
}

export function passServiceFromPort(port: PassPort): PassService {
  const pending = new Map<
    number,
    { resolve: (value: never) => void; reject: (error: Error) => void }
  >();
  let last = 0;
  port.onmessage = ({ data }) => {
    const call = pending.get(data.id);
    pending.delete(data.id);
    if (data.ok) {
      call?.resolve(data.value as never);
    } else {
      call?.reject(new Error(data.message));
    }
  };
  // The Worker itself could not start or threw outside a call: nothing pending will be answered.
  port.onerror = (event) => {
    for (const { reject } of pending.values()) {
      reject(new Error(event.message || 'The pass Worker failed.'));
    }
    pending.clear();
  };
  const call =
    (method: keyof PassService) =>
    (...args: unknown[]) =>
      new Promise<never>((resolve, reject) => {
        last += 1;
        pending.set(last, { resolve, reject });
        port.postMessage({ id: last, method, args });
      });
  return {
    catalogue: call('catalogue'),
    compare: call('compare'),
    coverage: call('coverage'),
    rideServices: call('rideServices'),
    plan: call('plan'),
  };
}

let service: PassService | undefined;

export function getPassService(): PassService {
  service ??= passServiceFromPort(
    new Worker(new URL('../../workers/pass.worker.ts', import.meta.url), { type: 'module' }),
  );
  return service;
}

/** Lets a test run the calculations in the page. */
export function setPassService(replacement: PassService | undefined): void {
  service = replacement;
}
