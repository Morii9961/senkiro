import assert from 'node:assert/strict';
import { expect } from '@playwright/test';
import { guideCases, openGuide } from '../e2e/exit-gate-2-cases.ts';
import { sceneSnapshot, waitForScene } from './probe.mjs';

const jr = 'sk:place:umeda:jr-7-8';
const hk = 'sk:place:umeda:hk-1';
const other = 'sk:place:umeda:jr-9-10';
const nearer = 'sk:place:umeda:jr-5-6';
const desktop = { width: 1440, height: 900 };
const phone = { width: 390, height: 844 };

export async function verifyRouteIsolation({
  setup,
  enter,
  exit,
  restore,
  rotate,
  floor,
  record,
  closeTo,
  data,
}) {
  const scenarios = [
    { name: 'clear', theme: 'light', viewport: desktop, expected: ['', hk, false] },
    { name: 'swap', theme: 'dark', viewport: desktop, expected: [hk, jr, false] },
    { name: 'step-free', theme: 'dark', viewport: phone, expected: [jr, hk, true] },
    { name: 'facility', theme: 'light', viewport: phone, expected: [other, nearer, false] },
    { name: 'unprefilled', theme: 'light', viewport: desktop, expected: [hk, jr, false] },
  ];
  const failures = [];
  for (const { name, theme, viewport, expected } of scenarios) {
    const mobile = viewport === phone;
    const { context, page } = await setup(theme, viewport, mobile);
    try {
      const explorer = page.locator('[data-station-explorer]');
      const from = explorer.getByRole('combobox', { name: '起点', exact: true });
      const to = explorer.getByRole('combobox', { name: '终点', exact: true });
      const mode = explorer.getByRole('checkbox', { name: '无台阶', exact: true });
      const swap = explorer.getByRole('button', { name: '交换', exact: true });
      const step = explorer.locator('[data-route-step="2"]');
      const checked = explorer.locator('[data-route-step][aria-pressed=true]');
      const readRoute = async () => ({
        url: page.url(),
        from: await from.inputValue(),
        to: await to.inputValue(),
        stepFree: await mode.isChecked(),
        prefill: await explorer.getAttribute('data-route-prefill'),
        level: await explorer.getAttribute('data-active-level'),
        steps: await explorer.locator('[data-route-step]').allTextContents(),
        active: await checked.evaluateAll(
          (steps) => steps[0]?.getAttribute('data-route-step') ?? null,
        ),
      });

      if (name === 'unprefilled') {
        await page.goto(`/?hub=umeda&lang=zh-CN&region=kansai&theme=${theme}`);
        await expect(from).toHaveValue('');
        await expect(to).toHaveValue('');
      } else {
        await openGuide(page, guideCases[0], { theme });
        await expect(from).toHaveValue(jr);
        await expect(to).toHaveValue(hk);
      }
      await waitForScene(page);
      if (name === 'facility') {
        // Start from an already edited route and keep its focused step across recalculation.
        await from.selectOption(hk);
        await to.selectOption(jr);
        await mode.check();
        await expect.poll(() => new URL(page.url()).searchParams.get('stepFree')).toBe('true');
        await expect(explorer).toHaveAttribute('data-route-prefill', 'edited');
      }
      if (name === 'swap' || name === 'facility') {
        await floor(page, '2F').click();
        await expect(explorer).toHaveAttribute('data-active-level', '2F');
      }
      const beforeFocus = await sceneSnapshot(page);
      if (name !== 'unprefilled') {
        await step.click();
        await expect(step).toHaveAttribute('aria-pressed', 'true');
        await waitForScene(page, beforeFocus.stats.framesRendered);
      }
      const original = await sceneSnapshot(page);
      const routeBefore = await readRoute();
      if (name !== 'unprefilled') {
        await record(page, `r1-${name}-preview`, theme);
      }
      await enter(page);
      await rotate(page);
      await floor(page, '1F').click();
      await expect(explorer).toHaveAttribute('data-active-level', '1F');
      if (name === 'clear') {
        await from.selectOption('');
      } else if (name === 'swap') {
        await swap.click();
        await step.click();
        await expect(step).toHaveAttribute('aria-pressed', 'true');
      } else if (name === 'step-free') {
        await mode.check();
      } else if (name === 'facility') {
        await mode.uncheck();
        await explorer.getByRole('button', { name: '平面图', exact: true }).click();
        await floor(page, '2F').click();
        for (const [id, action] of [
          [other, '设为起点'],
          [nearer, '设为终点'],
        ]) {
          const selected = explorer
            .locator(`[data-station-plan-2d] [data-place-id="${id}"]`)
            .first();
          await selected.press('Enter');
          await explorer.getByRole('button', { name: '设施详情', exact: true }).click();
          await explorer.getByRole('button', { name: action, exact: true }).click();
        }
      } else {
        await from.selectOption(hk);
        await to.selectOption(jr);
      }

      const routeDuring = await readRoute();
      if (name !== 'unprefilled') {
        await record(page, `r1-${name}-full`, theme);
      }
      if (name === 'facility') {
        await exit(page).tap();
      } else {
        await page.keyboard.press('Escape');
      }
      await restore(page);
      await waitForScene(page);
      const routeAfter = await readRoute();
      const restored = await sceneSnapshot(page);
      if (name !== 'unprefilled') {
        await record(page, `r1-${name}-restored`, theme);
      }
      data.push({ name, routeBefore, routeDuring, routeAfter, original, restored });
      assert.deepEqual([routeDuring.from, routeDuring.to, routeDuring.stepFree], expected);
      const expectedPrefill =
        name === 'unprefilled' ? '' : name === 'step-free' ? 'applied' : 'edited';
      assert.equal(routeDuring.prefill, expectedPrefill);
      assert.equal(routeDuring.url, routeBefore.url, 'fullscreen kept the host URL');
      assert.deepEqual(routeAfter, routeBefore, 'sidebar route and active step were restored');
      assert.deepEqual(restored.state, original.state);
      closeTo(original.pose, restored.pose);
      if (name !== 'unprefilled') {
        assert.equal(await page.evaluate(() => window.stationProbe.controller.focusedStep), 2);
      }

      // Reenter the restored view and cancel a fresh session.
      await enter(page);
      assert.deepEqual(await readRoute(), routeBefore);
      await exit(page).click();
      await restore(page);
      assert.deepEqual(await readRoute(), routeBefore);

      // The normal sidebar can still edit the endpoints and notify the host about step-free mode.
      await from.selectOption(other);
      await to.selectOption(hk);
      await expect(from).toHaveValue(other);
      await expect(to).toHaveValue(hk);
      if (await mode.isChecked()) {
        await mode.uncheck();
        await expect.poll(() => new URL(page.url()).searchParams.get('stepFree')).toBeNull();
      }
      await mode.check();
      await expect.poll(() => new URL(page.url()).searchParams.get('stepFree')).toBe('true');
    } catch (error) {
      failures.push({ name, message: String(error) });
    } finally {
      await context.close();
    }
  }
  assert.deepEqual(failures, []);
}
