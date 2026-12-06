import { lazy, Suspense } from 'react';
import { useMessages } from '../app/hooks.ts';
import styles from './modules.module.css';

const RoutePage = lazy(() => import('./RoutePage.tsx'));

/**
 * SENKIRO Route, a full page (Phase 2 spec §7, P3.5-W2): place pickers that write only
 * `SkId`s, map picking on demand, plan results from the `routeService` slot, the fare
 * breakdown and the ordinary-fare lookup. The page body is its own lazy chunk, outside
 * the shell entry budget.
 */
export function RouteModule() {
  const m = useMessages();
  return (
    <Suspense fallback={<p className={styles.notice}>{m.hubs.loading}</p>}>
      <RoutePage />
    </Suspense>
  );
}
