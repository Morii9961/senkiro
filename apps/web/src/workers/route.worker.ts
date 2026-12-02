import type { AppRegion, ServiceFareProducts, SkId } from '@senkiro/contracts';
import { TrackGraphIndex } from '@senkiro/domain-core';
import {
  calculateFareQuote,
  calculateItineraryFare,
  createFareEngineContext,
  type FareEngineContext,
  type ItineraryFareContext,
} from '@senkiro/fare-engine';
import { createKansaiFarePacks } from '@senkiro/fare-engine/packs/kansai';
import {
  buildRouteNetwork,
  createRouteWorkerHandler,
  hubTransferProfiles,
  type RouteNetwork,
} from '@senkiro/route-engine';

let network: Promise<RouteNetwork> | undefined;
let fareEngineContext: FareEngineContext;
let fareContext: ItineraryFareContext;

async function loadKansaiNetwork(): Promise<RouteNetwork> {
  const [{ kansaiTrackGraph }, { kansaiRouteNetwork }] = await Promise.all([
    import('@senkiro/data-kansai'),
    import('@senkiro/data-kansai/route'),
  ]);
  const graph = new TrackGraphIndex(kansaiTrackGraph);
  const serviceFareProducts = new Map<SkId<'service'>, ServiceFareProducts>();
  const { serviceGraph, areas } = kansaiRouteNetwork;
  for (const { id, fareProducts } of serviceGraph.servicePatterns) {
    if (fareProducts !== undefined) {
      serviceFareProducts.set(id, fareProducts);
    }
  }
  const built = buildRouteNetwork({
    region: 'kansai',
    trackGraph: kansaiTrackGraph,
    serviceGraph,
    areas,
    hubTransferProfiles,
  });
  fareEngineContext = createFareEngineContext(graph, createKansaiFarePacks(graph));
  fareContext = { ...fareEngineContext, serviceFareProducts };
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
  quoteCalculator: (req) => calculateFareQuote(req, fareEngineContext),
});

self.onmessage = (event: MessageEvent<unknown>) => {
  void handle(event.data).then((response) => self.postMessage(response));
};
