import * as THREE from 'three';

import type { GpuResourceRegistry } from '../gpu/lifecycle.ts';
import type { SceneEngineEvent } from '../types.ts';
import { processDecodeRequest } from './decode.worker.ts';
import type {
  DecodeAssetKind,
  DecodedTileBuffers,
  DecodeWorkerRequest,
  DecodeWorkerResponse,
  DecodeWorkerSuccess,
} from './protocol.ts';

export interface DecodeWorkerTransport {
  postMessage(request: DecodeWorkerRequest, transfer: Transferable[]): void;
  onMessage(handler: (response: DecodeWorkerResponse) => void): void;
  terminate(): void;
}

/** Thread name shown in browser devtools for the dedicated decode worker. */
export const DECODE_WORKER_NAME = 'senkiro-rail-3d-decode';

/**
 * Spawns the dedicated decode worker from this package's own module graph.
 *
 * The `new Worker(new URL('./decode.worker.ts', import.meta.url), { type: 'module' })`
 * expression must stay literal and in one piece: that exact shape is what Vite (and other
 * bundlers) recognise as a worker entry, so a production build compiles `decode.worker.ts`
 * into its own `.js` chunk. Building the URL anywhere else (a default parameter, a variable)
 * turns it into a plain asset reference: the build then copies the raw `.ts` file into
 * `dist/assets/`, `vite preview` serves it as `video/mp2t`, the worker fails to start and the
 * corridor drops to its fallback panel (P3.5-3D-V2-W0-S2).
 */
export function spawnDecodeWorker(): Worker {
  return new Worker(new URL('./decode.worker.ts', import.meta.url), {
    type: 'module',
    name: 'senkiro-rail-3d-decode',
  });
}

export class BrowserDecodeWorkerTransport implements DecodeWorkerTransport {
  private readonly worker: Worker;

  /**
   * @param workerUrl Optional override (for hosts that ship their own prebuilt worker
   *   script). Omitted, the bundler-compiled worker from `spawnDecodeWorker` is used.
   */
  constructor(workerUrl?: URL | string) {
    this.worker =
      workerUrl === undefined
        ? spawnDecodeWorker()
        : new Worker(workerUrl, { type: 'module', name: DECODE_WORKER_NAME });
  }

  postMessage(request: DecodeWorkerRequest, transfer: Transferable[]): void {
    this.worker.postMessage(request, transfer);
  }

  onMessage(handler: (response: DecodeWorkerResponse) => void): void {
    this.worker.addEventListener('message', (event: MessageEvent<DecodeWorkerResponse>) => {
      handler(event.data);
    });
  }

  terminate(): void {
    this.worker.terminate();
  }
}

/**
 * In-process async transport for Node/Vitest or environments without Web Workers.
 * Uses the exact same decode.worker.ts routine and respects Transferable boundaries.
 */
export class InlineDecodeWorkerTransport implements DecodeWorkerTransport {
  private handler: ((response: DecodeWorkerResponse) => void) | null = null;
  private terminated = false;

  constructor(private readonly fetcher?: typeof fetch) {}

  postMessage(request: DecodeWorkerRequest, _transfer: Transferable[]): void {
    if (this.terminated) {
      return;
    }
    void processDecodeRequest(request, this.fetcher).then(({ response }) => {
      if (!this.terminated) {
        this.handler?.(response);
      }
    });
  }

  onMessage(handler: (response: DecodeWorkerResponse) => void): void {
    this.handler = handler;
  }

  terminate(): void {
    this.terminated = true;
    this.handler = null;
  }
}

export interface PendingUploadTask {
  readonly id: string;
  readonly generation: number;
  readonly assetId: string;
  readonly execute: () => void;
}

/**
 * Time-sliced main-thread GPU upload queue to prevent single-frame upload spikes.
 */
export class FrameUploadQueue {
  private queue: PendingUploadTask[] = [];
  private staleDropped = 0;

  constructor(
    private readonly maxUploadsPerFrame = 2,
    private readonly maxBudgetMsPerFrame = 3.5,
    private readonly now: () => number = () => performance.now(),
  ) {}

  get pendingCount(): number {
    return this.queue.length;
  }

  get droppedStaleCount(): number {
    return this.staleDropped;
  }

  enqueue(task: PendingUploadTask): void {
    this.queue.push(task);
  }

  pruneGeneration(activeGeneration: number): number {
    const before = this.queue.length;
    this.queue = this.queue.filter((task) => task.generation === activeGeneration);
    const removed = before - this.queue.length;
    this.staleDropped += removed;
    return removed;
  }

  processFrame(activeGeneration: number): number {
    let executed = 0;
    const startMs = this.now();

    while (this.queue.length > 0 && executed < this.maxUploadsPerFrame) {
      if (executed > 0 && this.now() - startMs >= this.maxBudgetMsPerFrame) {
        break;
      }
      const next = this.queue.shift();
      if (!next) {
        break;
      }
      if (next.generation !== activeGeneration) {
        this.staleDropped += 1;
        continue;
      }
      next.execute();
      executed += 1;
    }
    return executed;
  }

  clear(): void {
    this.queue = [];
  }
}

export function buildBufferGeometryFromTile(
  tile: DecodedTileBuffers,
  registry?: GpuResourceRegistry,
): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(tile.positions), 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(tile.normals), 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(tile.uvs), 2));
  geometry.setIndex(new THREE.BufferAttribute(new Uint32Array(tile.indices), 1));
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  if (registry) {
    registry.trackGeometry(geometry);
  }
  return geometry;
}

export interface DecodeClientOptions {
  readonly transport?: DecodeWorkerTransport;
  readonly onEvent?: (event: SceneEngineEvent) => void;
  readonly registry?: GpuResourceRegistry;
}

interface PendingJob {
  readonly generation: number;
  readonly assetId: string;
  readonly resolve: (value: DecodeWorkerSuccess | null) => void;
  readonly cleanupTracking?: () => void;
}

export class DedicatedDecodeClient {
  private readonly transport: DecodeWorkerTransport;
  private readonly onEvent: ((event: SceneEngineEvent) => void) | undefined;
  private readonly registry: GpuResourceRegistry | undefined;
  private readonly pending = new Map<number, PendingJob>();
  private nextId = 1;
  private activeGeneration = 1;
  private staleDropped = 0;
  private disposed = false;

  constructor(options: DecodeClientOptions = {}) {
    this.onEvent = options.onEvent;
    this.registry = options.registry;
    this.transport =
      options.transport ??
      (typeof Worker === 'function'
        ? new BrowserDecodeWorkerTransport()
        : new InlineDecodeWorkerTransport());
    this.transport.onMessage((response) => {
      this.handleResponse(response);
    });
  }

  get currentGeneration(): number {
    return this.activeGeneration;
  }

  get droppedStaleCount(): number {
    return this.staleDropped;
  }

  get inFlightCount(): number {
    return this.pending.size;
  }

  setGeneration(generation: number): void {
    this.activeGeneration = generation;
    for (const [id, job] of this.pending) {
      if (job.generation !== generation) {
        this.pending.delete(id);
        job.cleanupTracking?.();
        this.staleDropped += 1;
        job.resolve(null);
      }
    }
  }

  decode(params: {
    readonly generation: number;
    readonly kind: DecodeAssetKind;
    readonly assetId: string;
    readonly contentHash: string;
    readonly url?: string;
    readonly payload?: ArrayBuffer;
  }): Promise<DecodeWorkerSuccess | null> {
    if (this.disposed || params.generation !== this.activeGeneration) {
      this.staleDropped += 1;
      return Promise.resolve(null);
    }

    const id = this.nextId;
    this.nextId += 1;

    return new Promise((resolve) => {
      const cleanupTracking = this.registry?.trackInFlightJob(`decode:${id}`, () => {
        if (this.pending.delete(id)) {
          resolve(null);
        }
      });

      this.pending.set(id, {
        generation: params.generation,
        assetId: params.assetId,
        resolve,
        ...(cleanupTracking ? { cleanupTracking } : {}),
      });

      const transfer: Transferable[] = params.payload ? [params.payload] : [];
      const req: DecodeWorkerRequest = {
        id,
        generation: params.generation,
        kind: params.kind,
        assetId: params.assetId,
        contentHash: params.contentHash,
        ...(params.url !== undefined ? { url: params.url } : {}),
        ...(params.payload !== undefined ? { payload: params.payload } : {}),
      };
      this.transport.postMessage(req, transfer);
    });
  }

  private handleResponse(response: DecodeWorkerResponse): void {
    const job = this.pending.get(response.id);
    if (!job) {
      if (response.generation !== this.activeGeneration) {
        this.staleDropped += 1;
      }
      return;
    }
    this.pending.delete(response.id);
    job.cleanupTracking?.();

    if (this.disposed || response.generation !== this.activeGeneration) {
      this.staleDropped += 1;
      job.resolve(null);
      return;
    }

    if (!response.ok) {
      this.onEvent?.({
        type: 'asset_load_degraded',
        assetId: response.assetId,
        reason: response.error,
        ...(response.statusCode !== undefined ? { statusCode: response.statusCode } : {}),
        fallbackApplied:
          response.kind === 'e235_glb' ? 'parametric_consist_fallback' : 'procedural_tile_fallback',
      });
      job.resolve(null);
      return;
    }

    job.resolve(response);
  }

  dispose(): void {
    if (this.disposed) {
      return;
    }
    this.disposed = true;
    for (const [id, job] of this.pending) {
      this.pending.delete(id);
      job.cleanupTracking?.();
      job.resolve(null);
    }
    this.transport.terminate();
  }
}
