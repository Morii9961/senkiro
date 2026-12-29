import type { Page } from '@playwright/test';

/** Models of the Phase 4 trains. They live outside the repository, so a machine may lack them. */
export const DETAILED_CARS = /\/models\/p4-fleet(?:-lod)?\//;

/**
 * Makes every machine behave like one without the packs. An empty answer fails the size check of
 * the page; a 404 would do the same but also be logged as a console error by the browser.
 */
export async function withoutDetailedCars(page: Page): Promise<void> {
  await page.route(DETAILED_CARS, (route) => route.fulfill({ status: 200, body: '' }));
}
