import { describe, expect, it } from 'vitest';
import {
  assertResourcePackFiles,
  ContractViolationError,
  findResourcePackFile,
  parseResourcePackIndex,
  RESOURCE_PACK_KINDS,
} from '../src/index.ts';

const lead = {
  path: 'lead.glb',
  bytes: 1024,
  sha256: 'a'.repeat(64),
  mediaType: 'model/gltf-binary',
};
const tile = {
  path: 'tiles/-5_12/tile.senk3d',
  bytes: 9,
  sha256: '0123456789abcdef'.repeat(4),
  mediaType: 'application/octet-stream',
};

/** The example of README §4 with its placeholders filled in. */
const example = {
  schemaVersion: 1,
  packId: 'p4-fleet/jr-east-e235-1000',
  kind: 'fleet-glb',
  version: '2026.12.22-1',
  files: [lead, tile],
  attributions: [{ text: 'SENKIRO original model', url: null, license: 'CC-BY-4.0' }],
  builtFrom: { commit: 'c21d4c8'.padEnd(40, '0'), command: 'pnpm run pack' },
};

function issuesOf(run: () => unknown): readonly string[] {
  try {
    run();
  } catch (error) {
    if (error instanceof ContractViolationError && error.code === 'INVALID_RESOURCE_PACK') {
      return error.issues;
    }
    throw error;
  }
  return [];
}

const withFile = (change: object) => ({ ...example, files: [{ ...lead, ...change }] });

describe('parseResourcePackIndex', () => {
  it('accepts the frozen shape for every pack kind', () => {
    for (const kind of RESOURCE_PACK_KINDS) {
      expect(parseResourcePackIndex({ ...example, kind })).toEqual({ ...example, kind });
    }
    expect(parseResourcePackIndex({ ...example, packId: 'tiles/japan', kind: 'pmtiles' })).toEqual(
      expect.objectContaining({ packId: 'tiles/japan' }),
    );
  });

  it('accepts a station kit in the shape of README §4', () => {
    const kit = {
      schemaVersion: 1,
      packId: 'p4-station-kit/underground',
      kind: 'station-kit',
      version: '2026.12.24-1',
      files: [{ ...lead, path: 'jp-ug-island-bay.glb' }],
      attributions: [{ text: 'SENKIRO original model', url: null, license: 'original' }],
      builtFrom: { commit: '08c8528'.padEnd(40, '0'), command: 'blender -b -P build.py' },
    };
    expect(parseResourcePackIndex(kit)).toEqual(kit);
    expect(RESOURCE_PACK_KINDS).toEqual([
      'pmtiles',
      'city-3d',
      'fleet-glb',
      'station-kit',
      'timetable',
    ]);
  });

  it('refuses an unknown kind, schema version or key', () => {
    expect(issuesOf(() => parseResourcePackIndex({ ...example, kind: 'fleet-gltf' }))).toEqual([
      expect.stringContaining('kind'),
    ]);
    expect(issuesOf(() => parseResourcePackIndex({ ...example, schemaVersion: 2 }))).toEqual([
      expect.stringContaining('schemaVersion'),
    ]);
    expect(issuesOf(() => parseResourcePackIndex({ ...example, fallback: 'x' }))).toHaveLength(1);
    expect(issuesOf(() => parseResourcePackIndex(null))).toHaveLength(1);
  });

  it.each([
    '/lead.glb',
    '//cdn.example/lead.glb',
    'C:/lead.glb',
    'C:\\lead.glb',
    'https://example.com/lead.glb',
    '..',
    '../lead.glb',
    'a/../../lead.glb',
    'a\\..\\lead.glb',
    './lead.glb',
    'a//lead.glb',
    'a/',
    '',
    '%2e%2e/lead.glb',
    'lead.glb?v=2',
    'lead.glb#x',
    'lead.glb.',
    'lead.glb\n',
  ])('refuses the path %j', (path) => {
    expect(issuesOf(() => parseResourcePackIndex(withFile({ path })))).toEqual([
      expect.stringContaining('files.0.path'),
    ]);
    expect(issuesOf(() => parseResourcePackIndex({ ...example, packId: path }))).toEqual([
      expect.stringContaining('packId'),
    ]);
  });

  it('refuses the index itself and paths that differ only in case', () => {
    expect(
      issuesOf(() => parseResourcePackIndex(withFile({ path: 'pack-index.json' }))),
    ).toHaveLength(1);
    expect(
      issuesOf(() =>
        parseResourcePackIndex({ ...example, files: [lead, { ...lead, path: 'Lead.glb' }] }),
      ),
    ).toEqual(['files: paths must be unique, ignoring case']);
  });

  it.each(['A'.repeat(64), 'a'.repeat(63), 'a'.repeat(65), `${'a'.repeat(64)}\n`, 'g'.repeat(64)])(
    'refuses the SHA-256 %j',
    (sha256) => {
      expect(issuesOf(() => parseResourcePackIndex(withFile({ sha256 })))).toHaveLength(1);
    },
  );

  it('refuses empty files, empty packs and missing credits or build facts', () => {
    const broken = [
      withFile({ bytes: 0 }),
      withFile({ bytes: 1.5 }),
      { ...example, files: [] },
      { ...example, attributions: [] },
      { ...example, attributions: [{ text: ' ', url: null, license: 'CC0-1.0' }] },
      { ...example, attributions: [{ text: 'OSM', url: 'osm.org', license: 'ODbL-1.0' }] },
      { ...example, version: 'v1/2' },
      { ...example, builtFrom: { commit: 'c21d4c8', command: 'pnpm run pack' } },
      { ...example, builtFrom: { ...example.builtFrom, command: '' } },
    ];
    for (const value of broken) {
      expect(issuesOf(() => parseResourcePackIndex(value))).toHaveLength(1);
    }
  });
});

describe('pack contents', () => {
  const index = parseResourcePackIndex(example);

  it('accepts files that match the index, in any order', () => {
    expect(() => assertResourcePackFiles(index.files, [tile, lead])).not.toThrow();
    expect(() =>
      assertResourcePackFiles([findResourcePackFile(index, 'lead.glb')], [lead]),
    ).not.toThrow();
  });

  it('names every missing or altered file', () => {
    expect(issuesOf(() => assertResourcePackFiles(index.files, []))).toEqual([
      'lead.glb: missing',
      'tiles/-5_12/tile.senk3d: missing',
    ]);
    expect(
      issuesOf(() =>
        assertResourcePackFiles(index.files, [
          { ...lead, bytes: 1023 },
          { ...tile, sha256: 'b'.repeat(64) },
        ]),
      ),
    ).toEqual([
      'lead.glb: 1023 bytes, the index says 1024',
      'tiles/-5_12/tile.senk3d: SHA-256 differs from the index',
    ]);
  });

  it('does not offer a substitute for a file the pack does not list', () => {
    expect(issuesOf(() => findResourcePackFile(index, 'Lead.glb'))).toEqual([
      'p4-fleet/jr-east-e235-1000@2026.12.22-1 does not list Lead.glb',
    ]);
  });
});
