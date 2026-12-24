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

/** Journey views that need the rides of the Kansai catalogue. */
const RIDE_VIEWS = ['footprint', 'record', 'vehicles', 'museum'] as const;
/** Rail passes and the break-even comparison (P4-S4); passes exist for every region. */
const PASS_VIEWS = ['passes', 'payback'] as const;

export type JourneyView = (typeof RIDE_VIEWS)[number] | (typeof PASS_VIEWS)[number];

/**
 * How the current module is shown (P3.5-W4-S1, round-2 feedback #3). `half` is the label
 * column beside the live map (a bottom sheet over it on phones); `full` gives the module
 * the whole screen. Web-only, like `view`: the shared contract does not carry it.
 */
export type PaneMode = 'half' | 'full';

/** Route order beyond `sort`, whose values belong to the shared contract (P4-S4). */
export type RoutePreferenceParam = 'luggage' | 'pass';

export interface WebSearchParams extends AppSearchParams {
  /** `pass-map` colours the Atlas map by what `pass` covers; every other view is Journey's. */
  view?: JourneyView | 'pass-map';
  vehicle?: SkId<'vehicle'>;
  prefer?: RoutePreferenceParam;
  /** The pass of the pass views, the pass map and `prefer=pass`. */
  pass?: SkId<'pass'>;
  /** Only present when chosen; {@link paneOf} supplies the module's default otherwise. */
  pane?: PaneMode;
}

function isOneOf<T extends string>(values: readonly T[], value: unknown): value is T {
  return (values as readonly unknown[]).includes(value);
}

function isPaneMode(value: unknown): value is PaneMode {
  return value === 'half' || value === 'full';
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
  const { view, vehicle, pane, prefer, pass } = current;
  if (search.module === 'journey') {
    if (isOneOf(PASS_VIEWS, view) || (search.region === 'kansai' && isOneOf(RIDE_VIEWS, view))) {
      search.view = view;
    }
    if (search.view === 'vehicles' && isSkId(vehicle, 'vehicle')) {
      search.vehicle = vehicle;
    }
  } else if (search.module === 'atlas' && view === 'pass-map') {
    search.view = view;
  } else if (search.module === 'route' && isOneOf(['luggage', 'pass'], prefer)) {
    search.prefer = prefer;
  }
  const usesPass =
    search.view === 'passes' || search.view === 'pass-map' || search.prefer === 'pass';
  if (usesPass && isSkId(pass, 'pass')) {
    search.pass = pass;
  }
  // `tickets` is never shown itself (old links move to Route or Journey), so it has no pane.
  if (isPaneMode(pane) && search.module !== 'tickets') {
    search.pane = pane;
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
  if (parsed.prefer) {
    query.set('prefer', parsed.prefer);
  }
  if (parsed.pass) {
    query.set('pass', parsed.pass);
  }
  if (parsed.pane) {
    query.set('pane', parsed.pane);
  }
  const text = query.toString();
  return text === '' ? '' : `?${text}`;
}

/** Partial update where `undefined` explicitly clears an optional parameter. */
export type SearchPatch = { [K in keyof WebSearchParams]?: WebSearchParams[K] | undefined };

export function applySearchPatch(prev: WebSearchParams, patch: SearchPatch): WebSearchParams {
  const next: SearchPatch = { ...prev, ...patch };
  if ('pane' in patch) {
    return parseWebSearch(next);
  }
  if (patch.module !== undefined && patch.module !== prev.module) {
    // Like the dock's module links, another module opens in its own default pane.
    next.pane = undefined;
  }
  return keepJourneyPane(prev, parseWebSearch(next));
}

/**
 * Between Journey views the user stays in the pane they are in, so changing views does not
 * mount or unmount the map: from a full page the next view is a full page too, from the
 * column the next view stays in the column. Arriving at the footprint big map opens it full
 * (D5). Applies only when the navigation left `pane` as it was; a pane chosen on purpose
 * (the pane switch) is kept.
 *
 * Every navigation runs through this (a search middleware on the root route), not only the
 * Journey tabs: the footprint's own section links (P3.5-W4-S5) build their search without
 * it. Leaving the footprint for the museum there used to land in the column, so the shell
 * mounted the map and the column in the same frame as the footprint map left, and WebKit
 * reported a ResizeObserver loop (P3.5-W4-S1 R1).
 */
export function keepJourneyPane(prev: WebSearchParams, next: WebSearchParams): WebSearchParams {
  if (
    prev.module !== 'journey' ||
    next.module !== 'journey' ||
    next.view === prev.view ||
    next.pane !== prev.pane
  ) {
    return next;
  }
  const kept = paneOf(prev);
  const { pane: _unchanged, ...withoutPane } = next;
  const target = paneOf(withoutPane);
  const pane = next.view === 'footprint' || kept === target ? undefined : kept;
  return pane === next.pane ? next : parseWebSearch({ ...next, pane });
}

/**
 * The pane the current URL shows (decision D5): the URL's own `pane` when it has one,
 * otherwise full for the Journey footprint big map and half for everything else (Atlas,
 * Route, the other Journey views, Profile).
 */
export function paneOf(search: WebSearchParams): PaneMode {
  if (search.pane !== undefined) {
    return search.pane;
  }
  return search.module === 'journey' && search.view === 'footprint' ? 'full' : 'half';
}

/**
 * Whether the module takes the viewport as a page with the resident map unmounted. That is
 * the full pane of Route, Journey and Profile. Atlas full is different (Morii's ruling,
 * option A): the map itself fills the screen and the label column folds away.
 * Picking endpoints on a map and the in-station 3D stay on-demand views inside a page.
 */
export function isFullPage(search: WebSearchParams): boolean {
  return paneOf(search) === 'full' && search.module !== 'atlas';
}
