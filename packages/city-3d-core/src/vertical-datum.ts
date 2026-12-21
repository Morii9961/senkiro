/**
 * Vertical datum guard. SENKIRO V3 renders every height as orthometric height above Tokyo Peil
 * (`orthometric_tp`, 標高 T.P.), the datum used natively by PLATEAU CityGML and GSI DEM tiles.
 * Sources that carry GRS80 ellipsoidal height (`ellipsoidal_h`: GNSS, some 3D Tiles payloads)
 * are converted exactly once with H = h − N, where N is the geoid undulation supplied by a
 * caller-provided sampler (JPGEO2024, GSIGEO2011 or any regional grid). Converting a value that
 * is already orthometric throws instead of silently subtracting N a second time.
 */

export type VerticalDatum = 'orthometric_tp' | 'ellipsoidal_h';

export interface GeoidSampler {
  /** Model identifier recorded with every correction, e.g. `JPGEO2024`. */
  readonly modelId: string;
  /** Geoid undulation N in metres at a JGD2011 position. */
  undulationAt(lonDeg: number, latDeg: number): number;
}

export interface GeoidCorrection {
  readonly modelId: string;
  readonly undulationM: number;
  readonly lonDeg: number;
  readonly latDeg: number;
}

export interface OrthometricHeight {
  readonly datum: 'orthometric_tp';
  readonly valueM: number;
  /** `null` when the source was natively orthometric; otherwise the single correction applied. */
  readonly geoidCorrection: GeoidCorrection | null;
}

export interface EllipsoidalHeight {
  readonly datum: 'ellipsoidal_h';
  readonly valueM: number;
}

export type TaggedHeight = OrthometricHeight | EllipsoidalHeight;

export class VerticalDatumError extends Error {
  override readonly name: string = 'VerticalDatumError';
}

/** Thrown whenever a pipeline tries to subtract the geoid from a value that is already H. */
export class GeoidDoubleSubtractionError extends VerticalDatumError {
  override readonly name = 'GeoidDoubleSubtractionError';
}

/**
 * Global geoid undulations stay within roughly −107 m … +86 m (EGM2008). A sampler returning
 * anything outside ±120 m is broken (wrong units, nodata sentinel, swapped axes).
 */
export const MAX_ABS_GEOID_UNDULATION_M = 120;

function assertFinite(label: string, value: number): void {
  if (!Number.isFinite(value)) {
    throw new VerticalDatumError(`${label} must be finite, got ${String(value)}.`);
  }
}

function sampleUndulation(sampler: GeoidSampler, lonDeg: number, latDeg: number): number {
  const n = sampler.undulationAt(lonDeg, latDeg);
  if (!Number.isFinite(n) || Math.abs(n) > MAX_ABS_GEOID_UNDULATION_M) {
    throw new VerticalDatumError(
      `Geoid sampler ${sampler.modelId} returned N = ${String(n)} m at (${lonDeg}, ${latDeg}); expected a finite value within ±${MAX_ABS_GEOID_UNDULATION_M} m.`,
    );
  }
  return n;
}

export function orthometricHeight(valueM: number): OrthometricHeight {
  assertFinite('Orthometric height', valueM);
  return { datum: 'orthometric_tp', valueM, geoidCorrection: null };
}

export function ellipsoidalHeight(valueM: number): EllipsoidalHeight {
  assertFinite('Ellipsoidal height', valueM);
  return { datum: 'ellipsoidal_h', valueM };
}

/** H = h − N, applied once. Throws `GeoidDoubleSubtractionError` for an orthometric input. */
export function toOrthometricOnce(
  height: TaggedHeight,
  lonDeg: number,
  latDeg: number,
  sampler: GeoidSampler,
): OrthometricHeight {
  if (height.datum === 'orthometric_tp') {
    throw new GeoidDoubleSubtractionError(
      `Height ${height.valueM} m is already orthometric (T.P.)${
        height.geoidCorrection ? ` after ${height.geoidCorrection.modelId}` : ''
      }; refusing to subtract the geoid undulation again.`,
    );
  }
  const undulationM = sampleUndulation(sampler, lonDeg, latDeg);
  return {
    datum: 'orthometric_tp',
    valueM: height.valueM - undulationM,
    geoidCorrection: { modelId: sampler.modelId, undulationM, lonDeg, latDeg },
  };
}

/** h = H + N. Throws for an input that is already ellipsoidal. */
export function toEllipsoidal(
  height: TaggedHeight,
  lonDeg: number,
  latDeg: number,
  sampler: GeoidSampler,
): EllipsoidalHeight {
  if (height.datum === 'ellipsoidal_h') {
    throw new VerticalDatumError(
      `Height ${height.valueM} m is already ellipsoidal; refusing to add the geoid undulation again.`,
    );
  }
  return {
    datum: 'ellipsoidal_h',
    valueM: height.valueM + sampleUndulation(sampler, lonDeg, latDeg),
  };
}

/** Returns the metre value of an orthometric height and rejects ellipsoidal input loudly. */
export function requireOrthometricValue(height: TaggedHeight): number {
  if (height.datum !== 'orthometric_tp') {
    throw new VerticalDatumError(
      `Expected an orthometric (T.P.) height but received ellipsoidal h = ${height.valueM} m; convert it once with toOrthometricOnce().`,
    );
  }
  return height.valueM;
}

/**
 * Array-level guard for compilers: every dataset key may have its geoid subtracted exactly once.
 * The ledger records which keys were converted and with which model.
 */
export class GeoidSubtractionLedger {
  readonly #applied = new Map<string, string>();

  hasSubtracted(datasetKey: string): boolean {
    return this.#applied.has(datasetKey);
  }

  modelFor(datasetKey: string): string | null {
    return this.#applied.get(datasetKey) ?? null;
  }

  /**
   * Converts `heights` (ellipsoidal h, in place) to orthometric H using the interleaved
   * `lonLat` positions. Throws `GeoidDoubleSubtractionError` if `datasetKey` was already done.
   */
  subtractOnce(
    datasetKey: string,
    heights: Float64Array | Float32Array,
    lonLat: ArrayLike<number>,
    sampler: GeoidSampler,
  ): void {
    const previous = this.#applied.get(datasetKey);
    if (previous !== undefined) {
      throw new GeoidDoubleSubtractionError(
        `Dataset ${datasetKey} already had ${previous} geoid undulations subtracted; refusing a second pass.`,
      );
    }
    if (lonLat.length !== heights.length * 2) {
      throw new VerticalDatumError(
        `Dataset ${datasetKey}: expected ${heights.length * 2} interleaved lon/lat values, got ${lonLat.length}.`,
      );
    }
    const corrected = new Float64Array(heights.length);
    for (let i = 0; i < heights.length; i += 1) {
      const h = heights[i] as number;
      assertFinite(`Dataset ${datasetKey} height[${i}]`, h);
      corrected[i] =
        h - sampleUndulation(sampler, lonLat[2 * i] as number, lonLat[2 * i + 1] as number);
    }
    heights.set(corrected);
    this.#applied.set(datasetKey, sampler.modelId);
  }
}

/** A single undulation for a small area; useful for tests or explicitly documented approximations. */
export function constantGeoidSampler(modelId: string, undulationM: number): GeoidSampler {
  assertFinite('Constant geoid undulation', undulationM);
  return { modelId, undulationAt: () => undulationM };
}

export interface GeoidGridDefinition {
  readonly modelId: string;
  /** Longitude of the first column, degrees. */
  readonly west: number;
  /** Latitude of the first row, degrees. Rows run south → north. */
  readonly south: number;
  readonly dLonDeg: number;
  readonly dLatDeg: number;
  readonly cols: number;
  readonly rows: number;
  /** Row-major undulations; `NaN` marks cells without data. */
  readonly values: Float32Array | Float64Array;
}

/**
 * Bilinear sampler over a regular lon/lat grid (the layout of GSI `.isg` geoid files once
 * parsed). Positions outside the grid or touching a nodata cell throw instead of guessing.
 */
export function gridGeoidSampler(grid: GeoidGridDefinition): GeoidSampler {
  if (grid.cols < 2 || grid.rows < 2 || grid.values.length !== grid.cols * grid.rows) {
    throw new VerticalDatumError(
      `Geoid grid ${grid.modelId}: ${grid.cols}×${grid.rows} does not match ${grid.values.length} values.`,
    );
  }
  if (!(grid.dLonDeg > 0) || !(grid.dLatDeg > 0)) {
    throw new VerticalDatumError(`Geoid grid ${grid.modelId}: spacing must be positive.`);
  }
  return {
    modelId: grid.modelId,
    undulationAt(lonDeg: number, latDeg: number): number {
      const fx = (lonDeg - grid.west) / grid.dLonDeg;
      const fy = (latDeg - grid.south) / grid.dLatDeg;
      if (!(fx >= 0 && fy >= 0 && fx <= grid.cols - 1 && fy <= grid.rows - 1)) {
        throw new VerticalDatumError(
          `(${lonDeg}, ${latDeg}) lies outside geoid grid ${grid.modelId}.`,
        );
      }
      const x0 = Math.min(Math.floor(fx), grid.cols - 2);
      const y0 = Math.min(Math.floor(fy), grid.rows - 2);
      const tx = fx - x0;
      const ty = fy - y0;
      const at = (x: number, y: number): number => grid.values[y * grid.cols + x] as number;
      const v00 = at(x0, y0);
      const v10 = at(x0 + 1, y0);
      const v01 = at(x0, y0 + 1);
      const v11 = at(x0 + 1, y0 + 1);
      if (![v00, v10, v01, v11].every(Number.isFinite)) {
        throw new VerticalDatumError(
          `Geoid grid ${grid.modelId} has no data around (${lonDeg}, ${latDeg}).`,
        );
      }
      return v00 * (1 - tx) * (1 - ty) + v10 * tx * (1 - ty) + v01 * (1 - tx) * ty + v11 * tx * ty;
    },
  };
}
