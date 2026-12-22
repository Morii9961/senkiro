/** Main-thread side of the tile worker: request ids, cancellation and typed error re-throwing. */

import {
  CityTileStreamError,
  type LoadRequest,
  type TileDecoder,
  type TilePayload,
  type WorkerRequest,
  type WorkerResponse,
} from './protocol.ts';

/** The subset of `Worker` the client needs (keeps the package free of DOM lib typings). */
export interface WorkerLike {
  postMessage(message: WorkerRequest): void;
  addEventListener(type: 'message', listener: (event: { data: WorkerResponse }) => void): void;
  addEventListener(type: 'error', listener: (event: { message?: string }) => void): void;
  terminate(): void;
}

export class CityTileWorkerClient implements TileDecoder {
  readonly #worker: WorkerLike;
  readonly #pending = new Map<
    number,
    { resolve: (p: TilePayload) => void; reject: (e: CityTileStreamError) => void; key: string }
  >();
  #nextId = 1;
  #disposed = false;

  constructor(worker: WorkerLike) {
    this.#worker = worker;
    worker.addEventListener('message', (event) => {
      const msg = event.data;
      const pending = this.#pending.get(msg.id);
      if (!pending) {
        return;
      }
      this.#pending.delete(msg.id);
      if (msg.ok) {
        pending.resolve(msg.payload);
      } else {
        pending.reject(new CityTileStreamError(msg.error));
      }
    });
    worker.addEventListener('error', (event) => {
      for (const [id, p] of this.#pending) {
        p.reject(
          new CityTileStreamError({
            code: 'WORKER_FAILED',
            message: event.message ?? 'worker error',
            tileKey: p.key,
            url: null,
          }),
        );
        this.#pending.delete(id);
      }
    });
  }

  get pending(): number {
    return this.#pending.size;
  }

  load(request: LoadRequest, signal?: AbortSignal): Promise<TilePayload> {
    if (this.#disposed) {
      return Promise.reject(
        new CityTileStreamError({
          code: 'WORKER_FAILED',
          message: 'client disposed',
          tileKey: request.tile.key,
          url: null,
        }),
      );
    }
    const id = this.#nextId;
    this.#nextId += 1;
    return new Promise<TilePayload>((resolve, reject) => {
      this.#pending.set(id, { resolve, reject, key: request.tile.key });
      signal?.addEventListener('abort', () => this.#worker.postMessage({ type: 'cancel', id }), {
        once: true,
      });
      this.#worker.postMessage({ type: 'load', id, ...request });
    });
  }

  dispose(): void {
    this.#disposed = true;
    for (const [, p] of this.#pending) {
      p.reject(
        new CityTileStreamError({
          code: 'ABORTED',
          message: 'client disposed',
          tileKey: p.key,
          url: null,
        }),
      );
    }
    this.#pending.clear();
    this.#worker.terminate();
  }
}
