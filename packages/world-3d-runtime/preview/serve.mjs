import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = new URL('../../../', import.meta.url);
const requireFromWeb = createRequire(new URL('apps/web/package.json', root));
const { externalWorld3dMounts, listWorld3dFiles, world3dMiddleware } = await import(
  new URL('apps/web/src/modules/rail-3d/vite/world-3d-assets.ts', root).href
);
const { createServer } = await import(pathToFileURL(requireFromWeb.resolve('vite')).href);

export const boardPreviewPort = Number(process.env.SENKIRO_P4_S7_PORT ?? 27547);

export const startBoardPreview = (port = boardPreviewPort) =>
  createServer({
    configFile: false,
    root: fileURLToPath(new URL('./', import.meta.url)),
    // `world.html` draws a whole city: its packs, models and materials come from where the app
    // serves them.
    plugins: [
      {
        name: 'senkiro-preview-assets',
        configureServer(server) {
          server.middlewares.use(
            world3dMiddleware(
              new Map([...listWorld3dFiles(externalWorld3dMounts()), ...listWorld3dFiles()]),
            ),
          );
        },
      },
    ],
    worker: { format: 'es' },
    cacheDir: fileURLToPath(new URL('../node_modules/.vite-boards', import.meta.url)),
    server: {
      host: '127.0.0.1',
      port,
      strictPort: true,
      fs: { allow: [fileURLToPath(root)] },
    },
  });

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const server = await startBoardPreview();
  await server.listen();
  server.printUrls();
}
