/** Serves the bench page, three and the packs to a headless Chromium with the real GPU. */
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import type { AddressInfo } from 'node:net';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const TYPES: Readonly<Record<string, string>> = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.wasm': 'application/wasm',
  '.glb': 'model/gltf-binary',
};

export interface Bench {
  /** Process that holds the pictures and meshes on the card. */
  gpuProcess(): Promise<number | null>;
  /** Runs a function of `window.bench`. */
  call<T>(name: string, input?: unknown): Promise<T>;
  close(): Promise<void>;
}

/** `roots` maps the first part of a path to a folder. */
export async function openBench(
  roots: Readonly<Record<string, string>>,
  seconds = 90,
): Promise<Bench> {
  const folders: Readonly<Record<string, string>> = {
    three: join(here, '../../node_modules/three'),
    ...roots,
  };
  const server = createServer((request, response) => {
    const path = normalize(decodeURIComponent((request.url ?? '/').split('?')[0] ?? '/'))
      .replaceAll('\\', '/')
      .slice(1);
    const [first = '', ...rest] = path.split('/');
    const folder = folders[first];
    const file = folder ? join(folder, ...rest) : join(here, path || 'view.html');
    if (path.includes('..') || !existsSync(file) || !statSync(file).isFile()) {
      response.writeHead(404).end();
      return;
    }
    response.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
    createReadStream(file).pipe(response);
  });
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  const problems: string[] = [];
  // Playwright belongs to the web app; this package does not depend on it.
  const { chromium } = createRequire(join(here, '../../../../apps/web/package.json'))(
    '@playwright/test',
  );
  const browser = await chromium.launch({
    args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=d3d11'],
  });
  // evaluate() has no time limit of its own; a stuck page must not keep the browser open.
  const limit = setTimeout(() => {
    process.stderr.write(`The bench took too long. ${problems.join('; ')}\n`);
    void browser.close().finally(() => process.exit(1));
  }, seconds * 1000);
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  page.on('pageerror', (e: Error) => problems.push(e.message));
  page.on('console', (m: { type(): string; text(): string }) => {
    if (m.type() === 'error') {
      problems.push(m.text());
    }
  });
  await page.goto(`http://127.0.0.1:${(server.address() as AddressInfo).port}/`);
  await page.waitForFunction('window.bench', undefined, { timeout: 20_000 }).catch(() => {
    throw new Error(`The bench did not start: ${problems.join('; ')}`);
  });
  return {
    async gpuProcess() {
      const cdp = await browser.newBrowserCDPSession();
      const { processInfo } = (await cdp.send('SystemInfo.getProcessInfo')) as {
        processInfo: { type: string; id: number }[];
      };
      return processInfo.find((p) => p.type === 'GPU')?.id ?? null;
    },
    async call(name, input) {
      const out = await page.evaluate(`bench.${name}(${JSON.stringify(input ?? {})})`);
      if (problems.length > 0) {
        throw new Error(problems.join('; '));
      }
      return out;
    },
    async close() {
      clearTimeout(limit);
      await browser.close();
      server.closeAllConnections();
      server.close();
    },
  };
}
