import { crc32 } from '@senkiro/city-3d-core';
import { beforeAll, describe, expect, it } from 'vitest';
import {
  crc32Hex,
  PACK_MANIFEST_FILE,
  type PackManifest,
  type PackTile,
} from '../src/pack-manifest.ts';
import type {
  CityTileStreamError,
  LoadRequest,
  TileDecoder,
  TilePayload,
} from '../src/streaming/protocol.ts';
import {
  CityTileStreamManager,
  type CityTileStreamOptions,
  type FrustumPlane,
  type TileReadyEvent,
} from '../src/streaming/stream-manager.ts';
import { type FetchLike, InProcessTileDecoder } from '../src/streaming/tile-loader.ts';
import { type CompiledSyntheticPack, compileSyntheticPack } from './fixtures/compiled-pack.ts';

const BASE = 'https://cdn.example/packs/city';
let pack: CompiledSyntheticPack;
let files: Map<string, Uint8Array>;

/** HTTP server over the compiled pack; unknown paths answer 404. */
const serve =
  (source: ReadonlyMap<string, Uint8Array>): FetchLike =>
  async (url) => {
    const bytes = source.get(url.slice(BASE.length + 1));
    return bytes
      ? { ok: true, status: 200, arrayBuffer: async () => bytes.slice().buffer as ArrayBuffer }
      : { ok: false, status: 404, arrayBuffer: async () => new ArrayBuffer(0) };
  };

const centre = (t: PackTile): [number, number, number] => [t.tx * 256 + 128, t.ty * 256 + 128, 50];

beforeAll(async () => {
  pack = await compileSyntheticPack('sapporo-chuo');
  files = pack.writer.files;
}, 120_000);

const open = (
  options: Partial<CityTileStreamOptions> = {},
  source: ReadonlyMap<string, Uint8Array> = files,
): Promise<CityTileStreamManager> =>
  CityTileStreamManager.open(BASE, new InProcessTileDecoder(serve(source)), serve(source), options);

describe('streaming a compiled pack', () => {
  it('loads near tiles completely and delivers strongly typed payloads', async () => {
    const ready: TileReadyEvent[] = [];
    const m = await open({ onTileReady: (e) => ready.push(e) });
    m.update({ eye: centre(m.manifest.tiles[0] as PackTile) });
    await m.idle();
    expect(ready).toHaveLength(4);
    for (const { payload, tile } of ready) {
      expect(payload.terrain?.positions).toBeInstanceOf(Float32Array);
      expect(payload.mesh?.buildings?.normals).toBeInstanceOf(Int8Array);
      expect(payload.mesh?.buildings?.indices).toBeInstanceOf(Uint32Array);
      expect(payload.mesh?.buildings?.records).toHaveLength(tile.stats.buildings);
      expect(payload.gi?.irradiance).toBeInstanceOf(Uint16Array);
      expect(payload.ortho?.jpeg.subarray(0, 2)).toEqual(Uint8Array.of(0xff, 0xd8));
    }
    expect(m.debugStats()).toMatchObject({ residentTiles: 4, inflight: 0, loadsFailed: 0 });
    m.dispose();
  });

  it('returns to zero after 10 load/unload cycles', async () => {
    let live = 0;
    const parts = new Map<string, Set<string>>();
    const m = await open({
      onTileReady: (e) => {
        const held = parts.get(e.key) ?? new Set();
        for (const p of ['terrain', 'ortho', 'mesh', 'gi'] as const) {
          if (e.payload[p]) {
            expect(held.has(p)).toBe(false); // never delivered twice while resident
            held.add(p);
            live += 1;
          }
        }
        parts.set(e.key, held);
      },
      onTileReleased: (key, released) => {
        for (const p of released) {
          expect(parts.get(key)?.delete(p)).toBe(true);
          live -= 1;
        }
      },
    });
    const near = centre(m.manifest.tiles[0] as PackTile);
    const away: [number, number, number] = [near[0] + 50_000, near[1], 50];
    const peaks = new Set<number>();
    for (let i = 0; i < 10; i += 1) {
      m.update({ eye: near });
      await m.idle();
      expect(live).toBe(16);
      peaks.add(m.debugStats().residentBytes);
      m.update({ eye: away });
      expect(live).toBe(0);
      expect(m.debugStats()).toMatchObject({ residentTiles: 0, residentBytes: 0, inflight: 0 });
    }
    expect(peaks.size).toBe(1);
    expect(m.debugStats()).toMatchObject({
      loadsStarted: 40,
      loadsCompleted: 40,
      partsReleased: 160,
      tilesReleased: 40,
    });
    m.dispose();
  });

  it('settles on the nearest tiles when the budget is tight, without evict/reload churn', async () => {
    const m0 = await open();
    m0.update({ eye: centre(m0.manifest.tiles[0] as PackTile) });
    await m0.idle();
    const all = m0.debugStats().residentBytes;
    m0.dispose();
    const budget = Math.round(all * 0.4);
    const m = await open({ maxResidentBytes: budget });
    const home = m.manifest.tiles[0] as PackTile;
    for (let i = 0; i < 5; i += 1) {
      m.update({ eye: centre(home) });
      await m.idle();
    }
    const settled = m.debugStats();
    expect(settled.residentBytes).toBeLessThanOrEqual(budget);
    expect(m.residentParts(home.key)).toHaveLength(4);
    for (let i = 0; i < 20; i += 1) {
      m.update({ eye: centre(home) });
      await m.idle();
    }
    expect(m.debugStats().loadsStarted).toBe(settled.loadsStarted);
    // Moving to the far corner makes the least recently useful tile give way.
    const other = m.manifest.tiles.find((t) => t.tx !== home.tx && t.ty !== home.ty) as PackTile;
    for (let i = 0; i < 5; i += 1) {
      m.update({ eye: centre(other) });
      await m.idle();
    }
    expect(m.residentParts(other.key)).toHaveLength(4);
    expect(m.debugStats().residentBytes).toBeLessThanOrEqual(budget);
    m.dispose();
    expect(m.debugStats()).toMatchObject({ residentTiles: 0, residentBytes: 0 });
  });
});

describe('scheduling (synthetic manifest grid)', () => {
  /** Decoder that records requests and resolves only when told to. */
  class ManualDecoder implements TileDecoder {
    readonly requests: {
      request: LoadRequest;
      finish: () => void;
      signal?: AbortSignal | undefined;
    }[] = [];
    disposed = false;

    load(request: LoadRequest, signal?: AbortSignal): Promise<TilePayload> {
      return new Promise((resolve) => {
        const payload: Record<string, unknown> = { key: request.tile.key, tx: 0, ty: 0, bytes: 0 };
        for (const p of request.parts) {
          payload[p] = { data: new Uint8Array(1000) };
        }
        this.requests.push({
          request,
          signal,
          finish: () => resolve(payload as unknown as TilePayload),
        });
      });
    }

    dispose(): void {
      this.disposed = true;
    }
  }
  const strip = (count: number): PackManifest => {
    const base = pack.manifest.tiles[0] as PackTile;
    return {
      ...pack.manifest,
      tiles: Array.from({ length: count }, (_, i) => ({
        ...base,
        tx: i,
        ty: 0,
        key: `${pack.manifest.epsg}/${i}_0`,
      })),
    };
  };
  const setup = (count: number, options: Partial<CityTileStreamOptions> = {}) => {
    const decoder = new ManualDecoder();
    const manager = new CityTileStreamManager({
      baseUrl: BASE,
      manifest: strip(count),
      decoder,
      ...options,
    });
    return { decoder, manager };
  };
  const flush = (): Promise<void> => new Promise((r) => setTimeout(r, 0));

  it('requests everything near, no GI in the middle ring and only terrain + ortho far away', () => {
    const { decoder, manager } = setup(14, { maxConcurrentLoads: 99 });
    manager.update({ eye: [10, 128, 0] });
    const parts = decoder.requests.map((r) => [r.request.tile.tx, r.request.parts.join('+')]);
    expect(parts).toEqual([
      [0, 'terrain+ortho+mesh+gi'],
      [1, 'terrain+ortho+mesh+gi'],
      [2, 'terrain+ortho+mesh'],
      [3, 'terrain+ortho+mesh'],
      [4, 'terrain+ortho+mesh'],
      [5, 'terrain+ortho'],
      [6, 'terrain+ortho'],
      [7, 'terrain+ortho'],
      [8, 'terrain+ortho'],
      [9, 'terrain+ortho'],
      [10, 'terrain+ortho'],
    ]);
  });

  it('respects the concurrency cap and prefers tiles inside the frustum', async () => {
    const { decoder, manager } = setup(8, { maxConcurrentLoads: 2 });
    const x = 4 * 256 + 128;
    // Half-space e ≥ x: looking east.
    const frustum: FrustumPlane[] = [[1, 0, 0, -x]];
    manager.update({ eye: [x, 128, 0], frustum });
    expect(decoder.requests.map((r) => r.request.tile.tx)).toEqual([4, 5]);
    decoder.requests[0]?.finish();
    await flush();
    expect(decoder.requests.map((r) => r.request.tile.tx)).toEqual([4, 5, 6]);
    decoder.requests[1]?.finish();
    await flush();
    // Tile 3 is as close as tile 5 but lies behind the camera.
    expect(decoder.requests.map((r) => r.request.tile.tx).slice(0, 4)).toEqual([4, 5, 6, 7]);
    expect(manager.debugStats().inflight).toBe(2);
  });

  it('upgrades by loading only the missing parts and releases them again past the hysteresis', async () => {
    const released: [string, string][] = [];
    const { decoder, manager } = setup(1, {
      onTileReleased: (key, parts) => released.push([key, parts.join('+')]),
    });
    const step = async (e: number): Promise<void> => {
      manager.update({ eye: [e, 128, 0] });
      decoder.requests.at(-1)?.finish();
      await flush();
    };
    const key = `${pack.manifest.epsg}/0_0`;
    await step(-2000);
    await step(-900);
    await step(-300);
    expect(decoder.requests.map((r) => r.request.parts.join('+'))).toEqual([
      'terrain+ortho',
      'mesh',
      'gi',
    ]);
    await step(-450); // beyond nearM, still inside nearM × 1.25
    expect(released).toEqual([]);
    await step(-600);
    await step(-1400);
    await step(-3300);
    expect(released).toEqual([
      [key, 'gi'],
      [key, 'mesh'],
      [key, 'terrain+ortho'],
    ]);
    expect(manager.debugStats().residentTiles).toBe(0);
  });

  it('cancels loads that left the far ring and ignores their late result', async () => {
    let delivered = 0;
    const { decoder, manager } = setup(1, { onTileReady: () => (delivered += 1) });
    manager.update({ eye: [0, 0, 0] });
    manager.update({ eye: [90_000, 0, 0] });
    expect(decoder.requests[0]?.signal?.aborted).toBe(true);
    decoder.requests[0]?.finish();
    await flush();
    expect(delivered).toBe(0);
    expect(manager.debugStats()).toMatchObject({
      residentTiles: 0,
      inflight: 0,
      loadsCancelled: 1,
    });
    manager.dispose();
    expect(decoder.disposed).toBe(true);
  });
});

describe('explicit failures, never a placeholder', () => {
  const failing = async (mutate: (m: Map<string, Uint8Array>, t: PackTile) => void) => {
    const broken = new Map(files);
    const tile = pack.manifest.tiles[0] as PackTile;
    mutate(broken, tile);
    const errors: CityTileStreamError[] = [];
    const ready: string[] = [];
    const m = await open(
      { onError: (e) => errors.push(e), onTileReady: (e) => ready.push(e.key) },
      broken,
    );
    for (let i = 0; i < 3; i += 1) {
      m.update({ eye: centre(tile) });
      await m.idle();
    }
    expect(ready).not.toContain(tile.key);
    expect(m.residentParts(tile.key)).toEqual([]);
    expect(ready).toHaveLength(3); // the healthy neighbours still stream
    expect(errors).toHaveLength(1); // reported once, not retried in a storm
    expect(errors[0]?.tileKey).toBe(tile.key);
    expect(m.failure(tile.key)).toBe(errors[0]);
    m.dispose();
    return errors[0] as CityTileStreamError;
  };
  /** Replaces a file and makes the manifest agree with its new size and CRC. */
  const forge = (
    m: Map<string, Uint8Array>,
    t: PackTile,
    kind: 'mesh' | 'terrain',
    bytes: Uint8Array,
  ): void => {
    m.set(t.files[kind].path, bytes);
    const manifest = structuredClone(pack.manifest);
    const entry = manifest.tiles.find((x) => x.key === t.key) as PackTile;
    entry.files[kind].bytes = bytes.length;
    entry.files[kind].crc32 = crc32Hex(crc32(bytes));
    m.set(PACK_MANIFEST_FILE, new TextEncoder().encode(JSON.stringify(manifest)));
  };

  it('missing manifest → MANIFEST_MISSING', async () => {
    await expect(open({}, new Map())).rejects.toMatchObject({
      name: 'CityTileStreamError',
      code: 'MANIFEST_MISSING',
    });
  });

  it('HTML fallback page or wrong schema → MANIFEST_INVALID', async () => {
    const text = (s: string): Map<string, Uint8Array> =>
      new Map([[PACK_MANIFEST_FILE, new TextEncoder().encode(s)]]);
    await expect(open({}, text('<!doctype html>'))).rejects.toMatchObject({
      code: 'MANIFEST_INVALID',
    });
    await expect(open({}, text('{"schema":"x"}'))).rejects.toMatchObject({
      code: 'MANIFEST_INVALID',
    });
  });

  it('tile 404 → TILE_NOT_FOUND', async () => {
    const e = await failing((m, t) => m.delete(t.files.giProbes.path));
    expect(e.code).toBe('TILE_NOT_FOUND');
    expect(e.url).toContain('gi-probes.bin');
  });

  it('flipped byte → CRC_MISMATCH', async () => {
    const e = await failing((m, t) => {
      const bytes = (m.get(t.files.mesh.path) as Uint8Array).slice();
      bytes[500] = (bytes[500] as number) ^ 1;
      m.set(t.files.mesh.path, bytes);
    });
    expect(e.code).toBe('CRC_MISMATCH');
  });

  it('truncated file → SIZE_MISMATCH', async () => {
    const e = await failing((m, t) =>
      m.set(t.files.terrain.path, (m.get(t.files.terrain.path) as Uint8Array).slice(0, 100)),
    );
    expect(e.code).toBe('SIZE_MISMATCH');
  });

  it('garbage behind a matching manifest → DECODE_FAILED', async () => {
    const e = await failing((m, t) => forge(m, t, 'mesh', new Uint8Array(64).fill(7)));
    expect(e.code).toBe('DECODE_FAILED');
  });

  it("another tile's file → TILE_MISMATCH", async () => {
    const other = pack.manifest.tiles[1] as PackTile;
    const e = await failing((m, t) =>
      forge(m, t, 'terrain', files.get(other.files.terrain.path) as Uint8Array),
    );
    expect(e.code).toBe('TILE_MISMATCH');
  });

  it('loads a failed tile again only after an explicit retry', async () => {
    const source = new Map(files);
    const tile = pack.manifest.tiles[0] as PackTile;
    const mesh = source.get(tile.files.mesh.path) as Uint8Array;
    source.delete(tile.files.mesh.path);
    const m = await open({}, source);
    m.update({ eye: centre(tile) });
    await m.idle();
    expect(m.failure(tile.key)?.code).toBe('TILE_NOT_FOUND');
    source.set(tile.files.mesh.path, mesh);
    m.retry(tile.key);
    await m.idle();
    expect(m.failure(tile.key)).toBeNull();
    expect(m.residentParts(tile.key)).toHaveLength(4);
    m.dispose();
  });
});
