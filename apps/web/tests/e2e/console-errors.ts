import type { Page } from '@playwright/test';

// Firefox Gecko emits NS_BINDING_ABORTED (0x804B0002 = 2152398850) as a console error when
// a test navigation cancels an in-flight @font-face slice download from the local preview server.
const FIREFOX_ABORTED_FONT_BODY =
  'downloadable font: download failed \\([^)]*\\): status=2152398850 source: https?:\\/\\/(?:127\\.0\\.0\\.1|localhost)(?::\\d+)?\\/assets\\/[^\\s"]+\\.woff2';

const FIREFOX_ABORTED_FONT_RE = new RegExp(
  `^(?:\\[JavaScript Error: "${FIREFOX_ABORTED_FONT_BODY}"\\]|${FIREFOX_ABORTED_FONT_BODY})$`,
);

// WebKit (P3.5-R4 A6): while a test's `page.goto()` is pending, the old document keeps running.
// A request it starts in that window — MapLibre creating its blob: Web Workers, or the pmtiles
// protocol fetching a local .pmtiles byte range — is refused by WebKit's loader, which logs
// "Cannot load blob:<url> …" / "Fetch API cannot load <url> …" + " due to access control checks."
// as a JavaScript-source console error. Playwright's WebKit backend turns every such console
// error into a `pageerror` and splits it at the first ":" (inside the URL scheme), so the name
// is "Cannot load blob" / "Fetch API cannot load http" and the message starts "ttp://" / "/".
// It is a log line, not an exception or rejection, so page code cannot catch it. Only these two
// exact split shapes, on the local preview host, are ignored.
const LOCAL_HOST = String.raw`(?:127\.0\.0\.1|localhost)(?::\d+)?`;
const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
const ACCESS_CONTROL = String.raw` due to access control checks\.`;
const WEBKIT_REFUSED_WORKER_RE = new RegExp(`^ttp://${LOCAL_HOST}/${UUID}${ACCESS_CONTROL}$`);
// MapLibre's WorkerPool.acquire() (bundled in the lazy AtlasMapView chunk) is the only place
// the page creates blob: workers; the logged stack names it.
const WEBKIT_REFUSED_WORKER_STACK_RE =
  /\n {4}at acquire \(https?:\/\/[^)\s]+\/assets\/AtlasMapView-[\w-]+\.js:\d+:\d+\)/;
const WEBKIT_REFUSED_PMTILES_RE = new RegExp(
  String.raw`^/${LOCAL_HOST}/(?:tiles|assets)/[\w.-]+\.pmtiles${ACCESS_CONTROL}$`,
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
 * Returns true only for WebKit's loader refusing a local MapLibre blob: worker or a local
 * .pmtiles fetch started by the old document while a navigation is pending (see above).
 */
export function isIgnoredPageError(
  error: Pick<Error, 'name' | 'message' | 'stack'>,
  browserName?: string,
): boolean {
  if (browserName !== 'webkit') {
    return false;
  }
  const { name, message, stack = '' } = error;
  if (name === 'Cannot load blob') {
    return WEBKIT_REFUSED_WORKER_RE.test(message) && WEBKIT_REFUSED_WORKER_STACK_RE.test(stack);
  }
  return name === 'Fetch API cannot load http' && WEBKIT_REFUSED_PMTILES_RE.test(message);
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
    if (!isIgnoredPageError(error, browserName)) {
      target.push(`pageerror: ${error.message}`);
    }
  });
  return target;
}
