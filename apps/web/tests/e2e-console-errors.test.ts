import { describe, expect, it } from 'vitest';
import { isIgnoredConsoleError, isIgnoredPageError } from './e2e/console-errors.ts';

describe('isIgnoredConsoleError', () => {
  const firefoxFontMsg =
    '[JavaScript Error: "downloadable font: download failed (font-family: "Noto Sans SC" style:normal weight:400 width:100 src index:0): status=2152398850 source: http://127.0.0.1:27469/assets/noto-sans-sc-114-400-normal-CZUMxNv_.woff2"]';

  it('ignores Playwright juggler logs and Firefox local aborted woff2 slice downloads', () => {
    expect(
      isIgnoredConsoleError(
        '[JavaScript Error: "NS_BINDING_ABORTED: " {file: "chrome://juggler/content/content/WorkerMain.js" line: 6}]',
        'firefox',
      ),
    ).toBe(true);
    expect(isIgnoredConsoleError(firefoxFontMsg, 'firefox')).toBe(true);
  });

  it('keeps non-Firefox, non-aborted status, and external font errors failing', () => {
    expect(isIgnoredConsoleError(firefoxFontMsg, 'chromium')).toBe(false);
    expect(isIgnoredConsoleError(firefoxFontMsg, 'webkit')).toBe(false);
    expect(isIgnoredConsoleError(firefoxFontMsg, undefined)).toBe(false);
    expect(isIgnoredConsoleError(firefoxFontMsg.replace('2152398850', '404'), 'firefox')).toBe(
      false,
    );
    expect(
      isIgnoredConsoleError(firefoxFontMsg.replace('127.0.0.1:27469', 'example.com'), 'firefox'),
    ).toBe(false);
  });
});

describe('isIgnoredPageError', () => {
  // Shapes observed in WebKit 2026-12-09 (P3.5-R4 A6) while the next page.goto() was pending:
  // Playwright splits WebKit's console text at its first ":", inside the URL scheme.
  const workerText =
    'Cannot load blob:http://127.0.0.1:27491/c133e644-82d6-446f-86a0-826848c2081c due to access control checks.';
  const refusedWorker = {
    name: 'Cannot load blob',
    message:
      'ttp://127.0.0.1:27491/c133e644-82d6-446f-86a0-826848c2081c due to access control checks.',
    stack: `${workerText}\n    at acquire (http://127.0.0.1:27491/assets/AtlasMapView-o7HK27eR.js:1:499384)\n    at se (http://127.0.0.1:27491/assets/AtlasMapView-o7HK27eR.js:1:499916)`,
  };
  // Recorded in the P3.5-R1 report (round 2, port 27462).
  const refusedRail = {
    name: 'Fetch API cannot load http',
    message: '/127.0.0.1:27462/tiles/kansai-rail.pmtiles due to access control checks.',
  };
  const refusedBasemap = {
    name: 'Fetch API cannot load http',
    message:
      '/localhost:27470/assets/kanto-basemap.odbl-BUxeDYbk.pmtiles due to access control checks.',
  };

  it('ignores the refused MapLibre worker and local .pmtiles fetches in WebKit only', () => {
    expect(isIgnoredPageError(refusedWorker, 'webkit')).toBe(true);
    expect(isIgnoredPageError(refusedRail, 'webkit')).toBe(true);
    expect(isIgnoredPageError(refusedBasemap, 'webkit')).toBe(true);
    for (const browser of ['chromium', 'firefox', undefined]) {
      expect(isIgnoredPageError(refusedWorker, browser)).toBe(false);
      expect(isIgnoredPageError(refusedRail, browser)).toBe(false);
    }
  });

  it('keeps a refused blob worker failing unless MapLibre created it from the Atlas chunk', () => {
    expect(isIgnoredPageError({ ...refusedWorker, stack: workerText }, 'webkit')).toBe(false);
    const { stack: _stack, ...withoutStack } = refusedWorker;
    expect(isIgnoredPageError(withoutStack, 'webkit')).toBe(false);
    expect(
      isIgnoredPageError(
        {
          ...refusedWorker,
          stack: `${workerText}\n    at acquire (http://127.0.0.1:27491/assets/index-abc.js:1:1)`,
        },
        'webkit',
      ),
    ).toBe(false);
    expect(
      isIgnoredPageError(
        {
          ...refusedWorker,
          message: 'ttp://127.0.0.1:27491/not-a-uuid due to access control checks.',
        },
        'webkit',
      ),
    ).toBe(false);
  });

  it('keeps other hosts, other resources, real exceptions and rejections failing', () => {
    const cases = [
      {
        name: 'Fetch API cannot load http',
        message: '/192.168.1.10:27470/tiles/kansai-rail.pmtiles due to access control checks.',
      },
      {
        name: 'Fetch API cannot load https',
        message: '/example.com/tiles/kansai-rail.pmtiles due to access control checks.',
      },
      {
        name: 'Fetch API cannot load http',
        message: '/127.0.0.1:27470/assets/index.js due to access control checks.',
      },
      {
        name: 'Fetch API cannot load http',
        message: '/127.0.0.1:27470/assets/font.woff2 due to access control checks.',
      },
      {
        name: 'Fetch API cannot load http',
        message: '/127.0.0.1:27470/tiles/kansai-rail.pmtiles.',
      },
      // A thrown TypeError carrying the full text is a real uncaught error, not the loader log.
      {
        name: 'TypeError',
        message:
          'Fetch API cannot load http://127.0.0.1:27470/tiles/kanto-rail.pmtiles due to access control checks.',
      },
      { name: 'Unhandled Promise Rejection', message: 'TypeError: Load failed' },
      { name: 'TypeError', message: 'Load failed' },
      { name: 'Error', message: 'ResizeObserver loop completed with undelivered notifications.' },
      { name: 'ReferenceError', message: 'foo is not defined' },
      { name: 'Error', message: 'Bad response code: 404' },
    ];
    for (const error of cases) {
      expect(isIgnoredPageError(error, 'webkit'), `${error.name}: ${error.message}`).toBe(false);
    }
  });
});
