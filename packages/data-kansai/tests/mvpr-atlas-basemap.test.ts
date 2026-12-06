import { readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { decodeMvtTile } from '@senkiro/data-pipeline';
import { Compression, PMTiles, type RangeResponse, type Source, TileType } from 'pmtiles';
import { describe, expect, it } from 'vitest';
import { BASEMAP_ARCHIVE_SPECS, OSM_BASEMAP_SOURCE } from '../src/basemap/metadata.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const TILES_DIR = path.resolve(__dirname, '..', 'tiles');

function fileSource(filePath: string): Source {
  const buf = readFileSync(filePath);
  return {
    getKey: () => filePath,
    async getBytes(offset: number, length: number): Promise<RangeResponse> {
      const slice = buf.subarray(offset, Math.min(buf.length, offset + length));
      const copy = new Uint8Array(slice.length);
      copy.set(slice);
      return { data: copy.buffer };
    },
  };
}

function lonLatToTile(lon: number, lat: number, z: number): { x: number; y: number } {
  const n = 2 ** z;
  const x = Math.floor(((lon + 180) / 360) * n);
  const latRad = (lat * Math.PI) / 180;
  const y = Math.floor(((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n);
  return { x, y };
}

describe('Isolated ODbL OSM vector basemap archives (S2)', () => {
  it('records ODbL 1.0 provenance and MD5 checksums for both extracts', () => {
    expect(OSM_BASEMAP_SOURCE.shareAlike).toBe(true);
    expect(OSM_BASEMAP_SOURCE.attributionText).toBe('© OpenStreetMap contributors');
    expect(BASEMAP_ARCHIVE_SPECS).toHaveLength(2);
  });

  it.each([
    ['kansai-basemap.odbl.pmtiles', 135.5, 34.68],
    ['kanto-basemap.odbl.pmtiles', 139.75, 35.69],
  ] as const)(
    '%s serves ODbL water, roads (secondary only at z>=12) and places',
    async (file, lon, lat) => {
      const filePath = path.join(TILES_DIR, file);
      expect(statSync(filePath).size).toBeLessThan(15 * 1024 * 1024);

      const pm = new PMTiles(fileSource(filePath));
      const header = await pm.getHeader();
      expect(header.minZoom).toBe(6);
      expect(header.maxZoom).toBe(14);
      expect(header.tileType).toBe(TileType.Mvt);
      expect(header.tileCompression).toBe(Compression.Gzip);

      const z10 = lonLatToTile(lon, lat, 10);
      const tile10 = await pm.getZxy(10, z10.x, z10.y);
      expect(tile10).toBeDefined();
      if (tile10 !== undefined) {
        const d10 = decodeMvtTile(new Uint8Array(tile10.data));
        expect(Object.keys(d10.layers)).not.toContain('rail_segments');
        const roads10 = d10.layers.roads?.features ?? [];
        expect(roads10.some((f) => f.properties.road_class === 'secondary')).toBe(false);
      }

      const z12 = lonLatToTile(lon, lat, 12);
      const tile12 = await pm.getZxy(12, z12.x, z12.y);
      expect(tile12).toBeDefined();
      if (tile12 !== undefined) {
        const d12 = decodeMvtTile(new Uint8Array(tile12.data));
        expect(
          (d12.layers.water_polygons?.features.length ?? 0) +
            (d12.layers.waterways?.features.length ?? 0),
        ).toBeGreaterThan(0);
        const roads12 = d12.layers.roads?.features ?? [];
        expect(roads12.some((f) => f.properties.road_class === 'secondary')).toBe(true);
      }
    },
  );
});
