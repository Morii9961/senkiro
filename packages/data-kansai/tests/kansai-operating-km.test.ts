import type { SkId, TrackSegment } from '@senkiro/contracts';
import { TrackGraphIndex } from '@senkiro/domain-core';
import { describe, expect, it } from 'vitest';
import { kansaiTrackGraph } from '../src/index.ts';
import { kansaiTrackGraph as generatedTrackGraph } from '../src/kansai/generated/kansai-meta.ts';

type Coverage = {
  lineId: SkId<'line'>;
  endpoints?: readonly [SkId<'station'>, SkId<'station'>];
  publishedKm?: number;
  segmentCount: number;
};

// Phase 2 spec §4.3. Section totals come from the station-pair or line-distance
// publications listed in the M1 report, independently of the loaded segment values.
const coverage: readonly Coverage[] = [
  {
    lineId: 'sk:line:kansai:jr-west-kyoto',
    publishedKm: 42.8,
    segmentCount: 16,
  },
  {
    lineId: 'sk:line:kansai:jr-west-kobe',
    endpoints: ['sk:station:kansai:jr-west-osaka', 'sk:station:kansai:jr-west-sannomiya'],
    publishedKm: 30.6,
    segmentCount: 14,
  },
  {
    lineId: 'sk:line:kansai:jr-west-biwako',
    endpoints: ['sk:station:kansai:jr-west-yamashina', 'sk:station:kansai:jr-west-kyoto'],
    publishedKm: 5.5,
    segmentCount: 1,
  },
  {
    lineId: 'sk:line:kansai:jr-west-loop',
    publishedKm: 21.7,
    segmentCount: 19,
  },
  {
    lineId: 'sk:line:kansai:jr-west-tozai',
    publishedKm: 12.5,
    segmentCount: 8,
  },
  {
    lineId: 'sk:line:kansai:jr-west-kansai-airport',
    publishedKm: 11.1,
    segmentCount: 2,
  },
  {
    lineId: 'sk:line:kansai:jr-central-tokaido-shinkansen',
    endpoints: ['sk:station:kansai:jr-central-kyoto', 'sk:station:kansai:jr-central-shinosaka'],
    publishedKm: 39,
    segmentCount: 1,
  },
  {
    lineId: 'sk:line:kansai:hankyu-kyoto',
    publishedKm: 47.7,
    segmentCount: 27,
  },
  {
    lineId: 'sk:line:kansai:hankyu-senri',
    publishedKm: 13.6,
    segmentCount: 10,
  },
  {
    lineId: 'sk:line:kansai:hankyu-kobe',
    endpoints: ['sk:station:kansai:hankyu-osaka-umeda', 'sk:station:kansai:hankyu-kobe-sannomiya'],
    publishedKm: 32.3,
    segmentCount: 15,
  },
  {
    lineId: 'sk:line:kansai:hankyu-takarazuka',
    endpoints: ['sk:station:kansai:hankyu-osaka-umeda', 'sk:station:kansai:hankyu-juso'],
    publishedKm: 2.4,
    segmentCount: 2,
  },
  {
    lineId: 'sk:line:kansai:keihan-main',
    publishedKm: 49.3,
    segmentCount: 39,
  },
  {
    lineId: 'sk:line:kansai:keihan-oto',
    publishedKm: 2.3,
    segmentCount: 2,
  },
  {
    lineId: 'sk:line:kansai:keihan-nakanoshima',
    publishedKm: 3,
    segmentCount: 4,
  },
  {
    lineId: 'sk:line:kansai:keihan-keishin',
    publishedKm: 7.5,
    segmentCount: 6,
  },
  {
    lineId: 'sk:line:kansai:kintetsu-kyoto',
    publishedKm: 34.6,
    segmentCount: 25,
  },
  {
    lineId: 'sk:line:kansai:kintetsu-nara',
    publishedKm: 26.7,
    segmentCount: 18,
  },
  {
    lineId: 'sk:line:kansai:kintetsu-namba',
    publishedKm: 2,
    segmentCount: 2,
  },
  {
    lineId: 'sk:line:kansai:kintetsu-osaka',
    endpoints: ['sk:station:kansai:kintetsu-ksj-007323', 'sk:station:kansai:kintetsu-ksj-007347'],
    publishedKm: 4.1,
    segmentCount: 3,
  },
  {
    lineId: 'sk:line:kansai:hanshin-main',
    endpoints: [
      'sk:station:kansai:hanshin-osaka-umeda',
      'sk:station:kansai:hanshin-kobe-sannomiya',
    ],
    publishedKm: 31.2,
    segmentCount: 31,
  },
  {
    lineId: 'sk:line:kansai:hanshin-namba',
    publishedKm: 10.1,
    segmentCount: 10,
  },
  {
    lineId: 'sk:line:kansai:osaka-metro-midosuji',
    publishedKm: 24.5,
    segmentCount: 19,
  },
  {
    lineId: 'sk:line:kansai:osaka-metro-sakaisuji',
    segmentCount: 9,
  },
  {
    lineId: 'sk:line:kansai:osaka-metro-tanimachi',
    segmentCount: 25,
  },
  {
    lineId: 'sk:line:kansai:osaka-metro-yotsubashi',
    segmentCount: 10,
  },
  {
    lineId: 'sk:line:kansai:osaka-metro-chuo',
    publishedKm: 17.9,
    segmentCount: 13,
  },
  {
    lineId: 'sk:line:kansai:kyoto-subway-karasuma',
    publishedKm: 13.7,
    segmentCount: 14,
  },
  {
    lineId: 'sk:line:kansai:kyoto-subway-tozai',
    publishedKm: 17.5,
    segmentCount: 16,
  },
];

const knownNullSegments: readonly SkId<'segment'>[] = [
  // osaka-metro-tanimachi
  'sk:segment:kansai:osaka-metro-tanimachi-osaka-metro-ksj-006835-osaka-metro-ksj-006883',
  'sk:segment:kansai:osaka-metro-tanimachi-osaka-metro-ksj-006883-osaka-metro-ksj-006922',
  'sk:segment:kansai:osaka-metro-tanimachi-osaka-metro-ksj-006922-osaka-metro-ksj-006952',
  'sk:segment:kansai:osaka-metro-tanimachi-osaka-metro-ksj-006952-osaka-metro-ksj-007002',
  'sk:segment:kansai:osaka-metro-tanimachi-osaka-metro-ksj-007002-osaka-metro-ksj-007030',
  'sk:segment:kansai:osaka-metro-tanimachi-osaka-metro-ksj-007030-osaka-metro-ksj-007032',
  'sk:segment:kansai:osaka-metro-tanimachi-osaka-metro-tenjimbashisuji-rokuchome-osaka-metro-ksj-007032',
  'sk:segment:kansai:osaka-metro-tanimachi-osaka-metro-tenjimbashisuji-rokuchome-osaka-metro-ksj-007040',
  'sk:segment:kansai:osaka-metro-tanimachi-osaka-metro-ksj-007040-osaka-metro-higashiumeda',
  'sk:segment:kansai:osaka-metro-tanimachi-osaka-metro-higashiumeda-osaka-metro-ksj-007087',
  'sk:segment:kansai:osaka-metro-tanimachi-osaka-metro-ksj-007087-osaka-metro-ksj-007148',
  'sk:segment:kansai:osaka-metro-tanimachi-osaka-metro-ksj-007148-osaka-metro-ksj-007194',
  'sk:segment:kansai:osaka-metro-tanimachi-osaka-metro-ksj-007194-osaka-metro-ksj-007245',
  'sk:segment:kansai:osaka-metro-tanimachi-osaka-metro-ksj-007245-osaka-metro-ksj-007306',
  'sk:segment:kansai:osaka-metro-tanimachi-osaka-metro-ksj-007306-osaka-metro-ksj-007382',
  'sk:segment:kansai:osaka-metro-tanimachi-osaka-metro-ksj-007382-osaka-metro-tennoji',
  'sk:segment:kansai:osaka-metro-tanimachi-osaka-metro-tennoji-osaka-metro-ksj-007460',
  'sk:segment:kansai:osaka-metro-tanimachi-osaka-metro-ksj-007460-osaka-metro-ksj-007486',
  'sk:segment:kansai:osaka-metro-tanimachi-osaka-metro-ksj-007486-osaka-metro-ksj-007519',
  'sk:segment:kansai:osaka-metro-tanimachi-osaka-metro-ksj-007519-osaka-metro-ksj-007543',
  'sk:segment:kansai:osaka-metro-tanimachi-osaka-metro-ksj-007543-osaka-metro-ksj-007546',
  'sk:segment:kansai:osaka-metro-tanimachi-osaka-metro-ksj-007546-osaka-metro-ksj-007581',
  'sk:segment:kansai:osaka-metro-tanimachi-osaka-metro-ksj-007581-osaka-metro-ksj-007582',
  'sk:segment:kansai:osaka-metro-tanimachi-osaka-metro-ksj-007582-osaka-metro-ksj-007594',
  'sk:segment:kansai:osaka-metro-tanimachi-osaka-metro-ksj-007594-osaka-metro-ksj-007618',
  // osaka-metro-yotsubashi
  'sk:segment:kansai:osaka-metro-yotsubashi-osaka-metro-nishiumeda-osaka-metro-ksj-007143',
  'sk:segment:kansai:osaka-metro-yotsubashi-osaka-metro-ksj-007143-osaka-metro-ksj-007195',
  'sk:segment:kansai:osaka-metro-yotsubashi-osaka-metro-ksj-007195-osaka-metro-ksj-007268',
  'sk:segment:kansai:osaka-metro-yotsubashi-osaka-metro-ksj-007268-osaka-metro-namba',
  'sk:segment:kansai:osaka-metro-yotsubashi-osaka-metro-namba-osaka-metro-ksj-007395',
  'sk:segment:kansai:osaka-metro-yotsubashi-osaka-metro-ksj-007395-osaka-metro-ksj-007454',
  'sk:segment:kansai:osaka-metro-yotsubashi-osaka-metro-ksj-007454-osaka-metro-ksj-007493',
  'sk:segment:kansai:osaka-metro-yotsubashi-osaka-metro-ksj-007493-osaka-metro-ksj-007533',
  'sk:segment:kansai:osaka-metro-yotsubashi-osaka-metro-ksj-007533-osaka-metro-ksj-007544',
  'sk:segment:kansai:osaka-metro-yotsubashi-osaka-metro-ksj-007544-osaka-metro-ksj-007580',
  // osaka-metro-sakaisuji
  'sk:segment:kansai:osaka-metro-sakaisuji-osaka-metro-tenjimbashisuji-rokuchome-osaka-metro-ksj-007061',
  'sk:segment:kansai:osaka-metro-sakaisuji-osaka-metro-ksj-007061-osaka-metro-ksj-007087',
  'sk:segment:kansai:osaka-metro-sakaisuji-osaka-metro-ksj-007087-osaka-metro-ksj-007141',
  'sk:segment:kansai:osaka-metro-sakaisuji-osaka-metro-ksj-007141-osaka-metro-ksj-007190',
  'sk:segment:kansai:osaka-metro-sakaisuji-osaka-metro-ksj-007190-osaka-metro-ksj-007254',
  'sk:segment:kansai:osaka-metro-sakaisuji-osaka-metro-ksj-007254-osaka-metro-ksj-007312',
  'sk:segment:kansai:osaka-metro-sakaisuji-osaka-metro-ksj-007312-osaka-metro-ksj-007399',
  'sk:segment:kansai:osaka-metro-sakaisuji-osaka-metro-ksj-007399-osaka-metro-ksj-007430',
  'sk:segment:kansai:osaka-metro-sakaisuji-osaka-metro-ksj-007430-osaka-metro-ksj-007483',
];

const index = new TrackGraphIndex(kansaiTrackGraph);

function segmentsInCoverage({ lineId, endpoints }: Coverage): readonly TrackSegment[] {
  if (!endpoints) {
    return kansaiTrackGraph.segments.filter((segment) => segment.railLineIds.includes(lineId));
  }

  const avoidLineIds = new Set(kansaiTrackGraph.lines.map(({ id }) => id));
  avoidLineIds.delete(lineId);
  const steps = index.findShortestTrackPath(...endpoints, { avoidLineIds, allowTransfers: false });
  if (!steps) {
    throw new Error(`No coverage path for ${lineId}`);
  }
  return steps.map((step) => {
    if (step.kind !== 'track') {
      throw new Error(`Unexpected transfer on ${lineId}`);
    }
    return step.segment;
  });
}

describe('Phase 2 Kansai operating kilometres', () => {
  it('matches the exact coverage and the residual null list', () => {
    const covered = coverage.flatMap((spec) => {
      const segments = segmentsInCoverage(spec);
      expect(segments, spec.lineId).toHaveLength(spec.segmentCount);
      return segments;
    });
    expect(new Set(covered.map(({ id }) => id)).size).toBe(361);
    expect(
      covered
        .filter(({ operatingKm }) => operatingKm === null)
        .map(({ id }) => id)
        .sort(),
    ).toEqual([...knownNullSegments].sort());

    const coveredIds = new Set(covered.map((segment) => segment.id));
    const originals = new Map(generatedTrackGraph.segments.map((segment) => [segment.id, segment]));
    const sources = new Set(kansaiTrackGraph.sources.map(({ id }) => id));
    for (const segment of kansaiTrackGraph.segments) {
      const original = originals.get(segment.id);
      if (!coveredIds.has(segment.id) || knownNullSegments.includes(segment.id)) {
        expect(segment, segment.id).toBe(original);
        expect(segment.operatingKm, segment.id).toBeNull();
        continue;
      }

      expect(segment.operatingKm, segment.id).toBeGreaterThan(0);
      expect(segment.distanceNature, segment.id).toBe('manual-verified');
      expect(original, segment.id).toBeDefined();
      expect(segment.railLineIds, segment.id).toBe(original?.railLineIds);
      const originalSourceIds = original?.provenance.sourceIds ?? [];
      expect(segment.provenance.sourceIds).toEqual(expect.arrayContaining(originalSourceIds));
      const addedSourceIds = segment.provenance.sourceIds.filter(
        (id) => !originalSourceIds.includes(id),
      );
      expect(addedSourceIds.length, segment.id).toBeGreaterThan(0);
      expect(
        addedSourceIds.every((id) => sources.has(id)),
        segment.id,
      ).toBe(true);
    }
  });

  it.each(coverage.filter((spec) => spec.publishedKm !== undefined))(
    '$lineId adds up to the published endpoint distance',
    (spec) => {
      const segments = segmentsInCoverage(spec);
      let totalKm = 0;
      for (const segment of segments) {
        expect(segment.operatingKm, segment.id).not.toBeNull();
        totalKm += segment.operatingKm ?? 0;
      }
      expect(Math.abs(totalKm - (spec.publishedKm ?? 0))).toBeLessThanOrEqual(0.05);
    },
  );

  it('preserves the Haruka annotation and verifies its existing Kyoto–Shin-Osaka path', () => {
    expect(
      segmentsInCoverage({ lineId: 'sk:line:kansai:jr-west-tokaido-express', segmentCount: 0 }),
    ).toEqual([]);
    const path = segmentsInCoverage({
      lineId: 'sk:line:kansai:jr-west-kyoto',
      endpoints: ['sk:station:kansai:jr-west-kyoto', 'sk:station:kansai:jr-west-shinosaka'],
      segmentCount: 15,
    });
    expect(path).toHaveLength(15);
    expect(path.reduce((total, segment) => total + (segment.operatingKm ?? 0), 0)).toBeCloseTo(
      39,
      2,
    );
  });

  it('records each airport leg with the official operating-line source', () => {
    const segments = segmentsInCoverage({
      lineId: 'sk:line:kansai:jr-west-kansai-airport',
      segmentCount: 2,
    });
    expect(segments.map(({ operatingKm }) => operatingKm).sort()).toEqual([4.2, 6.9]);
    for (const segment of segments) {
      expect(segment.provenance.sourceIds).toContain('sk:source:jp:jr-west-airport-operating-km');
    }
  });

  it('records both Shinkansen bases and the Kyoto open-data licence', () => {
    const shinkansen = kansaiTrackGraph.segments.find(
      (segment) => segment.isShinkansen && segment.operatingKm === 39,
    );
    expect(shinkansen?.provenance.sourceIds).toEqual(
      expect.arrayContaining([
        'sk:source:jp:jr-west-kyoto-shinosaka-km',
        'sk:source:jp:jr-central-line-rules',
      ]),
    );
    expect(shinkansen?.provenance.note).toContain('Article 16');

    expect(
      kansaiTrackGraph.sources.find(({ id }) => id === 'sk:source:kyoto:kyoto-subway-operating-km'),
    ).toMatchObject({ license: 'CC BY 4.0', redistribution: 'yes', shareAlike: false });
  });
});
