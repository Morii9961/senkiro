import { parseAppSearchParams } from '@senkiro/contracts';
import { configure, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeAll, describe, expect, it } from 'vitest';
import { scenarioRouteService } from '../src/features/route/preview-port.ts';
import { ROUTE_COPY } from '../src/features/route/route-messages.ts';
import { routeQueryOf } from '../src/features/route/route-query.ts';
import { MESSAGES } from '../src/i18n/messages.ts';
import type { ShellSlots } from '../src/slots/slots.tsx';
import { KANSAI_FIXTURE_PROVIDER } from './fixtures/atlas-bundle.ts';
import { AREAS, DEMO_ROUTE_SCENARIO, STATIONS } from './fixtures/route-scenario.ts';
import { renderApp } from './render-app.tsx';

// One second is too short for the lazily loaded planner on a busy machine.
configure({ asyncUtilTimeout: 10_000 });

const zh = MESSAGES['zh-CN'];
const copy = ROUTE_COPY['zh-CN'];

function slots(withService = true): ShellSlots {
  return {
    atlasDataSource: KANSAI_FIXTURE_PROVIDER,
    ...(withService ? { routeService: scenarioRouteService(DEMO_ROUTE_SCENARIO) } : {}),
  };
}

const param = (searchStr: string, key: string) => new URLSearchParams(searchStr).get(key);

/** The Route dialog once its lazily loaded planner has rendered. */
async function routeDialog(): Promise<HTMLElement> {
  const dialog = await screen.findByRole('main', { name: 'SENKIRO Route' });
  await waitFor(() => expect(dialog.querySelector('[data-route-planner]')).not.toBeNull());
  return dialog;
}

// Preload the lazy RoutePage module graph before tests run so concurrent cold Vitest
// workers do not pay first-transform latency inside Testing Library's 1000ms waitFor().
beforeAll(async () => {
  await import('../src/modules/RoutePage.tsx');
});

describe('route query from the URL (spec §2.8)', () => {
  const today = '2026-12-01';

  it('needs both ends to be place SkIds; Phase 1 free text stays unplanned', () => {
    expect(routeQueryOf(parseAppSearchParams({ from: '梅田', to: AREAS.shijo }), today)).toBeNull();
    const query = routeQueryOf(
      parseAppSearchParams({ from: AREAS.umeda, to: STATIONS.gionShijo }),
      today,
    );
    expect(query?.origin).toEqual({ kind: 'area', areaId: AREAS.umeda });
    expect(query?.destination).toEqual({ kind: 'station', stationId: STATIONS.gionShijo });
    expect(query?.time).toEqual({ kind: 'any_time', date: today });
    expect(query?.sort).toBe('fastest');
    expect(query?.ticketType).toBe('ic_card');
  });

  it.each([
    [AREAS.umeda, STATIONS.gionShijo, 12],
    [STATIONS.jrShinOsaka, AREAS.shijo, 12],
    [STATIONS.jrShinOsaka, 'sk:complex:kansai:kyoto', 8],
  ])('limits %s to %s to %i itineraries', (from, to, limit) => {
    expect(routeQueryOf(parseAppSearchParams({ from, to }), today)?.maxItineraries).toBe(limit);
  });

  it('maps date, time, timeMode, sort and ticket', () => {
    const query = routeQueryOf(
      parseAppSearchParams({
        from: AREAS.umeda,
        to: AREAS.shijo,
        date: '2026-12-05',
        time: '09:30',
        timeMode: 'arrive',
        sort: 'cheapest',
        ticket: 'paper',
      }),
      today,
    );
    expect(query?.time).toEqual({ kind: 'arrive_by', date: '2026-12-05', time: '09:30' });
    expect(query?.sort).toBe('cheapest');
    expect(query?.ticketType).toBe('ordinary_paper');
    // A time mode without a time falls back to «any time».
    const fallback = routeQueryOf(
      parseAppSearchParams({ from: AREAS.umeda, to: AREAS.shijo, timeMode: 'depart' }),
      today,
    );
    expect(fallback?.time).toEqual({ kind: 'any_time', date: today });
  });
});

describe('Route planner', () => {
  it('shows the honest «engine not connected» state without a route service', async () => {
    await renderApp(`/?module=route&from=${AREAS.umeda}&to=${AREAS.shijo}`, slots(false));
    const dialog = await routeDialog();
    expect(dialog).toHaveTextContent(copy.state.engineMissing);
    expect(dialog.querySelector('[data-demo-data]')).toBeNull();
    expect(dialog.querySelector('[data-itinerary-id]')).toBeNull();
  });

  it('labels an injected service as demo data', async () => {
    await renderApp('/?module=route', slots());
    const dialog = await routeDialog();
    expect(within(dialog).getByRole('note')).toHaveTextContent(copy.state.demoBanner);
    expect(dialog).toHaveTextContent(copy.state.needPlaces);
  });

  it('picks an area and a station by keyboard and writes only SkIds to the URL', async () => {
    const user = userEvent.setup();
    const { searchStr } = await renderApp('/?module=route', slots());
    const dialog = await routeDialog();
    const from = within(dialog).getByRole('combobox', { name: zh.search.from });
    await user.type(from, 'うめだ');
    const option = await within(dialog).findByRole('option', { name: /梅田/ });
    expect(option).toHaveAttribute('data-kind', 'area');
    await user.keyboard('{Enter}');
    await waitFor(() => expect(param(searchStr(), 'from')).toBe(AREAS.umeda));

    const to = within(dialog).getByRole('combobox', { name: zh.search.to });
    await user.type(to, 'Kawaramachi');
    // The shopping area matches first; the station is a separate, labelled option.
    const options = await within(dialog).findAllByRole('option');
    expect(options[0]).toHaveAttribute('data-kind', 'area');
    const station = options.findIndex((item) => item.dataset.placeId === STATIONS.kawaramachi);
    expect(station).toBeGreaterThan(0);
    await user.keyboard(`${'{ArrowDown}'.repeat(station)}{Enter}`);
    await waitFor(() => expect(param(searchStr(), 'to')).toBe(STATIONS.kawaramachi));
    expect(to).toHaveValue('京都河原町');
  });

  it('keeps a Phase 1 free-text link visible but never plans it', async () => {
    await renderApp(`/?module=route&from=${encodeURIComponent('梅田')}&to=${AREAS.shijo}`, slots());
    const dialog = await routeDialog();
    expect(within(dialog).getByRole('combobox', { name: zh.search.from })).toHaveValue('梅田');
    expect(dialog).toHaveTextContent('「梅田」不是站点标识');
    expect(dialog).toHaveTextContent(copy.state.needPlaces);
  });

  it('swaps origin and destination', async () => {
    const user = userEvent.setup();
    const { searchStr } = await renderApp(
      `/?module=route&from=${AREAS.umeda}&to=${AREAS.shijo}`,
      slots(),
    );
    const dialog = await routeDialog();
    await user.click(within(dialog).getByRole('button', { name: zh.search.swap }));
    await waitFor(() => expect(param(searchStr(), 'from')).toBe(AREAS.shijo));
    expect(param(searchStr(), 'to')).toBe(AREAS.umeda);
  });

  it('keeps the legacy ticket preference when the time mode changes', async () => {
    const user = userEvent.setup();
    const { searchStr } = await renderApp(
      `/?module=route&from=${AREAS.umeda}&to=${AREAS.shijo}&ticket=paper`,
      slots(),
    );
    const dialog = await routeDialog();
    await waitFor(() => expect(dialog.querySelectorAll('[data-itinerary-id]')).toHaveLength(4));
    await user.click(within(dialog).getByRole('radio', { name: copy.form.modes.depart }));
    await waitFor(() => expect(param(searchStr(), 'timeMode')).toBe('depart'));
    expect(param(searchStr(), 'time')).toBe('09:00');
    await waitFor(() => expect(param(searchStr(), 'ticket')).toBe('paper'));
  });

  it('clears out-of-region endpoints and shows a notice without internal IDs', async () => {
    const user = userEvent.setup();
    const { searchStr } = await renderApp(
      `/?module=route&from=${STATIONS.kawaramachi}&to=${AREAS.shijo}`,
      slots(),
    );
    const dialog = await routeDialog();
    const from = within(dialog).getByRole('combobox', { name: zh.search.from });
    await waitFor(() => expect(from).toHaveAttribute('data-place-id', STATIONS.kawaramachi));
    await user.click(screen.getByRole('radio', { name: zh.regions.kanto.name }));
    await waitFor(() => {
      expect(param(searchStr(), 'from')).toBeNull();
      expect(param(searchStr(), 'to')).toBeNull();
    });
    expect(within(dialog).getByRole('combobox', { name: zh.search.from })).toHaveValue('');
    expect(within(dialog).getByRole('combobox', { name: zh.search.to })).toHaveValue('');
    expect(dialog).toHaveTextContent(copy.picker.regionCleared);
    expect(dialog).not.toHaveTextContent('sk:');
  });

  it('reports an unmatched demo query honestly', async () => {
    await renderApp(`/?module=route&from=${AREAS.shijo}&to=${AREAS.kyotoStation}`, slots());
    const dialog = await routeDialog();
    expect(await within(dialog).findByText(copy.state.status.NO_ROUTE)).toBeInTheDocument();
  });
});
