/**
 * Pictures of a car in all three levels from the same place, and how far they differ.
 * node tools/fleet-lod/shots.ts --series <name> --car <car> --out <dir> [--packs <dir>]
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { p4Fleet } from '../../src/manifests/p4-fleet.ts';
import { fleetLodPath } from '../../src/manifests/p4-fleet-lod.ts';
import { openBench } from './browser.ts';

const { values } = parseArgs({
  options: {
    series: { type: 'string', default: '' },
    car: { type: 'string', default: 'lead' },
    out: { type: 'string', default: '' },
    packs: { type: 'string', default: process.env.SENKIRO_PACKS_DIR ?? '' },
  },
});
const series = p4Fleet[values.series];
const entry = series?.cars[values.car];
if (!series || !entry || !values.out || !values.packs) {
  throw new Error('Give --series, --car, --out and --packs or SENKIRO_PACKS_DIR.');
}
const urls = (['near', 'mid', 'far'] as const).map((level) => {
  const path = fleetLodPath(
    { series: values.series, version: series.version },
    entry.file.replace(/\.glb$/, ''),
    level,
  );
  if (!path) {
    throw new Error(`${values.series} ${series.version} has no level ${level}.`);
  }
  return `/packs/${path}`;
});

interface Difference {
  /** Mean difference in brightness over the car, 0 to 255. */
  readonly mean: number;
  readonly bias: number;
  /** Share of the pixels of the car that differ by more than 25. */
  readonly over25: number;
  readonly pixels: number;
}

mkdirSync(values.out, { recursive: true });
const bench = await openBench({ packs: values.packs }, 110);
const rows: object[] = [];
for (const distance of [30, 80, 200]) {
  for (const [view, azimuth, height, night] of [
    ['track', 35, 1.6, false],
    ['side', 80, 5, false],
    ['above', 60, Math.min(20, distance * 0.4), false],
    ['night', 35, 1.6, true],
  ] as const) {
    const { diff, png } = await bench.call<{ diff: Difference[]; png: string }>('compare', {
      urls,
      distance,
      azimuth,
      height,
      night,
      width: 1920,
      height_px: 1080,
    });
    const file = `${values.series}-${values.car}-${distance}m-${view}.png`;
    writeFileSync(join(values.out, file), Buffer.from(png, 'base64'));
    const [, mid, far] = diff as [Difference, Difference, Difference];
    rows.push({ distance, view, mid, far });
    const text = (d: Difference) => `${d.mean.toFixed(2)} ${(d.over25 * 100).toFixed(1)}%`;
    process.stdout.write(
      `${values.series} ${values.car} ${distance} m ${view}: mid ${text(mid)} | far ${text(far)} | ${mid.pixels} px\n`,
    );
  }
}
writeFileSync(
  join(values.out, `${values.series}-${values.car}.json`),
  `${JSON.stringify(rows, null, 2)}\n`,
);
await bench.close();
