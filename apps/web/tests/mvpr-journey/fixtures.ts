import { makeLocalizedNames, type SkId } from '@senkiro/contracts';
import { kansaiTrackGraph } from '@senkiro/data-kansai';
import type { JourneyVehicleSummary } from '../../src/features/journey/JourneyTimeline.tsx';
import {
  baselineRideEntry,
  type RideEntryDependencies,
  type RideEntryProduct,
} from '../../src/features/journey/ride-entry-data.ts';
import {
  findLinePaths,
  type RideEntryService,
} from '../../src/features/journey/ride-entry-paths.ts';

export const airportLine = 'sk:line:kansai:jr-west-kansai-airport' as const;
export const airport = 'sk:station:kansai:jr-west-ksj-007958' as const;
export const hineno = 'sk:station:kansai:jr-west-ksj-008072' as const;
export const rinku = 'sk:station:kansai:jr-west-ksj-007996';
export const fixtureDate = '2026-12-04';
export const loopLine = 'sk:line:kansai:jr-west-loop';
const loop = kansaiTrackGraph.lines.find(({ id }) => id === loopLine);
const loopSegments = kansaiTrackGraph.segments.filter(({ railLineIds }) =>
  railLineIds.includes(loopLine),
);
if (!loop?.stationIds[0] || !loop.stationIds[5]) {
  throw new Error('Osaka Loop fixture endpoints missing');
}
export const loopOrigin = loop.stationIds[0];
export const loopDestination = loop.stationIds[5];
const loopPath = findLinePaths(loopSegments, loopOrigin, loopDestination, null)[0];
if (!loopPath) {
  throw new Error('Osaka Loop fixture path missing');
}

export const series223 = 'sk:vehicle:jp:jr-west-223';
export const series225 = 'sk:vehicle:jp:jr-west-225';
export const series281 = 'sk:vehicle:jp:jr-west-281';
export const series235 = 'sk:vehicle:jp:jr-east-e235-0';
const tripServices = ['fixture-outbound', 'fixture-return'] as const;
export const fixtureVehicles: readonly JourneyVehicleSummary[] = [
  {
    id: series223,
    seriesCode: '223',
    names: makeLocalizedNames({ ja: '223系', en: '223 Series', zh: '223系' }),
  },
  {
    id: series225,
    seriesCode: '225',
    names: makeLocalizedNames({ ja: '225系', en: '225 Series', zh: '225系' }),
  },
  {
    id: series281,
    seriesCode: '281',
    names: makeLocalizedNames({ ja: '281系', en: '281 Series', zh: '281系' }),
  },
  {
    id: series235,
    seriesCode: 'E235',
    names: makeLocalizedNames({ ja: 'E235系', en: 'E235 Series', zh: 'E235系' }),
  },
];
const names = (zh: string, ja: string, en: string) => makeLocalizedNames({ zh, ja, en });
const reserved: RideEntryProduct = {
  id: 'fixture-reserved',
  names: names('指定席及特急券', '指定席・特急券', 'Reserved seat and express supplement'),
  surcharges: ['limited_express_reserved'],
};
const green: RideEntryProduct = {
  id: 'fixture-green',
  names: names('绿色车厢', 'グリーン車', 'Green Car'),
  surcharges: ['green_car'],
};
const services: RideEntryService[] = tripServices.map((id, index) => {
  const stationIds = index === 0 ? loopPath.stationIds : [...loopPath.stationIds].reverse();
  const segmentIds = index === 0 ? loopPath.segmentIds : [...loopPath.segmentIds].reverse();
  return {
    id,
    names:
      index === 0
        ? names('样例列车 A', 'サンプル列車 A', 'Fixture service A')
        : names('样例列车 B', 'サンプル列車 B', 'Fixture service B'),
    lineIds: [loopLine],
    patterns: [
      {
        stationIds,
        stopStationIds: stationIds,
        segmentIds,
        validFrom: fixtureDate,
        validTo: '2026-12-05',
        routeServiceId: null,
        sourceRefs: ['W1 同波验收样例 · 服务'],
      },
    ],
  };
});

export const fixtureDependencies: RideEntryDependencies = {
  stationSearchTerms: baselineRideEntry.stationSearchTerms ?? {},
  services: [...baselineRideEntry.services, ...services],
  products: ({ serviceKey }) =>
    serviceKey === tripServices[0] ? [reserved] : serviceKey === tripServices[1] ? [green] : [],
  quote: async ({ serviceKey, product }) => {
    if (!product) {
      return null;
    }
    const complete = serviceKey === tripServices[0];
    return {
      status: complete ? 'verified' : 'partial',
      amountYen: complete ? 760 : null,
      components: [
        { id: 'base', names: names('基础运价', '普通運賃', 'Base fare'), amountYen: 360 },
        { id: product.id, names: product.names, amountYen: complete ? 400 : null },
      ],
      sourceRefs: ['W1 同波验收样例 · Route 报价，金额仅供测试'],
    };
  },
  vehicleCandidates: (context) => {
    const byService: Partial<Record<string, SkId<'vehicle'>>> = {
      [tripServices[0]]: series223,
      [tripServices[1]]: series281,
    };
    const id = byService[context.serviceKey ?? ''];
    return id
      ? [{ id, sourceRefs: ['W1 同波验收样例 · Vehicles 候选'] }]
      : (baselineRideEntry.vehicleCandidates?.(context) ?? []);
  },
};
