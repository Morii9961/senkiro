import { readFileSync } from 'node:fs';
import { e235Assets } from '@senkiro/rail-3d-assets';
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';

import {
  attachContextLossHandlers,
  buildBufferGeometryFromTile,
  CorridorStreamScheduler,
  type DecodeWorkerRequest,
  type DecodeWorkerResponse,
  type DecodeWorkerTransport,
  DedicatedDecodeClient,
  type DomEventTargetLike,
  detectWebGL2Capabilities,
  encodeTileChunkBinary,
  FrameUploadQueue,
  GpuResourceRegistry,
  InlineDecodeWorkerTransport,
  processDecodeRequest,
  type SceneEngineEvent,
  type WebGL2ContextProbe,
} from '../src/index.ts';

function makeSampleTileBinary(): ArrayBuffer {
  return encodeTileChunkBinary({
    positions: new Float32Array([0, 0, 0, 1, 0, 0, 0, 0, 1]),
    normals: new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0]),
    uvs: new Float32Array([0, 0, 1, 0, 0, 1]),
    indices: new Uint32Array([0, 1, 2]),
  });
}

class FakeCanvasEventTarget implements DomEventTargetLike {
  private readonly map = new Map<string, Set<EventListenerOrEventListenerObject>>();

  addEventListener(type: string, listener: EventListenerOrEventListenerObject): void {
    const set = this.map.get(type) ?? new Set();
    set.add(listener);
    this.map.set(type, set);
  }

  removeEventListener(type: string, listener: EventListenerOrEventListenerObject): void {
    this.map.get(type)?.delete(listener);
  }

  dispatch(type: string, event: { preventDefault?: () => void } = {}): void {
    for (const listener of this.map.get(type) ?? []) {
      if (typeof listener === 'function') {
        listener(event as unknown as Event);
      } else {
        listener.handleEvent(event as unknown as Event);
      }
    }
  }

  listenerCount(type?: string): number {
    if (type) {
      return this.map.get(type)?.size ?? 0;
    }
    let total = 0;
    for (const set of this.map.values()) {
      total += set.size;
    }
    return total;
  }
}

describe('M1 · Streaming scheduler, dedicated decode worker, and GPU lifecycle', () => {
  it('prioritizes forward frustum and braking zone while retaining rear hysteresis before eviction', () => {
    const scheduler = new CorridorStreamScheduler<string>({
      prefetchSeconds: 8,
      baseLookaheadM: 256,
      rearHysteresisM: 200,
      evictionHysteresisM: 120,
      maxConcurrentLoads: 8,
    });

    // Corridor runs roughly south (+Z)
    scheduler.registerTiles([
      {
        tileId: 'rear-far',
        ix: 0,
        iz: -4,
        contentHash: 'h-rf',
        center: { x: 0, y: 0, z: -700 },
        radiusM: 181,
      },
      {
        tileId: 'rear-near',
        ix: 0,
        iz: -1,
        contentHash: 'h-rn',
        center: { x: 0, y: 0, z: -120 },
        radiusM: 181,
      },
      {
        tileId: 'ahead-1',
        ix: 0,
        iz: 1,
        contentHash: 'h-a1',
        center: { x: 0, y: 0, z: 220 },
        radiusM: 181,
      },
      {
        tileId: 'station-braking',
        ix: 0,
        iz: 2,
        contentHash: 'h-sb',
        center: { x: 0, y: 0, z: 520 },
        radiusM: 181,
        isStationZone: true,
      },
    ]);

    const gen = scheduler.currentGeneration;
    scheduler.commitLoaded('rear-far', gen, 'h-rf', 'mesh-rf', 1024, 1024);
    scheduler.commitLoaded('rear-near', gen, 'h-rn', 'mesh-rn', 1024, 1024);

    const plan = scheduler.plan({
      position: { x: 0, y: 38, z: 0 },
      forwardXZ: { x: 0, z: 1 },
      speedMps: 20, // ~72 km/h => braking ~210 m, prefetch 160 m
      upcomingStopPosition: { x: 0, y: 38, z: 520 },
      approachingStopDistanceM: 520,
    });

    expect(plan.brakingDistanceM).toBeGreaterThan(200);
    expect(plan.forwardWindowM).toBeGreaterThan(600);
    expect(plan.toLoad.map((t) => t.tileId)).toContain('station-braking');
    expect(plan.toLoad.map((t) => t.tileId)).toContain('ahead-1');
    expect(plan.toLoad[0]?.tileId).toBe('station-braking');
    expect(plan.retained).toContain('rear-near');
    expect(plan.toEvict).toContain('rear-far');
    expect(plan.toEvict).not.toContain('rear-near');
  });

  it('discards stale decode responses after generation bump across scheduler, client, and upload queue', async () => {
    const scheduler = new CorridorStreamScheduler<string>();
    scheduler.registerTiles([
      {
        tileId: 't0',
        ix: 0,
        iz: 0,
        contentHash: 'hash-v1',
        center: { x: 0, y: 0, z: 0 },
        radiusM: 181,
      },
    ]);

    const gen1 = scheduler.currentGeneration;
    scheduler.markRequested('t0', gen1);
    const gen2 = scheduler.bumpGeneration();

    const staleCommit = scheduler.commitLoaded('t0', gen1, 'hash-v1', 'stale', 512, 512);
    expect(staleCommit.accepted).toBe(false);
    expect(staleCommit.reason).toBe('stale_generation');
    expect(scheduler.droppedStaleResponses).toBe(1);
    expect(scheduler.cachedTileCount).toBe(0);

    const freshCommit = scheduler.commitLoaded('t0', gen2, 'hash-v1', 'fresh', 512, 512);
    expect(freshCommit.accepted).toBe(true);
    expect(scheduler.cachedTileCount).toBe(1);

    // Delayed worker transport to verify DedicatedDecodeClient generation discard
    let pendingRespond: (() => void) | null = null;
    let messageHandler: ((resp: DecodeWorkerResponse) => void) | null = null;
    const delayedTransport: DecodeWorkerTransport = {
      postMessage(req: DecodeWorkerRequest) {
        pendingRespond = () => {
          messageHandler?.({
            id: req.id,
            generation: req.generation,
            assetId: req.assetId,
            contentHash: req.contentHash,
            kind: req.kind,
            ok: true,
            cpuBackingBytes: 64,
          });
        };
      },
      onMessage(handler) {
        messageHandler = handler;
      },
      terminate() {},
    };

    const client = new DedicatedDecodeClient({ transport: delayedTransport });
    const reqPromise = client.decode({
      generation: 1,
      kind: 'tile_chunk',
      assetId: 't0',
      contentHash: 'hash-v1',
      payload: makeSampleTileBinary(),
    });
    client.setGeneration(2);
    (pendingRespond as (() => void) | null)?.();

    expect(await reqPromise).toBeNull();
    expect(client.droppedStaleCount).toBeGreaterThanOrEqual(1);
    client.dispose();

    // FrameUploadQueue drops stale generation tasks and time-slices valid ones
    const queue = new FrameUploadQueue(2, 100);
    const executed: string[] = [];
    queue.enqueue({
      id: 'u1',
      generation: 1,
      assetId: 'old',
      execute: () => executed.push('old'),
    });
    queue.enqueue({
      id: 'u2',
      generation: 2,
      assetId: 'a',
      execute: () => executed.push('a'),
    });
    queue.enqueue({
      id: 'u3',
      generation: 2,
      assetId: 'b',
      execute: () => executed.push('b'),
    });
    queue.enqueue({
      id: 'u4',
      generation: 2,
      assetId: 'c',
      execute: () => executed.push('c'),
    });

    expect(queue.processFrame(2)).toBe(2);
    expect(executed).toEqual(['a', 'b']);
    expect(queue.droppedStaleCount).toBe(1);
    expect(queue.pendingCount).toBe(1);
    expect(queue.processFrame(2)).toBe(1);
    expect(executed).toEqual(['a', 'b', 'c']);
  });

  it('decodes transferable tile chunks and real E235 Draco GLB in dedicated worker and degrades cleanly on 404', async () => {
    const tileOutcome = await processDecodeRequest({
      id: 1,
      generation: 1,
      kind: 'tile_chunk',
      assetId: 'tile-0-0',
      contentHash: 'h1',
      payload: makeSampleTileBinary(),
    });
    expect(tileOutcome.response.ok).toBe(true);
    expect(tileOutcome.transferables).toHaveLength(4);
    if (tileOutcome.response.ok && tileOutcome.response.tile) {
      const registry = new GpuResourceRegistry();
      const geom = buildBufferGeometryFromTile(tileOutcome.response.tile, registry);
      expect(geom.attributes.position?.count).toBe(3);
      expect(registry.measureGeometryCpuBytes()).toBeGreaterThan(0);
      registry.disposeAll();
      expect(registry.getCounts().geometries).toBe(0);
    }

    // Real E235 lead LOD0 Draco GLB from @senkiro/rail-3d-assets
    const glbBytes = readFileSync(
      new URL(`../../rail-3d-assets/${e235Assets.leadLod0.glbPath}`, import.meta.url),
    );
    const glbBuffer = glbBytes.buffer.slice(
      glbBytes.byteOffset,
      glbBytes.byteOffset + glbBytes.byteLength,
    );
    const glbOutcome = await processDecodeRequest({
      id: 2,
      generation: 1,
      kind: 'e235_glb',
      assetId: e235Assets.leadLod0.id,
      contentHash: 'e235-r1',
      payload: glbBuffer,
    });
    expect(glbOutcome.response.ok).toBe(true);
    expect(glbOutcome.transferables).toHaveLength(1);
    if (glbOutcome.response.ok && glbOutcome.response.glb) {
      expect(glbOutcome.response.glb.dracoCompressed).toBe(true);
      expect(glbOutcome.response.glb.nodeNames).toContain('cab_front_assembly');
      expect(glbOutcome.response.glb.materialNames).toContain('mat_e235_glass_ext');
    }

    // 404 graceful degradation
    const events: SceneEngineEvent[] = [];
    const fakeFetch = vi.fn(
      async () => new Response(null, { status: 404 }),
    ) as unknown as typeof fetch;
    const client = new DedicatedDecodeClient({
      transport: new InlineDecodeWorkerTransport(fakeFetch),
      onEvent: (ev) => events.push(ev),
    });
    const missing = await client.decode({
      generation: 1,
      kind: 'e235_glb',
      assetId: 'missing-asset',
      contentHash: 'bad',
      url: 'https://assets.invalid/missing.glb',
    });
    expect(missing).toBeNull();
    expect(events).toHaveLength(1);
    expect(events[0]?.type).toBe('asset_load_degraded');
    if (events[0]?.type === 'asset_load_degraded') {
      expect(events[0].statusCode).toBe(404);
      expect(events[0].fallbackApplied).toBe('parametric_consist_fallback');
    }
    client.dispose();
  });

  it('detects WebGL2 capabilities, BPTC/RGTC fallback, missing WebGL2, and context lost/restored', () => {
    const missing = detectWebGL2Capabilities(null);
    expect(missing.webgl2Supported).toBe(false);
    expect(missing.textureFallbackMode).toBe('fallback_rgba8_512');

    const noCompressionGl: WebGL2ContextProbe = {
      getExtension(name) {
        return name === 'EXT_texture_filter_anisotropic' ? {} : null;
      },
      getParameter() {
        return 8;
      },
    };
    const fallbackCaps = detectWebGL2Capabilities(noCompressionGl);
    expect(fallbackCaps.webgl2Supported).toBe(true);
    expect(fallbackCaps.bptcSupported).toBe(false);
    expect(fallbackCaps.rgtcSupported).toBe(false);
    expect(fallbackCaps.textureFallbackMode).toBe('fallback_rgba8_512');
    expect(fallbackCaps.maxFallbackTextureSize).toBe(512);
    expect(fallbackCaps.maxAnisotropy).toBe(8);

    const fullGl: WebGL2ContextProbe = {
      getExtension() {
        return {};
      },
      getParameter(pname) {
        if (pname === 0x84ff) {
          return 16;
        }
        return 'Mock GPU';
      },
    };
    const fullCaps = detectWebGL2Capabilities(fullGl);
    expect(fullCaps.webgl2Supported).toBe(true);
    expect(fullCaps.bptcSupported).toBe(true);
    expect(fullCaps.rgtcSupported).toBe(true);
    expect(fullCaps.textureFallbackMode).toBe('compressed');
    expect(fullCaps.timerQuerySupported).toBe(true);

    // Context lost/restored events
    const canvas = new FakeCanvasEventTarget();
    const registry = new GpuResourceRegistry();
    const events: SceneEngineEvent[] = [];
    let suspended = false;
    let restored = false;

    attachContextLossHandlers(canvas, registry, {
      onEmit: (ev) => events.push(ev),
      onSuspend: () => {
        suspended = true;
      },
      onRestore: () => {
        restored = true;
      },
      now: () => 1234,
    });

    const preventDefault = vi.fn();
    canvas.dispatch('webglcontextlost', { preventDefault });
    expect(preventDefault).toHaveBeenCalledOnce();
    expect(suspended).toBe(true);
    expect(events[0]).toEqual({ type: 'context_lost', timestampMs: 1234 });

    canvas.dispatch('webglcontextrestored');
    expect(restored).toBe(true);
    expect(events[1]).toEqual({ type: 'context_restored', timestampMs: 1234 });

    registry.disposeAll();
    expect(canvas.listenerCount()).toBe(0);
    expect(registry.getCounts().domListeners).toBe(0);
  });

  it('releases 100% of GPU resources, timer queries, DOM listeners, and in-flight jobs across 10 mount/dispose cycles', () => {
    const canvas = new FakeCanvasEventTarget();
    const registry = new GpuResourceRegistry();
    let deletedQueries = 0;
    let cancelledJobs = 0;

    for (let cycle = 0; cycle < 10; cycle += 1) {
      const geom = registry.trackGeometry(new THREE.BoxGeometry(1, 1, 1));
      const tex = registry.trackTexture(new THREE.DataTexture(new Uint8Array(16), 2, 2));
      const mat = registry.trackMaterial(new THREE.MeshStandardMaterial({ map: tex }));
      const rt = registry.trackRenderTarget(new THREE.WebGLRenderTarget(64, 64));
      registry.trackTimerQuery({
        query: {} as WebGLQuery,
        gl: {
          deleteQuery: () => {
            deletedQueries += 1;
          },
        },
      });
      attachContextLossHandlers(canvas, registry, { onEmit: () => {} });
      registry.trackInFlightJob(`job-${cycle}`, () => {
        cancelledJobs += 1;
      });

      expect(geom.attributes.position?.count).toBeGreaterThan(0);
      expect(mat.map).toBe(tex);
      expect(rt.width).toBe(64);
      expect(registry.getCounts()).toEqual({
        geometries: 1,
        materials: 1,
        textures: 1,
        renderTargets: 1,
        timerQueries: 1,
        domListeners: 2,
        inFlightJobs: 1,
      });

      registry.disposeAll();

      expect(registry.getCounts()).toEqual({
        geometries: 0,
        materials: 0,
        textures: 0,
        renderTargets: 0,
        timerQueries: 0,
        domListeners: 0,
        inFlightJobs: 0,
      });
      expect(canvas.listenerCount()).toBe(0);
      expect(registry.measureGeometryCpuBytes()).toBe(0);
    }

    expect(deletedQueries).toBe(10);
    expect(cancelledJobs).toBe(10);
  });
});
