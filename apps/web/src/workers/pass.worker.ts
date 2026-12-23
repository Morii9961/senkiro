import { createPassEngine } from '../features/passes/pass-engine.ts';
import type { PassWorkerRequest, PassWorkerResponse } from '../features/passes/pass-service.ts';

const engine = createPassEngine({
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

self.onmessage = async ({ data }: MessageEvent<PassWorkerRequest>) => {
  let response: PassWorkerResponse;
  try {
    const method = engine[data.method] as (...args: unknown[]) => Promise<unknown>;
    response = { id: data.id, ok: true, value: await method(...data.args) };
  } catch (error) {
    response = {
      id: data.id,
      ok: false,
      message: error instanceof Error ? error.message : String(error),
    };
  }
  self.postMessage(response);
};
