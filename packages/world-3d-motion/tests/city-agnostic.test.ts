import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const SRC = join(import.meta.dirname, '..', 'src');

const CITY_WORDS =
  /\b(tokyo|shinjuku|shibuya|harajuku|yoyogi|yamanote|osaka|umeda|sapporo|kyoto|nagoya|fukuoka|kanto|kansai)\b|東京|新宿|渋谷|原宿|山手|大阪|梅田|札幌|京都|名古屋|福岡/i;
/** Decimal degrees inside Japan's longitude (122–154 °E) or latitude (24–46 °N) bands. */
const COORDINATE = /\b(1[2-5]\d\.\d{4,}|(2[4-9]|3\d|4[0-6])\.\d{4,})\b/;
/** Hard-coded JPRCS zone codes (EPSG:6669–6687). */
const EPSG_ZONE = /\b66(69|7\d|8[0-7])\b/;

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? sourceFiles(path) : path.endsWith('.ts') ? [path] : [];
  });
}

function violations(text: string): string[] {
  const out: string[] = [];
  for (const [label, re] of [
    ['city', CITY_WORDS],
    ['coordinate', COORDINATE],
    ['epsg', EPSG_ZONE],
  ] as const) {
    const m = re.exec(text);
    if (m) {
      out.push(`${label}: ${m[0]}`);
    }
  }
  return out;
}

describe('100% city-agnostic sources', () => {
  it('the scanner catches city names, coordinates and zone codes', () => {
    expect(violations('const hub = "Shinjuku";')).toHaveLength(1);
    expect(violations('const lon = 139.700611;')).toHaveLength(1);
    expect(violations('epsg: 6677')).toHaveLength(1);
    expect(violations('const sigma = 0.6180339887; const g = 9.80665;')).toHaveLength(0);
  });

  it('src/** contains no city, line, coordinate or zone literal', () => {
    const files = sourceFiles(SRC);
    expect(files.length).toBeGreaterThan(10);
    const found = files.flatMap((f) =>
      violations(readFileSync(f, 'utf8')).map((v) => `${f}: ${v}`),
    );
    expect(found).toEqual([]);
  });
});
