/**
 * P1-W2 M1 against the published data (not the fixture): Exit Gate 1 search terms on the
 * real `kansaiAtlasBundle`, and 100 % ID alignment between `@senkiro/data-kansai` and the
 * in-station datasets of `@senkiro/data-stations`, so every atlas ↔ hub deep link resolves.
 */
// @vitest-environment node
import type { SkId, StationHubDataset } from '@senkiro/contracts';
import { kansaiAtlasBundle } from '@senkiro/data-kansai';
import { atlasLineForHubLine, HUB_LINE_ALIASES } from '@senkiro/data-kansai/hub-lines';
import { kantoPreviewAtlasBundle } from '@senkiro/data-kansai/kanto-preview';
import { kyotoHubDataset } from '@senkiro/data-stations/kyoto';
import { shinjukuHubDataset } from '@senkiro/data-stations/shinjuku';
import { umedaHubDataset } from '@senkiro/data-stations/umeda';
import { describe, expect, it } from 'vitest';
import { HUB_COMPLEX_IDS } from '../src/features/atlas/atlas-geojson.ts';
import { buildAtlasIndex, searchAtlas } from '../src/features/atlas/atlas-index.ts';

const kansai = buildAtlasIndex(kansaiAtlasBundle);
const kanto = buildAtlasIndex(kantoPreviewAtlasBundle);

const KYOTO = 'sk:complex:kansai:kyoto';
const SHIJO_KAWARAMACHI = 'sk:complex:kansai:shijo-kawaramachi';
const KAWARAMACHI = 'sk:station:kansai:hankyu-kyoto-kawaramachi';
const GION_SHIJO = 'sk:station:kansai:keihan-gion-shijo';

function search(query: string) {
  const results = searchAtlas(kansai, query, { limit: 50 });
  return {
    complexes: results.complexes.map((r) => r.id),
    stations: results.stations.map((r) => r.id),
    complexOf: (id: string) => kansai.stations.get(id)?.stationComplexId ?? null,
  };
}

describe('Exit Gate 1 search terms on the real Kansai bundle', () => {
  it('「大阪」 lists the Osaka complexes and keeps every station in its own complex', () => {
    const r = search('大阪');
    expect(r.complexes).toEqual(
      expect.arrayContaining([
        'sk:complex:kansai:osaka-umeda',
        'sk:complex:kansai:osaka-namba',
        'sk:complex:kansai:shin-osaka',
      ]),
    );
    expect(r.complexOf('sk:station:kansai:jr-west-osaka')).toBe('sk:complex:kansai:osaka-umeda');
    expect(r.complexOf('sk:station:kansai:jr-west-shinosaka')).toBe('sk:complex:kansai:shin-osaka');
    expect(r.stations).toContain('sk:station:kansai:jr-west-osaka');
    // Default page (8 per group) still opens with JR Osaka.
    expect(searchAtlas(kansai, '大阪').stations[0]?.id).toBe('sk:station:kansai:jr-west-osaka');
  });

  it('「梅田」 is one complex, and its stations are listed separately as members of it', () => {
    const r = search('梅田');
    expect(r.complexes).toEqual(['sk:complex:kansai:osaka-umeda']);
    expect(r.stations.length).toBeGreaterThanOrEqual(5);
    for (const id of r.stations) {
      expect(r.complexOf(id)).toBe('sk:complex:kansai:osaka-umeda');
    }
  });

  it('「京都」 finds the Kyoto complex and shows Kyoto-kawaramachi as a separate station', () => {
    const r = search('京都');
    expect(r.complexes).toEqual([KYOTO]);
    expect(r.stations).toEqual(
      expect.arrayContaining([
        'sk:station:kansai:jr-west-kyoto',
        'sk:station:kansai:jr-central-kyoto',
        'sk:station:kansai:kintetsu-kyoto',
        'sk:station:kansai:kyoto-subway-kyoto',
        KAWARAMACHI,
      ]),
    );
    expect(r.complexOf(KAWARAMACHI)).toBe(SHIJO_KAWARAMACHI);
  });

  it('「河原町」 and 「祇園四条」 never return the Kyoto complex', () => {
    for (const [query, station] of [
      ['河原町', KAWARAMACHI],
      ['祇園四条', GION_SHIJO],
    ] as const) {
      const r = search(query);
      expect(r.complexes).toEqual([SHIJO_KAWARAMACHI]);
      expect(r.complexes).not.toContain(KYOTO);
      expect(r.stations).toContain(station);
      expect(r.complexOf(station)).toBe(SHIJO_KAWARAMACHI);
    }
  });

  it('keeps the Kyoto complex to exactly its four stations', () => {
    expect(kansai.complexes.get(KYOTO)?.stationIds).toEqual([
      'sk:station:kansai:jr-west-kyoto',
      'sk:station:kansai:jr-central-kyoto',
      'sk:station:kansai:kintetsu-kyoto',
      'sk:station:kansai:kyoto-subway-kyoto',
    ]);
    expect(kansai.complexes.get(KYOTO)?.stationIds).not.toContain(KAWARAMACHI);
    expect(kansai.complexes.get(KYOTO)?.stationIds).not.toContain(GION_SHIJO);
  });
});

/** Line IDs a user can follow out of the explorer (platform track services with a known line). */
function navigableLineIds(dataset: StationHubDataset): Set<SkId<'line'>> {
  const known = new Set<string>(dataset.lines.map((line) => line.id));
  const out = new Set<SkId<'line'>>();
  for (const place of dataset.places) {
    for (const track of place.tracks ?? []) {
      for (const service of track.services) {
        if (known.has(service.railLineId)) {
          out.add(service.railLineId);
        }
      }
    }
  }
  return out;
}

describe.each([
  ['umeda', umedaHubDataset, kansai],
  ['kyoto', kyotoHubDataset, kansai],
  ['shinjuku', shinjukuHubDataset, kanto],
] as const)('%s hub ↔ atlas ID alignment', (hub, dataset, index) => {
  it('uses the same complex ID and exactly the same member stations', () => {
    expect(dataset.complex.id).toBe(HUB_COMPLEX_IDS[hub]);
    const complex = index.complexes.get(dataset.complex.id);
    expect(complex).toBeDefined();
    expect([...(complex?.stationIds ?? [])].sort()).toEqual([...dataset.complex.stationIds].sort());
    for (const station of dataset.stations) {
      expect(index.stations.get(station.id)?.stationComplexId, station.id).toBe(dataset.complex.id);
    }
  });

  it('knows every line of the hub dataset, directly or through a documented alias', () => {
    const missing = dataset.lines
      .map((line) => atlasLineForHubLine(line.id))
      .filter((id) => !index.lines.has(id));
    expect(missing).toEqual([]);
  });

  it('resolves every line the explorer can navigate to', () => {
    const lines = navigableLineIds(dataset);
    expect(lines.size).toBeGreaterThan(0);
    expect([...lines].filter((id) => !index.lines.has(atlasLineForHubLine(id)))).toEqual([]);
  });

  it('only aliases lines the atlas does not have under the same ID', () => {
    for (const line of dataset.lines) {
      const alias = HUB_LINE_ALIASES[line.id];
      if (alias !== undefined) {
        expect(index.lines.has(line.id), line.id).toBe(false);
        expect(index.lines.get(alias.atlasLineId)?.operatorId).toBe(line.operatorId);
      }
    }
    if (hub !== 'shinjuku') {
      // Kansai hubs match by ID with no alias at all.
      expect(dataset.lines.filter((line) => HUB_LINE_ALIASES[line.id] !== undefined)).toEqual([]);
    }
  });
});
