import { createHash } from 'node:crypto';

/**
 * Deterministic canonical JSON serialization with lexicographically sorted object keys.
 * Ensures two semantically identical manifests/tilesets always produce byte-identical hashes.
 */
export function canonicalizeJson(value: unknown): string {
  if (value === null) {
    return 'null';
  }
  if (typeof value === 'boolean') {
    return value ? 'true' : 'false';
  }
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) {
      throw new TypeError(`Cannot canonicalize non-finite number: ${String(value)}`);
    }
    return Object.is(value, -0) ? '0' : JSON.stringify(value);
  }
  if (typeof value === 'string') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    const parts = value.map((item) => canonicalizeJson(item));
    return `[${parts.join(',')}]`;
  }
  if (typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    const keys = Object.keys(obj)
      .filter((k) => obj[k] !== undefined)
      .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
    const entries = keys.map((k) => `${JSON.stringify(k)}:${canonicalizeJson(obj[k])}`);
    return `{${entries.join(',')}}`;
  }
  throw new TypeError(`Unsupported value type for canonical JSON: ${typeof value}`);
}

export function computeContentSha256(data: Uint8Array | string): string {
  return createHash('sha256').update(data).digest('hex');
}

export function computeCanonicalJsonSha256(value: unknown): string {
  return computeContentSha256(canonicalizeJson(value));
}

/**
 * Inputs to the incremental `BuildKey` hash defined in `p35-3d-spatial-research.md` §2.3:
 * `SHA256(catalogRecord.url + tilesetJsonCanonicalHash + gsiTileSha256 + transformVersion + schemaVersion + licenseRegistryHash)`.
 *
 * Note: Weak HTTP `ETag` (`W/"..."`) is intentionally excluded because W0-S1 observed
 * non-deterministic weak ETag values across upstream edge nodes.
 */
export interface BuildKeyInput {
  readonly catalogRecordUrl: string;
  readonly tilesetJsonCanonicalHash: string;
  readonly gsiTileSha256: string | readonly string[];
  readonly transformVersion: string;
  readonly schemaVersion: string;
  readonly licenseRegistryHash: string;
  /** Optional 256 m chunk identifier (e.g. `chunk:0:-2`) for chunk-scoped incremental rebuilds. */
  readonly chunkId?: string;
  /** Optional sorted extra input hashes (e.g. adjacent ward tileset canonical hashes). */
  readonly extraInputHashes?: Readonly<Record<string, string>>;
}

export interface BuildKeyResult {
  readonly buildKey: string;
  readonly preimageCanonicalJson: string;
  readonly normalizedGsiTileSha256: readonly string[];
}

export interface BuildKeyDiff {
  readonly added: readonly string[];
  readonly changed: readonly string[];
  readonly unchanged: readonly string[];
  readonly removed: readonly string[];
}

function assertNonEmptyField(name: string, value: string): string {
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    throw new Error(`BuildKey input "${name}" must be a non-empty string.`);
  }
  return trimmed;
}

/**
 * Computes a deterministic SHA-256 incremental `BuildKey` for a spatial compilation unit.
 */
export function computeBuildKey(input: BuildKeyInput): BuildKeyResult {
  const catalogRecordUrl = assertNonEmptyField('catalogRecordUrl', input.catalogRecordUrl);
  const tilesetJsonCanonicalHash = assertNonEmptyField(
    'tilesetJsonCanonicalHash',
    input.tilesetJsonCanonicalHash,
  ).toLowerCase();
  const transformVersion = assertNonEmptyField('transformVersion', input.transformVersion);
  const schemaVersion = assertNonEmptyField('schemaVersion', input.schemaVersion);
  const licenseRegistryHash = assertNonEmptyField(
    'licenseRegistryHash',
    input.licenseRegistryHash,
  ).toLowerCase();

  const rawGsi = Array.isArray(input.gsiTileSha256) ? input.gsiTileSha256 : [input.gsiTileSha256];
  const normalizedGsiTileSha256 = rawGsi
    .map((h, idx) => assertNonEmptyField(`gsiTileSha256[${idx}]`, h).toLowerCase())
    .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));

  if (normalizedGsiTileSha256.length === 0) {
    throw new Error('BuildKey input "gsiTileSha256" must contain at least one digest.');
  }

  const payload: Record<string, unknown> = {
    catalogRecordUrl,
    tilesetJsonCanonicalHash,
    gsiTileSha256: normalizedGsiTileSha256,
    transformVersion,
    schemaVersion,
    licenseRegistryHash,
  };

  if (input.chunkId !== undefined) {
    payload.chunkId = assertNonEmptyField('chunkId', input.chunkId);
  }
  if (input.extraInputHashes !== undefined && Object.keys(input.extraInputHashes).length > 0) {
    const normalizedExtras: Record<string, string> = {};
    for (const key of Object.keys(input.extraInputHashes).sort()) {
      const val = input.extraInputHashes[key];
      if (val !== undefined) {
        normalizedExtras[key] = assertNonEmptyField(`extraInputHashes.${key}`, val).toLowerCase();
      }
    }
    payload.extraInputHashes = normalizedExtras;
  }

  const preimageCanonicalJson = canonicalizeJson(payload);
  const buildKey = computeContentSha256(preimageCanonicalJson);

  return {
    buildKey,
    preimageCanonicalJson,
    normalizedGsiTileSha256,
  };
}

/**
 * Compares previous vs. next chunk `BuildKey` maps to determine minimal incremental rebuild set.
 */
export function diffBuildKeyMaps(
  previous: Readonly<Record<string, string>>,
  next: Readonly<Record<string, string>>,
): BuildKeyDiff {
  const added: string[] = [];
  const changed: string[] = [];
  const unchanged: string[] = [];
  const removed: string[] = [];

  for (const key of Object.keys(next).sort()) {
    const prevHash = previous[key];
    const nextHash = next[key];
    if (prevHash === undefined) {
      added.push(key);
    } else if (prevHash !== nextHash) {
      changed.push(key);
    } else {
      unchanged.push(key);
    }
  }

  for (const key of Object.keys(previous).sort()) {
    if (next[key] === undefined) {
      removed.push(key);
    }
  }

  return { added, changed, unchanged, removed };
}
