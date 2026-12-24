import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { getBuiltinCityPack } from '@senkiro/city-3d-core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  CHECKPOINT_DIR,
  NodeFsCheckpointStore,
  NodeFsPackWriter,
  nodeFsPackReader,
} from '../src/compiler/node-io.ts';
import {
  type CompilePackResult,
  compileCityPack,
  type PackWriter,
} from '../src/compiler/pack-compiler.ts';
import { verifyPack } from '../src/pack-verify.ts';
import { createSyntheticCity } from './fixtures/synthetic-city.ts';

const config = getBuiltinCityPack('osaka-umeda-loop');
const city = createSyntheticCity(config);
let root: string;
let count = 0;

beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), 'senkiro-checkpoint-test-'));
});
afterAll(async () => {
  await rm(root, { recursive: true, force: true });
});

interface Run {
  readonly dir: string;
  /** Stop, as a crash would, when this many files have been written. */
  readonly stopAfterFiles?: number;
  readonly jpegQuality?: number;
}

async function compile(run: Run): Promise<{ result: CompilePackResult; log: string[] }> {
  const files = new NodeFsPackWriter(run.dir);
  let written = 0;
  const writer: PackWriter = {
    async write(path, bytes) {
      if (written === run.stopAfterFiles) {
        throw new Error('interrupted');
      }
      written += 1;
      await files.write(path, bytes);
    },
  };
  const log: string[] = [];
  const result = await compileCityPack({
    config,
    fetcher: city.fetcher,
    writer,
    checkpoints: new NodeFsCheckpointStore(run.dir),
    scope: { kind: 'tiles', tiles: city.tiles },
    generatedAt: '2026-12-24',
    ortho: { sizePx: 128, jpegQuality: run.jpegQuality ?? 70 },
    gi: { horizontalSpacingM: 32, maxLayers: 8, minVerticalSpacingM: 8, raysPerDirection: 12 },
    log: (line) => log.push(line),
  });
  return { result, log };
}

/** A pack folder whose compile stopped inside the third of four tiles. */
async function interrupted(): Promise<string> {
  count += 1;
  const dir = join(root, `pack-${count}`);
  await expect(compile({ dir, stopAfterFiles: 10 })).rejects.toThrow('interrupted');
  expect(await readdir(join(dir, CHECKPOINT_DIR))).toHaveLength(2);
  return dir;
}

async function snapshot(dir: string): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  for (const f of await readdir(dir, { recursive: true, withFileTypes: true })) {
    if (f.isFile()) {
      const path = join(f.parentPath, f.name);
      const text = (await readFile(path)).toString('base64');
      out.set(
        path.slice(dir.length + 1),
        f.name === 'pack-manifest.json'
          ? Buffer.from(text, 'base64')
              .toString('utf8')
              .replace(/"compileSeconds": [\d.]+/, '')
          : text,
      );
    }
  }
  return out;
}

describe('resuming an interrupted compile', () => {
  let whole: Map<string, string>;

  beforeAll(async () => {
    const dir = join(root, 'whole');
    const { result } = await compile({ dir });
    expect(result.resumedTiles).toBe(0);
    whole = await snapshot(dir);
  }, 120_000);

  it('keeps finished tiles and ends with the same bytes as an uninterrupted run', async () => {
    const dir = await interrupted();
    const { result, log } = await compile({ dir });
    expect(result.resumedTiles).toBe(2);
    expect(log.filter((l) => l.includes('kept from an earlier run'))).toHaveLength(2);
    expect(await snapshot(dir)).toEqual(whole);
    expect((await verifyPack(nodeFsPackReader(dir))).filesChecked).toBe(16);
  }, 120_000);

  it('compiles a tile again when one of its files is damaged or gone', async () => {
    const dir = await interrupted();
    const [a, b] = city.tiles.map((t) => join(dir, 'tiles', `${t.tx}_${t.ty}`)) as [string, string];
    const mesh = await readFile(join(a, 'tile.senk3d'));
    mesh[mesh.length - 1] = (mesh[mesh.length - 1] as number) ^ 1;
    await writeFile(join(a, 'tile.senk3d'), mesh);
    await rm(join(b, 'gi-probes.bin'));
    const { result, log } = await compile({ dir });
    expect(result.resumedTiles).toBe(0);
    expect(log.some((l) => /compiling again \(.*CRC-32/.test(l))).toBe(true);
    expect(log.some((l) => /compiling again \(.*ENOENT/.test(l))).toBe(true);
    expect(await snapshot(dir)).toEqual(whole);
  }, 120_000);

  it('keeps nothing when an option changed', async () => {
    const dir = await interrupted();
    const { result, log } = await compile({ dir, jpegQuality: 60 });
    expect(result.resumedTiles).toBe(0);
    expect(log.filter((l) => l.includes('compiling again (inputs changed)'))).toHaveLength(2);
  }, 120_000);
});
