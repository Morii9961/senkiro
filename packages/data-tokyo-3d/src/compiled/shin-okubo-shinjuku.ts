// Auto-generated offline by `pnpm --filter @senkiro/data-tokyo-3d compile:corridor`.
import type { CompiledCorridorChunk } from '../types.ts';
import { SHIN_OKUBO_SHINJUKU_CHUNKS_NORTH } from './shin-okubo-shinjuku-chunks-north.ts';
import { SHIN_OKUBO_SHINJUKU_CHUNKS_SOUTH } from './shin-okubo-shinjuku-chunks-south.ts';

export {
  SHIN_OKUBO_SHINJUKU_CONFLICTS,
  SHIN_OKUBO_SHINJUKU_MANIFEST,
  SHIN_OKUBO_SHINJUKU_MANIFEST_SHA256,
  SHIN_OKUBO_SHINJUKU_RTREE,
} from './shin-okubo-shinjuku-meta.ts';

export const SHIN_OKUBO_SHINJUKU_CHUNKS: Readonly<Record<string, CompiledCorridorChunk>> = {
  ...SHIN_OKUBO_SHINJUKU_CHUNKS_NORTH,
  ...SHIN_OKUBO_SHINJUKU_CHUNKS_SOUTH,
};
