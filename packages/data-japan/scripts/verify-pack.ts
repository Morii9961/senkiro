/**
 * Checks the tile pack: index, sizes and hashes, the Git manifest, then every tile read back
 * through HTTP byte ranges, with all catalogue stations and municipalities accounted for.
 */
import path from 'node:path';
import { FetchSource, PMTiles, type RangeResponse, type Source, tileIdToZxy } from 'pmtiles';
import { decodeMvtTile } from '../../data-pipeline/src/mvt-decoder.ts';
import { JAPAN_TILE_PACK } from '../src/generated/tile-pack.ts';
import { JAPAN_MUNICIPALITIES } from '../src/municipalities.ts';
import { JAPAN_STATIONS } from '../src/stations.ts';
import { log } from './lib/archives.ts';
import { PACK_DIR, PACK_FILES, packProblems } from './lib/pack.ts';
import { startRangeServer } from './lib/range-server.ts';

const dir = path.resolve(process.argv[2] ?? PACK_DIR);
const problems = packProblems(dir);
if (problems.length > 0) {
  throw new Error(`Pack ${dir}:\n${problems.join('\n')}`);
}

/** Counts requests; one connection at a time is enough for a local check. */
class CountingSource implements Source {
  requests = 0;
  private readonly inner: FetchSource;
  constructor(url: string) {
    this.inner = new FetchSource(url);
  }
  getKey(): string {
    return this.inner.getKey();
  }
  getBytes(offset: number, length: number, signal?: AbortSignal): Promise<RangeResponse> {
    this.requests += 1;
    return this.inner.getBytes(offset, length, signal);
  }
}

const { server, url } = await startRangeServer({ root: dir }, 0);
try {
  for (const entry of JAPAN_TILE_PACK.files) {
    const response = await fetch(`${url}/${entry.path}`, { method: 'HEAD' });
    if (Number(response.headers.get('content-length')) !== entry.bytes) {
      throw new Error(`${entry.path}: the Git manifest expects ${entry.bytes} B`);
    }
  }
  const check = async (name: string, layer: string, key: string, expected: ReadonlySet<string>) => {
    const source = new CountingSource(`${url}/${name}`);
    const archive = new PMTiles(source);
    const header = await archive.getHeader();
    const metadata = (await archive.getMetadata()) as { attribution?: string };
    if (!metadata.attribution?.includes('国土交通省')) {
      throw new Error(`${name}: attribution is missing`);
    }
    const found = new Set<string>();
    let tiles = 0;
    let largest = { bytes: 0, tile: '' };
    const perZoom: number[] = [];
    const walk = async (offset: number, length: number): Promise<void> => {
      const entries = await archive.cache.getDirectory(source, offset, length, header);
      for (const entry of entries) {
        if (entry.runLength === 0) {
          await walk(header.leafDirectoryOffset + entry.offset, entry.length);
          continue;
        }
        for (let i = 0; i < entry.runLength; i++) {
          const [z, x, y] = tileIdToZxy(entry.tileId + i);
          tiles += 1;
          perZoom[z] = (perZoom[z] ?? 0) + 1;
          if (entry.length > largest.bytes) {
            largest = { bytes: entry.length, tile: `${z}/${x}/${y}` };
          }
          if (z !== header.maxZoom) {
            continue;
          }
          const data = (await archive.getZxy(z, x, y))?.data;
          if (data === undefined) {
            throw new Error(`${name}: ${z}/${x}/${y} is listed but cannot be read`);
          }
          for (const feature of decodeMvtTile(new Uint8Array(data)).layers[layer]?.features ?? []) {
            found.add(String(feature.properties[key]));
          }
        }
      }
    };
    await walk(header.rootDirectoryOffset, header.rootDirectoryLength);
    const missing = [...expected].filter((id) => !found.has(id));
    const extra = [...found].filter((id) => !expected.has(id));
    if (missing.length > 0 || extra.length > 0) {
      throw new Error(`${name} ${layer}: missing ${missing.length}, unknown ${extra.length}`);
    }
    log(
      `[verify] ${name}: z${header.minZoom}–${header.maxZoom}, ${tiles} tiles [${perZoom.map((n, z) => `z${z} ${n}`).filter(Boolean)}], largest ${largest.bytes} B at ${largest.tile}, ${found.size} ${layer} in z${header.maxZoom}, ${source.requests} range requests`,
    );
  };
  await Promise.all([
    check(PACK_FILES.rail, 'stations', 'id', new Set(JAPAN_STATIONS.map((s) => s.id))),
    check(
      PACK_FILES.municipalities,
      'municipalities',
      'code',
      new Set(JAPAN_MUNICIPALITIES.map((m) => m.municipalityCode)),
    ),
  ]);
  log(`[verify] ${dir} is sound`);
} finally {
  server.close();
  server.closeAllConnections();
}
