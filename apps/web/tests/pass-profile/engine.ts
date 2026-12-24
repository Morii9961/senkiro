/** The calculations of the pass Worker with the published data, run in the test itself. */
import { kansaiTrackGraph } from '@senkiro/data-kansai';
import { kantoPreviewAtlasBundle } from '@senkiro/data-kansai/kanto-preview';
import { kansaiRouteNetwork } from '@senkiro/data-kansai/route';
import { createPassEngine } from '../../src/features/passes/pass-engine.ts';

export const passEngine = createPassEngine({
  kansai: () => Promise.resolve({ graph: kansaiTrackGraph, routes: kansaiRouteNetwork }),
  kanto: () => Promise.resolve(kantoPreviewAtlasBundle.trackGraph),
});
