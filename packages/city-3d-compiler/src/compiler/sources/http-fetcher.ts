/**
 * Node HTTP fetcher with a content cache on disk. Cache entries are keyed by URL + range and are
 * written atomically (temp file + rename), so an interrupted compile never leaves a truncated
 * entry behind. Dropped connections and 5xx answers are retried with back-off on every kind of
 * request, including redirect resolution and size probes. HTTP 404 is reported as `NOT_FOUND`; every other non-2xx status as `HTTP_ERROR`.
 */

import { createHash } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { type ByteFetcher, type ByteRange, Semaphore, SourceFetchError } from './fetcher.ts';

export interface HttpFetcherOptions {
  /** Directory for cached responses (outside the repository). */
  readonly cacheDir: string;
  readonly concurrency?: number;
  /** Further attempts after the first (default 3), 0.5 s apart and doubling up to 30 s. */
  readonly retries?: number;
  /** Generic client id; never personal data. */
  readonly userAgent?: string;
  readonly onRequest?: (info: { url: string; range: ByteRange | null; bytes: number }) => void;
}

const DEFAULT_USER_AGENT = 'city-pack-compiler/0';

const MAX_REDIRECTS = 8;
const MAX_BACKOFF_MS = 30_000;

function statusError(url: string, status: number, message: string): SourceFetchError {
  return status === 404
    ? new SourceFetchError('NOT_FOUND', url, 404, 'HTTP 404')
    : new SourceFetchError('HTTP_ERROR', url, status, message);
}

/** `fetch` hides the reason (ECONNRESET, ENOTFOUND, …) in `cause`. */
function networkMessage(error: unknown): string {
  if (!(error instanceof Error)) {
    return String(error);
  }
  return error.cause instanceof Error ? `${error.message}: ${error.cause.message}` : error.message;
}

/** Drops an unwanted body without downloading it. */
async function discard(response: Response): Promise<void> {
  await response.body?.cancel().catch(() => undefined);
}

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

  #get(url: string, headers: Record<string, string>, redirect?: 'manual'): Promise<Response> {
    return fetch(url, {
      headers: { 'User-Agent': this.#opts.userAgent ?? DEFAULT_USER_AGENT, ...headers },
      ...(redirect ? { redirect } : {}),
    });
  }

  /**
   * Runs one request, trying again with exponential back-off when the connection failed or the
   * server answered 5xx. A 404 and every other status is final at once.
   */
  async #retry<T>(url: string, once: () => Promise<T>): Promise<T> {
    const retries = this.#opts.retries ?? 3;
    for (let attempt = 0; ; attempt += 1) {
      try {
        return await once();
      } catch (error) {
        const failure =
          error instanceof SourceFetchError
            ? error
            : new SourceFetchError('NETWORK', url, null, networkMessage(error));
        const transient = failure.code === 'NETWORK' || (failure.status ?? 0) >= 500;
        if (!transient || attempt >= retries) {
          throw failure;
        }
        await new Promise((r) => setTimeout(r, Math.min(MAX_BACKOFF_MS, 500 * 2 ** attempt)));
      }
    }
  }

  #request(url: string, range: ByteRange | null): Promise<Uint8Array> {
    return this.#retry(url, async () => {
      const response = await this.#get(
        url,
        range ? { Range: `bytes=${range.start}-${range.end}` } : {},
      );
      if (range ? response.status !== 206 : !response.ok) {
        await discard(response);
        throw statusError(
          url,
          response.status,
          range
            ? `expected 206 for range ${range.start}-${range.end}, got ${response.status}`
            : `HTTP ${response.status}`,
        );
      }
      // A connection dropped mid-body rejects here and the whole request is repeated.
      const bytes = new Uint8Array(await response.arrayBuffer());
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
    });
  }

  /** Temp file + rename, so an interrupted run never leaves a truncated entry behind. */
  async #store(relativePath: string, data: Uint8Array | string): Promise<void> {
    const path = join(this.#opts.cacheDir, relativePath);
    await mkdir(dirname(path), { recursive: true });
    const tmp = `${path}.${process.pid}.${Date.now()}.tmp`;
    await writeFile(tmp, data);
    await rename(tmp, path);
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
    await this.#store(key, bytes);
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
    const total = await this.#gate.run(() =>
      this.#retry(url, async () => {
        const response = await this.#get(url, { Range: 'bytes=0-0' });
        await discard(response);
        const match = /\/(\d+)$/.exec(response.headers.get('content-range') ?? '');
        if (response.status !== 206 || !match) {
          throw statusError(
            url,
            response.status,
            `HTTP ${response.status}; the server did not answer a byte range request`,
          );
        }
        return Number(match[1]);
      }),
    );
    await this.#store(`${key}.size`, String(total));
    return total;
  }

  resolve(url: string): Promise<string> {
    let pending = this.#resolved.get(url);
    if (!pending) {
      pending = this.#resolveOnce(url).catch((error: unknown) => {
        this.#resolved.delete(url); // a later call may try again
        throw error;
      });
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
    for (let hop = 0; hop < MAX_REDIRECTS; hop += 1) {
      const target = current;
      const next = await this.#gate.run(() => this.#retry(target, () => this.#location(target)));
      if (next === null) {
        // Only an address that answered is remembered; every failure above throws first.
        await this.#store(`${key}.location`, target);
        return target;
      }
      current = next;
    }
    throw new SourceFetchError('HTTP_ERROR', url, null, `more than ${MAX_REDIRECTS} redirects`);
  }

  /** Where `url` redirects to, or null if it is the resource itself. */
  async #location(url: string): Promise<string | null> {
    const response = await this.#get(url, { Range: 'bytes=0-0' }, 'manual');
    await discard(response);
    const location = response.headers.get('location');
    if (response.status >= 300 && response.status < 400 && location) {
      return new URL(location, url).toString();
    }
    if (!response.ok) {
      throw statusError(url, response.status, `HTTP ${response.status}`);
    }
    return null;
  }
}
