import { cpus } from 'node:os';
import { performance } from 'node:perf_hooks';
import process from 'node:process';
import { benchmarkRoutes } from './benchmark.ts';

const warmups = 35;
const samples = 200;
const result = benchmarkRoutes(() => performance.now(), samples, warmups);
process.stdout.write(
  `${JSON.stringify(
    { cpu: cpus()[0]?.model, dataset: 'synthetic', warmups, samples, ...result },
    null,
    2,
  )}\n`,
);
if (result.buildMs > 500 || result.station.p95 > 25 || result.area.p95 > 100) {
  process.exitCode = 1;
}
