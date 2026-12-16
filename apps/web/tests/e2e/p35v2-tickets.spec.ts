import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { expect, type Page } from '@playwright/test';
import { TICKET_FACE_STYLE_IDS } from '@senkiro/contracts';
import type { JourneyBackup } from '@senkiro/local-db';
import {
  backupFile,
  confirmRide,
  downloadFile,
  enterRide,
  mode,
  museum,
  nav,
  restoreFile,
  trackLine,
  watchErrors,
  watermark,
} from './exit-gate-3-cases.ts';
import { testForSpecFile } from './windows-spec-isolation.ts';

const test = testForSpecFile(import.meta.url);

/**
 * P3.5-W4-S6 · Operator-modelled ticket faces in the formal Ticket Museum.
 * Set SENKIRO_TICKET_SHOTS=<dir> to also capture every style in light and dark themes.
 */

const shotsDir = process.env.SENKIRO_TICKET_SHOTS;

const METRO_LINE = 'sk:line:kansai:osaka-metro-yotsubashi';

async function recordJrWestRide(
  page: Page,
  theme: 'light' | 'dark' = 'light',
  line: string = trackLine,
) {
  await page.goto(`/journey?view=record&line=${line}&theme=${theme}`);
  await enterRide(page, line);
  await confirmRide(page);
  await page.getByRole('link', { name: nav.museum, exact: true }).click();
  await expect(page.locator('[data-tickets-museum]')).toBeVisible();
}

function pngSize(bytes: Buffer): { width: number; height: number } {
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}

async function checkTicketAlbum(page: Page, check: () => Promise<void>) {
  const persistence = await mode(page).getAttribute('data-journey-mode');
  const skipReload =
    page.context().browser()?.browserType().name() === 'webkit' &&
    persistence === 'memory-fallback';
  const reason = 'This WebKit context reported memory-fallback, which cannot persist across reload';
  if (skipReload) {
    test.info().annotations.push({ type: 'persistence-step-skipped', description: reason });
  }
  await test.step('Ticket album survives a document reload', async (step) => {
    step.skip(skipReload, reason);
    await page.reload();
    await check();
  });
  if (skipReload) {
    await page.getByRole('button', { name: museum.navAlbum, exact: true }).click();
    await check();
  }
}

test('auto-matches the JR West style from the ride operator, persists it, and exports a 2× PNG @cross @render', async ({
  page,
}, info) => {
  const errors = watchErrors(page);
  await recordJrWestRide(page);
  await page.getByRole('button', { name: museum.navCollect, exact: true }).click();
  await page.locator('[data-collect-base="jr-fare"]').click();

  const part = page.locator('[data-collect-part="jr-fare"]');
  await expect(part).toHaveAttribute('data-face-style', 'jr-west');
  await expect(part).toHaveAttribute('data-style-reason', 'single-operator');
  await expect(part.locator('[data-style-notes="jr-west"]')).toContainText('TKT-JRW-BASE');
  await expect(part.locator('svg [data-face-style="jr-west"]')).toHaveCount(1);
  await expect(part.locator('svg')).toContainText(watermark);

  await page.getByRole('button', { name: museum.collectSave, exact: true }).click();
  await expect(page.locator('[data-detail-style="jr-west"]')).toBeVisible();

  const card = page.locator('[data-ticket-card]');
  await checkTicketAlbum(page, async () => {
    await expect(card).toHaveCount(1);
    await expect(card).toHaveAttribute('data-face-style', 'jr-west');
  });
  await card.getByRole('button', { name: museum.openDetail }).click();
  await expect(page.locator('[data-detail-style="jr-west"]')).toBeVisible();
  await expect(page.getByTestId('detail-specimen').locator('svg')).toContainText(watermark);

  const png = await downloadFile(
    page,
    () => page.getByRole('button', { name: museum.exportPng, exact: true }).click(),
    info.outputPath('jr-west-fare.png'),
  );
  expect(pngSize(png)).toEqual({ width: 1720, height: 1006 });
  const svg = (
    await downloadFile(
      page,
      () => page.getByRole('button', { name: museum.exportSvg, exact: true }).click(),
      info.outputPath('jr-west-fare.svg'),
    )
  ).toString();
  expect(svg).toContain('data-face-style="jr-west"');
  expect(svg).toContain(watermark);
  expect(svg).not.toMatch(/<image\b|qr|barcode|magnetic/i);
  expect(errors).toEqual([]);
});

test('a private-railway ride auto-matches its own operator style @cross', async ({ page }) => {
  const errors = watchErrors(page);
  await recordJrWestRide(page, 'light', METRO_LINE);
  await page.getByRole('button', { name: museum.navCollect, exact: true }).click();
  await page.locator('[data-collect-base="private-fare"]').click();
  const part = page.locator('[data-collect-part="private-fare"]');
  await expect(part).toHaveAttribute('data-face-style', 'osaka-metro');
  await expect(part).toHaveAttribute('data-style-reason', 'single-operator');
  await expect(part.locator('[data-style-notes="osaka-metro"]')).toContainText('TKT-OSM-BASE');
  await page.locator('[data-collect-base="jr-fare"]').click();
  await expect(page.locator('[data-collect-part="jr-fare"]')).toHaveAttribute(
    'data-style-reason',
    'kind-operator-mismatch',
  );
  expect(errors).toEqual([]);
});

test('a manual style pick is saved on the ticket and survives reload @cross', async ({ page }) => {
  const errors = watchErrors(page);
  await recordJrWestRide(page, 'dark');
  await page.getByRole('button', { name: museum.navCollect, exact: true }).click();
  await page.locator('[data-collect-base="jr-fare"]').click();
  await page.locator('[data-collect-addon="jr-ltd-exp-reserved"]').click();
  await page.locator('[data-reserved-input="departureTime"]').fill('09:15');
  await page.locator('[data-reserved-input="car"]').fill('6');
  await page.locator('[data-reserved-input="seat"]').fill('3B');
  await page.locator('[data-collect-style]').selectOption('jr-central');
  await expect(page.locator('[data-collect-part="jr-ltd-exp-reserved"]')).toHaveAttribute(
    'data-face-style',
    'jr-central',
  );
  await page.getByRole('button', { name: museum.collectSave, exact: true }).click();
  await expect(page.locator('[data-sibling-parts] button')).toHaveCount(2);

  await checkTicketAlbum(page, async () => {
    await expect(page.locator('[data-ticket-card]')).toHaveCount(2);
    for (const kind of ['jr-fare', 'jr-ltd-exp-reserved']) {
      await expect(page.locator(`[data-ticket-card][data-face-kind="${kind}"]`)).toHaveAttribute(
        'data-face-style',
        'jr-central',
      );
    }
  });
  await page
    .locator('[data-face-kind="jr-ltd-exp-reserved"]')
    .getByRole('button', { name: museum.openDetail })
    .click();
  await expect(page.locator('[data-detail-style="jr-central"]')).toBeVisible();
  await expect(page.getByTestId('detail-specimen').locator('svg')).toContainText('6号車 3番B席');
  expect(errors).toEqual([]);
});

test('a v2 face saved without styleId keeps its original look after restore; detail only previews @cross', async ({
  browser,
  page,
}, info) => {
  test.setTimeout(120_000);
  const errors = watchErrors(page);
  await recordJrWestRide(page);
  await page.getByRole('button', { name: museum.navCollect, exact: true }).click();
  await page.locator('[data-collect-base="jr-fare"]').click();
  await page.getByRole('button', { name: museum.collectSave, exact: true }).click();
  await expect(page.locator('[data-detail-style="jr-west"]')).toBeVisible();

  await page
    .getByRole('navigation')
    .getByRole('link', { name: /Journey/ })
    .first()
    .click();
  const exported: JourneyBackup = JSON.parse(
    (await backupFile(page, 'json', info.outputPath('styled.json'))).toString(),
  );
  expect(exported.tickets[0]?.face?.styleId).toBe('jr-west');
  // Same backup as a pre-v1.2 build would have written it.
  const unstyled: JourneyBackup = {
    ...exported,
    tickets: exported.tickets.map((ticket) => {
      if (ticket.face === null) {
        return ticket;
      }
      const { styleId: _dropped, ...face } = ticket.face;
      return { ...ticket, face };
    }),
  };
  const unstyledPath = info.outputPath('unstyled-v2.json');
  await writeFile(unstyledPath, JSON.stringify(unstyled));

  const context = await browser.newContext();
  try {
    const restored = await context.newPage();
    const restoreErrors = watchErrors(restored);
    await restored.goto('/journey');
    await restoreFile(restored, unstyledPath);
    await restored.getByRole('link', { name: nav.museum, exact: true }).click();
    const card = restored.locator('[data-ticket-card]');
    await expect(card).toHaveCount(1);
    await expect(card).toHaveAttribute('data-face-style', 'none');
    await expect(card.locator('svg [data-face-style]')).toHaveCount(0);
    await card.getByRole('button', { name: museum.openDetail }).click();
    await expect(restored.locator('[data-detail-style="none"]')).toBeVisible();

    await restored.locator('[data-detail-style-select]').selectOption('jr-east');
    await expect(restored.locator('[data-detail-style="jr-east"]')).toBeVisible();
    await checkTicketAlbum(restored, async () => {
      await expect(restored.locator('[data-ticket-card]')).toHaveAttribute(
        'data-face-style',
        'none',
      );
    });
    expect(restoreErrors).toEqual([]);
  } finally {
    await context.close();
  }
  expect(errors).toEqual([]);
});

test.describe('screenshots (SENKIRO_TICKET_SHOTS)', () => {
  test.skip(shotsDir === undefined, 'set SENKIRO_TICKET_SHOTS=<dir> to capture');

  for (const theme of ['light', 'dark'] as const) {
    test(`captures every face style · ${theme}`, async ({ page }) => {
      test.setTimeout(240_000);
      const dir = resolve(shotsDir ?? '.', theme);
      await mkdir(dir, { recursive: true });
      await page.setViewportSize({ width: 1440, height: 900 });
      // Private styles are captured on an Osaka Metro ride so the issuer line is a private one.
      await recordJrWestRide(page, theme, METRO_LINE);
      await page.getByRole('button', { name: museum.navCollect, exact: true }).click();
      await page.locator('[data-collect-base="private-fare"]').click();
      for (const styleId of TICKET_FACE_STYLE_IDS) {
        if (styleId.startsWith('jr-') || styleId === 'renraku-jr-private') {
          continue;
        }
        await page.locator('[data-collect-style]').selectOption(styleId);
        const part = page.locator('[data-collect-part="private-fare"]');
        await expect(part).toHaveAttribute('data-face-style', styleId);
        await part.locator('figure').screenshot({ path: resolve(dir, `${styleId}.png`) });
      }
      await page.getByRole('button', { name: museum.collectCancel, exact: true }).click();

      await recordJrWestRide(page, theme);
      await page.getByRole('button', { name: museum.navCollect, exact: true }).click();
      // Two rides are recorded now; pick the JR West one (西大路 → 桂川) explicitly.
      const rideSelect = page.locator('[data-museum-collect] select').first();
      const jrRide = await rideSelect
        .locator('option')
        .evaluateAll(
          (options) =>
            (options as HTMLOptionElement[]).find((o) => o.textContent?.includes('桂川'))?.value,
        );
      expect(jrRide).toBeTruthy();
      await rideSelect.selectOption(jrRide ?? '');
      await page.locator('[data-collect-base="jr-fare"]').click();
      await expect(page.locator('[data-collect-part="jr-fare"]')).toHaveAttribute(
        'data-face-style',
        'jr-west',
      );
      for (const styleId of TICKET_FACE_STYLE_IDS) {
        const jr = styleId.startsWith('jr-') || styleId === 'renraku-jr-private';
        if (!jr) {
          continue;
        }
        const base = jr ? 'jr-fare' : 'private-fare';
        await page.locator(`[data-collect-base="${base}"]`).click();
        if (jr) {
          await page.locator('[data-collect-addon="none"]').click();
        }
        await page.locator('[data-collect-style]').selectOption(styleId);
        const part = page.locator(`[data-collect-part="${base}"]`);
        await expect(part).toHaveAttribute('data-face-style', styleId);
        await part.locator('figure').screenshot({ path: resolve(dir, `${styleId}.png`) });
      }
      await page.locator('[data-collect-base="jr-fare"]').click();
      await page.locator('[data-collect-addon="jr-ltd-exp-reserved"]').click();
      await page.locator('[data-reserved-input="departureTime"]').fill('09:15');
      await page.locator('[data-reserved-input="arrivalTime"]').fill('09:43');
      await page.locator('[data-reserved-input="car"]').fill('6');
      await page.locator('[data-reserved-input="seat"]').fill('3B');
      await page.locator('[data-collect-style-auto]').click();
      await expect(page.locator('[data-collect-part="jr-ltd-exp-reserved"]')).toHaveAttribute(
        'data-face-style',
        'jr-west',
      );
      await page
        .locator('[data-collect-part="jr-ltd-exp-reserved"] figure')
        .screenshot({ path: resolve(dir, 'jr-west-mars-reserved.png') });
      await page.screenshot({ path: resolve(dir, 'collect-1440.png'), fullPage: true });
      await page.getByRole('button', { name: museum.collectSave, exact: true }).click();
      await expect(page.locator('[data-museum-detail]')).toBeVisible();
      await page.screenshot({ path: resolve(dir, 'detail-1440.png'), fullPage: true });
      await page.setViewportSize({ width: 390, height: 844 });
      await page.screenshot({ path: resolve(dir, 'detail-390.png'), fullPage: true });
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.getByRole('button', { name: museum.navAlbum, exact: true }).click();
      await expect(page.locator('[data-ticket-card]')).toHaveCount(2);
      await page.screenshot({ path: resolve(dir, 'album-1440.png'), fullPage: true });
      const png = await downloadFile(
        page,
        async () => {
          await page
            .locator('[data-face-kind="jr-ltd-exp-reserved"]')
            .getByRole('button', { name: museum.openDetail })
            .click();
          await page.getByRole('button', { name: museum.exportPng, exact: true }).click();
        },
        resolve(dir, 'export-jr-west-reserved.png'),
      );
      expect(pngSize(png)).toEqual({ width: 1720, height: 1272 });
      expect((await readFile(resolve(dir, 'export-jr-west-reserved.png'))).length).toBeGreaterThan(
        0,
      );
    });
  }
});
