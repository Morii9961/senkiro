import {
  assertHonestItineraryFare,
  createUnpricedFareQuote,
  createUnpricedItineraryFare,
  type FareExplanationNode,
  type FareExplanationStep,
  type FareQuote,
  type FareQuoteRequest,
  type FareRule,
  type ItineraryFare,
  type ItineraryFareComponent,
  type ItineraryFareRequest,
  type ItineraryFareRide,
  type LocalizedNames,
  makeLocalizedNames,
  type ServiceFareProducts,
  type SkId,
  type SurchargeType,
  type UnpricedFareQuoteStatus,
} from '@senkiro/contracts';
import type { TrackGraphIndex } from '@senkiro/domain-core';
import { calculateFareQuote, createFareQuoteFields, type FareEngineContext } from './engine.ts';
import { kansaiConnection } from './packs/kansai/connections.ts';
import { explain } from './packs/kansai/sources.ts';
import { lookupKansaiSurcharge } from './packs/kansai/surcharges.ts';

export interface ItineraryFareContext extends FareEngineContext {
  serviceFareProducts?: ReadonlyMap<SkId<'service'>, ServiceFareProducts>;
}

interface Portion {
  from: SkId<'station'>;
  to: SkId<'station'>;
  operatorIds: SkId<'operator'>[];
  segmentIds: SkId<'segment'>[];
  legIds: string[];
  failure?: { status: UnpricedFareQuoteStatus; reason: string };
}

const jrOperators = new Set<string>(['sk:operator:jp:jr-west', 'sk:operator:jp:jr-central']);

function fareFamily(operatorId: SkId<'operator'>): string {
  return jrOperators.has(operatorId) ? 'jr' : operatorId;
}

function portionsForRide(ride: ItineraryFareRide, graph: TrackGraphIndex): Portion[] {
  const path = graph.resolveExplicitSegments(ride.boardStationId, ride.segmentIds);
  const declared = ride.operatorIds;
  if (
    !path?.legs.length ||
    path.stationIds.at(-1) !== ride.alightStationId ||
    path.operatorsInvolved.length !== declared.length ||
    path.operatorsInvolved.some((id, i) => id !== declared[i])
  ) {
    return [
      {
        from: ride.boardStationId,
        to: ride.alightStationId,
        operatorIds: declared,
        segmentIds: ride.segmentIds,
        legIds: [ride.legId],
        failure: {
          status: 'MISSING_DATA',
          reason: 'The supplied ride segments do not match its endpoints and operators.',
        },
      },
    ];
  }

  const portions: Portion[] = [];
  for (const leg of path.legs) {
    const previous = portions.at(-1);
    const previousOperator = previous?.operatorIds.at(-1);
    if (
      previous &&
      previousOperator &&
      fareFamily(previousOperator) === fareFamily(leg.operatorId)
    ) {
      previous.to = leg.toStationId;
      previous.segmentIds.push(leg.segmentId);
      if (!previous.operatorIds.includes(leg.operatorId)) {
        previous.operatorIds.push(leg.operatorId);
      }
    } else {
      portions.push({
        from: leg.fromStationId,
        to: leg.toStationId,
        operatorIds: [leg.operatorId],
        segmentIds: [leg.segmentId],
        legIds: [ride.legId],
      });
    }
  }
  return portions;
}

function canJoin(previous: Portion, next: Portion, graph: TrackGraphIndex): boolean {
  const a = previous.operatorIds.at(-1);
  const b = next.operatorIds[0];
  return (
    !!a &&
    !!b &&
    !previous.failure &&
    !next.failure &&
    fareFamily(a) === fareFamily(b) &&
    (previous.to === next.from ||
      graph.transfersFrom(previous.to).some(({ to }) => to === next.from))
  );
}

function requestFor(
  request: ItineraryFareRequest,
  portion: Pick<Portion, 'from' | 'to' | 'segmentIds'>,
  surchargeType?: SurchargeType,
): FareQuoteRequest {
  return {
    originStationId: portion.from,
    destinationStationId: portion.to,
    actualSegmentIds: portion.segmentIds,
    travelDate: request.travelDate,
    ticketType: request.ticketType,
    ...(surchargeType === undefined ? {} : { surchargeType }),
  };
}

function adjustedQuote(quote: FareQuote, rule: FareRule, discount: number): FareQuote {
  if (quote.status !== 'OK') {
    return quote;
  }
  const [base] = quote.breakdown;
  if (quote.breakdown.length !== 1 || base?.amountYen == null || discount > base.amountYen) {
    return createUnpricedFareQuote(
      quote,
      'ERROR',
      'The verified connection could not be applied to the base fare.',
    );
  }
  const amountYen = base.amountYen - discount;
  return {
    ...quote,
    totalAmountYen: amountYen,
    breakdown: [{ ...base, amountYen }],
    explanation: [
      ...quote.explanation,
      {
        ...explain(rule),
        ...(discount ? { details: `${discount} JPY discount` } : {}),
      },
    ],
    provenance: {
      ...quote.provenance,
      sourceIds: [...new Set([...quote.provenance.sourceIds, ...rule.provenance.sourceIds])],
    },
  };
}

function baseComponents(
  request: ItineraryFareRequest,
  rides: readonly Portion[][],
  context: ItineraryFareContext,
): ItineraryFareComponent[] {
  const graph = context.trackGraph;
  const groups: Portion[] = [];
  const boundaries: { before: number; after: number; through: boolean }[] = [];
  for (const [rideIndex, portions] of rides.entries()) {
    for (const [portionIndex, portion] of portions.entries()) {
      const previous = groups.at(-1);
      if (previous && canJoin(previous, portion, graph)) {
        previous.to = portion.to;
        previous.legIds.push(...portion.legIds);
        previous.segmentIds.push(...portion.segmentIds);
        previous.operatorIds = [...new Set([...previous.operatorIds, ...portion.operatorIds])];
      } else {
        if (previous && portionIndex > 0) {
          boundaries.push({
            before: groups.length - 1,
            after: groups.length,
            through: request.rides[rideIndex]?.throughServiceId != null && portions.length === 2,
          });
        }
        groups.push({
          ...portion,
          segmentIds: [...portion.segmentIds],
          legIds: [...portion.legIds],
        });
      }
    }
  }

  const adjustments = new Map<number, { rule: FareRule; discount: number }>();
  const unverifiedGroups = new Set<number>();
  for (const { before, after, through } of boundaries) {
    const a = groups[before];
    const b = groups[after];
    const aOperator = a?.operatorIds[0];
    const bOperator = b?.operatorIds[0];
    const connected =
      through &&
      aOperator &&
      bOperator &&
      a?.operatorIds.length === 1 &&
      b?.operatorIds.length === 1 &&
      kansaiConnection(
        { ...a, operatorId: aOperator },
        { ...b, operatorId: bOperator },
        request.ticketType,
        request.travelDate,
        graph,
      );
    if (!connected || adjustments.has(before) || adjustments.has(after)) {
      unverifiedGroups.add(before);
      unverifiedGroups.add(after);
      continue;
    }
    adjustments.set(before, {
      rule: connected.rule,
      discount: connected.discounts.get(aOperator) ?? 0,
    });
    adjustments.set(after, {
      rule: connected.rule,
      discount: connected.discounts.get(bOperator) ?? 0,
    });
  }

  return groups.map((group, index) => {
    const quoteRequest = requestFor(request, group);
    const fields = createFareQuoteFields(quoteRequest);
    const adjustment = adjustments.get(index);
    let quote = group.failure
      ? createUnpricedFareQuote(fields, group.failure.status, group.failure.reason)
      : unverifiedGroups.has(index)
        ? createUnpricedFareQuote(
            fields,
            'UNSUPPORTED',
            'This through-service ticket and station pair have no verified connection fare.',
          )
        : calculateFareQuote(quoteRequest, context);
    if (adjustment && !unverifiedGroups.has(index)) {
      quote = adjustedQuote(quote, adjustment.rule, adjustment.discount);
    }
    return {
      id: `base:${index}`,
      kind: 'base_fare',
      legIds: [...new Set(group.legIds)],
      operatorIds: group.operatorIds,
      quote,
    };
  });
}

function surchargeComponents(
  request: ItineraryFareRequest,
  ride: ItineraryFareRide,
  rideIndex: number,
  context: ItineraryFareContext,
): ItineraryFareComponent[] {
  const components: ItineraryFareComponent[] = [];
  const portion = {
    from: ride.boardStationId,
    to: ride.alightStationId,
    segmentIds: ride.segmentIds,
  };
  const products = context.serviceFareProducts?.get(ride.servicePatternId);
  const contractComponent = (key: string, reason: string): ItineraryFareComponent => ({
    id: `surcharge:${rideIndex}:${key}`,
    kind: 'surcharge',
    legIds: [ride.legId],
    operatorIds: ride.operatorIds,
    quote: createUnpricedFareQuote(
      createFareQuoteFields(requestFor(request, portion)),
      'UNSUPPORTED',
      reason,
    ),
  });
  const requiredGroups = products?.required ?? [];
  const conflictingProducts = new Set(
    requiredGroups
      .filter((group) => ride.surcharges.filter((type) => group.includes(type)).length > 1)
      .flat(),
  );
  const seen = new Set<SurchargeType>();
  for (const [index, type] of ride.surcharges.entries()) {
    const fareRequest = requestFor(request, portion, type);
    const fields = createFareQuoteFields(fareRequest);
    const base = {
      id: `surcharge:${rideIndex}:${index}:${type}`,
      kind: 'surcharge' as const,
      legIds: [ride.legId],
      operatorIds: ride.operatorIds,
    };
    const reject = (
      status: UnpricedFareQuoteStatus,
      reason: string,
      explanation: FareExplanationStep[] = [],
    ): void => {
      components.push({
        ...base,
        quote: createUnpricedFareQuote({ ...fields, explanation }, status, reason),
      });
    };
    if (type === 'hinotori') {
      reject('UNSUPPORTED', '未指定ひのとり座席档位');
      continue;
    }
    if (
      conflictingProducts.has(type) ||
      seen.has(type) ||
      type === 'none' ||
      (products &&
        !products.optional.includes(type) &&
        !products.required.some((group) => group.includes(type)))
    ) {
      reject('UNSUPPORTED', `The selected product ${type} is not a valid choice for this ride.`);
      continue;
    }
    seen.add(type);

    if (ride.operatorIds.length !== 1 || !ride.segmentIds.length) {
      reject('UNSUPPORTED', 'No verified surcharge applies to the through ride.');
      continue;
    }
    const ordinary = calculateFareQuote(requestFor(request, portion), context);
    if (ordinary.status !== 'OK') {
      reject(ordinary.status, ordinary.statusReason);
      continue;
    }
    if (!ordinary.actualPath) {
      reject('MISSING_DATA', 'No ride path was established for this surcharge.');
      continue;
    }
    const charge = lookupKansaiSurcharge(
      fareRequest,
      ordinary.actualPath,
      context.trackGraph,
      ride.serviceCategory,
    );
    if (charge.status !== 'OK' || charge.item.amountYen === null) {
      if (charge.status === 'OK') {
        reject('MISSING_DATA', 'The selected product has no verified amount.');
      } else {
        reject(charge.status, charge.reason, charge.steps);
      }
      continue;
    }
    components.push({
      ...base,
      quote: {
        ...ordinary,
        id: fields.id,
        request: fareRequest,
        status: 'OK',
        statusReason: 'Verified surcharge.',
        ruleVersionUsed: ordinary.ruleVersionUsed,
        actualPath: ordinary.actualPath,
        billedPath: ordinary.billedPath,
        pathsDiffer: ordinary.pathsDiffer,
        pathDiffSummary: ordinary.pathDiffSummary,
        totalAmountYen: charge.item.amountYen,
        breakdown: charge.fareItems ?? [charge.item],
        explanation: charge.steps ?? [],

        tariffDisclaimer: charge.disclaimer,
        provenance: {
          ...ordinary.provenance,
          sourceIds: [...new Set([...ordinary.provenance.sourceIds, ...(charge.sourceIds ?? [])])],
        },
      },
    });
  }
  if (products?.unsupportedRequired.length) {
    components.push(
      contractComponent(
        'unmapped',
        `Required products are unsupported: ${products.unsupportedRequired.join(', ')}.`,
      ),
    );
  }
  for (const [index, group] of requiredGroups.entries()) {
    if (ride.surcharges.filter((type) => group.includes(type)).length !== 1) {
      components.push(
        contractComponent(
          `required-${index}`,
          `Select exactly one required product: ${group.join(' / ')}.`,
        ),
      );
    }
  }

  return components;
}

const surchargeLabels: Partial<Record<SurchargeType, readonly [string, string, string]>> = {
  limited_express_non_reserved: ['自由席特急料金', '自由席特急费', 'Unreserved limited express'],
  limited_express_reserved: [
    '特急料金（指定席を含む）',
    '特急费（已含指定席）',
    'Limited express fee (seat reservation included)',
  ],
  green_car: ['グリーン車用の追加料金', 'Green Car 附加费', 'Green Car supplements'],
  a_seat: ['Aシート', 'A 座席', 'A-seat'],
  privace: ['PRiVACE', 'PRiVACE', 'PRiVACE'],
  premium_car: ['プレミアムカー', 'Premium Car', 'Premium Car'],
  kintetsu_limited_express: ['近鉄特急料金', '近铁特急费', 'Kintetsu limited express'],
  hinotori: ['ひのとり', '日之鸟', 'Hinotori'],
  hinotori_regular: ['ひのとり レギュラー車両', '日之鸟标准车厢', 'Hinotori regular car'],
  hinotori_premium: ['ひのとり プレミアム車両', '日之鸟高级车厢', 'Hinotori premium car'],
};

function componentLabel(component: ItineraryFareComponent, graph: TrackGraphIndex): LocalizedNames {
  const { originStationId, destinationStationId, surchargeType } = component.quote.request;
  const stations = [graph.getStation(originStationId), graph.getStation(destinationStationId)];
  const operators = component.operatorIds.map((id) =>
    graph.dataset.operators.find((operator) => operator.id === id),
  );
  const category =
    component.kind === 'base_fare'
      ? ['普通運賃', '普通运价', 'Base fare']
      : (surchargeType && surchargeLabels[surchargeType]) || ['追加料金', '附加费', 'Surcharge'];
  const routeLabel = (locale: 'ja' | 'zh' | 'en', heading: string) => {
    const names = stations.map((station) => station?.names[locale] ?? station?.names.ja ?? '');
    const via = operators
      .map((operator) => operator?.names[locale] ?? operator?.names.ja ?? '')
      .filter(Boolean);
    return [heading, names.filter(Boolean).join(' – '), via.join(' / ')]
      .filter(Boolean)
      .join(' · ');
  };
  return makeLocalizedNames({
    ja: routeLabel('ja', category[0] ?? ''),
    zh: routeLabel('zh', category[1] ?? ''),
    en: routeLabel('en', category[2] ?? ''),
  });
}

function explanationTree(
  components: readonly ItineraryFareComponent[],
  context: ItineraryFareContext,
): FareExplanationNode[] {
  const rules = new Map(
    context.rulePacks.flatMap((pack) => pack.rules.map((rule) => [rule.ruleId, rule] as const)),
  );
  return components.map((component) => {
    const quote = component.quote;
    const metadata = (ruleId: string | null) => {
      const registered = ruleId && rules.get(ruleId);
      if (!registered) {
        return null;
      }
      const { articleRef, officialUrl, validFrom } = registered;
      return {
        ruleId: registered.ruleId,
        articleRef,
        officialUrl,
        validFrom,
        ruleVersion: quote.ruleVersionUsed,
      };
    };
    const label = componentLabel(component, context.trackGraph);
    const applied = quote.explanation.filter(({ applied }) => applied);
    const itemRule = quote.breakdown[0]?.notes ?? null;
    return {
      id: component.id,
      label,
      status: quote.status,
      amountYen: quote.totalAmountYen,
      rule: metadata(itemRule ?? quote.explanation[0]?.ruleId ?? null),
      children:
        quote.status !== 'OK'
          ? []
          : [
              ...quote.breakdown.map((item, index) => ({
                id: `${component.id}:amount:${index}`,
                label:
                  quote.request.surchargeType === 'green_car' && quote.breakdown.length === 2
                    ? index === 0
                      ? makeLocalizedNames({
                          ja: 'グリーン車適用の特急料金（指定席を含む）',
                          zh: 'Green Car 适用特急费（已含指定席）',
                          en: 'Green Car express fee (seat reservation included)',
                        })
                      : makeLocalizedNames({
                          ja: 'グリーン料金',
                          zh: '另计 Green Car 费用',
                          en: 'Green Car accommodation',
                        })
                    : label,
                status: 'OK' as const,
                amountYen: item.amountYen,
                rule: metadata(item.notes),
                children: [],
              })),
              ...applied
                .filter(({ ruleId }) => ruleId !== itemRule)
                .map((step, index) => ({
                  id: `${component.id}:rule:${index}`,
                  label: makeLocalizedNames({
                    ja: step.articleRef,
                    zh: step.articleRef,
                    en: step.articleRef,
                  }),
                  status: 'OK' as const,
                  amountYen: null,
                  rule: metadata(step.ruleId),
                  children: [],
                })),
            ],
    };
  });
}

export function calculateItineraryFare(
  { itineraryId, travelDate, ticketType, rides }: ItineraryFareRequest,
  context: ItineraryFareContext,
): ItineraryFare {
  const common = { itineraryId, travelDate, ticketType };
  if (!rides.length) {
    return createUnpricedItineraryFare(common, 'ERROR', 'The itinerary has no ride segments.');
  }
  const request = { ...common, rides };
  const portions = rides.map((ride) => portionsForRide(ride, context.trackGraph));
  const components = [
    ...baseComponents(request, portions, context),
    ...rides.flatMap((ride, index) => surchargeComponents(request, ride, index, context)),
  ];
  const disclaimers = new Set(
    components.flatMap(({ quote }) => (quote.tariffDisclaimer ? [quote.tariffDisclaimer] : [])),
  );
  if (rides.some((ride) => !context.serviceFareProducts?.has(ride.servicePatternId))) {
    disclaimers.add('Some service fare products have not been verified.');
  }
  const fields = {
    ...common,
    components,
    tree: explanationTree(components, context),
    disclaimers: [...disclaimers],
  };
  const unpriced = components.find(({ quote }) => quote.status !== 'OK')?.quote;
  if (unpriced && unpriced.status !== 'OK') {
    return createUnpricedItineraryFare(fields, unpriced.status, unpriced.statusReason);
  }
  const fare: ItineraryFare = {
    ...fields,
    status: 'OK',
    statusReason: 'All fare components are priced.',
    totalAmountYen: components.reduce((sum, { quote }) => sum + (quote.totalAmountYen ?? 0), 0),
  };
  assertHonestItineraryFare(fare);
  return fare;
}
