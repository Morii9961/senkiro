/**
 * Worker-side message handling, separated from the worker shell so it can be unit-tested. Results
 * are posted with their typed arrays' buffers in the transfer list (zero-copy).
 */

import { CityTileStreamError, type WorkerRequest, type WorkerResponse } from './protocol.ts';
import { collectTransferables, type FetchLike, loadTileParts } from './tile-loader.ts';

export interface WorkerPort {
  postMessage(message: WorkerResponse, transfer: ArrayBuffer[]): void;
}

export class CityTileWorkerHost {
  readonly #port: WorkerPort;
  readonly #fetch: FetchLike;
  readonly #inflight = new Map<number, AbortController>();

  constructor(port: WorkerPort, fetchFn: FetchLike) {
    this.#port = port;
    this.#fetch = fetchFn;
  }

  get inflight(): number {
    return this.#inflight.size;
  }

  async handle(message: WorkerRequest): Promise<void> {
    if (message.type === 'cancel') {
      this.#inflight.get(message.id)?.abort();
      return;
    }
    const controller = new AbortController();
    this.#inflight.set(message.id, controller);
    try {
      const payload = await loadTileParts(message, this.#fetch, controller.signal);
      this.#port.postMessage({ id: message.id, ok: true, payload }, collectTransferables(payload));
    } catch (error) {
      const info =
        error instanceof CityTileStreamError
          ? error.toInfo()
          : {
              code: 'WORKER_FAILED' as const,
              message: error instanceof Error ? error.message : String(error),
              tileKey: message.tile.key,
              url: null,
            };
      this.#port.postMessage({ id: message.id, ok: false, error: info }, []);
    } finally {
      this.#inflight.delete(message.id);
    }
  }
}
