import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = new URL('../../../', import.meta.url);
const requireFromWeb = createRequire(new URL('apps/web/package.json', root));
const { createServer } = await import(pathToFileURL(requireFromWeb.resolve('vite')).href);
const { default: react } = await import(
  pathToFileURL(requireFromWeb.resolve('@vitejs/plugin-react')).href
);

/** `SENKIRO_PREVIEW_PORT` lets a second checkout preview beside a running one. */
export const previewPort = Number(process.env.SENKIRO_PREVIEW_PORT ?? 27531);

export function startHubPreview() {
  const paths = fileURLToPath(new URL('packages/data-stations/src/', root));
  return createServer({
    configFile: false,
    root: fileURLToPath(new URL('../preview/', import.meta.url)),
    resolve: {
      alias: {
        '@senkiro/data-stations/kyoto': `${paths}kyoto.ts`,
        '@senkiro/data-stations/umeda': `${paths}umeda.ts`,
        '@senkiro/data-stations/shinjuku': `${paths}shinjuku.ts`,
      },
    },
    server: {
      host: '127.0.0.1',
      port: previewPort,
      strictPort: true,
      fs: { allow: [fileURLToPath(root)] },
    },
    plugins: [react()],
  });
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const server = await startHubPreview();
  await server.listen();
  server.printUrls();
}
