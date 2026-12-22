import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { builtinCityPacks } from '@senkiro/city-3d-core';
import { describe, expect, it } from 'vitest';

const SRC = fileURLToPath(new URL('../src', import.meta.url));
const files = readdirSync(SRC, { recursive: true, withFileTypes: true })
  .filter((f) => f.isFile() && /\.tsx?$/.test(f.name))
  .map((f) => join(f.parentPath, f.name));

/** Everything city-specific the configs declare: ids, names, municipality codes, URLs, zones. */
function forbiddenTerms(): string[] {
  const terms = new Set([
    'tokyo',
    'shinjuku',
    'shibuya',
    'harajuku',
    'yoyogi',
    'yamanote',
    'osaka',
    'umeda',
    'sapporo',
    'kyoto',
    'nagoya',
    'fukuoka',
    'kanto',
    'kansai',
    'hokkaido',
    '東京',
    '新宿',
    '渋谷',
    '原宿',
    '山手',
    '大阪',
    '梅田',
    '札幌',
  ]);
  for (const c of builtinCityPacks()) {
    terms.add(c.cityId);
    terms.add(String(c.epsgZone));
    for (const d of c.plateauDatasets) {
      terms.add(d.municipalityCode);
    }
    for (const a of c.stationHeroAnchors) {
      terms.add(a.anchorId).add(a.name.ja).add(a.name.en.toLowerCase());
    }
    for (const r of c.railCorridors) {
      terms.add(r.corridorId);
    }
  }
  return [...terms].map((t) => t.toLowerCase());
}
const TERMS = forbiddenTerms();
/** Decimal degrees inside Japan's extent, or third-level mesh codes. */
const LON_LAT = /\b(?:1[2-4]\d|15[0-3])\.\d{2,}\b|\b(?:2\d|3\d|4[0-5])\.\d{3,}\b/;
const MESH_CODE = /\b[3-6]\d[2-5]\d[0-7]{2}\d{2}\b/;

function violations(text: string): string[] {
  // Split camelCase first, so `isTokyo` is caught but `volumeData` is not read as "umeda".
  const lower = text.replace(/([a-z0-9])([A-Z])/g, '$1 $2').toLowerCase();
  const out = TERMS.filter((t) => {
    for (let i = lower.indexOf(t); i >= 0; i = lower.indexOf(t, i + 1)) {
      if (i === 0 || !/[a-z0-9]/.test(t[0] as string) || !/[a-z0-9]/.test(lower[i - 1] as string)) {
        return true;
      }
    }
    return false;
  });
  text.split('\n').forEach((line, i) => {
    if (LON_LAT.test(line) || MESH_CODE.test(line)) {
      out.push(`line ${i + 1}: ${line.trim()}`);
    }
  });
  return out;
}

describe('zero city hard-coding in src/**', () => {
  it('scans every source file', () => {
    expect(files.length).toBeGreaterThan(25);
  });

  it.each(files.map((f) => [relative(SRC, f).replaceAll('\\', '/'), f]))(
    '%s is city-agnostic',
    (_n, f) => {
      expect(violations(readFileSync(f, 'utf8'))).toEqual([]);
    },
  );

  it('would catch a regression', () => {
    for (const bad of [
      "if (config.cityId === 'tokyo-yamanote-west') {",
      'const zone = 6677;',
      'const isTokyo = true;',
      "const ward = '13104';",
      'const origin = [139.70275, 35.67156];',
      "const mesh = '53394526';",
      '// 渋谷だけの特例',
    ]) {
      expect(violations(bad), bad).not.toEqual([]);
    }
    for (const good of ['const f = 298.257222101;', 'const px = 256 * 2 ** 18;', '6_378_137']) {
      expect(violations(good), good).toEqual([]);
    }
  });
});
