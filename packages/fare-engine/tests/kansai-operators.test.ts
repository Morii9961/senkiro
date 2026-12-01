import type { FareQuoteRequest, SkId } from '@senkiro/contracts';
import { TrackGraphIndex } from '@senkiro/domain-core';
import { describe, expect, it } from 'vitest';
import { kansaiTrackGraph } from '../../data-kansai/src/kansai/index.ts';
import { calculateFareQuote, createFareEngineContext } from '../src/index.ts';
import { createKansaiFarePacks, kansaiFareSources } from '../src/packs/kansai/index.ts';

const graph = new TrackGraphIndex(kansaiTrackGraph);
const packs = createKansaiFarePacks(graph);
const context = createFareEngineContext(graph, packs);
const station = (slug: string): SkId<'station'> => `sk:station:kansai:${slug}`;

function quote(from: string, to: string, options: Partial<FareQuoteRequest> = {}) {
  return calculateFareQuote(
    {
      originStationId: station(from),
      destinationStationId: station(to),
      travelDate: '2026-12-05',
      ticketType: 'ordinary_paper',
      ...options,
    },
    context,
  );
}

describe('Kansai private and municipal tariffs', () => {
  it.each([
    ['hankyu-osaka-umeda', 'hankyu-kyoto-kawaramachi', 410],
    ['keihan-yodoyabashi', 'keihan-sanjo', 490],
    ['hanshin-osaka-namba', 'hanshin-ksj-007187', 220],
    ['kintetsu-osaka-namba', 'kintetsu-ksj-007330', 240],
    ['osaka-metro-ksj-006800', 'osaka-metro-shinosaka', 190],
    ['kyoto-subway-kyoto', 'kyoto-subway-takeda', 260],
  ] as const)('prices %s to %s from the corresponding adult ordinary table', (from, to, yen) => {
    expect(quote(from, to)).toMatchObject({ status: 'OK', totalAmountYen: yen });
    expect(quote(from, to, { ticketType: 'ic_card' })).toMatchObject({
      status: 'OK',
      totalAmountYen: yen,
    });
  });

  it.each([
    ['osaka-metro-ksj-006835', 'osaka-metro-ksj-006883', 1.8],
    ['osaka-metro-nishiumeda', 'osaka-metro-ksj-007143', 1.3],
    ['osaka-metro-tenjimbashisuji-rokuchome', 'osaka-metro-ksj-007061', 0.7],
  ] as const)(
    'bills %s to %s using the official station-pair distance when track km is null',
    (from, to, km) => {
      expect(quote(from, to)).toMatchObject({
        status: 'OK',
        totalAmountYen: 190,
        actualPath: { totalOperatingKm: null },
        billedPath: { totalOperatingKm: null },
        breakdown: [{ distanceKm: km }],
        explanation: expect.arrayContaining([
          expect.objectContaining({ ruleId: 'osaka-metro-station-pair-distance', applied: true }),
        ]),
      });
    },
  );

  it('registry covers every operator tariff and rule source', () => {
    const ids = new Set(kansaiFareSources.map(({ id }) => id));
    expect(packs).toHaveLength(7);
    expect(new Set(packs.flatMap(({ operatorScopes }) => operatorScopes)).size).toBe(8);
    expect(
      packs
        .flatMap(({ rules }) => rules)
        .every(
          (rule) =>
            rule.provenance.sourceIds.every((id) => ids.has(id)) &&
            rule.officialUrl.startsWith('https://'),
        ),
    ).toBe(true);
  });
});

describe('Kansai seat surcharges', () => {
  it.each([
    [
      'jr-central-kyoto',
      'jr-central-shinosaka',
      'limited_express_non_reserved',
      'pack:hikari',
      870,
    ],
    ['jr-central-kyoto', 'jr-central-shinosaka', 'limited_express_reserved', 'pack:hikari', 2290],
    ['jr-central-kyoto', 'jr-central-shinosaka', 'limited_express_reserved', 'pack:nozomi', 2500],
    ['jr-west-kyoto', 'jr-west-shinosaka', 'limited_express_non_reserved', undefined, 760],
    ['jr-west-kyoto', 'jr-west-shinosaka', 'limited_express_reserved', undefined, 1290],
    ['jr-west-kyoto', 'jr-west-shinosaka', 'green_car', undefined, 2060],
    ['jr-west-kyoto', 'jr-west-shinosaka', 'a_seat', undefined, 840],
    ['hankyu-osaka-umeda', 'hankyu-kyoto-kawaramachi', 'privace', undefined, 500],
    ['keihan-yodoyabashi', 'keihan-sanjo', 'premium_car', undefined, 500],
    ['kintetsu-osaka-namba', 'kintetsu-ksj-007330', 'hinotori_regular', undefined, 620],
    ['kintetsu-osaka-namba', 'kintetsu-ksj-007330', 'hinotori_premium', undefined, 820],
  ] as const)(
    'prices the %s – %s %s supplement',
    (from, to, surchargeType, routePreference, yen) => {
      const result = quote(from, to, {
        surchargeType,
        ...(routePreference ? { routePreference } : {}),
      });
      expect(result.status, result.statusReason).toBe('OK');
      expect(result.breakdown.at(-1)).toMatchObject({ productKind: 'surcharge', amountYen: yen });
    },
  );

  it('refuses ambiguous legacy tiers and dates outside the reserved-seat calendar', () => {
    expect(
      quote('kintetsu-osaka-namba', 'kintetsu-ksj-007330', { surchargeType: 'hinotori' }),
    ).toMatchObject({
      status: 'UNSUPPORTED',
      statusReason: '未指定ひのとり座席档位',
      totalAmountYen: null,
      breakdown: [],
    });
    expect(
      quote('jr-central-kyoto', 'jr-central-shinosaka', {
        surchargeType: 'limited_express_reserved',
        routePreference: 'pack:hikari',
        travelDate: '2028-04-01',
      }),
    ).toMatchObject({ status: 'MISSING_DATA', totalAmountYen: null, breakdown: [] });
    expect(
      quote('jr-central-kyoto', 'jr-central-shinosaka', {
        surchargeType: 'limited_express_non_reserved',
        routePreference: 'pack:nozomi',
        travelDate: '2026-12-31',
      }),
    ).toMatchObject({ status: 'UNSUPPORTED', totalAmountYen: null, breakdown: [] });
  });
});
