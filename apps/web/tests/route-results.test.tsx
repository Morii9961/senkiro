import { FARE_QUOTE_STATUSES, type Provenance } from '@senkiro/contracts';
import { japaneseHolidaySource } from '@senkiro/route-engine';
import { UI_KIT_STRINGS } from '@senkiro/ui-kit';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeAll, describe, expect, it } from 'vitest';
import { UnpricedFareReason } from '../src/features/route/FareTree.tsx';
import { ItineraryCard } from '../src/features/route/ItineraryCard.tsx';
import { scenarioRouteService } from '../src/features/route/preview-port.ts';
import { ROUTE_COPY, surchargeLabel } from '../src/features/route/route-messages.ts';
import type { ShellSlots } from '../src/slots/slots.tsx';
import { KANSAI_FIXTURE_PROVIDER } from './fixtures/atlas-bundle.ts';
import { AREAS, DEMO_ROUTE_SCENARIO, IDS, STATIONS } from './fixtures/route-scenario.ts';
import { renderApp } from './render-app.tsx';

const copy = ROUTE_COPY['zh-CN'];
const CLOCK_TIME = /\d{1,2}:\d{2}/;
const PLAN_URL = `/?module=route&from=${AREAS.umeda}&to=${AREAS.shijo}`;

function slots(): ShellSlots {
  return {
    atlasDataSource: KANSAI_FIXTURE_PROVIDER,
    routeService: scenarioRouteService(DEMO_ROUTE_SCENARIO),
  };
}

const param = (searchStr: string, key: string) => new URLSearchParams(searchStr).get(key);

async function openPlan(url = PLAN_URL) {
  const app = await renderApp(url, slots());
  const dialog = await screen.findByRole('main', { name: 'SENKIRO Route' });
  await waitFor(() =>
    expect(dialog.querySelectorAll('article[data-itinerary-id]')).toHaveLength(4),
  );
  return { ...app, dialog };
}

function card(dialog: HTMLElement, id: string): HTMLElement {
  const found = dialog.querySelector<HTMLElement>(`article[data-itinerary-id="${id}"]`);
  if (found === null) {
    throw new Error(`no card ${id}`);
  }
  return found;
}

// Preload the lazy RoutePage module graph before tests run so concurrent cold Vitest
// workers do not pay first-transform latency inside Testing Library's 1000ms waitFor().
beforeAll(async () => {
  await import('../src/modules/RoutePage.tsx');
});

describe('itinerary comparison', () => {
  it('keeps unregistered IDs visible and clears the open popover when sources are removed', async () => {
    const user = userEvent.setup();
    const strings = UI_KIT_STRINGS['zh-CN'].provenance;
    const itinerary = DEMO_ROUTE_SCENARIO.plans
      .flatMap((plan) => plan.itineraries)
      .find((candidate) => candidate.id === IDS.hankyu);
    const fare = DEMO_ROUTE_SCENARIO.fares.find((quote) => quote.itineraryId === IDS.hankyu);
    if (itinerary === undefined || fare === undefined) {
      throw new Error('The Hankyu fixture requires a route and its fare');
    }
    // The fixture's original source ID has no published SourceRecord.
    const missingIds = itinerary.provenance.sourceIds;
    expect(missingIds).not.toHaveLength(0);
    const renderCard = (sourceIds: Provenance['sourceIds']) => (
      <ItineraryCard
        itinerary={{ ...itinerary, provenance: { ...itinerary.provenance, sourceIds } }}
        rank={1}
        fare={{ status: 'ready', fare: fare.fare }}
        ticket="ic_card"
        expanded={false}
        detailId="hankyu-detail"
        onToggle={() => {}}
        index={null}
        lang="zh-CN"
        copy={copy}
        pickedOrigin={itinerary.originStationId}
        pickedDestination={itinerary.destinationStationId}
      />
    );
    const { rerender } = render(renderCard([japaneseHolidaySource.id, ...missingIds]));
    await user.click(screen.getByRole('button', { name: /查看溯源/ }));
    const popup = within(screen.getByRole('dialog', { name: strings.title }));
    expect(popup.getByRole('link', { name: strings.openSource })).toHaveAttribute(
      'href',
      japaneseHolidaySource.url,
    );
    for (const id of missingIds) {
      expect(popup.getByText(id)).toBeInTheDocument();
    }
    expect(popup.getAllByText(strings.unresolvedSource)).toHaveLength(missingIds.length);

    rerender(renderCard(missingIds));
    expect(popup.queryByRole('link')).not.toBeInTheDocument();
    expect(popup.getAllByText(strings.unresolvedSource)).toHaveLength(missingIds.length);

    rerender(renderCard([]));
    expect(popup.getByText(strings.noSources)).toBeInTheDocument();
    expect(popup.queryByRole('list')).not.toBeInTheDocument();
    expect(popup.getByRole('alert')).toHaveTextContent(strings.syntheticWarning);
    expect(screen.getByRole('article')).toHaveTextContent('410 日元');
    expect(screen.getByRole('article')).toHaveTextContent(copy.card.nature.frequency);
  });

  it('shows frequency durations without any clock time, and honest fares', async () => {
    const { dialog } = await openPlan();
    expect(dialog.textContent ?? '').not.toMatch(CLOCK_TIME);
    const hankyu = card(dialog, IDS.hankyu);
    expect(hankyu).toHaveTextContent('约 48 分');
    expect(hankyu).toHaveTextContent('每 10 分一班');
    expect(hankyu).toHaveTextContent('直达');
    expect(hankyu).toHaveTextContent('410 日元');
    expect(hankyu).toHaveTextContent(copy.form.tickets.ic);
    expect(hankyu).toHaveTextContent(copy.card.nature.frequency);
    // Zero transfers count as step-free transfers, never «step-free throughout».
    expect(hankyu).toHaveTextContent(copy.card.stepFree.yes);

    const keihan = card(dialog, IDS.keihan);
    expect(keihan).toHaveTextContent(copy.card.fareUnknown);
    expect(keihan).toHaveTextContent(copy.fare.unpriced.MISSING_DATA);
    expect(keihan.querySelector('[data-fare-total]')).toBeNull();
    expect(keihan.textContent ?? '').not.toMatch(/日元/);
    expect(keihan).toHaveTextContent(copy.card.stepFree.unknown);

    const jr = card(dialog, IDS.jrSubway);
    expect(jr).toHaveTextContent('首段每 15 分一班');
    expect(jr.querySelector('[data-endpoint-differs="true"]')).not.toBeNull();
    expect(jr).toHaveTextContent('到达地铁四条站');
  });

  it('switches between the four sort strategies through the URL', async () => {
    const user = userEvent.setup();
    const { dialog, searchStr } = await openPlan();
    const order = () =>
      [...dialog.querySelectorAll('article[data-itinerary-id]')].map((el) =>
        el.getAttribute('data-itinerary-id'),
      );
    expect(order()[0]).toBe(IDS.hankyu);
    await user.click(within(dialog).getByRole('button', { name: copy.sort.options.cheapest }));
    await waitFor(() => expect(param(searchStr(), 'sort')).toBe('cheapest'));
    await waitFor(() => expect(order().at(-1)).toBe(IDS.keihan));
    await user.click(within(dialog).getByRole('button', { name: copy.sort.options.step_free }));
    await waitFor(() => expect(param(searchStr(), 'sort')).toBe('step_free'));
    expect(await within(dialog).findByText(copy.sort.stepFreeNote)).toBeInTheDocument();
  });

  it('expands an itinerary into its timeline and remembers it in `plan`', async () => {
    const user = userEvent.setup();
    const { dialog, searchStr } = await openPlan();
    await user.click(
      within(card(dialog, IDS.jrSubway)).getByRole('button', { name: copy.card.expand }),
    );
    await waitFor(() => expect(param(searchStr(), 'plan')).toBe(IDS.jrSubway));
    const detail = dialog.querySelector<HTMLElement>(`[data-itinerary-detail="${IDS.jrSubway}"]`);
    expect(detail).not.toBeNull();
    const view = within(detail as HTMLElement);
    expect(detail?.previousElementSibling).toBe(card(dialog, IDS.jrSubway));
    expect(view.getByRole('heading', { level: 3 })).toHaveFocus();
    expect(view.getByText('新快速')).toBeInTheDocument();
    expect(detail).toHaveTextContent('约 29 分（每 15 分一班）');
    expect(detail).toHaveTextContent('换乘预留约 11 分（估算，非实测步行时间）');
    expect(detail).toHaveTextContent('过闸 2 次');
    expect(detail?.textContent ?? '').not.toMatch(CLOCK_TIME);
    expect(view.getByRole('button', { name: copy.leg.openTour })).toBeInTheDocument();
    await user.click(view.getByRole('button', { name: copy.card.collapse }));
    await waitFor(() => expect(param(searchStr(), 'plan')).toBeNull());
    expect(
      within(card(dialog, IDS.jrSubway)).getByRole('button', { name: copy.card.expand }),
    ).toHaveFocus();
  });

  it('clears a remembered itinerary that is no longer in the result', async () => {
    const { dialog, searchStr } = await openPlan(`${PLAN_URL}&plan=itin-ffffffffffffffff`);
    await waitFor(() => expect(param(searchStr(), 'plan')).toBeNull());
    expect(within(dialog).getByText(copy.state.planChanged, { exact: false })).toBeInTheDocument();
  });

  it('expands the fare tree to the rule article, link, version and start date', async () => {
    const user = userEvent.setup();
    const { dialog } = await openPlan(`${PLAN_URL}&plan=${IDS.keihan}`);
    const detail = await waitFor(() => {
      const found = dialog.querySelector<HTMLElement>(`[data-itinerary-detail="${IDS.keihan}"]`);
      expect(found).not.toBeNull();
      return found as HTMLElement;
    });
    const tree = within(detail).getByRole('list', { name: copy.fare.heading });
    await user.click(within(detail).getByRole('button', { name: copy.fare.expandAll }));
    expect(tree).toHaveTextContent('条文 Demo §4');
    expect(tree).toHaveTextContent('规则版本 demo-2026-12');
    expect(tree).toHaveTextContent('生效日 2026-10-01');
    expect(within(tree).getAllByRole('link', { name: copy.fare.official })[0]).toHaveAttribute(
      'href',
      'https://senkiro.invalid/demo/rules/demo-osaka-metro-base',
    );
    // The unpriced Keihan component shows its status, never an amount.
    const missing = detail.querySelectorAll('[data-node-status="MISSING_DATA"]');
    expect(missing.length).toBeGreaterThan(0);
    for (const node of missing) {
      expect(node.querySelector(':scope > div [data-amount]')).toBeNull();
    }
    expect(detail.querySelector('[data-fare-section] [data-fare-total]')).toBeNull();
  });

  it('re-prices after an optional seat is added and when a required choice changes', async () => {
    const user = userEvent.setup();
    const { dialog } = await openPlan(`${PLAN_URL}&plan=${IDS.jrSubway}`);
    const jr = card(dialog, IDS.jrSubway);
    await waitFor(() =>
      expect(jr.querySelector('[data-fare-total]')).toHaveTextContent('790 日元'),
    );
    await user.click(
      within(dialog).getByRole('checkbox', { name: surchargeLabel(copy, 'a_seat') }),
    );
    await waitFor(() =>
      expect(jr.querySelector('[data-fare-total]')).toHaveTextContent('1,630 日元'),
    );
    const detail = dialog.querySelector<HTMLElement>('[data-fare-section]') as HTMLElement;
    expect(detail).toHaveTextContent('A 座席座席费');
    await user.click(
      within(dialog).getByRole('checkbox', { name: surchargeLabel(copy, 'a_seat') }),
    );
    await waitFor(() =>
      expect(jr.querySelector('[data-fare-total]')).toHaveTextContent('790 日元'),
    );

    await user.click(
      within(card(dialog, IDS.shinkansen)).getByRole('button', { name: copy.card.expand }),
    );
    const sk = card(dialog, IDS.shinkansen);
    expect(sk.querySelector('[data-fare-total]')).toHaveTextContent('1,660 日元');
    const nonReserved = within(dialog).getByRole('radio', {
      name: surchargeLabel(copy, 'limited_express_non_reserved'),
    });
    expect(nonReserved).toBeChecked();
    await user.click(
      within(dialog).getByRole('radio', { name: surchargeLabel(copy, 'limited_express_reserved') }),
    );
    await waitFor(() =>
      expect(sk.querySelector('[data-fare-total]')).toHaveTextContent('2,080 日元'),
    );
  });

  it('opens the in-station transfer guide with the spec §7.2 parameters', async () => {
    const user = userEvent.setup();
    const { dialog, searchStr } = await openPlan(`${PLAN_URL}&plan=${IDS.jrSubway}`);
    await user.click(await within(dialog).findByRole('button', { name: copy.leg.openTour }));
    await waitFor(() => expect(param(searchStr(), 'hub')).toBe('kyoto'));
    expect(param(searchStr(), 'hubFrom')).toBe('sk:place:kyoto:jr-west-platform-4-5');
    expect(param(searchStr(), 'hubTo')).toBe('sk:place:kyoto:subway-platform');
    expect(param(searchStr(), 'stepFree')).toBe('true');
    expect(param(searchStr(), 'module')).toBe('route');
    expect(param(searchStr(), 'plan')).toBe(IDS.jrSubway);
  });

  it('opens ordinary fare in the shared form with itinerary stations and preserves the plan', async () => {
    const user = userEvent.setup();
    const { dialog, searchStr } = await openPlan(`${PLAN_URL}&plan=${IDS.hankyu}`);
    await user.click(
      await within(dialog).findByRole('button', { name: copy.fare.openOrdinaryFare }),
    );
    const quote = await screen.findByRole('region', { name: copy.tickets.heading });
    const form = dialog.querySelector('form');
    expect(within(dialog).getAllByRole('combobox')).toHaveLength(2);
    await waitFor(() =>
      expect(form?.querySelector('[data-end="to"] input')).toHaveAttribute(
        'data-place-id',
        STATIONS.kawaramachi,
      ),
    );
    // The atlas fixture omits Osaka-Umeda. A successful exact-pair quote proves that
    // the omitted station's identity was still prefilled, without rewriting the route.
    await waitFor(() =>
      expect(quote.querySelector('[data-fare-total]')).toHaveAttribute('data-fare-total', '410'),
    );
    expect(param(searchStr(), 'module')).toBe('route');
    expect(param(searchStr(), 'from')).toBe(AREAS.umeda);
    expect(param(searchStr(), 'to')).toBe(AREAS.shijo);
    expect(param(searchStr(), 'plan')).toBe(IDS.hankyu);
    await user.click(within(dialog).getByRole('radio', { name: copy.form.plan }));
    await waitFor(() =>
      expect(dialog.querySelector(`[data-itinerary-detail="${IDS.hankyu}"]`)).not.toBeNull(),
    );
  });
});

/** An old Tickets link opens the ordinary-fare view of the shared Route form. */
async function findLegacyFares(): Promise<HTMLElement> {
  const page = await screen.findByRole('main', { name: 'SENKIRO Route' });
  return waitFor(() => {
    const section = page.querySelector<HTMLElement>('[data-legacy-fares]');
    if (section === null) {
      throw new Error('legacy fare lookup not rendered yet');
    }
    return section;
  });
}

describe('ordinary fare in Route', () => {
  it('quotes both media and abbreviates an equal fare on the old Tickets link', async () => {
    const user = userEvent.setup();
    await renderApp(
      `/?module=tickets&from=${STATIONS.hankyuUmeda}&to=${STATIONS.kawaramachi}`,
      slots(),
    );
    const dialog = await findLegacyFares();
    const planner = await screen.findByRole('main', { name: 'SENKIRO Route' });
    expect(within(planner).getByRole('note')).toHaveTextContent(copy.state.demoBanner);
    expect(within(planner).getAllByRole('combobox')).toHaveLength(2);
    const total = () => dialog.querySelector('[data-fare-total]');
    await waitFor(() => expect(total()).toHaveTextContent('410 日元'));
    expect(dialog.querySelector('[data-ticket-comparison="same"]')).toHaveTextContent(
      'IC 卡 / 纸质车票同价',
    );
    expect(dialog.querySelectorAll('[data-fare-total]')).toHaveLength(1);
    await user.click(within(dialog).getByRole('button', { name: copy.fare.expandAll }));
    expect(
      within(dialog).getAllByRole('link', { name: copy.fare.official }).length,
    ).toBeGreaterThan(0);
  });

  it('keeps unequal totals selectable on the same route and identifies demo evidence', async () => {
    const solution = slots();
    const base = scenarioRouteService(DEMO_ROUTE_SCENARIO);
    const changed: ShellSlots = {
      ...solution,
      routeService: {
        ...base,
        quote(request) {
          const call = base.quote(request);
          return {
            ...call,
            result: call.result.then((quote) => {
              if (quote.status !== 'OK' || request.ticketType !== 'ordinary_paper') {
                return quote;
              }
              return {
                ...quote,
                totalAmountYen: quote.totalAmountYen + 10,
                breakdown: quote.breakdown.map((part, index) =>
                  index === 0 ? { ...part, amountYen: (part.amountYen ?? 0) + 10 } : part,
                ),
              };
            }),
          };
        },
      },
    };
    const user = userEvent.setup();
    await renderApp(
      `/?module=tickets&from=${STATIONS.hankyuUmeda}&to=${STATIONS.kawaramachi}`,
      changed,
    );
    const dialog = await findLegacyFares();
    await waitFor(() =>
      expect(
        dialog.querySelector('[data-ticket-method="ic_card"] [data-fare-total]'),
      ).toHaveTextContent('410 日元'),
    );
    expect(
      dialog.querySelector('[data-ticket-method="ordinary_paper"] [data-fare-total]'),
    ).toHaveTextContent('420 日元');
    const paper = within(dialog).getByRole('radio', { name: copy.form.tickets.paper });
    await user.click(paper);
    expect(paper).toBeChecked();
    expect(
      within(screen.getByRole('main', { name: 'SENKIRO Route' })).getByRole('note'),
    ).toHaveTextContent(copy.state.demoBanner);
  });

  it('shows an unpriced quote without any amount, and refuses a non-station place', async () => {
    await renderApp(
      `/?module=tickets&from=${STATIONS.keihanYodoyabashi}&to=${STATIONS.gionShijo}`,
      slots(),
    );
    const dialog = await findLegacyFares();
    await waitFor(() =>
      expect(dialog.querySelector('[data-quote-status="MISSING_DATA"]')).not.toBeNull(),
    );
    expect(dialog.querySelector('[data-fare-total]')).toBeNull();
    expect(dialog).toHaveTextContent(copy.card.fareUnknown);
  });

  it('asks for stations when the URL names an area', async () => {
    await renderApp(`/?module=tickets&from=${AREAS.umeda}&to=${STATIONS.gionShijo}`, slots());
    const dialog = await findLegacyFares();
    expect(await within(dialog).findByText(copy.tickets.needStations)).toBeInTheDocument();
    expect(screen.getByRole('main', { name: 'SENKIRO Route' })).toHaveTextContent(
      copy.picker.stationOnly,
    );
  });

  it('says the engine is not connected without a route service', async () => {
    await renderApp('/?module=tickets', { atlasDataSource: KANSAI_FIXTURE_PROVIDER });
    const dialog = await findLegacyFares();
    await waitFor(() => expect(dialog).toHaveTextContent(copy.state.engineMissing));
  });
});

describe('unpriced fare explanations', () => {
  it.each(FARE_QUOTE_STATUSES.filter((status) => status !== 'OK'))(
    'renders the localized explanation before the unchanged detail for %s',
    (status) => {
      const detail = 'Original detail from the fare engine.';
      const localized = Object.entries(ROUTE_COPY);
      const view = render(
        localized.map(([lang, wording]) => (
          <div key={lang} lang={lang}>
            <UnpricedFareReason status={status} detail={detail} copy={wording} />
          </div>
        )),
      );
      expect(new Set(localized.map(([, wording]) => wording.fare.unpriced[status])).size).toBe(3);
      for (const [lang, wording] of localized) {
        const explanation = view.container.querySelector(`[lang="${lang}"]`);
        expect(explanation?.querySelector('span > span')?.textContent).toBe(
          wording.fare.unpriced[status],
        );
        expect(explanation?.querySelector('small')?.textContent).toBe(detail);
      }
    },
  );
});

describe('add-on product labels', () => {
  it('localises known products and shows the raw ID for one this UI does not know yet', () => {
    expect(surchargeLabel(ROUTE_COPY['zh-CN'], 'a_seat')).toBe('新快速 A 座席');
    expect(surchargeLabel(ROUTE_COPY.ja, 'premium_car')).toBe('京阪プレミアムカー');
    // CR-01 tiers have copy in all three locales.
    expect(surchargeLabel(ROUTE_COPY['zh-CN'], 'hinotori_regular')).toBe(
      'ひのとり 标准车厢（Regular）',
    );
    expect(surchargeLabel(ROUTE_COPY.ja, 'hinotori_premium')).toBe('ひのとり プレミアム車両');
    expect(surchargeLabel(ROUTE_COPY.en, 'hinotori_premium')).toBe('Hinotori Premium car');
    // A value added by a later contract revision before its copy lands shows its raw ID.
    expect(surchargeLabel(ROUTE_COPY.en, 'future_seat_product')).toBe('future_seat_product');
    // Never resolves inherited object keys as labels.
    expect(surchargeLabel(ROUTE_COPY.en, 'toString')).toBe('toString');
  });
});
