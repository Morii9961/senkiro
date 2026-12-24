import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = new URL('../../../', import.meta.url);
const requireFromWeb = createRequire(new URL('apps/web/package.json', root));
const { createServer } = await import(pathToFileURL(requireFromWeb.resolve('vite')).href);

export const boardPreviewPort = Number(process.env.SENKIRO_P4_S7_PORT ?? 27547);

export const startBoardPreview = (port = boardPreviewPort) =>
  createServer({
    configFile: false,
    root: fileURLToPath(new URL('./', import.meta.url)),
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
