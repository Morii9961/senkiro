import { expect, test } from '@playwright/test';

for (const input of ['pointer', 'keyboard'] as const) {
  test(`opening Route by ${input} moves focus into the drawer @cross`, async ({ page }) => {
    await page.goto('/?lang=en');
    const route = page.locator('a[data-module="route"]');
    if (input === 'pointer') {
      await route.click();
    } else {
      await route.press('Enter');
    }

    const close = page
      .getByRole('dialog')
      .filter({ has: page.locator('[data-pane-toggle]') })
      .getByRole('button', { name: 'Close', exact: true });
    await expect(close).toBeFocused();
    await expect(close).toHaveCSS('outline-style', input === 'pointer' ? 'none' : 'solid');
  });
}
