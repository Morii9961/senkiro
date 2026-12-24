/** Node file-system helpers for the CLI: pack writer and reader. */

import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import type { TileIndex } from '@senkiro/city-3d-core';
import type { CheckpointStore } from './checkpoint.ts';
import type { PackWriter } from './pack-compiler.ts';

export class NodeFsPackWriter implements PackWriter {
  readonly #root: string;
  readonly #dirs = new Set<string>();

  constructor(root: string) {
    this.#root = root;
  }

  async write(relativePath: string, bytes: Uint8Array): Promise<void> {
    const path = join(this.#root, relativePath);
    const dir = dirname(path);
    if (!this.#dirs.has(dir)) {
      await mkdir(dir, { recursive: true });
      this.#dirs.add(dir);
    }
    await writeFile(path, bytes);
  }
}

export function nodeFsPackReader(root: string): (relativePath: string) => Promise<Uint8Array> {
  return async (relativePath) => new Uint8Array(await readFile(join(root, relativePath)));
}

/** Folder inside the pack that holds checkpoints while a compile is unfinished. */
export const CHECKPOINT_DIR = '.compile-state';

export class NodeFsCheckpointStore implements CheckpointStore {
  readonly #root: string;
  readonly #dir: string;

  constructor(packRoot: string) {
    this.#root = packRoot;
    this.#dir = join(packRoot, CHECKPOINT_DIR);
  }

  #path(tile: TileIndex): string {
    return join(this.#dir, `${tile.tx}_${tile.ty}.json`);
  }

  async load(tile: TileIndex): Promise<string | null> {
    try {
      return await readFile(this.#path(tile), 'utf8');
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
        return null;
      }
      throw error;
    }
  }

  async save(tile: TileIndex, text: string): Promise<void> {
    await mkdir(this.#dir, { recursive: true });
    const tmp = `${this.#path(tile)}.tmp`;
    await writeFile(tmp, text);
    await rename(tmp, this.#path(tile));
  }

  readPackFile(relativePath: string): Promise<Uint8Array> {
    return nodeFsPackReader(this.#root)(relativePath);
  }

  async clear(): Promise<void> {
    await rm(this.#dir, { recursive: true, force: true });
  }
}
