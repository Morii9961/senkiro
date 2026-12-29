import { createHash } from 'node:crypto';
import { BoxGeometry, Group, Mesh, MeshPhysicalMaterial, Texture } from 'three';
import { describe, expect, it, vi } from 'vitest';
import {
  countTriangles,
  fetchPackFile,
  PackLoadError,
  releaseModel,
} from '../src/pack-stage/load.ts';

const body = new Uint8Array(5000).map((_, i) => i % 251);
const file = {
  url: 'https://packs.example/lead.glb',
  bytes: body.length,
  sha256: createHash('sha256').update(body).digest('hex'),
};

function answer(bytes: Uint8Array, init: ResponseInit = {}): typeof fetch {
  return vi.fn(async () => {
    const parts = [bytes.slice(0, 2000), bytes.slice(2000)];
    const stream = new ReadableStream({
      pull(controller) {
        const next = parts.shift();
        next ? controller.enqueue(next) : controller.close();
      },
    });
    return new Response(stream, init);
  }) as unknown as typeof fetch;
}

async function reasonOf(promise: Promise<unknown>): Promise<string> {
  const error = await promise.then(
    () => null,
    (e: unknown) => e,
  );
  expect(error).toBeInstanceOf(PackLoadError);
  return (error as PackLoadError).reason;
}

describe('fetchPackFile', () => {
  const signal = new AbortController().signal;

  it('returns the bytes and reports what has really arrived', async () => {
    const seen: number[] = [];
    const bytes = await fetchPackFile(file, {
      signal,
      fetch: answer(body),
      onProgress: (loaded) => seen.push(loaded),
    });
    expect(new Uint8Array(bytes)).toEqual(body);
    expect(seen).toEqual([0, 2000, 5000]);
  });

  it('tells apart why a file cannot be used', async () => {
    const load = (request: typeof fetch) =>
      reasonOf(fetchPackFile(file, { signal, fetch: request }));
    const changed = body.slice();
    changed[7] = 0;
    expect(await load(answer(body, { status: 404 }))).toBe('missing');
    expect(
      await load(answer(body, { headers: { 'content-type': 'text/html; charset=utf-8' } })),
    ).toBe('missing');
    expect(await load(answer(changed))).toBe('checksum');
    expect(await load(answer(body.slice(0, 4000)))).toBe('checksum');
    expect(await load(answer(new Uint8Array(6000)))).toBe('checksum');
    expect(await load(vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))).toBe('network');
  });

  it('gives up quietly when the reader has moved on', async () => {
    const leaving = new AbortController();
    const loading = fetchPackFile(file, {
      signal: leaving.signal,
      fetch: answer(body),
      onProgress: (loaded) => loaded === 2000 && leaving.abort(),
    });
    await expect(loading).rejects.toMatchObject({ name: 'AbortError' });
  });
});

describe('releaseModel', () => {
  it('gives back geometry, materials and every kind of picture once', () => {
    const geometry = new BoxGeometry();
    const map = new Texture();
    const coat = new Texture();
    const material = new MeshPhysicalMaterial({ map, clearcoatNormalMap: coat });
    const root = new Group().add(new Mesh(geometry, material), new Mesh(geometry, [material]));
    const parent = new Group().add(root);
    const gone: string[] = [];
    geometry.addEventListener('dispose', () => gone.push('geometry'));
    material.addEventListener('dispose', () => gone.push('material'));
    map.addEventListener('dispose', () => gone.push('map'));
    coat.addEventListener('dispose', () => gone.push('coat'));
    expect(countTriangles(root)).toBe(24);
    releaseModel(root);
    expect(gone.sort()).toEqual(['coat', 'geometry', 'map', 'material']);
    expect(parent.children).toHaveLength(0);
  });
});
