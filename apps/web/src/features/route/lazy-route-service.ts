/**
 * A {@link RouteService} whose implementation is imported on first use, so the Worker
 * client, the protocol validators and any demo scenario code stay out of the shell entry
 * chunk. Call IDs are issued here and mapped to the inner service's IDs, so `cancel(id)`
 * works even before the implementation has loaded.
 */
import type { AppRegion } from '@senkiro/contracts';
import type { RouteService, RouteServiceCall } from '../../slots/slots.tsx';
import { RouteServiceError } from './route-errors.ts';

/** Global a test or preview harness may set to inject a demo route scenario. */
export const ROUTE_PREVIEW_GLOBAL = '__SENKIRO_ROUTE_PREVIEW__';

export interface LazyRouteServiceMeta {
  regions: readonly AppRegion[];
  preview?: boolean;
}

export function lazyRouteService(
  meta: LazyRouteServiceMeta,
  load: () => Promise<RouteService>,
): RouteService {
  let inner: Promise<RouteService> | null = null;
  const get = (): Promise<RouteService> => {
    if (inner === null) {
      inner = load().catch((error: unknown) => {
        inner = null; // retry on the next call
        throw error;
      });
    }
    return inner;
  };
  let counter = 0;
  const innerIds = new Map<string, { service: RouteService; id: string }>();
  const cancelledEarly = new Set<string>();

  function call<T>(invoke: (service: RouteService) => RouteServiceCall<T>): RouteServiceCall<T> {
    counter += 1;
    const id = `lazy-${counter.toString(36)}`;
    const result = get().then((service) => {
      if (cancelledEarly.delete(id)) {
        throw new RouteServiceError('cancelled', 'request was cancelled');
      }
      const forwarded = invoke(service);
      innerIds.set(id, { service, id: forwarded.id });
      const forget = () => innerIds.delete(id);
      forwarded.result.then(forget, forget);
      return forwarded.result;
    });
    return { id, result };
  }

  return {
    regions: meta.regions,
    ...(meta.preview === true ? { preview: true } : {}),
    loadAreas: (region) => get().then((service) => service.loadAreas(region)),
    plan: (query) => call((service) => service.plan(query)),
    fare: (request) => call((service) => service.fare(request)),
    quote: (request) => call((service) => service.quote(request)),
    cancel(id) {
      const forwarded = innerIds.get(id);
      if (forwarded === undefined) {
        cancelledEarly.add(id);
        return;
      }
      forwarded.service.cancel(forwarded.id);
    },
  };
}

/**
 * The demo-data slot: present only when `window.__SENKIRO_ROUTE_PREVIEW__` holds a scenario
 * object; the scenario code itself loads lazily (`preview-port.ts`).
 */
export function lazyPreviewRouteService(scope: object = globalThis): RouteService | undefined {
  const injected: unknown = Reflect.get(scope, ROUTE_PREVIEW_GLOBAL);
  if (typeof injected !== 'object' || injected === null) {
    return undefined;
  }
  const region: unknown = Reflect.get(injected, 'region');
  if (region !== 'kansai' && region !== 'kanto') {
    return undefined;
  }
  return lazyRouteService({ regions: [region], preview: true }, () =>
    import('./preview-port.ts').then((module) => {
      const service = module.previewRouteService(scope);
      if (service === undefined) {
        throw new Error('the injected demo route scenario is malformed');
      }
      return service;
    }),
  );
}
