import { lazy, Suspense, useState } from 'react';
import { hasWebGL } from '../features/atlas/AtlasMapLayer.tsx';
import type { AtlasPick } from '../features/atlas/atlas-pick.ts';
import { useAtlasUi } from '../features/atlas/atlas-store.ts';
import { useAtlasBundle } from '../features/atlas/use-atlas-bundle.ts';
import type {
  RouteMapCandidate,
  RouteMapSurfaceProps,
} from '../features/route/MapEndpointPicker.tsx';
import routeStyles from '../features/route/route.module.css';

const AtlasMapView = lazy(() => import('../features/atlas/AtlasMapView.tsx'));

function endpointCandidates(picks: readonly AtlasPick[]): RouteMapCandidate[] {
  return picks.filter((pick): pick is RouteMapCandidate => pick.kind !== 'line');
}

/**
 * The map Route opens to pick an endpoint, as supplied by the shell (P3.5-W2). It is the
 * Atlas renderer on demand, with the Map unit's whole hand-over: a single hit and a
 * multi-hit choice (crossings and overlapping members, W1-S1) both reach Route as
 * candidates, and a line or empty spot yields none. Route itself closes the picker on Escape.
 */
export function ShellRouteMapSurface({
  region,
  theme,
  lang,
  near,
  label,
  loadingLabel,
  unavailableLabel,
  onCandidates,
}: RouteMapSurfaceProps) {
  const bundle = useAtlasBundle(region);
  const hidden = useAtlasUi((state) => state.hiddenOperators[region]);
  const [webgl] = useState(hasWebGL);
  const [mapFailed, setMapFailed] = useState(false);

  if (
    !webgl ||
    mapFailed ||
    bundle.status === 'error' ||
    bundle.status === 'unconnected' ||
    bundle.status === 'unavailable'
  ) {
    return <p role="status">{unavailableLabel}</p>;
  }
  return (
    <section className={routeStyles.pickMap} aria-label={label} data-route-map-surface="shell">
      <Suspense fallback={<p role="status">{loadingLabel}</p>}>
        {bundle.status === 'ready' ? (
          <AtlasMapView
            bundle={bundle.bundle}
            index={bundle.index}
            region={region}
            theme={theme}
            lang={lang}
            hiddenOperatorIds={hidden}
            selection={near === undefined ? {} : { stationId: near }}
            onStatus={(status) => {
              if (status === 'error') {
                setMapFailed(true);
              }
            }}
            onPick={(pick) => onCandidates(endpointCandidates([pick]))}
            onChoose={(choice) => onCandidates(endpointCandidates(choice.candidates))}
            onClearChoice={() => undefined}
          />
        ) : (
          <p role="status">{loadingLabel}</p>
        )}
      </Suspense>
    </section>
  );
}
