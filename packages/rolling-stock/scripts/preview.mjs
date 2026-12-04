import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = new URL('../../../', import.meta.url);
const requireFromWeb = createRequire(new URL('apps/web/package.json', root));
const { createServer } = await import(pathToFileURL(requireFromWeb.resolve('vite')).href);
const { default: react } = await import(
  pathToFileURL(requireFromWeb.resolve('@vitejs/plugin-react')).href
);

export const rollingStockPreviewPort = Number(process.env.SENKIRO_P3_S3_PORT ?? 27541);

export function startRollingStockPreview(port = rollingStockPreviewPort) {
  const pkgPath = (rel) => fileURLToPath(new URL(rel, root));
  return createServer({
    configFile: false,
    root: fileURLToPath(new URL('../preview/', import.meta.url)),
    resolve: {
      alias: {
        '@senkiro/rolling-stock/catalog': pkgPath('packages/rolling-stock/src/catalog-entry.ts'),
        '@senkiro/rolling-stock': pkgPath('packages/rolling-stock/src/index.ts'),
        '@senkiro/contracts': pkgPath('packages/contracts/src/index.ts'),
        '@senkiro/data-kansai/municipalities': pkgPath(
          'packages/data-kansai/src/municipalities/index.ts',
        ),
        '@senkiro/data-kansai': pkgPath('packages/data-kansai/src/index.ts'),
        '@senkiro/ui-kit/tokens.css': pkgPath('packages/ui-kit/src/styles/tokens.css'),
        '@senkiro/ui-kit/base.css': pkgPath('packages/ui-kit/src/styles/base.css'),
        '@senkiro/ui-kit': pkgPath('packages/ui-kit/src/index.ts'),
      },
    },
    server: {
      host: '127.0.0.1',
      port,
      strictPort: true,
      fs: { allow: [fileURLToPath(root)] },
    },
    plugins: [react()],
  });
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const server = await startRollingStockPreview();
  await server.listen();
  server.printUrls();
}
