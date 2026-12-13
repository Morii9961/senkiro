import { createHash } from 'node:crypto';
import type { GeoidModelId, HeightKind } from './coords.ts';
import { decodePng } from './png.ts';

/** GSI Elevation PNG NA sentinel: `2^23 = 0x800000` (RGB `128, 0, 0`). NEVER treat as `0 m`. */
export const GSI_DEM_NA_RAW = 0x800000;
export const GSI_DEM_SCALE_M = 0.01;
export const GSI_DEM_TWO_TO_24 = 0x1000000;

export const DEM_SOURCE_DEM5A = 0;
export const DEM_SOURCE_DEM10B_FALLBACK = 1;
export const DEM_SOURCE_UNRESOLVED_NA = 2;

export type GsiDemLayer = 'dem5a_png' | 'dem_png';

export interface GsiTileCoord {
  readonly z: number;
  readonly x: number;
  readonly y: number;
}

export interface DecodedGsiDemTile {
  readonly layer: GsiDemLayer;
  readonly coord: GsiTileCoord;
  readonly width: number;
  readonly height: number;
  /** GSI DEM is always Tokyo Peil orthometric height (`H`). Never deduct geoid undulation `N`. */
  readonly heightKind: HeightKind;
  readonly geoidModelApplied: GeoidModelId | null;
  readonly sha256: string;
  /** TP orthometric elevation in meters; `NaN` for `0x800000` NA pixels (NEVER `0`). */
  readonly heightsM: Float32Array;
  /** `1` where raw pixel was `0x800000` (NA), `0` where valid. */
  readonly naMask: Uint8Array;
  readonly validCount: number;
  readonly naCount: number;
  readonly minHeightM: number | null;
  readonly maxHeightM: number | null;
}

export interface ResolvedGsiDemStats {
  readonly totalPixels: number;
  readonly dem5aValidCount: number;
  readonly dem5aNaCount: number;
  readonly filledByDem10bCount: number;
  readonly unresolvedNaCount: number;
  readonly waterMaskPixelCount: number;
  readonly minHeightM: number | null;
  readonly maxHeightM: number | null;
}

export interface ResolvedGsiDemTile {
  readonly coord: GsiTileCoord;
  readonly width: number;
  readonly height: number;
  readonly heightKind: 'orthometric_tp';
  readonly geoidModelApplied: null;
  readonly dem5aSha256: string;
  readonly dem10bSha256: string | null;
  /** Resolved TP orthometric height in meters; `NaN` only if both DEM5A and DEM10B are NA. */
  readonly heightsM: Float32Array;
  /** Per-pixel source flag (`DEM_SOURCE_DEM5A | DEM_SOURCE_DEM10B_FALLBACK | DEM_SOURCE_UNRESOLVED_NA`). */
  readonly sourceMask: Uint8Array;
  /** Independent water surface mask (`1` where DEM5A was `0x800000` NA water/channel, `0` otherwise). */
  readonly waterSurfaceMask: Uint8Array;
  readonly stats: ResolvedGsiDemStats;
}

/**
 * Decodes a single GSI Elevation PNG RGB triplet to Tokyo Peil orthometric meters.
 * Returns `null` for `0x800000` (NA) — NEVER returns `0` for NA.
 */
export function decodeGsiDemPixel(r: number, g: number, b: number): number | null {
  const x = ((r & 0xff) << 16) | ((g & 0xff) << 8) | (b & 0xff);
  if (x === GSI_DEM_NA_RAW) {
    return null;
  }
  if (x < GSI_DEM_NA_RAW) {
    return x * GSI_DEM_SCALE_M;
  }
  return (x - GSI_DEM_TWO_TO_24) * GSI_DEM_SCALE_M;
}

/**
 * Encodes a Tokyo Peil height in meters (or `null` for NA) into a GSI Elevation PNG RGB triplet.
 */
export function encodeGsiDemPixel(heightM: number | null): readonly [number, number, number] {
  if (heightM === null || !Number.isFinite(heightM)) {
    return [128, 0, 0];
  }
  const scaled = Math.round(heightM / GSI_DEM_SCALE_M);
  const raw = scaled >= 0 ? scaled : GSI_DEM_TWO_TO_24 + scaled;
  if (raw === GSI_DEM_NA_RAW || raw < 0 || raw >= GSI_DEM_TWO_TO_24) {
    throw new RangeError(`Height ${heightM} m out of encodable GSI DEM PNG range.`);
  }
  return [(raw >> 16) & 0xff, (raw >> 8) & 0xff, raw & 0xff];
}

/**
 * Decodes a GSI `dem5a_png` or `dem_png` (DEM10B) PNG tile buffer into a TP orthometric height grid.
 */
export function decodeGsiDemPngTile(
  pngBytes: Uint8Array,
  coord: GsiTileCoord,
  layer: GsiDemLayer,
): DecodedGsiDemTile {
  const sha256 = createHash('sha256').update(pngBytes).digest('hex');
  const decoded = decodePng(pngBytes);
  const pixelCount = decoded.width * decoded.height;
  const heightsM = new Float32Array(pixelCount);
  const naMask = new Uint8Array(pixelCount);

  let validCount = 0;
  let naCount = 0;
  let minHeight = Number.POSITIVE_INFINITY;
  let maxHeight = Number.NEGATIVE_INFINITY;

  for (let i = 0; i < pixelCount; i += 1) {
    const r = decoded.rgb[i * 3] ?? 0;
    const g = decoded.rgb[i * 3 + 1] ?? 0;
    const b = decoded.rgb[i * 3 + 2] ?? 0;
    const h = decodeGsiDemPixel(r, g, b);
    if (h === null) {
      heightsM[i] = Number.NaN;
      naMask[i] = 1;
      naCount += 1;
    } else {
      heightsM[i] = h;
      naMask[i] = 0;
      validCount += 1;
      if (h < minHeight) {
        minHeight = h;
      }
      if (h > maxHeight) {
        maxHeight = h;
      }
    }
  }

  return {
    layer,
    coord,
    width: decoded.width,
    height: decoded.height,
    heightKind: 'orthometric_tp',
    geoidModelApplied: null,
    sha256,
    heightsM,
    naMask,
    validCount,
    naCount,
    minHeightM: validCount > 0 ? minHeight : null,
    maxHeightM: validCount > 0 ? maxHeight : null,
  };
}

function sampleDem10bBilinear(dem10b: DecodedGsiDemTile, u: number, v: number): number | null {
  const maxX = dem10b.width - 1;
  const maxY = dem10b.height - 1;
  const clampedU = Math.min(Math.max(u, 0), maxX);
  const clampedV = Math.min(Math.max(v, 0), maxY);

  const x0 = Math.floor(clampedU);
  const y0 = Math.floor(clampedV);
  const x1 = Math.min(x0 + 1, maxX);
  const y1 = Math.min(y0 + 1, maxY);
  const fx = clampedU - x0;
  const fy = clampedV - y0;

  const samples: readonly { readonly x: number; readonly y: number; readonly w: number }[] = [
    { x: x0, y: y0, w: (1 - fx) * (1 - fy) },
    { x: x1, y: y0, w: fx * (1 - fy) },
    { x: x0, y: y1, w: (1 - fx) * fy },
    { x: x1, y: y1, w: fx * fy },
  ];

  let weightedSum = 0;
  let weightTotal = 0;

  for (const s of samples) {
    const idx = s.y * dem10b.width + s.x;
    if (dem10b.naMask[idx] === 0) {
      const h = dem10b.heightsM[idx] ?? Number.NaN;
      if (Number.isFinite(h)) {
        weightedSum += h * s.w;
        weightTotal += s.w;
      }
    }
  }

  if (weightTotal <= 0) {
    return null;
  }
  return weightedSum / weightTotal;
}

/**
 * Resolves a ZL=15 `dem5a_png` tile using its parent ZL=14 `dem_png` (DEM10B) tile for
 * `0x800000` (NA) fallback interpolation and constructs an independent `waterSurfaceMask` (Q4).
 *
 * Strictly forbids setting NA pixels to `0 m`: unresolved NA pixels remain `NaN` with
 * `sourceMask === DEM_SOURCE_UNRESOLVED_NA`.
 */
export function resolveDem5aWithDem10bFallback(
  dem5a: DecodedGsiDemTile,
  dem10b: DecodedGsiDemTile | null,
): ResolvedGsiDemTile {
  if (dem5a.layer !== 'dem5a_png') {
    throw new Error(`Expected primary layer "dem5a_png", got "${dem5a.layer}".`);
  }

  if (dem10b !== null) {
    if (dem10b.layer !== 'dem_png') {
      throw new Error(`Expected fallback layer "dem_png", got "${dem10b.layer}".`);
    }
    const expectedParentZ = dem5a.coord.z - 1;
    const expectedParentX = dem5a.coord.x >> 1;
    const expectedParentY = dem5a.coord.y >> 1;
    if (
      dem10b.coord.z !== expectedParentZ ||
      dem10b.coord.x !== expectedParentX ||
      dem10b.coord.y !== expectedParentY
    ) {
      throw new Error(
        `DEM10B tile (${dem10b.coord.z}/${dem10b.coord.x}/${dem10b.coord.y}) does not match DEM5A parent (${expectedParentZ}/${expectedParentX}/${expectedParentY}).`,
      );
    }
  }

  const width = dem5a.width;
  const height = dem5a.height;
  const pixelCount = width * height;
  const heightsM = new Float32Array(pixelCount);
  const sourceMask = new Uint8Array(pixelCount);
  const waterSurfaceMask = new Uint8Array(pixelCount);

  const quadrantX = dem5a.coord.x & 1;
  const quadrantY = dem5a.coord.y & 1;

  let dem5aValidCount = 0;
  let dem5aNaCount = 0;
  let filledByDem10bCount = 0;
  let unresolvedNaCount = 0;
  let waterMaskPixelCount = 0;
  let minHeight = Number.POSITIVE_INFINITY;
  let maxHeight = Number.NEGATIVE_INFINITY;

  for (let py = 0; py < height; py += 1) {
    for (let px = 0; px < width; px += 1) {
      const idx = py * width + px;
      if (dem5a.naMask[idx] === 0) {
        const h = dem5a.heightsM[idx] ?? Number.NaN;
        heightsM[idx] = h;
        sourceMask[idx] = DEM_SOURCE_DEM5A;
        waterSurfaceMask[idx] = 0;
        dem5aValidCount += 1;
        if (h < minHeight) {
          minHeight = h;
        }
        if (h > maxHeight) {
          maxHeight = h;
        }
        continue;
      }

      // DEM5A pixel is 0x800000 (NA): mark independent waterSurfaceMask and interpolate DEM10B.
      dem5aNaCount += 1;
      waterSurfaceMask[idx] = 1;
      waterMaskPixelCount += 1;

      let fallbackHeight: number | null = null;
      if (dem10b !== null) {
        const u =
          quadrantX * (dem10b.width * 0.5) + ((px + 0.5) / width) * (dem10b.width * 0.5) - 0.5;
        const v =
          quadrantY * (dem10b.height * 0.5) + ((py + 0.5) / height) * (dem10b.height * 0.5) - 0.5;
        fallbackHeight = sampleDem10bBilinear(dem10b, u, v);
      }

      if (fallbackHeight !== null && Number.isFinite(fallbackHeight)) {
        heightsM[idx] = fallbackHeight;
        sourceMask[idx] = DEM_SOURCE_DEM10B_FALLBACK;
        filledByDem10bCount += 1;
        if (fallbackHeight < minHeight) {
          minHeight = fallbackHeight;
        }
        if (fallbackHeight > maxHeight) {
          maxHeight = fallbackHeight;
        }
      } else {
        // Strictly forbidden to set NA to 0 m.
        heightsM[idx] = Number.NaN;
        sourceMask[idx] = DEM_SOURCE_UNRESOLVED_NA;
        unresolvedNaCount += 1;
      }
    }
  }

  return {
    coord: dem5a.coord,
    width,
    height,
    heightKind: 'orthometric_tp',
    geoidModelApplied: null,
    dem5aSha256: dem5a.sha256,
    dem10bSha256: dem10b?.sha256 ?? null,
    heightsM,
    sourceMask,
    waterSurfaceMask,
    stats: {
      totalPixels: pixelCount,
      dem5aValidCount,
      dem5aNaCount,
      filledByDem10bCount,
      unresolvedNaCount,
      waterMaskPixelCount,
      minHeightM: minHeight < Number.POSITIVE_INFINITY ? minHeight : null,
      maxHeightM: maxHeight > Number.NEGATIVE_INFINITY ? maxHeight : null,
    },
  };
}

/**
 * Extracts a `(width + 2) x (height + 2)` elevation grid preserving a 1-ring shared border
 * across adjacent resolved tiles (foundation for M2 <= 0.02 m cross-tile continuity).
 */
export function buildSharedBorderGrid(
  center: ResolvedGsiDemTile,
  neighbors: Readonly<{
    readonly north?: ResolvedGsiDemTile;
    readonly south?: ResolvedGsiDemTile;
    readonly west?: ResolvedGsiDemTile;
    readonly east?: ResolvedGsiDemTile;
  }> = {},
): { readonly width: number; readonly height: number; readonly heightsM: Float32Array } {
  const w = center.width;
  const h = center.height;
  const outW = w + 2;
  const outH = h + 2;
  const out = new Float32Array(outW * outH);
  out.fill(Number.NaN);

  // Copy center interior
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      out[(y + 1) * outW + (x + 1)] = center.heightsM[y * w + x] ?? Number.NaN;
    }
  }

  // Top & bottom 1-ring rows
  for (let x = 0; x < w; x += 1) {
    out[x + 1] =
      neighbors.north !== undefined
        ? (neighbors.north.heightsM[(h - 1) * w + x] ?? Number.NaN)
        : (center.heightsM[x] ?? Number.NaN);
    out[(h + 1) * outW + (x + 1)] =
      neighbors.south !== undefined
        ? (neighbors.south.heightsM[x] ?? Number.NaN)
        : (center.heightsM[(h - 1) * w + x] ?? Number.NaN);
  }

  // Left & right 1-ring columns
  for (let y = 0; y < h; y += 1) {
    out[(y + 1) * outW] =
      neighbors.west !== undefined
        ? (neighbors.west.heightsM[y * w + (w - 1)] ?? Number.NaN)
        : (center.heightsM[y * w] ?? Number.NaN);
    out[(y + 1) * outW + (w + 1)] =
      neighbors.east !== undefined
        ? (neighbors.east.heightsM[y * w] ?? Number.NaN)
        : (center.heightsM[y * w + (w - 1)] ?? Number.NaN);
  }

  // Corners clamp from adjacent ring cells
  out[0] = out[1] ?? Number.NaN;
  out[outW - 1] = out[outW - 2] ?? Number.NaN;
  out[(outH - 1) * outW] = out[(outH - 1) * outW + 1] ?? Number.NaN;
  out[outH * outW - 1] = out[outH * outW - 2] ?? Number.NaN;

  return { width: outW, height: outH, heightsM: out };
}
