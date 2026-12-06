/**
 * URL codec for the shared app search contract and Web-only Journey views.
 * All query values are read as plain strings.
 *
 * Phase 3.5 information architecture (P3.5-W2): the visible navigation is Atlas
 * (explore), Route (planning and fares) and Journey (rides, footprint, ticket
 * collection, rolling stock). Every Journey view therefore belongs to `module=journey`.
 * Older links keep working: {@link migrateLegacySearch} maps them onto the new pages
 * before the contract parser sees them.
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

function isJourneyView(value: unknown): value is JourneyView {
  return value === 'footprint' || value === 'record' || value === 'vehicles' || value === 'museum';
}

/**
 * Phase 3 links put the fare calculator and the Ticket Museum under `module=tickets`
 * and the footprint under `module=atlas&view=footprint`. Fares now live in Route and the
 * collection and footprint in Journey; every other parameter (endpoints, date, ticket
 * type, language, theme, region) is kept, so the target page opens with the same input.
 * Returns `null` when the link is already current.
 */
export function migrateLegacySearch(params: object): Record<string, unknown> | null {
  const raw = params as Record<string, unknown>;
  if (raw.module === 'tickets') {
    return raw.view === 'museum'
      ? { ...raw, module: 'journey', view: 'museum' }
      : { ...raw, module: 'route', view: undefined };
  }
  // Atlas is the default module, so an old footprint link usually carries no `module`.
  if ((raw.module === undefined || raw.module === 'atlas') && raw.view === 'footprint') {
    return { ...raw, module: 'journey' };
  }
  return null;
}

export function parseWebSearch(params: object): WebSearchParams {
  const current = migrateLegacySearch(params) ?? (params as Record<string, unknown>);
  const search: WebSearchParams = parseAppSearchParams(current);
  const { view, vehicle } = current;
  if (isJourneyView(view) && search.module === 'journey' && search.region === 'kansai') {
    search.view = view;
    if (view === 'vehicles' && isSkId(vehicle, 'vehicle')) {
      search.vehicle = vehicle;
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

/**
 * Pages that own the whole viewport: the resident Atlas map is not mounted behind them.
 * Picking endpoints on a map and the in-station 3D stay on-demand views inside them.
 */
export function isFullPageModule(module: AppSearchParams['module']): boolean {
  return module === 'route' || module === 'journey' || module === 'profile';
}
