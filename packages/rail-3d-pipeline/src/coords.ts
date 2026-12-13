/**
 * Decoupled coordinate transformation & elevation column contracts for `@senkiro/rail-3d-pipeline`.
 *
 * Per Wave 0 decision (`docs/3d-research/spatial-frame-spec.md`) and M1 milestone boundary,
 * `@senkiro/rail-3d-pipeline` stays decoupled from `@senkiro/rail-3d-core` during M1 and
 * accepts any conforming {@link SpatialCoordinateTransformer} via dependency injection.
 * In M2 (after `W1-S1` merges), `@senkiro/rail-3d-core`'s official double-precision Zone IX
 * transformer plugs directly into this interface without changing parser call sites.
 */

export type HeightKind = 'ellipsoidal_h' | 'orthometric_tp' | 'unknown';

export type GeoidModelId = 'GSIGEO2011' | 'JPGEO2024';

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
export interface Zone9Point {
  readonly eastM: number;
  readonly northM: number;
}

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
 * Injectable double-precision spatial coordinate transformer interface.
 * `@senkiro/rail-3d-core` (W1-S1) will provide the authoritative implementation in M2.
 */
export interface SpatialCoordinateTransformer {
  readonly frameId: string;
  readonly transformVersion: string;
  readonly geoidModel: GeoidModelId;
  ecefToGeodetic(ecef: EcefPoint): GeodeticPoint;
  ellipsoidalToOrthometric(point: GeodeticPoint): GeodeticPoint;
  geodeticToZone9(lonDeg: number, latDeg: number): Zone9Point;
  geodeticToCorridorLocal(point: GeodeticPoint): CorridorLocalPoint;
  ecefToCorridorLocal(ecef: EcefPoint): CorridorLocalPoint;
}

export interface DecoupledReferenceTransformerOptions {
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

const GRS80_A = 6378137.0;
const GRS80_INV_F = 298.257222101;
const GRS80_F = 1.0 / GRS80_INV_F;
const GRS80_E2 = 2.0 * GRS80_F - GRS80_F * GRS80_F;
const DEG_TO_RAD = Math.PI / 180.0;
const RAD_TO_DEG = 180.0 / Math.PI;

/** Zone IX origin: 36°00'N, 139°50'E, k0 = 0.9999 */
const ZONE9_ORIGIN_LAT_DEG = 36.0;
const ZONE9_ORIGIN_LON_DEG = 139.0 + 50.0 / 60.0;
const ZONE9_K0 = 0.9999;

/** Default corridor origin (`spatial-frame-spec.md` §2.1). */
export const CORRIDOR_ORIGIN_LON_DEG = 139.7005;
export const CORRIDOR_ORIGIN_LAT_DEG = 35.695;

/**
 * Pure Float64 GRS80 ECEF -> Geodetic (Bowring / iterative exact method to < 1e-12 rad).
 */
export function ecefToGrs80Geodetic(ecef: EcefPoint): GeodeticPoint {
  const { x, y, z } = ecef;
  const p = Math.hypot(x, y);
  const lonRad = Math.atan2(y, x);

  if (p < 1e-12) {
    const latDeg = z >= 0 ? 90.0 : -90.0;
    const b = GRS80_A * (1.0 - GRS80_F);
    return {
      lonDeg: 0,
      latDeg,
      heightM: Math.abs(z) - b,
      heightKind: 'ellipsoidal_h',
      geoidModelApplied: null,
    };
  }

  let latRad = Math.atan2(z, p * (1.0 - GRS80_E2));
  let sinLat = 0;
  let n = GRS80_A;
  for (let i = 0; i < 8; i += 1) {
    sinLat = Math.sin(latRad);
    n = GRS80_A / Math.sqrt(1.0 - GRS80_E2 * sinLat * sinLat);
    const nextLat = Math.atan2(z + GRS80_E2 * n * sinLat, p);
    if (Math.abs(nextLat - latRad) < 1e-13) {
      latRad = nextLat;
      break;
    }
    latRad = nextLat;
  }

  sinLat = Math.sin(latRad);
  const cosLat = Math.cos(latRad);
  n = GRS80_A / Math.sqrt(1.0 - GRS80_E2 * sinLat * sinLat);
  const heightM = Math.abs(cosLat) > 1e-10 ? p / cosLat - n : z / sinLat - n * (1.0 - GRS80_E2);

  return {
    lonDeg: lonRad * RAD_TO_DEG,
    latDeg: latRad * RAD_TO_DEG,
    heightM,
    heightKind: 'ellipsoidal_h',
    geoidModelApplied: null,
  };
}

/**
 * Pure Float64 GRS80 Geodetic -> ECEF helper (useful for fixtures and round-trip checks).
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
 * Computes meridian arc length from equator to latitude phi (radians) on GRS80.
 */
function meridianArcLength(phi: number): number {
  const e2 = GRS80_E2;
  const e4 = e2 * e2;
  const e6 = e4 * e2;
  const e8 = e4 * e4;
  const a0 = 1 - e2 / 4 - (3 * e4) / 64 - (5 * e6) / 256 - (175 * e8) / 16384;
  const a2 = (3 / 8) * (e2 + e4 / 4 + (15 * e6) / 128 - (455 * e8) / 4096);
  const a4 = (15 / 256) * (e4 + (3 * e6) / 4 - (77 * e8) / 128);
  const a6 = (35 / 3072) * (e6 - (41 * e8) / 32);
  const a8 = (315 / 131072) * e8;
  return (
    GRS80_A *
    (a0 * phi -
      a2 * Math.sin(2 * phi) +
      a4 * Math.sin(4 * phi) -
      a6 * Math.sin(6 * phi) +
      a8 * Math.sin(8 * phi))
  );
}

/**
 * Double-precision Transverse Mercator forward projection for Japan Plane Rectangular CS IX.
 * Accurate to sub-millimeter within the Tokyo corridor; replaced by `@senkiro/rail-3d-core`
 * Krüger-Karney 5th-order engine in M2.
 */
function projectGeodeticToZone9(lonDeg: number, latDeg: number): Zone9Point {
  const phi = latDeg * DEG_TO_RAD;
  const lam = (lonDeg - ZONE9_ORIGIN_LON_DEG) * DEG_TO_RAD;
  const sinPhi = Math.sin(phi);
  const cosPhi = Math.cos(phi);
  const tanPhi = Math.tan(phi);
  const t2 = tanPhi * tanPhi;
  const ePrime2 = GRS80_E2 / (1.0 - GRS80_E2);
  const eta2 = ePrime2 * cosPhi * cosPhi;
  const n = GRS80_A / Math.sqrt(1.0 - GRS80_E2 * sinPhi * sinPhi);
  const a = lam * cosPhi;
  const a2 = a * a;
  const a3 = a2 * a;
  const a4 = a2 * a2;
  const a5 = a4 * a;
  const a6 = a4 * a2;

  const m = meridianArcLength(phi);
  const m0 = meridianArcLength(ZONE9_ORIGIN_LAT_DEG * DEG_TO_RAD);

  const eastM =
    ZONE9_K0 *
    n *
    (a +
      ((1 - t2 + eta2) * a3) / 6 +
      ((5 - 18 * t2 + t2 * t2 + 14 * eta2 - 58 * t2 * eta2) * a5) / 120);

  const northM =
    ZONE9_K0 *
    (m -
      m0 +
      n *
        tanPhi *
        (a2 / 2 +
          ((5 - t2 + 9 * eta2 + 4 * eta2 * eta2) * a4) / 24 +
          ((61 - 58 * t2 + t2 * t2 + 600 * eta2 - 330 * ePrime2) * a6) / 720));

  return { eastM, northM };
}

/**
 * Creates a decoupled M1 reference coordinate transformer implementing
 * {@link SpatialCoordinateTransformer} with strict `H = h - N` anti-double-deduction guards.
 */
export function createDecoupledReferenceTransformer(
  options: DecoupledReferenceTransformerOptions = {},
): SpatialCoordinateTransformer {
  const frameId = options.frameId ?? 'tokyo-corridor-ix-tp-2024';
  const transformVersion = options.transformVersion ?? 'm1-decoupled-ref-1.0.0';
  const geoidModel: GeoidModelId = options.geoidModel ?? 'GSIGEO2011';
  const originLonDeg = options.originLonDeg ?? CORRIDOR_ORIGIN_LON_DEG;
  const originLatDeg = options.originLatDeg ?? CORRIDOR_ORIGIN_LAT_DEG;
  const fixedUndulation =
    typeof options.geoidUndulationM === 'number' ? options.geoidUndulationM : 36.7;
  const geoidFn: (lonDeg: number, latDeg: number) => number =
    typeof options.geoidUndulationM === 'function'
      ? options.geoidUndulationM
      : () => fixedUndulation;

  const originZone9 = projectGeodeticToZone9(originLonDeg, originLatDeg);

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
    const nextHeight =
      point.heightM === null ? null : point.heightM - geoidFn(point.lonDeg, point.latDeg);
    return {
      lonDeg: point.lonDeg,
      latDeg: point.latDeg,
      heightM: nextHeight,
      heightKind: 'orthometric_tp',
      geoidModelApplied: geoidModel,
    };
  };

  const geodeticToZone9 = (lonDeg: number, latDeg: number): Zone9Point =>
    projectGeodeticToZone9(lonDeg, latDeg);

  const geodeticToCorridorLocal = (point: GeodeticPoint): CorridorLocalPoint => {
    const tpPoint = point.heightKind === 'ellipsoidal_h' ? ellipsoidalToOrthometric(point) : point;
    const z9 = projectGeodeticToZone9(tpPoint.lonDeg, tpPoint.latDeg);
    return {
      xEastM: z9.eastM - originZone9.eastM,
      yTpM: tpPoint.heightM,
      zSouthM: -(z9.northM - originZone9.northM),
    };
  };

  const ecefToCorridorLocal = (ecef: EcefPoint): CorridorLocalPoint => {
    const geo = ecefToGrs80Geodetic(ecef);
    const ortho = ellipsoidalToOrthometric(geo);
    return geodeticToCorridorLocal(ortho);
  };

  return {
    frameId,
    transformVersion,
    geoidModel,
    ecefToGeodetic: ecefToGrs80Geodetic,
    ellipsoidalToOrthometric,
    geodeticToZone9,
    geodeticToCorridorLocal,
    ecefToCorridorLocal,
  };
}
