import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { builtinCityPacks, getBuiltinCityPack } from '@senkiro/city-3d-core';
import { describe, expect, it } from 'vitest';
import { hubPlaces, parseRailAlignment } from '../src/rail-alignment.ts';
import { rawAlignment } from './helpers.ts';

const SRC = fileURLToPath(new URL('../src/', import.meta.url));
/** Operator layout filenames and ids legitimately include the operator's own name. */
const OPERATORS = /(?:osaka|sapporo|nagoya|kyoto|tokyo)[- ]?(?:metro|subway)|minatomirai/g;

function listSourceFiles(dir: string): string[] {
  const found: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      found.push(...listSourceFiles(full));
    } else if (entry.endsWith('.ts')) {
      found.push(relative(SRC, full).replace(/\\/g, '/'));
    }
  }
  return found.sort();
}

describe('runtime sources know no city', () => {
  const terms = new Set([
    '東京',
    '新宿',
    '渋谷',
    '原宿',
    '代々木',
    '山手',
    '大阪',
    '梅田',
    '京都',
    '名古屋',
    '横浜',
    '難波',
    'なんば',
    '天王寺',
    '神戸',
    '札幌',
    '大通',
    '千歳',
    'yamanote',
    'umeda',
    'namba',
    'osaka',
    'kyoto',
    'nagoya',
    'sapporo',
    'yokohama',
  ]);
  for (const c of builtinCityPacks()) {
    terms.add(c.cityId).add(String(c.epsgZone));
    for (const a of c.stationHeroAnchors) {
      terms.add(a.anchorId).add(a.name.ja).add(a.name.en.toLowerCase());
    }
    for (const r of c.railCorridors) {
      terms.add(r.corridorId);
    }
  }
  const files = listSourceFiles(SRC);

  it('reads every source file recursively including src/boards/**', () => {
    expect(files.length).toBeGreaterThan(35);
    expect(files.some((f) => f.startsWith('boards/'))).toBe(true);
    expect(terms.size).toBeGreaterThan(30);
  });

  it.each(files)('%s has no city name, id, zone or coordinate', (file) => {
    const text = readFileSync(join(SRC, file), 'utf8').toLowerCase();
    const cleaned = file.startsWith('boards/') ? text.replace(OPERATORS, '') : text;
    expect([...terms].filter((t) => cleaned.includes(t.toLowerCase()))).toEqual([]);
    expect(cleaned).not.toMatch(/\b(?:1[2-4]\d|15[0-3])\.\d{3,}\b/);
  });
});

describe('any city pack', () => {
  it.each(builtinCityPacks().map((c) => [c.cityId, c] as const))(
    '%s gives fly-to hubs near its origin',
    (_id, c) => {
      const hubs = hubPlaces(c);
      expect(hubs.map((h) => h.hubId)).toEqual(c.stationHeroAnchors.map((a) => a.anchorId));
      for (const h of hubs) {
        expect(Math.hypot(h.scene[0], h.scene[2])).toBeLessThan(20_000);
      }
    },
  );

  it('refuses an alignment that belongs to another city', () => {
    const other = builtinCityPacks().find((c) => c.cityId !== 'tokyo-yamanote-west');
    expect(() =>
      parseRailAlignment(rawAlignment(), getBuiltinCityPack(other?.cityId as never)),
    ).toThrow(expect.objectContaining({ code: 'ALIGNMENT_INVALID' }));
  });
});
