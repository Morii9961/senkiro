import { MessageChannel, type MessagePort } from 'node:worker_threads';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { PackTile } from '../src/pack-manifest.ts';
import {
  ALL_TILE_PARTS,
  type LoadRequest,
  type WorkerRequest,
  type WorkerResponse,
} from '../src/streaming/protocol.ts';
import { CityTileStreamManager } from '../src/streaming/stream-manager.ts';
import {
  collectTransferables,
  type FetchLike,
  loadTileParts,
} from '../src/streaming/tile-loader.ts';
import { CityTileWorkerClient, type WorkerLike } from '../src/streaming/worker-client.ts';
import { CityTileWorkerHost } from '../src/streaming/worker-host.ts';
import { type CompiledSyntheticPack, compileSyntheticPack } from './fixtures/compiled-pack.ts';

const BASE = '/packs/city';
let pack: CompiledSyntheticPack;
const fetchPack: FetchLike = async (url, init) => {
  init?.signal?.throwIfAborted();
  const bytes = pack.writer.files.get(url.slice(BASE.length + 1));
  return bytes
    ? { ok: true, status: 200, arrayBuffer: async () => bytes.slice().buffer as ArrayBuffer }
    : { ok: false, status: 404, arrayBuffer: async () => new ArrayBuffer(0) };
};
const request = (patch: Partial<LoadRequest> = {}): LoadRequest => ({
  baseUrl: BASE,
  cityId: pack.manifest.cityId,
  epsg: pack.manifest.epsg,
  tile: pack.manifest.tiles[0] as PackTile,
  parts: ALL_TILE_PARTS,
  ...patch,
});

beforeAll(async () => {
  pack = await compileSyntheticPack('osaka-umeda-loop');
}, 120_000);

const ports: MessagePort[] = [];
afterEach(() => {
  for (const p of ports.splice(0)) {
    p.close();
  }
  vi.unstubAllGlobals();
});

/** A worker over a real `MessageChannel`: structured clone and transfer semantics are Node's. */
function channelWorker(fetchFn: FetchLike = fetchPack) {
  const { port1, port2 } = new MessageChannel();
  ports.push(port1, port2);
  const sent: { transfer: ArrayBuffer[]; bytesAfter: number }[] = [];
  const host = new CityTileWorkerHost(
    {
      postMessage: (message: WorkerResponse, transfer) => {
        port2.postMessage(message, transfer);
        sent.push({ transfer, bytesAfter: transfer.reduce((n, b) => n + b.byteLength, 0) });
      },
    },
    fetchFn,
  );
  port2.on('message', (m: WorkerRequest) => void host.handle(m));
  let terminated = false;
  const worker: WorkerLike = {
    postMessage: (m) => port1.postMessage(m),
    addEventListener: (type: string, listener: (event: never) => void) => {
      if (type === 'message') {
        port1.on('message', (data) => listener({ data } as never));
      }
    },
    terminate: () => {
      terminated = true;
    },
  };
  return { client: new CityTileWorkerClient(worker), host, sent, isTerminated: () => terminated };
}

describe('zero-copy worker transfer', () => {
  it('lists every typed array buffer exactly once', async () => {
    const payload = await loadTileParts(request(), fetchPack);
    const buffers = collectTransferables(payload);
    expect(new Set(buffers).size).toBe(buffers.length);
    expect(buffers.reduce((n, b) => n + b.byteLength, 0)).toBe(payload.bytes);
    for (const view of [
      payload.terrain?.positions,
      payload.terrain?.indices,
      payload.mesh?.buildings?.positions,
      payload.mesh?.buildings?.aFacade,
      payload.mesh?.roads?.positions,
      payload.gi?.irradiance,
      payload.ortho?.jpeg,
    ]) {
      expect(buffers).toContain(view?.buffer);
      // No view drags a larger shared buffer along.
      expect(view?.byteLength).toBe(view?.buffer.byteLength);
    }
  });

  it('moves the buffers (detached on the worker side) and delivers identical data', async () => {
    const { client, sent } = channelWorker();
    const direct = await loadTileParts(request(), fetchPack);
    const payload = await client.load(request());
    expect(sent[0]?.transfer.length).toBeGreaterThan(20);
    expect(sent[0]?.bytesAfter).toBe(0); // transferred, not copied
    expect(payload).toEqual(direct);
    expect(payload.mesh?.buildings?.positions).toBeInstanceOf(Float32Array);
    expect(client.pending).toBe(0);
  });

  it('re-throws worker failures as typed errors', async () => {
    const { client } = channelWorker(async () => ({
      ok: false,
      status: 404,
      arrayBuffer: async () => new ArrayBuffer(0),
    }));
    await expect(client.load(request({ parts: ['terrain'] }))).rejects.toMatchObject({
      name: 'CityTileStreamError',
      code: 'TILE_NOT_FOUND',
      tileKey: (pack.manifest.tiles[0] as PackTile).key,
    });
  });

  it('cancels in the worker through an AbortSignal', async () => {
    const { client, host } = channelWorker(
      (_url, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => reject(new Error('aborted')));
        }),
    );
    const controller = new AbortController();
    const load = client.load(request({ parts: ['mesh'] }), controller.signal);
    setTimeout(() => controller.abort(), 5);
    await expect(load).rejects.toMatchObject({ code: 'ABORTED' });
    expect(host.inflight).toBe(0);
  });

  it('rejects everything pending when the client is disposed or the worker crashes', async () => {
    const { client, isTerminated } = channelWorker(() => new Promise(() => undefined));
    const load = client.load(request());
    client.dispose();
    await expect(load).rejects.toMatchObject({ code: 'ABORTED' });
    await expect(client.load(request())).rejects.toMatchObject({ code: 'WORKER_FAILED' });
    expect(isTerminated()).toBe(true);

    let crash: (e: { message?: string }) => void = () => undefined;
    const dying = new CityTileWorkerClient({
      postMessage: () => undefined,
      addEventListener: (type: string, listener: (event: never) => void) => {
        if (type === 'error') {
          crash = listener as typeof crash;
        }
      },
      terminate: () => undefined,
    });
    const pending = dying.load(request());
    crash({ message: 'out of memory' });
    await expect(pending).rejects.toMatchObject({ code: 'WORKER_FAILED' });
  });

  it('streams a pack through the worker client end to end', async () => {
    const { client } = channelWorker();
    const m = await CityTileStreamManager.open(BASE, client, fetchPack);
    const t = m.manifest.tiles[0] as PackTile;
    for (let i = 0; i < 10; i += 1) {
      m.update({ eye: [t.tx * 256 + 128, t.ty * 256 + 128, 40] });
      await m.idle();
      expect(m.debugStats().residentTiles).toBe(4);
      m.update({ eye: [t.tx * 256 + 99_999, t.ty * 256, 40] });
      expect(m.debugStats()).toMatchObject({ residentTiles: 0, residentBytes: 0 });
    }
    expect(client.pending).toBe(0);
    m.dispose();
  });
});

describe('worker entry module', () => {
  it('wires onmessage to the host and posts a transferable response', async () => {
    const posted: { message: WorkerResponse; transfer: ArrayBuffer[] }[] = [];
    const scope: { onmessage?: (e: { data: WorkerRequest }) => void } = {};
    vi.stubGlobal('postMessage', (message: WorkerResponse, transfer: ArrayBuffer[]) =>
      posted.push({ message, transfer }),
    );
    vi.stubGlobal('fetch', fetchPack);
    vi.stubGlobal('onmessage', null);
    await import('../src/streaming/city-tile.worker.ts');
    scope.onmessage = (globalThis as unknown as Required<typeof scope>).onmessage;
    scope.onmessage({ data: { type: 'load', id: 7, ...request({ parts: ['terrain'] }) } });
    await vi.waitFor(() => expect(posted).toHaveLength(1));
    expect(posted[0]?.message).toMatchObject({ id: 7, ok: true });
    expect(posted[0]?.transfer).toHaveLength(3);
  });
});
