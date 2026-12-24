/**
 * `pack-index.json`: the index every resource pack outside the repository carries (`@senkiro/
 * contracts`, `resource-pack.ts`). It lists the compiled files with SHA-256, the attributions and
 * the commit and command that produced them. The pack is verified first; a file the manifest does
 * not know is an error, so nothing unexplained is ever published.
 */

import { createHash } from 'node:crypto';
import { PACK_MANIFEST_FILE } from './pack-manifest.ts';
import { verifyPack } from './pack-verify.ts';

export const PACK_INDEX_FILE = 'pack-index.json';

export interface PackIndexOptions {
  readonly read: (relativePath: string) => Promise<Uint8Array>;
  /** Every file present in the pack folder, relative with `/` separators. */
  readonly present: readonly string[];
  readonly version: string;
  /** Full hash of the commit whose compiler built the pack. */
  readonly commit: string;
  readonly command: string;
}

export interface PackIndex {
  readonly schemaVersion: 1;
  readonly packId: string;
  readonly kind: 'city-3d';
  readonly version: string;
  readonly files: readonly {
    readonly path: string;
    readonly bytes: number;
    readonly sha256: string;
    readonly mediaType: string;
  }[];
  readonly attributions: readonly { text: string; url: string; license: string }[];
  readonly builtFrom: { readonly commit: string; readonly command: string };
}

function mediaTypeOf(path: string): string {
  if (path.endsWith('.json')) {
    return 'application/json';
  }
  return path.endsWith('.jpg') ? 'image/jpeg' : 'application/octet-stream';
}

export async function buildPackIndex(options: PackIndexOptions): Promise<PackIndex> {
  const { manifest } = await verifyPack(options.read);
  const paths = [
    PACK_MANIFEST_FILE,
    ...manifest.tiles.flatMap(({ files }) => [
      files.mesh.path,
      files.terrain.path,
      files.giProbes.path,
      files.ortho.path,
    ]),
  ];
  const known = new Set([...paths, PACK_INDEX_FILE]);
  const stray = options.present.filter((path) => !known.has(path));
  if (stray.length > 0) {
    throw new Error(
      `${manifest.cityId}: ${stray.length} files are not in the manifest, e.g. ${stray.slice(0, 3).join(', ')}.`,
    );
  }
  const files: PackIndex['files'][number][] = [];
  for (const path of paths) {
    const data = await options.read(path);
    files.push({
      path,
      bytes: data.length,
      sha256: createHash('sha256').update(data).digest('hex'),
      mediaType: mediaTypeOf(path),
    });
  }
  return {
    schemaVersion: 1,
    packId: manifest.cityId,
    kind: 'city-3d',
    version: options.version,
    files,
    attributions: manifest.attributions.map(({ text, url, license }) => ({ text, url, license })),
    builtFrom: { commit: options.commit, command: options.command },
  };
}
