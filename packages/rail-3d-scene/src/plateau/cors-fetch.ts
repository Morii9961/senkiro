import { isDeprecatedLegacyPlateauUrl, PLATEAU_HOST } from './registry.ts';

export type FetchLike = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;

export interface PlateauCorsFetchStats {
  readonly totalRequests: number;
  readonly tilesetRequests: number;
  readonly tileRequests: number;
  readonly failedRequests: number;
  readonly blockedPolicyViolations: number;
}

export class PlateauCorsPolicyError extends Error {
  readonly code:
    | 'INVALID_MODE'
    | 'INVALID_CREDENTIALS'
    | 'FORBIDDEN_HEADERS'
    | 'FORBIDDEN_RANGE_HEADER'
    | 'DEPRECATED_LEGACY_URL'
    | 'UNSUPPORTED_METHOD';

  constructor(code: PlateauCorsPolicyError['code'], message: string) {
    super(message);
    this.name = 'PlateauCorsPolicyError';
    this.code = code;
  }
}

export const PLATEAU_SAFE_FETCH_OPTIONS: Readonly<Pick<RequestInit, 'mode' | 'credentials'>> =
  Object.freeze({
    mode: 'cors',
    credentials: 'omit',
  });

function extractHeaderEntries(headers: HeadersInit | undefined): [string, string][] {
  if (!headers) {
    return [];
  }
  if (typeof Headers !== 'undefined' && headers instanceof Headers) {
    const out: [string, string][] = [];
    headers.forEach((value, key) => {
      out.push([key, value]);
    });
    return out;
  }
  if (Array.isArray(headers)) {
    return headers.map(([key, value]) => [String(key), String(value)]);
  }
  return Object.entries(headers).map(([key, value]) => [key, String(value)]);
}

/**
 * Validates that a `RequestInit` obeys the `V2-W0-S1` browser CORS contract for
 * `assets.cms.plateau.reearth.io`:
 * - `mode: "cors"`
 * - `credentials: "omit"`
 * - zero custom request headers (prevents OPTIONS preflight rejection)
 * - zero `Range` header dependency (inconsistent between Chromium 206 vs Node 200 gzip)
 */
export function assertPlateauSafeFetchOptions(init?: RequestInit): void {
  if (!init) {
    return;
  }
  if (init.mode !== undefined && init.mode !== 'cors') {
    throw new PlateauCorsPolicyError(
      'INVALID_MODE',
      `PLATEAU fetch requires mode="cors", received mode="${init.mode}"`,
    );
  }
  if (init.credentials !== undefined && init.credentials !== 'omit') {
    throw new PlateauCorsPolicyError(
      'INVALID_CREDENTIALS',
      `PLATEAU fetch requires credentials="omit" (ACAO is "*"), received credentials="${init.credentials}"`,
    );
  }
  if (init.method !== undefined && init.method.toUpperCase() !== 'GET') {
    throw new PlateauCorsPolicyError(
      'UNSUPPORTED_METHOD',
      `PLATEAU fetch only permits simple CORS GET, received method="${init.method}"`,
    );
  }
  const entries = extractHeaderEntries(init.headers);
  if (entries.length > 0) {
    for (const [key] of entries) {
      if (key.toLowerCase() === 'range') {
        throw new PlateauCorsPolicyError(
          'FORBIDDEN_RANGE_HEADER',
          'PLATEAU fetch must not depend on HTTP Range requests',
        );
      }
    }
    const keys = entries.map(([key]) => key).join(', ');
    throw new PlateauCorsPolicyError(
      'FORBIDDEN_HEADERS',
      `PLATEAU fetch prohibits custom request headers (found: ${keys})`,
    );
  }
}

/**
 * Builds a guaranteed simple-CORS `RequestInit` (`mode: "cors"`, `credentials: "omit"`,
 * no `headers`, no `Range`), preserving only safe transport properties like `signal` / `cache`.
 */
export function createPlateauSafeRequestInit(
  init?: RequestInit,
  options?: { readonly strict?: boolean },
): RequestInit {
  const strict = options?.strict ?? true;
  if (strict) {
    assertPlateauSafeFetchOptions(init);
  }

  const safeInit: RequestInit = {
    method: 'GET',
    mode: 'cors',
    credentials: 'omit',
  };

  if (init?.signal !== undefined) {
    safeInit.signal = init.signal;
  }
  if (init?.cache !== undefined) {
    safeInit.cache = init.cache;
  }
  return safeInit;
}

export interface PlateauCorsFetchOptions {
  /** Reject the 3 deprecated legacy Shinjuku URLs from old `spatial-sources.json` (default true). */
  readonly rejectDeprecatedLegacyUrls?: boolean;
  /** Throw `PlateauCorsPolicyError` if caller passes forbidden headers/credentials/Range (default true). */
  readonly strictPolicy?: boolean;
  /** Optional hook invoked before each fetch for telemetry or testing. */
  readonly onRequest?: (url: string, init: RequestInit) => void;
}

export interface PlateauCorsFetchAdapter {
  readonly fetch: FetchLike;
  getStats(): PlateauCorsFetchStats;
  resetStats(): void;
}

function toUrlString(input: RequestInfo | URL): string {
  if (typeof input === 'string') {
    return input;
  }
  if (input instanceof URL) {
    return input.toString();
  }
  return input.url;
}

export function isPlateauAssetsUrl(url: string): boolean {
  try {
    return new URL(url).hostname === PLATEAU_HOST;
  } catch {
    return false;
  }
}

/**
 * Wraps `fetch` with strict `V2-W0-S1` CORS guarantees and deprecated-URL guarding.
 */
export function createPlateauCorsFetchAdapter(
  baseFetch?: FetchLike,
  options: PlateauCorsFetchOptions = {},
): PlateauCorsFetchAdapter {
  const rejectDeprecated = options.rejectDeprecatedLegacyUrls ?? true;
  const strictPolicy = options.strictPolicy ?? true;
  const resolvedFetch: FetchLike =
    baseFetch ??
    ((input, init) => {
      if (typeof globalThis.fetch !== 'function') {
        return Promise.reject(new Error('Global fetch is unavailable in this runtime'));
      }
      return globalThis.fetch(input, init);
    });

  let totalRequests = 0;
  let tilesetRequests = 0;
  let tileRequests = 0;
  let failedRequests = 0;
  let blockedPolicyViolations = 0;

  const safeFetch: FetchLike = async (input, init) => {
    const url = toUrlString(input);
    if (rejectDeprecated && isDeprecatedLegacyPlateauUrl(url)) {
      blockedPolicyViolations += 1;
      throw new PlateauCorsPolicyError(
        'DEPRECATED_LEGACY_URL',
        `Refusing deprecated legacy Shinjuku PLATEAU URL (use 2025 registry): ${url}`,
      );
    }

    let safeInit: RequestInit;
    try {
      safeInit = createPlateauSafeRequestInit(init, { strict: strictPolicy });
    } catch (error) {
      blockedPolicyViolations += 1;
      throw error;
    }

    totalRequests += 1;
    if (url.endsWith('.json') || url.includes('tileset.json')) {
      tilesetRequests += 1;
    } else {
      tileRequests += 1;
    }

    options.onRequest?.(url, safeInit);

    try {
      const response = await resolvedFetch(url, safeInit);
      if (!response.ok) {
        failedRequests += 1;
      }
      return response;
    } catch (error) {
      // An aborted request (tile left the view / re-prioritised) is not a network failure and must
      // not flip the HUD into the offline/degraded notice.
      const aborted =
        (error as { name?: string } | null)?.name === 'AbortError' ||
        init?.signal?.aborted === true;
      if (!aborted) {
        failedRequests += 1;
      }
      throw error;
    }
  };

  return {
    fetch: safeFetch,
    getStats() {
      return {
        totalRequests,
        tilesetRequests,
        tileRequests,
        failedRequests,
        blockedPolicyViolations,
      };
    },
    resetStats() {
      totalRequests = 0;
      tilesetRequests = 0;
      tileRequests = 0;
      failedRequests = 0;
      blockedPolicyViolations = 0;
    },
  };
}

/**
 * `3d-tiles-renderer` plugin enforcing simple-CORS GET (`mode: "cors"`, `credentials: "omit"`,
 * zero custom headers, zero `Range` dependency) for every tileset.json and tile content request.
 */
export class PlateauCorsFetchPlugin {
  readonly name = 'SENKIRO_PLATEAU_CORS_FETCH_PLUGIN';
  readonly adapter: PlateauCorsFetchAdapter;
  private tilesRef: { fetchOptions: RequestInit } | null = null;

  constructor(
    adapterOrFetch?: PlateauCorsFetchAdapter | FetchLike,
    options?: PlateauCorsFetchOptions,
  ) {
    if (adapterOrFetch && typeof adapterOrFetch === 'object' && 'fetch' in adapterOrFetch) {
      this.adapter = adapterOrFetch;
    } else {
      this.adapter = createPlateauCorsFetchAdapter(adapterOrFetch, options);
    }
  }

  init(tiles: { fetchOptions: RequestInit }): void {
    this.tilesRef = tiles;
    tiles.fetchOptions = {
      mode: 'cors',
      credentials: 'omit',
    };
  }

  fetchData(url: string | URL, options?: RequestInit): Promise<Response> {
    return this.adapter.fetch(url, options);
  }

  dispose(): void {
    this.tilesRef = null;
  }

  get attached(): boolean {
    return this.tilesRef !== null;
  }
}
