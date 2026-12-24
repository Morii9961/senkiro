/**
 * Resumable compiles. After a tile's files are written, its manifest entry is saved next to them
 * together with a fingerprint of everything that shaped it: configuration, tile set, options,
 * compiler version and the exact source files (zip entry CRCs, OSM snapshot). A later run with the
 * same fingerprint takes the tile over after reading all four files back and checking them; any
 * difference or damage means the tile is compiled again. A finished pack keeps no checkpoints.
 */

import { createHash } from 'node:crypto';
import type { TileIndex } from '@senkiro/city-3d-core';
import { z } from 'zod';
import { type PackTile, packTileSchema } from '../pack-manifest.ts';
import { verifyTileFiles } from '../pack-verify.ts';

export interface CheckpointStore {
  /** The saved text, or null if there is none. */
  load(tile: TileIndex): Promise<string | null>;
  save(tile: TileIndex, text: string): Promise<void>;
  /** Reads a pack file back for verification. */
  readPackFile(relativePath: string): Promise<Uint8Array>;
  clear(): Promise<void>;
}

const checkpointSchema = z.strictObject({ fingerprint: z.string(), tile: packTileSchema });

export function fingerprintOf(inputs: unknown): string {
  return createHash('sha256').update(JSON.stringify(inputs)).digest('hex');
}

export type CheckpointResult =
  | { readonly tile: PackTile }
  | { readonly tile: null; readonly reason: string | null };

/** The verified manifest entry of an earlier run, or why there is none (null = never compiled). */
export async function takeOverTile(
  store: CheckpointStore,
  tile: TileIndex,
  expected: {
    readonly fingerprint: string;
    readonly epsg: number;
    readonly cityId: string;
    readonly terrainCrc32: string;
  },
): Promise<CheckpointResult> {
  const text = await store.load(tile);
  if (text === null) {
    return { tile: null, reason: null };
  }
  try {
    const saved = checkpointSchema.parse(JSON.parse(text));
    if (saved.fingerprint !== expected.fingerprint) {
      return { tile: null, reason: 'inputs changed' };
    }
    if (saved.tile.files.terrain.crc32 !== expected.terrainCrc32) {
      return { tile: null, reason: 'terrain changed' };
    }
    await verifyTileFiles(saved.tile, expected, (path) => store.readPackFile(path));
    return { tile: saved.tile };
  } catch (error) {
    return { tile: null, reason: error instanceof Error ? error.message : String(error) };
  }
}

export function saveTile(
  store: CheckpointStore,
  tile: TileIndex,
  fingerprint: string,
  entry: PackTile,
): Promise<void> {
  return store.save(tile, JSON.stringify({ fingerprint, tile: entry }));
}
