import {
  parseRouteWorkerResponse,
  type RouteQuery,
  type RouteWorkerRequest,
  type RouteWorkerResponse,
} from '@senkiro/contracts';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  lazyPreviewRouteService,
  lazyRouteService,
} from '../src/features/route/lazy-route-service.ts';
import {
  previewRouteService,
  ROUTE_PREVIEW_GLOBAL,
  scenarioRouteService,
  sortItineraries,
} from '../src/features/route/preview-port.ts';
import {
  createRouteWorkerClient,
  isRouteServiceError,
  type RouteMessagePort,
  routeServiceFromPort,
} from '../src/features/route/route-client.ts';
import { AREAS, DEMO_ROUTE_SCENARIO, IDS } from './fixtures/route-scenario.ts';

/** A port whose worker side the test drives by hand. */
class FakePort implements RouteMessagePort {
  onmessage: ((event: MessageEvent) => unknown) | null = null;
  sent: RouteWorkerRequest[] = [];
  terminated = false;
  postMessage(message: RouteWorkerRequest): void {
    this.sent.push(structuredClone(message));
  }
  terminate(): void {
    this.terminated = true;
  }
  reply(data: unknown): void {
    this.onmessage?.(new MessageEvent('message', { data: structuredClone(data) }));
  }
  last(type: RouteWorkerRequest['type']): RouteWorkerRequest {
    const found = this.sent.findLast((message) => message.type === type);
    if (found === undefined) {
      throw new Error(`no ${type} sent`);
    }
    return found;
  }
  ready(protocolVersion: number = 1, region = 'kansai'): void {
    this.reply({
      type: 'ready',
      requestId: this.last('init').requestId,
      protocolVersion,
      region,
      networkVersion: 'test-net',
      buildMs: 3,
    });
  }
}

const QUERY: RouteQuery = {
  region: 'kansai',
  origin: { kind: 'area', areaId: AREAS.umeda },
  destination: { kind: 'area', areaId: AREAS.shijo },
  time: { kind: 'any_time', date: '2026-12-05' },
  sort: 'fastest',
  ticketType: 'ic_card',
  maxTransfers: 3,
  maxItineraries: 8,
  allowShinkansen: true,
  allowSurchargeTrains: true,
  transferAllowance: 'standard',
};

const PLAN = DEMO_ROUTE_SCENARIO.plans[0];
if (PLAN === undefined) {
  throw new Error('fixture has no plan');
}

function planResult(requestId: string): RouteWorkerResponse {
  return {
    type: 'plan-result',
    requestId,
    result: {
      query: QUERY,
      status: 'OK',
      statusReason: 'ok',
      itineraries: PLAN?.itineraries ?? [],
      expandedOriginIds: [],
      expandedDestinationIds: [],
      networkVersion: 'test-net',
      computeMs: 1,
    },
  };
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

afterEach(() => {
  vi.useRealTimers();
});

describe('route demo fixture', () => {
  it('passes the frozen Worker response validation (itineraries, fares, quotes)', () => {
    const plan = parseRouteWorkerResponse(planResult('x'));
    expect(plan?.type).toBe('plan-result');
    for (const entry of DEMO_ROUTE_SCENARIO.fares) {
      expect(
        parseRouteWorkerResponse({ type: 'fare-result', requestId: 'f', fare: entry.fare }),
      ).not.toBeNull();
    }
    for (const entry of DEMO_ROUTE_SCENARIO.quotes) {
      expect(
        parseRouteWorkerResponse({ type: 'quote-result', requestId: 'q', quote: entry.quote }),
      ).not.toBeNull();
    }
  });

  it('orders itineraries by the four spec §3.3 strategies', () => {
    const list = PLAN?.itineraries ?? [];
    expect(sortItineraries(list, 'fastest').map((it) => it.id)).toEqual([
      IDS.hankyu,
      IDS.jrSubway,
      IDS.shinkansen,
      IDS.keihan,
    ]);
    expect(sortItineraries(list, 'fewest_transfers')[0]?.id).toBe(IDS.hankyu);
    // Unknown totals go last.
    expect(sortItineraries(list, 'cheapest').at(-1)?.id).toBe(IDS.keihan);
    const stepFree = sortItineraries(list, 'step_free');
    expect(stepFree.map((it) => it.stepFree)).toEqual([true, true, null, null]);
  });
});

describe('createRouteWorkerClient', () => {
  it('handshakes with init, then sends plan and resolves the validated result', async () => {
    const port = new FakePort();
    const client = createRouteWorkerClient(port, { region: 'kansai' });
    expect(port.sent[0]).toMatchObject({ type: 'init', protocolVersion: 1, region: 'kansai' });
    const call = client.plan(QUERY);
    await flush();
    // Nothing is posted before `ready`.
    expect(port.sent.filter((m) => m.type === 'plan')).toHaveLength(0);
    port.ready();
    await expect(client.ready).resolves.toMatchObject({ networkVersion: 'test-net' });
    await flush();
    const plan = port.last('plan');
    expect(plan.requestId).toBe(call.id);
    port.reply(planResult(call.id));
    const result = await call.result;
    expect(result.itineraries.map((it) => it.id)).toEqual(PLAN?.itineraries.map((it) => it.id));
  });

  it('fails every call on a protocol version mismatch', async () => {
    const port = new FakePort();
    const client = createRouteWorkerClient(port, { region: 'kansai' });
    const call = client.plan(QUERY);
    port.ready(2);
    await expect(call.result).rejects.toSatisfy((e) => isRouteServiceError(e, 'protocol-mismatch'));
    await expect(client.quote({} as never).result).rejects.toSatisfy((e) =>
      isRouteServiceError(e, 'protocol-mismatch'),
    );
  });

  it('rejects with the worker error code', async () => {
    const port = new FakePort();
    const client = createRouteWorkerClient(port, { region: 'kansai' });
    port.ready();
    const call = client.plan(QUERY);
    await flush();
    port.reply({ type: 'error', requestId: call.id, code: 'internal', message: 'boom' });
    await expect(call.result).rejects.toSatisfy((e) => isRouteServiceError(e, 'internal'));
  });

  it('rejects a malformed or dishonest response instead of passing it on', async () => {
    const port = new FakePort();
    const client = createRouteWorkerClient(port, { region: 'kansai' });
    port.ready();
    const call = client.fare({} as never);
    await flush();
    const fare = DEMO_ROUTE_SCENARIO.fares[0]?.fare;
    // A non-OK fare that still shows a total violates the honesty guard.
    port.reply({
      type: 'fare-result',
      requestId: call.id,
      fare: { ...fare, status: 'MISSING_DATA', statusReason: 'x' },
    });
    await expect(call.result).rejects.toSatisfy((e) => isRouteServiceError(e, 'invalid-message'));
  });

  it('rejects a response of the wrong type', async () => {
    const port = new FakePort();
    const client = createRouteWorkerClient(port, { region: 'kansai' });
    port.ready();
    const call = client.quote({} as never);
    await flush();
    port.reply(planResult(call.id));
    await expect(call.result).rejects.toSatisfy((e) =>
      isRouteServiceError(e, 'unexpected-response'),
    );
  });

  it('times out, tells the worker to cancel, and ignores the late answer', async () => {
    vi.useFakeTimers();
    const port = new FakePort();
    const client = createRouteWorkerClient(port, { region: 'kansai', timeoutMs: 1000 });
    port.ready();
    const call = client.plan(QUERY);
    const settled = call.result.catch((error: unknown) => error);
    await vi.advanceTimersByTimeAsync(0);
    await vi.advanceTimersByTimeAsync(1001);
    expect(isRouteServiceError(await settled, 'timeout')).toBe(true);
    expect(port.last('cancel')).toMatchObject({ targetRequestId: call.id });
    expect(() => port.reply(planResult(call.id))).not.toThrow();
  });

  it('cancels a request in flight and one still waiting for ready', async () => {
    const port = new FakePort();
    const client = createRouteWorkerClient(port, { region: 'kansai' });
    const early = client.plan(QUERY);
    client.cancel(early.id);
    port.ready();
    await expect(early.result).rejects.toSatisfy((e) => isRouteServiceError(e, 'cancelled'));
    expect(port.sent.filter((m) => m.type === 'plan')).toHaveLength(0);

    const call = client.plan(QUERY);
    await flush();
    client.cancel(call.id);
    await expect(call.result).rejects.toSatisfy((e) => isRouteServiceError(e, 'cancelled'));
    expect(port.last('cancel')).toMatchObject({ targetRequestId: call.id });
  });

  it('rejects pending calls and terminates the port on dispose', async () => {
    const port = new FakePort();
    const client = createRouteWorkerClient(port, { region: 'kansai' });
    port.ready();
    const call = client.plan(QUERY);
    await flush();
    client.dispose();
    await expect(call.result).rejects.toSatisfy((e) => isRouteServiceError(e, 'disposed'));
    expect(port.terminated).toBe(true);
    expect(port.onmessage).toBeNull();
  });
});

describe('routeServiceFromPort', () => {
  it('creates one port per region lazily and routes cancel to the owning client', async () => {
    const ports: FakePort[] = [];
    const service = routeServiceFromPort({
      regions: ['kansai'],
      createPort: () => {
        const port = new FakePort();
        ports.push(port);
        return port;
      },
      loadAreas: () => Promise.resolve([]),
    });
    expect(ports).toHaveLength(0);
    const call = service.plan(QUERY);
    expect(ports).toHaveLength(1);
    ports[0]?.ready();
    await flush();
    service.cancel(call.id);
    await expect(call.result).rejects.toSatisfy((e) => isRouteServiceError(e, 'cancelled'));
    service.quote({} as never);
    expect(ports).toHaveLength(1);
  });
});

describe('previewRouteService (demo-data seam)', () => {
  it('is absent without the global and always marked as preview with it', async () => {
    expect(previewRouteService({})).toBeUndefined();
    expect(previewRouteService({ [ROUTE_PREVIEW_GLOBAL]: { region: 'kansai' } })).toBeUndefined();
    const service = previewRouteService({ [ROUTE_PREVIEW_GLOBAL]: DEMO_ROUTE_SCENARIO });
    expect(service?.preview).toBe(true);
    expect(service?.regions).toEqual(['kansai']);
    await expect(service?.loadAreas('kansai')).resolves.toHaveLength(3);
    const result = await service?.plan(QUERY).result;
    expect(result?.status).toBe('OK');
    expect(result?.itineraries).toHaveLength(4);
  });
});

describe('lazyRouteService', () => {
  it('loads the implementation once, on first use, and forwards calls', async () => {
    let loads = 0;
    const service = lazyRouteService({ regions: ['kansai'], preview: true }, () => {
      loads += 1;
      return Promise.resolve(scenarioRouteService(DEMO_ROUTE_SCENARIO));
    });
    expect(loads).toBe(0);
    expect(service.preview).toBe(true);
    const first = await service.plan(QUERY).result;
    await service.plan(QUERY).result;
    expect(first.itineraries).toHaveLength(4);
    expect(loads).toBe(1);
  });

  it('cancels a call issued before the implementation has loaded', async () => {
    const service = lazyRouteService({ regions: ['kansai'] }, () =>
      Promise.resolve(scenarioRouteService(DEMO_ROUTE_SCENARIO)),
    );
    const call = service.plan(QUERY);
    service.cancel(call.id);
    await expect(call.result).rejects.toSatisfy((e) => isRouteServiceError(e, 'cancelled'));
  });

  it('exists only when a scenario-shaped global is present', () => {
    expect(lazyPreviewRouteService({})).toBeUndefined();
    expect(lazyPreviewRouteService({ [ROUTE_PREVIEW_GLOBAL]: { region: 'mars' } })).toBeUndefined();
    expect(
      lazyPreviewRouteService({ [ROUTE_PREVIEW_GLOBAL]: DEMO_ROUTE_SCENARIO })?.regions,
    ).toEqual(['kansai']);
  });
});
