/**
 * Byte access to remote sources. The compiler never talks to the network directly: it asks a
 * `ByteFetcher`, which in production is a disk-caching HTTP client and in tests an in-memory map.
 * Every failure is explicit (`SourceFetchError`); there is no "return empty bytes" path.
 */

export interface ByteRange {
  /** First byte, inclusive. */
  readonly start: number;
  /** Last byte, inclusive. */
  readonly end: number;
}

export type SourceFetchErrorCode = 'NOT_FOUND' | 'HTTP_ERROR' | 'NETWORK' | 'BAD_RANGE';

export class SourceFetchError extends Error {
  override readonly name = 'SourceFetchError';
  readonly code: SourceFetchErrorCode;
  readonly url: string;
  readonly status: number | null;

  constructor(code: SourceFetchErrorCode, url: string, status: number | null, message: string) {
    super(`[${code}] ${url}: ${message}`);
    this.code = code;
    this.url = url;
    this.status = status;
  }
}

/** One completed request, kept for the pack manifest's provenance section. */
export interface FetchRecord {
  readonly url: string;
  readonly range: ByteRange | null;
  readonly bytes: number;
  readonly fromCache: boolean;
}

export interface ByteFetcher {
  /** GET the whole resource, or an inclusive byte range of it. */
  fetch(url: string, range?: ByteRange): Promise<Uint8Array>;
  /** Total size of a resource that supports range requests. */
  size(url: string): Promise<number>;
  /** Resolves redirects once; range requests are then issued against the final URL. */
  resolve(url: string): Promise<string>;
}

/** Wraps a fetcher and records every request (for provenance and tests). */
export class RecordingFetcher implements ByteFetcher {
  readonly #inner: ByteFetcher;
  readonly records: FetchRecord[] = [];

  constructor(inner: ByteFetcher) {
    this.#inner = inner;
  }

  async fetch(url: string, range?: ByteRange): Promise<Uint8Array> {
    const bytes = await this.#inner.fetch(url, range);
    this.records.push({ url, range: range ?? null, bytes: bytes.length, fromCache: false });
    return bytes;
  }

  size(url: string): Promise<number> {
    return this.#inner.size(url);
  }

  resolve(url: string): Promise<string> {
    return this.#inner.resolve(url);
  }
}

/** Limits concurrent async work (network requests, CPU-heavy decode batches). */
export class Semaphore {
  #available: number;
  readonly #waiters: (() => void)[] = [];

  constructor(permits: number) {
    if (!Number.isInteger(permits) || permits < 1) {
      throw new RangeError(`Semaphore needs at least one permit, got ${permits}.`);
    }
    this.#available = permits;
  }

  async run<T>(task: () => Promise<T>): Promise<T> {
    if (this.#available > 0) {
      this.#available -= 1;
    } else {
      await new Promise<void>((resolve) => this.#waiters.push(resolve));
    }
    try {
      return await task();
    } finally {
      const next = this.#waiters.shift();
      if (next) {
        next();
      } else {
        this.#available += 1;
      }
    }
  }
}

/** Runs `fn` over `items` with at most `limit` in flight, preserving result order. */
export async function mapLimit<T, R>(
  items: readonly T[],
  limit: number,
  fn: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  const out = new Array<R>(items.length);
  let next = 0;
  const worker = async (): Promise<void> => {
    while (next < items.length) {
      const i = next;
      next += 1;
      out[i] = await fn(items[i] as T, i);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return out;
}

export const LARGE_FILE_CHUNK_BYTES = 8 * 1024 * 1024;

/**
 * Downloads a large resource as a sequence of range requests (each cached and retried on its
 * own), so an interrupted transfer resumes instead of restarting. Falls back to one request for
 * resources that fit in a single chunk.
 */
export async function fetchInChunks(
  fetcher: ByteFetcher,
  url: string,
  chunkBytes = LARGE_FILE_CHUNK_BYTES,
  concurrency = 4,
): Promise<Uint8Array> {
  const total = await fetcher.size(url);
  if (total <= chunkBytes) {
    return fetcher.fetch(url);
  }
  const ranges: ByteRange[] = [];
  for (let start = 0; start < total; start += chunkBytes) {
    ranges.push({ start, end: Math.min(total, start + chunkBytes) - 1 });
  }
  const out = new Uint8Array(total);
  await mapLimit(ranges, concurrency, async (range) => {
    out.set(await fetcher.fetch(url, range), range.start);
  });
  return out;
}

/** In-memory fetcher for tests and fixtures: URL → bytes. Missing URLs are 404s. */
export class MemoryFetcher implements ByteFetcher {
  readonly #files = new Map<string, Uint8Array>();
  readonly requested: string[] = [];

  set(url: string, bytes: Uint8Array): this {
    this.#files.set(url, bytes);
    return this;
  }

  has(url: string): boolean {
    return this.#files.has(url);
  }

  async fetch(url: string, range?: ByteRange): Promise<Uint8Array> {
    this.requested.push(url);
    const bytes = this.#files.get(url);
    if (!bytes) {
      throw new SourceFetchError('NOT_FOUND', url, 404, 'not present in the memory fetcher');
    }
    if (!range) {
      return bytes.slice();
    }
    if (range.start < 0 || range.end < range.start || range.end >= bytes.length) {
      throw new SourceFetchError(
        'BAD_RANGE',
        url,
        416,
        `range ${range.start}-${range.end} of ${bytes.length}`,
      );
    }
    return bytes.slice(range.start, range.end + 1);
  }

  async size(url: string): Promise<number> {
    const bytes = this.#files.get(url);
    if (!bytes) {
      throw new SourceFetchError('NOT_FOUND', url, 404, 'not present in the memory fetcher');
    }
    return bytes.length;
  }

  async resolve(url: string): Promise<string> {
    return url;
  }
}
