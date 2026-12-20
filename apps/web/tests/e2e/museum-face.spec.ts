import { DatabaseSync } from 'node:sqlite';
import { expect } from '@playwright/test';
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

test('formal Ticket Museum persists typed reserved face & partSet across reload without SENKIRO Tickets title', async ({
  page,
}) => {
  const errors = watchErrors(page);
  await page.goto(`/journey?view=record&line=${trackLine}`);
  await enterRide(page);
  await confirmRide(page);

  await page.getByRole('link', { name: nav.museum, exact: true }).click();
  const section = page.locator('[data-tickets-museum]');
  await expect(section).toBeVisible();
  const heading = section.locator('h2');
  await expect(heading).toHaveText(museum.moduleTitle);
  await expect(heading).not.toContainText('SENKIRO Tickets');
  expect(await mode(page).getAttribute('data-journey-mode')).toBe('opfs-sahpool');

  await page.getByRole('button', { name: museum.navCollect, exact: true }).click();
  await page.locator('[data-collect-base="jr-fare"]').click();
  await page.locator('[data-collect-addon="jr-ltd-exp-reserved"]').click();
  await page.locator('[data-reserved-input="departureTime"]').fill('08:51');
  await page.locator('[data-reserved-input="arrivalTime"]').fill('09:22');
  await page.locator('[data-reserved-input="car"]').fill('4');
  await page.locator('[data-reserved-input="seat"]').fill('7A');
  await page.getByRole('button', { name: museum.collectSave, exact: true }).click();

  await expect(page.locator('[data-museum-detail]')).toBeVisible();
  await expect(page.locator('[data-sibling-parts] button')).toHaveCount(2);
  await page.locator('[data-sibling-parts] button').nth(1).click();
  await expect(page.locator('[data-detail-face="jr-ltd-exp-reserved"]')).toBeVisible();
  await expect(page.locator('[data-face-field="issuer"]')).toContainText('JR西日本');
  await expect(page.locator('[data-face-field="departureTime"]')).toContainText('08:51');
  await expect(page.locator('[data-face-field="arrivalTime"]')).toContainText('09:22');
  await expect(page.locator('[data-face-field="car"]')).toContainText('4');
  await expect(page.locator('[data-face-field="seat"]')).toContainText('7A');
  await expect(page.getByTestId('detail-specimen')).toContainText(watermark);

  await page.reload();
  await expect(page.locator('[data-ticket-card]')).toHaveCount(2);
  await page
    .locator('[data-face-kind="jr-ltd-exp-reserved"]')
    .getByRole('button', { name: museum.openDetail })
    .click();
  await expect(page.locator('[data-detail-face="jr-ltd-exp-reserved"]')).toBeVisible();
  await expect(page.locator('[data-sibling-parts] button')).toHaveCount(2);
  await expect(page.locator('[data-face-field="issuer"]')).toContainText('JR西日本');
  await expect(page.locator('[data-face-field="departureTime"]')).toContainText('08:51');
  await expect(page.locator('[data-face-field="arrivalTime"]')).toContainText('09:22');
  await expect(page.locator('[data-face-field="car"]')).toContainText('4');
  await expect(page.locator('[data-face-field="seat"]')).toContainText('7A');
  await expect(page.getByTestId('detail-specimen')).toContainText(watermark);
  expect(errors).toEqual([]);
});

test('exports v2 JSON, CSV, and SQLite backups with ticket face & partSet and restores identically in fresh contexts', async ({
  browser,
  page,
}, info) => {
  test.setTimeout(180_000);
  const errors = watchErrors(page);
  await page.goto(`/journey?view=record&line=${trackLine}`);
  await enterRide(page);
  await confirmRide(page);

  await page.getByRole('link', { name: nav.museum, exact: true }).click();
  await page.getByRole('button', { name: museum.navCollect, exact: true }).click();
  await page.locator('[data-collect-base="jr-fare"]').click();
  await page.locator('[data-collect-addon="jr-ltd-exp-reserved"]').click();
  await page.locator('[data-reserved-input="departureTime"]').fill('09:15');
  await page.locator('[data-reserved-input="arrivalTime"]').fill('09:50');
  await page.locator('[data-reserved-input="car"]').fill('6');
  await page.locator('[data-reserved-input="seat"]').fill('3B');
  await page.getByRole('button', { name: museum.collectSave, exact: true }).click();

  await expect(page.locator('[data-sibling-parts] button')).toHaveCount(2);
  await page.locator('[data-sibling-parts] button').nth(1).click();
  await expect(page.locator('[data-detail-face="jr-ltd-exp-reserved"]')).toBeVisible();
  const originalReservedSvg = (
    await downloadFile(
      page,
      () => page.getByRole('button', { name: museum.exportSvg, exact: true }).click(),
      info.outputPath('original-reserved.svg'),
    )
  ).toString();
  expect(originalReservedSvg).toContain(watermark);

  await page
    .getByRole('navigation')
    .getByRole('link', { name: /Journey/ })
    .first()
    .click();
  const formats = ['json', 'csv', 'sqlite'] as const;
  const paths = formats.map((format) => info.outputPath(`museum-v2.${format}`));
  const jsonBackup: JourneyBackup = JSON.parse(
    (await backupFile(page, 'json', paths[0] ?? '')).toString(),
  );
  expect(jsonBackup.schemaVersion).toBe(2);
  expect(jsonBackup.tickets).toHaveLength(2);
  const reservedTicket = jsonBackup.tickets.find(
    (t) => t.fareProductKind === 'jr-ltd-exp-reserved',
  );
  expect(reservedTicket?.face?.car.value).toBe('6');
  expect(reservedTicket?.face?.seat.value).toBe('3B');
  expect(reservedTicket?.partSet).toMatchObject({ part: 2, partCount: 2 });

  await backupFile(page, 'csv', paths[1] ?? '');
  await backupFile(page, 'sqlite', paths[2] ?? '');

  const sqlite = new DatabaseSync(paths[2] ?? '', { readOnly: true });
  try {
    expect(sqlite.prepare('PRAGMA user_version').get()).toEqual({ user_version: 2 });
  } finally {
    sqlite.close();
  }

  for (const [index, format] of formats.entries()) {
    const context = await browser.newContext();
    try {
      const restored = await context.newPage();
      const restoreErrors = watchErrors(restored);
      await restored.goto('/journey');
      await restoreFile(restored, paths[index] ?? '');
      await restored.getByRole('link', { name: nav.museum, exact: true }).click();
      await expect(restored.locator('[data-ticket-card]')).toHaveCount(2);
      await restored
        .locator('[data-face-kind="jr-ltd-exp-reserved"]')
        .getByRole('button', { name: museum.openDetail })
        .click();
      await expect(restored.locator('[data-detail-face="jr-ltd-exp-reserved"]')).toBeVisible();
      await expect(restored.locator('[data-sibling-parts] button')).toHaveCount(2);
      await expect(restored.locator('[data-face-field="departureTime"]')).toContainText('09:15');
      await expect(restored.locator('[data-face-field="arrivalTime"]')).toContainText('09:50');
      await expect(restored.locator('[data-face-field="car"]')).toContainText('6');
      await expect(restored.locator('[data-face-field="seat"]')).toContainText('3B');
      const restoredSvg = (
        await downloadFile(
          restored,
          () => restored.getByRole('button', { name: museum.exportSvg, exact: true }).click(),
          info.outputPath(`restored-${format}-reserved.svg`),
        )
      ).toString();
      expect(restoredSvg).toBe(originalReservedSvg);
      expect(restoreErrors).toEqual([]);
    } finally {
      await context.close();
    }
  }
  expect(errors).toEqual([]);
});
