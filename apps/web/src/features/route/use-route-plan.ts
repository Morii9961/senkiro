/**
 * Runs `RouteService.plan` for the query the URL describes. An unchanged query is never
 * re-planned; a new query (or unmount) cancels the call in flight, so a stale answer can
 * never overwrite a newer one.
 */
import type { RoutePlanResult, RouteQuery } from '@senkiro/contracts';
import { useEffect, useState } from 'react';
import type { RouteService } from '../../slots/slots.tsx';
import { isRouteServiceError } from './route-errors.ts';
import { queryKey } from './route-query.ts';

export type RoutePlanState =
  | { status: 'idle' }
  | { status: 'loading'; key: string }
  | { status: 'done'; key: string; result: RoutePlanResult }
  | { status: 'error'; key: string; error: string };

export function errorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export function useRoutePlan(
  service: RouteService | undefined,
  query: RouteQuery | null,
  nonce: number,
): RoutePlanState {
  const key = queryKey(query);
  const [state, setState] = useState<RoutePlanState>({ status: 'idle' });
  // biome-ignore lint/correctness/useExhaustiveDependencies: `key` stands for `query`; `nonce` forces a re-plan.
  useEffect(() => {
    if (service === undefined || query === null) {
      setState({ status: 'idle' });
      return undefined;
    }
    let live = true;
    setState({ status: 'loading', key });
    const call = service.plan(query);
    call.result.then(
      (result) => {
        if (live) {
          setState({ status: 'done', key, result });
        }
      },
      (error: unknown) => {
        if (live && !isRouteServiceError(error, 'cancelled')) {
          setState({ status: 'error', key, error: errorText(error) });
        }
      },
    );
    return () => {
      live = false;
      service.cancel(call.id);
    };
  }, [service, key, nonce]);
  return state;
}
