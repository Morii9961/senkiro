/** Read-only HTTP server with byte ranges for one folder: what R2 does for PMTiles readers. */
import { createReadStream, statSync } from 'node:fs';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import path from 'node:path';

const TYPES: Readonly<Record<string, string>> = {
  '.pmtiles': 'application/vnd.pmtiles',
  '.json': 'application/json; charset=utf-8',
  '.gz': 'application/gzip',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
};

/** `undefined`: no range asked for. `null`: a range that cannot be met. */
export function parseRange(
  header: string | undefined,
  size: number,
): readonly [number, number] | null | undefined {
  if (header === undefined) {
    return undefined;
  }
  const match = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  if (match === null || (match[1] === '' && match[2] === '')) {
    return null;
  }
  const start = match[1] === '' ? Math.max(0, size - Number(match[2])) : Number(match[1]);
  const end = match[1] === '' || match[2] === '' ? size - 1 : Math.min(Number(match[2]), size - 1);
  return start <= end && start < size ? [start, end] : null;
}

export interface RangeServerOptions {
  readonly root: string;
  /** Other files by URL path, e.g. the preview page. */
  readonly extra?: Readonly<Record<string, string | { readonly html: string }>>;
}

function respond(options: RangeServerOptions, req: IncomingMessage, res: ServerResponse): void {
  const cors = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Range, If-Match',
    'Access-Control-Expose-Headers': 'Content-Range, Content-Length, ETag',
  };
  const fail = (status: number, headers: Record<string, string> = {}): void => {
    res.writeHead(status, { ...cors, ...headers }).end();
  };
  if (req.method === 'OPTIONS') {
    fail(204);
    return;
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    fail(405);
    return;
  }
  const url = new URL(req.url ?? '/', 'http://localhost').pathname;
  const extra = options.extra?.[url];
  if (typeof extra === 'object') {
    res.writeHead(200, { ...cors, 'Content-Type': 'text/html; charset=utf-8' }).end(extra.html);
    return;
  }
  let file: string;
  try {
    file = extra ?? path.resolve(options.root, `.${decodeURIComponent(url)}`);
  } catch {
    fail(400);
    return;
  }
  if (extra === undefined && !file.startsWith(path.resolve(options.root) + path.sep)) {
    fail(403);
    return;
  }
  const stat = statSync(file, { throwIfNoEntry: false });
  if (!stat?.isFile()) {
    fail(404);
    return;
  }
  const range = parseRange(req.headers.range, stat.size);
  if (range === null) {
    fail(416, { 'Content-Range': `bytes */${stat.size}` });
    return;
  }
  const [start, end] = range ?? [0, stat.size - 1];
  res.writeHead(range === undefined ? 200 : 206, {
    ...cors,
    'Accept-Ranges': 'bytes',
    'Content-Type': TYPES[path.extname(file)] ?? 'application/octet-stream',
    'Content-Length': stat.size === 0 ? 0 : end - start + 1,
    ETag: `"${stat.size}-${Math.trunc(stat.mtimeMs)}"`,
    ...(range === undefined ? {} : { 'Content-Range': `bytes ${start}-${end}/${stat.size}` }),
  });
  if (req.method === 'HEAD' || stat.size === 0) {
    res.end();
    return;
  }
  createReadStream(file, { start, end })
    .on('error', () => res.destroy())
    .pipe(res);
}

/** Listens on this computer only; port 0 picks a free one. */
export function startRangeServer(
  options: RangeServerOptions,
  port: number,
): Promise<{ readonly server: Server; readonly url: string }> {
  const server = createServer((req, res) => respond(options, req, res));
  return new Promise((resolve, reject) => {
    server.on('error', reject);
    server.listen(port, '127.0.0.1', () => {
      const address = server.address();
      const actual = typeof address === 'object' && address !== null ? address.port : port;
      resolve({ server, url: `http://127.0.0.1:${actual}` });
    });
  });
}
