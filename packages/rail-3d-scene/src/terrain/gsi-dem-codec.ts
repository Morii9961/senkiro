import type { TaggedHeight } from '@senkiro/contracts';
import type { GeographicPosition } from '@senkiro/rail-3d-core';

import { tagGsiDemOrthometricHeight } from '../plateau/coordinates.ts';

export const GSI_DEM5A_PNG_URL_TEMPLATE =
  'https://cyberjapandata.gsi.go.jp/xyz/dem5a_png/{z}/{x}/{y}.png' as const;
export const GSI_DEM10B_PNG_URL_TEMPLATE =
  'https://cyberjapandata.gsi.go.jp/xyz/dem_png/{z}/{x}/{y}.png' as const;

export const GSI_DEM_ATTRIBUTION_TEXT =
  '出典：国土地理院 地理院タイル（標高タイル・基盤地図情報数値標高モデル DEM5A / DEM10B）を加工して作成' as const;

export const GSI_DEM_NA_VALUE = 0x800000 as const; // 8,388,608 => RGB(128, 0, 0)
export const GSI_DEM_SIGN_BASE = 0x1000000 as const; // 16,777,216 (2^24)
export const GSI_DEM_RESOLUTION_M = 0.01 as const;
export const GSI_DEM_TILE_PIXELS = 256 as const;
export const GSI_DEM5A_DEFAULT_ZOOM = 15 as const;
export const GSI_DEM10B_DEFAULT_ZOOM = 14 as const;

export type GsiDemDatasetKind = 'dem5a_png' | 'dem_png';

export interface GsiTileCoord {
  readonly z: number;
  readonly x: number;
  readonly y: number;
}

export interface GsiTileBoundsDeg {
  readonly west: number;
  readonly south: number;
  readonly east: number;
  readonly north: number;
}

export interface DecodedGsiDemGrid {
  readonly coord: GsiTileCoord;
  readonly dataset: GsiDemDatasetKind;
  readonly width: number;
  readonly height: number;
  /** TP orthometric elevation in meters; `NaN` strictly denotes GSI `0x800000` NA (never 0 m). */
  readonly elevationsTpM: Float32Array;
  /** `1` where raw pixel was `0x800000` (NA / water body), `0` where valid elevation existed. */
  readonly naMask: Uint8Array;
  readonly validPixelCount: number;
  readonly naPixelCount: number;
  readonly boundsDeg: GsiTileBoundsDeg;
}

export function buildGsiDemTileUrl(dataset: GsiDemDatasetKind, coord: GsiTileCoord): string {
  const template =
    dataset === 'dem5a_png' ? GSI_DEM5A_PNG_URL_TEMPLATE : GSI_DEM10B_PNG_URL_TEMPLATE;
  return template
    .replace('{z}', String(coord.z))
    .replace('{x}', String(coord.x))
    .replace('{y}', String(coord.y));
}

export function gsiTileKey(dataset: GsiDemDatasetKind, coord: GsiTileCoord): string {
  return `${dataset}:${coord.z}/${coord.x}/${coord.y}`;
}

/**
 * Official GSI Elevation PNG pixel decoder (`u = 0.01 m`, Tokyo Peil orthometric height H).
 * - `x === 0x800000` -> `null` (NA / water; NEVER coerced to 0 m)
 * - `x < 0x800000` -> `x * 0.01`
 * - `x > 0x800000` -> `(x - 2^24) * 0.01` (below sea level lowlands)
 *
 * Output is already TP orthometric height; geoid N must NEVER be subtracted.
 */
export function decodeGsiDemRgb(r: number, g: number, b: number): number | null {
  const code = ((r & 0xff) << 16) | ((g & 0xff) << 8) | (b & 0xff);
  if (code === GSI_DEM_NA_VALUE) {
    return null;
  }
  if (code < GSI_DEM_NA_VALUE) {
    return code * GSI_DEM_RESOLUTION_M;
  }
  return (code - GSI_DEM_SIGN_BASE) * GSI_DEM_RESOLUTION_M;
}

/**
 * Inverse GSI Elevation PNG RGB encoder (for offline test fixtures & verification).
 * Encodes `null` / `NaN` strictly as `0x800000` (`[128, 0, 0]`).
 */
export function encodeGsiDemRgb(elevationTpM: number | null): readonly [number, number, number] {
  if (elevationTpM === null || !Number.isFinite(elevationTpM)) {
    return [128, 0, 0];
  }
  const scaled = Math.round(elevationTpM / GSI_DEM_RESOLUTION_M);
  let code: number;
  if (scaled >= 0) {
    code = Math.min(GSI_DEM_NA_VALUE - 1, scaled);
  } else {
    code = Math.max(GSI_DEM_NA_VALUE + 1, GSI_DEM_SIGN_BASE + scaled);
  }
  return [(code >>> 16) & 0xff, (code >>> 8) & 0xff, code & 0xff];
}

/**
 * Wraps a decoded GSI DEM value in an immutable TP orthometric height tag (never subtracts N).
 */
export function decodeGsiDemRgbTagged(r: number, g: number, b: number): TaggedHeight {
  const heightM = decodeGsiDemRgb(r, g, b);
  if (heightM === null) {
    return {
      heightKind: 'unknown',
      heightM: null,
      geoidModelApplied: null,
    };
  }
  return tagGsiDemOrthometricHeight(heightM);
}

/**
 * Decodes an RGBA8 pixel buffer (`width * height * 4`) into a `DecodedGsiDemGrid`.
 */
export function decodeGsiDemRgbaBuffer(
  rgba: Uint8Array | Uint8ClampedArray,
  width: number,
  height: number,
  coord: GsiTileCoord,
  dataset: GsiDemDatasetKind,
): DecodedGsiDemGrid {
  const count = width * height;
  if (rgba.length < count * 4) {
    throw new RangeError(
      `RGBA buffer too short for ${width}x${height} GSI DEM tile (got ${rgba.length} bytes)`,
    );
  }
  const elevationsTpM = new Float32Array(count);
  const naMask = new Uint8Array(count);
  let validPixelCount = 0;
  let naPixelCount = 0;

  for (let i = 0; i < count; i += 1) {
    const base = i * 4;
    const elev = decodeGsiDemRgb(rgba[base] ?? 0, rgba[base + 1] ?? 0, rgba[base + 2] ?? 0);
    if (elev === null) {
      elevationsTpM[i] = Number.NaN;
      naMask[i] = 1;
      naPixelCount += 1;
    } else {
      elevationsTpM[i] = elev;
      naMask[i] = 0;
      validPixelCount += 1;
    }
  }

  return {
    coord,
    dataset,
    width,
    height,
    elevationsTpM,
    naMask,
    validPixelCount,
    naPixelCount,
    boundsDeg: gsiTileXYToLonLatBounds(coord),
  };
}

/**
 * Converts WGS84/JGD2011 `(lon, lat)` to slippy-map Web Mercator tile coordinates `(x, y)` at zoom `z`.
 */
export function lonLatToGsiTileXY(position: GeographicPosition, z: number): GsiTileCoord {
  const n = 2 ** z;
  const xFloat = ((position.lon + 180) / 360) * n;
  const latRad = (position.lat * Math.PI) / 180;
  const yFloat = ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n;
  return {
    z,
    x: Math.max(0, Math.min(n - 1, Math.floor(xFloat))),
    y: Math.max(0, Math.min(n - 1, Math.floor(yFloat))),
  };
}

/**
 * Converts WGS84/JGD2011 `(lon, lat)` to exact fractional pixel coordinates inside a tile at zoom `z`.
 */
export function lonLatToGsiTileFractionalPixel(
  position: GeographicPosition,
  coord: GsiTileCoord,
  width: number = GSI_DEM_TILE_PIXELS,
  height: number = GSI_DEM_TILE_PIXELS,
): { readonly px: number; readonly py: number } {
  const n = 2 ** coord.z;
  const xFloat = ((position.lon + 180) / 360) * n;
  const latRad = (position.lat * Math.PI) / 180;
  const yFloat = ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n;
  return {
    px: (xFloat - coord.x) * width - 0.5,
    py: (yFloat - coord.y) * height - 0.5,
  };
}

function tileYToLatDeg(yFloat: number, z: number): number {
  const n = Math.PI - (2 * Math.PI * yFloat) / 2 ** z;
  return (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
}

/**
 * Converts tile `(z, x, y)` to geographic bounding box in degrees.
 */
export function gsiTileXYToLonLatBounds(coord: GsiTileCoord): GsiTileBoundsDeg {
  const n = 2 ** coord.z;
  return {
    west: (coord.x / n) * 360 - 180,
    east: ((coord.x + 1) / n) * 360 - 180,
    north: tileYToLatDeg(coord.y, coord.z),
    south: tileYToLatDeg(coord.y + 1, coord.z),
  };
}

/**
 * Converts a pixel center `(col, row)` inside a tile into geographic `(lon, lat)` degrees.
 */
export function gsiTilePixelToLonLat(
  coord: GsiTileCoord,
  col: number,
  row: number,
  width: number = GSI_DEM_TILE_PIXELS,
  height: number = GSI_DEM_TILE_PIXELS,
): GeographicPosition {
  const n = 2 ** coord.z;
  const u = (col + 0.5) / width;
  const v = (row + 0.5) / height;
  return {
    lon: ((coord.x + u) / n) * 360 - 180,
    lat: tileYToLatDeg(coord.y + v, coord.z),
  };
}

/**
 * Returns the parent DEM10B tile (`z - 1`) covering a DEM5A tile (`z`).
 */
export function getParentDem10bCoord(dem5aCoord: GsiTileCoord): GsiTileCoord {
  if (dem5aCoord.z <= 0) {
    return dem5aCoord;
  }
  return {
    z: dem5aCoord.z - 1,
    x: Math.floor(dem5aCoord.x / 2),
    y: Math.floor(dem5aCoord.y / 2),
  };
}

/**
 * Enumerates all GSI tiles covering a geographic bounding box at zoom `z`.
 */
export function enumerateGsiTilesInBounds(bounds: GsiTileBoundsDeg, z: number): GsiTileCoord[] {
  const nw = lonLatToGsiTileXY({ lon: bounds.west, lat: bounds.north }, z);
  const se = lonLatToGsiTileXY({ lon: bounds.east, lat: bounds.south }, z);
  const tiles: GsiTileCoord[] = [];
  for (let x = Math.min(nw.x, se.x); x <= Math.max(nw.x, se.x); x += 1) {
    for (let y = Math.min(nw.y, se.y); y <= Math.max(nw.y, se.y); y += 1) {
      tiles.push({ z, x, y });
    }
  }
  return tiles;
}

/**
 * Bilinearly samples a `DecodedGsiDemGrid` at fractional pixel `(px, py)`.
 * Respects `NaN` NA pixels strictly: skips NA corners using normalized valid weights,
 * and returns `null` if all 4 surrounding pixels are NA (never returns fabricated 0 m).
 */
export function sampleDemGridBilinearPixel(
  grid: DecodedGsiDemGrid,
  px: number,
  py: number,
): number | null {
  const clampedX = Math.max(0, Math.min(grid.width - 1, px));
  const clampedY = Math.max(0, Math.min(grid.height - 1, py));
  const x0 = Math.floor(clampedX);
  const y0 = Math.floor(clampedY);
  const x1 = Math.min(grid.width - 1, x0 + 1);
  const y1 = Math.min(grid.height - 1, y0 + 1);
  const fx = clampedX - x0;
  const fy = clampedY - y0;

  const corners: readonly [number, number, number][] = [
    [x0, y0, (1 - fx) * (1 - fy)],
    [x1, y0, fx * (1 - fy)],
    [x0, y1, (1 - fx) * fy],
    [x1, y1, fx * fy],
  ];

  let weightedSum = 0;
  let totalWeight = 0;
  for (const [cx, cy, w] of corners) {
    const val = grid.elevationsTpM[cy * grid.width + cx];
    if (val !== undefined && Number.isFinite(val)) {
      weightedSum += val * w;
      totalWeight += w;
    }
  }
  if (totalWeight <= 1e-8) {
    return null;
  }
  return weightedSum / totalWeight;
}

/**
 * Bilinearly samples a `DecodedGsiDemGrid` at geographic `(lon, lat)`.
 */
export function sampleDemGridBilinearLonLat(
  grid: DecodedGsiDemGrid,
  position: GeographicPosition,
): number | null {
  const { px, py } = lonLatToGsiTileFractionalPixel(position, grid.coord, grid.width, grid.height);
  if (px < -0.5 || py < -0.5 || px > grid.width - 0.5 || py > grid.height - 0.5) {
    return null;
  }
  return sampleDemGridBilinearPixel(grid, px, py);
}

/**
 * Browser-safe default PNG decoder using `createImageBitmap` + `OffscreenCanvas` (or HTMLCanvasElement).
 */
export async function decodePngBytesToRgbaBrowser(
  pngBytes: ArrayBuffer,
): Promise<{ readonly rgba: Uint8ClampedArray; readonly width: number; readonly height: number }> {
  if (typeof globalThis.createImageBitmap !== 'function') {
    throw new Error(
      'createImageBitmap is unavailable in this environment; inject a custom pngDecoder or pre-decoded RGBA grid',
    );
  }
  const blob = new Blob([pngBytes], { type: 'image/png' });
  const bitmap = await globalThis.createImageBitmap(blob);
  try {
    const width = bitmap.width;
    const height = bitmap.height;
    if (typeof globalThis.OffscreenCanvas === 'function') {
      const canvas = new globalThis.OffscreenCanvas(width, height);
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        throw new Error('Failed to acquire 2D context on OffscreenCanvas for GSI DEM decode');
      }
      ctx.drawImage(bitmap, 0, 0);
      const imageData = ctx.getImageData(0, 0, width, height);
      return { rgba: imageData.data, width, height };
    }
    throw new Error('OffscreenCanvas is unavailable for GSI DEM PNG pixel extraction');
  } finally {
    bitmap.close();
  }
}
