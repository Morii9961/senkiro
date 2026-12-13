import { lazy, Suspense } from 'react';
import { useLegacyArrival } from '../app/legacy-arrival.ts';
import type { RouteMapSurfaceProps } from '../features/route/MapEndpointPicker.tsx';
import { RoutePlanner } from '../features/route/RoutePlanner.tsx';

const ShellRouteMapSurface = lazy(() =>
  import('./RouteMapSurface.tsx').then((m) => ({ default: m.ShellRouteMapSurface })),
);

/** The endpoint map loads only when the passenger opens it, with its own loading line. */
function RouteMapSurface(props: RouteMapSurfaceProps) {
  return (
    <Suspense fallback={<p role="status">{props.loadingLabel}</p>}>
      <ShellRouteMapSurface {...props} />
    </Suspense>
  );
}

export default function RoutePage() {
  const legacyArrival = useLegacyArrival((state) => state.fares);
  return <RoutePlanner MapSurface={RouteMapSurface} legacyArrival={legacyArrival} />;
}
