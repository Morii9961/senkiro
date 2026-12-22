/** Node file-system helpers for the CLI: pack writer and reader. */

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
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
