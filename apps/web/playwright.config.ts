/**
 * Browser acceptance for Exit Gates 0–3. Runs the production
 * build under `vite preview` (COOP/COEP and `/tiles/*.pmtiles` from vite.config.ts) on a
 * dedicated port.
 *
 * Projects:
 * - `chromium`: every spec, hardware GPU when there is one (SwiftShader fallback allowed).
 * - `chromium-software`: Exit Gates 1–3 and Phase 3.5 round 2 `@render` tests with the hardware GPU disabled, WebGL
 *   drawn by SwiftShader (software rendering path).
 * - `firefox`, `webkit`: Exit Gates 1–3 and Phase 3.5 round 2 `@cross` tests, only when Playwright's own Firefox /
 *   WebKit builds are installed. Missing browsers are reported, never faked.
 *
 * Browser lookup for Chromium: `SENKIRO_CHROMIUM`, then Playwright's own Chromium, then a
 * system Chrome or Edge. Nothing is downloaded by this config.
 */
import { existsSync } from 'node:fs';
import { chromium, defineConfig, firefox, type Project, webkit } from '@playwright/test';

const port = Number(process.env.SENKIRO_E2E_PORT ?? 27410);

function installedChromium(): string | undefined {
  const candidates = [
    process.env.SENKIRO_CHROMIUM,
    chromium.executablePath(),
    `${process.env.ProgramFiles}/Google/Chrome/Application/chrome.exe`,
    `${process.env['ProgramFiles(x86)']}/Microsoft/Edge/Application/msedge.exe`,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/chromium',
    '/usr/bin/google-chrome',
  ];
  return candidates.find((path) => path !== undefined && existsSync(path));
}

function installed(executablePath: () => string): boolean {
  try {
    return existsSync(executablePath());
  } catch {
    return false;
  }
}

const executablePath = installedChromium();
if (executablePath === undefined) {
  throw new Error(
    'No Chromium found. Set SENKIRO_CHROMIUM or run `pnpm exec playwright install chromium`.',
  );
}

const TAGGED_SPECS =
  /(?:exit-gate-[123]|p35v2-(?:atlas|entry|route|tickets|vehicles|symbols-wire|layout|footprint|e2e-unify))\.spec\.ts$/;

const crossBrowsers: Project[] = [];
const missing: string[] = [];
for (const [name, type] of [
  ['firefox', firefox],
  ['webkit', webkit],
] as const) {
  if (installed(() => type.executablePath())) {
    crossBrowsers.push({
      name,
      testMatch: TAGGED_SPECS,
      grep: /@cross/,
      // WebKit's SQLite driver uses the in-memory fallback in this test environment.
      ...(name === 'webkit' ? { grepInvert: /@opfs/ } : {}),
      use: { browserName: name },
    });
  } else {
    missing.push(name);
  }
}
if (missing.length > 0) {
  process.stdout.write(
    `[playwright] ${missing.join(' and ')} not installed: those projects are NOT run. Install with \`pnpm --filter @senkiro/web exec playwright install ${missing.join(' ')}\`.\n`,
  );
}

export default defineConfig({
  testDir: 'tests/e2e',
  workers: 1,
  fullyParallel: false,
  forbidOnly: true,
  retries: 0,
  timeout: 90_000,
  expect: { timeout: 15_000 },
  reporter: [['list']],
  use: {
    baseURL: `http://127.0.0.1:${port}`,
    viewport: { width: 1440, height: 900 },
  },
  projects: [
    {
      name: 'chromium',
      ...(process.env.SENKIRO_CAPTURE_P35 === '1'
        ? { testMatch: /phase35-ui\.capture\.ts$/ }
        : process.env.SENKIRO_CAPTURE_P3_W2 === '1'
          ? { testMatch: /exit-gate-3\.capture\.ts$/ }
          : process.env.SENKIRO_CAPTURE_P2_W2 === '1'
            ? { testMatch: /exit-gate-2\.capture\.ts$/ }
            : {}),
      use: {
        launchOptions: {
          executablePath,
          // Use the GPU when there is one; otherwise let Chromium fall back to SwiftShader so
          // WebGL still exists. The specs record which renderer was actually used.
          args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
        },
      },
    },
    {
      name: 'chromium-software',
      testMatch: TAGGED_SPECS,
      grep: /@render/,
      use: {
        launchOptions: {
          executablePath,
          // No hardware GPU: WebGL is drawn by SwiftShader on the CPU.
          args: ['--disable-gpu', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
        },
      },
    },
    ...crossBrowsers,
  ],
  webServer: {
    command: `pnpm exec vite preview --host 127.0.0.1 --port ${port} --strictPort`,
    url: `http://127.0.0.1:${port}`,
    reuseExistingServer: false,
    timeout: 60_000,
  },
});
