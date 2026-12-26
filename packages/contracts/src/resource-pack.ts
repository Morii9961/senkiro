/**
 * Resource packs kept outside the repository (v1.3, P4-W0-S1): the `pack-index.json` at the root
 * of every pack under `SENKIRO-packs/`, as frozen in `docs/dispatch/phase-4/README.md` §4.
 *
 * Reading and hashing files is up to the caller, since this package has neither a file system nor
 * SHA-256. A missing or altered file is an error: a caller must not fall back to other content
 * without telling the user.
 */
import { z } from 'zod';
import { isBlank, isWebUrl, zodIssues } from './checks.ts';
import { ContractViolationError } from './errors.ts';

export const RESOURCE_PACK_INDEX_FILE = 'pack-index.json';
export const RESOURCE_PACK_SCHEMA_VERSION = 1;

export const RESOURCE_PACK_KINDS = [
  'pmtiles',
  'city-3d',
  'fleet-glb',
  'station-kit',
  'timetable',
] as const;
export type ResourcePackKind = (typeof RESOURCE_PACK_KINDS)[number];

export interface ResourcePackFile {
  /** Relative to the pack root with `/` separators; doubles as the URL path below the pack. */
  readonly path: string;
  readonly bytes: number;
  /** 64 lowercase hexadecimal digits. */
  readonly sha256: string;
  readonly mediaType: string;
}

export interface ResourcePackAttribution {
  readonly text: string;
  readonly url: string | null;
  readonly license: string;
}

export interface ResourcePackIndex {
  readonly schemaVersion: typeof RESOURCE_PACK_SCHEMA_VERSION;
  /** Folder of the pack without its version, e.g. `p4-fleet/jr-east-e235-1000`. */
  readonly packId: string;
  readonly kind: ResourcePackKind;
  /** Folder name of this release. Published versions never change; new bytes need a new one. */
  readonly version: string;
  readonly files: readonly ResourcePackFile[];
  readonly attributions: readonly ResourcePackAttribution[];
  /** Full commit hash and the command that produced the files. */
  readonly builtFrom: { readonly commit: string; readonly command: string };
}

/**
 * Letters, digits, `.`, `_` and `-`, not ending in a dot. That rules out `.`, `..`, drive letters,
 * backslashes and anything a URL or Windows would read differently.
 */
const SEGMENT = /^[A-Za-z0-9._-]*[A-Za-z0-9_-]$/;

function isSafePath(value: string): boolean {
  return value.split('/').every((segment) => SEGMENT.test(segment));
}

const text = z.string().refine((value) => !isBlank(value), 'must not be blank');
const safePath = z
  .string()
  .refine(isSafePath, 'must be a relative path of plain segments without "..", "\\" or ":"');

const indexSchema: z.ZodType<ResourcePackIndex> = z.strictObject({
  schemaVersion: z.literal(RESOURCE_PACK_SCHEMA_VERSION),
  packId: safePath,
  kind: z.enum(RESOURCE_PACK_KINDS),
  version: z.string().regex(SEGMENT, 'must be one plain path segment'),
  files: z
    .array(
      z.strictObject({
        path: safePath.refine(
          (path) => path.toLowerCase() !== RESOURCE_PACK_INDEX_FILE,
          'the index cannot list itself',
        ),
        bytes: z.int().positive(),
        sha256: z.string().regex(/^[0-9a-f]{64}$/, 'must be 64 lowercase hexadecimal digits'),
        mediaType: z.string().regex(/^[a-z0-9.+-]+\/[a-z0-9.+-]+$/, 'must be a media type'),
      }),
    )
    .min(1)
    // Case is ignored because `Lead.glb` and `lead.glb` are one file on Windows, two on R2.
    .refine(
      (files) => new Set(files.map(({ path }) => path.toLowerCase())).size === files.length,
      'paths must be unique, ignoring case',
    ),
  attributions: z
    .array(
      z.strictObject({
        text,
        url: z.string().refine(isWebUrl, 'must be an http(s) URL or null').nullable(),
        license: text,
      }),
    )
    .min(1),
  builtFrom: z.strictObject({
    commit: z.string().regex(/^[0-9a-f]{40}$/, 'must be a full commit hash'),
    command: text,
  }),
});

/** Validates a parsed `pack-index.json`. @throws ContractViolationError `INVALID_RESOURCE_PACK` */
export function parseResourcePackIndex(value: unknown): ResourcePackIndex {
  const result = indexSchema.safeParse(value);
  if (!result.success) {
    throw new ContractViolationError('INVALID_RESOURCE_PACK', zodIssues(result.error));
  }
  return result.data;
}

/** The entry for `path`. @throws ContractViolationError when the pack does not list it. */
export function findResourcePackFile(index: ResourcePackIndex, path: string): ResourcePackFile {
  const file = index.files.find((entry) => entry.path === path);
  if (file === undefined) {
    throw new ContractViolationError('INVALID_RESOURCE_PACK', [
      `${index.packId}@${index.version} does not list ${path}`,
    ]);
  }
  return file;
}

/** What the caller measured on the bytes it actually read. */
export type MeasuredPackFile = Pick<ResourcePackFile, 'path' | 'bytes' | 'sha256'>;

/**
 * Compares index entries with what was read. Pass `index.files` to check a whole pack, or one
 * entry from `findResourcePackFile` to check a single download. Leave out files that could not be
 * read: they are reported as missing. Measured files without an entry are ignored.
 * @throws ContractViolationError `INVALID_RESOURCE_PACK`, naming every bad file
 */
export function assertResourcePackFiles(
  expected: readonly ResourcePackFile[],
  measured: readonly MeasuredPackFile[],
): void {
  const found = new Map(measured.map((file) => [file.path, file]));
  const issues = expected.flatMap(({ path, bytes, sha256 }) => {
    const file = found.get(path);
    if (file === undefined) {
      return [`${path}: missing`];
    }
    if (file.bytes !== bytes) {
      return [`${path}: ${file.bytes} bytes, the index says ${bytes}`];
    }
    return file.sha256 === sha256 ? [] : [`${path}: SHA-256 differs from the index`];
  });
  if (issues.length > 0) {
    throw new ContractViolationError('INVALID_RESOURCE_PACK', issues);
  }
}
