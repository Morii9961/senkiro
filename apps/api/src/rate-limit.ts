const MAX_KEYS = 50_000;

export interface RateLimit {
  max: number;
  windowMs: number;
}

/**
 * Fixed windows in memory, enough for the single API process this project deploys. Returns the
 * seconds to wait, or 0 when the request may proceed.
 */
export function createRateLimiter(
  { max, windowMs }: RateLimit,
  now: () => number,
): (key: string) => number {
  const windows = new Map<string, { count: number; endsAt: number }>();
  return (key) => {
    const at = now();
    const current = windows.get(key);
    if (current !== undefined && current.endsAt > at) {
      current.count += 1;
      return current.count > max ? Math.ceil((current.endsAt - at) / 1000) : 0;
    }
    windows.delete(key);
    if (windows.size >= MAX_KEYS) {
      for (const [other, { endsAt }] of windows) {
        // Insertion order is expiry order, so the first live window ends the sweep.
        if (endsAt > at && windows.size < MAX_KEYS) {
          break;
        }
        windows.delete(other);
      }
    }
    windows.set(key, { count: 1, endsAt: at + windowMs });
    return 0;
  };
}
