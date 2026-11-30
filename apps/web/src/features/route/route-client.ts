/**
 * Worker protocol client (spec §2.7): turns any `postMessage` / `onmessage` port — a
 * `Worker`, a `MessagePort`, or an in-page fake — into the {@link RouteService} the Route and
 * Tickets modules use.
 *
 * - Every request carries a fresh `requestId`; each response is validated with the frozen
 *   `parseRouteWorkerResponse` (Zod + honesty guards) before it reaches the UI, so a
 *   malformed or dishonest message is rejected instead of rendered.
 * - `init` is sent once; requests wait for `ready`, and a `ready` with another protocol
 *   version (or an `error` of code `protocol-mismatch`) fails every pending and future call.
 * - Each request has a timeout. A timed-out or cancelled request also sends `cancel` to the
 *   worker, and any late response for it is ignored.
 *
 * The real Worker entry lives in `apps/web/src/workers/` and is wired by `P2-W2`.
 */
import {
  type AppRegion,
  type FareQuote,
  type FareQuoteRequest,
  type ItineraryFare,
  type ItineraryFareRequest,
  parseRouteWorkerResponse,
  ROUTE_WORKER_PROTOCOL_VERSION,
  type RouteArea,
  type RoutePlanResult,
  type RouteQuery,
  type RouteWorkerErrorCode,
  type RouteWorkerRequest,
  type RouteWorkerResponse,
} from '@senkiro/contracts';
import type { RouteService, RouteServiceCall } from '../../slots/slots.tsx';

/** Anything that speaks structured-clone messages, such as `Worker` or `MessagePort`. */
export interface RouteMessagePort {
  postMessage(message: RouteWorkerRequest): void;
  onmessage: ((event: MessageEvent) => unknown) | null;
  /** Called on `dispose()` when present (`Worker.terminate`, `MessagePort.close`). */
  terminate?: () => void;
}

export type RouteServiceErrorCode =
  | RouteWorkerErrorCode
  | 'timeout'
  | 'cancelled'
  | 'disposed'
  | 'unexpected-response';

export class RouteServiceError extends Error {
  readonly code: RouteServiceErrorCode;

  constructor(code: RouteServiceErrorCode, message: string) {
    super(message);
    this.name = 'RouteServiceError';
    this.code = code;
  }
}

export function isRouteServiceError(
  value: unknown,
  code?: RouteServiceErrorCode,
): value is RouteServiceError {
  return value instanceof RouteServiceError && (code === undefined || value.code === code);
}

export interface RouteReadyInfo {
  region: AppRegion;
  networkVersion: string;
  buildMs: number;
}

export interface RouteWorkerClientOptions {
  region: AppRegion;
  /** Per-request timeout (default 20 s). */
  timeoutMs?: number;
  /** Timeout for the `init` → `ready` handshake (default 30 s; building the index). */
  initTimeoutMs?: number;
  /** Request ID factory (tests); defaults to a per-client counter. */
  createId?: () => string;
}

export interface RouteWorkerClient {
  readonly ready: Promise<RouteReadyInfo>;
  plan(query: RouteQuery): RouteServiceCall<RoutePlanResult>;
  fare(request: ItineraryFareRequest): RouteServiceCall<ItineraryFare>;
  quote(request: FareQuoteRequest): RouteServiceCall<FareQuote>;
  cancel(id: string): void;
  /** Rejects everything still pending and detaches from the port. */
  dispose(): void;
}

type ExpectedType = 'plan-result' | 'fare-result' | 'quote-result';

interface Pending {
  expected: ExpectedType | 'ready';
  resolve: (response: RouteWorkerResponse) => void;
  reject: (error: RouteServiceError) => void;
  timer: ReturnType<typeof setTimeout> | undefined;
}

let clientCounter = 0;

export function createRouteWorkerClient(
  port: RouteMessagePort,
  options: RouteWorkerClientOptions,
): RouteWorkerClient {
  clientCounter += 1;
  const prefix = `rc${clientCounter.toString(36)}`;
  let counter = 0;
  const nextId = () => {
    counter += 1;
    return `${prefix}-${counter.toString(36)}`;
  };
  const createId = options.createId ?? nextId;
  const timeoutMs = options.timeoutMs ?? 20_000;
  const initTimeoutMs = options.initTimeoutMs ?? 30_000;
  const pending = new Map<string, Pending>();
  /** Set once the client can no longer serve requests (protocol mismatch, disposed). */
  let fatal: RouteServiceError | null = null;

  const settle = (id: string): Pending | undefined => {
    const entry = pending.get(id);
    if (entry !== undefined) {
      pending.delete(id);
      clearTimeout(entry.timer);
    }
    return entry;
  };

  const failAll = (error: RouteServiceError) => {
    fatal ??= error;
    for (const id of [...pending.keys()]) {
      settle(id)?.reject(error);
    }
  };

  const post = (message: RouteWorkerRequest) => {
    try {
      port.postMessage(message);
      return true;
    } catch (error) {
      return error instanceof Error ? error.message : String(error);
    }
  };

  port.onmessage = (event: MessageEvent) => {
    const response = parseRouteWorkerResponse(event.data);
    const rawId: unknown =
      typeof event.data === 'object' && event.data !== null
        ? Reflect.get(event.data, 'requestId')
        : undefined;
    if (response === null) {
      // A message we cannot trust: fail its request (if we can tell which) instead of
      // rendering it, and ignore anything else.
      if (typeof rawId === 'string') {
        const entry = settle(rawId);
        const version: unknown = Reflect.get(event.data as object, 'protocolVersion');
        if (entry?.expected === 'ready' && version !== ROUTE_WORKER_PROTOCOL_VERSION) {
          // A `ready` of another protocol version cannot pass the v1 schema.
          entry.reject(
            new RouteServiceError(
              'protocol-mismatch',
              `route worker speaks protocol ${String(version)}, expected ${ROUTE_WORKER_PROTOCOL_VERSION}`,
            ),
          );
          return;
        }
        entry?.reject(
          new RouteServiceError('invalid-message', 'route worker sent an invalid response'),
        );
      }
      return;
    }
    const entry = settle(response.requestId);
    if (entry === undefined) {
      return; // Late answer for a cancelled / timed-out request.
    }
    if (response.type === 'error') {
      const error = new RouteServiceError(response.code, response.message);
      entry.reject(error);
      if (response.code === 'protocol-mismatch') {
        failAll(error);
      }
      return;
    }
    if (response.type === 'cancelled') {
      entry.reject(new RouteServiceError('cancelled', 'request was cancelled'));
      return;
    }
    if (response.type !== entry.expected) {
      entry.reject(
        new RouteServiceError(
          'unexpected-response',
          `expected ${entry.expected}, received ${response.type}`,
        ),
      );
      return;
    }
    entry.resolve(response);
  };

  const track = (
    id: string,
    expected: Pending['expected'],
    ms: number,
    onTimeout: () => void,
  ): Promise<RouteWorkerResponse> =>
    new Promise<RouteWorkerResponse>((resolve, reject) => {
      const timer = setTimeout(() => {
        if (settle(id) !== undefined) {
          onTimeout();
          reject(new RouteServiceError('timeout', `route worker did not answer within ${ms} ms`));
        }
      }, ms);
      pending.set(id, { expected, resolve, reject, timer });
    });

  const initId = createId();
  const ready: Promise<RouteReadyInfo> = track(initId, 'ready', initTimeoutMs, () => {
    failAll(new RouteServiceError('timeout', 'route worker did not become ready'));
  }).then((response) => {
    if (response.type !== 'ready') {
      throw new RouteServiceError('unexpected-response', `expected ready, got ${response.type}`);
    }
    if (response.protocolVersion !== ROUTE_WORKER_PROTOCOL_VERSION) {
      const error = new RouteServiceError(
        'protocol-mismatch',
        `route worker speaks protocol ${String(response.protocolVersion)}`,
      );
      failAll(error);
      throw error;
    }
    if (response.region !== options.region) {
      const error = new RouteServiceError(
        'unsupported-region',
        `route worker is ready for ${response.region}, not ${options.region}`,
      );
      failAll(error);
      throw error;
    }
    return {
      region: response.region,
      networkVersion: response.networkVersion,
      buildMs: response.buildMs,
    };
  });
  ready.catch((error: unknown) => {
    failAll(isRouteServiceError(error) ? error : new RouteServiceError('internal', String(error)));
  });
  const initSent = post({
    type: 'init',
    requestId: initId,
    protocolVersion: ROUTE_WORKER_PROTOCOL_VERSION,
    region: options.region,
  });
  if (initSent !== true) {
    settle(initId)?.reject(new RouteServiceError('internal', initSent));
  }

  /** Ids cancelled before their request was posted (still waiting for `ready`). */
  const cancelledEarly = new Set<string>();

  function request<T>(
    expected: ExpectedType,
    build: (requestId: string) => RouteWorkerRequest,
    pick: (response: RouteWorkerResponse) => T,
  ): RouteServiceCall<T> {
    const id = createId();
    const result = ready.then(() => {
      if (fatal !== null) {
        throw fatal;
      }
      if (cancelledEarly.delete(id)) {
        throw new RouteServiceError('cancelled', 'request was cancelled');
      }
      const answer = track(id, expected, timeoutMs, () => {
        post({ type: 'cancel', requestId: createId(), targetRequestId: id });
      });
      const sent = post(build(id));
      if (sent !== true) {
        settle(id)?.reject(new RouteServiceError('internal', sent));
      }
      return answer.then(pick);
    });
    return { id, result };
  }

  return {
    ready,
    plan: (query) =>
      request(
        'plan-result',
        (requestId) => ({ type: 'plan', requestId, query }),
        (response) => (response as Extract<RouteWorkerResponse, { type: 'plan-result' }>).result,
      ),
    fare: (fareRequest) =>
      request(
        'fare-result',
        (requestId) => ({ type: 'fare', requestId, request: fareRequest }),
        (response) => (response as Extract<RouteWorkerResponse, { type: 'fare-result' }>).fare,
      ),
    quote: (quoteRequest) =>
      request(
        'quote-result',
        (requestId) => ({ type: 'quote', requestId, request: quoteRequest }),
        (response) => (response as Extract<RouteWorkerResponse, { type: 'quote-result' }>).quote,
      ),
    cancel(id) {
      const entry = settle(id);
      if (entry === undefined) {
        cancelledEarly.add(id);
        return;
      }
      post({ type: 'cancel', requestId: createId(), targetRequestId: id });
      entry.reject(new RouteServiceError('cancelled', 'request was cancelled'));
    },
    dispose() {
      failAll(new RouteServiceError('disposed', 'route client was disposed'));
      port.onmessage = null;
      port.terminate?.();
    },
  };
}

export interface RouteServiceFromPortOptions extends Omit<RouteWorkerClientOptions, 'region'> {
  /** Regions the worker can serve (Phase 2: `['kansai']`, D2-08). */
  regions: readonly AppRegion[];
  /** Creates one port (Worker) per region, lazily on first use. */
  createPort: (region: AppRegion) => RouteMessagePort;
  /** Shopping-area catalogue, loaded on the main thread (it is not part of the protocol). */
  loadAreas: (region: AppRegion) => Promise<readonly RouteArea[]>;
  preview?: boolean;
}

/**
 * Adapts per-region Worker ports to the {@link RouteService} slot. The region of a request
 * comes from `query.region` for `plan`; `fare` and `quote` go to the first region (Phase 2
 * plans Kansai only).
 */
export function routeServiceFromPort(options: RouteServiceFromPortOptions): RouteService {
  const clients = new Map<AppRegion, RouteWorkerClient>();
  const owner = new Map<string, RouteWorkerClient>();
  const clientFor = (region: AppRegion): RouteWorkerClient => {
    let client = clients.get(region);
    if (client === undefined) {
      client = createRouteWorkerClient(options.createPort(region), { ...options, region });
      clients.set(region, client);
    }
    return client;
  };
  const remember = <T>(client: RouteWorkerClient, call: RouteServiceCall<T>) => {
    owner.set(call.id, client);
    const forget = () => owner.delete(call.id);
    call.result.then(forget, forget);
    return call;
  };
  const defaultRegion = options.regions[0] ?? 'kansai';
  return {
    regions: options.regions,
    ...(options.preview === true ? { preview: true } : {}),
    loadAreas: options.loadAreas,
    plan: (query) => {
      const client = clientFor(query.region);
      return remember(client, client.plan(query));
    },
    fare: (fareRequest) => {
      const client = clientFor(defaultRegion);
      return remember(client, client.fare(fareRequest));
    },
    quote: (quoteRequest) => {
      const client = clientFor(defaultRegion);
      return remember(client, client.quote(quoteRequest));
    },
    cancel: (id) => owner.get(id)?.cancel(id),
  };
}
