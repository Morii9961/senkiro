/**
 * Shared types of the tile streaming layer (main thread ⇄ worker). Payload arrays are transferred,
 * never copied: every typed array owns its own `ArrayBuffer`.
 */

import type { BuildingRecord, DrapedSurface, StreetInstances } from '@senkiro/city-3d-core';
import type { PackTile } from '../pack-manifest.ts';

export type TilePart = 'terrain' | 'ortho' | 'mesh' | 'gi';
export const ALL_TILE_PARTS: readonly TilePart[] = ['terrain', 'ortho', 'mesh', 'gi'];

export type CityTileStreamErrorCode =
  | 'MANIFEST_MISSING'
  | 'MANIFEST_INVALID'
  | 'TILE_NOT_FOUND'
  | 'HTTP_ERROR'
  | 'NETWORK'
  | 'SIZE_MISMATCH'
  | 'CRC_MISMATCH'
  | 'DECODE_FAILED'
  | 'TILE_MISMATCH'
  | 'WORKER_FAILED'
  | 'ABORTED';

export interface CityTileStreamErrorInfo {
  readonly code: CityTileStreamErrorCode;
  readonly message: string;
  readonly tileKey: string | null;
  readonly url: string | null;
}

/** Explicit, typed loading failure. There is never a placeholder tile in its place. */
export class CityTileStreamError extends Error {
  override readonly name = 'CityTileStreamError';
  readonly code: CityTileStreamErrorCode;
  readonly tileKey: string | null;
  readonly url: string | null;

  constructor(info: CityTileStreamErrorInfo) {
    super(
      `[${info.code}]${info.tileKey ? ` ${info.tileKey}` : ''}${info.url ? ` ${info.url}` : ''}: ${info.message}`,
    );
    this.code = info.code;
    this.tileKey = info.tileKey;
    this.url = info.url;
  }

  toInfo(): CityTileStreamErrorInfo {
    return { code: this.code, message: this.message, tileKey: this.tileKey, url: this.url };
  }
}

export interface TerrainPayload {
  readonly originEasting: number;
  readonly originNorthing: number;
  readonly spacingM: number;
  readonly cols: number;
  readonly rows: number;
  readonly minHeightM: number;
  readonly maxHeightM: number;
  /** Orthometric heights, rows south → north (NaN = no data). */
  readonly heights: Float32Array;
  /** Render mesh vertices, tile-local (east, north, up), cut exactly at the tile square. */
  readonly positions: Float32Array;
  /** Triangles with the pack's south-west → north-east cell diagonal; no-data cells omitted. */
  readonly indices: Uint32Array;
}

export interface MeshPayload {
  readonly buildings: {
    readonly positions: Float32Array;
    readonly normals: Int8Array;
    readonly uvs: Float32Array;
    readonly aFacade: Uint8Array;
    readonly aBldg: Uint32Array;
    readonly indices: Uint32Array;
    readonly records: readonly BuildingRecord[];
  } | null;
  readonly roads: DrapedSurface | null;
  readonly crosswalks: DrapedSurface | null;
  readonly curbs: DrapedSurface | null;
  readonly water: DrapedSurface | null;
  readonly sidewalks: DrapedSurface | null;
  readonly railBeds: DrapedSurface | null;
  readonly instances: StreetInstances | null;
}

export interface GiPayload {
  readonly originEasting: number;
  readonly originNorthing: number;
  readonly originUpTp: number;
  readonly spacingM: readonly [number, number, number];
  readonly dims: readonly [number, number, number];
  /** Six binary16 RGB blocks (GI_PROBE_DIRECTIONS order), one per `Data3DTexture`. */
  readonly irradiance: Uint16Array;
  readonly validity: Uint8Array;
}

export interface OrthoPayload {
  readonly mimeType: 'image/jpeg';
  /** JPEG bytes; decode with `createImageBitmap(new Blob([jpeg]))`. Rows north → south. */
  readonly jpeg: Uint8Array;
}

export interface TilePayload {
  readonly key: string;
  readonly tx: number;
  readonly ty: number;
  readonly terrain?: TerrainPayload;
  readonly ortho?: OrthoPayload;
  readonly mesh?: MeshPayload;
  readonly gi?: GiPayload;
  /** Sum of typed-array bytes (for the residency budget). */
  readonly bytes: number;
}

export interface LoadRequest {
  readonly baseUrl: string;
  readonly cityId: string;
  readonly epsg: number;
  readonly tile: PackTile;
  readonly parts: readonly TilePart[];
}

export type WorkerRequest =
  | ({ readonly type: 'load'; readonly id: number } & LoadRequest)
  | { readonly type: 'cancel'; readonly id: number };

export type WorkerResponse =
  | { readonly id: number; readonly ok: true; readonly payload: TilePayload }
  | { readonly id: number; readonly ok: false; readonly error: CityTileStreamErrorInfo };

/** Something that loads tile parts: a worker client, or the in-process loader. */
export interface TileDecoder {
  load(request: LoadRequest, signal?: AbortSignal): Promise<TilePayload>;
  dispose(): void;
}
