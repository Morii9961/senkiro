import { APP_REGIONS, type AppRegion } from '@senkiro/contracts';
import { lazy } from 'react';
import { lazyPreviewRouteService } from '../features/route/lazy-route-service.ts';
import { publishedAtlasDataSource } from './adapters/atlas-data-source.ts';
import type { RegionalAtlasBundle, RegionalAtlasBundleProvider, ShellSlots } from './slots.tsx';

/** Global a test or preview harness may set before the app loads (see below). */
export const ATLAS_PREVIEW_GLOBAL = '__SENKIRO_ATLAS_PREVIEW__';

function isBundleFor(region: AppRegion, value: unknown): value is RegionalAtlasBundle {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const bundle = value as Partial<RegionalAtlasBundle>;
  return (
    bundle.region === region &&
    typeof bundle.pmtilesUrl === 'string' &&
    Array.isArray(bundle.throughServices) &&
    typeof bundle.trackGraph === 'object' &&
    bundle.trackGraph !== null
  );
}

/**
 * Preview seam for the Atlas (kept as a test entry by the P1-W2 coordinator decision):
 * Playwright (or a developer) can put `{ kansai?: RegionalAtlasBundle, kanto?: … }` on
 * `window.__SENKIRO_ATLAS_PREVIEW__` before the page loads. Injected bundles take priority
 * and are always labelled as preview data. No fixture data ships in the app itself; without
 * the global the published `@senkiro/data-kansai` provider is used and nothing is labelled
 * as a preview.
 */
export function previewAtlasSource(
  scope: object = globalThis,
): RegionalAtlasBundleProvider | undefined {
  const injected: unknown = Reflect.get(scope, ATLAS_PREVIEW_GLOBAL);
  if (typeof injected !== 'object' || injected === null) {
    return undefined;
  }
  const bundles = new Map<AppRegion, RegionalAtlasBundle>();
  for (const region of APP_REGIONS) {
    const candidate: unknown = Reflect.get(injected, region);
    if (isBundleFor(region, candidate)) {
      bundles.set(region, candidate);
    }
  }
  if (bundles.size === 0) {
    return undefined;
  }
  return {
    regions: [...bundles.keys()],
    preview: true,
    load: (region) => {
      const bundle = bundles.get(region);
      return bundle === undefined
        ? Promise.reject(new Error(`no preview atlas bundle for ${region}`))
        : Promise.resolve(bundle);
    },
  };
}

/**
 * Slot registry (wired in P0-W2, atlas data in P1-W2). Each adapter is a lazy chunk, so
 * `three`, the hub datasets, the SQLite Worker and the regional atlas data load only when a
 * hub panel, the Profile / Journey probe or the map needs them. The atlas provider itself
 * is a few lines; its `load()` imports one region's data on demand.
 */
export const DEFAULT_SHELL_SLOTS: ShellSlots = {
  stationExplorer: lazy(() =>
    import('./adapters/station-explorer.tsx').then((m) => ({ default: m.StationExplorerSlot })),
  ),
  localDbStatusProbe: lazy(() =>
    import('./adapters/local-db-probe.tsx').then((m) => ({ default: m.LocalDbStatusProbeSlot })),
  ),
  atlasDataSource: previewAtlasSource() ?? publishedAtlasDataSource,
  // No route engine ships until P2-W2 wires the Worker: only an injected demo scenario
  // (`window.__SENKIRO_ROUTE_PREVIEW__`, always labelled as demo data) fills this slot.
  ...withRouteService(lazyPreviewRouteService()),
};

function withRouteService(service: ShellSlots['routeService']): Pick<ShellSlots, 'routeService'> {
  return service === undefined ? {} : { routeService: service };
}
