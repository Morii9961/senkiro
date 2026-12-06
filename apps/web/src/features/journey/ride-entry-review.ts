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

export function useRideEntryBasis(
  graph: TrackGraph,
  dependencies: RideEntryDependencies,
  path: RideEntryPath | null,
  lineId: LineId | null,
  date: string,
  serviceId: string | null,
  productId: string | null,
) {
  const basis = useMemo(() => {
    const origin = path?.stationIds[0];
    const destination = path?.stationIds.at(-1);
    if (!path || !origin || !destination || !isValidIsoDate(date)) {
      return null;
    }
    const lineIds = [
      ...new Set([
        ...(lineId ? [lineId] : []),
        ...path.segmentIds.flatMap(
          (id) => graph.segments.find((segment) => segment.id === id)?.railLineIds ?? [],
        ),
      ]),
    ];
    const choices = dependencies.services.flatMap((service) => {
      if (!service.lineIds.some((id) => lineIds.includes(id))) {
        return [];
      }
      const found = findServicePaths(graph, service, origin, destination, null).find(
        ({ path: candidate, pattern }) =>
          pathKey(candidate) === pathKey(path) &&
          inDateRange(date, pattern.validFrom, pattern.validTo),
      );
      return found ? [{ service, pattern: found.pattern }] : [];
    });
    const chosen = choices.find(({ service }) => service.id === serviceId);
    const context: RideEntryContext = {
      travelDate: date,
      originStationId: origin,
      destinationStationId: destination,
      lineIds,
      segmentIds: path.segmentIds,
      serviceKey: chosen?.service.id ?? null,
      routeServiceId: chosen?.pattern.routeServiceId ?? null,
    };
    return { choices, chosen, context, invalidService: serviceId !== null && !chosen };
  }, [graph, dependencies.services, path, lineId, date, serviceId]);

  const context = basis?.context;
  const invalidService = basis?.invalidService ?? false;
  const products = useMemo(
    () => (context && !invalidService ? (dependencies.products?.(context) ?? []) : []),
    [context, invalidService, dependencies.products],
  );
  const product = products.find(({ id }) => id === productId) ?? null;
  const request = useMemo(
    () => (context && !invalidService ? { ...context, product } : null),
    [context, invalidService, product],
  );
  const key = request ? JSON.stringify(request) : null;
  const [received, setReceived] = useState<{ key: string; quote: RideEntryQuote | null } | null>(
    null,
  );
  useEffect(() => {
    const quote = dependencies.quote;
    if (!request || !key || !quote) {
      return;
    }
    let current = true;
    const save = (result: RideEntryQuote | null) => {
      if (current) {
        setReceived({ key, quote: result });
      }
    };
    Promise.resolve()
      .then(() => quote(request))
      .then(save, () => save(null));
    return () => {
      current = false;
    };
  }, [dependencies.quote, request, key]);

  const vehicles = useMemo(
    () => (context?.serviceKey ? (dependencies.vehicleCandidates?.(context) ?? []) : []),
    [context, dependencies.vehicleCandidates],
  );
  return {
    basis,
    products,
    product,
    key,
    vehicles,
    quote: received?.key === key ? (received?.quote ?? null) : null,
    quoting: Boolean(dependencies.quote && key && received?.key !== key),
  };
}

export type RideEntryBasis = ReturnType<typeof useRideEntryBasis>;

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
