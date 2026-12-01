import { lazy, Suspense } from 'react';
import { useMessages } from '../app/hooks.ts';
import styles from './modules.module.css';

const RoutePlanner = lazy(() =>
  import('../features/route/RoutePlanner.tsx').then((m) => ({ default: m.RoutePlanner })),
);

/**
 * SENKIRO Route (Phase 2, spec §7): place pickers that write only `SkId`s, plan results from
 * the `routeService` slot, and an honest "engine not connected" state until P2-W2 wires the
 * Worker. The planner is its own lazy chunk, outside the shell entry budget.
 */
export function RouteModule() {
  const m = useMessages();
  return (
    <Suspense fallback={<p className={styles.notice}>{m.hubs.loading}</p>}>
      <RoutePlanner />
    </Suspense>
  );
}
