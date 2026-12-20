import type { GeographicPosition } from '@senkiro/rail-3d-core';

import {
  type DecodedGsiDemGrid,
  decodeGsiDemRgbaBuffer,
  encodeGsiDemRgb,
  GSI_DEM5A_DEFAULT_ZOOM,
  type GsiTileCoord,
  getParentDem10bCoord,
  gsiTilePixelToLonLat,
  lonLatToGsiTileXY,
} from './gsi-dem-codec.ts';

export interface SyntheticTokyoTerrainFixturePair {
  /** Explicitly tagged synthetic test fixture (never real surveyed GSI product). */
  readonly synthetic: true;
  readonly label: string;
  readonly dem5a: DecodedGsiDemGrid;
  readonly dem10b: DecodedGsiDemGrid;
  readonly waterChannelCenter: GeographicPosition;
}

/**
 * Deterministic Tokyo terrain relief model anchored loosely to verified `v2-hero-anchors-and-corridors.json`
 * ground elevation bands (Shinjuku upland ~35 m, Shibuya valley ~15 m, Tokyo Bay lowland ~3 m).
 * Strictly for offline unit testing & zero-network fallback verification.
 */
export function evaluateSyntheticTokyoElevationTpM(pos: GeographicPosition): number {
  const shinjukuWeight = Math.exp(
    -(((pos.lon - 139.698) / 0.025) ** 2 + ((pos.lat - 35.692) / 0.025) ** 2),
  );
  const shibuyaValleyDip =
    -14.5 * Math.exp(-(((pos.lon - 139.701) / 0.008) ** 2 + ((pos.lat - 35.659) / 0.008) ** 2));
  const eastLowlandSlope = Math.max(0, (pos.lon - 139.74) * -320);
  const base = 18.0 + 19.5 * shinjukuWeight + shibuyaValleyDip + eastLowlandSlope;
  return Math.round(base * 100) / 100;
}

/**
 * Builds a synthetic paired `dem5a_png` (ZL15) + `dem_png` 10B (ZL14) offline fixture containing:
 * - Realistic Tokyo TP orthometric elevations encoded through the exact GSI RGB codec
 * - A realistic `0x800000` NA river/water channel strip in DEM5A (e.g. Kanda River / Shibuya River)
 * - Valid DEM10B elevations across the entire tile so bilinear fallback + water mask can be verified offline
 */
export function createSyntheticGsiDemFixturePair(options?: {
  readonly anchor?: GeographicPosition;
  readonly label?: string;
  readonly tileSize?: number;
  readonly includeWaterNaStrip?: boolean;
  readonly includeBelowSeaLevelPatch?: boolean;
}): SyntheticTokyoTerrainFixturePair {
  const anchor = options?.anchor ?? { lon: 139.7005, lat: 35.6937 };
  const tileSize = options?.tileSize ?? 32;
  const includeWaterNaStrip = options?.includeWaterNaStrip ?? true;
  const includeBelowSeaLevelPatch = options?.includeBelowSeaLevelPatch ?? false;

  const dem5aCoord: GsiTileCoord = lonLatToGsiTileXY(anchor, GSI_DEM5A_DEFAULT_ZOOM);
  const dem10bCoord = getParentDem10bCoord(dem5aCoord);

  const dem5aRgba = new Uint8Array(tileSize * tileSize * 4);
  const dem10bRgba = new Uint8Array(tileSize * tileSize * 4);

  const stripMinRow = Math.floor(tileSize * 0.42);
  const stripMaxRow = Math.floor(tileSize * 0.56);

  for (let row = 0; row < tileSize; row += 1) {
    for (let col = 0; col < tileSize; col += 1) {
      const idx = (row * tileSize + col) * 4;

      // DEM5A pixel
      const geo5 = gsiTilePixelToLonLat(dem5aCoord, col, row, tileSize, tileSize);
      const isWaterStrip = includeWaterNaStrip && row >= stripMinRow && row <= stripMaxRow;
      let elev5: number | null = isWaterStrip ? null : evaluateSyntheticTokyoElevationTpM(geo5);
      if (includeBelowSeaLevelPatch && !isWaterStrip && row < 4 && col < 4) {
        elev5 = -1.25;
      }
      const [r5, g5, b5] = encodeGsiDemRgb(elev5);
      dem5aRgba[idx] = r5;
      dem5aRgba[idx + 1] = g5;
      dem5aRgba[idx + 2] = b5;
      dem5aRgba[idx + 3] = 255;

      // DEM10B pixel (complete coverage for NA fallback)
      const geo10 = gsiTilePixelToLonLat(dem10bCoord, col, row, tileSize, tileSize);
      const elev10 = evaluateSyntheticTokyoElevationTpM(geo10);
      const [r10, g10, b10] = encodeGsiDemRgb(elev10);
      dem10bRgba[idx] = r10;
      dem10bRgba[idx + 1] = g10;
      dem10bRgba[idx + 2] = b10;
      dem10bRgba[idx + 3] = 255;
    }
  }

  const dem5a = decodeGsiDemRgbaBuffer(dem5aRgba, tileSize, tileSize, dem5aCoord, 'dem5a_png');
  const dem10b = decodeGsiDemRgbaBuffer(dem10bRgba, tileSize, tileSize, dem10bCoord, 'dem_png');
  const waterChannelCenter = gsiTilePixelToLonLat(
    dem5aCoord,
    Math.floor(tileSize / 2),
    Math.floor((stripMinRow + stripMaxRow) / 2),
    tileSize,
    tileSize,
  );

  return {
    synthetic: true,
    label: options?.label ?? 'shinjuku-kanda-synthetic-pair',
    dem5a,
    dem10b,
    waterChannelCenter,
  };
}
