/**
 * Routes for a preference (P4-S4). `RouteQuery` has no field for one, so these plans run in the
 * pass Worker, which has the same network and the same planner as the route Worker.
 */
import type { RouteQuery } from '@senkiro/contracts';
import type { WebSearchParams } from '../../app/search.ts';
import type { PassPlan, PlanPreference } from '../passes/pass-engine.ts';
import { usePassTask } from '../passes/use-pass-task.ts';
import { queryKey } from './route-query.ts';
import type { RoutePlanState } from './use-route-plan.ts';

export type PreferredPlanState = RoutePlanState & { preferred?: PassPlan };

/** `null` keeps the ordinary order, also while «with a pass» has no pass yet. */
export function preferenceOf({
  prefer,
  pass,
}: Pick<WebSearchParams, 'prefer' | 'pass'>): PlanPreference | null {
  if (prefer === 'luggage') {
    return { kind: 'luggage' };
  }
  return prefer === 'pass' && pass !== undefined ? { kind: 'pass', passId: pass } : null;
}

export function preferredKey(preference: PlanPreference | null, query: RouteQuery | null): string {
  return preference === null || query === null
    ? queryKey(query)
    : `${JSON.stringify(preference)} ${queryKey(query)}`;
}

export function usePreferredPlan(
  preference: PlanPreference | null,
  query: RouteQuery | null,
  nonce: number,
): PreferredPlanState {
  const key = preferredKey(preference, query);
  const active = preference !== null && query !== null;
  const task = usePassTask(active ? `${nonce} ${key}` : null, (service) =>
    // `active` guards both; the planner only needs some order for the ties.
    service.plan(query as RouteQuery, preference as PlanPreference),
  );
  if (!active) {
    return { status: 'idle' };
  }
  switch (task.status) {
    case 'ready':
      return { status: 'done', key, result: task.value.result, preferred: task.value };
    case 'error':
      return { status: 'error', key, error: task.error };
    default:
      return { status: 'loading', key };
  }
}
