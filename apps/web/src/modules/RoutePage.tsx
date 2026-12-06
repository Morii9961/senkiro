import { lazy, Suspense } from 'react';
import { useAppSearch } from '../app/hooks.ts';
import { useLegacyArrival } from '../app/legacy-arrival.ts';
import type { RouteMapSurfaceProps } from '../features/route/MapEndpointPicker.tsx';
import { RoutePlanner } from '../features/route/RoutePlanner.tsx';
import { ROUTE_COPY } from '../features/route/route-messages.ts';
import styles from './modules.module.css';

const TicketsCalculator = lazy(() =>
  import('../features/tickets-calc/TicketsCalculator.tsx').then((m) => ({
    default: m.TicketsCalculator,
  })),
);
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

/**
 * Route page body (P3.5-W2): the planner with the shell's endpoint map, and for a Phase 3
 * `module=tickets` link the ordinary-fare lookup seeded with that link's stations and date,
 * as the old Tickets page showed them.
 */
export default function RoutePage() {
  const { lang } = useAppSearch();
  const legacy = useLegacyArrival((state) => state.fares);
  const setLegacy = useLegacyArrival((state) => state.setFares);
  const copy = ROUTE_COPY[lang];
  return (
    <>
      {legacy === null ? null : (
        <section className={styles.contextActions} data-legacy-fares="">
          <h2 className={styles.heading}>{copy.tickets.heading}</h2>
          <Suspense fallback={<p role="status">{copy.tickets.heading}</p>}>
            <TicketsCalculator seed={legacy} />
          </Suspense>
          <div className={styles.actions}>
            <button type="button" className={styles.button} onClick={() => setLegacy(null)}>
              {copy.state.dismiss}
            </button>
          </div>
        </section>
      )}
      <RoutePlanner MapSurface={RouteMapSurface} />
    </>
  );
}
