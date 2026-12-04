import type { Box3, Group } from 'three';
import type { LodLevel, RollingStockCatalogItem } from '../types.ts';

export interface BuiltVehicleAsset {
  readonly seriesId: RollingStockCatalogItem['id'];
  readonly lod: LodLevel;
  readonly group: Group;
  readonly triangles: number;
  readonly meshCount: number;
  readonly boundingBox: Box3;
}

export interface HullStation {
  readonly x: number;
  readonly halfWidth: number;
  readonly yBottom: number;
  readonly yTop: number;
  readonly roofCrown: number;
  readonly cheekSlope: number;
}
