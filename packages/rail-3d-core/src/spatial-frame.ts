import type {
  GeoidModel,
  LocalMetricPosition,
  SpatialFrameSpec,
  TaggedHeight,
  Zone9Position,
} from '@senkiro/contracts';

export interface GeographicPosition {
  readonly lon: number;
  readonly lat: number;
}

export interface EcefPosition {
  readonly xM: number;
  readonly yM: number;
  readonly zM: number;
}

export type GeoidSampler = (position: GeographicPosition, model: GeoidModel) => number;

const RAD = Math.PI / 180;
const LON0 = 139 + 50 / 60;
const A = 6378137;
const F = 1 / 298.257222101;
const E2 = F * (2 - F);
const E = Math.sqrt(E2);
const n = F / (2 - F);
const n2 = n ** 2;
const n3 = n ** 3;
const n4 = n ** 4;
const n5 = n ** 5;
const scale = (0.9999 * A * (1 + n2 / 4 + n4 / 64)) / (1 + n);

// GSI Plane Rectangular CS forward/inverse formulae, truncated after n^5.
const alpha = [
  n / 2 - (2 * n2) / 3 + (5 * n3) / 16 + (41 * n4) / 180 - (127 * n5) / 288,
  (13 * n2) / 48 - (3 * n3) / 5 + (557 * n4) / 1440 + (281 * n5) / 630,
  (61 * n3) / 240 - (103 * n4) / 140 + (15061 * n5) / 26880,
  (49561 * n4) / 161280 - (179 * n5) / 168,
  (34729 * n5) / 80640,
] as const;

const beta = [
  n / 2 - (2 * n2) / 3 + (37 * n3) / 96 - n4 / 360 - (81 * n5) / 512,
  n2 / 48 + n3 / 15 - (437 * n4) / 1440 + (46 * n5) / 105,
  (17 * n3) / 480 - (37 * n4) / 840 - (209 * n5) / 4480,
  (4397 * n4) / 161280 - (11 * n5) / 504,
  (4583 * n5) / 161280,
] as const;

function krugerSeries(xi: number, eta: number, coefficients: readonly number[], sign: 1 | -1) {
  let north = xi;
  let east = eta;
  for (const [index, coefficient] of coefficients.entries()) {
    const order = 2 * (index + 1);
    north += sign * coefficient * Math.sin(order * xi) * Math.cosh(order * eta);
    east += sign * coefficient * Math.cos(order * xi) * Math.sinh(order * eta);
  }
  return { north, east };
}

function conformalQ(phi: number): number {
  return Math.asinh(Math.tan(phi)) - E * Math.atanh(E * Math.sin(phi));
}

const originNorth = krugerSeries(Math.atan(Math.sinh(conformalQ(36 * RAD))), 0, alpha, 1).north;

export function wgs84ToZone9({ lon, lat }: GeographicPosition): Zone9Position {
  if (
    !Number.isFinite(lon) ||
    Math.abs(lon - LON0) >= 90 ||
    !Number.isFinite(lat) ||
    Math.abs(lat) >= 90
  ) {
    throw new RangeError('Position is outside the Zone IX projection domain');
  }
  const deltaLon = (lon - LON0) * RAD;
  const t = Math.sinh(conformalQ(lat * RAD));
  const xi = Math.atan2(t, Math.cos(deltaLon));
  const eta = Math.asinh(Math.sin(deltaLon) / Math.hypot(t, Math.cos(deltaLon)));
  const { north, east } = krugerSeries(xi, eta, alpha, 1);
  return { eastM: scale * east, northM: scale * (north - originNorth) };
}

export function zone9ToWgs84({ eastM, northM }: Zone9Position): GeographicPosition {
  if (!Number.isFinite(eastM) || !Number.isFinite(northM)) {
    throw new RangeError('Invalid Zone IX position');
  }
  const { north: xi, east: eta } = krugerSeries(
    northM / scale + originNorth,
    eastM / scale,
    beta,
    -1,
  );
  const q = Math.asinh(Math.sin(xi) / Math.hypot(Math.sinh(eta), Math.cos(xi)));
  let geographicQ = q;
  for (let i = 0; i < 7; i++) {
    geographicQ = q + E * Math.atanh(E * Math.tanh(geographicQ));
  }
  return {
    lon: LON0 + Math.atan2(Math.sinh(eta), Math.cos(xi)) / RAD,
    lat: Math.atan(Math.sinh(geographicQ)) / RAD,
  };
}

/** GRS80 ECEF after applying the tile transforms in Float64. */
export function ecefToGeodetic({ xM, yM, zM }: EcefPosition): GeographicPosition & TaggedHeight {
  const p = Math.hypot(xM, yM);
  if (!Number.isFinite(p) || !Number.isFinite(zM) || (p === 0 && zM === 0)) {
    throw new RangeError('Invalid ECEF position');
  }
  let phi = Math.atan2(zM, p * (1 - E2));
  for (let i = 0; i < 8; i++) {
    const sinPhi = Math.sin(phi);
    const normal = A / Math.sqrt(1 - E2 * sinPhi ** 2);
    phi = Math.atan2(zM + E2 * normal * sinPhi, p);
  }
  const sinPhi = Math.sin(phi);
  return {
    lon: Math.atan2(yM, xM) / RAD,
    lat: phi / RAD,
    heightM: p * Math.cos(phi) + zM * sinPhi - A * Math.sqrt(1 - E2 * sinPhi ** 2),
    heightKind: 'ellipsoidal_h',
    geoidModelApplied: null,
  };
}

export function ellipsoidalToOrthometric(
  height: TaggedHeight,
  geoidUndulationM: number,
  model: GeoidModel = 'GSIGEO2011',
): Extract<TaggedHeight, { heightKind: 'orthometric_tp' }> {
  if (height.heightKind !== 'ellipsoidal_h' || height.geoidModelApplied !== null) {
    throw new RangeError('Geoid subtraction requires an unconverted ellipsoidal height');
  }
  const heightM = height.heightM - geoidUndulationM;
  if (!Number.isFinite(heightM)) {
    throw new RangeError('Invalid height or geoid undulation');
  }
  return { heightKind: 'orthometric_tp', geoidModelApplied: model, heightM };
}

export const TOKYO_CORRIDOR_FRAME: SpatialFrameSpec = Object.freeze({
  frameId: 'tokyo-corridor-ix-tp-2024',
  horizontalCRS: 'EPSG:6677',
  datum: 'JGD2011/JGD2024',
  verticalDatum: 'TP',
  geoidModel: 'GSIGEO2011',
  heightKind: 'orthometric_tp',
  geoidModelApplied: null,
  origin: Object.freeze(wgs84ToZone9({ lon: 139.7005, lat: 35.695 })),
  tileSizeM: 256,
  rebaseThresholdM: 8000,
});

export function zone9ToLocal(
  position: Zone9Position,
  height: TaggedHeight,
  frame: SpatialFrameSpec = TOKYO_CORRIDOR_FRAME,
): LocalMetricPosition {
  if (height.heightKind !== 'orthometric_tp' || !Number.isFinite(height.heightM)) {
    throw new RangeError('Local Y requires known TP orthometric height');
  }
  if (height.geoidModelApplied !== null && height.geoidModelApplied !== frame.geoidModel) {
    throw new RangeError('Height uses a different geoid model from the destination frame');
  }
  return {
    x: position.eastM - frame.origin.eastM,
    y: height.heightM,
    z: frame.origin.northM - position.northM,
  };
}

export function localToZone9(
  position: LocalMetricPosition,
  frame: SpatialFrameSpec = TOKYO_CORRIDOR_FRAME,
): Zone9Position {
  return { eastM: frame.origin.eastM + position.x, northM: frame.origin.northM - position.z };
}

export function wgs84ToLocal(
  position: GeographicPosition,
  height: TaggedHeight,
  geoid?: GeoidSampler,
  frame: SpatialFrameSpec = TOKYO_CORRIDOR_FRAME,
): LocalMetricPosition {
  const zone = wgs84ToZone9(position);
  if (height.heightKind === 'ellipsoidal_h') {
    if (!geoid) {
      throw new RangeError('Ellipsoidal height requires a geoid sample');
    }
    return zone9ToLocal(
      zone,
      ellipsoidalToOrthometric(height, geoid(position, frame.geoidModel), frame.geoidModel),
      frame,
    );
  }
  return zone9ToLocal(zone, height, frame);
}

export function localToWgs84(
  position: LocalMetricPosition,
  frame: SpatialFrameSpec = TOKYO_CORRIDOR_FRAME,
): GeographicPosition & { readonly heightKind: 'orthometric_tp'; readonly heightM: number } {
  return {
    ...zone9ToWgs84(localToZone9(position, frame)),
    heightKind: 'orthometric_tp',
    heightM: position.y,
  };
}

export interface TileIndex {
  readonly ix: number;
  readonly iz: number;
}

export function tileIndexAt(
  position: LocalMetricPosition,
  frame = TOKYO_CORRIDOR_FRAME,
): TileIndex {
  return {
    ix: Math.floor(position.x / frame.tileSizeM),
    iz: Math.floor(position.z / frame.tileSizeM),
  };
}

export function tileCenter(
  { ix, iz }: TileIndex,
  frame = TOKYO_CORRIDOR_FRAME,
): LocalMetricPosition {
  return { x: (ix + 0.5) * frame.tileSizeM, y: 0, z: (iz + 0.5) * frame.tileSizeM };
}

export function quantizeTilePosition(
  position: LocalMetricPosition,
  tile: TileIndex,
  frame = TOKYO_CORRIDOR_FRAME,
): LocalMetricPosition {
  const center = tileCenter(tile, frame);
  return {
    x: Math.fround(position.x - center.x),
    y: Math.fround(position.y),
    z: Math.fround(position.z - center.z),
  };
}

export function decodeTilePosition(
  vertex: LocalMetricPosition,
  tile: TileIndex,
  frame = TOKYO_CORRIDOR_FRAME,
): LocalMetricPosition {
  const center = tileCenter(tile, frame);
  return { x: center.x + vertex.x, y: vertex.y, z: center.z + vertex.z };
}

/** Compute once at a frame boundary. World coordinates and arc lengths are immutable. */
export function nextRenderOrigin(
  camera: LocalMetricPosition,
  current: LocalMetricPosition,
  frame = TOKYO_CORRIDOR_FRAME,
): LocalMetricPosition {
  if (
    Math.max(Math.abs(camera.x - current.x), Math.abs(camera.z - current.z)) <=
    frame.rebaseThresholdM
  ) {
    return current;
  }
  return {
    x: Math.round(camera.x / frame.tileSizeM) * frame.tileSizeM,
    y: current.y,
    z: Math.round(camera.z / frame.tileSizeM) * frame.tileSizeM,
  };
}
