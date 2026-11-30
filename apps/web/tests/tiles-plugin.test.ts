/**
 * `senkiroTiles` Vite plugin (P1-W2 M1): `/tiles/*.pmtiles` straight from
 * `@senkiro/data-kansai`, with byte ranges answered as `206` for the `pmtiles` client.
 */
// @vitest-environment node
import { readFileSync, statSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  dataKansaiTilesDir,
  parseByteRange,
  TILE_ARCHIVES,
  tilesMiddleware,
} from '../vite/senkiro-tiles.ts';

describe('parseByteRange', () => {
  it('reads closed, open-ended and suffix ranges', () => {
    expect(parseByteRange('bytes=0-16383', 100_000)).toEqual({ start: 0, end: 16383 });
    expect(parseByteRange('bytes=99990-', 100_000)).toEqual({ start: 99990, end: 99999 });
    expect(parseByteRange('bytes=-10', 100_000)).toEqual({ start: 99990, end: 99999 });
    expect(parseByteRange('bytes=10-999999', 100)).toEqual({ start: 10, end: 99 });
  });

  it('serves the whole file without a usable range and refuses impossible ones', () => {
    expect(parseByteRange(undefined, 10)).toBeNull();
    expect(parseByteRange('bytes=0-1,5-6', 10)).toBeNull();
    expect(parseByteRange('items=0-1', 10)).toBeNull();
    expect(parseByteRange('bytes=10-', 10)).toBe('unsatisfiable');
    expect(parseByteRange('bytes=5-2', 10)).toBe('unsatisfiable');
  });
});

describe('tilesMiddleware over the data-kansai archives', () => {
  const dir = dataKansaiTilesDir();
  let server: Server;
  let base = '';

  beforeAll(async () => {
    const handle = tilesMiddleware(dir);
    server = createServer((req, res) =>
      handle(req, res, () => {
        res.statusCode = 404;
        res.end('fallthrough');
      }),
    );
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });
  afterAll(() => new Promise<void>((resolve) => server.close(() => resolve())));

  it('finds all three published archives in the package', () => {
    for (const name of TILE_ARCHIVES) {
      expect(statSync(join(dir, name)).size).toBeGreaterThan(100_000);
    }
  });

  it('answers a range request with 206 and the exact bytes (PMTiles v3 magic first)', async () => {
    const response = await fetch(`${base}/tiles/kansai-rail.pmtiles`, {
      headers: { Range: 'bytes=0-126' },
    });
    expect(response.status).toBe(206);
    const size = statSync(join(dir, 'kansai-rail.pmtiles')).size;
    expect(response.headers.get('content-range')).toBe(`bytes 0-126/${size}`);
    expect(response.headers.get('accept-ranges')).toBe('bytes');
    const bytes = new Uint8Array(await response.arrayBuffer());
    expect(bytes).toHaveLength(127);
    expect(new TextDecoder().decode(bytes.slice(0, 7))).toBe('PMTiles');
    expect(bytes[7]).toBe(3);
    const file = readFileSync(join(dir, 'kansai-rail.pmtiles'));
    expect(Buffer.from(bytes).equals(file.subarray(0, 127))).toBe(true);
  });

  it('serves the whole archive with 200, and 416 past the end', async () => {
    const whole = await fetch(`${base}/tiles/kanto-rail-vertical.odbl.pmtiles`);
    expect(whole.status).toBe(200);
    expect((await whole.arrayBuffer()).byteLength).toBe(
      statSync(join(dir, 'kanto-rail-vertical.odbl.pmtiles')).size,
    );
    const past = await fetch(`${base}/tiles/kanto-rail.pmtiles`, {
      headers: { Range: 'bytes=999999999-' },
    });
    expect(past.status).toBe(416);
  });

  it('only serves the three archive names', async () => {
    expect((await fetch(`${base}/tiles/../package.json`)).status).toBe(404);
    expect((await fetch(`${base}/tiles/other.pmtiles`)).status).toBe(404);
  });
});
