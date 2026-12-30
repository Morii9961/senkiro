/**
 * Serves the V3 world's static files from the packages that own them, without a copy under
 * `public/`:
 *
 *   /world-3d/materials/**            @senkiro/world-3d-assets/assets
 *   /world-3d/packs/<city>/**         @senkiro/city-3d-compiler/packs
 *   /world-3d/models/<group>/**       @senkiro/rail-3d-assets/assets/glb/{v3-fleet,v3-station,v2-shared}
 *   /world-3d/draco/**                three/examples/jsm/libs/draco/gltf
 *
 * Packs that live outside the repository come from `SENKIRO_PACKS_DIR`, when that folder exists:
 *
 *   /world-3d/packs/<city>/**                              <dir>/<city>
 *   /world-3d/models/p4-station-kit/underground/<version>  <dir>/p4-station-kit/underground/<version>
 *   /world-3d/models/p4-fleet/<series>/<version>           <dir>/p4-fleet/<series>/<version>
 *   /world-3d/models/p4-fleet-lod/<series>/<version>       <dir>/p4-fleet-lod/<series>/<version>
 *
 * `vite dev` and `vite preview` stream them through a middleware; `vite build` emits the
 * repository's own files unchanged under `dist/world-3d/` and never the external ones: a site
 * mounts those from object storage with `VITE_SENKIRO_PACKS_BASE_URL`. A path below `/world-3d/`
 * that is not one of these files is a real 404: the SPA fallback page must never pass for a tile
 * or a model.
 */
import { createReadStream, existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { createRequire } from 'node:module';
import { dirname, extname, join } from 'node:path';
import type { Connect, Plugin } from 'vite';

export const WORLD_3D_PREFIX = '/world-3d/';
/** City packs published with the app. */
export const WORLD_3D_PACKS = ['tokyo-yamanote-west'] as const;
const MODEL_GROUPS = ['v3-fleet', 'v3-station', 'v2-shared'] as const;
/** City packs kept outside the repository. */
export const EXTERNAL_PACKS = [
  'osaka-umeda-loop',
  'osaka-loop-line',
  'osaka-namba',
  'kyoto-station-shijo',
  'yokohama-minatomirai',
  'nagoya-meieki-sakae',
  'sapporo-chuo',
] as const;
const DEFAULT_PACKS_DIR = 'E:/Workteree/SENKIRO-packs';

const TYPES: Readonly<Record<string, string>> = {
  '.bin': 'application/octet-stream',
  '.glb': 'model/gltf-binary',
  '.hdr': 'image/vnd.radiance',
  '.jpg': 'image/jpeg',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.senk3d': 'application/octet-stream',
  '.wasm': 'application/wasm',
};

/** Public directory → directory on disk. */
export function world3dMounts(): ReadonlyMap<string, string> {
  const require = createRequire(import.meta.url);
  const materials = dirname(
    require.resolve('@senkiro/world-3d-assets/assets/pbr-hdri-manifest.json'),
  );
  const packs = join(dirname(require.resolve('@senkiro/city-3d-compiler/package.json')), 'packs');
  const models = dirname(
    dirname(require.resolve('@senkiro/rail-3d-assets/assets/glb/v3-fleet/e235-v3-lead.glb')),
  );
  const draco = dirname(require.resolve('three/examples/jsm/libs/draco/gltf/draco_decoder.wasm'));
  return new Map([
    ['materials', materials],
    ...WORLD_3D_PACKS.map((id) => [`packs/${id}`, join(packs, id)] as const),
    ...MODEL_GROUPS.map((g) => [`models/${g}`, join(models, g)] as const),
    ['draco', draco],
  ]);
}

/** The same for the packs outside the repository; empty where that folder does not exist. */
export function externalWorld3dMounts(
  packsDir: string = process.env.SENKIRO_PACKS_DIR || DEFAULT_PACKS_DIR,
): ReadonlyMap<string, string> {
  return new Map(
    [
      ...EXTERNAL_PACKS.map((id) => [`packs/${id}`, join(packsDir, id)] as const),
      ['models/p4-station-kit', join(packsDir, 'p4-station-kit')] as const,
      ['models/p4-fleet', join(packsDir, 'p4-fleet')] as const,
      ['models/p4-fleet-lod', join(packsDir, 'p4-fleet-lod')] as const,
    ].filter(([, dir]) => existsSync(dir)),
  );
}

/** Every file of the mounted directories: path below the prefix → absolute path. */
export function listWorld3dFiles(
  mounts: ReadonlyMap<string, string> = world3dMounts(),
): ReadonlyMap<string, string> {
  const files = new Map<string, string>();
  const walk = (publicDir: string, dir: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(`${publicDir}/${entry.name}`, path);
      } else {
        files.set(`${publicDir}/${entry.name}`, path);
      }
    }
  };
  for (const [publicDir, dir] of mounts) {
    walk(publicDir, dir);
  }
  return files;
}

/** Only names from the list are served, so a path that leaves the folders is just not in it. */
function decoded(name: string): string {
  try {
    return decodeURIComponent(name);
  } catch {
    return '';
  }
}

export function world3dMiddleware(files: ReadonlyMap<string, string>): Connect.NextHandleFunction {
  return (request: IncomingMessage, response: ServerResponse, next: Connect.NextFunction) => {
    const [pathname = ''] = (request.url ?? '').split('?');
    if (!pathname.startsWith(WORLD_3D_PREFIX)) {
      next();
      return;
    }
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      response.writeHead(405, { Allow: 'GET, HEAD' }).end();
      return;
    }
    const path = files.get(decoded(pathname.slice(WORLD_3D_PREFIX.length)));
    if (path === undefined) {
      response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Not found');
      return;
    }
    const { size, mtimeMs } = statSync(path);
    const etag = `"${size.toString(16)}-${Math.trunc(mtimeMs).toString(16)}"`;
    const headers = {
      'Cache-Control': 'no-cache',
      'Content-Type': TYPES[extname(path)] ?? 'application/octet-stream',
      ETag: etag,
    };
    if (request.headers['if-none-match'] === etag) {
      response.writeHead(304, headers).end();
      return;
    }
    response.writeHead(200, { ...headers, 'Content-Length': size });
    if (request.method === 'HEAD') {
      response.end();
      return;
    }
    createReadStream(path)
      .on('error', () => response.destroy())
      .pipe(response);
  };
}

export function world3dAssets(): Plugin {
  const served = () =>
    world3dMiddleware(
      new Map([...listWorld3dFiles(externalWorld3dMounts()), ...listWorld3dFiles()]),
    );
  return {
    name: 'senkiro-world-3d-assets',
    configureServer(server) {
      server.middlewares.use(served());
    },
    configurePreviewServer(server) {
      server.middlewares.use(served());
    },
    generateBundle() {
      for (const [name, path] of listWorld3dFiles()) {
        this.emitFile({
          type: 'asset',
          fileName: `${WORLD_3D_PREFIX.slice(1)}${name}`,
          source: readFileSync(path),
        });
      }
    },
  };
}
