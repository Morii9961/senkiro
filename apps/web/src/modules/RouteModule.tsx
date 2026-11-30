import { RoutePlanner } from '../features/route/RoutePlanner.tsx';

/**
 * SENKIRO Route (Phase 2, spec §7): place pickers that write only `SkId`s, plan results from
 * the `routeService` slot, and an honest "engine not connected" state until P2-W2 wires the
 * Worker.
 */
export function RouteModule() {
  return <RoutePlanner />;
}
