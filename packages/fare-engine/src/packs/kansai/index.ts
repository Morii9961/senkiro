import type { RegionalFareRulePack } from '@senkiro/contracts';
import type { TrackGraphIndex } from '@senkiro/domain-core';
import { kansaiConnectionRules, kansaiConnectionSources } from './connections.ts';
import { createKansaiJrRulePack, kansaiJrSources } from './jr.ts';
import { createKansaiPrivateRulePacks, kansaiPrivateSources } from './private.ts';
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
