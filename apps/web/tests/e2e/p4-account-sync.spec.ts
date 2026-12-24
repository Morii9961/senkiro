/**
 * P4-S4 · Accounts and sync against a real server: `apps/api` on PostgreSQL, and a web build
 * with `VITE_SENKIRO_API_URL`. Needs both, so it only runs when `SENKIRO_LIVE_WEB` names the
 * origin of that build. The accounts are made up here for each run and never written down.
 */
import { randomBytes } from 'node:crypto';
import { type Browser, expect, type Page } from '@playwright/test';
import { confirmRide, downloadFile, enterRide, openEntry, rides } from './exit-gate-3-cases.ts';
import { testForSpecFile } from './windows-spec-isolation.ts';

const test = testForSpecFile(import.meta.url);
const origin = process.env.SENKIRO_LIVE_WEB;
const shots = process.env.SENKIRO_P4_SHOTS;

test.skip(origin === undefined, 'needs a sync server: set SENKIRO_LIVE_WEB');

interface Account {
  email: string;
  password: string;
}
const newAccount = (): Account => ({
  email: `${randomBytes(6).toString('hex')}@example.test`,
  password: randomBytes(18).toString('base64url'),
});

const status = (page: Page, value: string) =>
  expect(page.locator('[data-sync-status]')).toHaveAttribute('data-sync-status', value, {
    timeout: 30_000,
  });

async function device(browser: Browser): Promise<Page> {
  const context = await browser.newContext({ baseURL: origin as string });
  return context.newPage();
}

async function openProfile(page: Page) {
  await page.goto('/?module=profile&lang=zh-CN');
  await expect(page.locator('[data-account="server"]')).toBeVisible();
}

async function enter(page: Page, mode: 'sign-in' | 'sign-up', { email, password }: Account) {
  await openProfile(page);
  await expect(page.locator('[data-sign-in]')).toBeVisible();
  if (mode === 'sign-up') {
    await page.getByRole('radio', { name: '注册' }).click();
  }
  const form = page.locator(`[data-account-form="${mode}"]`);
  await form.locator('[name="email"]').fill(email);
  await form.locator('[name="password"]').fill(password);
  await form.locator('[type="submit"]').click();
}

async function signOut(page: Page) {
  await page.locator('[data-sign-out]').click();
  await status(page, 'signedOut');
}

async function timeline(page: Page, count: number) {
  await page.goto('/journey?view=timeline&lang=zh-CN');
  await expect(rides(page)).toHaveCount(count, { timeout: 30_000 });
}

async function exported(page: Page, file: string) {
  const text = await downloadFile(
    page,
    () => page.locator('[data-account-export=""]').click(),
    test.info().outputPath(file),
  );
  return (JSON.parse(JSON.parse(text.toString('utf8')).backup.text) as { rides: unknown[] }).rides;
}

async function shot(page: Page, name: string, target = '[data-account="server"]') {
  if (shots === undefined) {
    return;
  }
  for (const [size, width, height] of [
    ['desktop', 1440, 900],
    ['mobile', 390, 844],
  ] as const) {
    await page.setViewportSize({ width, height });
    for (const theme of ['light', 'dark'] as const) {
      await page.getByRole('radio', { name: theme === 'light' ? '浅色' : '深色' }).click();
      await page.locator(target).evaluate((section) => {
        let panel = section.parentElement;
        while (panel !== null && !/auto|scroll/.test(getComputedStyle(panel).overflowY)) {
          panel = panel.parentElement;
        }
        const offset = section.getBoundingClientRect().top - 12;
        panel?.scrollBy(0, offset - panel.getBoundingClientRect().top);
      });
      await page.waitForTimeout(700);
      await page.screenshot({ path: `${shots}/${name}-${size}-${theme}.png` });
    }
  }
  await page.setViewportSize({ width: 1440, height: 900 });
}

test('a journey made offline reaches a second device, and leaves with the account', async ({
  browser,
}) => {
  test.setTimeout(240_000);
  const [mine, other] = [newAccount(), newAccount()];
  const first = await device(browser);
  const second = await device(browser);

  await openEntry(first);
  await enterRide(first);
  await first.context().setOffline(true);
  await confirmRide(first);
  await first.context().setOffline(false);
  await timeline(first, 1);

  await enter(first, 'sign-up', mine);
  await status(first, 'synced');
  await expect(first.locator('[data-signed-in]')).toContainText(mine.email);
  await shot(first, 'account');

  await timeline(second, 0);
  await enter(second, 'sign-in', mine);
  await status(second, 'synced');
  await timeline(second, 1);

  // The other way round, too.
  await openEntry(second);
  await enterRide(second, undefined, true);
  await confirmRide(second);
  await timeline(second, 2);
  await openProfile(second);
  await status(second, 'synced');
  await openProfile(first);
  await status(first, 'synced');
  await timeline(first, 2);

  // Another account on this device: declined, so nothing of the journey is sent to it.
  await openProfile(second);
  await status(second, 'synced');
  await signOut(second);
  await enter(second, 'sign-up', other);
  await status(second, 'blocked');
  const question = second.locator('[data-account-switch="ask"]');
  await expect(question).toContainText(other.email);
  await expect(question).toBeFocused();
  await expect(question.getByRole('heading')).toBeInViewport();
  await shot(second, 'account-switch');
  await second.locator('[data-switch="cancel"]').click();
  await expect(second.locator('[data-account-switch="declined"]')).toBeVisible();
  expect(await exported(second, 'other.json')).toHaveLength(0);
  await signOut(second);

  // A server that cannot be reached is said to be so, and the journey stays.
  await openProfile(first);
  await status(first, 'synced');
  await first.context().setOffline(true);
  await first.locator('[data-sync-now]').click();
  await status(first, 'offline');
  await shot(first, 'sync-offline');
  await first.context().setOffline(false);
  await status(first, 'synced');

  expect(await exported(first, 'mine.json')).toHaveLength(2);

  await first.locator('[data-delete-account="open"]').click();
  await expect(first.locator('[data-delete-account="final"]')).toBeDisabled();
  await first.locator('[data-delete-account="confirm"] [type="checkbox"]').check();
  await shot(first, 'account-delete', '[data-delete-account="confirm"]');
  await first.locator('[data-delete-account="final"]').click();
  await status(first, 'signedOut');
  await expect(first.locator('[data-account-notice]')).toBeVisible();
  await timeline(first, 2);
  await enter(first, 'sign-in', mine);
  await expect(first.locator('[data-account-error]')).toBeVisible();

  await first.context().close();
  await second.context().close();
});

test('a passkey added to the account signs in without the password', async ({ browser }) => {
  test.setTimeout(120_000);
  const page = await device(browser);
  // Stands in for the fingerprint reader or phone; the browser and the server are the real ones.
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('WebAuthn.enable');
  await cdp.send('WebAuthn.addVirtualAuthenticator', {
    options: {
      protocol: 'ctap2',
      transport: 'internal',
      hasResidentKey: true,
      hasUserVerification: true,
      isUserVerified: true,
      automaticPresenceSimulation: true,
    },
  });
  const account = newAccount();
  await enter(page, 'sign-up', account);
  await status(page, 'synced');
  await page.locator('[data-passkey="add"]').click();
  await expect(page.locator('[data-signed-in] [role="status"]')).toBeVisible();
  await signOut(page);
  await page.locator('[data-passkey="sign-in"]').click();
  await status(page, 'synced');
  await expect(page.locator('[data-signed-in]')).toContainText(account.email);
  await page.context().close();
});
