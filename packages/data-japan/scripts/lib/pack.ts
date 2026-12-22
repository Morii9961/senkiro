/** The out-of-repository tile pack: README §4 of the Phase 4 dispatch board. */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { JAPAN_NATIONAL_SOURCES } from '../../src/index.ts';
import { GENERATED_DIR, REPO_ROOT, sha256, writeGenerated } from './archives.ts';

export const PACK_VERSION = '2026.12.22-1';
export const PACKS_DIR = process.env.SENKIRO_PACKS_DIR?.trim() || 'E:\\Workteree\\SENKIRO-packs';
export const PACK_DIR = path.join(PACKS_DIR, 'tiles', 'japan', PACK_VERSION);
export const PACK_INDEX = 'pack-index.json';

export const PACK_FILES = {
  rail: 'japan-rail.pmtiles',
  municipalities: 'japan-municipalities.pmtiles',
  /** Finest borders, one GeoJSON feature per line, for the PostGIS import. */
  borders: 'japan-municipalities.geojsonl.gz',
} as const;

const mediaTypeOf = (name: string): string =>
  name.endsWith('.pmtiles') ? 'application/vnd.pmtiles' : 'application/gzip';

export interface PackIndex {
  readonly schemaVersion: 1;
  readonly packId: string;
  readonly kind: 'pmtiles';
  readonly version: string;
  readonly files: readonly {
    readonly path: string;
    readonly bytes: number;
    readonly sha256: string;
    readonly mediaType: string;
  }[];
  readonly attributions: readonly {
    readonly text: string;
    readonly url: string | null;
    readonly license: string;
  }[];
  readonly builtFrom: { readonly commit: string; readonly command: string };
}

/** HEAD, refusing uncommitted build inputs: the index must name the code that made the files. */
function buildCommit(): string {
  const git = (...args: string[]): string =>
    execFileSync('git', ['-C', REPO_ROOT, ...args], { encoding: 'utf8' }).trim();
  const dirty = git(
    'status',
    '--porcelain',
    '--',
    'packages/data-japan/scripts',
    'packages/data-japan/src',
    'packages/data-pipeline/src',
  );
  if (dirty !== '') {
    throw new Error(`Commit the build inputs before packing:\n${dirty}`);
  }
  return git('rev-parse', 'HEAD');
}

type FileEntry = PackIndex['files'][number];

const entriesOf = (files: Readonly<Record<string, Uint8Array>>): FileEntry[] =>
  Object.entries(files).map(([name, bytes]) => ({
    path: name,
    bytes: bytes.byteLength,
    sha256: sha256(bytes),
    mediaType: mediaTypeOf(name),
  }));

const manifestBody = (entries: readonly FileEntry[]): string => `export const JAPAN_TILE_PACK = {
  packId: 'tiles/japan',
  version: '${PACK_VERSION}',
  files: [
${entries
  .map(
    (e) =>
      `    {\n      path: '${e.path}',\n      bytes: ${e.bytes},\n      sha256: '${e.sha256}',\n    },\n`,
  )
  .join('')}  ],
} as const;
`;

/** The checksums that Git keeps instead of the files. */
export function writeManifest(files: Readonly<Record<string, Uint8Array>>): void {
  writeGenerated('tile-pack.ts', manifestBody(entriesOf(files)));
}

/**
 * Writes the pack folder from files that match the committed manifest. An existing version with
 * other bytes is left alone unless `replace` is set: clients cache a version for good.
 */
export function writePack(files: Readonly<Record<string, Uint8Array>>, replace: boolean): string {
  const entries = entriesOf(files);
  const manifest = readFileSync(path.join(GENERATED_DIR, 'tile-pack.ts'), 'utf8');
  if (!manifest.endsWith(manifestBody(entries))) {
    throw new Error('The tiles differ from src/generated/tile-pack.ts; run the tiles step first');
  }
  const index: PackIndex = {
    schemaVersion: 1,
    packId: 'tiles/japan',
    kind: 'pmtiles',
    version: PACK_VERSION,
    files: entries,
    attributions: JAPAN_NATIONAL_SOURCES.map(({ attributionText, url, license }) => ({
      text: attributionText,
      url,
      license,
    })),
    builtFrom: {
      commit: buildCommit(),
      command: 'pnpm --filter @senkiro/data-japan run national:build',
    },
  };
  const indexFile = path.join(PACK_DIR, PACK_INDEX);
  if (existsSync(indexFile) && !replace) {
    const old = JSON.parse(readFileSync(indexFile, 'utf8')) as PackIndex;
    if (JSON.stringify(old.files) !== JSON.stringify(entries)) {
      throw new Error(`${PACK_DIR} holds other files; raise PACK_VERSION or pass --replace`);
    }
  }
  mkdirSync(PACK_DIR, { recursive: true });
  for (const [name, bytes] of Object.entries(files)) {
    writeFileSync(path.join(PACK_DIR, name), bytes);
  }
  writeFileSync(indexFile, `${JSON.stringify(index, null, 2)}\n`);
  return PACK_DIR;
}

/** Problems of a pack folder: index shape, missing files, sizes and hashes. Empty when sound. */
export function packProblems(dir: string): string[] {
  const file = path.join(dir, PACK_INDEX);
  if (!existsSync(file)) {
    return [`${file} is missing`];
  }
  const index = JSON.parse(readFileSync(file, 'utf8')) as PackIndex;
  const problems: string[] = [];
  if (index.schemaVersion !== 1 || index.kind !== 'pmtiles' || index.packId !== 'tiles/japan') {
    problems.push('schemaVersion, kind or packId is wrong');
  }
  if (index.version !== path.basename(dir)) {
    problems.push(`version ${index.version} does not match the folder`);
  }
  if (!/^[0-9a-f]{40}$/.test(index.builtFrom?.commit ?? '')) {
    problems.push('builtFrom.commit is not a commit');
  }
  if (!index.attributions?.length || index.attributions.some((a) => !a.text || !a.license)) {
    problems.push('attributions are incomplete');
  }
  if (!index.files?.length) {
    problems.push('no files listed');
  }
  for (const entry of index.files ?? []) {
    if (path.isAbsolute(entry.path) || entry.path.split(/[\\/]/).includes('..')) {
      problems.push(`${entry.path}: path leaves the pack`);
      continue;
    }
    const target = path.join(dir, entry.path);
    if (!existsSync(target)) {
      problems.push(`${entry.path}: missing`);
      continue;
    }
    const bytes = readFileSync(target);
    if (bytes.byteLength !== entry.bytes || sha256(bytes) !== entry.sha256) {
      problems.push(`${entry.path}: size or SHA-256 differs from the index`);
    }
  }
  return problems;
}
