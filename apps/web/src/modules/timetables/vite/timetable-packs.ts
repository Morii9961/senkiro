/**
 * Serves the timetable packs of `SENKIRO_PACKS_DIR` in `vite dev` and `vite preview`:
 *
 *   /timetable-packs/<operator>/<version>/service.json   <dir>/timetables/<operator>/<version>/service.json
 *
 * They are never part of a build: a site mounts them from object storage with
 * `VITE_SENKIRO_PACKS_BASE_URL`. Any other path below the prefix is a real 404, never the SPA page
 * and never another file of that folder.
 */
import { createReadStream, existsSync, statSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { join } from 'node:path';
import type { Connect, Plugin } from 'vite';

export const TIMETABLE_PACKS_PREFIX = '/timetable-packs/';
const DEFAULT_PACKS_DIR = 'E:/Workteree/SENKIRO-packs';
/** Tested on the undecoded path: `..`, `%2e` and backslashes cannot match. */
const FILE = /^[a-z]+\/\d{4}\.\d{2}\.\d{2}-\d+\/service\.json$/;

export function timetablePacksMiddleware(
  packsDir: string = process.env.SENKIRO_PACKS_DIR || DEFAULT_PACKS_DIR,
): Connect.NextHandleFunction {
  return (request: IncomingMessage, response: ServerResponse, next: Connect.NextFunction) => {
    const [pathname = ''] = (request.url ?? '').split('?');
    if (!pathname.startsWith(TIMETABLE_PACKS_PREFIX)) {
      next();
      return;
    }
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      response.writeHead(405, { Allow: 'GET, HEAD' }).end();
      return;
    }
    const name = pathname.slice(TIMETABLE_PACKS_PREFIX.length);
    const path = join(packsDir, 'timetables', name);
    if (!FILE.test(name) || !existsSync(path)) {
      response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Not found');
      return;
    }
    response.writeHead(200, {
      'Cache-Control': 'no-cache',
      'Content-Length': statSync(path).size,
      'Content-Type': 'application/json; charset=utf-8',
    });
    if (request.method === 'HEAD') {
      response.end();
      return;
    }
    createReadStream(path)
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
