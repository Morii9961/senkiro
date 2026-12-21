/**
 * Slot ids of the real-photo asset library. Building slots are exactly the facade/roof PBR sets
 * referenced by `aFacade` in SENK3D tiles (`@senkiro/city-3d-core`).
 */

import { FACADE_PBR_SET_IDS } from '@senkiro/city-3d-core';

export const BUILDING_PBR_SET_IDS = FACADE_PBR_SET_IDS;

export const GROUND_PBR_SET_IDS = [
  'asphalt_worn',
  'pavers_tactile',
  'gravel_ballast',
  'metal_plate_brushed',
] as const;

export const PBR_SET_IDS: readonly string[] = [...BUILDING_PBR_SET_IDS, ...GROUND_PBR_SET_IDS];

export const PBR_MAP_KINDS = ['diff', 'nor', 'rough'] as const;
export type PbrMapKind = (typeof PBR_MAP_KINDS)[number];

export const HDRI_IDS = ['day_puresky', 'dusk_puresky', 'night_station'] as const;
export type HdriId = (typeof HDRI_IDS)[number];

/** Edge length of every PBR map, in pixels. */
export const PBR_TEXTURE_SIZE = 1024;

/** Manifest location relative to the asset root (`packages/world-3d-assets/assets/`). */
export const PBR_HDRI_MANIFEST_PATH = 'pbr-hdri-manifest.json';

export function pbrMapPath(setId: string, kind: PbrMapKind): string {
  return `pbr/${setId}/${kind}.jpg`;
}

export function hdriPath(id: HdriId): string {
  return `hdri/${id}.hdr`;
}
