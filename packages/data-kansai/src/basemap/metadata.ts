/**
 * Provenance, license and build specification for the self-hosted ODbL 1.0 OSM vector
 * basemaps (`kansai-basemap.odbl.pmtiles` and `kanto-basemap.odbl.pmtiles`).
 *
 * Strictly isolated from the AGPL railway TrackGraphs and rail PMTiles archives.
 */
import type { SourceRecord } from '@senkiro/contracts';

export interface BasemapArchiveSpec {
  region: 'kansai' | 'kanto';
  archiveFile: string;
  pbfFile: string;
  pbfUrl: string;
  pbfLastModifiedGmt: string;
  pbfBytes: number;
  pbfMd5: string;
  bbox: readonly [number, number, number, number];
  center: readonly [number, number, number];
  minZoom: number;
  maxZoom: number;
}

export const OSM_BASEMAP_FILTERS = {
  coastline: 'natural=coastline',
  waterways: 'waterway=river|canal (area!=yes)',
  waterPolygons: 'closed natural=water or waterway=riverbank (area >= 2000 m^2)',
  roads: 'highway=motorway|trunk|primary (z>=7/9), secondary (z>=12 only)',
  places: 'place=city (z>=6), town (z>=9), suburb (z>=11)',
} as const;

export const OSM_BASEMAP_REBUILD_COMMAND =
  "$env:SENKIRO_OSM_DIR='E:\\Workteree\\SENKIRO-raw\\osm'; node packages/data-kansai/scripts/build-basemap.ts";

export const OSM_BASEMAP_SOURCE: SourceRecord = {
  id: 'sk:source:jp:osm-geofabrik-basemap',
  title: 'OpenStreetMap Regional Extracts (Geofabrik Japan: Kansai & Kanto)',
  publisher: 'OpenStreetMap contributors / Geofabrik GmbH',
  url: 'https://download.geofabrik.de/asia/japan/index.html',
  retrievedAt: '2026-12-05',
  sourceDate: '2026-12-05',
  license: 'ODbL 1.0',
  licenseUrl: 'https://opendatacommons.org/licenses/odbl/1-0/',
  commercialUse: 'yes',
  redistribution: 'yes',
  shareAlike: true,
  attributionText: '© OpenStreetMap contributors',
  notes:
    'Preprocessed offline into isolated ODbL basemap PMTiles (*-basemap.odbl.pmtiles) using pure TypeScript PBF/MVT pipeline.',
};

export const BASEMAP_ARCHIVE_SPECS: readonly BasemapArchiveSpec[] = [
  {
    region: 'kansai',
    archiveFile: 'kansai-basemap.odbl.pmtiles',
    pbfFile: 'kansai-latest.osm.pbf',
    pbfUrl: 'https://download.geofabrik.de/asia/japan/kansai-latest.osm.pbf',
    pbfLastModifiedGmt: '2026-12-05T00:31:52Z',
    pbfBytes: 356943109,
    pbfMd5: '1ca9635a22523488f4a0ab919cf0486e',
    bbox: [134.7, 34.1, 136.3, 35.4],
    center: [135.58, 34.78, 10],
    minZoom: 6,
    maxZoom: 14,
  },
  {
    region: 'kanto',
    archiveFile: 'kanto-basemap.odbl.pmtiles',
    pbfFile: 'kanto-latest.osm.pbf',
    pbfUrl: 'https://download.geofabrik.de/asia/japan/kanto-latest.osm.pbf',
    pbfLastModifiedGmt: '2026-12-04T23:58:18Z',
    pbfBytes: 528969714,
    pbfMd5: '0e7959de7ef855a3390fc9fa6fe642ca',
    bbox: [138.8, 35.0, 140.2, 36.1],
    center: [139.7, 35.69, 10],
    minZoom: 6,
    maxZoom: 14,
  },
];
