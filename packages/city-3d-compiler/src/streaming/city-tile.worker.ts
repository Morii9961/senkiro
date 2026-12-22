/**
 * Web Worker entry (`@senkiro/city-3d-compiler/worker`). Create it as a module worker, e.g.
 * `new Worker(new URL('@senkiro/city-3d-compiler/worker', import.meta.url), { type: 'module' })`
 * (or the bundler's `?worker` import), then wrap it with `CityTileWorkerClient`.
 */

import type { WorkerRequest, WorkerResponse } from './protocol.ts';
import type { FetchLike } from './tile-loader.ts';
import { CityTileWorkerHost } from './worker-host.ts';

interface DedicatedWorkerScope {
  onmessage: ((event: { data: WorkerRequest }) => void) | null;
  postMessage(message: WorkerResponse, transfer: ArrayBuffer[]): void;
  fetch: FetchLike;
}

const scope = globalThis as unknown as DedicatedWorkerScope;
const host = new CityTileWorkerHost(
  { postMessage: (message, transfer) => scope.postMessage(message, transfer) },
  (url, init) => scope.fetch(url, init),
);
scope.onmessage = (event) => {
  void host.handle(event.data);
};
