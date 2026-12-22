/** Pack checks and the range server used by the verify and preview scripts. */
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { packProblems } from '../scripts/lib/pack.ts';
import { parseRange, startRangeServer } from '../scripts/lib/range-server.ts';
import { JAPAN_TILE_PACK } from '../src/tile-pack.ts';

const base = mkdtempSync(path.join(tmpdir(), 'senkiro-pack-'));
const dir = path.join(base, '1.0.0');
const body = 'PMTiles-test-bytes';
const writeIndex = (over: object = {}, file: object = {}) =>
  writeFileSync(
    path.join(dir, 'pack-index.json'),
    JSON.stringify({
      schemaVersion: 1,
      packId: 'tiles/japan',
      kind: 'pmtiles',
      version: '1.0.0',
      files: [
        {
          path: 'a.pmtiles',
          bytes: body.length,
          sha256: createHash('sha256').update(body).digest('hex'),
          mediaType: 'application/vnd.pmtiles',
          ...file,
        },
      ],
      attributions: [{ text: 'credit', url: null, license: 'CC BY 4.0' }],
      builtFrom: { commit: 'a'.repeat(40), command: 'test' },
      ...over,
    }),
  );

beforeAll(() => {
  mkdirSync(dir);
  writeFileSync(path.join(dir, 'a.pmtiles'), body);
  writeFileSync(path.join(base, 'secret.txt'), 'outside');
});
afterAll(() => rmSync(base, { recursive: true, force: true }));

describe('packProblems', () => {
  it('accepts a sound pack', () => {
    writeIndex();
    expect(packProblems(dir)).toEqual([]);
  });

  it.each([
    ['a missing file', {}, { path: 'b.pmtiles' }, /missing/],
    ['another hash', {}, { sha256: '0'.repeat(64) }, /SHA-256/],
    ['another size', {}, { bytes: 1 }, /size/],
    ['a path outside the pack', {}, { path: '../secret.txt' }, /leaves the pack/],
    ['another kind', { kind: 'fleet-glb' }, {}, /kind/],
    ['another version', { version: '2.0.0' }, {}, /version/],
  ])('reports %s', (_, over, file, message) => {
    writeIndex(over, file);
    expect(packProblems(dir).join('\n')).toMatch(message);
  });

  it('reports a folder without an index', () => {
    expect(packProblems(base).join()).toMatch(/pack-index\.json is missing/);
  });
});

describe('Git manifest', () => {
  it('names three files with sizes and hashes', () => {
    expect(JAPAN_TILE_PACK.packId).toBe('tiles/japan');
    expect(JAPAN_TILE_PACK.files.map((f) => f.path)).toEqual([
      'japan-rail.pmtiles',
      'japan-municipalities.pmtiles',
      'japan-municipalities.geojsonl.gz',
    ]);
    for (const file of JAPAN_TILE_PACK.files) {
      expect(file.sha256).toMatch(/^[0-9a-f]{64}$/);
      expect(file.bytes).toBeGreaterThan(1_000_000);
    }
  });
});

describe('range server', () => {
  it.each([
    ['bytes=0-3', [0, 3]],
    ['bytes=5-', [5, 9]],
    ['bytes=-2', [8, 9]],
    ['bytes=8-99', [8, 9]],
    ['bytes=10-12', null],
    ['bytes=-', null],
    ['items=0-1', null],
    [undefined, undefined],
  ])('reads %s of ten bytes', (header, expected) => {
    expect(parseRange(header, 10)).toEqual(expected);
  });

  it('serves parts of a file, and nothing outside the folder', async () => {
    const { server, url } = await startRangeServer({ root: dir }, 0);
    try {
      const part = await fetch(`${url}/a.pmtiles`, { headers: { Range: 'bytes=0-6' } });
      expect(part.status).toBe(206);
      expect(part.headers.get('content-range')).toBe(`bytes 0-6/${body.length}`);
      expect(await part.text()).toBe('PMTiles');
      const beyond = await fetch(`${url}/a.pmtiles`, { headers: { Range: 'bytes=900-' } });
      expect(beyond.status).toBe(416);
      expect((await fetch(`${url}/%2e%2e%2fsecret.txt`)).status).toBe(403);
      expect((await fetch(`${url}/none.pmtiles`)).status).toBe(404);
      expect((await fetch(`${url}/a.pmtiles`, { method: 'POST' })).status).toBe(405);
    } finally {
      server.close();
      server.closeAllConnections();
    }
  });
});
