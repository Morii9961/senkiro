/**
 * P3.5-W2 information architecture: three first-level modules, full pages for Route and
 * Journey, and Phase 3 links that land on the page that now owns their content.
 */
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  type MockInstance,
  vi,
} from 'vitest';
import { migrateLegacySearch, parseWebSearch } from '../../src/app/search.ts';
import { scenarioRouteService } from '../../src/features/route/preview-port.ts';
import { JOURNEY_WEB } from '../../src/i18n/journey-web.ts';
import { MESSAGES } from '../../src/i18n/messages.ts';
import { KANSAI_FIXTURE_PROVIDER } from '../fixtures/atlas-bundle.ts';
import { DEMO_ROUTE_SCENARIO } from '../fixtures/route-scenario.ts';
import { renderApp } from '../render-app.tsx';

const zh = MESSAGES['zh-CN'];
const OSAKA = 'sk:station:kansai:jr-west-osaka';
const KYOTO = 'sk:station:kansai:jr-west-kyoto';

// Preload the lazy RoutePage module graph before tests run so concurrent cold Vitest
// workers do not pay first-transform latency inside Testing Library's 1000ms waitFor().
beforeAll(async () => {
  await import('../../src/modules/RoutePage.tsx');
});

let consoleError: MockInstance<typeof console.error>;
beforeEach(() => {
  consoleError = vi.spyOn(console, 'error');
});
afterEach(() => {
  expect(consoleError).not.toHaveBeenCalled();
  consoleError.mockRestore();
});

describe('legacy search mapping', () => {
  it('maps the old fare calculator to Route and keeps its stations, date and ticket', () => {
    const raw = { module: 'tickets', from: OSAKA, to: KYOTO, date: '2026-12-05', ticket: 'paper' };
    const next = parseWebSearch(raw);
    expect(next).toMatchObject({ module: 'route', from: OSAKA, to: KYOTO, date: '2026-12-05' });
    expect(next.view).toBeUndefined();
  });

  it('maps the Ticket Museum and the Atlas footprint to Journey', () => {
    expect(parseWebSearch({ module: 'tickets', view: 'museum' })).toMatchObject({
      module: 'journey',
      view: 'museum',
    });
    expect(
      parseWebSearch({ module: 'atlas', view: 'footprint', line: 'sk:line:kansai:x' }),
    ).toMatchObject({ module: 'journey', view: 'footprint' });
    expect(migrateLegacySearch({ module: 'journey', view: 'museum' })).toBeNull();
  });

  it('keeps Journey views out of other modules', () => {
    expect(parseWebSearch({ module: 'route', view: 'museum' }).view).toBeUndefined();
    expect(parseWebSearch({ module: 'atlas', view: 'vehicles' }).view).toBeUndefined();
  });
});

describe('legacy links in the app', () => {
  it('rewrites a Phase 3 fare link to Route in the address bar', async () => {
    const { searchStr } = await renderApp(
      `/?module=tickets&from=${OSAKA}&to=${KYOTO}&date=2026-12-05`,
    );
    await waitFor(() => expect(new URLSearchParams(searchStr()).get('module')).toBe('route'));
    const params = new URLSearchParams(searchStr());
    expect(params.get('from')).toBe(OSAKA);
    expect(params.get('to')).toBe(KYOTO);
    expect(params.get('date')).toBe('2026-12-05');
    const page = await screen.findByRole('main', { name: 'SENKIRO Route' });
    // The planner is a lazy chunk; the lookup renders with it.
    await waitFor(() => expect(page.querySelector('[data-legacy-fares]')).not.toBeNull());
  });

  it('opens the Museum and the footprint inside Journey', async () => {
    const museum = await renderApp('/?module=tickets&view=museum');
    await waitFor(() => expect(museum.searchStr()).toBe('?module=journey&view=museum'));
    expect(await screen.findByRole('main', { name: 'SENKIRO Journey' })).toBeInTheDocument();
    museum.unmount();
    const footprint = await renderApp('/?view=footprint&lang=en');
    await waitFor(() =>
      expect(footprint.searchStr()).toBe('?module=journey&lang=en&view=footprint'),
    );
  });

  it('redirects the /tickets, /ticket-museum and /vehicles paths', async () => {
    const tickets = await renderApp(`/tickets?from=${OSAKA}`);
    await waitFor(() => expect(tickets.router.state.location.pathname).toBe('/'));
    expect(new URLSearchParams(tickets.searchStr()).get('module')).toBe('route');
    tickets.unmount();
    const museum = await renderApp('/ticket-museum?theme=light');
    await waitFor(() => expect(museum.searchStr()).toBe('?module=journey&theme=light&view=museum'));
    museum.unmount();
    const vehicles = await renderApp('/vehicles?vehicle=sk:vehicle:jp:jr-west-223');
    await waitFor(() =>
      expect(vehicles.searchStr()).toBe(
        '?module=journey&view=vehicles&vehicle=sk%3Avehicle%3Ajp%3Ajr-west-223',
      ),
    );
  });
});

describe('full pages', () => {
  it('Route and Journey own the viewport; the Atlas map is not mounted behind them', async () => {
    const user = userEvent.setup();
    await renderApp('/');
    expect(document.querySelector('[data-map-mount]')).not.toBeNull();
    const nav = screen.getByRole('navigation', { name: zh.shell.moduleNavLabel });
    await user.click(within(nav).getByRole('link', { name: /SENKIRO Journey/ }));
    // Journey opens in its half pane (P3.5-W4-S1); the page is its full pane.
    await user.click(screen.getByRole('button', { name: zh.shell.paneFull }));
    await screen.findByRole('button', { name: zh.shell.paneHalf });
    const page = await screen.findByRole('main', { name: 'SENKIRO Journey' });
    expect(document.querySelector('[data-map-mount]')).toBeNull();
    expect(screen.queryByRole('dialog')).toBeNull();
    const sections = within(page).getByRole('navigation', { name: /Journey/ });
    expect(within(sections).getAllByRole('link')).toHaveLength(4);
    // The page title takes focus, so keyboard and screen-reader users start at the top.
    await waitFor(() =>
      expect(
        within(page).getByRole('heading', { level: 1, name: 'SENKIRO Journey' }),
      ).toHaveFocus(),
    );
  });

  it('Back from a full page returns to the Atlas entry with its URL state', async () => {
    const user = userEvent.setup();
    const { router, searchStr } = await renderApp('/?line=sk:line:kansai:jr-west-osaka-loop');
    const nav = screen.getByRole('navigation', { name: zh.shell.moduleNavLabel });
    await user.click(within(nav).getByRole('link', { name: /SENKIRO Route/ }));
    await screen.findByRole('main', { name: 'SENKIRO Route' });
    router.history.back();
    await waitFor(() => expect(searchStr()).toBe('?line=sk%3Aline%3Akansai%3Ajr-west-osaka-loop'));
    expect(await screen.findByRole('dialog', { name: 'SENKIRO Atlas' })).toBeInTheDocument();
    expect(document.querySelector('[data-map-mount]')).not.toBeNull();
  });
});

describe('Atlas station entry offers only station actions (feedback #3)', () => {
  it('plans from or to the station and logs a ride per line, each saying where it leads', async () => {
    const user = userEvent.setup();
    const { searchStr } = await renderApp(`/?station=${KYOTO}`, {
      atlasDataSource: KANSAI_FIXTURE_PROVIDER,
      routeService: scenarioRouteService(DEMO_ROUTE_SCENARIO),
    });
    const actions = await waitFor(() => {
      const section = document.querySelector<HTMLElement>(`[data-station-actions="${KYOTO}"]`);
      if (section === null) {
        throw new Error('station actions not rendered yet');
      }
      return section;
    });
    const copy = JOURNEY_WEB['zh-CN'];
    expect(within(actions).getByRole('button', { name: copy.planFrom })).toBeInTheDocument();
    expect(within(actions).getByRole('button', { name: copy.planTo })).toBeInTheDocument();
    const records = actions.querySelectorAll('[data-station-action="record"]');
    expect(records.length).toBeGreaterThan(0);
    for (const button of records) {
      expect(button).toHaveAttribute('aria-describedby', 'sk-atlas-record-hint');
      expect(button.textContent).toMatch(/·/);
    }
    // The generic personal buttons of Phase 3 are gone from the Atlas panel.
    expect(screen.queryByRole('button', { name: copy.footprint })).toBeNull();
    await user.click(within(actions).getByRole('button', { name: copy.planFrom }));
    await waitFor(() => expect(new URLSearchParams(searchStr()).get('module')).toBe('route'));
    expect(new URLSearchParams(searchStr()).get('from')).toBe(KYOTO);
  });

  it('hides Route actions where no route service publishes the region', async () => {
    await renderApp(`/?station=${KYOTO}`, { atlasDataSource: KANSAI_FIXTURE_PROVIDER });
    const actions = await waitFor(() => {
      const section = document.querySelector<HTMLElement>(`[data-station-actions="${KYOTO}"]`);
      if (section === null) {
        throw new Error('station actions not rendered yet');
      }
      return section;
    });
    expect(actions.querySelector('[data-station-action^="route"]')).toBeNull();
  });
});
