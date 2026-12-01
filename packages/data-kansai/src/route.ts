import type { ServiceGraph } from '@senkiro/contracts';
import { kansaiThroughServices } from './kansai/generated/kansai-meta.ts';
import { kansaiRouteAreas } from './kansai/route-areas.ts';
import { kansaiServiceFrequencies } from './kansai/route-frequencies.ts';
import { kansaiServicePatterns } from './kansai/route-services.ts';

export { kansaiRouteAreas } from './kansai/route-areas.ts';
export { kansaiRouteSources } from './kansai/route-sources.ts';

const serviceGraph: ServiceGraph = {
  servicePatterns: kansaiServicePatterns,
  trips: [],
  stopTimes: [],
  throughServices: [...kansaiThroughServices],
  frequencies: kansaiServiceFrequencies,
};

export const kansaiRouteNetwork = { serviceGraph, areas: kansaiRouteAreas };
