import {
  type FareQuoteRequest,
  makeLocalizedNames,
  type SkId,
  type TrackGraph,
  type TrackSegment,
} from '@senkiro/contracts';
import { FareRuleGraph, TrackGraphIndex } from '@senkiro/domain-core';
import { describe, expect, it } from 'vitest';
import { calculateFareQuote, createFareEngineContext } from '../src/index.ts';
import { createKansaiJrRulePack } from '../src/packs/kansai/index.ts';
import { createKantoJrRulePack } from '../src/packs/kanto-jr/index.ts';

const west = 'sk:operator:jp:jr-west';
const central = 'sk:operator:jp:jr-central';
const kyoto = 'sk:station:kansai:jr-west-kyoto';
const shinOsaka = 'sk:station:kansai:jr-west-shinosaka';
const osaka = 'sk:station:kansai:jr-west-osaka';
const tennoji = 'sk:station:kansai:jr-west-tennoji';
const centralKyoto = 'sk:station:kansai:jr-central-kyoto';
const centralShinOsaka = 'sk:station:kansai:jr-central-shinosaka';
const detour = 'sk:station:kansai:jr-west-fixture-detour';
const yasu = 'sk:station:kansai:jr-west-ksj-005772';
const outsideElectric = 'sk:station:kansai:jr-west-fixture-outer';
const missing = 'sk:station:kansai:jr-west-fixture-missing';
const conventionalCentral = 'sk:station:kansai:jr-central-fixture-conventional';

const kyotoLine = 'sk:line:kansai:jr-west-kyoto';
const loop = 'sk:line:kansai:jr-west-loop';
const biwako = 'sk:line:kansai:jr-west-biwako';
const shinkansen = 'sk:line:kansai:jr-central-tokaido-shinkansen';
const centralConventional = 'sk:line:kansai:jr-central-fixture-conventional';

const fixtureEntity = {
  externalIds: {},
  names: makeLocalizedNames({ ja: '試験' }),
  provenance: { sourceIds: [], dataNature: 'synthetic' as const, lastVerifiedAt: null },
  validFrom: null,
  validTo: null,
};

function segment(
  key: string,
  fromStationId: SkId<'station'>,
  toStationId: SkId<'station'>,
  line: SkId<'line'>,
  operatingKm: number | null,
): TrackSegment {
  const isShinkansen = line === shinkansen;
  return {
    ...fixtureEntity,
    id: `sk:segment:kansai:${key}`,
    fromStationId,
    toStationId,
    railLineIds: [line],
    operatorId: isShinkansen || line === centralConventional ? central : west,
    geometry: [],
    operatingKm,
    distanceNature: 'synthetic',
    lineClass: isShinkansen ? 'shinkansen' : 'trunk',
    isShinkansen,
    parallelConventionalLineId: isShinkansen ? kyotoLine : null,
    fareZoneTags: [],
  };
}

const segments = [
  segment('kyoto-shin-osaka', kyoto, shinOsaka, kyotoLine, 39),
  segment('shin-osaka-osaka', shinOsaka, osaka, kyotoLine, 3.8),
  segment('loop-short', osaka, tennoji, loop, 7),
  segment('loop-detour-first', osaka, detour, loop, 6),
  segment('loop-detour-last', detour, tennoji, loop, 6),
  segment('kyoto-yasu', kyoto, yasu, biwako, 25),
  segment('yasu-outer', yasu, outsideElectric, biwako, 5),
  segment('missing-distance', yasu, missing, biwako, null),
  segment('shinkansen', centralKyoto, centralShinOsaka, shinkansen, 39),
  segment('central-conventional', centralKyoto, conventionalCentral, centralConventional, 5),
];
const stations = [
  ...new Set(segments.flatMap(({ fromStationId, toStationId }) => [fromStationId, toStationId])),
];
const lines = [...new Set(segments.flatMap(({ railLineIds }) => railLineIds))];
const dataset: TrackGraph = {
  operators: [],
  sources: [],
  complexes: [],
  segments,
  stations: stations.map((id) => ({
    ...fixtureEntity,
    id,
    operatorId:
      id === centralKyoto || id === centralShinOsaka || id === conventionalCentral ? central : west,
    railLineIds: segments.flatMap((segment) =>
      segment.fromStationId === id || segment.toStationId === id ? segment.railLineIds : [],
    ),
    stationComplexId: null,
    stationCode: null,
    coordinates: [0, 0],
    municipalityCode: null,
    wardOrCity: null,
    fareZoneTags: [],
  })),
  lines: lines.map((id) => ({
    ...fixtureEntity,
    id,
    operatorId: id === shinkansen || id === centralConventional ? central : west,
    color: '#000000',
    stationCodePrefix: null,
    lineClass: id === shinkansen ? 'shinkansen' : 'trunk',
    stationIds: stations.filter((station) =>
      segments.some(
        (segment) =>
          segment.railLineIds.includes(id) &&
          (segment.fromStationId === station || segment.toStationId === station),
      ),
    ),
    coverageStatus: 'partial',
  })),
  interchanges: [
    {
      ...fixtureEntity,
      id: 'sk:interchange:kansai:shin-osaka-transfer',
      fromStationId: centralShinOsaka,
      toStationId: shinOsaka,
      stationComplexId: 'sk:complex:kansai:shin-osaka',
      gateType: 'in_gate',
      walkingMinutes: null,
      stepFree: null,
      notes: null,
    },
  ],
};
const graph = new TrackGraphIndex(dataset);
const pack = createKansaiJrRulePack(graph);
const context = createFareEngineContext(graph, [pack]);

function quote(
  originStationId: SkId<'station'>,
  destinationStationId: SkId<'station'>,
  overrides: Partial<FareQuoteRequest> = {},
) {
  return calculateFareQuote(
    {
      originStationId,
      destinationStationId,
      ticketType: 'ordinary_paper',
      travelDate: '2026-12-05',
      ...overrides,
    },
    context,
  );
}

describe('Kansai JR fare rules on a fixture track graph', () => {
  it('uses the shorter suburban billing route without replacing the actual journey', () => {
    const actualSegmentIds = [
      'sk:segment:kansai:loop-detour-first',
      'sk:segment:kansai:loop-detour-last',
    ] as const;
    const actual = quote(osaka, tennoji, { actualSegmentIds: [...actualSegmentIds] });
    expect(actual).toMatchObject({
      status: 'OK',
      totalAmountYen: 200,
      actualPath: { totalOperatingKm: 12, segmentIds: actualSegmentIds },
      billedPath: { totalOperatingKm: 7, segmentIds: ['sk:segment:kansai:loop-short'] },
      pathsDiffer: true,
    });
    expect(actual.explanation.map(({ ruleId }) => ruleId)).toContain('jr-osaka-suburban');
  });

  it('uses the same adult base fare for stored-value IC on the conventional slice', () => {
    const actual = quote(osaka, tennoji, { ticketType: 'ic_card' });
    expect(actual).toMatchObject({ status: 'OK', totalAmountYen: 200 });
    expect(actual.explanation.map(({ ruleId }) => ruleId)).toContain('jr-icoca-standard');
  });

  it('switches from the electric area to the trunk fare beyond the published boundary', () => {
    expect(quote(kyoto, yasu)).toMatchObject({ status: 'OK', totalAmountYen: 410 });
    expect(quote(yasu, outsideElectric)).toMatchObject({
      status: 'OK',
      totalAmountYen: 190,
      breakdown: [{ notes: 'jr-main-line' }],
    });
  });

  it('uses the published specific fare symmetrically in place of the distance band', () => {
    for (const [origin, destination] of [
      [kyoto, osaka],
      [osaka, kyoto],
    ] as const) {
      expect(quote(origin, destination)).toMatchObject({
        status: 'OK',
        totalAmountYen: 580,
        breakdown: [{ notes: 'jr-specific-fare' }],
      });
    }
  });

  it('prices both JR companies on one base fare through the Shin-Osaka boundary', () => {
    expect(quote(centralKyoto, osaka, { preferShinkansen: true })).toMatchObject({
      status: 'OK',
      totalAmountYen: 580,
      breakdown: [{ operatorId: null, distanceKm: 42.8, notes: 'jr-specific-fare' }],
      explanation: expect.arrayContaining([
        expect.objectContaining({ ruleId: 'jr-west-central-through', applied: true }),
        expect.objectContaining({ ruleId: 'jr-tokaido-equivalence', applied: true }),
      ]),
    });
  });

  it('picks the Kansai JR Central rules with both regional packs registered', () => {
    const kanto = createKantoJrRulePack({
      trackGraph: graph,
      fareRuleGraph: new FareRuleGraph(graph),
    });
    const actual = calculateFareQuote(
      {
        originStationId: centralKyoto,
        destinationStationId: centralShinOsaka,
        ticketType: 'ordinary_paper',
        travelDate: '2026-12-05',
      },
      createFareEngineContext(graph, [kanto, pack]),
    );
    expect(actual).toMatchObject({ status: 'OK', totalAmountYen: 580 });
  });

  it('rejects Shinkansen IC, JR Central conventional, and missing operating distance', () => {
    for (const result of [
      quote(centralKyoto, centralShinOsaka, { ticketType: 'ic_card' }),
      quote(centralKyoto, conventionalCentral),
    ]) {
      expect(result).toMatchObject({ status: 'UNSUPPORTED', totalAmountYen: null, breakdown: [] });
    }
    expect(quote(yasu, missing)).toMatchObject({
      status: 'MISSING_DATA',
      totalAmountYen: null,
      breakdown: [],
    });
    expect(quote(kyoto, shinOsaka, { requireStopover: true })).toMatchObject({
      status: 'NOT_APPLICABLE',
      totalAmountYen: null,
      breakdown: [],
    });
  });

  it('selects the active rule version by travel day', () => {
    expect(quote(kyoto, shinOsaka, { travelDate: '2025-03-31' }).status).toBe('STALE_RULE');
    expect(quote(kyoto, shinOsaka, { travelDate: '2026-03-13' }).ruleVersionUsed).toBe(
      'jr-kansai-2025-04-01',
    );
    expect(quote(kyoto, shinOsaka, { travelDate: '2026-03-14' }).ruleVersionUsed).toBe(
      'jr-kansai-2026-03-14',
    );
  });
});
