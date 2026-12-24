import { WorldRuntimeError } from './errors.ts';

export type AssetCategory = 'pbr' | 'hdri' | 'tile' | 'glb' | 'draco' | 'other';

export interface AssetFailure {
  readonly url: string;
  readonly status: number | null;
  readonly category: AssetCategory;
}

export interface AssetLedgerSnapshot {
  readonly loaded: Readonly<Record<AssetCategory, number>>;
  readonly failures: readonly AssetFailure[];
  readonly notFound: number;
}

/** Counts what the runtime really loaded, so the QA hook can prove "0 × 404". */
export class AssetLedger {
  readonly #loaded: Record<AssetCategory, number> = {
    pbr: 0,
    hdri: 0,
    tile: 0,
    glb: 0,
    draco: 0,
    other: 0,
  };
  readonly #failures: AssetFailure[] = [];

  succeeded(category: AssetCategory, count = 1): void {
    this.#loaded[category] += count;
  }

  failed(category: AssetCategory, url: string, status: number | null): void {
    this.#failures.push({ category, url, status });
  }

  /** `fetch` that records the outcome and leaves the response untouched. */
  fetcher(categorise: (url: string) => AssetCategory, base: typeof fetch): typeof fetch {
    return async (input, init) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      const category = categorise(url);
      let response: Response;
      try {
        response = await base(input, init);
      } catch (error) {
        if (!init?.signal?.aborted) {
          this.failed(category, url, null);
        }
        throw error;
      }
      if (response.ok) {
        this.succeeded(category);
      } else {
        this.failed(category, url, response.status);
      }
      return response;
    };
  }

  snapshot(): AssetLedgerSnapshot {
    return {
      loaded: { ...this.#loaded },
      failures: [...this.#failures],
      notFound: this.#failures.filter((f) => f.status === 404).length,
    };
  }
}

/** Fetches a binary asset or throws; an HTML fallback page never passes as an asset. */
export async function fetchBinary(url: string, fetchFn: typeof fetch): Promise<ArrayBuffer> {
  const response = await fetchFn(url);
  if (!response.ok) {
    throw new WorldRuntimeError('ASSET_MISSING', `HTTP ${response.status} for ${url}`, url);
  }
  if ((response.headers.get('content-type') ?? '').includes('text/html')) {
    throw new WorldRuntimeError('ASSET_MISSING', `${url} answered with an HTML page.`, url);
  }
  return response.arrayBuffer();
}
