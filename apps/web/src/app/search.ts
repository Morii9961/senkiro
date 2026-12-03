/**
 * URL codec for the shared app search contract and Web-only Journey views.
 * All query values are read as plain strings.
 */
import {
  type AppSearchParams,
  isSkId,
  parseAppSearchParams,
  type SkId,
  serializeAppSearchParams,
} from '@senkiro/contracts';

export type JourneyView = 'footprint' | 'record' | 'vehicles' | 'museum';

export interface WebSearchParams extends AppSearchParams {
  view?: JourneyView;
  vehicle?: SkId<'vehicle'>;
}

const VIEW_MODULE = {
  footprint: 'atlas',
  record: 'journey',
  vehicles: 'journey',
  museum: 'tickets',
} as const;

export function parseWebSearch(params: object): WebSearchParams {
  const search: WebSearchParams = parseAppSearchParams(params);
  const { view, vehicle } = params as Record<string, unknown>;
  if (
    (view === 'footprint' || view === 'record' || view === 'vehicles' || view === 'museum') &&
    VIEW_MODULE[view] === search.module &&
    search.region === 'kansai'
  ) {
    search.view = view;
    if (view === 'vehicles') {
      if (isSkId(vehicle, 'vehicle')) {
        search.vehicle = vehicle;
      }
    }
  }
  return search;
}

export function parseSearchString(searchStr: string): Record<string, string> {
  const params = new URLSearchParams(searchStr.startsWith('?') ? searchStr.slice(1) : searchStr);
  const out: Record<string, string> = {};
  for (const [key, value] of params) {
    out[key] = value;
  }
  return out;
}

export function stringifySearchRecord(search: object): string {
  const parsed = parseWebSearch(search);
  const query = new URLSearchParams(serializeAppSearchParams(parsed));
  if (parsed.view) {
    query.set('view', parsed.view);
  }
  if (parsed.vehicle) {
    query.set('vehicle', parsed.vehicle);
  }
  const text = query.toString();
  return text === '' ? '' : `?${text}`;
}

/** Partial update where `undefined` explicitly clears an optional parameter. */
export type SearchPatch = { [K in keyof WebSearchParams]?: WebSearchParams[K] | undefined };

export function applySearchPatch(prev: WebSearchParams, patch: SearchPatch): WebSearchParams {
  return parseWebSearch({ ...prev, ...patch });
}
