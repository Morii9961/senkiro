import { expect, it } from 'vitest';
import { benchmarkRoutes } from '../scripts/benchmark.ts';

it('builds and queries the synthetic network within four times the Phase 2 budgets', () => {
  const results = benchmarkRoutes(Date.now, 25, 8);
  expect(results.buildMs).toBeLessThanOrEqual(500 * 4);
  expect(results.station.p95).toBeLessThanOrEqual(25 * 4);
  expect(results.area.p95).toBeLessThanOrEqual(100 * 4);
});
