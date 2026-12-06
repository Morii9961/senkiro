import { expect, type Locator, type Page } from '@playwright/test';
import { ROUTE_COPY } from '../../src/features/route/route-messages.ts';

export const copy = ROUTE_COPY['zh-CN'];
export const travelDate = '2026-12-05';
export const station = (slug: string) => `sk:station:kansai:${slug}`;
export const area = (slug: string) => `sk:area:kansai:${slug}`;
export const umeda = area('osaka-umeda');
export const shijo = area('kyoto-shijo');
export const kyotoStation = area('kyoto-station');

export const throughCases = [
  {
    key: 'hankyu-metro',
    from: station('hankyu-ksj-006543'),
    to: station('osaka-metro-ksj-007483'),
    ticket: 'paper',
    amounts: [240, 290],
  },
  {
    key: 'kintetsu-karasuma',
    from: station('kyoto-subway-ksj-005791'),
    to: station('kintetsu-ksj-006538'),
    ticket: 'ic',
    amounts: [330, 430],
  },
  {
    key: 'keishin-tozai',
    from: station('kyoto-subway-sanjo-keihan'),
    to: station('keihan-ksj-005954'),
    ticket: 'ic',
    amounts: [210, 260],
  },
  {
    key: 'hanshin-kintetsu',
    from: station('kintetsu-ksj-007363'),
    to: station('hanshin-ksj-006981'),
    ticket: 'paper',
    amounts: [360, 340],
  },
] as const;

export const guideCases = [
  {
    hub: 'umeda',
    name: '梅田',
    from: station('jr-west-shinosaka'),
    to: station('hankyu-kyoto-kawaramachi'),
    stepFree: false,
  },
  {
    hub: 'kyoto',
    name: '京都',
    from: station('jr-west-osaka'),
    to: station('kyoto-subway-shijo'),
    stepFree: true,
  },
] as const;

export const shinkansen = {
  from: station('jr-central-shinosaka'),
  to: station('jr-central-kyoto'),
};

export const keihan = {
  from: station('keihan-yodoyabashi'),
  to: station('keihan-gion-shijo'),
};

export const search = (page: Page) => new URL(page.url()).searchParams;
// P3.5-W2: Route is a full page (`main`), no longer the map drawer.
export const routeDialog = (page: Page) => page.getByRole('main', { name: 'SENKIRO Route' });
export const routeCards = (dialog: Locator) => dialog.locator('article[data-itinerary-id]');
export const directCards = (dialog: Locator) =>
  routeCards(dialog).filter({ has: dialog.page().getByText(copy.card.direct, { exact: true }) });
export const fareTotals = (view: Locator) => view.locator('[data-fare-total]');

export function routeUrl(from: string, to: string, options: Record<string, string> = {}): string {
  const params = new URLSearchParams({
    module: 'route',
    lang: 'zh-CN',
    from,
    to,
    date: travelDate,
    time: '12:00',
    timeMode: 'depart',
    ticket: 'paper',
    ...options,
  });
  return `/?${params}`;
}

export async function planRoute(
  page: Page,
  from: string,
  to: string,
  options?: Record<string, string>,
): Promise<Locator> {
  await page.goto(routeUrl(from, to, options));
  const dialog = routeDialog(page);
  // Cold browser startup includes both the module Worker handshake and the first query.
  const outcome = dialog.locator(
    '[data-route-state="results"], [data-route-state="error"], [data-route-state="no-route"]',
  );
  await expect(outcome).toBeVisible({ timeout: 45_000 });
  await expect(outcome).toHaveAttribute('data-route-state', 'results');
  await expect(
    dialog.locator('[data-demo-data], [data-schedule-precision="demo_synthetic"]'),
  ).toHaveCount(0);
  return dialog;
}

export async function openDetail(page: Page, card: Locator): Promise<Locator> {
  const id = await card.getAttribute('data-itinerary-id');
  await card.getByRole('button', { name: copy.card.expand }).click();
  await expect.poll(() => search(page).get('plan')).toBe(id);
  const detail = routeDialog(page).locator(`[data-itinerary-detail="${id}"]`);
  await expect(detail).toBeVisible();
  return detail;
}

export async function openGuide(
  page: Page,
  scenario: (typeof guideCases)[number],
  options?: Record<string, string>,
): Promise<{ guide: Locator; detail: Locator }> {
  const dialog = await planRoute(page, scenario.from, scenario.to, options);
  const matching = routeCards(dialog).filter({
    has: page.getByText(/换乘 1 次/),
  });
  const card = scenario.stepFree
    ? matching.and(dialog.locator('article[data-step-free="true"]')).first()
    : matching.first();
  const detail = await openDetail(page, card);
  await detail.locator(`[data-open-tour="${scenario.hub}"]`).click();
  const guide = page.getByRole('dialog', { name: scenario.name, exact: true });
  await expect(guide.locator('[data-station-explorer]')).toHaveAttribute(
    'data-route-prefill',
    'applied',
    { timeout: 45_000 },
  );
  return { guide, detail };
}
