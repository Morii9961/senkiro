import { appendFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { expect, type Page } from '@playwright/test';
import { type Locale, TICKET_FACE_STYLE_IDS } from '@senkiro/contracts';
import type { JourneyBackup } from '@senkiro/local-db';
import { FACE_MESSAGES } from '../../src/features/tickets-museum/face-messages.ts';
import {
  CONNECTION_MESSAGES,
  MUSEUM_MESSAGES,
} from '../../src/features/tickets-museum/museum-messages.ts';
import {
  backupFile,
  confirmRide,
  downloadFile,
  enterRide,
  entry,
  mode,
  museum,
  nav,
  openEntry,
  pickEntry,
  restoreFile,
  selectEntryCandidate,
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
const w6s5Shots = process.env.SENKIRO_W6_S5_SHOTS;

const METRO_LINE = 'sk:line:kansai:osaka-metro-yotsubashi';
const JR_WEST_ORIGIN_ID = 'sk:station:kansai:jr-west-ksj-006096';
const JR_WEST_DEST_ID = 'sk:station:kansai:jr-west-ksj-006152';

interface W6S5ShotEntry {
  readonly file: string;
  readonly lang: Locale;
  readonly theme: 'light' | 'dark';
  readonly viewport: string;
  readonly state: string;
  readonly url: string;
  readonly scrollWidth: number;
  readonly overflow: boolean;
  readonly errors: number;
}

async function captureW6S5Shot(
  page: Page,
  dir: string,
  entry: Omit<W6S5ShotEntry, 'scrollWidth' | 'overflow'>,
): Promise<W6S5ShotEntry> {
  const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
  const viewportWidth = page.viewportSize()?.width ?? 1440;
  await page.screenshot({ path: resolve(dir, entry.file), animations: 'disabled' });
  return {
    ...entry,
    scrollWidth,
    overflow: scrollWidth > viewportWidth,
  };
}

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

  const detail = page.locator('[data-museum-detail]');
  await expect(detail.locator('[data-actual-station="origin"]')).toContainText('西大路');
  await expect(detail.locator('[data-actual-station="destination"]')).toContainText('桂川');
  await expect(detail).not.toContainText('sk:station:');

  const idToggle = detail.locator('[data-actual-station-ids-toggle]');
  await expect(idToggle).toHaveAttribute('aria-expanded', 'false');
  await idToggle.focus();
  await page.keyboard.press('Enter');
  await expect(idToggle).toHaveAttribute('aria-expanded', 'true');
  await expect(detail.locator('[data-actual-station-id="origin"] code')).toHaveText(
    JR_WEST_ORIGIN_ID,
  );
  await expect(detail.locator('[data-actual-station-id="destination"] code')).toHaveText(
    JR_WEST_DEST_ID,
  );
  await page.keyboard.press('Space');
  await expect(idToggle).toHaveAttribute('aria-expanded', 'false');
  await expect(detail).not.toContainText('sk:station:');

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

  await expect(detail.locator('[data-actual-station="origin"]')).toContainText('西大路');
  await expect(detail.locator('[data-actual-station="destination"]')).toContainText('桂川');
  await expect(detail.locator('[data-face-field="amount"]')).toContainText(
    FACE_MESSAGES['zh-CN'].emptyValue,
  );
  await expect(page.getByTestId('detail-specimen').locator('svg')).toContainText(watermark);

  if (w6s5Shots && info.project.name === 'chromium') {
    await mkdir(w6s5Shots, { recursive: true });
    const rows: W6S5ShotEntry[] = [];
    const plans: readonly {
      readonly lang: Locale;
      readonly theme: 'light' | 'dark';
      readonly viewport: { readonly width: number; readonly height: number };
      readonly captureExpanded: boolean;
    }[] = [
      {
        lang: 'zh-CN',
        theme: 'light',
        viewport: { width: 1440, height: 900 },
        captureExpanded: true,
      },
      {
        lang: 'zh-CN',
        theme: 'dark',
        viewport: { width: 1440, height: 900 },
        captureExpanded: true,
      },
      {
        lang: 'zh-CN',
        theme: 'light',
        viewport: { width: 390, height: 844 },
        captureExpanded: true,
      },
      {
        lang: 'zh-CN',
        theme: 'dark',
        viewport: { width: 390, height: 844 },
        captureExpanded: true,
      },
      { lang: 'ja', theme: 'light', viewport: { width: 1440, height: 900 }, captureExpanded: true },
      { lang: 'ja', theme: 'dark', viewport: { width: 390, height: 844 }, captureExpanded: true },
      { lang: 'en', theme: 'light', viewport: { width: 1440, height: 900 }, captureExpanded: true },
      { lang: 'en', theme: 'dark', viewport: { width: 390, height: 844 }, captureExpanded: true },
    ];
    for (const plan of plans) {
      await page.setViewportSize(plan.viewport);
      const url = new URL(page.url());
      url.searchParams.set('lang', plan.lang);
      url.searchParams.set('theme', plan.theme);
      url.searchParams.set('pane', 'full');
      await page.goto(url.toString());
      await card
        .getByRole('button', { name: MUSEUM_MESSAGES[plan.lang].openDetail, exact: true })
        .click();
      await expect(detail.locator('[data-actual-stations]')).toBeVisible();
      await expect(detail).not.toContainText('sk:station:');
      const faceCopy = FACE_MESSAGES[plan.lang];
      const originItem = detail.locator('[data-actual-station="origin"]');
      const destItem = detail.locator('[data-actual-station="destination"]');
      await expect(originItem).not.toContainText(faceCopy.actualStationNameUnavailable);
      await expect(destItem).not.toContainText(faceCopy.actualStationNameUnavailable);

      const toggle = detail.locator('[data-actual-station-ids-toggle]');
      await expect(toggle).toHaveText(faceCopy.actualStationIdsShow);
      await detail.locator('[data-actual-stations]').scrollIntoViewIfNeeded();
      rows.push(
        await captureW6S5Shot(page, w6s5Shots, {
          file: `16-museum-detail-${plan.lang}-${plan.viewport.width}-${plan.theme}.png`,
          lang: plan.lang,
          theme: plan.theme,
          viewport: `${plan.viewport.width}x${plan.viewport.height}`,
          state: 'default-collapsed',
          url: page.url(),
          errors: errors.length,
        }),
      );

      if (plan.captureExpanded) {
        await toggle.focus();
        await page.keyboard.press('Enter');
        await expect(toggle).toHaveAttribute('aria-expanded', 'true');
        await expect(toggle).toHaveText(faceCopy.actualStationIdsHide);
        await expect(detail.locator('[data-actual-station-id="origin"] code')).toHaveText(
          JR_WEST_ORIGIN_ID,
        );
        await expect(detail.locator('[data-actual-station-id="destination"] code')).toHaveText(
          JR_WEST_DEST_ID,
        );
        await detail.locator('[data-actual-stations]').scrollIntoViewIfNeeded();
        rows.push(
          await captureW6S5Shot(page, w6s5Shots, {
            file: `16-museum-detail-${plan.lang}-${plan.viewport.width}-${plan.theme}-expanded.png`,
            lang: plan.lang,
            theme: plan.theme,
            viewport: `${plan.viewport.width}x${plan.viewport.height}`,
            state: 'keyboard-expanded',
            url: page.url(),
            errors: errors.length,
          }),
        );
      }
    }
    await page.setViewportSize({ width: 1440, height: 900 });
    const lines = [
      '# P3.5-W6-S5 实拍截图索引（Chromium 生产预览）',
      '',
      '| 文件 | 语种 | 主题 | 视口 | 状态 | scrollWidth | 横向溢出 | 控制台错误 | URL |',
      '|---|---|---|---|---|---|---|---|---|',
      ...rows.map(
        (row) =>
          `| \`${row.file}\` | ${row.lang} | ${row.theme} | ${row.viewport} | ${row.state} | ${row.scrollWidth} | ${row.overflow ? '是' : '否'} | ${row.errors} | \`${row.url}\` |`,
      ),
      '',
    ];
    await writeFile(resolve(w6s5Shots, 'INDEX.md'), lines.join('\n'), 'utf8');
  }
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

/**
 * P3.5-W5-S4 · the connection-ticket face on rides entered through the real station-first form.
 * Yodoyabashi (Osaka Metro) → Kansai Airport (JR West) is entered once and saved as one ride per
 * leg, each on a single operator, so every leg auto-matches its own operator's style. The
 * connection style is reached by the rider's own pick on the JR leg and is kept on the ticket.
 */
test('a ride entered through the station-first form can carry the connection-ticket face @cross', async ({
  page,
}) => {
  const errors = watchErrors(page);
  const form = await openEntry(page);
  await pickEntry(form, entry.board, 'sk:station:kansai:osaka-metro-yodoyabashi');
  await pickEntry(form, entry.alight, 'sk:station:kansai:jr-west-ksj-007958');
  await expect(form.getByText(entry.planning, { exact: true })).toHaveCount(0);
  await selectEntryCandidate(
    form,
    'sk:line:kansai:osaka-metro-midosuji',
    'sk:line:kansai:jr-west-kansai-airport',
  );
  await expect(form.locator('[data-ride-entry-leg]')).toHaveCount(3);
  await confirmRide(page);
  await page.getByRole('link', { name: nav.museum, exact: true }).click();
  await expect(page.locator('[data-tickets-museum]')).toBeVisible();
  await page.getByRole('button', { name: museum.navCollect, exact: true }).click();

  // One saved ride per leg: the station-first form stores the three legs separately.
  const rideSelect = page.locator('[data-museum-collect] select').first();
  await expect(rideSelect.locator('option')).toHaveCount(3);
  const options = await rideSelect.locator('option').evaluateAll((items) =>
    (items as HTMLOptionElement[]).map(({ value, textContent }) => ({
      value,
      text: textContent ?? '',
    })),
  );
  const ride = (station: string) => {
    const option = options.find(({ text }) => text.includes(station));
    expect(option, station).toBeDefined();
    return option?.value ?? '';
  };

  // Each leg is matched by its own operator.
  await rideSelect.selectOption(ride('淀屋桥'));
  await page.locator('[data-collect-base="private-fare"]').click();
  const metro = page.locator('[data-collect-part="private-fare"]');
  await expect(metro).toHaveAttribute('data-face-style', 'osaka-metro');
  await expect(metro).toHaveAttribute('data-style-reason', 'single-operator');

  await rideSelect.selectOption(ride('天王寺（JR）'));
  await page.locator('[data-collect-base="jr-fare"]').click();
  const part = page.locator('[data-collect-part="jr-fare"]');
  await expect(part).toHaveAttribute('data-face-style', 'jr-west');
  await expect(part).toHaveAttribute('data-style-reason', 'single-operator');

  await page.locator('[data-collect-style]').selectOption('renraku-jr-private');
  await expect(part).toHaveAttribute('data-face-style', 'renraku-jr-private');
  await expect(part.locator('svg [data-face-style="renraku-jr-private"]')).toHaveCount(1);
  await expect(part.locator('svg')).toContainText('連 絡 乗 車 券');
  await expect(part.locator('svg')).toContainText(watermark);
  await page.getByRole('button', { name: museum.collectSave, exact: true }).click();
  await expect(page.locator('[data-detail-style="renraku-jr-private"]')).toBeVisible();
  await expect(page.getByTestId('detail-specimen').locator('svg')).toContainText(watermark);

  await checkTicketAlbum(page, async () => {
    const card = page.locator('[data-ticket-card]');
    await expect(card).toHaveCount(1);
    await expect(card).toHaveAttribute('data-face-style', 'renraku-jr-private');
  });
  expect(errors).toEqual([]);
});

test('confirmed JR and Kintetsu rides auto-match one connection ticket @cross @render', async ({
  page,
}, info) => {
  const errors = watchErrors(page);
  const form = await openEntry(page);
  await pickEntry(form, entry.board, 'sk:station:kansai:jr-west-ksj-007434');
  await pickEntry(form, entry.alight, 'sk:station:kansai:kintetsu-ksj-007470');
  await selectEntryCandidate(
    form,
    'sk:line:kansai:jr-west-loop',
    'sk:line:kansai:kintetsu-minamiosaka',
  );
  await expect(form.locator('[data-ride-entry-leg]')).toHaveCount(2);
  await confirmRide(page);
  await page.getByRole('link', { name: nav.museum, exact: true }).click();
  await page.getByRole('button', { name: museum.navCollect, exact: true }).click();
  const collect = page.locator('[data-museum-collect]');
  await expect(collect.locator('select').first().locator('option')).toHaveCount(2);
  await expect(collect.locator('[data-connection-preview]')).toHaveCount(0);
  await collect.locator('[data-connection-mode]').click();

  const copy = CONNECTION_MESSAGES['zh-CN'];
  const select = collect.locator('[data-connection-select]');
  const picked = collect.locator('[data-connection-selected]');
  const preview = collect.locator('[data-connection-preview]');
  const confirm = collect.locator('[data-connection-confirm]');
  await expect(confirm).toBeDisabled();
  await expect(select.locator('option')).toHaveCount(3);
  for (const station of ['河堀口', '寺田町']) {
    const option = select.locator('option').filter({ hasText: station });
    await expect(option).toHaveCount(1);
    const id = await option.getAttribute('value');
    expect(id).toBeTruthy();
    await select.selectOption(id ?? '');
    await collect.getByRole('button', { name: copy.add, exact: true }).click();
  }
  await expect(preview).toHaveCount(0);
  await confirm.click();
  await expect(collect.getByRole('alert')).toHaveText(copy.unavailable);
  await expect(preview).toHaveCount(0);
  await picked.first().getByRole('button', { name: copy.down, exact: true }).click();
  await expect(picked.first()).toContainText('寺田町');
  await confirm.click();
  await expect(preview).toHaveAttribute('data-style-reason', 'jr-private-connection');
  await expect(preview).toHaveAttribute('data-face-style', 'renraku-jr-private');
  await expect(preview.locator('svg')).toContainText('連 絡 乗 車 券');
  await expect(preview.locator('svg')).toContainText(watermark);
  await expect(preview.locator('svg')).not.toContainText('JR線');
  await expect(preview.locator('svg')).not.toContainText('発売当日限り');
  await picked.first().getByRole('button', { name: copy.down, exact: true }).click();
  await expect(preview).toHaveCount(0);
  await picked.first().getByRole('button', { name: copy.down, exact: true }).click();
  await confirm.click();
  await expect(preview).toHaveAttribute('data-style-reason', 'jr-private-connection');

  const captures = process.env.SENKIRO_E1_SHOTS;
  if (captures && info.project.name === 'chromium') {
    await mkdir(captures, { recursive: true });
    await preview.scrollIntoViewIfNeeded();
    await page.screenshot({
      path: resolve(captures, 'confirm-zh-CN-1440-light.png'),
      animations: 'disabled',
    });
    await page.setViewportSize({ width: 390, height: 844 });
    await preview.scrollIntoViewIfNeeded();
    await page.screenshot({
      path: resolve(captures, 'confirm-zh-CN-390-light.png'),
      animations: 'disabled',
    });
    await page.setViewportSize({ width: 1440, height: 900 });
  }

  await collect.locator('[data-connection-save]').click();
  const detail = page.locator('[data-museum-detail]');
  await expect(detail.locator('[data-detail-style="renraku-jr-private"]')).toBeVisible();
  const coverage = detail.locator('[data-covered-ride]');
  await expect(coverage).toHaveCount(2);
  await expect(detail.locator('[data-face-field="conditions"]')).toHaveCount(0);
  await expect(coverage.first()).toContainText('寺田町');
  await expect(coverage.last()).toContainText('河堀口');
  await expect(detail.locator('[data-actual-station-ids-toggle]')).toHaveCount(0);
  await expect(detail).not.toContainText('sk:station:');
  await expect(detail.getByTestId('detail-specimen').locator('svg')).toContainText(watermark);

  const card = page.locator('[data-ticket-card]');
  await checkTicketAlbum(page, async () => {
    await expect(card).toHaveCount(1);
    await expect(card).toHaveAttribute('data-face-style', 'renraku-jr-private');
  });
  await card.getByRole('button', { name: museum.openDetail, exact: true }).click();
  await expect(coverage).toHaveCount(2);
  const svg = (
    await downloadFile(
      page,
      () => page.getByRole('button', { name: museum.exportSvg, exact: true }).click(),
      info.outputPath('confirmed-connection.svg'),
    )
  ).toString('utf8');
  expect(svg).toContain('連絡会社線');
  expect(svg).toContain(watermark);
  expect(svg).not.toMatch(/<image\b|qr|barcode|magnetic|JR線|発売当日限り|[¥￥][0-9]/i);
  const png = await downloadFile(
    page,
    () => page.getByRole('button', { name: museum.exportPng, exact: true }).click(),
    info.outputPath('confirmed-connection.png'),
  );
  expect(pngSize(png)).toEqual({ width: 1720, height: 1006 });

  if (captures && info.project.name === 'chromium') {
    for (const lang of ['zh-CN', 'ja', 'en'] as const) {
      const url = new URL(page.url());
      url.searchParams.set('lang', lang);
      url.searchParams.set('theme', lang === 'ja' ? 'dark' : 'light');
      await page.goto(url.toString());
      await card
        .getByRole('button', { name: MUSEUM_MESSAGES[lang].openDetail, exact: true })
        .click();
      await expect(
        detail.getByText(CONNECTION_MESSAGES[lang].savedCoverage, { exact: true }),
      ).toBeVisible();
      await expect(coverage).toHaveCount(2);
      for (const viewport of [
        { width: 1440, height: 900 },
        { width: 390, height: 844 },
      ]) {
        await page.setViewportSize(viewport);
        await detail.locator('[data-connection-coverage]').scrollIntoViewIfNeeded();
        await page.screenshot({
          path: resolve(
            captures,
            `saved-${lang}-${viewport.width}-${url.searchParams.get('theme')}.png`,
          ),
          animations: 'disabled',
        });
      }
    }
  }
  if (w6s5Shots && info.project.name === 'chromium') {
    await mkdir(w6s5Shots, { recursive: true });
    const connRows: W6S5ShotEntry[] = [];
    for (const plan of [
      { theme: 'light' as const, viewport: { width: 1440, height: 900 } },
      { theme: 'dark' as const, viewport: { width: 390, height: 844 } },
    ]) {
      await page.setViewportSize(plan.viewport);
      const url = new URL(page.url());
      url.searchParams.set('lang', 'zh-CN');
      url.searchParams.set('theme', plan.theme);
      url.searchParams.set('pane', 'full');
      await page.goto(url.toString());
      await card
        .getByRole('button', { name: MUSEUM_MESSAGES['zh-CN'].openDetail, exact: true })
        .click();
      await expect(coverage).toHaveCount(2);
      await expect(detail.locator('[data-actual-station-ids-toggle]')).toHaveCount(0);
      await expect(detail).not.toContainText('sk:station:');
      await detail.locator('[data-connection-coverage]').scrollIntoViewIfNeeded();
      connRows.push(
        await captureW6S5Shot(page, w6s5Shots, {
          file: `16-museum-detail-connection-zh-CN-${plan.viewport.width}-${plan.theme}.png`,
          lang: 'zh-CN',
          theme: plan.theme,
          viewport: `${plan.viewport.width}x${plan.viewport.height}`,
          state: 'connection-coverage-guard',
          url: page.url(),
          errors: errors.length,
        }),
      );
    }
    await page.setViewportSize({ width: 1440, height: 900 });
    await appendFile(
      resolve(w6s5Shots, 'INDEX.md'),
      `${connRows
        .map(
          (row) =>
            `| \`${row.file}\` | ${row.lang} | ${row.theme} | ${row.viewport} | ${row.state} | ${row.scrollWidth} | ${row.overflow ? '是' : '否'} | ${row.errors} | \`${row.url}\` |`,
        )
        .join('\n')}\n`,
      'utf8',
    );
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
