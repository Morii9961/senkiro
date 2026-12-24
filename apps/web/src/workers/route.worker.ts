import type { AppRegion } from '@senkiro/contracts';
import { TrackGraphIndex } from '@senkiro/domain-core';
import {
  calculateFareQuote,
  calculateItineraryFare,
  type ItineraryFareContext,
} from '@senkiro/fare-engine';
import {
  createKansaiItineraryFareContext,
  kansaiFareProductsForDate,
} from '@senkiro/fare-engine/packs/kansai';
import {
  buildRouteNetwork,
  createRouteWorkerHandler,
  hubTransferProfiles,
  type RouteNetwork,
} from '@senkiro/route-engine';
import type { PassService } from '../features/passes/pass-engine.ts';
import {
  PASS_WORKER_NAME,
  type PassWorkerRequest,
  type PassWorkerResponse,
} from '../features/passes/pass-worker-protocol.ts';

let network: Promise<RouteNetwork> | undefined;
let fareContext: ItineraryFareContext;

async function loadKansaiNetwork(): Promise<RouteNetwork> {
  const [{ kansaiTrackGraph }, { kansaiRouteNetwork }] = await Promise.all([
    import('@senkiro/data-kansai'),
    import('@senkiro/data-kansai/route'),
  ]);
  const graph = new TrackGraphIndex(kansaiTrackGraph);
  const { serviceGraph, areas } = kansaiRouteNetwork;
  const built = buildRouteNetwork({
    region: 'kansai',
    trackGraph: kansaiTrackGraph,
    serviceGraph,
    areas,
    hubTransferProfiles,
  });
  fareContext = createKansaiItineraryFareContext(graph, serviceGraph.servicePatterns);
  return built;
}

function loadNetwork(region: AppRegion): Promise<RouteNetwork> {
  // The handler rejects unsupported regions before loading a network.
  if (region !== 'kansai') {
    throw new Error(`No route network published for ${region}.`);
  }
  network ??= loadKansaiNetwork();
  return network;
}

const handle = createRouteWorkerHandler({
  loadNetwork,
  fareCalculator: (req) => calculateItineraryFare(req, fareContext),
  quoteCalculator: (req) => calculateFareQuote(req, fareContext),
  resolveFareProducts: kansaiFareProductsForDate,
});

async function loadPassEngine(): Promise<PassService> {
  const { createPassEngine } = await import('../features/passes/pass-engine.ts');
  return createPassEngine({
    kansai: async () => {
      const [{ kansaiTrackGraph }, { kansaiRouteNetwork }] = await Promise.all([
        import('@senkiro/data-kansai'),
        import('@senkiro/data-kansai/route'),
      ]);
      return { graph: kansaiTrackGraph, routes: kansaiRouteNetwork };
    },
    kanto: async () =>
      (await import('@senkiro/data-kansai/kanto-preview')).kantoPreviewAtlasBundle.trackGraph,
  });
}

let passEngine: Promise<PassService> | undefined;

async function answerPass({ id, method, args }: PassWorkerRequest): Promise<PassWorkerResponse> {
  try {
    passEngine ??= loadPassEngine();
    const run = (await passEngine)[method] as (...args: unknown[]) => Promise<unknown>;
    return { id, ok: true, value: await run(...args) };
  } catch (error) {
    return { id, ok: false, message: error instanceof Error ? error.message : String(error) };
  }
}

/** The page names the instance it starts for passes, so their long sums never hold up a search. */
if (self.name === PASS_WORKER_NAME) {
  self.onmessage = async ({ data }: MessageEvent<PassWorkerRequest>) => {
    self.postMessage(await answerPass(data));
  };
} else {
  self.onmessage = (event: MessageEvent<unknown>) => {
    void handle(event.data).then((response) => self.postMessage(response));
  };
}
