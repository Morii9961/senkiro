import {
  COMMEMORATIVE_WATERMARK,
  type CommemorativeTicket,
  ContractViolationError,
  type JourneyPosterInput,
  type JourneySnapshot,
  makeLocalizedNames,
  type Provenance,
} from '@senkiro/contracts';
import { describe, expect, it } from 'vitest';
import {
  inspectRenderedSvgSafety,
  POSTER_SPEC,
  renderPosterSvg,
  renderPosterWithFaceSvg,
  styledFaceCanvas,
} from '../src/index.ts';

const PROVENANCE: Provenance = {
  sourceIds: ['sk:source:kansai:osaka-metro-ja'],
  dataNature: 'official',
  lastVerifiedAt: '2026-12-03',
};

function makeSnapshot(overrides: Partial<JourneySnapshot> = {}): JourneySnapshot {
  const rideId = 'sk:ride:kansai:metro-ride-1' as const;
  return {
    query: {
      region: 'kansai',
      trackVersion: 'kansai-2026-12-03',
      municipalityVersion: 'estat-a002005212020-v1',
      catalogDate: '2026-12-03',
    },
    timeline: [
      {
        ride: {
          id: rideId,
          externalIds: {},
          names: makeLocalizedNames({ ja: '天神橋筋六丁目 → なんば' }),
          provenance: PROVENANCE,
          validFrom: '2026-12-03',
          validTo: null,
          travelDate: '2026-12-03',
          originStationId: 'sk:station:kansai:osaka-metro-tenjimbashisuji-rokuchome',
          destinationStationId: 'sk:station:kansai:osaka-metro-namba',
          segmentIds: ['sk:segment:kansai:metro-s1', 'sk:segment:kansai:metro-s2'],
          lineId: 'sk:line:kansai:osaka-metro-sakaisuji',
          vehicleSeriesId: null,
          trainNumber: null,
          farePaidYen: 240,
          notes: null,
          createdAt: '2026-12-03T10:00:00Z',
          updatedAt: '2026-12-03T10:00:00Z',
        },
        segments: [
          {
            rideId,
            segmentId: 'sk:segment:kansai:metro-s1',
            direction: 'forward',
            operatingKm: 2.1,
          },
          {
            rideId,
            segmentId: 'sk:segment:kansai:metro-s2',
            direction: 'forward',
            operatingKm: null,
          },
        ],
        visits: [
          {
            rideId,
            stationId: 'sk:station:kansai:osaka-metro-tenjimbashisuji-rokuchome',
            visitKind: 'boarded',
          },
          {
            rideId,
            stationId: 'sk:station:kansai:osaka-metro-ksj-007001',
            visitKind: 'passed_through',
          },
          {
            rideId,
            stationId: 'sk:station:kansai:osaka-metro-namba',
            visitKind: 'alighted',
          },
        ],
      },
    ],
    coverage: {
      totalSegments: 10,
      riddenSegments: 2,
      segmentRatio: 0.2,
      isComplete: false,
      knownTotalKm: 12.0,
      knownRiddenKm: 2.1,
      unknownKmSegments: 44,
      knownKmRatio: 0.175,
    },
    counts: {
      riddenSegments: 2,
      visitedStations: 2,
      municipalities: 2,
      prefectures: 1,
      vehicleSeries: 0,
    },
    highlights: {
      segmentIds: ['sk:segment:kansai:metro-s1', 'sk:segment:kansai:metro-s2'],
      stationIds: [
        'sk:station:kansai:osaka-metro-tenjimbashisuji-rokuchome',
        'sk:station:kansai:osaka-metro-namba',
      ],
      municipalityCodes: ['27127', '27128'],
      prefectureCodes: ['27'],
      vehicleSeriesIds: [],
    },
    ...overrides,
  };
}

function makeTicket(rideId: `sk:ride:${string}:${string}` | null): CommemorativeTicket {
  return {
    id: 'sk:ticket:kansai:poster-1',
    externalIds: {},
    names: makeLocalizedNames({ ja: '天神橋筋六丁目（地下鉄） → なんば（Osaka Metro）' }),
    provenance: PROVENANCE,
    validFrom: '2026-12-03',
    validTo: null,
    rideId,
    templateId: 'kansai-maroon',
    displayOrigin: makeLocalizedNames({
      ja: '天神橋筋六丁目（地下鉄）',
      en: 'Tenjimbashisuji 6-chome (Metro)',
      zh: '天神桥筋六丁目（地铁）',
    }),
    displayDestination: makeLocalizedNames({
      ja: 'なんば（Osaka Metro）',
      en: 'Namba (Osaka Metro)',
      zh: '难波（大阪地铁）',
    }),
    travelDate: '2026-12-03',
    seatClassLabel: null,
    fareProductKind: null,
    face: null,
    partSet: null,
    nonValidWatermark: COMMEMORATIVE_WATERMARK,
    allowsBarcode: false,
  };
}

describe('HD journey poster renderer', () => {
  it('renders eligible ride illumination, unknown-km disclosure, and permanent watermark', () => {
    const input: JourneyPosterInput = {
      ticket: makeTicket('sk:ride:kansai:metro-ride-1') as CommemorativeTicket & {
        rideId: `sk:ride:${string}:${string}`;
      },
      snapshot: makeSnapshot(),
    };
    const rendered = renderPosterSvg(input, { locale: 'zh-CN', theme: 'light' });
    expect(rendered.width).toBe(POSTER_SPEC.width);
    expect(rendered.height).toBe(POSTER_SPEC.height);
    expect(rendered.watermark).toBe(COMMEMORATIVE_WATERMARK);
    expect(rendered.svg).toContain('未披露营业里程的 44 个区段不计入公里分母');
    expect(rendered.svg).toContain('2 / 10 (20.0%)');

    const safety = inspectRenderedSvgSafety(rendered.svg);
    expect(safety.ok).toBe(true);
    expect(safety.forbiddenMatches).toEqual([]);
  });

  it('honestly displays zero-denominator message when knownKmRatio is null', () => {
    const input: JourneyPosterInput = {
      ticket: makeTicket('sk:ride:kansai:metro-ride-1') as CommemorativeTicket & {
        rideId: `sk:ride:${string}:${string}`;
      },
      snapshot: makeSnapshot({
        coverage: {
          totalSegments: 5,
          riddenSegments: 1,
          segmentRatio: 0.2,
          isComplete: false,
          knownTotalKm: 0,
          knownRiddenKm: 0,
          unknownKmSegments: 5,
          knownKmRatio: null,
        },
      }),
    };
    const rendered = renderPosterSvg(input, { locale: 'ja', theme: 'dark' });
    expect(rendered.svg).toContain('既知の営業キロなし');
  });

  it('rejects detached tickets, missing rides, and synthetic rides', () => {
    expect(() =>
      renderPosterSvg({ ticket: makeTicket(null), snapshot: makeSnapshot() }, { locale: 'en' }),
    ).toThrow(ContractViolationError);

    expect(() =>
      renderPosterSvg(
        { ticket: makeTicket('sk:ride:kansai:not-in-snapshot'), snapshot: makeSnapshot() },
        { locale: 'en' },
      ),
    ).toThrow(ContractViolationError);

    const syntheticSnapshot = makeSnapshot();
    const first = syntheticSnapshot.timeline[0];
    if (!first) {
      throw new Error('Expected timeline fixture');
    }
    const syntheticTimeline = [
      {
        ...first,
        ride: {
          ...first.ride,
          provenance: { ...first.ride.provenance, dataNature: 'synthetic' as const },
        },
      },
    ];
    expect(() =>
      renderPosterSvg(
        {
          ticket: makeTicket('sk:ride:kansai:metro-ride-1'),
          snapshot: { ...syntheticSnapshot, timeline: syntheticTimeline },
        },
        { locale: 'en' },
      ),
    ).toThrow(ContractViolationError);
  });
});

describe('P3.5-W4-S6 · poster with a styled face', () => {
  it('scales Mars stock into the ticket slot and keeps the original slot for A-type stock', () => {
    const missing = { value: null, status: 'missing', sourceRef: null } as const;
    const face = {
      kind: 'jr-ltd-exp-reserved',
      issuerLabel: {
        value: 'JR東海',
        status: 'ride-confirmed',
        sourceRef: 'sk:operator:jp:jr-central',
      },
      trainName: missing,
      departureTime: { value: '09:15', status: 'ride-confirmed', sourceRef: 'traveller-input' },
      arrivalTime: missing,
      car: missing,
      seat: missing,
      amountYen: missing,
      styleId: 'jr-central',
    } as const;
    const ticket = {
      ...makeTicket('sk:ride:kansai:metro-ride-1'),
      fareProductKind: 'jr-ltd-exp-reserved',
      face,
    } as CommemorativeTicket & { rideId: `sk:ride:${string}:${string}` };
    const rendered = renderPosterWithFaceSvg({ ticket, snapshot: makeSnapshot() }, face, {
      locale: 'ja',
      theme: 'dark',
    });
    expect(rendered.height).toBe(POSTER_SPEC.height);
    expect(rendered.svg).toContain('data-face-style="jr-central"');
    expect(inspectRenderedSvgSafety(rendered.svg).ok).toBe(true);
    const match = /<g transform="translate\(([\d.]+), 128\) scale\(([\d.]+)\)">/.exec(rendered.svg);
    expect(match).not.toBeNull();
    const scale = Number(match?.[2]);
    const mars = styledFaceCanvas('jr-ltd-exp-reserved');
    expect(mars.height * scale).toBeLessThanOrEqual(580.001);
    expect(Number(match?.[1])).toBeGreaterThan(POSTER_SPEC.marginX);

    const legacy = renderPosterSvg(
      {
        ticket: makeTicket('sk:ride:kansai:metro-ride-1') as typeof ticket,
        snapshot: makeSnapshot(),
      },
      { locale: 'ja' },
    );
    expect(legacy.svg).toContain(`translate(${POSTER_SPEC.marginX.toFixed(2)}, 128)`);
  });
});
