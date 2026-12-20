import { join } from 'node:path';
import { expect, type Page } from '@playwright/test';
import { kansaiTrackGraph } from '@senkiro/data-kansai';
import type { Map as MaplibreMap } from 'maplibre-gl';
import { RIDE_ENTRY_COPY } from '../../src/features/journey/ride-entry-copy.ts';
import { LANGUAGE_NAMES, MESSAGES } from '../../src/i18n/messages.ts';
import {
  date,
  entry,
  openEntry,
  pickEntry,
  selectEntryCandidate,
  watchErrors,
} from './exit-gate-3-cases.ts';
import { testForSpecFile } from './windows-spec-isolation.ts';

const test = testForSpecFile(import.meta.url);

const kyoto = 'sk:station:kansai:jr-west-kyoto';
const osaka = 'sk:station:kansai:jr-west-osaka';
const yodoyabashi = 'sk:station:kansai:osaka-metro-yodoyabashi';
const airport = 'sk:station:kansai:jr-west-ksj-007958';
const kyotoLine = 'sk:line:kansai:jr-west-kyoto';
const airportLine = 'sk:line:kansai:jr-west-kansai-airport';

test('a station picked on the Route map is used as the entry endpoint @cross @render', async ({
  page,
}) => {
  const errors = watchErrors(page);
  await page.addInitScript(() => {
    Reflect.set(globalThis, '__SENKIRO_ATLAS_DEBUG__', true);
  });
  const form = await openEntry(page);
  await form.getByRole('button', { name: '从地图选起点' }).click();
  const picker = form.locator('[data-map-pick="from"]');
  const canvas = picker.locator('canvas.maplibregl-canvas');
  await expect(canvas).toBeVisible();
  const station = kansaiTrackGraph.stations.find(({ id }) => id === kyoto);
  if (!station) {
    throw new Error('Published Kyoto Station is missing.');
  }
  const center = station.coordinates;
  const point = await page.evaluate(async ([lon, lat]) => {
    const map = Reflect.get(globalThis, '__SENKIRO_ATLAS_MAP__') as MaplibreMap;
    map.jumpTo({ center: [lon, lat], zoom: 15.5 });
    await new Promise<void>((ready) => {
      map.once('idle', () => ready());
      map.triggerRepaint();
    });
    const { x, y } = map.project([lon, lat]);
    return { x, y };
  }, center);
  await canvas.click({ position: point });
  await expect(picker.getByRole('radio', { name: /京都.*JR/ })).toHaveCount(1);
  await picker.getByRole('radio', { name: /京都.*JR/ }).check();
  await picker.locator('[data-map-confirm]').click();
  await expect(picker).toHaveCount(0);
  await expect(form.getByRole('combobox', { name: entry.board })).toHaveValue(/京都/);
  await pickEntry(form, entry.alight, osaka);
  await selectEntryCandidate(form, kyotoLine);
  await expect(form.locator('[data-ride-entry-leg]')).toHaveCount(1);
  expect(errors).toEqual([]);
});

test('a multi-leg candidate shows an arrow between the line symbols of each leg @cross', async ({
  page,
}) => {
  const errors = watchErrors(page);
  const form = await openEntry(page);
  await pickEntry(form, entry.board, yodoyabashi);
  await pickEntry(form, entry.alight, airport);
  await expect(form.getByText(entry.planning, { exact: true })).toHaveCount(0);
  const candidate = form.locator(`[data-entry-line-ids~="${airportLine}"]`).first();
  await expect(candidate).toBeVisible();

  // The radio keeps the line names as text; the symbols beside it are hidden from assistive
  // technology, so the legs are read from the hidden label and checked against the marks.
  const label = await candidate.evaluate((element) => {
    const hidden = element.querySelector('strong')?.firstElementChild;
    return hidden?.getAttribute('aria-hidden') === 'true' ? '' : (hidden?.textContent ?? '');
  });
  const strip = candidate.locator('strong > [aria-hidden="true"]');
  const sequence = await strip.evaluate((element) =>
    Array.from(element.children, (child) => {
      const box = child.getBoundingClientRect();
      return {
        kind: child.hasAttribute('data-symbol-source') ? 'symbol' : child.textContent,
        lineId: child.getAttribute('data-line-id'),
        left: box.left,
        right: box.right,
        top: box.top,
        visible: box.width > 0 && box.height > 0,
      };
    }),
  );
  const arrows = sequence.filter(({ kind }) => kind === '→');
  const legNames = label.split(' → ');
  expect(legNames.length).toBeGreaterThan(1);
  expect(arrows).toHaveLength(legNames.length - 1);
  expect(sequence.every(({ kind }) => kind === 'symbol' || kind === '→')).toBe(true);
  expect(sequence.at(0)?.kind).toBe('symbol');
  expect(sequence.at(-1)?.kind).toBe('symbol');
  sequence.forEach((item, index) => {
    expect(item.visible).toBe(true);
    if (item.kind !== '→') {
      return;
    }
    const before = sequence[index - 1];
    const after = sequence[index + 1];
    expect(before?.kind).toBe('symbol');
    expect(after?.kind).toBe('symbol');
    // On one row the arrow sits between the marks; if the row wraps, the next mark moves down.
    expect(item.left).toBeGreaterThanOrEqual(before?.right ?? Number.POSITIVE_INFINITY);
    if ((after?.top ?? 0) <= item.top + 1) {
      expect(after?.left ?? 0).toBeGreaterThanOrEqual(item.right);
    }
  });
  // Marks appear in the candidate's own line order.
  const marked = sequence.flatMap(({ lineId }) => (lineId ? [lineId] : []));
  expect(marked.join(' ')).toBe(await candidate.getAttribute('data-entry-line-ids'));
  expect(marked).toContain(airportLine);
  expect(errors).toEqual([]);
});

const output = process.env.SENKIRO_ENTRY_CAPTURE_DIR;
if (output) {
  const routes = [
    { id: 'kyoto-osaka', from: kyoto, to: osaka, line: kyotoLine, legs: 1 },
    { id: 'yodoyabashi-kix', from: yodoyabashi, to: airport, line: airportLine, legs: 3 },
  ] as const;
  for (const route of routes) {
    for (const theme of ['light', 'dark'] as const) {
      for (const viewport of [
        { width: 1440, height: 900 },
        { width: 390, height: 844 },
      ]) {
        test(`capture ${route.id} ${viewport.width}x${viewport.height} ${theme}`, async ({
          page,
        }) => {
          const errors = watchErrors(page);
          await page.setViewportSize(viewport);
          const form = await openEntry(page, theme);
          await form.getByLabel(entry.departureTime).fill('09:00');
          await pickEntry(form, entry.board, route.from);
          await pickEntry(form, entry.alight, route.to);
          await expect(form.getByText(entry.planning, { exact: true })).toHaveCount(0);
          await selectEntryCandidate(form, route.line);
          if (route.id === 'yodoyabashi-kix') {
            await expect(form.locator('[data-ride-entry-paths]')).toContainText(entry.trackOnly);
          }
          await expect(form.locator('[data-ride-entry-leg]')).toHaveCount(route.legs);
          await expect(form.getByText(entry.quoting, { exact: true })).toHaveCount(0);
          await form
            .locator('[data-ride-entry-paths]')
            .evaluate(
              (element, block: ScrollLogicalPosition) => element.scrollIntoView({ block }),
              viewport.width === 390 ? 'start' : 'center',
            );
          await page.screenshot({
            path: join(output, `${route.id}-${viewport.width}x${viewport.height}-${theme}.png`),
            animations: 'disabled',
          });
          expect(errors).toEqual([]);
        });
      }
    }
  }
}

async function assertEntryPlaceholdersFit(
  page: Page,
  lang: 'zh-CN' | 'ja' | 'en',
  pane: 'half' | 'full',
  zoom200 = false,
) {
  await page.goto(`/journey?view=record&lang=${lang}&theme=light&date=${date}&pane=${pane}`);
  const form = page.locator('[data-ride-entry]');
  await expect(form).toBeVisible();
  if (zoom200) {
    await page.evaluate(() => {
      document.documentElement.style.fontSize = '200%';
    });
  }
  const copy = RIDE_ENTRY_COPY[lang];
  for (const label of [copy.board, copy.alight, copy.via]) {
    const input = form.getByRole('combobox', { name: label, exact: true });
    await expect(input).toBeVisible();
    await input.scrollIntoViewIfNeeded();
    const fit = await input.evaluate((element) => {
      const el = element as HTMLInputElement;
      const formEl = el.closest('[data-ride-entry]');
      const formRect = formEl?.getBoundingClientRect();
      const rect = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      }
      const placeholderWidth = ctx && el.placeholder ? ctx.measureText(el.placeholder).width : 0;
      const availableWidth =
        rect.width -
        (Number.parseFloat(cs.borderLeftWidth) || 0) -
        (Number.parseFloat(cs.borderRightWidth) || 0) -
        (Number.parseFloat(cs.paddingLeft) || 0) -
        (Number.parseFloat(cs.paddingRight) || 0);
      return {
        placeholderWidth,
        availableWidth,
        rectRight: rect.right,
        formRight: formRect?.right ?? Number.POSITIVE_INFINITY,
        docOverflow: document.documentElement.scrollWidth - window.innerWidth,
      };
    });
    expect(fit.placeholderWidth).toBeLessThanOrEqual(fit.availableWidth);
    expect(fit.rectRight).toBeLessThanOrEqual(fit.formRight + 1);
    expect(fit.docOverflow).toBeLessThanOrEqual(1);
  }
}

test('station entry placeholders fit across zh-CN, ja, en in half/full/mobile/200% zoom and support keyboard via entry @cross', async ({
  page,
}) => {
  const errors = watchErrors(page);

  for (const lang of ['zh-CN', 'ja', 'en'] as const) {
    for (const pane of ['half', 'full'] as const) {
      await assertEntryPlaceholdersFit(page, lang, pane);
    }
  }

  await page.setViewportSize({ width: 390, height: 844 });
  for (const lang of ['en', 'ja', 'zh-CN'] as const) {
    await assertEntryPlaceholdersFit(page, lang, 'half');
  }

  await page.setViewportSize({ width: 1440, height: 900 });
  await assertEntryPlaceholdersFit(page, 'en', 'half', true);

  // Reset zoom and verify keyboard selection on Via station plus clear-button clearance.
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '';
  });
  await page.goto(`/journey?view=record&lang=en&theme=light&date=${date}&pane=half`);
  const form = page.locator('[data-ride-entry]');
  const viaInput = form.getByRole('combobox', { name: RIDE_ENTRY_COPY.en.via, exact: true });
  await viaInput.scrollIntoViewIfNeeded();
  const emptyPaddingRight = await viaInput.evaluate(
    (el) => Number.parseFloat(getComputedStyle(el).paddingRight) || 0,
  );
  expect(emptyPaddingRight).toBeLessThan(20);

  await viaInput.fill('Kyoto');
  await viaInput.press('ArrowDown');
  await expect(viaInput).toHaveAttribute('aria-activedescendant');
  await viaInput.press('Enter');
  await expect(viaInput).not.toHaveValue('');
  const filledPaddingRight = await viaInput.evaluate(
    (el) => Number.parseFloat(getComputedStyle(el).paddingRight) || 0,
  );
  expect(filledPaddingRight).toBeGreaterThanOrEqual(40);

  const clearVia = form.getByRole('button', {
    name: `${RIDE_ENTRY_COPY.en.clear} ${RIDE_ENTRY_COPY.en.via}`,
  });
  await expect(clearVia).toBeVisible();
  await clearVia.click();
  await expect(viaInput).toHaveValue('');
  expect(errors).toEqual([]);
});

test('switching UI language preserves entered boarding, alighting and via stations @cross', async ({
  page,
}) => {
  const errors = watchErrors(page);
  await page.goto(`/journey?view=record&lang=en&theme=light&date=${date}&pane=half`);
  const form = page.locator('[data-ride-entry]');
  await expect(form).toBeVisible();

  await pickEntry(form, RIDE_ENTRY_COPY.en.board, yodoyabashi);
  await pickEntry(form, RIDE_ENTRY_COPY.en.alight, airport);
  await pickEntry(form, RIDE_ENTRY_COPY.en.via, 'sk:station:kansai:jr-west-ksj-008072');

  await page.getByRole('button', { name: MESSAGES.en.shell.preferences }).click();

  await page.getByRole('radio', { name: LANGUAGE_NAMES.ja }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'ja');
  await expect(
    form.getByRole('combobox', { name: RIDE_ENTRY_COPY.ja.board, exact: true }),
  ).toHaveValue(/淀屋橋/);
  await expect(
    form.getByRole('combobox', { name: RIDE_ENTRY_COPY.ja.alight, exact: true }),
  ).toHaveValue(/関西空港/);
  await expect(
    form.getByRole('combobox', { name: RIDE_ENTRY_COPY.ja.via, exact: true }),
  ).toHaveValue(/日根野/);

  await page.getByRole('radio', { name: LANGUAGE_NAMES['zh-CN'] }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'zh-CN');
  await expect(
    form.getByRole('combobox', { name: RIDE_ENTRY_COPY['zh-CN'].board, exact: true }),
  ).toHaveValue(/淀屋桥/);
  await expect(
    form.getByRole('combobox', { name: RIDE_ENTRY_COPY['zh-CN'].alight, exact: true }),
  ).toHaveValue(/関西空港/);
  await expect(
    form.getByRole('combobox', { name: RIDE_ENTRY_COPY['zh-CN'].via, exact: true }),
  ).toHaveValue(/日根野/);

  await page.getByRole('radio', { name: LANGUAGE_NAMES.en }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(
    form.getByRole('combobox', { name: RIDE_ENTRY_COPY.en.board, exact: true }),
  ).toHaveValue(/Yodoyabashi/);
  await expect(
    form.getByRole('combobox', { name: RIDE_ENTRY_COPY.en.alight, exact: true }),
  ).toHaveValue(/関西空港/);
  await expect(
    form.getByRole('combobox', { name: RIDE_ENTRY_COPY.en.via, exact: true }),
  ).toHaveValue(/日根野/);
  expect(errors).toEqual([]);
});
