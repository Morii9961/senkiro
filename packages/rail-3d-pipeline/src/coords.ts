import type {
  GeoidModel,
  LocalMetricPosition,
  SpatialFrameSpec,
  TaggedHeight,
  Zone9Position,
} from '@senkiro/contracts';
import {
  ecefToGeodetic as coreEcefToGeodetic,
  ellipsoidalToOrthometric as coreEllipsoidalToOrthometric,
  decodeTilePosition,
  quantizeTilePosition,
  type TileIndex,
  TOKYO_CORRIDOR_FRAME,
  tileCenter,
  tileIndexAt,
  wgs84ToZone9,
  zone9ToLocal,
  zone9ToWgs84,
} from '@senkiro/rail-3d-core';

/**
 * Official coordinate transformation & elevation column adapter for `@senkiro/rail-3d-pipeline`,
 * formally backed by `@senkiro/rail-3d-core` (EPSG:6677 Zone IX 5th-order Krüger-Karney,
 * `heightKind` single-deduction guard, and 256 m tile-local Float32 quantization).
 */

export type HeightKind = 'ellipsoidal_h' | 'orthometric_tp' | 'unknown';

export type GeoidModelId = GeoidModel;

export const SUPPORTED_TILE_SIZES_M = [128, 256, 512] as const;
export type CorridorTileSizeM = (typeof SUPPORTED_TILE_SIZES_M)[number];

export interface EcefPoint {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export interface GeodeticPoint {
  readonly lonDeg: number;
  readonly latDeg: number;
  readonly heightM: number | null;
  readonly heightKind: HeightKind;
  readonly geoidModelApplied: GeoidModelId | null;
}

/**
 * Named horizontal projection axes for Japan Plane Rectangular CS IX (EPSG:6677).
 * Named fields prevent traditional Japanese surveying X=North / Y=East axis swaps.
 */
export type Zone9Point = Zone9Position;

/**
 * Right-handed corridor local metric coordinates (`+X` East, `+Y` Up TP, `+Z` South).
 * Origin: `lon = 139.7005°E`, `lat = 35.6950°N`, `H_tp = 0.0 m`.
 */
export interface CorridorLocalPoint {
  readonly xEastM: number;
  readonly yTpM: number | null;
  readonly zSouthM: number;
}

/**
 * Seven separated elevation & structure columns (`spatial-frame-spec.md` §3.2).
 * Each domain column stays isolated and must never silently overwrite another.
 */
export interface ElevationColumns {
  readonly ecefTransformRef: readonly number[] | null;
  readonly tilesetBoundsEllipsoidalH: readonly [number, number] | null;
  readonly gsiDemSurfaceM: number | null;
  readonly buildingPadElevationM: number | null;
  readonly bridgeDeckElevationM: number | null;
  readonly railTopElevationM: number | null;
  readonly platformSurfaceElevationM: number | null;
  readonly stationSchematicLayerHeight: number | null;
}

/**
 * Invariant error thrown if geoid deduction (`H = h - N`) is attempted on an elevation
 * already expressed in Tokyo Peil orthometric height (`orthometric_tp`) or unknown height.
 */
export class HeightConversionInvariantError extends Error {
  readonly heightKind: HeightKind;

  constructor(heightKind: HeightKind, message?: string) {
    super(
      message ??
        `Height conversion invariant violation: cannot deduct geoid undulation N from heightKind="${heightKind}". Only "ellipsoidal_h" may be converted once.`,
    );
    this.name = 'HeightConversionInvariantError';
    this.heightKind = heightKind;
  }
}

/**
 * Double-precision spatial coordinate transformer interface implemented on top of
 * `@senkiro/rail-3d-core` (with injection support for custom geoid grids / tests).
 */
export interface SpatialCoordinateTransformer {
  readonly frameId: string;
  readonly transformVersion: string;
  readonly geoidModel: GeoidModelId;
  readonly frame: SpatialFrameSpec;
  ecefToGeodetic(ecef: EcefPoint): GeodeticPoint;
  ellipsoidalToOrthometric(point: GeodeticPoint): GeodeticPoint;
  geodeticToZone9(lonDeg: number, latDeg: number): Zone9Point;
  zone9ToGeodetic(point: Zone9Point): { readonly lonDeg: number; readonly latDeg: number };
  geodeticToCorridorLocal(point: GeodeticPoint): CorridorLocalPoint;
  ecefToCorridorLocal(ecef: EcefPoint): CorridorLocalPoint;
  tileIndexFor(point: LocalMetricPosition, tileSizeM?: CorridorTileSizeM): TileIndex;
  tileCenterFor(tile: TileIndex, tileSizeM?: CorridorTileSizeM): LocalMetricPosition;
  quantizeToTileLocal(
    point: LocalMetricPosition,
    tile: TileIndex,
    tileSizeM?: CorridorTileSizeM,
  ): LocalMetricPosition;
  decodeFromTileLocal(
    vertex: LocalMetricPosition,
    tile: TileIndex,
    tileSizeM?: CorridorTileSizeM,
  ): LocalMetricPosition;
}

export interface CoreSpatialTransformerOptions {
  readonly frame?: SpatialFrameSpec;
  readonly frameId?: string;
  readonly transformVersion?: string;
  readonly geoidModel?: GeoidModelId;
  /**
   * Constant or spatially-varying geoid undulation N(lon, lat) in meters for Tokyo corridor.
   * Defaults to Tokyo central value `36.70 m` (per W0-S1 empirical measurement).
   */
  readonly geoidUndulationM?: number | ((lonDeg: number, latDeg: number) => number);
  readonly originLonDeg?: number;
  readonly originLatDeg?: number;
}

export type DecoupledReferenceTransformerOptions = CoreSpatialTransformerOptions;

const GRS80_A = 6378137.0;
const GRS80_INV_F = 298.257222101;
const GRS80_F = 1.0 / GRS80_INV_F;
const GRS80_E2 = 2.0 * GRS80_F - GRS80_F * GRS80_F;
const DEG_TO_RAD = Math.PI / 180.0;

/** Default corridor origin (`spatial-frame-spec.md` §2.1). */
export const CORRIDOR_ORIGIN_LON_DEG = 139.7005;
export const CORRIDOR_ORIGIN_LAT_DEG = 35.695;

/**
 * Official Float64 GRS80 ECEF -> Geodetic delegating to `@senkiro/rail-3d-core`.
 */
export function ecefToGrs80Geodetic(ecef: EcefPoint): GeodeticPoint {
  const geo = coreEcefToGeodetic({ xM: ecef.x, yM: ecef.y, zM: ecef.z });
  return {
    lonDeg: geo.lon,
    latDeg: geo.lat,
    heightM: geo.heightM,
    heightKind: geo.heightKind,
    geoidModelApplied: geo.geoidModelApplied,
  };
}

/**
 * Pure Float64 GRS80 Geodetic -> ECEF helper (for fixtures and round-trip checks).
 */
export function grs80GeodeticToEcef(
  lonDeg: number,
  latDeg: number,
  ellipsoidalH: number,
): EcefPoint {
  const lonRad = lonDeg * DEG_TO_RAD;
  const latRad = latDeg * DEG_TO_RAD;
  const sinLat = Math.sin(latRad);
  const cosLat = Math.cos(latRad);
  const sinLon = Math.sin(lonRad);
  const cosLon = Math.cos(lonRad);
  const n = GRS80_A / Math.sqrt(1.0 - GRS80_E2 * sinLat * sinLat);
  return {
    x: (n + ellipsoidalH) * cosLat * cosLon,
    y: (n + ellipsoidalH) * cosLat * sinLon,
    z: (n * (1.0 - GRS80_E2) + ellipsoidalH) * sinLat,
  };
}

/**
 * Computes ellipsoidal surface unit-up normal in ECEF at given point (Float64).
 */
export function ecefSurfaceUpNormal(ecef: EcefPoint): readonly [number, number, number] {
  const geo = ecefToGrs80Geodetic(ecef);
  const lonRad = geo.lonDeg * DEG_TO_RAD;
  const latRad = geo.latDeg * DEG_TO_RAD;
  const cosLat = Math.cos(latRad);
  return [cosLat * Math.cos(lonRad), cosLat * Math.sin(lonRad), Math.sin(latRad)];
}

/**
 * Tile index helper supporting the 128 / 256 / 512 m benchmark switch.
 * Uses `@senkiro/rail-3d-core`'s `tileIndexAt` directly for the canonical 256 m grid.
 */
export function computeTileIndex(
  position: LocalMetricPosition,
  tileSizeM: CorridorTileSizeM = 256,
  frame: SpatialFrameSpec = TOKYO_CORRIDOR_FRAME,
): TileIndex {
  if (tileSizeM === 256) {
    return tileIndexAt(position, frame);
  }
  return {
    ix: Math.floor(position.x / tileSizeM),
    iz: Math.floor(position.z / tileSizeM),
  };
}

/**
 * Tile center helper supporting the 128 / 256 / 512 m benchmark switch.
 * Uses `@senkiro/rail-3d-core`'s `tileCenter` directly for the canonical 256 m grid.
 */
export function computeTileCenter(
  tile: TileIndex,
  tileSizeM: CorridorTileSizeM = 256,
  frame: SpatialFrameSpec = TOKYO_CORRIDOR_FRAME,
): LocalMetricPosition {
  if (tileSizeM === 256) {
    return tileCenter(tile, frame);
  }
  return {
    x: (tile.ix + 0.5) * tileSizeM,
    y: 0,
    z: (tile.iz + 0.5) * tileSizeM,
  };
}

/**
 * Tile-local Float32 quantization supporting 128 / 256 / 512 m switches.
 * Delegates to `@senkiro/rail-3d-core`'s `quantizeTilePosition` for canonical 256 m tiles.
 */
export function quantizeForTile(
  position: LocalMetricPosition,
  tile: TileIndex,
  tileSizeM: CorridorTileSizeM = 256,
  frame: SpatialFrameSpec = TOKYO_CORRIDOR_FRAME,
): LocalMetricPosition {
  if (tileSizeM === 256) {
    return quantizeTilePosition(position, tile, frame);
  }
  const center = computeTileCenter(tile, tileSizeM, frame);
  return {
    x: Math.fround(position.x - center.x),
    y: Math.fround(position.y),
    z: Math.fround(position.z - center.z),
  };
}

/**
 * Inverse decode from tile-local Float32 to Float64 corridor local metric position.
 */
export function decodeFromTile(
  vertex: LocalMetricPosition,
  tile: TileIndex,
  tileSizeM: CorridorTileSizeM = 256,
  frame: SpatialFrameSpec = TOKYO_CORRIDOR_FRAME,
): LocalMetricPosition {
  if (tileSizeM === 256) {
    return decodeTilePosition(vertex, tile, frame);
  }
  const center = computeTileCenter(tile, tileSizeM, frame);
  return {
    x: center.x + vertex.x,
    y: vertex.y,
    z: center.z + vertex.z,
  };
}

/**
 * Creates the official spatial coordinate transformer wired directly to `@senkiro/rail-3d-core`
 * (Zone IX EPSG:6677 5th-order Krüger projection, `heightKind` single-deduction guard, and
 * 256 m tile-local Float32 quantization).
 */
export function createCoreSpatialTransformer(
  options: CoreSpatialTransformerOptions = {},
): SpatialCoordinateTransformer {
  const geoidModel: GeoidModelId = options.geoidModel ?? options.frame?.geoidModel ?? 'GSIGEO2011';
  const baseFrame = options.frame ?? TOKYO_CORRIDOR_FRAME;
  const customOrigin =
    options.originLonDeg !== undefined || options.originLatDeg !== undefined
      ? wgs84ToZone9({
          lon: options.originLonDeg ?? CORRIDOR_ORIGIN_LON_DEG,
          lat: options.originLatDeg ?? CORRIDOR_ORIGIN_LAT_DEG,
        })
      : baseFrame.origin;

  const frame: SpatialFrameSpec = Object.freeze({
    ...baseFrame,
    frameId: options.frameId ?? baseFrame.frameId,
    geoidModel,
    origin: Object.freeze(customOrigin),
  });

  const transformVersion = options.transformVersion ?? 'rail-3d-core-ix-tp-2024-v1';
  const fixedUndulation =
    typeof options.geoidUndulationM === 'number' ? options.geoidUndulationM : 36.7;
  const geoidFn: (lonDeg: number, latDeg: number) => number =
    typeof options.geoidUndulationM === 'function'
      ? options.geoidUndulationM
      : () => fixedUndulation;

  const ellipsoidalToOrthometric = (point: GeodeticPoint): GeodeticPoint => {
    if (point.heightKind !== 'ellipsoidal_h') {
      throw new HeightConversionInvariantError(point.heightKind);
    }
    if (point.geoidModelApplied !== null) {
      throw new HeightConversionInvariantError(
        point.heightKind,
        `Geoid model "${point.geoidModelApplied}" was already applied; refusing double deduction.`,
      );
    }
    if (point.heightM === null) {
      return {
        lonDeg: point.lonDeg,
        latDeg: point.latDeg,
        heightM: null,
        heightKind: 'orthometric_tp',
        geoidModelApplied: geoidModel,
      };
    }

    const taggedInput: TaggedHeight = {
      heightKind: 'ellipsoidal_h',
      heightM: point.heightM,
      geoidModelApplied: null,
    };
    const converted = coreEllipsoidalToOrthometric(
      taggedInput,
      geoidFn(point.lonDeg, point.latDeg),
      geoidModel,
    );
    return {
      lonDeg: point.lonDeg,
      latDeg: point.latDeg,
      heightM: converted.heightM,
      heightKind: converted.heightKind,
      geoidModelApplied: converted.geoidModelApplied,
    };
  };

  const geodeticToZone9 = (lonDeg: number, latDeg: number): Zone9Point =>
    wgs84ToZone9({ lon: lonDeg, lat: latDeg });

  const zone9ToGeodetic = (
    point: Zone9Point,
  ): { readonly lonDeg: number; readonly latDeg: number } => {
    const geo = zone9ToWgs84(point);
    return { lonDeg: geo.lon, latDeg: geo.lat };
  };

  const geodeticToCorridorLocal = (point: GeodeticPoint): CorridorLocalPoint => {
    const tpPoint = point.heightKind === 'ellipsoidal_h' ? ellipsoidalToOrthometric(point) : point;
    const z9 = wgs84ToZone9({ lon: tpPoint.lonDeg, lat: tpPoint.latDeg });
    if (tpPoint.heightM === null || tpPoint.heightKind === 'unknown') {
      return {
        xEastM: z9.eastM - frame.origin.eastM,
        yTpM: null,
        zSouthM: frame.origin.northM - z9.northM,
      };
    }
    const local = zone9ToLocal(
      z9,
      {
        heightKind: 'orthometric_tp',
        heightM: tpPoint.heightM,
        geoidModelApplied: tpPoint.geoidModelApplied,
      },
      frame,
    );
    return {
      xEastM: local.x,
      yTpM: local.y,
      zSouthM: local.z,
    };
  };

  const ecefToCorridorLocal = (ecef: EcefPoint): CorridorLocalPoint => {
    const geo = ecefToGrs80Geodetic(ecef);
    const ortho = ellipsoidalToOrthometric(geo);
    return geodeticToCorridorLocal(ortho);
  };

  return {
    frameId: frame.frameId,
    transformVersion,
    geoidModel,
    frame,
    ecefToGeodetic: ecefToGrs80Geodetic,
    ellipsoidalToOrthometric,
    geodeticToZone9,
    zone9ToGeodetic,
    geodeticToCorridorLocal,
    ecefToCorridorLocal,
    tileIndexFor: (point, tileSizeM = 256) => computeTileIndex(point, tileSizeM, frame),
    tileCenterFor: (tile, tileSizeM = 256) => computeTileCenter(tile, tileSizeM, frame),
    quantizeToTileLocal: (point, tile, tileSizeM = 256) =>
      quantizeForTile(point, tile, tileSizeM, frame),
    decodeFromTileLocal: (vertex, tile, tileSizeM = 256) =>
      decodeFromTile(vertex, tile, tileSizeM, frame),
  };
}

/**
 * Backwards-compatible M1 factory name now formally powered by `@senkiro/rail-3d-core`.
 */
export function createDecoupledReferenceTransformer(
  options: DecoupledReferenceTransformerOptions = {},
): SpatialCoordinateTransformer {
  return createCoreSpatialTransformer(options);
}
