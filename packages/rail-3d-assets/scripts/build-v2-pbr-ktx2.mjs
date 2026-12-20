#!/usr/bin/env node
/**
 * SENKIRO 3D v2 CC0 PBR KTX2 offline compression script (`P3.5-3D-V2-W1-S2` M1).
 *
 * Reads `docs/3d-research/v2-pbr-hdri-manifest.json`, detects local `toktx` (KTX-Software),
 * and encodes downloaded CC0 PBR source maps into KTX2 (ETC1S albedo/ARM, UASTC+RDO normal)
 * inside gitignored `artifacts/` directories.
 *
 * Honesty & Safety:
 * - When `toktx` is NOT installed on the host, prints clear installation instructions and the
 *   exact encoding plan, then exits safely WITHOUT fabricating placeholder `.ktx2` binaries.
 * - Never writes third-party raw/KTX2 binaries into git-tracked source folders.
 */

import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, isAbsolute, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(SCRIPT_DIR, '..', '..', '..');
const DEFAULT_MANIFEST_PATH = resolve(
  REPO_ROOT,
  'docs',
  '3d-research',
  'v2-pbr-hdri-manifest.json',
);
const DEFAULT_INPUT_DIR = resolve(REPO_ROOT, 'artifacts', 'pbr-v2-raw');
const DEFAULT_OUTPUT_DIR = resolve(REPO_ROOT, 'artifacts', 'pbr-v2-ktx2');

function writeOut(line) {
  process.stdout.write(`${line}\n`);
}

function writeErr(line) {
  process.stderr.write(`${line}\n`);
}

function parseCliArgs(argv) {
  const opts = {
    manifestPath: DEFAULT_MANIFEST_PATH,
    inputDir: DEFAULT_INPUT_DIR,
    outputDir: DEFAULT_OUTPUT_DIR,
    resolutionOverride: null,
    onlyIds: null,
    dryRun: false,
    strict: false,
    checkOnly: false,
    help: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    const next = argv[i + 1];
    if (arg === '--help' || arg === '-h') {
      opts.help = true;
    } else if (arg === '--dry-run') {
      opts.dryRun = true;
    } else if (arg === '--strict') {
      opts.strict = true;
    } else if (arg === '--check-only') {
      opts.checkOnly = true;
    } else if (arg === '--manifest' && typeof next === 'string') {
      opts.manifestPath = isAbsolute(next) ? next : resolve(process.cwd(), next);
      i += 1;
    } else if (arg === '--input-dir' && typeof next === 'string') {
      opts.inputDir = isAbsolute(next) ? next : resolve(process.cwd(), next);
      i += 1;
    } else if (arg === '--output-dir' && typeof next === 'string') {
      opts.outputDir = isAbsolute(next) ? next : resolve(process.cwd(), next);
      i += 1;
    } else if (arg === '--resolution' && (next === '1k' || next === '2k')) {
      opts.resolutionOverride = next;
      i += 1;
    } else if (arg === '--only' && typeof next === 'string') {
      opts.onlyIds = new Set(
        next
          .split(',')
          .map((item) => item.trim())
          .filter((item) => item.length > 0),
      );
      i += 1;
    }
  }
  return opts;
}

export function detectToktxBinary() {
  const probeCmd = process.platform === 'win32' ? 'where' : 'which';
  const locate = spawnSync(probeCmd, ['toktx'], { encoding: 'utf8' });
  if (locate.status !== 0) {
    return { installed: false, binaryPath: null, version: null };
  }
  const binaryPath = locate.stdout
    .split(/\r?\n/)
    .map((line) => line.trim())
    .find((line) => line.length > 0);
  if (!binaryPath) {
    return { installed: false, binaryPath: null, version: null };
  }
  const versionRun = spawnSync(binaryPath, ['--version'], { encoding: 'utf8' });
  const versionText =
    (versionRun.stdout || versionRun.stderr || '').trim().split(/\r?\n/)[0] ?? null;
  return { installed: true, binaryPath, version: versionText };
}

export function buildToktxJobsFromManifest(manifest, options) {
  const jobs = [];
  const materials = Array.isArray(manifest.materials) ? manifest.materials : [];
  for (const mat of materials) {
    if (options.onlyIds && !options.onlyIds.has(mat.id)) {
      continue;
    }
    const targetRes =
      options.resolutionOverride === '2k' && mat.recommendedRuntimeResolution === '1k'
        ? '1k'
        : (options.resolutionOverride ?? mat.recommendedRuntimeResolution ?? '2k');

    const channels = [
      {
        channel: 'albedo',
        suffix: 'diff',
        colorSpace: 'srgb',
        argsPrefix: [
          '--t2',
          '--encode',
          'basis-lz',
          '--clevel',
          '4',
          '--qlevel',
          '160',
          '--genmipmap',
          '--assign_oetf',
          'srgb',
          '--assign_primaries',
          'bt709',
        ],
      },
      {
        channel: 'normal',
        suffix: 'nor_gl',
        colorSpace: 'linear',
        argsPrefix: [
          '--t2',
          '--encode',
          'uastc',
          '--uastc_quality',
          '2',
          '--uastc_rdo_l',
          '1',
          '--zcmp',
          '18',
          '--genmipmap',
          '--normal_mode',
          '--assign_oetf',
          'linear',
          '--assign_primaries',
          'none',
        ],
      },
      {
        channel: 'arm',
        suffix: 'arm',
        colorSpace: 'linear',
        argsPrefix: [
          '--t2',
          '--encode',
          'basis-lz',
          '--clevel',
          '4',
          '--qlevel',
          '128',
          '--genmipmap',
          '--assign_oetf',
          'linear',
          '--assign_primaries',
          'none',
        ],
      },
    ];

    for (const ch of channels) {
      const inputFile = resolve(
        options.inputDir,
        mat.id,
        `${mat.id}_${ch.suffix}_${targetRes}.jpg`,
      );
      const outputFile = resolve(
        options.outputDir,
        mat.id,
        `${mat.id}_${ch.suffix}_${targetRes}.ktx2`,
      );
      jobs.push({
        materialId: mat.id,
        channel: ch.channel,
        resolution: targetRes,
        colorSpace: ch.colorSpace,
        inputFile,
        outputFile,
        args: [...ch.argsPrefix, outputFile, inputFile],
      });
    }
  }
  return jobs;
}

function printMissingToktxGuide(jobs, opts) {
  writeOut('[build-v2-pbr-ktx2] toktx (KTX-Software) not found in PATH.');
  writeOut('[build-v2-pbr-ktx2] Safe exit: NO fake or placeholder .ktx2 files were generated.');
  writeOut('');
  writeOut('Runtime fallback active:');
  writeOut(
    '  V2PbrMaterialLoader will automatically degrade KTX2 -> WebP/PNG -> Upgraded Procedural PBR.',
  );
  writeOut('');
  writeOut('How to install KTX-Software (toktx >= 4.3):');
  writeOut('  - Windows (winget):  winget install KhronosGroup.KTX-Software');
  writeOut('  - Windows (manual):  https://github.com/KhronosGroup/KTX-Software/releases');
  writeOut('  - macOS (Homebrew):  brew install ktx');
  writeOut('  - Verify PATH:       toktx --version');
  writeOut('');
  writeOut(
    `Manifest plan ready (${jobs.length} KTX2 outputs across ${new Set(jobs.map((j) => j.materialId)).size} CC0 materials):`,
  );
  writeOut(`  - Manifest:   ${opts.manifestPath}`);
  writeOut(`  - Input dir:  ${opts.inputDir} (gitignored)`);
  writeOut(`  - Output dir: ${opts.outputDir} (gitignored)`);
}

function printUsage() {
  writeOut('Usage: node packages/rail-3d-assets/scripts/build-v2-pbr-ktx2.mjs [options]');
  writeOut('  --manifest <path>      Path to v2-pbr-hdri-manifest.json');
  writeOut(
    '  --input-dir <dir>      Local downloaded Poly Haven JPG directory (default: artifacts/pbr-v2-raw)',
  );
  writeOut('  --output-dir <dir>     Output KTX2 directory (default: artifacts/pbr-v2-ktx2)');
  writeOut('  --resolution 1k|2k     Override target resolution');
  writeOut('  --only id1,id2         Encode only selected material IDs');
  writeOut('  --dry-run              Print planned toktx commands without writing files');
  writeOut('  --check-only           Only check toktx availability and manifest validity');
  writeOut('  --strict               Exit with code 2 when toktx or inputs are missing');
}

function main() {
  const opts = parseCliArgs(process.argv.slice(2));
  if (opts.help) {
    printUsage();
    process.exit(0);
  }

  if (!existsSync(opts.manifestPath)) {
    writeErr(`[build-v2-pbr-ktx2] Manifest not found: ${opts.manifestPath}`);
    process.exit(1);
  }

  const manifest = JSON.parse(readFileSync(opts.manifestPath, 'utf8'));
  const jobs = buildToktxJobsFromManifest(manifest, opts);
  const toktx = detectToktxBinary();

  if (opts.dryRun) {
    writeOut(
      `[build-v2-pbr-ktx2] DRY RUN · toktx=${toktx.installed ? toktx.binaryPath : 'NOT_INSTALLED'} · jobs=${jobs.length}`,
    );
    for (const job of jobs) {
      writeOut(`  toktx ${job.args.join(' ')}`);
    }
    process.exit(0);
  }

  if (!toktx.installed) {
    printMissingToktxGuide(jobs, opts);
    process.exit(opts.strict ? 2 : 0);
  }

  if (opts.checkOnly) {
    writeOut(
      `[build-v2-pbr-ktx2] OK · toktx detected at ${toktx.binaryPath} (${toktx.version ?? 'unknown version'}) · jobs=${jobs.length}`,
    );
    process.exit(0);
  }

  let encoded = 0;
  let skippedMissingInput = 0;
  for (const job of jobs) {
    if (!existsSync(job.inputFile)) {
      skippedMissingInput += 1;
      writeOut(`[build-v2-pbr-ktx2] SKIP missing source: ${job.inputFile}`);
      continue;
    }
    mkdirSync(dirname(job.outputFile), { recursive: true });
    const run = spawnSync(toktx.binaryPath, job.args, { encoding: 'utf8' });
    if (run.status !== 0) {
      writeErr(
        `[build-v2-pbr-ktx2] FAILED (${job.materialId}:${job.channel}): ${run.stderr || run.stdout}`,
      );
      process.exit(run.status ?? 1);
    }
    encoded += 1;
    writeOut(`[build-v2-pbr-ktx2] OK ${job.outputFile}`);
  }

  writeOut(
    `[build-v2-pbr-ktx2] Done · encoded=${encoded} · skippedMissingInput=${skippedMissingInput}`,
  );
  if (opts.strict && skippedMissingInput > 0) {
    process.exit(2);
  }
}

const isEntrypoint =
  process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url));
if (isEntrypoint) {
  main();
}
