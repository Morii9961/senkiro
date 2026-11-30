/**
 * Demo-data seam for the Route / Tickets modules, mirroring the Atlas preview seam
 * (`registry.ts`): a test or preview harness may put a {@link RouteScenario} on
 * `window.__SENKIRO_ROUTE_PREVIEW__` before the page loads. The app then answers the
 * Worker protocol in-page from that scenario, through the same `route-client.ts` and the
 * same frozen response validation the real Worker will use, and labels every surface as
 * demo data. No scenario ships in the app: the data lives in `tests/fixtures/`.
 */
import {
  type AppRegion,
  createUnpricedFareQuote,
  createUnpricedItineraryFare,
  type FareQuote,
  type FareQuoteRequest,
  type ItineraryFare,
  type ItineraryFareRequest,
  ROUTE_WORKER_PROTOCOL_VERSION,
  type RouteArea,
  type RouteItinerary,
  type RoutePlaceRef,
  type RoutePlanResult,
  type RouteQuery,
  type RouteSortStrategy,
  type RouteWorkerRequest,
  type RouteWorkerResponse,
  type SkId,
  type SurchargeType,
  type TicketType,
} from '@senkiro/contracts';
import type { RouteService } from '../../slots/slots.tsx';
import { ROUTE_PREVIEW_GLOBAL } from './lazy-route-service.ts';
import { type RouteMessagePort, routeServiceFromPort } from './route-client.ts';

export { ROUTE_PREVIEW_GLOBAL };

export interface RouteScenarioPlan {
  /** `SkId` of the origin / destination place (station, complex or area). */
  origin: string;
  destination: string;
  itineraries: RouteItinerary[];
  expandedOriginIds: SkId<'station'>[];
  expandedDestinationIds: SkId<'station'>[];
}

export interface RouteScenarioFare {
  itineraryId: string;
  /** Seat products per ride leg; legs without products may be omitted. */
  surcharges: Record<string, SurchargeType[]>;
  fare: ItineraryFare;
}

export interface RouteScenarioQuote {
  originStationId: SkId<'station'>;
  destinationStationId: SkId<'station'>;
  surchargeType: SurchargeType;
  /** Omitted = the same quote for both ticket types. */
  ticketType?: TicketType;
  quote: FareQuote;
}

export interface RouteScenario {
  region: AppRegion;
  networkVersion: string;
  areas: RouteArea[];
  plans: RouteScenarioPlan[];
  fares: RouteScenarioFare[];
  quotes: RouteScenarioQuote[];
  /** Simulated worker latency (default 20 ms). */
  latencyMs?: number;
}

export function placeRefId(ref: RoutePlaceRef): string {
  return ref.kind === 'station'
    ? ref.stationId
    : ref.kind === 'complex'
      ? ref.complexId
      : ref.areaId;
}

function nullsLast(a: number | null, b: number | null): number {
  if (a === b) {
    return 0;
  }
  if (a === null) {
    return 1;
  }
  if (b === null) {
    return -1;
  }
  return a - b;
}

/** Spec §3.3 ordering, used by the demo port so the four tabs behave like the engine. */
export function sortItineraries(
  itineraries: readonly RouteItinerary[],
  sort: RouteSortStrategy,
): RouteItinerary[] {
  const expected = (it: RouteItinerary) => it.duration.expectedMinutes;
  const total = (it: RouteItinerary) => it.fare?.totalAmountYen ?? null;
  const fastest = (a: RouteItinerary, b: RouteItinerary) =>
    nullsLast(expected(a), expected(b)) ||
    a.duration.minMinutes - b.duration.minMinutes ||
    a.transfers - b.transfers ||
    nullsLast(total(a), total(b));
  const list = [...itineraries];
  switch (sort) {
    case 'fastest':
      return list.sort(fastest);
    case 'cheapest':
      return list.sort(
        (a, b) => nullsLast(total(a), total(b)) || nullsLast(expected(a), expected(b)),
      );
    case 'fewest_transfers':
      return list.sort((a, b) => a.transfers - b.transfers || nullsLast(expected(a), expected(b)));
    case 'step_free': {
      const rank = (it: RouteItinerary) => (it.stepFree === true ? 0 : 1);
      return list
        .filter((it) => it.stepFree !== false)
        .sort(
          (a, b) =>
            rank(a) - rank(b) || a.transfers - b.transfers || nullsLast(expected(a), expected(b)),
        );
    }
  }
}

function surchargeKey(map: Record<string, readonly SurchargeType[]>): string {
  return Object.entries(map)
    .flatMap(([legId, list]) => list.filter((s) => s !== 'none').map((s) => `${legId}:${s}`))
    .sort()
    .join('|');
}

function demoQuoteBase(request: FareQuoteRequest) {
  return {
    id: 'sk:quote:local:demo-missing' as SkId<'quote'>,
    request,
    isSyntheticTariff: true,
    tariffDisclaimer: 'Demo data · 演示数据 · デモデータ',
    actualPath: null,
    billedPath: null,
    validityDays: null,
    stopoverAllowed: null,
    ruleVersionUsed: null,
    provenance: { sourceIds: [], dataNature: 'synthetic' as const, lastVerifiedAt: null },
  };
}

function answer(scenario: RouteScenario, message: RouteWorkerRequest): RouteWorkerResponse | null {
  switch (message.type) {
    case 'init':
      if (message.protocolVersion !== ROUTE_WORKER_PROTOCOL_VERSION) {
        return {
          type: 'error',
          requestId: message.requestId,
          code: 'protocol-mismatch',
          message: 'demo port speaks protocol 1',
        };
      }
      return {
        type: 'ready',
        requestId: message.requestId,
        protocolVersion: ROUTE_WORKER_PROTOCOL_VERSION,
        region: scenario.region,
        networkVersion: scenario.networkVersion,
        buildMs: 0,
      };
    case 'plan':
      return {
        type: 'plan-result',
        requestId: message.requestId,
        result: planFor(scenario, message.query),
      };
    case 'fare':
      return {
        type: 'fare-result',
        requestId: message.requestId,
        fare: fareFor(scenario, message.request),
      };
    case 'quote':
      return {
        type: 'quote-result',
        requestId: message.requestId,
        quote: quoteFor(scenario, message.request),
      };
    case 'cancel':
      return null;
  }
}

function planFor(scenario: RouteScenario, query: RouteQuery): RoutePlanResult {
  const base = {
    query,
    networkVersion: scenario.networkVersion,
    computeMs: 0,
  };
  if (query.region !== scenario.region) {
    return {
      ...base,
      status: 'UNSUPPORTED_REGION',
      statusReason: `Demo data covers ${scenario.region} only.`,
      itineraries: [],
      expandedOriginIds: [],
      expandedDestinationIds: [],
    };
  }
  const origin = placeRefId(query.origin);
  const destination = placeRefId(query.destination);
  const plan = scenario.plans.find((p) => p.origin === origin && p.destination === destination);
  if (plan === undefined) {
    return {
      ...base,
      status: 'NO_ROUTE',
      statusReason: 'The demo data has no itineraries for this origin and destination.',
      itineraries: [],
      expandedOriginIds: [],
      expandedDestinationIds: [],
    };
  }
  const itineraries = sortItineraries(plan.itineraries, query.sort).slice(0, query.maxItineraries);
  return {
    ...base,
    status: itineraries.length === 0 ? 'NO_ROUTE' : 'OK',
    statusReason:
      itineraries.length === 0 ? 'No itinerary satisfies the step-free ordering.' : 'Demo data.',
    itineraries,
    expandedOriginIds: plan.expandedOriginIds,
    expandedDestinationIds: plan.expandedDestinationIds,
  };
}

function fareFor(scenario: RouteScenario, request: ItineraryFareRequest): ItineraryFare {
  const wanted = surchargeKey(
    Object.fromEntries(request.rides.map((ride) => [ride.legId, ride.surcharges])),
  );
  const hit = scenario.fares.find(
    (entry) =>
      entry.itineraryId === request.itineraryId && surchargeKey(entry.surcharges) === wanted,
  );
  if (hit !== undefined) {
    return { ...hit.fare, ticketType: request.ticketType, travelDate: request.travelDate };
  }
  return createUnpricedItineraryFare(
    {
      itineraryId: request.itineraryId,
      travelDate: request.travelDate,
      ticketType: request.ticketType,
      disclaimers: ['Demo data · 演示数据 · デモデータ'],
    },
    'MISSING_DATA',
    'The demo data has no fare for this seat combination.',
  );
}

function quoteFor(scenario: RouteScenario, request: FareQuoteRequest): FareQuote {
  const surcharge = request.surchargeType ?? 'none';
  const candidates = scenario.quotes.filter(
    (entry) =>
      entry.originStationId === request.originStationId &&
      entry.destinationStationId === request.destinationStationId &&
      entry.surchargeType === surcharge,
  );
  const hit =
    candidates.find((entry) => entry.ticketType === request.ticketType) ??
    candidates.find((entry) => entry.ticketType === undefined);
  if (hit !== undefined) {
    return { ...hit.quote, request };
  }
  return createUnpricedFareQuote(
    demoQuoteBase(request),
    'MISSING_DATA',
    'The demo data has no quote for this journey.',
  );
}

/** An in-page {@link RouteMessagePort} answering from a scenario after a short delay. */
export function createScenarioPort(scenario: RouteScenario): RouteMessagePort {
  const timers = new Map<string, ReturnType<typeof setTimeout>>();
  const latency = scenario.latencyMs ?? 20;
  const port: RouteMessagePort = {
    onmessage: null,
    postMessage(message) {
      const deliver = (response: RouteWorkerResponse) => {
        // Structured clone, exactly like a Worker boundary.
        const data = structuredClone(response);
        port.onmessage?.(new MessageEvent('message', { data }));
      };
      if (message.type === 'cancel') {
        const timer = timers.get(message.targetRequestId);
        if (timer !== undefined) {
          clearTimeout(timer);
          timers.delete(message.targetRequestId);
          setTimeout(() => deliver({ type: 'cancelled', requestId: message.targetRequestId }), 0);
        }
        return;
      }
      const response = answer(scenario, structuredClone(message));
      if (response === null) {
        return;
      }
      timers.set(
        message.requestId,
        setTimeout(() => {
          timers.delete(message.requestId);
          deliver(response);
        }, latency),
      );
    },
    terminate() {
      for (const timer of timers.values()) {
        clearTimeout(timer);
      }
      timers.clear();
    },
  };
  return port;
}

function isScenario(value: unknown): value is RouteScenario {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const s = value as Partial<RouteScenario>;
  return (
    typeof s.region === 'string' &&
    typeof s.networkVersion === 'string' &&
    Array.isArray(s.areas) &&
    Array.isArray(s.plans) &&
    Array.isArray(s.fares) &&
    Array.isArray(s.quotes)
  );
}

/** A demo {@link RouteService} over a scenario; always marked `preview`. */
export function scenarioRouteService(scenario: RouteScenario): RouteService {
  return routeServiceFromPort({
    regions: [scenario.region],
    createPort: () => createScenarioPort(scenario),
    loadAreas: (region) => Promise.resolve(region === scenario.region ? scenario.areas : []),
    preview: true,
    timeoutMs: 10_000,
    initTimeoutMs: 10_000,
  });
}

/** Reads `window.__SENKIRO_ROUTE_PREVIEW__`; `undefined` when absent or malformed. */
export function previewRouteService(scope: object = globalThis): RouteService | undefined {
  const injected: unknown = Reflect.get(scope, ROUTE_PREVIEW_GLOBAL);
  return isScenario(injected) ? scenarioRouteService(injected) : undefined;
}
