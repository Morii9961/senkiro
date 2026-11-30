/**
 * Serves the SENKIRO Atlas PMTiles archives from `@senkiro/data-kansai/tiles/` at `/tiles/*`
 * (spec §3.1) without a second copy under `public/`:
 *
 * - `vite dev` / `vite preview`: a middleware answers `GET` / `HEAD`, honouring a single
 *   `Range: bytes=…` header with `206 Partial Content` (the `pmtiles` client reads the
 *   archive header and directories by range) and `416` for an unsatisfiable range.
 * - `vite build`: the three archives are emitted unchanged as `dist/tiles/*.pmtiles`.
 *
 * Only the three published file names are served; anything else falls through to Vite.
 */
import { closeSync, openSync, readFileSync, readSync, statSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import type { Connect, Plugin } from 'vite';

export const TILE_ARCHIVES = [
  'kansai-rail.pmtiles',
  'kanto-rail.pmtiles',
  'kanto-rail-vertical.odbl.pmtiles',
] as const;

const URL_PREFIX = '/tiles/';
const CONTENT_TYPE = 'application/vnd.pmtiles';

/** Directory holding the archives inside the installed `@senkiro/data-kansai` package. */
export function dataKansaiTilesDir(): string {
  const require = createRequire(import.meta.url);
  return join(dirname(require.resolve('@senkiro/data-kansai/package.json')), 'tiles');
}

export type ByteRange = { start: number; end: number };

/**
 * Parses one `Range` header against a file of `size` bytes. Returns `null` when there is no
 * usable single byte range (serve the whole file), or `'unsatisfiable'` for a 416.
 * Multi-range requests are answered with the whole file, which RFC 9110 allows.
 */
export function parseByteRange(
  header: string | undefined,
  size: number,
): ByteRange | 'unsatisfiable' | null {
  if (header === undefined) {
    return null;
  }
  const match = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  if (match === null) {
    return null;
  }
  const [, rawStart = '', rawEnd = ''] = match;
  if (rawStart === '' && rawEnd === '') {
    return null;
  }
  if (rawStart === '') {
    // Suffix range: the last N bytes.
    const length = Number(rawEnd);
    if (length === 0 || size === 0) {
      return 'unsatisfiable';
    }
    return { start: Math.max(0, size - length), end: size - 1 };
  }
  const start = Number(rawStart);
  const end = rawEnd === '' ? size - 1 : Math.min(Number(rawEnd), size - 1);
  if (start >= size || end < start) {
    return 'unsatisfiable';
  }
  return { start, end };
}

function readSlice(path: string, range: ByteRange): Buffer {
  const length = range.end - range.start + 1;
  const buffer = Buffer.alloc(length);
  const fd = openSync(path, 'r');
  try {
    let offset = 0;
    while (offset < length) {
      const read = readSync(fd, buffer, offset, length - offset, range.start + offset);
      if (read === 0) {
        break;
      }
      offset += read;
    }
  } finally {
    closeSync(fd);
  }
  return buffer;
}

function tileName(url: string | undefined): (typeof TILE_ARCHIVES)[number] | null {
  if (url === undefined || !url.startsWith(URL_PREFIX)) {
    return null;
  }
  const name = decodeURIComponent(url.slice(URL_PREFIX.length).split(/[?#]/, 1)[0] ?? '');
  return TILE_ARCHIVES.find((archive) => archive === name) ?? null;
}

export function tilesMiddleware(dir: string): Connect.NextHandleFunction {
  return (req: IncomingMessage, res: ServerResponse, next: Connect.NextFunction) => {
    const name = tileName(req.url);
    if (name === null || (req.method !== 'GET' && req.method !== 'HEAD')) {
      next();
      return;
    }
    const path = join(dir, name);
    const size = statSync(path).size;
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Content-Type', CONTENT_TYPE);
    res.setHeader('Cache-Control', 'no-cache');
    const range = parseByteRange(req.headers.range, size);
    if (range === 'unsatisfiable') {
      res.statusCode = 416;
      res.setHeader('Content-Range', `bytes */${size}`);
      res.end();
      return;
    }
    const whole = range === null;
    const slice = range ?? { start: 0, end: size - 1 };
    res.statusCode = whole ? 200 : 206;
    if (!whole) {
      res.setHeader('Content-Range', `bytes ${slice.start}-${slice.end}/${size}`);
    }
    res.setHeader('Content-Length', String(slice.end - slice.start + 1));
    if (req.method === 'HEAD') {
      res.end();
      return;
    }
    res.end(whole ? readFileSync(path) : readSlice(path, slice));
  };
}

export function senkiroTiles(dir: string = dataKansaiTilesDir()): Plugin {
  return {
    name: 'senkiro-tiles',
    configureServer(server) {
      server.middlewares.use(tilesMiddleware(dir));
    },
    configurePreviewServer(server) {
      server.middlewares.use(tilesMiddleware(dir));
    },
    generateBundle() {
      for (const name of TILE_ARCHIVES) {
        this.emitFile({
          type: 'asset',
          fileName: `tiles/${name}`,
          source: readFileSync(join(dir, name)),
        });
      }
    },
  };
}
