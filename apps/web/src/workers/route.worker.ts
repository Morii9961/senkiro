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

self.onmessage = (event: MessageEvent<unknown>) => {
  void handle(event.data).then((response) => self.postMessage(response));
};
