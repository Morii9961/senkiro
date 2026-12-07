import type { Page } from '@playwright/test';

// Firefox Gecko emits NS_BINDING_ABORTED (0x804B0002 = 2152398850) as a console error when
// a test navigation cancels an in-flight @font-face slice download from the local preview server.
const FIREFOX_ABORTED_FONT_BODY =
  'downloadable font: download failed \\([^)]*\\): status=2152398850 source: https?:\\/\\/(?:127\\.0\\.0\\.1|localhost)(?::\\d+)?\\/assets\\/[^\\s"]+\\.woff2';

const FIREFOX_ABORTED_FONT_RE = new RegExp(
  `^(?:\\[JavaScript Error: "${FIREFOX_ABORTED_FONT_BODY}"\\]|${FIREFOX_ABORTED_FONT_BODY})$`,
);

/**
 * Returns true only for known browser-automation or navigation-aborted font diagnostics that do
 * not represent application, network 404, or font decoding errors.
 */
export function isIgnoredConsoleError(text: string, browserName?: string): boolean {
  // Playwright's own Firefox automation layer ("juggler", a chrome:// script, not page code)
  // logs NS_BINDING_ABORTED when a reload or navigation cancels an in-flight worker load.
  if (text.includes('chrome://juggler/')) {
    return true;
  }
  if (browserName === 'firefox' && FIREFOX_ABORTED_FONT_RE.test(text)) {
    return true;
  }
  return false;
}

/**
 * Attaches console error and uncaught pageerror listeners to `page`, pushing formatted failure
 * entries into `target` (or a new array) and returning it.
 */
export function collectPageErrors(page: Page, target: string[] = []): string[] {
  const browserName = page.context().browser()?.browserType().name();
  page.on('console', (message) => {
    if (message.type() === 'error') {
      const text = message.text();
      if (!isIgnoredConsoleError(text, browserName)) {
        target.push(`console: ${text}`);
      }
    }
  });
  page.on('pageerror', (error) => {
    target.push(`pageerror: ${error.message}`);
  });
  return target;
}
