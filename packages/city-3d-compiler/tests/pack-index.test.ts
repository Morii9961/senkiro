import { createHash } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import {
  assertResourcePackFiles,
  parseResourcePackIndex,
} from '../../contracts/src/resource-pack.ts';
import { buildPackIndex, type PackIndexOptions } from '../src/pack-index.ts';
import { type CompiledSyntheticPack, compileSyntheticPack } from './fixtures/compiled-pack.ts';

let pack: CompiledSyntheticPack;
beforeAll(async () => {
  pack = await compileSyntheticPack('sapporo-chuo');
}, 120_000);

const options = (patch: Partial<PackIndexOptions> = {}): PackIndexOptions => ({
  read: async (path) => pack.writer.files.get(path) as Uint8Array,
  present: [...pack.writer.files.keys(), 'pack-index.json'],
  version: '2026.12.24-1',
  commit: '0123456789abcdef0123456789abcdef01234567',
  command: 'node src/cli.ts compile --city sapporo-chuo',
  ...patch,
});

describe('pack-index.json', () => {
  it('passes the resource pack contract and lists every file with its SHA-256', async () => {
    const index = parseResourcePackIndex(
      JSON.parse(JSON.stringify(await buildPackIndex(options()))),
    );
    expect(index).toMatchObject({ packId: 'sapporo-chuo', kind: 'city-3d' });
    expect(index.files.map((f) => f.path).sort()).toEqual([...pack.writer.files.keys()].sort());
    const measured = [...pack.writer.files].map(([path, data]) => ({
      path,
      bytes: data.length,
      sha256: createHash('sha256').update(data).digest('hex'),
    }));
    expect(() => assertResourcePackFiles(index.files, measured)).not.toThrow();
    expect(index.attributions).toHaveLength(pack.manifest.attributions.length);
  });

  it('refuses leftovers and damaged tiles', async () => {
    const stray = [...pack.writer.files.keys(), '.compile-state/1_1.json'];
    await expect(buildPackIndex(options({ present: stray }))).rejects.toThrow(
      /not in the manifest/,
    );
    const read = async (path: string): Promise<Uint8Array> => {
      const data = (pack.writer.files.get(path) as Uint8Array).slice();
      if (path.endsWith('.senk3d')) {
        data[100] = (data[100] as number) ^ 1;
      }
      return data;
    };
    await expect(buildPackIndex(options({ read }))).rejects.toThrow(/CRC-32/);
  });
});
