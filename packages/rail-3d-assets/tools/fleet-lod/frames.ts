/**
 * Frame time and memory on the card of whole trains, each case in a fresh browser.
 * node tools/fleet-lod/frames.ts --series <name> --cars lead,mid,…,lead-rear [--tracks 2] --out <dir>
 * The last car is turned round. Windows only for the memory; elsewhere it stays null.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { p4Fleet } from '../../src/manifests/p4-fleet.ts';
import {
  type FleetLodLevel,
  fleetLodPath,
  pickFleetLod,
} from '../../src/manifests/p4-fleet-lod.ts';
import { openBench } from './browser.ts';

const { values } = parseArgs({
  options: {
    series: { type: 'string', default: '' },
    cars: { type: 'string', default: '' },
    tracks: { type: 'string', default: '1' },
    out: { type: 'string', default: '' },
    packs: { type: 'string', default: process.env.SENKIRO_PACKS_DIR ?? '' },
  },
});
const series = p4Fleet[values.series];
if (!series || !values.cars || !values.out || !values.packs) {
  throw new Error('Give --series, --cars, --out and --packs or SENKIRO_PACKS_DIR.');
}
const { version } = series;
const keys = values.cars.split(',');
let head = 0;
const cars = keys.map((key, i) => {
  const car = series.cars[key];
  if (!car) {
    throw new Error(`${values.series} has no car ${key}.`);
  }
  const x = head - car.couplingLengthM / 2;
  head -= car.couplingLengthM;
  return { file: car.file.replace(/\.glb$/, ''), x, turned: i === keys.length - 1 };
});
const middle = head / 2;
/** On a platform beside the third car, and over the whole train. */
const EYES = {
  platform: { eye: [(cars[2] ?? cars[0])?.x ?? 0, 2.7, 6], target: [middle, 2, 0] },
  overview: { eye: [middle + 60, 45, 170], target: [middle, 2, 0] },
} as const;
type Eye = keyof typeof EYES;

/** Memory of one process on the card, megabytes. */
function gpuMemoryMb(pid: number | null): number | null {
  if (process.platform !== 'win32' || pid === null) {
    return null;
  }
  const text = execFileSync('pwsh', [
    '-NoProfile',
    '-Command',
    `(Get-Counter '\\GPU Process Memory(pid_${pid}_*)\\Dedicated Usage').CounterSamples | Measure-Object CookedValue -Sum | ForEach-Object Sum`,
  ]).toString();
  return Math.round(Number(text) / 1e6);
}

async function measure(rule: FleetLodLevel | 'by distance', eye: Eye) {
  const bench = await openBench({ packs: values.packs }, 100);
  const pid = await bench.gpuProcess();
  const view = { ...EYES[eye], width: 1920, height: 1080 };
  await bench.call('time', { ...view, frames: 2 });
  const before = gpuMemoryMb(pid);
  const levels: FleetLodLevel[] = [];
  const parked = cars.map((c) => {
    const [ex, ey, ez] = view.eye;
    const level = rule === 'by distance' ? pickFleetLod(Math.hypot(ex - c.x, ey - 2, ez)) : rule;
    levels.push(level);
    const path = fleetLodPath({ series: values.series, version }, c.file, level);
    if (!path) {
      throw new Error(`${c.file} has no level ${level}.`);
    }
    return { url: `/packs/${path}`, x: c.x, turned: c.turned };
  });
  await bench.call('park', { cars: parked, tracks: Number(values.tracks), baked: true });
  const time = await bench.call<Record<string, number | null>>('time', { ...view, frames: 40 });
  const after = gpuMemoryMb(pid);
  const card = await bench.call<string>('about');
  await bench.close();
  const memoryMb = before === null || after === null ? null : after - before;
  return { rule, eye, tracks: Number(values.tracks), levels, card, memoryMb, ...time };
}

mkdirSync(values.out, { recursive: true });
const rows: Awaited<ReturnType<typeof measure>>[] = [];
// One after the other: two at once would share the card and spoil each other's numbers.
for (const eye of ['platform', 'overview'] as const) {
  for (const rule of ['near', 'mid', 'far', 'by distance'] as const) {
    const row = await measure(rule, eye);
    rows.push(row);
    const { levels, card, ...rest } = row;
    process.stdout.write(`${JSON.stringify(rest)}\n`);
  }
}
writeFileSync(
  join(values.out, `${values.series}-frames-${values.tracks}.json`),
  `${JSON.stringify(rows, null, 2)}\n`,
);
