/** `/world-3d/**` straight from the packages that own the files: every file 200, anything else 404. */
// @vitest-environment node
import { mkdirSync, mkdtempSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { WORLD_CORRIDORS } from '../../src/features/rail-3d/world-corridors.ts';
import {
  EXTERNAL_PACKS,
  externalWorld3dMounts,
  listWorld3dFiles,
  WORLD_3D_PACKS,
  world3dMiddleware,
} from '../../src/modules/rail-3d/vite/world-3d-assets.ts';

const files = listWorld3dFiles();
let server: Server;
let base = '';

beforeAll(async () => {
  const handle = world3dMiddleware(files);
  server = createServer((req, res) =>
    handle(req, res, () => {
      res.statusCode = 200;
      res.end('<!doctype html>');
    }),
  );
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(
  () =>
    new Promise<void>((resolve) => {
      server.closeAllConnections();
      server.close(() => resolve());
    }),
);

describe('world-3d static files', () => {
  it('lists the pack, the materials, the V3 models and the Draco decoder', () => {
    const names = [...files.keys()];
    const count = (pattern: RegExp) => names.filter((n) => pattern.test(n)).length;
    expect(count(/^packs\/tokyo-yamanote-west\/.*\.senk3d$/)).toBe(53);
    expect(count(/^packs\/tokyo-yamanote-west\/.*r_-?\d+_-?\d+\.jpg$/)).toBe(53);
    expect(count(/^materials\/.*\.hdr$/)).toBe(3);
    expect(count(/^models\/v3-fleet\/.*\.glb$/)).toBeGreaterThan(0);
    expect(count(/^models\/v3-station\/.*\.glb$/)).toBeGreaterThan(0);
    expect(count(/^models\/v2-shared\/.*\.glb$/)).toBeGreaterThan(0);
    expect(names).toContain('draco/draco_decoder.wasm');
    expect(names).toContain('draco/draco_wasm_wrapper.js');
  });

  it('answers every listed file with 200 and its full size', async () => {
    for (const [name, path] of files) {
      const response = await fetch(`${base}/world-3d/${name}`, { method: 'HEAD' });
      expect(response.status, name).toBe(200);
      expect(Number(response.headers.get('content-length')), name).toBe(statSync(path).size);
      expect(response.headers.get('content-type'), name).not.toContain('text/html');
    }
  });

  it('serves the bytes, and 304 for the same version', async () => {
    const name = 'draco/draco_decoder.wasm';
    const response = await fetch(`${base}/world-3d/${name}`);
    expect(response.headers.get('content-type')).toBe('application/wasm');
    expect(new Uint8Array(await response.arrayBuffer()).slice(0, 4)).toEqual(
      new Uint8Array([0, 0x61, 0x73, 0x6d]),
    );
    const again = await fetch(`${base}/world-3d/${name}`, {
      headers: { 'If-None-Match': response.headers.get('etag') ?? '' },
    });
    expect(again.status).toBe(304);
  });

  it('never lets the page fallback pass for a missing tile, and stays inside its folders', async () => {
    for (const path of [
      'packs/tokyo-yamanote-west/none.senk3d',
      '..%2Fpackage.json',
      'packs/tokyo-yamanote-west/%E0%A4%A',
      '%',
      '',
    ]) {
      const response = await fetch(`${base}/world-3d/${path}`);
      expect(response.status, path).toBe(404);
      await response.body?.cancel();
    }
    const post = await fetch(`${base}/world-3d/draco/draco_decoder.wasm`, { method: 'POST' });
    expect(post.status).toBe(405);
    await post.body?.cancel();
    const other = await fetch(`${base}/other`);
    expect(other.status).toBe(200);
    await other.body?.cancel();
  });
});

describe('packs outside the repository', () => {
  let dir = '';
  beforeAll(() => {
    dir = mkdtempSync(join(tmpdir(), 'senkiro-packs-'));
    for (const file of [
      'osaka-namba/pack-manifest.json',
      'p4-fleet/some-series/1/lead.glb',
      'p4-fleet-lod/some-series/2/lead.mid.glb',
      'p4-station-kit/underground/1/kit.glb',
      'private/notes.txt',
    ]) {
      mkdirSync(dirname(join(dir, file)), { recursive: true });
      writeFileSync(join(dir, file), file);
    }
  });
  afterAll(() => rmSync(dir, { recursive: true, force: true }));

  it('mounts the known ones that are there, and nothing else in that folder', () => {
    expect([...listWorld3dFiles(externalWorld3dMounts(dir)).keys()].sort()).toEqual([
      'models/p4-fleet-lod/some-series/2/lead.mid.glb',
      'models/p4-fleet/some-series/1/lead.glb',
      'models/p4-station-kit/underground/1/kit.glb',
      'packs/osaka-namba/pack-manifest.json',
    ]);
  });

  it('is empty, not an error, without the folder', () => {
    expect(externalWorld3dMounts(join(dir, 'none')).size).toBe(0);
  });

  it('knows the pack of every corridor', () => {
    const packs = [...new Set(WORLD_CORRIDORS.map((c) => c.cityId))].sort();
    expect([...WORLD_3D_PACKS, ...EXTERNAL_PACKS].sort()).toEqual(packs);
  });
});
