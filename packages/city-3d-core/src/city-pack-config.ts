/**
 * `CityPackConfig`: the declarative description of one city pack. Every city difference
 * (zone, bounds, data sources, corridors, hero stations, attributions) lives in a config file;
 * compilers, renderers and runtime code only ever read it through this module.
 */

import { z } from 'zod';
import {
  assertPlausibleZone,
  getJprcsZoneByEpsg,
  isJprcsEpsg,
  type JprcsEpsg,
  JprcsError,
  type JprcsPoint,
  type JprcsZone,
  type LonLat,
  projectToJprcs,
  unprojectFromJprcs,
} from './jprcs.ts';

export const CITY_PACK_SCHEMA_VERSION = 1;
export const CITY_TILE_SIZE_M = 256;

/** Japan's extent including remote islands (Yonaguni → Minamitorishima, Okinotorishima → Etorofu). */
const lonSchema = z.number().min(122).max(154.5);
const latSchema = z.number().min(20).max(46);
const lonLatSchema = z.tuple([lonSchema, latSchema]);
const idSchema = z.string().regex(/^[a-z0-9][a-z0-9:._-]*$/, 'lower-case id');
const httpsUrl = z.string().regex(/^https:\/\/[^\s]+$/, 'https URL');
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'YYYY-MM-DD');
const localizedName = z.strictObject({ ja: z.string().min(1), en: z.string().min(1) });

const epsgSchema = z.custom<JprcsEpsg>((value) => isJprcsEpsg(value), {
  message: 'epsgZone must be a JGD2011 Japan Plane Rectangular CS code (6669–6687)',
});

export const PLATEAU_FEATURE_TYPES = [
  'bldg',
  'tran',
  'frn',
  'veg',
  'brid',
  'rwy',
  'wtr',
  'dem',
  'luse',
  'ubld',
] as const;

export const OSM_LAYERS = [
  'roads',
  'crosswalks',
  'curbs',
  'sidewalks',
  'railways',
  'trees',
  'streetlights',
  'street_furniture',
  'water',
] as const;

const plateauDatasetSchema = z.strictObject({
  /** PLATEAU data catalog id, e.g. `13104_bldg_lod2`. */
  catalogId: z.string().regex(/^\d{5}_[a-z]+(_[A-Za-z0-9]+)*$/),
  name: z.string().min(1),
  /** JIS X 0402 municipality (or designated-city ward) code. */
  municipalityCode: z.string().regex(/^\d{5}$/),
  featureType: z.enum(PLATEAU_FEATURE_TYPES),
  lod: z.enum(['1', '2', '3', '4']),
  year: z.number().int().min(2020).max(2100),
  specVersion: z.string().min(1),
  textured: z.boolean().nullable(),
  format: z.enum(['3dtiles', 'mvt', 'citygml']),
  url: httpsUrl,
  citygmlZipUrl: httpsUrl.nullable(),
  attributionId: idSchema,
});

const osmSourceSchema = z.strictObject({
  id: idSchema,
  kind: z.enum(['geofabrik-pbf', 'overpass-api']),
  url: httpsUrl,
  layers: z.array(z.enum(OSM_LAYERS)).min(1),
  attributionId: idSchema,
});

const gsiDemSourceSchema = z.strictObject({
  id: idSchema,
  product: z.enum(['dem5a', 'dem5b', 'dem5c', 'dem10b']),
  tileUrlTemplate: httpsUrl,
  zoom: z.number().int().min(0).max(18),
  encoding: z.literal('gsi-elevation-png-0.01m'),
  /** 1 = consulted first. Lower-priority products only fill cells the higher ones lack. */
  priority: z.number().int().min(1),
  attributionId: idSchema,
});

const gsiOrthoSourceSchema = z.strictObject({
  id: idSchema,
  tileUrlTemplate: httpsUrl,
  zoom: z.number().int().min(0).max(20),
  attributionId: idSchema,
});

const railCorridorSchema = z.strictObject({
  corridorId: idSchema,
  name: localizedName,
  /** SENKIRO line ids (`sk:line:…`) when known; empty when not yet catalogued. */
  lineRefs: z.array(z.string().min(1)),
  /** Ordered `stationHeroAnchors[].anchorId` values along the corridor. */
  anchorSequence: z.array(idSchema).min(2),
  bufferM: z.number().positive().max(5_000),
});

const hubSchema = z.strictObject({
  hubId: idSchema,
  name: localizedName,
  lonLat: lonLatSchema,
  radiusM: z.number().positive().max(5_000),
});

const stationHeroAnchorSchema = z.strictObject({
  anchorId: idSchema,
  /** SENKIRO station id when the station exists in SENKIRO data; otherwise `null`. */
  stationRef: z.string().min(1).nullable(),
  name: localizedName,
  lonLat: lonLatSchema,
  coordinateAttributionId: idSchema,
});

const attributionSchema = z.strictObject({
  id: idSchema,
  text: z.string().min(1),
  url: httpsUrl,
  license: z.string().min(1),
});

const verticalDatumConfigSchema = z.strictObject({
  target: z.literal('orthometric_tp'),
  /** Geoid model used for the single ellipsoidal→orthometric conversion of h-based sources. */
  geoidModel: z.string().min(1),
  geoidAttributionId: idSchema,
});

const bboxSchema = z.strictObject({
  west: lonSchema,
  south: latSchema,
  east: lonSchema,
  north: latSchema,
});

export const cityPackConfigSchema = z.strictObject({
  schemaVersion: z.literal(CITY_PACK_SCHEMA_VERSION),
  cityId: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'kebab-case cityId'),
  displayName: localizedName,
  epsgZone: epsgSchema,
  originLonLat: lonLatSchema,
  bboxWgs84: bboxSchema,
  tileSizeM: z.literal(CITY_TILE_SIZE_M),
  verticalDatum: verticalDatumConfigSchema,
  sourceSnapshot: z.strictObject({
    plateauCatalogApiUrl: httpsUrl,
    retrievedAt: isoDate,
  }),
  plateauDatasets: z.array(plateauDatasetSchema).min(1),
  osmSources: z.array(osmSourceSchema),
  gsiDemSources: z.array(gsiDemSourceSchema).min(1),
  gsiOrthoSource: gsiOrthoSourceSchema,
  railCorridors: z.array(railCorridorSchema),
  hubs: z.array(hubSchema),
  stationHeroAnchors: z.array(stationHeroAnchorSchema),
  attributions: z.array(attributionSchema).min(1),
});

export type CityPackConfig = z.infer<typeof cityPackConfigSchema>;
export type PlateauDatasetSource = CityPackConfig['plateauDatasets'][number];
export type OsmSource = CityPackConfig['osmSources'][number];
export type GsiDemSource = CityPackConfig['gsiDemSources'][number];
export type RailCorridor = CityPackConfig['railCorridors'][number];
export type CityHub = CityPackConfig['hubs'][number];
export type StationHeroAnchor = CityPackConfig['stationHeroAnchors'][number];
export type Attribution = CityPackConfig['attributions'][number];
export type BboxWgs84 = CityPackConfig['bboxWgs84'];

export class CityPackConfigError extends Error {
  override readonly name = 'CityPackConfigError';
  readonly issues: readonly string[];

  constructor(cityId: string, issues: readonly string[]) {
    super(`CityPackConfig ${cityId} is invalid:\n- ${issues.join('\n- ')}`);
    this.issues = issues;
  }
}

function insideBbox(bbox: BboxWgs84, [lon, lat]: readonly [number, number]): boolean {
  return lon >= bbox.west && lon <= bbox.east && lat >= bbox.south && lat <= bbox.north;
}

function collectDuplicates(values: readonly string[]): string[] {
  const seen = new Set<string>();
  const dupes = new Set<string>();
  for (const value of values) {
    if (seen.has(value)) {
      dupes.add(value);
    }
    seen.add(value);
  }
  return [...dupes];
}

function semanticIssues(config: CityPackConfig): string[] {
  const issues: string[] = [];
  const { bboxWgs84: bbox } = config;
  if (!(bbox.west < bbox.east) || !(bbox.south < bbox.north)) {
    issues.push('bboxWgs84 must satisfy west < east and south < north');
  }
  if (!insideBbox(bbox, config.originLonLat)) {
    issues.push('originLonLat lies outside bboxWgs84');
  }
  const corners: [string, number, number][] = [
    ['origin', config.originLonLat[0], config.originLonLat[1]],
    ['bbox south-west', bbox.west, bbox.south],
    ['bbox south-east', bbox.east, bbox.south],
    ['bbox north-west', bbox.west, bbox.north],
    ['bbox north-east', bbox.east, bbox.north],
  ];
  for (const [label, lon, lat] of corners) {
    try {
      assertPlausibleZone(config.epsgZone, lon, lat);
    } catch (error) {
      issues.push(`${label}: ${error instanceof JprcsError ? error.message : String(error)}`);
    }
  }
  for (const hub of config.hubs) {
    if (!insideBbox(bbox, hub.lonLat)) {
      issues.push(`hub ${hub.hubId} lies outside bboxWgs84`);
    }
  }
  for (const anchor of config.stationHeroAnchors) {
    if (!insideBbox(bbox, anchor.lonLat)) {
      issues.push(`station anchor ${anchor.anchorId} lies outside bboxWgs84`);
    }
  }

  const idGroups: [string, string[]][] = [
    ['plateauDatasets.catalogId', config.plateauDatasets.map((d) => d.catalogId)],
    ['osmSources.id', config.osmSources.map((s) => s.id)],
    ['gsiDemSources.id', config.gsiDemSources.map((s) => s.id)],
    ['railCorridors.corridorId', config.railCorridors.map((c) => c.corridorId)],
    ['hubs.hubId', config.hubs.map((h) => h.hubId)],
    ['stationHeroAnchors.anchorId', config.stationHeroAnchors.map((a) => a.anchorId)],
    ['attributions.id', config.attributions.map((a) => a.id)],
  ];
  for (const [label, ids] of idGroups) {
    for (const dupe of collectDuplicates(ids)) {
      issues.push(`duplicate ${label}: ${dupe}`);
    }
  }
  for (const dupe of collectDuplicates(config.gsiDemSources.map((s) => String(s.priority)))) {
    issues.push(`duplicate gsiDemSources.priority: ${dupe}`);
  }

  const attributionIds = new Set(config.attributions.map((a) => a.id));
  const requireAttribution = (owner: string, id: string): void => {
    if (!attributionIds.has(id)) {
      issues.push(`${owner} references unknown attribution ${id}`);
    }
  };
  requireAttribution('verticalDatum', config.verticalDatum.geoidAttributionId);
  requireAttribution(
    `gsiOrthoSource ${config.gsiOrthoSource.id}`,
    config.gsiOrthoSource.attributionId,
  );
  for (const d of config.plateauDatasets) {
    requireAttribution(`plateau dataset ${d.catalogId}`, d.attributionId);
    if (!d.catalogId.startsWith(`${d.municipalityCode}_${d.featureType}`)) {
      issues.push(
        `plateau dataset ${d.catalogId} does not match municipality ${d.municipalityCode} / feature ${d.featureType}`,
      );
    }
  }
  for (const s of config.osmSources) {
    requireAttribution(`osm source ${s.id}`, s.attributionId);
  }
  for (const s of config.gsiDemSources) {
    requireAttribution(`gsi dem source ${s.id}`, s.attributionId);
  }
  for (const a of config.stationHeroAnchors) {
    requireAttribution(`station anchor ${a.anchorId}`, a.coordinateAttributionId);
  }
  const templates = [
    ...config.gsiDemSources.map((s) => [s.id, s.tileUrlTemplate] as const),
    [config.gsiOrthoSource.id, config.gsiOrthoSource.tileUrlTemplate] as const,
  ];
  for (const [id, template] of templates) {
    if (!['{z}', '{x}', '{y}'].every((token) => template.includes(token))) {
      issues.push(`tile source ${id} must use {z}/{x}/{y} placeholders`);
    }
  }

  const anchorIds = new Set(config.stationHeroAnchors.map((a) => a.anchorId));
  for (const corridor of config.railCorridors) {
    for (const ref of corridor.anchorSequence) {
      if (!anchorIds.has(ref)) {
        issues.push(`rail corridor ${corridor.corridorId} references unknown anchor ${ref}`);
      }
    }
  }
  return issues;
}

/** Validates structure and cross-references; throws `CityPackConfigError` listing every issue. */
export function parseCityPackConfig(input: unknown): CityPackConfig {
  const result = cityPackConfigSchema.safeParse(input);
  const cityId =
    typeof input === 'object' && input !== null && 'cityId' in input
      ? String((input as { cityId: unknown }).cityId)
      : '(unknown)';
  if (!result.success) {
    throw new CityPackConfigError(
      cityId,
      result.error.issues.map((issue) => `${issue.path.join('.') || '(root)'}: ${issue.message}`),
    );
  }
  const issues = semanticIssues(result.data);
  if (issues.length > 0) {
    throw new CityPackConfigError(result.data.cityId, issues);
  }
  return result.data;
}

// --- Tile grid -----------------------------------------------------------------------------------

/**
 * Tiles are squares of `CITY_TILE_SIZE_M` on the zone's own plane, anchored at the zone origin:
 * tile (tx, ty) covers easting [tx·256, (tx+1)·256) and northing [ty·256, (ty+1)·256). The grid
 * does not depend on the pack origin, so packs in the same zone share tile keys and can grow.
 */
export interface TileIndex {
  readonly tx: number;
  readonly ty: number;
}

export function tileIndexForJprcs(
  easting: number,
  northing: number,
  tileSizeM: number = CITY_TILE_SIZE_M,
): TileIndex {
  if (!Number.isFinite(easting) || !Number.isFinite(northing)) {
    throw new JprcsError('Tile lookup needs finite plane coordinates.');
  }
  return { tx: Math.floor(easting / tileSizeM), ty: Math.floor(northing / tileSizeM) };
}

export function tileOriginJprcs(tile: TileIndex, tileSizeM: number = CITY_TILE_SIZE_M): JprcsPoint {
  return { easting: tile.tx * tileSizeM, northing: tile.ty * tileSizeM };
}

export function tileKey(epsg: JprcsEpsg, tile: TileIndex): string {
  return `${epsg}/${tile.tx}_${tile.ty}`;
}

export function parseTileKey(key: string): { epsg: JprcsEpsg; tile: TileIndex } {
  const match = /^(\d{4})\/(-?\d+)_(-?\d+)$/.exec(key);
  const epsg = Number(match?.[1]);
  if (!match || !isJprcsEpsg(epsg)) {
    throw new JprcsError(`Malformed tile key ${key}.`);
  }
  return { epsg, tile: { tx: Number(match[2]), ty: Number(match[3]) } };
}

/** File layout of a compiled city pack, relative to the pack root. */
export const CITY_PACK_MANIFEST_FILE = 'citypack.json';

export function cityTilePaths(tile: TileIndex): {
  readonly dir: string;
  readonly mesh: string;
  readonly terrain: string;
  readonly giProbes: string;
} {
  const dir = `tiles/${tile.tx}_${tile.ty}`;
  return {
    dir,
    mesh: `${dir}/tile.senk3d`,
    terrain: `${dir}/terrain.bin`,
    giProbes: `${dir}/gi-probes.bin`,
  };
}

// --- City frame ----------------------------------------------------------------------------------

/** Metres relative to the pack origin on the zone plane (east, north). */
export interface LocalPoint {
  readonly east: number;
  readonly north: number;
}

export interface CityFrame {
  readonly config: CityPackConfig;
  readonly zone: JprcsZone;
  readonly originJprcs: JprcsPoint;
  lonLatToJprcs(lonDeg: number, latDeg: number): JprcsPoint;
  jprcsToLonLat(easting: number, northing: number): LonLat;
  lonLatToLocal(lonDeg: number, latDeg: number): LocalPoint;
  localToLonLat(east: number, north: number): LonLat;
  jprcsToLocal(point: JprcsPoint): LocalPoint;
  localToJprcs(point: LocalPoint): JprcsPoint;
  tileOriginLocal(tile: TileIndex): LocalPoint;
  /** Every tile touched by `bboxWgs84`, sorted by ty then tx. */
  coveringTiles(): TileIndex[];
}

export function createCityFrame(config: CityPackConfig): CityFrame {
  const zone = getJprcsZoneByEpsg(config.epsgZone);
  const origin = projectToJprcs(zone, config.originLonLat[0], config.originLonLat[1]);
  const originJprcs: JprcsPoint = { easting: origin.easting, northing: origin.northing };
  const lonLatToJprcs = (lonDeg: number, latDeg: number): JprcsPoint => {
    const p = projectToJprcs(zone, lonDeg, latDeg);
    return { easting: p.easting, northing: p.northing };
  };
  const jprcsToLonLat = (easting: number, northing: number): LonLat => {
    const p = unprojectFromJprcs(zone, easting, northing);
    return { lonDeg: p.lonDeg, latDeg: p.latDeg };
  };
  const jprcsToLocal = (p: JprcsPoint): LocalPoint => ({
    east: p.easting - originJprcs.easting,
    north: p.northing - originJprcs.northing,
  });
  const localToJprcs = (p: LocalPoint): JprcsPoint => ({
    easting: p.east + originJprcs.easting,
    northing: p.north + originJprcs.northing,
  });
  return {
    config,
    zone,
    originJprcs,
    lonLatToJprcs,
    jprcsToLonLat,
    lonLatToLocal: (lonDeg, latDeg) => jprcsToLocal(lonLatToJprcs(lonDeg, latDeg)),
    localToLonLat: (east, north) => {
      const p = localToJprcs({ east, north });
      return jprcsToLonLat(p.easting, p.northing);
    },
    jprcsToLocal,
    localToJprcs,
    tileOriginLocal: (tile) => jprcsToLocal(tileOriginJprcs(tile, config.tileSizeM)),
    coveringTiles: () => coveringTiles(config, lonLatToJprcs),
  };
}

function coveringTiles(
  config: CityPackConfig,
  project: (lon: number, lat: number) => JprcsPoint,
): TileIndex[] {
  const { west, south, east, north } = config.bboxWgs84;
  // A lon/lat box is a slightly curved quadrilateral on the plane; sample its edges densely.
  const steps = 32;
  let minE = Number.POSITIVE_INFINITY;
  let maxE = Number.NEGATIVE_INFINITY;
  let minN = Number.POSITIVE_INFINITY;
  let maxN = Number.NEGATIVE_INFINITY;
  for (let i = 0; i <= steps; i += 1) {
    const f = i / steps;
    const lon = west + (east - west) * f;
    const lat = south + (north - south) * f;
    for (const [x, y] of [
      [lon, south],
      [lon, north],
      [west, lat],
      [east, lat],
    ] as const) {
      const p = project(x, y);
      minE = Math.min(minE, p.easting);
      maxE = Math.max(maxE, p.easting);
      minN = Math.min(minN, p.northing);
      maxN = Math.max(maxN, p.northing);
    }
  }
  const size = config.tileSizeM;
  const tiles: TileIndex[] = [];
  for (let ty = Math.floor(minN / size); ty <= Math.floor(maxN / size); ty += 1) {
    for (let tx = Math.floor(minE / size); tx <= Math.floor(maxE / size); tx += 1) {
      tiles.push({ tx, ty });
    }
  }
  return tiles;
}

/**
 * Engine-neutral ENU (east, north, up) → three.js scene axes (+X east, +Y up, −Z north).
 * Up is orthometric height (T.P.) in metres.
 */
export function enuToSceneXYZ(east: number, north: number, up: number): [number, number, number] {
  return [east, up, -north];
}
