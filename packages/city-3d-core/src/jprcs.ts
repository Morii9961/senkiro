/**
 * Japan Plane Rectangular Coordinate System (平面直角座標系), zones I–XIX, on JGD2011
 * (`EPSG:6669`–`EPSG:6687`). GRS80 transverse Mercator with the Krüger n-series to
 * fifth order, in the form the Geospatial Information Authority of Japan (GSI) publishes
 * (Kawase 2011, 国土地理院 測量計算サイト「平面直角座標への換算」).
 *
 * Conventions used across SENKIRO V3:
 * - `northing` is the GSI/EPSG first axis `X` (north), `easting` the second axis `Y` (east).
 *   Both are metres from the zone origin; there is no false easting or northing.
 * - Angles in the public API are decimal degrees.
 * - `gridConvergenceDeg` follows the GSI calculator sign: the clockwise angle from grid north
 *   to true north, positive west of the central meridian in the northern hemisphere.
 *
 * Nothing in this module knows about any particular city. Zone choice is the caller's,
 * normally from a `CityPackConfig.epsgZone`.
 */

const DEG = Math.PI / 180;

/** GRS80 semi-major axis in metres. */
export const GRS80_A = 6_378_137;
/** GRS80 flattening. */
export const GRS80_F = 1 / 298.257222101;
/** Scale factor on the central meridian, shared by all nineteen zones. */
export const JPRCS_SCALE_FACTOR = 0.9999;

export const JPRCS_ZONE_NUMBERS = [
  1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19,
] as const;
export type JprcsZoneNumber = (typeof JPRCS_ZONE_NUMBERS)[number];

export const JPRCS_EPSG_CODES = [
  6669, 6670, 6671, 6672, 6673, 6674, 6675, 6676, 6677, 6678, 6679, 6680, 6681, 6682, 6683, 6684,
  6685, 6686, 6687,
] as const;
export type JprcsEpsg = (typeof JPRCS_EPSG_CODES)[number];

export interface DegMin {
  readonly deg: number;
  readonly min: number;
}

export interface JprcsZone {
  readonly zone: JprcsZoneNumber;
  readonly roman: string;
  readonly epsg: JprcsEpsg;
  readonly originLat: DegMin;
  readonly originLon: DegMin;
  readonly originLatDeg: number;
  readonly originLonDeg: number;
}

/**
 * Zone origins as published in the MLIT notice (平成14年国土交通省告示第9号, 別表) and
 * mirrored by the EPSG registry for JGD2011 / Japan Plane Rectangular CS I–XIX.
 */
const ZONE_TABLE: readonly (readonly [JprcsZoneNumber, string, DegMin, DegMin])[] = [
  [1, 'I', { deg: 33, min: 0 }, { deg: 129, min: 30 }],
  [2, 'II', { deg: 33, min: 0 }, { deg: 131, min: 0 }],
  [3, 'III', { deg: 36, min: 0 }, { deg: 132, min: 10 }],
  [4, 'IV', { deg: 33, min: 0 }, { deg: 133, min: 30 }],
  [5, 'V', { deg: 36, min: 0 }, { deg: 134, min: 20 }],
  [6, 'VI', { deg: 36, min: 0 }, { deg: 136, min: 0 }],
  [7, 'VII', { deg: 36, min: 0 }, { deg: 137, min: 10 }],
  [8, 'VIII', { deg: 36, min: 0 }, { deg: 138, min: 30 }],
  [9, 'IX', { deg: 36, min: 0 }, { deg: 139, min: 50 }],
  [10, 'X', { deg: 40, min: 0 }, { deg: 140, min: 50 }],
  [11, 'XI', { deg: 44, min: 0 }, { deg: 140, min: 15 }],
  [12, 'XII', { deg: 44, min: 0 }, { deg: 142, min: 15 }],
  [13, 'XIII', { deg: 44, min: 0 }, { deg: 144, min: 15 }],
  [14, 'XIV', { deg: 26, min: 0 }, { deg: 142, min: 0 }],
  [15, 'XV', { deg: 26, min: 0 }, { deg: 127, min: 30 }],
  [16, 'XVI', { deg: 26, min: 0 }, { deg: 124, min: 0 }],
  [17, 'XVII', { deg: 26, min: 0 }, { deg: 131, min: 0 }],
  [18, 'XVIII', { deg: 20, min: 0 }, { deg: 136, min: 0 }],
  [19, 'XIX', { deg: 26, min: 0 }, { deg: 154, min: 0 }],
];

export const JPRCS_ZONES: readonly JprcsZone[] = ZONE_TABLE.map(
  ([zone, roman, originLat, originLon]) => ({
    zone,
    roman,
    epsg: (6668 + zone) as JprcsEpsg,
    originLat,
    originLon,
    originLatDeg: originLat.deg + originLat.min / 60,
    originLonDeg: originLon.deg + originLon.min / 60,
  }),
);

export class JprcsError extends Error {
  override readonly name = 'JprcsError';
}

export function isJprcsEpsg(value: unknown): value is JprcsEpsg {
  return typeof value === 'number' && (JPRCS_EPSG_CODES as readonly number[]).includes(value);
}

export function isJprcsZoneNumber(value: unknown): value is JprcsZoneNumber {
  return typeof value === 'number' && (JPRCS_ZONE_NUMBERS as readonly number[]).includes(value);
}

export function getJprcsZone(zone: JprcsZoneNumber): JprcsZone {
  const found = JPRCS_ZONES[zone - 1];
  if (!isJprcsZoneNumber(zone) || found === undefined) {
    throw new JprcsError(
      `Unknown Japan Plane Rectangular CS zone ${String(zone)} (expected 1–19).`,
    );
  }
  return found;
}

export function getJprcsZoneByEpsg(epsg: number): JprcsZone {
  if (!isJprcsEpsg(epsg)) {
    throw new JprcsError(
      `EPSG:${String(epsg)} is not a JGD2011 Japan Plane Rectangular CS zone (expected 6669–6687).`,
    );
  }
  return getJprcsZone((epsg - 6668) as JprcsZoneNumber);
}

/** Accepts a zone number (1–19) or its EPSG code (6669–6687). */
export type JprcsZoneRef = JprcsZoneNumber | JprcsEpsg | JprcsZone;

export function resolveJprcsZone(ref: JprcsZoneRef): JprcsZone {
  if (typeof ref === 'object') {
    return getJprcsZone(ref.zone);
  }
  return ref >= 6669 ? getJprcsZoneByEpsg(ref) : getJprcsZone(ref as JprcsZoneNumber);
}

// --- Krüger series constants (GRS80) ---------------------------------------------------------

const N = GRS80_F / (2 - GRS80_F);
const N2 = N * N;
const N3 = N2 * N;
const N4 = N3 * N;
const N5 = N4 * N;
const N6 = N5 * N;
/** First eccentricity, identical to GSI's 2√n / (1 + n). */
const E = (2 * Math.sqrt(N)) / (1 + N);
/** Rectifying radius Ā = a / (1 + n) · (1 + n²/4 + n⁴/64 + n⁶/256). */
const A_BAR = (GRS80_A / (1 + N)) * (1 + N2 / 4 + N4 / 64 + N6 / 256);
const K0_A_BAR = JPRCS_SCALE_FACTOR * A_BAR;
const SCALE_RATIO_CONST = (1 - N) / (1 + N);

/** α₁…α₅ (forward). Index 0 unused so ALPHA[j] matches the published subscripts. */
const ALPHA = [
  0,
  N / 2 - (2 * N2) / 3 + (5 * N3) / 16 + (41 * N4) / 180 - (127 * N5) / 288,
  (13 * N2) / 48 - (3 * N3) / 5 + (557 * N4) / 1440 + (281 * N5) / 630,
  (61 * N3) / 240 - (103 * N4) / 140 + (15061 * N5) / 26880,
  (49561 * N4) / 161280 - (179 * N5) / 168,
  (34729 * N5) / 80640,
] as const;

/** β₁…β₅ (inverse). */
const BETA = [
  0,
  N / 2 - (2 * N2) / 3 + (37 * N3) / 96 - N4 / 360 - (81 * N5) / 512,
  N2 / 48 + N3 / 15 - (437 * N4) / 1440 + (46 * N5) / 105,
  (17 * N3) / 480 - (37 * N4) / 840 - (209 * N5) / 4480,
  (4397 * N4) / 161280 - (11 * N5) / 504,
  (4583 * N5) / 161280,
] as const;

/** δ₁…δ₆ (conformal latitude χ → geodetic latitude φ). */
const DELTA = [
  0,
  2 * N - (2 * N2) / 3 - 2 * N3 + (116 * N4) / 45 + (26 * N5) / 45 - (2854 * N6) / 675,
  (7 * N2) / 3 - (8 * N3) / 5 - (227 * N4) / 45 + (2704 * N5) / 315 + (2323 * N6) / 945,
  (56 * N3) / 15 - (136 * N4) / 35 - (1262 * N5) / 105 + (73814 * N6) / 2835,
  (4279 * N4) / 630 - (332 * N5) / 35 - (399572 * N6) / 14175,
  (4174 * N5) / 315 - (144838 * N6) / 6237,
  (601676 * N6) / 22275,
] as const;

function coef(table: readonly number[], j: number): number {
  return table[j] ?? 0;
}

/** Largest |λ − λ₀| accepted, in degrees; far beyond any real use of a JPRCS zone. */
const MAX_DELTA_LON_DEG = 15;

/** ξ at the zone origin latitude (λ = λ₀), cached per zone. */
const xiOriginCache = new Map<JprcsZoneNumber, number>();

function conformalT(phi: number): number {
  const sinPhi = Math.sin(phi);
  return Math.sinh(Math.atanh(sinPhi) - E * Math.atanh(E * sinPhi));
}

function xiAtOrigin(zone: JprcsZone): number {
  const cached = xiOriginCache.get(zone.zone);
  if (cached !== undefined) {
    return cached;
  }
  const xiP = Math.atan(conformalT(zone.originLatDeg * DEG));
  let xi = xiP;
  for (let j = 1; j <= 5; j += 1) {
    xi += coef(ALPHA, j) * Math.sin(2 * j * xiP);
  }
  xiOriginCache.set(zone.zone, xi);
  return xi;
}

export interface JprcsPoint {
  /** Metres east of the zone origin (GSI / EPSG axis `Y`). */
  readonly easting: number;
  /** Metres north of the zone origin (GSI / EPSG axis `X`). */
  readonly northing: number;
}

export interface JprcsForward extends JprcsPoint {
  /** Point scale factor m (dimensionless). */
  readonly scaleFactor: number;
  /** GSI sign: clockwise angle from grid north to true north, in degrees. */
  readonly gridConvergenceDeg: number;
}

export interface LonLat {
  readonly lonDeg: number;
  readonly latDeg: number;
}

export interface JprcsInverse extends LonLat {
  readonly scaleFactor: number;
  readonly gridConvergenceDeg: number;
}

function assertFinite(label: string, value: number): void {
  if (!Number.isFinite(value)) {
    throw new JprcsError(`${label} must be a finite number, got ${String(value)}.`);
  }
}

function forwardCore(
  zone: JprcsZone,
  lonDeg: number,
  latDeg: number,
  withDiagnostics: boolean,
): JprcsForward {
  assertFinite('longitude', lonDeg);
  assertFinite('latitude', latDeg);
  if (latDeg <= -90 || latDeg >= 90) {
    throw new JprcsError(`Latitude ${latDeg}° is outside the open interval (−90°, 90°).`);
  }
  const dLonDeg = lonDeg - zone.originLonDeg;
  if (Math.abs(dLonDeg) > MAX_DELTA_LON_DEG) {
    throw new JprcsError(
      `Longitude ${lonDeg}° is ${dLonDeg.toFixed(3)}° from the central meridian of zone ${zone.roman} (EPSG:${zone.epsg}); refusing to project so far outside the zone.`,
    );
  }
  const phi = latDeg * DEG;
  const lambda = dLonDeg * DEG;
  const t = conformalT(phi);
  const tBar = Math.sqrt(1 + t * t);
  const cosLambda = Math.cos(lambda);
  const xiP = Math.atan2(t, cosLambda);
  const etaP = Math.atanh(Math.sin(lambda) / tBar);

  let xi = xiP;
  let eta = etaP;
  let sigma = 1;
  let tau = 0;
  for (let j = 1; j <= 5; j += 1) {
    const a = coef(ALPHA, j);
    const k = 2 * j;
    const sinXi = Math.sin(k * xiP);
    const cosXi = Math.cos(k * xiP);
    const coshEta = Math.cosh(k * etaP);
    const sinhEta = Math.sinh(k * etaP);
    xi += a * sinXi * coshEta;
    eta += a * cosXi * sinhEta;
    if (withDiagnostics) {
      sigma += k * a * cosXi * coshEta;
      tau += k * a * sinXi * sinhEta;
    }
  }

  const northing = K0_A_BAR * (xi - xiAtOrigin(zone));
  const easting = K0_A_BAR * eta;
  if (!withDiagnostics) {
    return { easting, northing, scaleFactor: Number.NaN, gridConvergenceDeg: Number.NaN };
  }
  const tanLambda = Math.tan(lambda);
  const gamma = Math.atan2(tau * tBar + sigma * t * tanLambda, sigma * tBar - tau * t * tanLambda);
  const tanPhiRatio = SCALE_RATIO_CONST * Math.tan(phi);
  const scaleFactor =
    ((JPRCS_SCALE_FACTOR * A_BAR) / GRS80_A) *
    Math.sqrt(
      ((1 + tanPhiRatio * tanPhiRatio) * (sigma * sigma + tau * tau)) /
        (t * t + cosLambda * cosLambda),
    );
  return { easting, northing, scaleFactor, gridConvergenceDeg: -gamma / DEG };
}

/** Geodetic longitude/latitude (JGD2011, degrees) → plane rectangular metres. */
export function projectToJprcs(
  zoneRef: JprcsZoneRef,
  lonDeg: number,
  latDeg: number,
): JprcsForward {
  return forwardCore(resolveJprcsZone(zoneRef), lonDeg, latDeg, true);
}

/** Plane rectangular metres → geodetic longitude/latitude (JGD2011, degrees). */
export function unprojectFromJprcs(
  zoneRef: JprcsZoneRef,
  easting: number,
  northing: number,
): JprcsInverse {
  const zone = resolveJprcsZone(zoneRef);
  const { lonDeg, latDeg } = inverseCore(zone, easting, northing);
  const diag = forwardCore(zone, lonDeg, latDeg, true);
  return {
    lonDeg,
    latDeg,
    scaleFactor: diag.scaleFactor,
    gridConvergenceDeg: diag.gridConvergenceDeg,
  };
}

function inverseCore(zone: JprcsZone, easting: number, northing: number): LonLat {
  assertFinite('easting', easting);
  assertFinite('northing', northing);
  const xi = northing / K0_A_BAR + xiAtOrigin(zone);
  const eta = easting / K0_A_BAR;
  let xiP = xi;
  let etaP = eta;
  for (let j = 1; j <= 5; j += 1) {
    const b = coef(BETA, j);
    const k = 2 * j;
    xiP -= b * Math.sin(k * xi) * Math.cosh(k * eta);
    etaP -= b * Math.cos(k * xi) * Math.sinh(k * eta);
  }
  const chi = Math.asin(Math.sin(xiP) / Math.cosh(etaP));
  let phi = chi;
  for (let j = 1; j <= 6; j += 1) {
    phi += coef(DELTA, j) * Math.sin(2 * j * chi);
  }
  const lambda = Math.atan2(Math.sinh(etaP), Math.cos(xiP));
  const lonDeg = zone.originLonDeg + lambda / DEG;
  const latDeg = phi / DEG;
  if (Math.abs(lonDeg - zone.originLonDeg) > MAX_DELTA_LON_DEG) {
    throw new JprcsError(
      `Plane coordinates (E ${easting}, N ${northing}) fall too far outside zone ${zone.roman} (EPSG:${zone.epsg}).`,
    );
  }
  return { lonDeg, latDeg };
}

/**
 * Batch forward projection for compilers: `lonLat` holds interleaved [lon, lat, …] in degrees;
 * `out` receives interleaved [easting, northing, …]. Returns `out`.
 */
export function projectLonLatArray(
  zoneRef: JprcsZoneRef,
  lonLat: ArrayLike<number>,
  out: Float64Array = new Float64Array(lonLat.length),
): Float64Array {
  if (lonLat.length % 2 !== 0) {
    throw new JprcsError('lonLat must contain an even number of values (interleaved lon, lat).');
  }
  if (out.length < lonLat.length) {
    throw new JprcsError('Output array is shorter than the input.');
  }
  const zone = resolveJprcsZone(zoneRef);
  for (let i = 0; i < lonLat.length; i += 2) {
    const p = forwardCore(zone, lonLat[i] as number, lonLat[i + 1] as number, false);
    out[i] = p.easting;
    out[i + 1] = p.northing;
  }
  return out;
}

/** Batch inverse: interleaved [easting, northing, …] → interleaved [lon, lat, …] degrees. */
export function unprojectJprcsArray(
  zoneRef: JprcsZoneRef,
  eastNorth: ArrayLike<number>,
  out: Float64Array = new Float64Array(eastNorth.length),
): Float64Array {
  if (eastNorth.length % 2 !== 0) {
    throw new JprcsError('eastNorth must contain an even number of values (interleaved E, N).');
  }
  if (out.length < eastNorth.length) {
    throw new JprcsError('Output array is shorter than the input.');
  }
  const zone = resolveJprcsZone(zoneRef);
  for (let i = 0; i < eastNorth.length; i += 2) {
    const p = inverseCore(zone, eastNorth[i] as number, eastNorth[i + 1] as number);
    out[i] = p.lonDeg;
    out[i + 1] = p.latDeg;
  }
  return out;
}

/**
 * Zone-mismatch guard. JPRCS zones are assigned per prefecture, so the zone cannot be derived
 * from coordinates alone, but a correctly chosen zone keeps populated areas well inside a few
 * hundred kilometres of its origin. A pack declared in a neighbouring prefecture's zone typically
 * lands hundreds of kilometres east–west of that origin and is rejected here.
 */
export function assertPlausibleZone(
  zoneRef: JprcsZoneRef,
  lonDeg: number,
  latDeg: number,
  maxEastingM = 300_000,
  maxNorthingM = 1_000_000,
): JprcsForward {
  const zone = resolveJprcsZone(zoneRef);
  const p = forwardCore(zone, lonDeg, latDeg, true);
  if (Math.abs(p.easting) > maxEastingM || Math.abs(p.northing) > maxNorthingM) {
    throw new JprcsError(
      `(${lonDeg}, ${latDeg}) projects to E ${p.easting.toFixed(1)} m, N ${p.northing.toFixed(1)} m in zone ${zone.roman} (EPSG:${zone.epsg}); this zone is implausible for the location.`,
    );
  }
  return p;
}
