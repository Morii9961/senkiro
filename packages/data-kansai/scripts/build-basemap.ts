/**
 * Builds the physically isolated ODbL 1.0 vector basemap PMTiles archives
 * (`kansai-basemap.odbl.pmtiles` and `kanto-basemap.odbl.pmtiles`) from local
 * Geofabrik `.osm.pbf` extracts.
 *
 * Env:
 *   SENKIRO_OSM_DIR  directory containing `{kansai,kanto}-latest.osm.pbf`
 *                    (default: `E:\Workteree\SENKIRO-raw\osm`)
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildPmtilesArchive,
  type GeoJsonFeature,
  readOsmBasemapPbf,
} from '@senkiro/data-pipeline';
import { BASEMAP_ARCHIVE_SPECS, OSM_BASEMAP_SOURCE } from '../src/basemap/metadata.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PKG_ROOT = path.resolve(__dirname, '..');
const TILES_DIR = path.join(PKG_ROOT, 'tiles');
const OSM_DIR = process.env.SENKIRO_OSM_DIR ?? 'E:\\Workteree\\SENKIRO-raw\\osm';

function md5File(filePath: string): string {
  return createHash('md5').update(readFileSync(filePath)).digest('hex').toLowerCase();
}

function main(): void {
  mkdirSync(TILES_DIR, { recursive: true });

  for (const spec of BASEMAP_ARCHIVE_SPECS) {
    const pbfPath = path.join(OSM_DIR, spec.pbfFile);
    if (!existsSync(pbfPath)) {
      throw new Error(`Missing OSM PBF extract: ${pbfPath}`);
    }
    const actualMd5 = md5File(pbfPath);
    if (actualMd5 !== spec.pbfMd5) {
      throw new Error(
        `MD5 mismatch for ${spec.pbfFile}: expected ${spec.pbfMd5}, got ${actualMd5}`,
      );
    }

    const t0 = Date.now();
    const extracted = readOsmBasemapPbf(pbfPath, spec.bbox, {
      minWaterAreaM2: 2000,
      simplifyToleranceDeg: 0.00006,
    });

    const waterPolygonFeatures: GeoJsonFeature[] = extracted.waterPolygons.map((w) => ({
      type: 'Feature',
      properties: { id: w.id, subkind: w.subkind },
      geometry: { type: 'Polygon', coordinates: w.rings },
    }));

    const waterwayFeatures: GeoJsonFeature[] = extracted.waterways.map((w) => ({
      type: 'Feature',
      properties: { id: w.id, subkind: w.subkind },
      geometry: { type: 'LineString', coordinates: w.coords },
    }));

    const coastlineFeatures: GeoJsonFeature[] = extracted.coastlines.map((c) => ({
      type: 'Feature',
      properties: { id: c.id },
      geometry: { type: 'LineString', coordinates: c.coords },
    }));

    const roadFeatures: GeoJsonFeature[] = extracted.roads.map((r) => ({
      type: 'Feature',
      properties: { id: r.id, road_class: r.subkind },
      geometry: { type: 'LineString', coordinates: r.coords },
    }));

    const placeFeatures: GeoJsonFeature[] = extracted.places.map((p) => ({
      type: 'Feature',
      properties: {
        id: p.id,
        place_class: p.subkind,
        label_zh_cn: p.nameZh,
        label_ja: p.nameJa,
        label_en: p.nameEn,
      },
      geometry: { type: 'Point', coordinates: p.coord },
    }));

    const archive = buildPmtilesArchive({
      minZoom: spec.minZoom,
      maxZoom: spec.maxZoom,
      bounds: spec.bbox,
      center: spec.center,
      metadata: {
        name: `SENKIRO ${spec.region} ODbL Basemap`,
        attribution: OSM_BASEMAP_SOURCE.attributionText,
        license: 'ODbL 1.0',
        format: 'pbf',
      },
      layers: [
        {
          name: 'water_polygons',
          featureCollection: { type: 'FeatureCollection', features: waterPolygonFeatures },
          minZoom: 8,
          maxZoom: spec.maxZoom,
        },
        {
          name: 'waterways',
          featureCollection: { type: 'FeatureCollection', features: waterwayFeatures },
          minZoom: 9,
          maxZoom: spec.maxZoom,
          featureFilter: (props, z) => (props.subkind === 'canal' ? z >= 11 : true),
        },
        {
          name: 'coastline',
          featureCollection: { type: 'FeatureCollection', features: coastlineFeatures },
          minZoom: spec.minZoom,
          maxZoom: spec.maxZoom,
        },
        {
          name: 'roads',
          featureCollection: { type: 'FeatureCollection', features: roadFeatures },
          minZoom: 7,
          maxZoom: spec.maxZoom,
          featureFilter: (props, z) => {
            const cls = props.road_class;
            if (cls === 'secondary') {
              return z >= 12;
            }
            if (cls === 'primary') {
              return z >= 9;
            }
            return true;
          },
        },
        {
          name: 'places',
          featureCollection: { type: 'FeatureCollection', features: placeFeatures },
          minZoom: spec.minZoom,
          maxZoom: spec.maxZoom,
          featureFilter: (props, z) => {
            const cls = props.place_class;
            if (cls === 'suburb') {
              return z >= 11;
            }
            if (cls === 'town') {
              return z >= 9;
            }
            return true;
          },
        },
      ],
    });

    const outPath = path.join(TILES_DIR, spec.archiveFile);
    writeFileSync(outPath, archive);
    const elapsed = ((Date.now() - t0) / 1000).toFixed(1);
    process.stdout.write(
      `[basemap] ${spec.archiveFile}: ${archive.length} bytes (${elapsed}s) | waterPoly=${waterPolygonFeatures.length} waterway=${waterwayFeatures.length} coast=${coastlineFeatures.length} roads=${roadFeatures.length} places=${placeFeatures.length}\n`,
    );
  }
}

main();
