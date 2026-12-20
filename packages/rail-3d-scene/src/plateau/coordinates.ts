import type {
  GeoidModel,
  LocalMetricPosition,
  SpatialFrameSpec,
  TaggedHeight,
  Zone9Position,
} from '@senkiro/contracts';
import {
  type EcefPosition,
  ecefToGeodetic,
  ellipsoidalToOrthometric,
  type GeographicPosition,
  type GeoidSampler,
  localToZone9,
  nextRenderOrigin,
  TOKYO_CORRIDOR_FRAME,
  wgs84ToZone9,
  zone9ToLocal,
  zone9ToWgs84,
} from '@senkiro/rail-3d-core';
import * as THREE from 'three';

const DEG_TO_RAD = Math.PI / 180;
const GRS80_A = 6378137.0;
const GRS80_F = 1 / 298.257222101;
const GRS80_E2 = GRS80_F * (2 - GRS80_F);

/**
 * Reference GSIGEO2011 geoid undulation at Shinjuku (`35.6950°N, 139.7005°E`).
 * Empirically matches PLATEAU 2025 ellipsoidal height minus GSI DEM5A TP orthometric height (~+36.7 m).
 * Callers with an official GSIGEO2011 / JPGEO2024 grid file can inject a custom `GeoidSampler`.
 */
export const TOKYO_CORE_REFERENCE_GEOID_N_M = 36.71;

const REF_LAT_DEG = 35.695;
const REF_LON_DEG = 139.7005;

export class GeoidDoubleSubtractionError extends RangeError {
  readonly inputHeightKind: TaggedHeight['heightKind'];
  readonly existingGeoidModel: GeoidModel | null;

  constructor(height: TaggedHeight, message?: string) {
    super(
      message ??
        `Forbidden geoid subtraction on heightKind="${height.heightKind}" (geoidModelApplied=${String(height.geoidModelApplied)}). Only unconverted ellipsoidal_h may subtract N once; GSI DEM TP heights must never subtract N.`,
    );
    this.name = 'GeoidDoubleSubtractionError';
    this.inputHeightKind = height.heightKind;
    this.existingGeoidModel = height.geoidModelApplied;
  }
}

/**
 * Smooth Tokyo Core 7-ward geoid undulation approximation (meters, `h - H = N`).
 * Represents the gentle east/south geoid slope across central Tokyo (~36.65..36.74 m)
 * and keeps GSIGEO2011 vs JPGEO2024 explicit.
 */
export function sampleTokyoCoreGeoidUndulationM(
  position: GeographicPosition,
  model: GeoidModel = 'GSIGEO2011',
): number {
  if (!Number.isFinite(position.lon) || !Number.isFinite(position.lat)) {
    throw new RangeError('Invalid geographic coordinates for geoid sampling');
  }
  const dLat = position.lat - REF_LAT_DEG;
  const dLon = position.lon - REF_LON_DEG;
  // Smooth local planar gradient over central Tokyo (~10 km radius)
  const baseN = TOKYO_CORE_REFERENCE_GEOID_N_M + dLat * 0.42 - dLon * 0.35;
  // JGD2024 / JPGEO2024 differs from GSIGEO2011 in central Tokyo at centimeter scale (~+0.02 m)
  return model === 'JPGEO2024' ? baseN + 0.02 : baseN;
}

/**
 * Creates a tagged ellipsoidal height record (`heightKind: 'ellipsoidal_h'`) for raw PLATEAU 3D Tiles values.
 */
export function tagPlateauEllipsoidalHeight(
  heightM: number,
): Extract<TaggedHeight, { heightKind: 'ellipsoidal_h' }> {
  if (!Number.isFinite(heightM)) {
    throw new RangeError('Ellipsoidal height must be finite');
  }
  return {
    heightKind: 'ellipsoidal_h',
    heightM,
    geoidModelApplied: null,
  };
}

/**
 * Creates a tagged TP orthometric height record for GSI DEM values (`geoidModelApplied: null`).
 * Passing this value to `convertPlateauEllipsoidalHeightToTp` ALWAYS throws `GeoidDoubleSubtractionError`.
 */
export function tagGsiDemOrthometricHeight(
  heightM: number,
): Extract<TaggedHeight, { heightKind: 'orthometric_tp' }> {
  if (!Number.isFinite(heightM)) {
    throw new RangeError('Orthometric TP height must be finite');
  }
  return {
    heightKind: 'orthometric_tp',
    heightM,
    geoidModelApplied: null,
  };
}

/**
 * Single-subtraction geoid guard (`H = h - N`).
 * Strictly accepts unconverted `ellipsoidal_h` and flips tag to `orthometric_tp`.
 * Throws `GeoidDoubleSubtractionError` if called twice or if passed a GSI DEM TP height.
 */
export function convertPlateauEllipsoidalHeightToTp(
  height: TaggedHeight,
  position: GeographicPosition,
  geoidSampler: GeoidSampler = sampleTokyoCoreGeoidUndulationM,
  model: GeoidModel = TOKYO_CORRIDOR_FRAME.geoidModel,
): Extract<TaggedHeight, { heightKind: 'orthometric_tp' }> {
  if (height.heightKind !== 'ellipsoidal_h' || height.geoidModelApplied !== null) {
    throw new GeoidDoubleSubtractionError(height);
  }
  const undulationM = geoidSampler(position, model);
  return ellipsoidalToOrthometric(height, undulationM, model);
}

/**
 * Forward GRS80 geodetic `(lon, lat, h_ellipsoid)` -> ECEF `(xM, yM, zM)` in Float64.
 * Exact inverse of `@senkiro/rail-3d-core`'s `ecefToGeodetic`.
 */
export function geodeticToEcef(
  position: GeographicPosition,
  heightEllipsoidalM: number,
): EcefPosition {
  if (
    !Number.isFinite(position.lon) ||
    !Number.isFinite(position.lat) ||
    !Number.isFinite(heightEllipsoidalM)
  ) {
    throw new RangeError('Invalid geodetic input for ECEF conversion');
  }
  const latRad = position.lat * DEG_TO_RAD;
  const lonRad = position.lon * DEG_TO_RAD;
  const sinLat = Math.sin(latRad);
  const cosLat = Math.cos(latRad);
  const sinLon = Math.sin(lonRad);
  const cosLon = Math.cos(lonRad);
  const primeVerticalN = GRS80_A / Math.sqrt(1 - GRS80_E2 * sinLat * sinLat);
  const horizontal = (primeVerticalN + heightEllipsoidalM) * cosLat;
  return {
    xM: horizontal * cosLon,
    yM: horizontal * sinLon,
    zM: (primeVerticalN * (1 - GRS80_E2) + heightEllipsoidalM) * sinLat,
  };
}

export interface FloatingOriginState {
  readonly renderOrigin: LocalMetricPosition;
}

export const ZERO_RENDER_ORIGIN: LocalMetricPosition = Object.freeze({ x: 0, y: 0, z: 0 });

/**
 * Double-precision `EPSG:6677` Zone IX + TP orthometric height -> floating-origin local metric coordinates.
 * Performs subtraction in IEEE-754 Float64 before any GPU Float32 upload to eliminate jitter.
 */
export function zone9ToFloatingLocal(
  position: Zone9Position,
  height: TaggedHeight,
  renderOrigin: LocalMetricPosition = ZERO_RENDER_ORIGIN,
  frame: SpatialFrameSpec = TOKYO_CORRIDOR_FRAME,
): LocalMetricPosition {
  const corridorLocal = zone9ToLocal(position, height, frame);
  return {
    x: corridorLocal.x - renderOrigin.x,
    y: corridorLocal.y - renderOrigin.y,
    z: corridorLocal.z - renderOrigin.z,
  };
}

/**
 * Inverse of `zone9ToFloatingLocal` in Float64.
 */
export function floatingLocalToZone9(
  local: LocalMetricPosition,
  renderOrigin: LocalMetricPosition = ZERO_RENDER_ORIGIN,
  frame: SpatialFrameSpec = TOKYO_CORRIDOR_FRAME,
): { readonly zone9: Zone9Position; readonly heightTpM: number } {
  const corridorLocal: LocalMetricPosition = {
    x: local.x + renderOrigin.x,
    y: local.y + renderOrigin.y,
    z: local.z + renderOrigin.z,
  };
  return {
    zone9: localToZone9(corridorLocal, frame),
    heightTpM: corridorLocal.y,
  };
}

export interface EcefToFloatingResult {
  readonly geographic: GeographicPosition;
  readonly zone9: Zone9Position;
  readonly heightTp: Extract<TaggedHeight, { heightKind: 'orthometric_tp' }>;
  readonly corridorLocal: LocalMetricPosition;
  readonly floatingLocal: LocalMetricPosition;
}

/**
 * Full double-precision conversion chain for PLATEAU 3D Tiles ECEF points:
 * `ECEF (f64) -> GRS80 geodetic (lon, lat, h) -> Zone IX (EPSG:6677) + single N subtraction (H = h - N) -> floating local`.
 */
export function ecefToFloatingLocal(
  ecef: EcefPosition,
  options?: {
    readonly geoidSampler?: GeoidSampler;
    readonly frame?: SpatialFrameSpec;
    readonly renderOrigin?: LocalMetricPosition;
  },
): EcefToFloatingResult {
  const frame = options?.frame ?? TOKYO_CORRIDOR_FRAME;
  const geoidSampler = options?.geoidSampler ?? sampleTokyoCoreGeoidUndulationM;
  const renderOrigin = options?.renderOrigin ?? ZERO_RENDER_ORIGIN;

  const geodetic = ecefToGeodetic(ecef);
  const geographic: GeographicPosition = { lon: geodetic.lon, lat: geodetic.lat };
  const zone9 = wgs84ToZone9(geographic);
  const heightTp = convertPlateauEllipsoidalHeightToTp(
    geodetic,
    geographic,
    geoidSampler,
    frame.geoidModel,
  );
  const corridorLocal = zone9ToLocal(zone9, heightTp, frame);
  const floatingLocal: LocalMetricPosition = {
    x: corridorLocal.x - renderOrigin.x,
    y: corridorLocal.y - renderOrigin.y,
    z: corridorLocal.z - renderOrigin.z,
  };

  return {
    geographic,
    zone9,
    heightTp,
    corridorLocal,
    floatingLocal,
  };
}

/**
 * Computes the right-handed tangent basis `(east, up, south)` in ECEF at `(lon, lat)`.
 * Matches SENKIRO local metric axes: `+X = East`, `+Y = Up`, `+Z = South`.
 */
export function computeEcefLocalAxes(position: GeographicPosition): {
  readonly east: readonly [number, number, number];
  readonly up: readonly [number, number, number];
  readonly south: readonly [number, number, number];
} {
  const latRad = position.lat * DEG_TO_RAD;
  const lonRad = position.lon * DEG_TO_RAD;
  const sinLat = Math.sin(latRad);
  const cosLat = Math.cos(latRad);
  const sinLon = Math.sin(lonRad);
  const cosLon = Math.cos(lonRad);

  const east: readonly [number, number, number] = [-sinLon, cosLon, 0];
  const up: readonly [number, number, number] = [cosLat * cosLon, cosLat * sinLon, sinLat];
  // South = -North = [sinLat * cosLon, sinLat * sinLon, -cosLat]
  // Verify right-handedness: east x up = south
  const south: readonly [number, number, number] = [sinLat * cosLon, sinLat * sinLon, -cosLat];
  return { east, up, south };
}

/**
 * Computes a Float64-assembled `THREE.Matrix4` that maps ECEF coordinates into
 * SENKIRO `TOKYO_CORRIDOR_FRAME` floating-origin coordinates (`+X East, +Y Up TP, +Z South`)
 * with single geoid subtraction baked into the origin height `h_origin = N(origin)`.
 */
export function computeEcefToFloatingCorridorMatrix(options?: {
  readonly frame?: SpatialFrameSpec;
  readonly geoidSampler?: GeoidSampler;
  readonly renderOrigin?: LocalMetricPosition;
}): THREE.Matrix4 {
  const frame = options?.frame ?? TOKYO_CORRIDOR_FRAME;
  const geoidSampler = options?.geoidSampler ?? sampleTokyoCoreGeoidUndulationM;
  const renderOrigin = options?.renderOrigin ?? ZERO_RENDER_ORIGIN;

  const originGeo = zone9ToWgs84(frame.origin);
  const originEllipsoidalForTpZero = geoidSampler(originGeo, frame.geoidModel);
  const originEcef = geodeticToEcef(originGeo, originEllipsoidalForTpZero);
  const { east, up, south } = computeEcefLocalAxes(originGeo);

  // Translation in Float64: -(R * originEcef) - renderOrigin
  const tx =
    -(east[0] * originEcef.xM + east[1] * originEcef.yM + east[2] * originEcef.zM) - renderOrigin.x;
  const ty =
    -(up[0] * originEcef.xM + up[1] * originEcef.yM + up[2] * originEcef.zM) - renderOrigin.y;
  const tz =
    -(south[0] * originEcef.xM + south[1] * originEcef.yM + south[2] * originEcef.zM) -
    renderOrigin.z;

  const matrix = new THREE.Matrix4();
  matrix.set(
    east[0],
    east[1],
    east[2],
    tx,
    up[0],
    up[1],
    up[2],
    ty,
    south[0],
    south[1],
    south[2],
    tz,
    0,
    0,
    0,
    1,
  );
  return matrix;
}

/**
 * Computes a double-precision tile-local anchor offset relative to the global ECEF->Corridor matrix.
 * Corrects both Float32 precision loss from large RTC_CENTER vectors and Earth curvature sag across
 * the 7-ward (~10 km) Tokyo Core footprint so every tile aligns to `EPSG:6677` + TP orthometric height.
 */
export function computeTilePrecisionCorrectionOffset(
  tileAnchorEcef: EcefPosition,
  options?: {
    readonly frame?: SpatialFrameSpec;
    readonly geoidSampler?: GeoidSampler;
    readonly renderOrigin?: LocalMetricPosition;
  },
): {
  readonly exactFloatingLocal: LocalMetricPosition;
  readonly tangentApproxLocal: LocalMetricPosition;
  readonly deltaCorrectionM: LocalMetricPosition;
} {
  const frame = options?.frame ?? TOKYO_CORRIDOR_FRAME;
  const geoidSampler = options?.geoidSampler ?? sampleTokyoCoreGeoidUndulationM;
  const renderOrigin = options?.renderOrigin ?? ZERO_RENDER_ORIGIN;

  const exact = ecefToFloatingLocal(tileAnchorEcef, { frame, geoidSampler, renderOrigin });

  // Evaluate what the single-origin tangent plane gives in Float64 at this ECEF anchor
  const originGeo = zone9ToWgs84(frame.origin);
  const originN = geoidSampler(originGeo, frame.geoidModel);
  const originEcef = geodeticToEcef(originGeo, originN);
  const { east, up, south } = computeEcefLocalAxes(originGeo);
  const dx = tileAnchorEcef.xM - originEcef.xM;
  const dy = tileAnchorEcef.yM - originEcef.yM;
  const dz = tileAnchorEcef.zM - originEcef.zM;

  const tangentApproxLocal: LocalMetricPosition = {
    x: east[0] * dx + east[1] * dy + east[2] * dz - renderOrigin.x,
    y: up[0] * dx + up[1] * dy + up[2] * dz - renderOrigin.y,
    z: south[0] * dx + south[1] * dy + south[2] * dz - renderOrigin.z,
  };

  return {
    exactFloatingLocal: exact.floatingLocal,
    tangentApproxLocal,
    deltaCorrectionM: {
      x: exact.floatingLocal.x - tangentApproxLocal.x,
      y: exact.floatingLocal.y - tangentApproxLocal.y,
      z: exact.floatingLocal.z - tangentApproxLocal.z,
    },
  };
}

/**
 * Evaluates whether floating-origin rebase is required at frame boundary (`> 8000 m`).
 */
export function evaluateFloatingOriginRebase(
  cameraCorridorLocal: LocalMetricPosition,
  currentRenderOrigin: LocalMetricPosition,
  frame: SpatialFrameSpec = TOKYO_CORRIDOR_FRAME,
): { readonly rebased: boolean; readonly renderOrigin: LocalMetricPosition } {
  const next = nextRenderOrigin(cameraCorridorLocal, currentRenderOrigin, frame);
  const rebased =
    next.x !== currentRenderOrigin.x ||
    next.y !== currentRenderOrigin.y ||
    next.z !== currentRenderOrigin.z;
  return { rebased, renderOrigin: next };
}
