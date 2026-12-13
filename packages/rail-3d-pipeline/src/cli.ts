#!/usr/bin/env node
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { type BuildKeyInput, computeBuildKey } from './build-key.ts';
import { createDecoupledReferenceTransformer } from './coords.ts';
import {
  type CompileSourceInput,
  enforceLicenseGate,
  LicenseGateError,
  loadSpatialSourcesRegistry,
  type OutputIsolationMode,
} from './license-gate.ts';
import { parseTile3D } from './tiles3d/parser.ts';

export interface CliIo {
  readonly stdout: (text: string) => void;
  readonly stderr: (text: string) => void;
}

const DEFAULT_IO: CliIo = {
  stdout: (text) => {
    process.stdout.write(text);
  },
  stderr: (text) => {
    process.stderr.write(text);
  },
};

function getFlagValue(args: readonly string[], flag: string): string | undefined {
  const idx = args.indexOf(flag);
  if (idx < 0 || idx + 1 >= args.length) {
    return undefined;
  }
  return args[idx + 1];
}

function hasFlag(args: readonly string[], flag: string): boolean {
  return args.includes(flag);
}

const HELP_TEXT = [
  'senkiro-rail-3d-pipeline (M1 offline Node CLI)',
  '',
  'Commands:',
  '  gate --registry <spatial-sources.json> [--sources <id1,id2>] [--target main-package|odbl-isolated] [--output <filename>] [--no-require-hash]',
  '  inspect-tile --input <tile.b3dm|tile.glb> [--keep-walls] [--retain-roof-textures]',
  '  build-key --input <build-key-input.json>',
  '',
].join('\n');

export async function runCli(argv: readonly string[], io: CliIo = DEFAULT_IO): Promise<number> {
  const [command, ...rest] = argv;
  if (!command || command === '--help' || command === '-h') {
    io.stdout(HELP_TEXT);
    return 0;
  }

  try {
    if (command === 'gate') {
      const registryPath = getFlagValue(rest, '--registry');
      if (!registryPath) {
        io.stderr('Missing required flag: --registry <path>\n');
        return 1;
      }
      const { registry, registrySha256 } = await loadSpatialSourcesRegistry(resolve(registryPath));
      const sourcesFlag = getFlagValue(rest, '--sources');
      const targetRaw = getFlagValue(rest, '--target') ?? 'main-package';
      if (targetRaw !== 'main-package' && targetRaw !== 'odbl-isolated') {
        io.stderr(`Invalid --target "${targetRaw}". Expected "main-package" or "odbl-isolated".\n`);
        return 1;
      }
      const outputTarget: OutputIsolationMode = targetRaw;
      const outputFilename = getFlagValue(rest, '--output');
      const requireHash = !hasFlag(rest, '--no-require-hash');
      const allowPartialVerification = hasFlag(rest, '--allow-partial');

      const sourceIds = sourcesFlag
        ? sourcesFlag
            .split(',')
            .map((s) => s.trim())
            .filter((s) => s.length > 0)
        : registry.sources
            .filter(
              (s) =>
                s.meta.verificationStatus === 'verified' &&
                !(
                  s.shareAlike === true && /\bodbl\b/i.test(`${s.license} ${s.meta.licenseVersion}`)
                ),
            )
            .map((s) => s.id);

      const inputs: CompileSourceInput[] = sourceIds.map((sourceId) => ({ sourceId }));
      const report = enforceLicenseGate(
        registry,
        inputs,
        {
          outputTarget,
          ...(outputFilename !== undefined ? { outputFilename } : {}),
          requireHash,
          allowPartialVerification,
        },
        registrySha256,
      );
      io.stdout(`${JSON.stringify(report, null, 2)}\n`);
      return 0;
    }

    if (command === 'inspect-tile') {
      const inputPath = getFlagValue(rest, '--input');
      if (!inputPath) {
        io.stderr('Missing required flag: --input <file.b3dm|file.glb>\n');
        return 1;
      }
      const bytes = new Uint8Array(await readFile(resolve(inputPath)));
      const transformer = createDecoupledReferenceTransformer();
      const parsed = await parseTile3D(bytes, {
        uri: inputPath,
        transformer,
        stripWallAtlases: !hasFlag(rest, '--keep-walls'),
        retainRoofTextures: hasFlag(rest, '--retain-roof-textures'),
      });
      const summary = {
        containerFormat: parsed.containerFormat,
        tileVersion: parsed.tileVersion,
        extensionsUsed: parsed.extensionsUsed,
        rtcCenter: parsed.rtcCenter,
        rtcSource: parsed.rtcSource,
        dracoPrimitivesDecoded: parsed.dracoPrimitivesDecoded,
        structuralMetadataClasses: parsed.structuralMetadataClasses,
        webpImageCount: parsed.webpImages.length,
        featureCount: parsed.features.length,
        gmlIds: parsed.features.map((f) => f.gmlId),
        wallStrip: parsed.wallStrip,
      };
      io.stdout(`${JSON.stringify(summary, null, 2)}\n`);
      return 0;
    }

    if (command === 'build-key') {
      const inputPath = getFlagValue(rest, '--input');
      if (!inputPath) {
        io.stderr('Missing required flag: --input <build-key-input.json>\n');
        return 1;
      }
      const raw = await readFile(resolve(inputPath), 'utf8');
      const input = JSON.parse(raw) as BuildKeyInput;
      const result = computeBuildKey(input);
      io.stdout(`${JSON.stringify(result, null, 2)}\n`);
      return 0;
    }

    io.stderr(`Unknown command "${command}".\n${HELP_TEXT}`);
    return 1;
  } catch (error) {
    if (error instanceof LicenseGateError) {
      io.stderr(`${error.message}\n`);
      return 2;
    }
    io.stderr(`Error: ${error instanceof Error ? error.message : String(error)}\n`);
    return 1;
  }
}

const isMainEntry =
  process.argv[1] !== undefined && import.meta.url === pathToFileURL(resolve(process.argv[1])).href;

if (isMainEntry) {
  runCli(process.argv.slice(2)).then((exitCode) => {
    process.exitCode = exitCode;
  });
}
