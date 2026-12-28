/**
 * Downloads a timetable pack when it is first asked for. The index pinned in the app is the trust
 * anchor: `readTimetable` compares size and hash, so an error page or another version is refused.
 */
import { readTimetable, type Timetable, timetableSearch } from '@senkiro/route-engine';
import { useCallback, useEffect, useState } from 'react';
import { TIMETABLE_CATALOG, type TimetableOperator } from './catalog.ts';

/**
 * `/timetable-packs/` is what `vite dev` and `vite preview` serve. A host the packs are mounted from
 * has the layout of `SENKIRO_PACKS_DIR` instead, so there the pack ID is the whole path.
 */
export function timetableUrl(
  operator: TimetableOperator,
  pageUrl: string = window.location.href,
  packsBaseUrl: string | undefined = import.meta.env.VITE_SENKIRO_PACKS_BASE_URL,
): string {
  const { packId, version } = TIMETABLE_CATALOG[operator].index;
  const external = packsBaseUrl?.trim();
  if (!external) {
    const local = `${import.meta.env.BASE_URL}timetable-packs/${operator}/${version}/service.json`;
    return new URL(local, pageUrl).href;
  }
  return new URL(
    `${packId}/${version}/service.json`,
    new URL(external.endsWith('/') ? external : `${external}/`, pageUrl),
  ).href;
}

export interface LoadedTimetable {
  operator: TimetableOperator;
  data: Timetable;
  search: ReturnType<typeof timetableSearch>;
}

const loaded = new Map<TimetableOperator, Promise<LoadedTimetable>>();

async function download(operator: TimetableOperator): Promise<LoadedTimetable> {
  const response = await fetch(timetableUrl(operator));
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
  const bytes = new Uint8Array(await response.arrayBuffer());
  const data = await readTimetable(TIMETABLE_CATALOG[operator].index, bytes);
  return { operator, data, search: timetableSearch(data) };
}

/** One download per operator and visit; a failed one is tried again on the next call. */
export function loadTimetable(operator: TimetableOperator): Promise<LoadedTimetable> {
  let promise = loaded.get(operator);
  if (promise === undefined) {
    promise = download(operator);
    loaded.set(operator, promise);
    promise.catch(() => loaded.delete(operator));
  }
  return promise;
}

/** Tests only: forget what has been downloaded. */
export function resetTimetables(): void {
  loaded.clear();
}

export type TimetableState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; table: LoadedTimetable };

export function useTimetable(operator: TimetableOperator): TimetableState & { retry: () => void } {
  const [state, setState] = useState<{ operator: TimetableOperator; value: TimetableState }>({
    operator,
    value: { status: 'loading' },
  });
  const [attempt, setAttempt] = useState(0);
  // biome-ignore lint/correctness/useExhaustiveDependencies: `attempt` asks for another download.
  useEffect(() => {
    let live = true;
    const settle = (value: TimetableState) => {
      if (live) {
        setState({ operator, value });
      }
    };
    settle({ status: 'loading' });
    loadTimetable(operator).then(
      (table) => settle({ status: 'ready', table }),
      () => settle({ status: 'error' }),
    );
    return () => {
      live = false;
    };
  }, [operator, attempt]);
  const retry = useCallback(() => setAttempt((value) => value + 1), []);
  const value: TimetableState = state.operator === operator ? state.value : { status: 'loading' };
  return { ...value, retry };
}
