/**
 * Serves the timetable packs of `SENKIRO_PACKS_DIR` at `/packs/timetables/**` in `vite dev` and
 * `vite preview`. They are never part of a build: a site mounts them from object storage with
 * `VITE_SENKIRO_PACKS_BASE_URL`. A missing pack is a real 404, not the SPA page.
 */
import { createReadStream, existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import type { Connect, Plugin } from 'vite';

const DEFAULT_PACKS_DIR = 'E:/Workteree/SENKIRO-packs';
const PREFIX = '/packs/timetables/';
const FILE = /^[a-z]+\/\d{4}\.\d{2}\.\d{2}-\d+\/service\.json$/;

export function timetablePacksMiddleware(
  packsDir: string = process.env.SENKIRO_PACKS_DIR || DEFAULT_PACKS_DIR,
): Connect.NextHandleFunction {
  return (request, response, next) => {
    const [path = ''] = (request.url ?? '').split('?');
    if (!path.startsWith(PREFIX)) {
      next();
      return;
    }
    const name = path.slice(PREFIX.length);
    const file = join(packsDir, 'timetables', name);
    if (!FILE.test(name) || !existsSync(file)) {
      response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Not found');
      return;
    }
    response.writeHead(200, {
      'Cache-Control': 'no-cache',
      'Content-Length': statSync(file).size,
      'Content-Type': 'application/json; charset=utf-8',
    });
    if (request.method === 'HEAD') {
      response.end();
      return;
    }
    createReadStream(file)
      .on('error', () => response.destroy())
      .pipe(response);
  };
}

export function timetablePacks(): Plugin {
  return {
    name: 'senkiro-timetable-packs',
    configureServer(server) {
      server.middlewares.use(timetablePacksMiddleware());
    },
    configurePreviewServer(server) {
      server.middlewares.use(timetablePacksMiddleware());
    },
  };
}
