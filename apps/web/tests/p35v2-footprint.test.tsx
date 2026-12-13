// @vitest-environment jsdom
/**
 * P3.5-W4-S5 full-screen footprint: layered completion (country → region → prefecture),
 * the jump frames, and the panel (line lighting only, figures only where data exists).
 */
import type { JourneySnapshot, SkId, TrackGraph, TrackSegment } from '@senkiro/contracts';
import { kansaiTrackGraph } from '@senkiro/data-kansai';
import { kantoTrackGraph } from '@senkiro/data-kansai/kanto-preview';
import {
  kansaiStationMunicipalityCodes,
  unresolvedKansaiStationMunicipalities,
} from '@senkiro/data-kansai/municipalities';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { FOOTPRINT_MESSAGES } from '../src/features/atlas/journey/footprint-messages.ts';
import {
  childScopes,
  computeFootprintCompletion,
  FOOTPRINT_SCOPES,
  footprintJumpBounds,
  type getFootprintScope,
  lineGeometryBounds,
  makeStationPrefectureResolver,
  segmentsOnDate,
} from '../src/features/atlas/journey/footprint-scopes.ts';

vi.mock('../src/features/atlas/journey/FootprintMapView.tsx', () => ({
  default: ({
    camera,
    collectedPrefectureCodes,
    onSelectArea,
  }: {
    camera: { key: number; bounds: unknown };
    collectedPrefectureCodes: readonly string[];
    onSelectArea: (code: string | null) => void;
  }) => (
    <div
      data-mock-footprint-map={camera.key}
      data-bounds={JSON.stringify(camera.bounds)}
      data-collected={collectedPrefectureCodes.join(',')}
    >
      <button type="button" onClick={() => onSelectArea('01')}>
        mock-click-hokkaido
      </button>
      <button type="button" onClick={() => onSelectArea('13')}>
        mock-click-tokyo
      </button>
    </div>
  ),
}));
vi.mock('@tanstack/react-router', () => ({
  Link: ({ children, ...props }: { children: ReactNode; [key: string]: unknown }) => {
    const { search: _search, to: _to, ...rest } = props;
    return (
      <a href="/" {...(rest as object)}>
        {children}
      </a>
    );
  },
}));

const DATE = '2026-12-12';
const resolveKansai = makeStationPrefectureResolver(
  kansaiStationMunicipalityCodes,
  unresolvedKansaiStationMunicipalities,
);

function seg(
  id: string,
  from: string,
  to: string,
  operatingKm: number | null,
  line = 'sk:line:t:a',
): TrackSegment {
  return {
    id: id as SkId<'segment'>,
    fromStationId: from as SkId<'station'>,
    toStationId: to as SkId<'station'>,
    railLineIds: [line as SkId<'line'>],
    operatingKm,
    geometry: [
      [135, 34.5],
      [135.1, 34.6],
    ],
    validFrom: null,
    validTo: null,
  } as unknown as TrackSegment;
}

function graphOf(segments: TrackSegment[]): TrackGraph {
  return { ...kansaiTrackGraph, segments };
}

describe('P3.5-W4-S5 layered completion', () => {
  it('counts a prefecture through its stations, both sides of a border, and no figures without data', () => {
    const prefOf: Record<string, string | null> = { a: '27', b: '27', c: '26', d: null, e: null };
    const kansai = graphOf([
      seg('s1', 'a', 'b', 2),
      seg('s2', 'b', 'c', 3),
      seg('s3', 'c', 'd', null),
      seg('s4', 'd', 'e', 5),
    ]);
    const kanto = graphOf([seg('k1', 'x', 'y', 4), seg('k2', 'y', 'z', 6)]);
    const lit = new Set(['s1', 's2', 'k2'] as unknown as SkId<'segment'>[]);
    const result = computeFootprintCompletion(
      [
        {
          region: 'kansai',
          graph: kansai,
          stationPrefecture: (id) => prefOf[id] ?? null,
        },
        { region: 'kanto', graph: kanto },
      ],
      lit,
      DATE,
    );
    const at = (id: Parameters<typeof getFootprintScope>[0]) => result.byScope.get(id);

    expect(at('pref-27')?.coverage).toMatchObject({
      totalSegments: 2,
      riddenSegments: 2,
      knownTotalKm: 5,
      knownRiddenKm: 5,
    });
    // s2 crosses Osaka/Kyoto: counted in both; s3 counts in Kyoto through its one known station.
    expect(at('pref-26')?.coverage).toMatchObject({
      totalSegments: 2,
      riddenSegments: 1,
      knownTotalKm: 3,
      unknownKmSegments: 1,
    });
    // s4 has no prefecture at either end: region total only.
    expect(at('kinki')?.unassignedSegments).toBe(1);
    expect(at('kinki')?.coverage).toMatchObject({ totalSegments: 4, riddenSegments: 2 });
    // A Kansai prefecture without catalogued segments has data but no rides.
    expect(at('pref-30')?.coverage).toBeNull();
    expect(at('kanto')?.coverage).toMatchObject({
      totalSegments: 2,
      riddenSegments: 1,
      knownRiddenKm: 6,
    });
    for (const pref of childScopes('kanto')) {
      expect(at(pref.id)?.coverage).toBeNull();
    }
    expect(at('japan')?.coverage).toMatchObject({
      totalSegments: 6,
      riddenSegments: 3,
      knownTotalKm: 20,
      knownRiddenKm: 11,
    });
    expect(result.regionsWithData).toEqual(['kansai', 'kanto']);
  });

  it('adds the published Kansai and Kanto catalogues into the country total', () => {
    const lit = new Set(kansaiTrackGraph.segments.slice(0, 25).map(({ id }) => id));
    const result = computeFootprintCompletion(
      [
        { region: 'kansai', graph: kansaiTrackGraph, stationPrefecture: resolveKansai },
        { region: 'kanto', graph: kantoTrackGraph },
      ],
      lit,
      DATE,
    );
    const kansai = result.byScope.get('kinki')?.coverage;
    const kanto = result.byScope.get('kanto')?.coverage;
    const japan = result.byScope.get('japan')?.coverage;
    expect(kansai && kanto && japan).toBeTruthy();
    if (!kansai || !kanto || !japan) {
      return;
    }
    expect(kansai.totalSegments).toBe(segmentsOnDate(kansaiTrackGraph.segments, DATE).length);
    expect(japan.totalSegments).toBe(kansai.totalSegments + kanto.totalSegments);
    expect(japan.riddenSegments).toBe(kansai.riddenSegments);
    expect(japan.knownTotalKm).toBeCloseTo(kansai.knownTotalKm + kanto.knownTotalKm, 6);
    expect(kanto.riddenSegments).toBe(0);
    // Every Kansai prefecture with stations has figures; prefecture totals cover the region.
    const prefTotals = childScopes('kinki').map(
      ({ id }) => result.byScope.get(id)?.coverage?.totalSegments ?? 0,
    );
    expect(prefTotals.every((total) => total > 0)).toBe(true);
    const unassigned = result.byScope.get('kinki')?.unassignedSegments ?? 0;
    expect(prefTotals.reduce((sum, total) => sum + total, 0) + unassigned).toBeGreaterThanOrEqual(
      kansai.totalSegments,
    );
  });

  it('gives an ambiguous station the prefecture its candidates share, else null', () => {
    const resolve = makeStationPrefectureResolver(
      new Map([
        ['sk:station:t:known' as SkId<'station'>, '27100'],
        ['sk:station:t:same' as SkId<'station'>, null],
        ['sk:station:t:split' as SkId<'station'>, null],
      ]),
      [
        { stationId: 'sk:station:t:same' as SkId<'station'>, candidateCodes: ['28214', '28217'] },
        { stationId: 'sk:station:t:split' as SkId<'station'>, candidateCodes: ['27205', '26100'] },
      ],
    );
    expect(resolve('sk:station:t:known' as SkId<'station'>)).toBe('27');
    expect(resolve('sk:station:t:same' as SkId<'station'>)).toBe('28');
    expect(resolve('sk:station:t:split' as SkId<'station'>)).toBeNull();
    expect(resolve('sk:station:t:missing' as SkId<'station'>)).toBeNull();
  });
});

describe('P3.5-W4-S5 jump frames', () => {
  const inside = (
    inner: [[number, number], [number, number]],
    outer: [[number, number], [number, number]],
  ) =>
    inner[0][0] >= outer[0][0] &&
    inner[0][1] >= outer[0][1] &&
    inner[1][0] <= outer[1][0] &&
    inner[1][1] <= outer[1][1];

  it('nests every prefecture frame in its region and every region in Japan', () => {
    for (const region of childScopes('japan')) {
      expect(inside(footprintJumpBounds(region.id), footprintJumpBounds('japan'))).toBe(true);
      for (const pref of childScopes(region.id)) {
        expect(inside(footprintJumpBounds(pref.id), footprintJumpBounds(region.id))).toBe(true);
      }
    }
    expect(FOOTPRINT_SCOPES.filter((item) => item.level === 'prefecture')).toHaveLength(47);
  });

  it('frames nearly all of each Kansai prefecture’s catalogued stations', () => {
    for (const pref of childScopes('kinki')) {
      const [[west, south], [east, north]] = footprintJumpBounds(pref.id);
      const stations = kansaiTrackGraph.stations.filter(
        ({ id }) => resolveKansai(id) === pref.prefectureCode,
      );
      expect(stations.length).toBeGreaterThan(0);
      const framed = stations.filter(
        ({ coordinates: [lon, lat] }) => lon >= west && lon <= east && lat >= south && lat <= north,
      );
      expect(framed.length / stations.length).toBeGreaterThanOrEqual(0.95);
    }
  });

  it('frames the Kanto preview track and the whole Kansai catalogue in their regions', () => {
    const frameHas = (id: 'kinki' | 'kanto', graph: TrackGraph) => {
      const [[west, south], [east, north]] = footprintJumpBounds(id);
      return graph.stations.every(
        ({ coordinates: [lon, lat] }) => lon >= west && lon <= east && lat >= south && lat <= north,
      );
    };
    expect(frameHas('kinki', kansaiTrackGraph)).toBe(true);
    expect(frameHas('kanto', kantoTrackGraph)).toBe(true);
  });

  it('frames a line by its own geometry', () => {
    const line = 'sk:line:kansai:osaka-metro-midosuji' as SkId<'line'>;
    const bounds = lineGeometryBounds(kansaiTrackGraph.segments, line);
    expect(bounds).not.toBeNull();
    if (bounds) {
      expect(inside(bounds, footprintJumpBounds('pref-27'))).toBe(true);
    }
    expect(lineGeometryBounds(kansaiTrackGraph.segments, 'sk:line:none' as SkId<'line'>)).toBe(
      null,
    );
  });
});

function snapshotWith(segmentIds: readonly SkId<'segment'>[]): JourneySnapshot {
  return {
    query: {
      region: 'kansai',
      trackVersion: 't',
      municipalityVersion: 'm',
      catalogDate: DATE,
    },
    timeline: [],
    coverage: {
      totalSegments: 0,
      riddenSegments: 0,
      knownTotalKm: 0,
      knownRiddenKm: 0,
      unknownKmSegments: 0,
      knownKmRatio: null,
    },
    counts: {
      riddenSegments: 0,
      visitedStations: 0,
      municipalities: 0,
      prefectures: 0,
      vehicleSeries: 0,
    },
    highlights: {
      segmentIds,
      stationIds: [],
      municipalityCodes: [],
      prefectureCodes: [],
      vehicleSeriesIds: [],
    },
  } as unknown as JourneySnapshot;
}

describe('P3.5-W4-S5 full-screen panel', () => {
  it('lights by line only, jumps between areas and shows figures only where data exists', async () => {
    const { FootprintAtlas } = await import('../src/features/atlas/journey/FootprintAtlas.tsx');
    const lit = kansaiTrackGraph.segments
      .filter(({ railLineIds }) =>
        railLineIds.includes('sk:line:kansai:osaka-metro-midosuji' as SkId<'line'>),
      )
      .slice(0, 3)
      .map(({ id }) => id);
    const onLineChange = vi.fn();
    const m = FOOTPRINT_MESSAGES['zh-CN'];
    const { container } = render(
      <FootprintAtlas
        trackGraph={kansaiTrackGraph}
        snapshot={snapshotWith(lit)}
        lang="zh-CN"
        theme="light"
        onLineChange={onLineChange}
        onRecord={() => undefined}
        loadKantoGraph={async () => kantoTrackGraph}
      />,
    );
    expect(container.querySelector('[data-footprint-fullscreen]')).not.toBeNull();
    // Only line lighting remains: no operator or municipality mode.
    expect(screen.queryByRole('button', { name: '按公司点亮' })).toBeNull();
    expect(screen.queryByRole('button', { name: '市区町村边界' })).toBeNull();
    await waitFor(() =>
      expect(
        container.querySelector('[data-footprint-scope="kanto"] [data-footprint-figures=""]'),
      ).not.toBeNull(),
    );
    // Kanto stations now resolve to prefectures (N03-2026): Tokyo shows figures, unlit.
    const tokyo = container.querySelector('[data-footprint-scope="pref-13"]') as HTMLElement;
    expect(tokyo.textContent).toContain(`${m.segments} 0 /`);
    const kanagawa = container.querySelector('[data-footprint-scope="pref-14"]') as HTMLElement;
    expect(kanagawa.textContent).toContain(`${m.segments} 0 /`);
    // Gunma has no station in the Kanto preview catalogue: still no figures.
    const gunma = container.querySelector('[data-footprint-scope="pref-10"]') as HTMLElement;
    expect(within(gunma).getByText(m.notCollected)).toBeInTheDocument();
    const osaka = container.querySelector('[data-footprint-scope="pref-27"]') as HTMLElement;
    expect(osaka.textContent).toContain(`${m.segments} 3 /`);
    expect(container.querySelectorAll('[data-segment-id][data-lit="true"]')).toHaveLength(3);

    const map = () => container.querySelector('[data-mock-footprint-map]') as HTMLElement;
    const before = Number(map().dataset.mockFootprintMap);
    fireEvent.click(screen.getByRole('button', { name: '关东' }));
    expect(Number(map().dataset.mockFootprintMap)).toBe(before + 1);
    expect(JSON.parse(map().dataset.bounds ?? '')).toEqual(footprintJumpBounds('kanto'));
    expect(screen.getByRole('button', { name: '关东' })).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(osaka);
    expect(JSON.parse(map().dataset.bounds ?? '')).toEqual(footprintJumpBounds('pref-27'));
    expect(osaka).toHaveAttribute('aria-pressed', 'true');

    fireEvent.change(screen.getByRole('combobox', { name: '按线路点亮' }), {
      target: { value: 'sk:line:kansai:osaka-metro-midosuji' },
    });
    expect(onLineChange).toHaveBeenCalledWith('sk:line:kansai:osaka-metro-midosuji');
    expect(container.querySelector('[data-atlas-seg-ratio]')?.textContent).toMatch(/3 \/ \d+/);

    // Evidence floats over the map and closes again.
    fireEvent.click(container.querySelector('[data-segment-id][data-lit="true"]') as HTMLElement);
    expect(
      container.querySelector('[data-footprint-evidence] [data-segment-evidence]'),
    ).not.toBeNull();
    fireEvent.click(screen.getByRole('button', { name: m.closeEvidence }));
    expect(container.querySelector('[data-footprint-evidence]')).toBeNull();
  });

  it('greys out the six regions without station data and explains “not collected” on the map', async () => {
    const { FootprintAtlas } = await import('../src/features/atlas/journey/FootprintAtlas.tsx');
    const m = FOOTPRINT_MESSAGES['zh-CN'];
    const { container } = render(
      <FootprintAtlas
        trackGraph={kansaiTrackGraph}
        snapshot={snapshotWith([])}
        lang="zh-CN"
        theme="dark"
        loadKantoGraph={async () => kantoTrackGraph}
      />,
    );
    // All Japan plus the eight regions are jump targets.
    const jumps = [...container.querySelectorAll('[data-footprint-jump]')].map(
      (item) => (item as HTMLElement).dataset.footprintJump,
    );
    expect(jumps).toEqual([
      'japan',
      'hokkaido',
      'tohoku',
      'kanto',
      'chubu',
      'kinki',
      'chugoku',
      'shikoku',
      'kyushu',
    ]);
    expect(screen.getByRole('button', { name: '近畿（关西）' })).toBeInTheDocument();
    await waitFor(() =>
      expect(
        (container.querySelector('[data-mock-footprint-map]') as HTMLElement).dataset.collected,
      ).toBe(
        [...childScopes('kanto'), ...childScopes('kinki')]
          .map((item) => item.prefectureCode)
          .sort()
          .join(','),
      ),
    );
    // Regions without data: no figures, every prefecture still a jump target.
    for (const region of ['hokkaido', 'tohoku', 'chubu', 'chugoku', 'shikoku', 'kyushu'] as const) {
      const row = container.querySelector(`[data-footprint-scope="${region}"]`) as HTMLElement;
      expect(within(row).getByText(m.notCollected)).toBeInTheDocument();
      for (const pref of childScopes(region)) {
        const chip = container.querySelector(`[data-footprint-scope="${pref.id}"]`) as HTMLElement;
        expect(chip.dataset.footprintFigures).toBe('none');
      }
    }
    expect(container.querySelectorAll('[data-footprint-scope^="pref-"]')).toHaveLength(47);

    // Clicking a grey prefecture explains it is not collected.
    fireEvent.click(screen.getByRole('button', { name: 'mock-click-hokkaido' }));
    const card = container.querySelector('[data-footprint-area="01"]') as HTMLElement;
    expect(card.dataset.collected).toBe('false');
    expect(within(card).getByText(m.areaNotCollected)).toBeInTheDocument();
    fireEvent.click(within(card).getByRole('button', { name: m.jumpHere }));
    const map = container.querySelector('[data-mock-footprint-map]') as HTMLElement;
    expect(JSON.parse(map.dataset.bounds ?? '')).toEqual(footprintJumpBounds('pref-01'));
    // A Kanto prefecture now has per-prefecture figures from the N03-2026 station table.
    fireEvent.click(screen.getByRole('button', { name: 'mock-click-tokyo' }));
    const tokyo = container.querySelector('[data-footprint-area="13"]') as HTMLElement;
    expect(tokyo.dataset.collected).toBe('true');
    expect(within(tokyo).queryByText(m.areaNoPrefectureData)).toBeNull();
    expect(tokyo.textContent).toContain(`${m.segments} 0 /`);
    // Both national sources are credited in the panel.
    const sources = container.querySelector('[data-footprint-sources]') as HTMLElement;
    expect(sources.textContent).toContain('国土数値情報（鉄道データ）');
    expect(sources.textContent).toContain('国土数値情報（行政区域データ）');
  });
});
