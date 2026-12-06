import type { RegionalFareRulePack, ServiceFareProducts, ServicePattern } from '@senkiro/contracts';
import type { TrackGraphIndex } from '@senkiro/domain-core';
import { createFareEngineContext } from '../../engine.ts';
import type { ItineraryFareContext } from '../../itinerary.ts';
import { kansaiConnectionRules, kansaiConnectionSources } from './connections.ts';
import { createKansaiJrRulePack, kansaiJrSources } from './jr.ts';
import { createKansaiPrivateRulePacks, kansaiPrivateSources } from './private.ts';
import { nozomiHasUnreservedSeats } from './season-calendar.ts';
import {
  kansaiSurchargeRules,
  kansaiSurchargeSources,
  lookupKansaiSurcharge,
} from './surcharges.ts';

/** @deprecated Use createKansaiFarePacks with the installed TrackGraphIndex. */
export function createKansaiPlaceholderPack(): RegionalFareRulePack {
  const status = 'UNSUPPORTED';
  const reason = 'Load the Phase 2 Kansai rules with createKansaiFarePacks.';
  return {
    id: 'kansai-placeholder',
    region: 'kansai',
    operatorScopes: [
      'jr-west',
      'jr-central',
      'hankyu',
      'hanshin',
      'keihan',
      'kintetsu',
      'osaka-metro',
      'kyoto-subway',
    ],
    ruleVersion: 'phase-2-placeholder',
    validFrom: null,
    validTo: null,
    rules: [],
    fareZoneTags: [],
    tariffProviders: [],
    precheck: () => ({ status, reason }),
    appliesTo: () => true,
    evaluate: () => ({ status, statusReason: reason, billedPath: null, steps: [] }),
  };
}

export { createKansaiJrRulePack, kansaiJrSources };
export const kansaiFareSources = [
  ...kansaiJrSources,
  ...kansaiPrivateSources,
  ...kansaiConnectionSources,
  ...kansaiSurchargeSources,
];

export function createKansaiFarePacks(graph: TrackGraphIndex): RegionalFareRulePack[] {
  return [createKansaiJrRulePack(graph), ...createKansaiPrivateRulePacks(graph)].map((pack) => ({
    ...pack,
    rules: [
      ...pack.rules,
      ...[...kansaiSurchargeRules, ...kansaiConnectionRules].filter(({ operatorScope }) =>
        pack.operatorScopes.includes(operatorScope),
      ),
    ],
    resolveRoutePreference(request) {
      if (
        ['pack:nozomi', 'pack:hikari', 'pack:kodama'].includes(request.routePreference ?? '') &&
        pack.operatorScopes.includes('jr-central')
      ) {
        return {
          allowShinkansen: true,
          preferredLineIds: ['sk:line:kansai:jr-central-tokaido-shinkansen'],
        };
      }
      return pack.resolveRoutePreference?.(request) ?? null;
    },
    precheck(context) {
      if (context.request.surchargeType === 'hinotori') {
        return { status: 'UNSUPPORTED', reason: '未指定ひのとり座席档位' };
      }
      return pack.precheck?.(context) ?? null;
    },
    lookupSurcharge: ({ request, actualPath }) => lookupKansaiSurcharge(request, actualPath, graph),
  }));
}

/** The published peak calendar removes unreserved seats from affected Nozomi services. */
export function kansaiFareProductsForDate(
  pattern: ServicePattern,
  travelDate: string,
): ServiceFareProducts | undefined {
  const products = pattern.fareProducts;
  if (
    products === undefined ||
    pattern.operatorId !== 'sk:operator:jp:jr-central' ||
    pattern.serviceCategory !== 'のぞみ' ||
    nozomiHasUnreservedSeats(travelDate) !== false
  ) {
    return products;
  }
  return {
    ...products,
    required: products.required.map((group) =>
      group.filter((type) => type !== 'limited_express_non_reserved'),
    ),
  };
}

/** A shared context for the Worker and any caller that already has a verified ride path. */
export function createKansaiItineraryFareContext(
  graph: TrackGraphIndex,
  servicePatterns: readonly ServicePattern[],
): ItineraryFareContext {
  return {
    ...createFareEngineContext(graph, createKansaiFarePacks(graph)),
    serviceFareProducts: new Map(
      servicePatterns.flatMap(({ id, fareProducts }) =>
        fareProducts === undefined ? [] : [[id, fareProducts] as const],
      ),
    ),
  };
}
