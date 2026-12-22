import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { fetchInChunks } from '../src/compiler/sources/fetcher.ts';
import { CachingHttpFetcher } from '../src/compiler/sources/http-fetcher.ts';

const BODY = Uint8Array.from({ length: 5000 }, (_, i) => (i * 7) % 256);
let server: Server;
let base: string;
let cacheDir: string;
let hits: string[] = [];
let dropNext = 0;

beforeAll(async () => {
  server = createServer((req, res) => {
    hits.push(`${req.url} ${req.headers.range ?? ''}`.trim());
    if (req.url === '/latest') {
      res.writeHead(302, { location: '/dated' }).end();
      return;
    }
    if (req.url !== '/dated') {
      res.writeHead(404).end();
      return;
    }
    const m = /^bytes=(\d+)-(\d+)$/.exec(req.headers.range ?? '');
    const start = m ? Number(m[1]) : 0;
    const end = m ? Number(m[2]) : BODY.length - 1;
    const part = BODY.subarray(start, end + 1);
    res.writeHead(m ? 206 : 200, {
      'content-length': part.length,
      ...(m ? { 'content-range': `bytes ${start}-${end}/${BODY.length}` } : {}),
    });
    if (part.length > 1 && dropNext > 0) {
      dropNext -= 1;
      res.write(part.subarray(0, 10), () => res.destroy());
      return;
    }
    res.end(part);
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  cacheDir = await mkdtemp(join(tmpdir(), 'senkiro-fetch-test-'));
});

afterAll(async () => {
  server.close();
  await rm(cacheDir, { recursive: true, force: true });
});

beforeEach(async () => {
  hits = [];
  dropNext = 0;
  await rm(cacheDir, { recursive: true, force: true });
});

describe('CachingHttpFetcher', () => {
  it('resolves redirects once and serves repeats from disk', async () => {
    const f = new CachingHttpFetcher({ cacheDir });
    const url = await f.resolve(`${base}/latest`);
    expect(url).toBe(`${base}/dated`);
    expect(await f.fetch(url)).toEqual(BODY);
    hits = [];
    const again = new CachingHttpFetcher({ cacheDir });
    expect(await again.resolve(`${base}/latest`)).toBe(url);
    expect(await again.fetch(url)).toEqual(BODY);
    expect(hits).toEqual([]);
    expect(again.cacheHits).toBe(1);
  });

  it('survives connections dropped mid-body and never caches a partial response', async () => {
    dropNext = 2;
    const f = new CachingHttpFetcher({ cacheDir, retries: 3 });
    expect(await fetchInChunks(f, `${base}/dated`, 2000, 1)).toEqual(BODY);
    const files = await readdir(cacheDir, { recursive: true });
    expect(files.some((p) => p.endsWith('.tmp'))).toBe(false);
    hits = [];
    expect(
      await fetchInChunks(new CachingHttpFetcher({ cacheDir }), `${base}/dated`, 2000),
    ).toEqual(BODY);
    expect(hits).toEqual([]);
  });

  it('gives up with a typed error, and reports 404 without retrying', async () => {
    dropNext = 99;
    const f = new CachingHttpFetcher({ cacheDir, retries: 0 });
    await expect(f.fetch(`${base}/dated`)).rejects.toMatchObject({ code: 'NETWORK' });
    hits = [];
    await expect(f.fetch(`${base}/nope`)).rejects.toMatchObject({ code: 'NOT_FOUND', status: 404 });
    expect(hits).toHaveLength(1);
  });
});
