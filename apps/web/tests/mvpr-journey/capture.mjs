import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { chromium } from '@playwright/test';

const base = process.env.SENKIRO_MVPR_JOURNEY_URL ?? 'http://127.0.0.1:27673';
const output = path.resolve(
  process.env.SENKIRO_MVPR_JOURNEY_SHOTS ?? 'playwright-report/mvpr-journey/after',
);
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
const observations = [];

async function choose(page, label, query, result, touch = false) {
  await page.getByRole('combobox', { name: label }).fill(query);
  const option = page.getByRole('option', { name: result });
  if (touch) {
    await option.tap();
  } else {
    await option.click();
  }
}

async function setupLoop(page) {
  await page.getByRole('radio').first().check();
  await page.getByRole('button', { name: '往返' }).click();
  const go = page.getByRole('region', { name: '去程' });
  const back = page.getByRole('region', { name: '回程' });
  await back.getByLabel('乘车日期').fill('2026-12-05');
  await go.getByLabel('实际乘坐服务').selectOption('fixture-outbound');
  await back.getByLabel('实际乘坐服务').selectOption('fixture-return');
  await go.getByLabel('席别与附加券').selectOption('fixture-reserved');
  await back.getByLabel('席别与附加券').selectOption('fixture-green');
  await go.getByRole('button', { name: '223系' }).click();
  await back.getByRole('button', { name: '281系' }).click();
  await go.getByRole('button', { name: '按此金额记录' }).waitFor();
  return { go, back };
}

const scenes = [
  {
    id: '01-endpoints',
    scenario: '',
    lang: 'zh-CN',
    run: async (page) => {
      await choose(page, '上车站', '関西空港', /関西空港/);
      const to = page.getByRole('combobox', { name: '下车站' });
      await to.fill('日根');
      await to.press('ArrowDown');
      await page.getByRole('option', { name: /日根野/ }).waitFor();
      assert(await to.getAttribute('aria-activedescendant'));
      return page.locator('[data-ride-entry]');
    },
  },
  {
    id: '02-paths',
    scenario: 'loop',
    lang: 'zh-CN',
    run: async (page) => {
      assert.equal(await page.getByRole('radio').count(), 2);
      return page.locator('[data-ride-entry]');
    },
  },
  {
    id: '03-round-trip',
    scenario: 'loop',
    lang: 'zh-CN',
    run: async (page) => (await setupLoop(page)).go,
  },
  {
    id: '04-quote-payment',
    scenario: 'loop',
    lang: 'zh-CN',
    run: async (page) => {
      const { go, back } = await setupLoop(page);
      await go.getByText('来源', { exact: true }).click();
      await go.getByRole('button', { name: '按此金额记录' }).click();
      await back.getByLabel('实付方式').selectOption('unallocated');
      return go.locator('[data-ride-entry-quote]');
    },
  },
  {
    id: '05-japanese-search',
    mobile: true,
    scenario: '',
    lang: 'ja',
    run: async (page) => {
      await choose(page, '乗車駅', 'かんさい', /関西空港/, true);
      const to = page.getByRole('combobox', { name: '降車駅' });
      await to.tap();
      await to.fill('ひね');
      await page.getByRole('option', { name: /日根野/ }).waitFor();
      return to;
    },
  },
  {
    id: '06-vehicle-search',
    mobile: true,
    scenario: 'airport',
    lang: 'zh-CN',
    run: async (page) => {
      await page.getByLabel('实际乘坐服务').selectOption('w0-haruka');
      await page.getByRole('button', { name: '搜索其他车型' }).tap();
      const vehicle = page.getByRole('combobox', { name: '搜索其他车型' });
      await vehicle.tap();
      await vehicle.fill('E235');
      await page.getByRole('option', { name: /E235/ }).waitFor();
      return vehicle;
    },
  },
  {
    id: '07-failure-retains',
    mobile: true,
    scenario: 'airport',
    lang: 'zh-CN',
    run: async (page) => {
      const note = page.getByLabel('乘车备注（可选）');
      await note.fill('写入失败后保留的备注');
      await page.getByRole('button', { name: '确认并保存乘车' }).tap();
      const error = page.getByRole('alert');
      await error.waitFor();
      assert.equal(await note.inputValue(), '写入失败后保留的备注');
      return error;
    },
  },
];

try {
  for (const scene of scenes) {
    for (const theme of ['light', 'dark']) {
      const viewport = scene.mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 };
      const page = await browser.newPage({
        viewport,
        locale: scene.lang,
        isMobile: Boolean(scene.mobile),
        hasTouch: Boolean(scene.mobile),
        deviceScaleFactor: 1,
      });
      const errors = [];
      page.on('pageerror', (error) => errors.push(error.message));
      try {
        const url = new URL('/tests/mvpr-journey/preview.html', base);
        url.search = new URLSearchParams({
          scenario: scene.scenario,
          lang: scene.lang,
          theme,
        }).toString();
        await page.goto(url.href);
        const anchor = await scene.run(page);
        await anchor.evaluate((el) => el.scrollIntoView({ block: 'center' }));
        if (scene.id === '06-vehicle-search' || scene.id === '07-failure-retains') {
          await page.evaluate(
            (offset) => window.scrollBy(0, -offset),
            scene.id === '06-vehicle-search' ? 90 : 40,
          );
        }
        await page.evaluate(() => document.fonts.ready);
        const width = await page.evaluate(() => document.documentElement.scrollWidth);
        assert(width <= viewport.width, `${scene.id} ${theme} overflows to ${width}px`);
        assert.deepEqual(errors, []);
        const file = `${scene.id}-${theme}.png`;
        await page.screenshot({ path: path.join(output, file), animations: 'disabled' });
        observations.push({ file, viewport, width, pageErrors: errors.length });
      } finally {
        await page.close();
      }
    }
  }
  await writeFile(path.join(output, 'capture.json'), JSON.stringify(observations, null, 2));
  process.stdout.write(`${observations.length} captures in ${output}\n`);
} finally {
  await browser.close();
}
