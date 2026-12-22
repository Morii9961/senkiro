import { expect, it } from 'vitest';
import { benchmarkRoutes } from '../scripts/benchmark.ts';

/**
 * The budgets below decide this test, not the clock around it: queries that all stay within them
 * can add up to 19 s (2 s build, 34 queries of 100 ms, 34 of 400 ms). The default 5 s cut it off
 * under a full `pnpm test`, where 5.9 to 9.2 s were recorded.
 */
const BENCHMARK_TIMEOUT_MS = 30_000;

it(
  'builds and queries the synthetic network within four times the Phase 2 budgets',
  () => {
    const results = benchmarkRoutes(Date.now, 25, 8);
    expect(results.buildMs).toBeLessThanOrEqual(500 * 4);
    expect(results.station.p95).toBeLessThanOrEqual(25 * 4);
    expect(results.area.p95).toBeLessThanOrEqual(100 * 4);
  },
  BENCHMARK_TIMEOUT_MS,
);
