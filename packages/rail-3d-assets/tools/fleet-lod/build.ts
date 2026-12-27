/**
 * Makes the coarser levels of one series of the pack `p4-fleet`, see README.md.
 * node tools/fleet-lod/build.ts --series <name> --version <YYYY.MM.DD-n> [--packs <dir>] [--jobs 4] [--check]
 */
import { execFileSync, spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { p4Fleet } from '../../src/manifests/p4-fleet.ts';
import { type GlbStats, makeLevel, measure, readGlb } from './lod.ts';
import type { LodLevel } from './rules.ts';

const LEVELS: readonly LodLevel[] = ['mid', 'far'];
const self = fileURLToPath(import.meta.url);
const manifestFile = fileURLToPath(new URL('../../src/manifests/p4-fleet-lod.ts', import.meta.url));

type CarStats = Readonly<Record<'near' | LodLevel, GlbStats>>;

const { values: args } = parseArgs({
  options: {
    series: { type: 'string' },
    version: { type: 'string' },
    packs: { type: 'string', default: process.env.SENKIRO_PACKS_DIR ?? '' },
    jobs: { type: 'string', default: '4' },
    /** Builds again and compares with the files that are there; writes nothing. */
    check: { type: 'boolean', default: false },
    /** One car, for the child processes; prints its numbers as JSON. */
    car: { type: 'string' },
  },
});
const { series: name = '', version = '', packs, car, check } = args;
const series = p4Fleet[name];
if (!series || !/^\d{4}\.\d{2}\.\d{2}-\d+$/.test(version) || !packs) {
  throw new Error(
    `Give --series (${Object.keys(p4Fleet).join(', ')}), --version YYYY.MM.DD-n and --packs or SENKIRO_PACKS_DIR.`,
  );
}
const target = join(packs, 'p4-fleet-lod', name, version);

/** One process per car: a car needs about half a gigabyte, which its process gives back. */
if (car) {
  process.stdout.write(JSON.stringify(await buildCar(car)));
} else {
  await buildSeries();
}

async function buildCar(key: string): Promise<CarStats> {
  const entry = series?.cars[key];
  if (!series || !entry) {
    throw new Error(`${name} has no car ${key}.`);
  }
  const source = readFileSync(join(packs, series.packId, series.version, entry.file));
  if (createHash('sha256').update(source).digest('hex') !== entry.sha256) {
    throw new Error(`${entry.file} is not the file of the manifest.`);
  }
  const out: Partial<Record<'near' | LodLevel, GlbStats>> = {
    near: measure(await readGlb(source), source),
  };
  for (const level of LEVELS) {
    const bytes = await makeLevel(source, level);
    out[level] = measure(await readGlb(bytes), bytes);
    const file = join(target, lodFile(entry.file, level));
    if (!check) {
      writeFileSync(file, bytes);
    } else if (!existsSync(file) || !readFileSync(file).equals(bytes)) {
      throw new Error(`${file} differs from what the tool makes now.`);
    }
  }
  return out as CarStats;
}

function lodFile(file: string, level: LodLevel): string {
  return file.replace(/\.glb$/, `.${level}.glb`);
}

async function buildSeries(): Promise<void> {
  if (!series) {
    return;
  }
  if (!check) {
    if (existsSync(join(target, 'pack-index.json'))) {
      throw new Error(`${target} is finished; take another version.`);
    }
    mkdirSync(target, { recursive: true });
  }
  const keys = Object.keys(series.cars);
  const stats = new Map<string, CarStats>();
  const waiting = [...keys];
  const work = async () => {
    for (let key = waiting.shift(); key; key = waiting.shift()) {
      const s = await inChild(key);
      stats.set(key, s);
      process.stdout.write(
        `${check ? 'SAME' : 'LOD'} ${name} ${key} ${(['near', ...LEVELS] as const)
          .map((l) => `${l} ${s[l].triangles} tri ${s[l].bytes} B`)
          .join(' | ')}\n`,
      );
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, Number(args.jobs)) }, work));
  if (!check) {
    const cars = keys.map((key) => [key, stats.get(key) as CarStats] as const);
    writeIndex(cars);
    writeManifest(cars);
  }
}

function inChild(key: string): Promise<CarStats> {
  return new Promise((done, fail) => {
    const child = spawn(
      process.execPath,
      [self, '--series', name, '--version', version, '--packs', packs, '--car', key].concat(
        check ? ['--check'] : [],
      ),
      { stdio: ['ignore', 'pipe', 'inherit'] },
    );
    let text = '';
    child.stdout.on('data', (d: Buffer) => {
      text += d.toString('utf8');
    });
    child.on('error', fail);
    child.on('close', (code) =>
      code === 0 ? done(JSON.parse(text) as CarStats) : fail(new Error(`${key}: exit ${code}`)),
    );
  });
}

function writeIndex(cars: readonly (readonly [string, CarStats])[]): void {
  const source = JSON.parse(
    readFileSync(
      join(packs, series?.packId ?? '', series?.version ?? '', 'pack-index.json'),
      'utf8',
    ),
  ) as { attributions: unknown };
  const index = {
    schemaVersion: 1,
    packId: `p4-fleet-lod/${name}`,
    kind: 'fleet-glb',
    version,
    files: cars.flatMap(([key, s]) =>
      LEVELS.map((level) => ({
        path: lodFile(series?.cars[key]?.file ?? '', level),
        bytes: s[level].bytes,
        sha256: s[level].sha256,
        mediaType: 'model/gltf-binary',
      })),
    ),
    attributions: source.attributions,
    builtFrom: {
      pack: `${series?.packId}/${series?.version}`,
      commit: execFileSync('git', ['rev-parse', 'HEAD'], {
        cwd: fileURLToPath(new URL('.', import.meta.url)),
      })
        .toString()
        .trim(),
      command: `node tools/fleet-lod/build.ts --series ${name} --version ${version}`,
    },
  };
  writeFileSync(join(target, 'pack-index.json'), `${JSON.stringify(index, null, 2)}\n`);
}

function writeManifest(cars: readonly (readonly [string, CarStats])[]): void {
  const numbers = (s: GlbStats) => ({
    triangles: s.triangles,
    draws: s.draws,
    mergedDraws: s.mergedDraws,
    vertices: s.vertices,
    textureBytes: s.textureBytes,
  });
  const dropped = (level: LodLevel) =>
    [
      ...new Set(cars.flatMap(([, s]) => s.near.nodes.filter((n) => !s[level].nodes.includes(n)))),
    ].sort();
  const entry = {
    packId: `p4-fleet-lod/${name}`,
    version,
    sourceVersion: series?.version,
    droppedNodes: { mid: dropped('mid'), far: dropped('far') },
    cars: Object.fromEntries(
      cars.map(([key, s]) => [
        key,
        {
          sourceSha256: s.near.sha256,
          near: numbers(s.near),
          ...Object.fromEntries(
            LEVELS.map((level) => [
              level,
              {
                file: lodFile(series?.cars[key]?.file ?? '', level),
                bytes: s[level].bytes,
                sha256: s[level].sha256,
                ...numbers(s[level]),
              },
            ]),
          ),
        },
      ]),
    ),
  };
  const [start, end, last] = [`  // ${name}\n`, `  // end ${name}\n`, '  // new series go above\n'];
  const block = `${start}  ${JSON.stringify(name)}: ${JSON.stringify(entry)},\n${end}`;
  const text = readFileSync(manifestFile, 'utf8');
  writeFileSync(
    manifestFile,
    text.includes(start)
      ? text.slice(0, text.indexOf(start)) + block + text.slice(text.indexOf(end) + end.length)
      : text.replace(last, block + last),
  );
  const root = fileURLToPath(new URL('../../../../', import.meta.url));
  execFileSync(
    process.execPath,
    [join(root, 'node_modules/@biomejs/biome/bin/biome'), 'format', '--write', manifestFile],
    { cwd: root, stdio: 'inherit' },
  );
}
