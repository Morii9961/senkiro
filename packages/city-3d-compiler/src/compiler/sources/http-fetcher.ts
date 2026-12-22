/**
 * Node HTTP fetcher with a content cache on disk. Cache entries are keyed by URL + range and are
 * written atomically (temp file + rename), so an interrupted compile never leaves a truncated
 * entry behind. HTTP 404 is reported as `NOT_FOUND`; every other non-2xx status as `HTTP_ERROR`.
 */

import { createHash } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { type ByteFetcher, type ByteRange, Semaphore, SourceFetchError } from './fetcher.ts';

export interface HttpFetcherOptions {
  /** Directory for cached responses (outside the repository). */
  readonly cacheDir: string;
  readonly concurrency?: number;
  readonly retries?: number;
  /** Generic client id; never personal data. */
  readonly userAgent?: string;
  readonly onRequest?: (info: { url: string; range: ByteRange | null; bytes: number }) => void;
}

const DEFAULT_USER_AGENT = 'senkiro-city-3d-compiler/0 (offline city pack compiler)';

function cacheKey(url: string, range: ByteRange | null): string {
  const h = createHash('sha256')
    .update(url)
    .update(range ? `#${range.start}-${range.end}` : '#all')
    .digest('hex');
  return `${h.slice(0, 2)}/${h}`;
}

export class CachingHttpFetcher implements ByteFetcher {
  readonly #opts: HttpFetcherOptions;
  readonly #gate: Semaphore;
  readonly #resolved = new Map<string, Promise<string>>();
  networkRequests = 0;
  networkBytes = 0;
  cacheHits = 0;

  constructor(opts: HttpFetcherOptions) {
    this.#opts = opts;
    this.#gate = new Semaphore(opts.concurrency ?? 6);
  }

  async #request(url: string, range: ByteRange | null): Promise<Uint8Array> {
    const retries = this.#opts.retries ?? 3;
    let lastError: unknown = null;
    for (let attempt = 0; attempt <= retries; attempt += 1) {
      let response: Response;
      try {
        const headers: Record<string, string> = {
          'User-Agent': this.#opts.userAgent ?? DEFAULT_USER_AGENT,
        };
        if (range) {
          headers.Range = `bytes=${range.start}-${range.end}`;
        }
        response = await fetch(url, { headers });
      } catch (error) {
        lastError = error;
        await new Promise((r) => setTimeout(r, 500 * 2 ** attempt));
        continue;
      }
      if (response.status === 404) {
        throw new SourceFetchError('NOT_FOUND', url, 404, 'HTTP 404');
      }
      if (range && response.status !== 206) {
        if (response.status >= 500 && attempt < retries) {
          await response.arrayBuffer().catch(() => undefined);
          await new Promise((r) => setTimeout(r, 500 * 2 ** attempt));
          continue;
        }
        throw new SourceFetchError(
          'HTTP_ERROR',
          url,
          response.status,
          `expected 206 for range ${range.start}-${range.end}, got ${response.status}`,
        );
      }
      if (!range && !response.ok) {
        if (response.status >= 500 && attempt < retries) {
          await response.arrayBuffer().catch(() => undefined);
          await new Promise((r) => setTimeout(r, 500 * 2 ** attempt));
          continue;
        }
        throw new SourceFetchError('HTTP_ERROR', url, response.status, `HTTP ${response.status}`);
      }
      let bytes: Uint8Array;
      try {
        bytes = new Uint8Array(await response.arrayBuffer());
      } catch (error) {
        // The connection dropped mid-body: retry the whole request.
        lastError = error;
        await new Promise((r) => setTimeout(r, 500 * 2 ** attempt));
        continue;
      }
      if (range && bytes.length !== range.end - range.start + 1) {
        throw new SourceFetchError(
          'BAD_RANGE',
          url,
          response.status,
          `range ${range.start}-${range.end} returned ${bytes.length} bytes`,
        );
      }
      this.networkRequests += 1;
      this.networkBytes += bytes.length;
      return bytes;
    }
    throw new SourceFetchError(
      'NETWORK',
      url,
      null,
      lastError instanceof Error ? lastError.message : String(lastError),
    );
  }

  async fetch(url: string, range?: ByteRange): Promise<Uint8Array> {
    const key = cacheKey(url, range ?? null);
    const path = join(this.#opts.cacheDir, key);
    try {
      const cached = new Uint8Array(await readFile(path));
      this.cacheHits += 1;
      this.#opts.onRequest?.({ url, range: range ?? null, bytes: cached.length });
      return cached;
    } catch {
      // not cached yet
    }
    const bytes = await this.#gate.run(() => this.#request(url, range ?? null));
    await mkdir(join(this.#opts.cacheDir, key.slice(0, 2)), { recursive: true });
    const tmp = `${path}.${process.pid}.${Date.now()}.tmp`;
    await writeFile(tmp, bytes);
    await rename(tmp, path);
    this.#opts.onRequest?.({ url, range: range ?? null, bytes: bytes.length });
    return bytes;
  }

  async size(url: string): Promise<number> {
    const key = cacheKey(url, { start: -1, end: -1 });
    const path = join(this.#opts.cacheDir, `${key}.size`);
    try {
      return Number(await readFile(path, 'utf8'));
    } catch {
      // not cached yet
    }
    const total = await this.#gate.run(async () => {
      const response = await fetch(url, {
        headers: { Range: 'bytes=0-0', 'User-Agent': this.#opts.userAgent ?? DEFAULT_USER_AGENT },
      });
      await response.arrayBuffer().catch(() => undefined);
      if (response.status === 404) {
        throw new SourceFetchError('NOT_FOUND', url, 404, 'HTTP 404');
      }
      const contentRange = response.headers.get('content-range');
      const match = contentRange ? /\/(\d+)$/.exec(contentRange) : null;
      if (response.status !== 206 || !match) {
        throw new SourceFetchError(
          'HTTP_ERROR',
          url,
          response.status,
          'server does not support byte ranges',
        );
      }
      return Number(match[1]);
    });
    await mkdir(join(this.#opts.cacheDir, key.slice(0, 2)), { recursive: true });
    await writeFile(path, String(total));
    return total;
  }

  resolve(url: string): Promise<string> {
    let pending = this.#resolved.get(url);
    if (!pending) {
      pending = this.#resolveOnce(url);
      this.#resolved.set(url, pending);
    }
    return pending;
  }

  async #resolveOnce(url: string): Promise<string> {
    const key = cacheKey(url, { start: -2, end: -2 });
    const path = join(this.#opts.cacheDir, `${key}.location`);
    try {
      return await readFile(path, 'utf8');
    } catch {
      // not cached yet
    }
    let current = url;
    for (let hop = 0; hop < 8; hop += 1) {
      const response = await fetch(current, {
        redirect: 'manual',
        headers: { Range: 'bytes=0-0', 'User-Agent': this.#opts.userAgent ?? DEFAULT_USER_AGENT },
      });
      await response.arrayBuffer().catch(() => undefined);
      const location = response.headers.get('location');
      if (response.status >= 300 && response.status < 400 && location) {
        current = new URL(location, current).toString();
        continue;
      }
      if (response.status === 404) {
        throw new SourceFetchError('NOT_FOUND', current, 404, 'HTTP 404');
      }
      break;
    }
    await mkdir(join(this.#opts.cacheDir, key.slice(0, 2)), { recursive: true });
    await writeFile(path, current);
    return current;
  }
}
