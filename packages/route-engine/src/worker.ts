import {
  type AppRegion,
  assertHonestFareQuote,
  assertHonestItineraryFare,
  createUnpricedFareQuote,
  createUnpricedItineraryFare,
  type FareQuote,
  type FareQuoteRequest,
  parseRouteWorkerRequest,
  ROUTE_WORKER_PROTOCOL_VERSION,
  type RouteWorkerErrorCode,
  type RouteWorkerRequest,
  type RouteWorkerResponse,
} from '@senkiro/contracts';
import { stableHash } from './hash.ts';
import type { FareCalculator, ResolveFareProducts } from './itinerary.ts';
import { buildRouteNetwork, type RouteNetwork, type RouteNetworkInput } from './network.ts';
import { planRoute } from './plan.ts';

export type QuoteCalculator = (request: FareQuoteRequest) => FareQuote | Promise<FareQuote>;

export interface RouteWorkerOptions {
  loadNetwork: (
    region: AppRegion,
  ) => RouteNetworkInput | RouteNetwork | Promise<RouteNetworkInput | RouteNetwork>;
  fareCalculator?: FareCalculator;
  resolveFareProducts?: ResolveFareProducts;
  quoteCalculator?: QuoteCalculator;
}

interface PendingRequest {
  cancelled: boolean;
  cancel: () => void;
}

const error = (
  requestId: string,
  code: RouteWorkerErrorCode,
  message: string,
): RouteWorkerResponse => ({ type: 'error', requestId, code, message });

const cancelled = (requestId: string): RouteWorkerResponse => ({ type: 'cancelled', requestId });

function invalidMessage(value: unknown): RouteWorkerResponse {
  let requestId = '';
  if (typeof value === 'object' && value !== null) {
    try {
      const own = (key: string): unknown => Object.getOwnPropertyDescriptor(value, key)?.value;
      const id = own('requestId');
      requestId = typeof id === 'string' ? id : '';
      const version = own('protocolVersion');
      if (
        own('type') === 'init' &&
        typeof id === 'string' &&
        typeof version === 'number' &&
        Number.isInteger(version) &&
        version !== ROUTE_WORKER_PROTOCOL_VERSION
      ) {
        return error(requestId, 'protocol-mismatch', 'Unsupported route Worker protocol version.');
      }
    } catch {
      // A malformed value can also reject property inspection.
    }
  }
  return error(requestId, 'invalid-message', 'Invalid route Worker request.');
}

function unpricedQuote(request: FareQuoteRequest): FareQuote {
  return createUnpricedFareQuote(
    {
      id: `sk:quote:route-engine:${stableHash(request)}`,
      request,
      isSyntheticTariff: false,
      tariffDisclaimer: null,
      actualPath: null,
      billedPath: null,
      validityDays: null,
      stopoverAllowed: null,
      ruleVersionUsed: null,
      provenance: { sourceIds: [], dataNature: 'unknown', lastVerifiedAt: null },
    },
    'UNSUPPORTED',
    'No fare quote calculator was supplied.',
  );
}

export function createRouteWorkerHandler({
  loadNetwork,
  fareCalculator,
  quoteCalculator,
  resolveFareProducts,
}: RouteWorkerOptions): (value: unknown) => Promise<RouteWorkerResponse> {
  let network: RouteNetwork | undefined;
  let initSequence = 0;
  let installedSequence = 0;
  const pending = new Map<string, PendingRequest>();

  async function perform(
    request: Exclude<RouteWorkerRequest, { type: 'cancel' }>,
    state: PendingRequest,
  ): Promise<RouteWorkerResponse> {
    const { requestId } = request;
    if (state.cancelled) {
      return cancelled(requestId);
    }
    if (request.type === 'init') {
      if (request.region !== 'kansai') {
        return error(requestId, 'unsupported-region', 'Phase 2 route planning supports Kansai.');
      }
      const sequence = ++initSequence;
      const started = Date.now();
      const loaded = await loadNetwork(request.region);
      if (state.cancelled) {
        return cancelled(requestId);
      }
      if (loaded.region !== request.region) {
        return error(
          requestId,
          'unsupported-region',
          'The loaded network does not match the requested region.',
        );
      }
      const built = 'networkVersion' in loaded ? loaded : buildRouteNetwork(loaded);
      if (sequence >= installedSequence) {
        network = built;
        installedSequence = sequence;
      }
      return {
        type: 'ready',
        requestId,
        protocolVersion: ROUTE_WORKER_PROTOCOL_VERSION,
        region: built.region,
        networkVersion: built.networkVersion,
        buildMs: Date.now() - started,
      };
    }

    if (network === undefined) {
      return error(requestId, 'not-initialized', 'Initialize the route network first.');
    }

    switch (request.type) {
      case 'plan':
        return {
          type: 'plan-result',
          requestId,
          result: planRoute(network, request.query, {
            ...(fareCalculator === undefined ? {} : { fareCalculator }),
            ...(resolveFareProducts === undefined ? {} : { resolveFareProducts }),
          }),
        };
      case 'fare': {
        const fare =
          fareCalculator?.(request.request) ??
          createUnpricedItineraryFare(
            request.request,
            'UNSUPPORTED',
            'No itinerary fare calculator was supplied.',
          );
        assertHonestItineraryFare(fare);
        return { type: 'fare-result', requestId, fare };
      }
      case 'quote': {
        const quote =
          quoteCalculator === undefined
            ? unpricedQuote(request.request)
            : await quoteCalculator(request.request);
        assertHonestFareQuote(quote);
        return { type: 'quote-result', requestId, quote };
      }
    }
  }

  return async (value) => {
    const request = parseRouteWorkerRequest(value);
    if (request === null) {
      return invalidMessage(value);
    }
    const { requestId } = request;
    if (pending.has(requestId)) {
      return error(requestId, 'invalid-message', 'The request ID is already pending.');
    }
    if (request.type === 'cancel') {
      pending.get(request.targetRequestId)?.cancel();
      return cancelled(requestId);
    }

    const state: PendingRequest = { cancelled: false, cancel: () => {} };
    const cancellation = new Promise<RouteWorkerResponse>((resolve) => {
      state.cancel = () => {
        state.cancelled = true;
        resolve(cancelled(requestId));
      };
    });
    pending.set(requestId, state);
    const work = Promise.resolve().then(() => perform(request, state));
    try {
      const response = await Promise.race([work, cancellation]);
      return state.cancelled ? cancelled(requestId) : response;
    } catch {
      return state.cancelled
        ? cancelled(requestId)
        : error(requestId, 'internal', 'The route Worker request failed.');
    } finally {
      pending.delete(requestId);
    }
  };
}
