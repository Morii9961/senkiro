import {
  type JourneyRideInput,
  makeLocalizedNames,
  type SkId,
  type TrackGraph,
} from '@senkiro/contracts';
import { useEffect, useMemo, useState } from 'react';
import { buildReviewedRideLeg, isValidIsoDate } from './manual-segment-builder.ts';
import type {
  RideEntryContext,
  RideEntryDependencies,
  RideEntryProduct,
  RideEntryQuote,
} from './ride-entry-data.ts';
import {
  findServicePaths,
  inDateRange,
  type LineId,
  pathKey,
  type RideEntryPath,
} from './ride-entry-paths.ts';

export type RideEntryPayment = 'unknown' | 'pass' | 'unallocated' | 'manual' | 'quote';
export interface RideEntrySettings {
  readonly date: string;
  readonly serviceId: string | null | undefined;
  readonly productId: string | null;
  readonly payment: RideEntryPayment;
  readonly fareText: string;
  readonly acceptedQuote: { readonly key: string; readonly amountYen: number } | null;
  readonly vehicle: {
    readonly id: SkId<'vehicle'>;
    readonly source: 'candidate' | 'catalog';
  } | null;
  readonly notes: string;
}

export function startRideEntrySettings(date: string): RideEntrySettings {
  return {
    date,
    serviceId: undefined,
    productId: null,
    payment: 'unknown',
    fareText: '',
    acceptedQuote: null,
    vehicle: null,
    notes: '',
  };
}

interface RideEntryReviewItem {
  readonly path: RideEntryPath;
  readonly lineId: LineId | null;
  readonly settings: RideEntrySettings;
}

function prepareReview(
  graph: TrackGraph,
  dependencies: RideEntryDependencies,
  { path, lineId, settings }: RideEntryReviewItem,
) {
  const { date, serviceId, productId } = settings;
  const origin = path.stationIds[0];
  const destination = path.stationIds.at(-1);
  const valid = origin && destination && isValidIsoDate(date);
  const lineIds = [
    ...new Set([
      ...(lineId ? [lineId] : []),
      ...path.segmentIds.flatMap(
        (id) => graph.segments.find((segment) => segment.id === id)?.railLineIds ?? [],
      ),
    ]),
  ];
  const choices = valid
    ? dependencies.services.flatMap((service) => {
        if (!service.lineIds.some((id) => lineIds.includes(id))) {
          return [];
        }
        const found = findServicePaths(graph, service, origin, destination, null).find(
          ({ path: candidate, pattern }) =>
            pathKey(candidate) === pathKey(path) &&
            inDateRange(date, pattern.validFrom, pattern.validTo),
        );
        return found ? [{ service, pattern: found.pattern }] : [];
      })
    : [];
  const chosen = choices.find(({ service }) => service.id === serviceId);
  const context: RideEntryContext | null = valid
    ? {
        travelDate: date,
        originStationId: origin,
        destinationStationId: destination,
        lineIds,
        segmentIds: path.segmentIds,
        serviceKey: chosen?.service.id ?? null,
        routeServiceId: chosen?.pattern.routeServiceId ?? null,
      }
    : null;
  const invalidService = serviceId != null && !chosen;
  const basis = context ? { choices, chosen, context, invalidService } : null;
  const products = context && !invalidService ? (dependencies.products?.(context) ?? []) : [];
  const product = products.find(({ id }) => id === productId) ?? null;
  const request = context && !invalidService ? { ...context, product } : null;
  const key = request ? JSON.stringify(request) : null;
  const vehicles = context?.serviceKey ? (dependencies.vehicleCandidates?.(context) ?? []) : [];
  return { basis, products, product, request, key, vehicles };
}

export function useRideEntryReviews(
  graph: TrackGraph,
  dependencies: RideEntryDependencies,
  legs: readonly RideEntryReviewItem[],
) {
  const prepared = useMemo(
    () => legs.map((leg) => prepareReview(graph, dependencies, leg)),
    [graph, dependencies, legs],
  );
  const signature = JSON.stringify(prepared.map(({ key }) => key));
  const [received, setReceived] = useState<{
    quote: RideEntryDependencies['quote'];
    amounts: ReadonlyMap<string, RideEntryQuote | null>;
  } | null>(null);

  const quote = dependencies.quote;
  // biome-ignore lint/correctness/useExhaustiveDependencies: The signature contains every request and its position.
  useEffect(() => {
    if (!quote) {
      return;
    }
    let live = true;
    const requests = new Map(
      prepared.flatMap(({ key, request }) => (key && request ? [[key, request] as const] : [])),
    );
    for (const [key, request] of requests) {
      const save = (result: RideEntryQuote | null) => {
        if (live) {
          setReceived((previous) => {
            const amounts =
              previous?.quote === quote
                ? new Map(previous.amounts)
                : new Map<string, RideEntryQuote | null>();
            amounts.set(key, result);
            return { quote, amounts };
          });
        }
      };
      Promise.resolve()
        .then(() => quote(request))
        .then(save, () => save(null));
    }
    return () => {
      live = false;
    };
  }, [quote, signature]);
  const amounts = received && received.quote === quote ? received.amounts : null;
  return prepared.map(({ key, basis, products, product, vehicles }) => ({
    basis,
    products,
    product,
    key,
    vehicles,
    quote: key ? (amounts?.get(key) ?? null) : null,
    quoting: Boolean(quote && key && !amounts?.has(key)),
  }));
}

export type RideEntryBasis = ReturnType<typeof useRideEntryReviews>[number];

export function verifiedAmount(quote: RideEntryQuote | null): number | null {
  const value = quote?.amountYen;
  return quote?.status === 'verified' &&
    quote.sourceRefs.length > 0 &&
    typeof value === 'number' &&
    Number.isSafeInteger(value) &&
    value >= 0
    ? value
    : null;
}

export function paidAmount(
  settings: RideEntrySettings,
  review: RideEntryBasis,
): number | null | undefined {
  if (settings.payment === 'quote') {
    const amount = verifiedAmount(review.quote);
    return settings.acceptedQuote?.key === review.key &&
      settings.acceptedQuote?.amountYen === amount
      ? amount
      : null;
  }
  if (settings.payment !== 'manual') {
    return null;
  }
  const text = settings.fareText.trim();
  if (!text) {
    return null;
  }
  const value = Number(text);
  return /^\d+$/.test(text) && Number.isSafeInteger(value) ? value : undefined;
}

function quoteEvidence(
  quote: RideEntryQuote,
  product: RideEntryProduct | null,
  context: RideEntryContext,
) {
  return JSON.stringify({
    ...context,
    productId: product?.id ?? null,
    surcharges: product?.surcharges ?? [],
    status: quote.status,
    amountYen: verifiedAmount(quote),
    components: quote.components.map(({ id, amountYen }) => ({ id, amountYen })),
    sourceRefs: quote.sourceRefs,
  });
}

export function buildStationRide(
  graph: TrackGraph,
  path: RideEntryPath,
  settings: RideEntrySettings,
  review: RideEntryBasis,
): JourneyRideInput | null {
  const { basis, product, quote, vehicles } = review;
  if (!basis || basis.invalidService) {
    return null;
  }
  const amount = paidAmount(settings, review);
  if (amount === undefined) {
    return null;
  }
  const { context, chosen } = basis;
  const vehicleEvidence = vehicles.find(({ id }) => id === settings.vehicle?.id);
  const vehicle =
    settings.vehicle?.source === 'candidate' && !vehicleEvidence ? null : settings.vehicle;
  const externalIds: Record<string, string> = {
    'senkiro:ride-entry:payment':
      amount === null && (settings.payment === 'quote' || settings.payment === 'manual')
        ? 'unknown'
        : settings.payment,
  };
  if (quote?.sourceRefs.length) {
    externalIds['senkiro:ride-entry:quote'] = quoteEvidence(quote, product, context);
  }
  if (chosen) {
    externalIds['senkiro:ride-entry:service'] = JSON.stringify({
      key: chosen.service.id,
      routeServiceId: context.routeServiceId,
      sourceRefs: chosen.pattern.sourceRefs,
    });
  }
  if (product) {
    externalIds['senkiro:ride-entry:seat'] = product.id;
  }
  if (vehicle) {
    externalIds['senkiro:ride-entry:vehicle'] = JSON.stringify({
      method: vehicle.source,
      sourceRefs: vehicle.source === 'candidate' ? (vehicleEvidence?.sourceRefs ?? []) : [],
    });
  }
  const result = buildReviewedRideLeg({
    graph,
    travelDate: settings.date,
    rideId: 'sk:ride:kansai:template',
    timestamp: '1970-01-01T00:00:00.000Z',
    ...(path.through ? { through: path.through } : {}),
    leg: {
      key: pathKey(path),
      sourceKind: 'draft',
      include: true,
      legId: null,
      direction: 'forward',
      originStationId: context.originStationId,
      destinationStationId: context.destinationStationId,
      lineId: context.lineIds[0] ?? null,
      segmentIds: path.segmentIds,
      farePaidYen: amount,
      fareInputText: settings.fareText,
      vehicleSeriesId: vehicle?.id ?? null,
      trainNumber: null,
      notes: settings.notes,
      externalIds,
      names: makeLocalizedNames(),
      provenance: {
        sourceIds: ['sk:source:user:self-reported'],
        dataNature: 'unknown',
        lastVerifiedAt: null,
        note: 'User self-reported manual ride entry.',
      },
      validFrom: null,
      validTo: null,
      isSynthetic: false,
    },
  });
  return result.ok ? result.input : null;
}
