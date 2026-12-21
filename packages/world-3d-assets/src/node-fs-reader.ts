/**
 * Node-only entry (`@senkiro/world-3d-assets/node`): reads assets from disk and hashes with
 * `node:crypto`. Kept out of the main entry so browser bundles never import `node:fs`.
 */

import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { dirname, isAbsolute, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { AssetReader, Sha256Hex } from './strict-asset-loader.ts';

/** Absolute path of this package's `assets/` directory. */
export const WORLD_3D_ASSETS_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'assets');

export function createNodeFsAssetReader(rootDir: string = WORLD_3D_ASSETS_DIR): AssetReader {
  return async (relativePath) => {
    const normalized = normalize(relativePath);
    if (isAbsolute(normalized) || normalized.startsWith('..')) {
      throw new Error(`Asset path ${relativePath} escapes the asset root.`);
    }
    try {
      return new Uint8Array(await readFile(join(rootDir, normalized)));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
        return null;
      }
      throw error;
    }
  };
}

export const nodeSha256: Sha256Hex = async (bytes) =>
  createHash('sha256').update(bytes).digest('hex');
