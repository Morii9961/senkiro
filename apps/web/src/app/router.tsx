/**
 * Code-based TanStack Router tree (Zero-Codegen: no router plugin, no generated route file).
 *
 *   __root__   validateSearch = parseAppSearchParams  (contract §6, never throws)
 *   ├── /            the full-screen map shell
 *   └── /$module     alias such as /route → redirects to /?module=route
 */
import { APP_MODULES } from '@senkiro/contracts';
import {
  createRootRoute,
  createRoute,
  createRouter,
  Link,
  Outlet,
  type RouterHistory,
  redirect,
  useRouter,
  useRouterState,
} from '@tanstack/react-router';
import { useEffect } from 'react';
import { z } from 'zod';
import { World3dSlotProvider } from '../modules/rail-3d/index.tsx';
import { AppShell } from '../shell/AppShell.tsx';
import { DocumentSync } from './DocumentSync.tsx';
import { useMessages } from './hooks.ts';
import { noteLegacyFareArrival } from './legacy-arrival.ts';
import {
  keepJourneyPane,
  migrateLegacySearch,
  parseSearchString,
  parseWebSearch,
  stringifySearchRecord,
} from './search.ts';

/**
 * The root validator already reads Phase 3 links (`module=tickets`,
 * `module=atlas&view=footprint`) as the page that now owns them. This rewrites the address
 * bar to match, in place, so a copied link, Back and a refresh name the current page. Any
 * other address is left exactly as typed or shared.
 */
function CanonicalAddress() {
  const router = useRouter();
  const href = useRouterState({ select: (state) => state.location.href });
  useEffect(() => {
    const shown = router.history.location;
    if (
      migrateLegacySearch(parseSearchString(shown.search)) !== null &&
      `${shown.pathname}${shown.search}` !== href
    ) {
      router.history.replace(href);
    }
  }, [router, href]);
  return null;
}

function RootLayout() {
  return (
    <>
      <DocumentSync />
      <CanonicalAddress />
      <Outlet />
    </>
  );
}

function NotFound() {
  const m = useMessages();
  return (
    <main style={{ padding: '2rem' }}>
      <h1>{m.notFound.title}</h1>
      <Link to="/" search={(prev) => parseWebSearch(prev)}>
        {m.notFound.back}
      </Link>
    </main>
  );
}

const rootRoute = createRootRoute({
  validateSearch: (search: Record<string, unknown>) => parseWebSearch(search),
  search: {
    // `search` is where the navigation starts, `next` builds where it goes (P3.5-W4-S1 R1).
    middlewares: [
      ({ search, next }) => keepJourneyPane(parseWebSearch(search), parseWebSearch(next(search))),
    ],
  },
  component: RootLayout,
  notFoundComponent: NotFound,
});

/** The shell with the V3 world in its lazy 3D slot (P3.5-3D-V3-W2-S1). */
function MapShell() {
  return (
    <World3dSlotProvider>
      <AppShell />
    </World3dSlotProvider>
  );
}

const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  component: MapShell,
  // `location.search` is the raw query; `CanonicalAddress` rewrites the address bar. An old
  // fare link also leaves Route a note to open the ordinary-fare lookup with its stations.
  beforeLoad: ({ location }) => {
    noteLegacyFareArrival(location.search as Record<string, unknown>);
  },
});

const moduleParam = z.enum(APP_MODULES);

/** Path aliases that name a Journey view or a page that moved (P3.5-W2). */
const PATH_ALIASES: Readonly<Record<string, Record<string, string>>> = {
  vehicles: { module: 'journey', view: 'vehicles' },
  'ticket-museum': { module: 'journey', view: 'museum' },
  museum: { module: 'journey', view: 'museum' },
  footprint: { module: 'journey', view: 'footprint' },
  record: { module: 'journey', view: 'record' },
  // `/tickets` itself parses as `module=tickets`; `migrateLegacySearch` then picks Route or,
  // with `view=museum`, the Journey collection.
  fares: { module: 'route' },
};

const moduleAliasRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '$module',
  beforeLoad: ({ params, location }) => {
    const alias = params.module.toLowerCase();
    const raw = location.search as Record<string, unknown>;
    const parsed = moduleParam.safeParse(alias);
    const target: Record<string, unknown> = {
      ...raw,
      ...(parsed.success ? { module: parsed.data } : {}),
      ...PATH_ALIASES[alias],
    };
    noteLegacyFareArrival(target);
    throw redirect({
      to: '/',
      search: parseWebSearch(migrateLegacySearch(target) ?? target),
      replace: true,
    });
  },
});

const routeTree = rootRoute.addChildren([indexRoute, moduleAliasRoute]);

export interface CreateAppRouterOptions {
  /** Inject a memory history in tests; defaults to browser history. */
  history?: RouterHistory;
}

export function createAppRouter({ history }: CreateAppRouterOptions = {}) {
  return createRouter({
    routeTree,
    ...(history === undefined ? {} : { history }),
    parseSearch: parseSearchString,
    stringifySearch: stringifySearchRecord,
    defaultPreload: false,
    scrollRestoration: false,
  });
}

export type AppRouter = ReturnType<typeof createAppRouter>;

declare module '@tanstack/react-router' {
  interface Register {
    router: AppRouter;
  }
}
