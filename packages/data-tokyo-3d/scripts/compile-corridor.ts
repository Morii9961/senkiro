import { mkdir, rm, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import type { CompiledCorridorChunk } from '@senkiro/rail-3d-pipeline';
import { compileShinOkuboShinjukuCorridor } from './corridor-spec.ts';

const PKG_ROOT = resolve(import.meta.dirname, '..');
const ASSETS_DIR = resolve(PKG_ROOT, 'assets/shin-okubo-shinjuku');
const CHUNKS_DIR = resolve(ASSETS_DIR, 'chunks');
const COMPILED_DIR = resolve(PKG_ROOT, 'src/compiled');

async function main(): Promise<void> {
  const compiled = await compileShinOkuboShinjukuCorridor();

  // Clean and emit read-only manifest.json, rtree.json, conflicts.json, and content-addressed chunks/*.json
  await rm(ASSETS_DIR, { recursive: true, force: true });
  await rm(COMPILED_DIR, { recursive: true, force: true });
  await mkdir(CHUNKS_DIR, { recursive: true });
  await mkdir(COMPILED_DIR, { recursive: true });

  await writeFile(
    resolve(ASSETS_DIR, 'manifest.json'),
    `${JSON.stringify(compiled.manifest, null, 2)}\n`,
    'utf8',
  );
  await writeFile(
    resolve(ASSETS_DIR, 'rtree.json'),
    `${JSON.stringify(compiled.rtree, null, 2)}\n`,
    'utf8',
  );
  await writeFile(
    resolve(ASSETS_DIR, 'conflicts.json'),
    `${JSON.stringify(compiled.conflicts, null, 2)}\n`,
    'utf8',
  );

  const northChunks: Record<string, CompiledCorridorChunk> = {};
  const southChunks: Record<string, CompiledCorridorChunk> = {};

  for (const desc of compiled.manifest.chunks) {
    const chunkObj = compiled.chunksById[desc.chunkId];
    if (chunkObj === undefined) {
      continue;
    }
    const targetPath = resolve(ASSETS_DIR, desc.contentUri);
    await writeFile(targetPath, `${JSON.stringify(chunkObj, null, 2)}\n`, 'utf8');
    if (desc.iz < 0) {
      northChunks[desc.chunkId] = chunkObj;
    } else {
      southChunks[desc.chunkId] = chunkObj;
    }
  }

  // Emit browser-safe typed TypeScript modules split into compact files (< 600 KiB each)
  const metaTs = [
    '// Auto-generated offline by `pnpm --filter @senkiro/data-tokyo-3d compile:corridor`.',
    "import type { ConflictsManifest, CorridorPackageManifest, SerializedRTree } from '../types.ts';",
    '',
    `export const SHIN_OKUBO_SHINJUKU_MANIFEST_SHA256 = ${JSON.stringify(compiled.manifestSha256)} as const;`,
    '',
    `export const SHIN_OKUBO_SHINJUKU_MANIFEST: CorridorPackageManifest = ${JSON.stringify(compiled.manifest)};`,
    '',
    `export const SHIN_OKUBO_SHINJUKU_RTREE: SerializedRTree = ${JSON.stringify(compiled.rtree)};`,
    '',
    `export const SHIN_OKUBO_SHINJUKU_CONFLICTS: ConflictsManifest = ${JSON.stringify(compiled.conflicts)};`,
    '',
  ].join('\n');

  const northTs = [
    '// Auto-generated offline by `pnpm --filter @senkiro/data-tokyo-3d compile:corridor`.',
    "import type { CompiledCorridorChunk } from '../types.ts';",
    '',
    `export const SHIN_OKUBO_SHINJUKU_CHUNKS_NORTH: Readonly<Record<string, CompiledCorridorChunk>> = ${JSON.stringify(northChunks)};`,
    '',
  ].join('\n');

  const southTs = [
    '// Auto-generated offline by `pnpm --filter @senkiro/data-tokyo-3d compile:corridor`.',
    "import type { CompiledCorridorChunk } from '../types.ts';",
    '',
    `export const SHIN_OKUBO_SHINJUKU_CHUNKS_SOUTH: Readonly<Record<string, CompiledCorridorChunk>> = ${JSON.stringify(southChunks)};`,
    '',
  ].join('\n');

  const barrelTs = [
    '// Auto-generated offline by `pnpm --filter @senkiro/data-tokyo-3d compile:corridor`.',
    "import type { CompiledCorridorChunk } from '../types.ts';",
    "import { SHIN_OKUBO_SHINJUKU_CHUNKS_NORTH } from './shin-okubo-shinjuku-chunks-north.ts';",
    "import { SHIN_OKUBO_SHINJUKU_CHUNKS_SOUTH } from './shin-okubo-shinjuku-chunks-south.ts';",
    '',
    "export { SHIN_OKUBO_SHINJUKU_CONFLICTS, SHIN_OKUBO_SHINJUKU_MANIFEST, SHIN_OKUBO_SHINJUKU_MANIFEST_SHA256, SHIN_OKUBO_SHINJUKU_RTREE } from './shin-okubo-shinjuku-meta.ts';",
    '',
    'export const SHIN_OKUBO_SHINJUKU_CHUNKS: Readonly<Record<string, CompiledCorridorChunk>> = {',
    '  ...SHIN_OKUBO_SHINJUKU_CHUNKS_NORTH,',
    '  ...SHIN_OKUBO_SHINJUKU_CHUNKS_SOUTH,',
    '};',
    '',
  ].join('\n');

  await Promise.all([
    writeFile(resolve(COMPILED_DIR, 'shin-okubo-shinjuku-meta.ts'), metaTs, 'utf8'),
    writeFile(resolve(COMPILED_DIR, 'shin-okubo-shinjuku-chunks-north.ts'), northTs, 'utf8'),
    writeFile(resolve(COMPILED_DIR, 'shin-okubo-shinjuku-chunks-south.ts'), southTs, 'utf8'),
    writeFile(resolve(COMPILED_DIR, 'shin-okubo-shinjuku.ts'), barrelTs, 'utf8'),
  ]);

  const summary = {
    manifestSha256: compiled.manifestSha256,
    buildKey: compiled.manifest.buildKey,
    chunkCount: compiled.manifest.summary.chunkCount,
    totalChunkBytes: compiled.manifest.summary.totalChunkBytes,
    averageChunkBytes: compiled.manifest.summary.averageChunkBytes,
    maxChunkBytes: compiled.manifest.summary.maxChunkBytes,
    totalSurfaceTriangles: compiled.manifest.summary.totalSurfaceTriangles,
    totalBuildings: compiled.manifest.summary.totalBuildings,
    totalTrees: compiled.manifest.summary.totalTrees,
    totalCutouts: compiled.manifest.summary.totalCutouts,
    avoidedProceduralCount: compiled.manifest.summary.avoidedProceduralCount,
    conflictCount: compiled.manifest.summary.conflictCount,
    maxDrapeResidualM: compiled.manifest.summary.maxDrapeResidualM,
    maxCrossChunkSeamErrorM: compiled.manifest.summary.maxCrossChunkSeamErrorM,
    northStagingBufferFromCp02M: compiled.manifest.northStagingBufferFromCp02M,
    telemetry: compiled.telemetry,
  };
  process.stdout.write(`${JSON.stringify(summary, null, 2)}\n`);
}

main().catch((error: unknown) => {
  process.stderr.write(
    `${error instanceof Error ? (error.stack ?? error.message) : String(error)}\n`,
  );
  process.exitCode = 1;
});
