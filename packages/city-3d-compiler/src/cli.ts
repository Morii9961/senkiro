#!/usr/bin/env node
/**
 * senkiro-city-3d-compiler — compile, plan or verify a city pack.
 *
 *   compile --city <cityId> | --config <file.json>  --out <dir>
 *           [--scope corridor|bbox] [--buffer <m>] [--tiles tx_ty,tx_ty]
 *           [--cache-dir <dir>] [--ortho-px 512] [--ortho-quality 72]
 *           [--gi-spacing 16] [--gi-rays 32] [--concurrency 6] [--retries 3]
 *           [--generated-at YYYY-MM-DD] [--coastal-water tp-zero]
 *   plan    --city <cityId> | --config <file.json> [--scope …] [--buffer <m>]
 *   verify  --pack <dir>
 *   index   --pack <dir> --version <v> --commit <full sha> --command <text>
 *
 * An interrupted compile continues when the same command is run again: finished tiles are checked
 * and kept. The city is always named by the caller; there is no default city.
 */

import { readdir, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import {
  type CityPackConfig,
  getBuiltinCityPack,
  parseCityPackConfig,
} from '@senkiro/city-3d-core';
import { createCompileContext } from './compiler/context.ts';
import { DEFAULT_GI_OPTIONS } from './compiler/gi-probe-baker.ts';
import { formatJson } from './compiler/json-format.ts';
import { NodeFsCheckpointStore, NodeFsPackWriter, nodeFsPackReader } from './compiler/node-io.ts';
import { DEFAULT_ORTHO_OPTIONS } from './compiler/ortho-atlas-baker.ts';
import { compileCityPack } from './compiler/pack-compiler.ts';
import { CachingHttpFetcher } from './compiler/sources/http-fetcher.ts';
import { type PackScope, selectPackTiles } from './compiler/tile-selection.ts';
import { buildPackIndex, PACK_INDEX_FILE } from './pack-index.ts';
import { verifyPack } from './pack-verify.ts';

function out(line: string): void {
  process.stdout.write(`${line}\n`);
}

function parseArgs(argv: readonly string[]): { command: string; flags: Map<string, string> } {
  const [command = 'help', ...rest] = argv;
  const flags = new Map<string, string>();
  for (let i = 0; i < rest.length; i += 1) {
    const arg = rest[i] as string;
    if (!arg.startsWith('--')) {
      throw new Error(`Unexpected argument ${arg}.`);
    }
    const eq = arg.indexOf('=');
    if (eq > 0) {
      flags.set(arg.slice(2, eq), arg.slice(eq + 1));
      continue;
    }
    const value = rest[i + 1];
    if (value === undefined || value.startsWith('--')) {
      throw new Error(`Flag ${arg} needs a value.`);
    }
    flags.set(arg.slice(2), value);
    i += 1;
  }
  return { command, flags };
}

function num(flags: Map<string, string>, key: string, fallback: number): number {
  const raw = flags.get(key);
  if (raw === undefined) {
    return fallback;
  }
  const value = Number(raw);
  if (!Number.isFinite(value) || value <= 0) {
    throw new Error(`--${key} must be a positive number.`);
  }
  return value;
}

function required(flags: Map<string, string>, key: string): string {
  const value = flags.get(key);
  if (!value) {
    throw new Error(`--${key} is required.`);
  }
  return value;
}

async function loadConfig(flags: Map<string, string>): Promise<CityPackConfig> {
  const file = flags.get('config');
  const city = flags.get('city');
  if (file) {
    return parseCityPackConfig(JSON.parse(await readFile(file, 'utf8')));
  }
  if (city) {
    return getBuiltinCityPack(city);
  }
  throw new Error('Name the city with --city <cityId> or --config <file.json>.');
}

function scopeOf(flags: Map<string, string>): PackScope {
  const tiles = flags.get('tiles');
  if (tiles) {
    return {
      kind: 'tiles',
      tiles: tiles.split(',').map((t) => {
        const m = /^(-?\d+)_(-?\d+)$/.exec(t.trim());
        if (!m) {
          throw new Error(`Bad tile ${t}; use tx_ty.`);
        }
        return { tx: Number(m[1]), ty: Number(m[2]) };
      }),
    };
  }
  const scope = flags.get('scope') ?? 'corridor';
  if (scope === 'bbox') {
    return { kind: 'bbox' };
  }
  if (scope !== 'corridor') {
    throw new Error(`--scope must be corridor or bbox, got ${scope}.`);
  }
  const buffer = flags.get('buffer');
  return buffer === undefined
    ? { kind: 'corridor' }
    : { kind: 'corridor', bufferOverrideM: num(flags, 'buffer', 0) };
}

async function main(): Promise<void> {
  const { command, flags } = parseArgs(process.argv.slice(2));
  const cacheDir = flags.get('cache-dir') ?? join(tmpdir(), 'senkiro-city-3d-cache');
  const fetcher = new CachingHttpFetcher({
    cacheDir,
    concurrency: num(flags, 'concurrency', 6),
    retries: num(flags, 'retries', 3),
  });
  switch (command) {
    case 'plan': {
      const config = await loadConfig(flags);
      const ctx = createCompileContext(config, fetcher);
      const tiles = selectPackTiles(ctx, scopeOf(flags));
      out(`${config.cityId} EPSG:${config.epsgZone}: ${tiles.length} tiles`);
      out(tiles.map((t) => `${t.tx}_${t.ty}`).join(' '));
      return;
    }
    case 'compile': {
      const config = await loadConfig(flags);
      const outDir = flags.get('out');
      if (!outDir) {
        throw new Error('compile needs --out <dir>.');
      }
      const water = flags.get('coastal-water');
      if (water !== undefined && water !== 'tp-zero') {
        throw new Error('--coastal-water requires tp-zero.');
      }
      const result = await compileCityPack({
        coastalWater: water === 'tp-zero',
        config,
        fetcher,
        scratchDir: cacheDir,
        writer: new NodeFsPackWriter(outDir),
        checkpoints: new NodeFsCheckpointStore(outDir),
        scope: scopeOf(flags),
        generatedAt: flags.get('generated-at') ?? new Date().toISOString().slice(0, 10),
        ortho: {
          sizePx: num(flags, 'ortho-px', DEFAULT_ORTHO_OPTIONS.sizePx),
          jpegQuality: num(flags, 'ortho-quality', DEFAULT_ORTHO_OPTIONS.jpegQuality),
        },
        gi: {
          ...DEFAULT_GI_OPTIONS,
          horizontalSpacingM: num(flags, 'gi-spacing', DEFAULT_GI_OPTIONS.horizontalSpacingM),
          raysPerDirection: num(flags, 'gi-rays', DEFAULT_GI_OPTIONS.raysPerDirection),
        },
        log: out,
        concurrency: num(flags, 'concurrency', 6),
      });
      const t = result.manifest.totals;
      out(
        `done: ${t.tiles} tiles, ${(t.bytes / 1048576).toFixed(1)} MiB, ${t.buildings} buildings, ${t.instances} instances, ${t.compileSeconds}s (network ${fetcher.networkRequests} requests / ${(fetcher.networkBytes / 1048576).toFixed(1)} MiB, cache hits ${fetcher.cacheHits}, ${result.resumedTiles} tiles kept from an earlier run)`,
      );
      return;
    }
    case 'verify': {
      const pack = flags.get('pack');
      if (!pack) {
        throw new Error('verify needs --pack <dir>.');
      }
      const report = await verifyPack(nodeFsPackReader(pack));
      out(
        `ok: ${report.manifest.cityId} ${report.filesChecked} files, ${(report.bytesChecked / 1048576).toFixed(1)} MiB, ${report.buildings} buildings, ${report.seamsChecked} seams (max difference ${report.maxSeamDifferenceM} m)`,
      );
      return;
    }
    case 'index': {
      const pack = required(flags, 'pack');
      const present = (await readdir(pack, { recursive: true, withFileTypes: true }))
        .filter((f) => !f.isDirectory())
        .map((f) => relative(pack, join(f.parentPath, f.name)).replaceAll('\\', '/'));
      const index = await buildPackIndex({
        read: nodeFsPackReader(pack),
        present,
        version: required(flags, 'version'),
        commit: required(flags, 'commit'),
        command: required(flags, 'command'),
      });
      await writeFile(join(pack, PACK_INDEX_FILE), formatJson(index));
      out(`${PACK_INDEX_FILE}: ${index.packId} ${index.version}, ${index.files.length} files`);
      return;
    }
    default:
      out('usage: senkiro-city-3d-compiler <compile|plan|verify|index> [flags]; see src/cli.ts');
  }
}

main().catch((error: unknown) => {
  process.stderr.write(
    `${error instanceof Error ? (error.stack ?? error.message) : String(error)}\n`,
  );
  process.exitCode = 1;
});
