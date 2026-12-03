import { mkdir, readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { expect, type Page } from '@playwright/test';
import type { CommemorativeTemplateId, JourneyBackupFormat } from '@senkiro/contracts';
import { ATLAS_JOURNEY_MESSAGES } from '../../src/features/atlas/journey/atlas-journey-messages.ts';
import { JOURNEY_MESSAGES } from '../../src/features/journey/journey-messages.ts';
import { MUSEUM_MESSAGES } from '../../src/features/tickets-museum/museum-messages.ts';
import { JOURNEY_WEB } from '../../src/i18n/journey-web.ts';
import { directCards, keihan, openDetail, planRoute, station } from './exit-gate-2-cases.ts';

export const journey = JOURNEY_MESSAGES['zh-CN'];
export const museum = MUSEUM_MESSAGES['zh-CN'];
export const nav = JOURNEY_WEB['zh-CN'];
export const atlas = ATLAS_JOURNEY_MESSAGES['zh-CN'];
export const rides = (page: Page) => page.locator('[data-ride-id]');
export const metric = (page: Page, name: string) => page.locator(`[data-metric="${name}"]`);
export const mode = (page: Page) => page.locator('[data-journey-mode]');
export const storage = (page: Page) => page.locator('[data-journey-storage]');
export const trackLine = 'sk:line:kansai:jr-west-kyoto';
export const date = '2026-12-05';
export const reportPath = resolve('playwright-report/p3-w2-exit-gate');
export const watermark = 'SAMPLE · 記念用 · 乗車不可';

export function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') {
      errors.push(message.text());
    }
  });
  return errors;
}

export async function renderer(page: Page) {
  return page.evaluate(() => {
    const gl = document.createElement('canvas').getContext('webgl2');
    const debug = gl?.getExtension('WEBGL_debug_renderer_info');
    const result = gl
      ? String(gl.getParameter(debug?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER))
      : 'unavailable';
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return result;
  });
}

export async function openSingleRoute(page: Page, theme = 'light') {
  const dialog = await planRoute(page, keihan.from, keihan.to, { theme });
  return openDetail(page, directCards(dialog).first());
}

export async function recordRoute(page: Page) {
  await page.locator('[data-record-route]').click();
  await expect(page.locator('[data-manual-composer]')).toBeVisible();
}

export async function confirmRide(page: Page) {
  await page.getByRole('button', { name: journey.composer.confirmSave, exact: true }).click();
  await expect(page.locator('[data-manual-composer]')).toHaveCount(0);
}

export async function openManual(page: Page, line = trackLine) {
  const composer = page.locator('[data-manual-composer]');
  await composer.getByLabel(journey.composer.lineLabel).selectOption(line);
  await composer.getByLabel(journey.composer.dateLabel).fill(date);
  return composer;
}

export async function openMissingRouteReview(page: Page, theme = 'light') {
  const dialog = await planRoute(
    page,
    station('kintetsu-kintetsu-nara'),
    station('hanshin-ksj-006981'),
    { theme },
  );
  const card = directCards(dialog).filter({
    has: page.locator('[data-fare-status="MISSING_DATA"]'),
  });
  await openDetail(page, card.first());
  await recordRoute(page);
}

export async function startBackfill(page: Page) {
  await page.getByRole('button', { name: journey.composer.backfillButton, exact: true }).click();
  return openManual(page, 'sk:line:kansai:kintetsu-nara');
}

export function applyBackfill(page: Page) {
  return page.getByRole('button', { name: journey.composer.applyBackfill, exact: true }).click();
}

export async function collectTicket(page: Page, template: CommemorativeTemplateId) {
  await page.getByRole('button', { name: museum.navCollect, exact: true }).click();
  await page.getByRole('button', { name: museum.templateNames[template], exact: true }).click();
  await expect(page.getByText(museum.collectRuleStationFallback, { exact: true })).toBeVisible();
  await page.getByRole('button', { name: museum.collectSave, exact: true }).click();
  await expect(page.locator('[data-museum-detail]')).toBeVisible();
}

export async function downloadFile(page: Page, action: () => Promise<void>, target: string) {
  await mkdir(dirname(target), { recursive: true });
  const [download] = await Promise.all([page.waitForEvent('download'), action()]);
  await download.saveAs(target);
  expect(await download.failure()).toBeNull();
  return readFile(target);
}

export function backupFile(page: Page, format: JourneyBackupFormat, target: string) {
  return downloadFile(
    page,
    () => page.locator(`[data-journey-export="${format}"]`).click(),
    target,
  );
}

export async function restoreFile(page: Page, path: string) {
  await page.locator('[data-journey-import]').setInputFiles(path);
  await expect(page.locator('[data-journey-replace]')).toBeVisible();
  await page.getByRole('button', { name: nav.replace, exact: true }).click();
  await expect(page.locator('[data-journey-restored]')).toBeVisible();
}
