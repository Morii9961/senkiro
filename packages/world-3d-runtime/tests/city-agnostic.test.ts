import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { builtinCityPacks, getBuiltinCityPack } from '@senkiro/city-3d-core';
import { describe, expect, it } from 'vitest';
import { hubPlaces, parseRailAlignment } from '../src/rail-alignment.ts';
import { rawAlignment } from './helpers.ts';

const SRC = fileURLToPath(new URL('../src/', import.meta.url));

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
    '札幌',
    'yamanote',
    'umeda',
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
  const files = readdirSync(SRC).filter((f) => f.endsWith('.ts'));

  it('reads every source file', () => {
    expect(files.length).toBeGreaterThan(20);
    expect(terms.size).toBeGreaterThan(20);
  });

  it.each(files)('%s has no city name, id, zone or coordinate', (file) => {
    const text = readFileSync(`${SRC}${file}`, 'utf8').toLowerCase();
    expect([...terms].filter((t) => text.includes(t.toLowerCase()))).toEqual([]);
    expect(text).not.toMatch(/\b(?:1[2-4]\d|15[0-3])\.\d{3,}\b/);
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
