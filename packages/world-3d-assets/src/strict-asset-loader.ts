/**
 * Strict loader for the real-photo asset library. It has exactly one success path: the manifest
 * is complete, and every requested file exists, has a valid header and the recorded size,
 * dimensions and SHA-256. Anything else throws `MissingRealWorldAssetError`. There is no option to
 * continue without a file and nothing here can synthesise a texture or environment map.
 */

import {
  HDRI_IDS,
  type HdriId,
  PBR_HDRI_MANIFEST_PATH,
  PBR_MAP_KINDS,
  PBR_SET_IDS,
  PBR_TEXTURE_SIZE,
  type PbrMapKind,
} from './asset-ids.ts';
import { ImageHeaderError, inspectJpeg, inspectRadianceHdr } from './image-headers.ts';
import {
  type HdriEntry,
  manifestProblems,
  type PbrHdriManifest,
  type PbrMapEntry,
  type PbrSetEntry,
} from './manifest.ts';

export type MissingRealWorldAssetCode =
  | 'MISSING'
  | 'UNREADABLE'
  | 'BAD_HEADER'
  | 'SIZE_MISMATCH'
  | 'DIMENSION_MISMATCH'
  | 'HASH_MISMATCH'
  | 'MANIFEST_INVALID'
  | 'NOT_IN_MANIFEST';

const REMEDY =
  'Real Poly Haven assets are required; run `pnpm --filter @senkiro/world-3d-assets fetch-assets`. No procedural or placeholder substitute exists.';

export class MissingRealWorldAssetError extends Error {
  override readonly name = 'MissingRealWorldAssetError';
  readonly code: MissingRealWorldAssetCode;
  readonly assetPath: string;

  constructor(code: MissingRealWorldAssetCode, assetPath: string, detail: string) {
    super(`[MissingRealWorldAssetError ${code}] ${assetPath}: ${detail} ${REMEDY}`);
    this.code = code;
    this.assetPath = assetPath;
  }
}

/**
 * Reads one asset by its path relative to the asset root. Resolves `null` when the file does not
 * exist; rejects for any other failure.
 */
export type AssetReader = (relativePath: string) => Promise<Uint8Array | null>;

/** Lower-case hex SHA-256. */
export type Sha256Hex = (bytes: Uint8Array) => Promise<string>;

/** SHA-256 through Web Crypto (`globalThis.crypto.subtle`, browsers and Node ≥ 20). */
export const webCryptoSha256: Sha256Hex = async (bytes) => {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const digest = new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256', copy));
  let hex = '';
  for (const byte of digest) {
    hex += byte.toString(16).padStart(2, '0');
  }
  return hex;
};

export interface VerifiedAsset {
  readonly path: string;
  readonly mime: 'image/jpeg' | 'image/vnd.radiance';
  readonly width: number;
  readonly height: number;
  readonly sha256: string;
  readonly bytes: Uint8Array;
}

export interface VerifiedPbrMap extends VerifiedAsset {
  readonly kind: PbrMapKind;
  readonly colorSpace: 'srgb' | 'linear';
}

export interface VerifiedPbrSet {
  readonly id: string;
  readonly group: 'building' | 'ground';
  readonly entry: PbrSetEntry;
  readonly maps: Readonly<Record<PbrMapKind, VerifiedPbrMap>>;
}

export interface VerifiedHdri extends VerifiedAsset {
  readonly id: HdriId;
  readonly entry: HdriEntry;
}

export interface StrictAssetLibrary {
  readonly manifest: PbrHdriManifest;
  loadPbrSet(id: string): Promise<VerifiedPbrSet>;
  loadHdri(id: HdriId): Promise<VerifiedHdri>;
  /** Loads and verifies every file in the manifest. */
  verifyAll(): Promise<{ readonly files: number; readonly totalBytes: number }>;
}

export interface StrictAssetLoaderOptions {
  readonly read: AssetReader;
  readonly sha256?: Sha256Hex;
}

async function readRequired(read: AssetReader, path: string): Promise<Uint8Array> {
  let bytes: Uint8Array | null;
  try {
    bytes = await read(path);
  } catch (error) {
    throw new MissingRealWorldAssetError(
      'UNREADABLE',
      path,
      `could not be read (${error instanceof Error ? error.message : String(error)}).`,
    );
  }
  if (bytes === null) {
    throw new MissingRealWorldAssetError('MISSING', path, 'file is missing.');
  }
  return bytes;
}

async function verifyFile(
  read: AssetReader,
  sha256: Sha256Hex,
  entry: PbrMapEntry | HdriEntry,
): Promise<VerifiedAsset> {
  const bytes = await readRequired(read, entry.file);
  // Header first: a dev-server HTML page served for a missing file should be named as such.
  let header: { width: number; height: number };
  try {
    header = entry.mime === 'image/jpeg' ? inspectJpeg(bytes) : inspectRadianceHdr(bytes);
  } catch (error) {
    if (error instanceof ImageHeaderError) {
      throw new MissingRealWorldAssetError('BAD_HEADER', entry.file, error.message);
    }
    throw error;
  }
  if (bytes.length !== entry.bytes) {
    throw new MissingRealWorldAssetError(
      'SIZE_MISMATCH',
      entry.file,
      `has ${bytes.length} bytes, manifest records ${entry.bytes}.`,
    );
  }
  if (header.width !== entry.width || header.height !== entry.height) {
    throw new MissingRealWorldAssetError(
      'DIMENSION_MISMATCH',
      entry.file,
      `is ${header.width}×${header.height}, manifest records ${entry.width}×${entry.height}.`,
    );
  }
  const digest = await sha256(bytes);
  if (digest !== entry.sha256) {
    throw new MissingRealWorldAssetError(
      'HASH_MISMATCH',
      entry.file,
      `SHA-256 ${digest} does not match manifest ${entry.sha256}.`,
    );
  }
  return {
    path: entry.file,
    mime: entry.mime,
    width: header.width,
    height: header.height,
    sha256: digest,
    bytes,
  };
}

/** Reads and validates the manifest, then returns a library that verifies on every load. */
export async function openStrictAssetLibrary(
  options: StrictAssetLoaderOptions,
): Promise<StrictAssetLibrary> {
  const { read } = options;
  const sha256 = options.sha256 ?? webCryptoSha256;
  const raw = await readRequired(read, PBR_HDRI_MANIFEST_PATH);
  let json: unknown;
  try {
    json = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(raw));
  } catch (error) {
    throw new MissingRealWorldAssetError(
      'MANIFEST_INVALID',
      PBR_HDRI_MANIFEST_PATH,
      `is not valid UTF-8 JSON (${error instanceof Error ? error.message : String(error)}).`,
    );
  }
  const { manifest, problems } = manifestProblems(json);
  if (!manifest) {
    throw new MissingRealWorldAssetError(
      'MANIFEST_INVALID',
      PBR_HDRI_MANIFEST_PATH,
      `failed validation: ${problems.join('; ')}.`,
    );
  }
  for (const set of manifest.pbrSets) {
    for (const kind of PBR_MAP_KINDS) {
      const map = set.maps[kind];
      if (map.width !== PBR_TEXTURE_SIZE || map.height !== PBR_TEXTURE_SIZE) {
        throw new MissingRealWorldAssetError(
          'MANIFEST_INVALID',
          map.file,
          `is recorded as ${map.width}×${map.height}; every PBR map must be ${PBR_TEXTURE_SIZE}×${PBR_TEXTURE_SIZE}.`,
        );
      }
    }
  }

  const loadPbrSet = async (id: string): Promise<VerifiedPbrSet> => {
    const entry = manifest.pbrSets.find((set) => set.id === id);
    if (!entry || !PBR_SET_IDS.includes(id)) {
      throw new MissingRealWorldAssetError(
        'NOT_IN_MANIFEST',
        `pbr/${id}`,
        `is not a PBR set of this library (known: ${PBR_SET_IDS.join(', ')}).`,
      );
    }
    const maps = {} as Record<PbrMapKind, VerifiedPbrMap>;
    for (const kind of PBR_MAP_KINDS) {
      const map = entry.maps[kind];
      const verified = await verifyFile(read, sha256, map);
      maps[kind] = { ...verified, kind, colorSpace: map.colorSpace };
    }
    return { id, group: entry.group, entry, maps };
  };

  const loadHdri = async (id: HdriId): Promise<VerifiedHdri> => {
    const entry = manifest.hdris.find((h) => h.id === id);
    if (!entry || !(HDRI_IDS as readonly string[]).includes(id)) {
      throw new MissingRealWorldAssetError(
        'NOT_IN_MANIFEST',
        `hdri/${id}`,
        `is not an HDRI of this library (known: ${HDRI_IDS.join(', ')}).`,
      );
    }
    const verified = await verifyFile(read, sha256, entry);
    return { ...verified, id: entry.id, entry };
  };

  return {
    manifest,
    loadPbrSet,
    loadHdri,
    async verifyAll() {
      let files = 0;
      let totalBytes = 0;
      for (const set of manifest.pbrSets) {
        const loaded = await loadPbrSet(set.id);
        for (const kind of PBR_MAP_KINDS) {
          files += 1;
          totalBytes += loaded.maps[kind].bytes.length;
        }
      }
      for (const hdri of manifest.hdris) {
        const loaded = await loadHdri(hdri.id);
        files += 1;
        totalBytes += loaded.bytes.length;
      }
      return { files, totalBytes };
    },
  };
}

/**
 * Browser/runtime reader over HTTP. 404 means missing; any other non-OK status is an error. A
 * dev-server HTML fallback for a missing file is caught later by the header check.
 */
export function createFetchAssetReader(
  baseUrl: string,
  fetchImpl: typeof fetch = globalThis.fetch,
): AssetReader {
  const base = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
  return async (relativePath) => {
    const response = await fetchImpl(`${base}${relativePath}`);
    if (response.status === 404) {
      return null;
    }
    if (!response.ok) {
      throw new Error(`HTTP ${response.status} for ${relativePath}`);
    }
    return new Uint8Array(await response.arrayBuffer());
  };
}
