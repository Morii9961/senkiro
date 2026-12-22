/**
 * Fetch + verify + decode of tile parts. Runs inside the worker (and in-process for tests). Every
 * file is checked against the manifest (HTTP status, byte length, whole-file CRC-32) before
 * strict SENK3D decoding; any failure becomes a `CityTileStreamError` with a specific code.
 */

import {
  crc32,
  decodeGiProbeVolume,
  decodeTerrainGrid,
  SenK3dFormatError,
} from '@senkiro/city-3d-core';
import { decodeCompiledCityTile } from '../pack-format.ts';
import { crc32Hex, type PackFileRef } from '../pack-manifest.ts';
import { buildTerrainMesh } from '../terrain-mesh.ts';
import {
  CityTileStreamError,
  type GiPayload,
  type LoadRequest,
  type MeshPayload,
  type OrthoPayload,
  type TerrainPayload,
  type TileDecoder,
  type TilePayload,
} from './protocol.ts';

export type FetchLike = (
  url: string,
  init?: { signal?: AbortSignal },
) => Promise<{
  ok: boolean;
  status: number;
  arrayBuffer(): Promise<ArrayBuffer>;
}>;

export function joinUrl(base: string, path: string): string {
  return `${base.replace(/\/+$/, '')}/${path}`;
}

async function fetchVerified(
  fetchFn: FetchLike,
  request: LoadRequest,
  ref: PackFileRef,
  signal: AbortSignal | undefined,
): Promise<Uint8Array> {
  const url = joinUrl(request.baseUrl, ref.path);
  const tileKey = request.tile.key;
  let response: Awaited<ReturnType<FetchLike>>;
  try {
    response = signal ? await fetchFn(url, { signal }) : await fetchFn(url);
  } catch (error) {
    if (signal?.aborted) {
      throw new CityTileStreamError({ code: 'ABORTED', message: 'load cancelled', tileKey, url });
    }
    throw new CityTileStreamError({
      code: 'NETWORK',
      message: error instanceof Error ? error.message : String(error),
      tileKey,
      url,
    });
  }
  if (response.status === 404) {
    throw new CityTileStreamError({ code: 'TILE_NOT_FOUND', message: 'HTTP 404', tileKey, url });
  }
  if (!response.ok) {
    throw new CityTileStreamError({
      code: 'HTTP_ERROR',
      message: `HTTP ${response.status}`,
      tileKey,
      url,
    });
  }
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (bytes.length !== ref.bytes) {
    throw new CityTileStreamError({
      code: 'SIZE_MISMATCH',
      message: `${bytes.length} bytes, manifest says ${ref.bytes}`,
      tileKey,
      url,
    });
  }
  const crc = crc32Hex(crc32(bytes));
  if (crc !== ref.crc32) {
    throw new CityTileStreamError({
      code: 'CRC_MISMATCH',
      message: `CRC-32 ${crc}, manifest says ${ref.crc32}`,
      tileKey,
      url,
    });
  }
  return bytes;
}

function decodeFailure(
  request: LoadRequest,
  ref: PackFileRef,
  error: unknown,
): CityTileStreamError {
  return new CityTileStreamError({
    code: 'DECODE_FAILED',
    message:
      error instanceof SenK3dFormatError || error instanceof Error ? error.message : String(error),
    tileKey: request.tile.key,
    url: joinUrl(request.baseUrl, ref.path),
  });
}

function checkIdentity(
  request: LoadRequest,
  ref: PackFileRef,
  header: { epsg: number; tile: { tx: number; ty: number } },
  cityId: string,
): void {
  if (
    header.epsg !== request.epsg ||
    header.tile.tx !== request.tile.tx ||
    header.tile.ty !== request.tile.ty ||
    cityId !== request.cityId
  ) {
    throw new CityTileStreamError({
      code: 'TILE_MISMATCH',
      message: `file is ${cityId} EPSG:${header.epsg} ${header.tile.tx}_${header.tile.ty}`,
      tileKey: request.tile.key,
      url: joinUrl(request.baseUrl, ref.path),
    });
  }
}

function arrayBytes(...arrays: (ArrayBufferView | null | undefined)[]): number {
  return arrays.reduce((n, a) => n + (a?.byteLength ?? 0), 0);
}

export async function loadTileParts(
  request: LoadRequest,
  fetchFn: FetchLike,
  signal?: AbortSignal,
): Promise<TilePayload> {
  const files = request.tile.files;
  const parts = new Set(request.parts);
  const result: {
    key: string;
    tx: number;
    ty: number;
    terrain?: TerrainPayload;
    ortho?: OrthoPayload;
    mesh?: MeshPayload;
    gi?: GiPayload;
    bytes: number;
  } = { key: request.tile.key, tx: request.tile.tx, ty: request.tile.ty, bytes: 0 };
  const jobs: Promise<void>[] = [];
  if (parts.has('terrain')) {
    jobs.push(
      fetchVerified(fetchFn, request, files.terrain, signal).then((bytes) => {
        let grid: ReturnType<typeof decodeTerrainGrid>;
        try {
          grid = decodeTerrainGrid(bytes);
        } catch (error) {
          throw decodeFailure(request, files.terrain, error);
        }
        checkIdentity(request, files.terrain, grid.header, grid.meta.cityId);
        const mesh = buildTerrainMesh(grid, request.tile);
        result.terrain = {
          originEasting: grid.originEasting,
          originNorthing: grid.originNorthing,
          spacingM: grid.spacingM,
          cols: grid.cols,
          rows: grid.rows,
          minHeightM: grid.minHeightM,
          maxHeightM: grid.maxHeightM,
          heights: grid.heights,
          positions: mesh.positions,
          indices: mesh.indices,
        };
        result.bytes += arrayBytes(grid.heights, mesh.positions, mesh.indices);
      }),
    );
  }
  if (parts.has('ortho')) {
    jobs.push(
      fetchVerified(fetchFn, request, files.ortho, signal).then((jpeg) => {
        if (jpeg[0] !== 0xff || jpeg[1] !== 0xd8) {
          throw decodeFailure(request, files.ortho, new Error('not a JPEG file'));
        }
        result.ortho = { mimeType: 'image/jpeg', jpeg };
        result.bytes += jpeg.byteLength;
      }),
    );
  }
  if (parts.has('mesh')) {
    jobs.push(
      fetchVerified(fetchFn, request, files.mesh, signal).then((bytes) => {
        let tile: ReturnType<typeof decodeCompiledCityTile>;
        try {
          tile = decodeCompiledCityTile(bytes);
        } catch (error) {
          throw decodeFailure(request, files.mesh, error);
        }
        checkIdentity(request, files.mesh, tile.header, tile.meta.cityId);
        const b = tile.buildings;
        result.mesh = {
          buildings: b
            ? {
                positions: b.positions,
                normals: b.normals,
                uvs: b.uvs,
                aFacade: b.aFacade,
                aBldg: b.aBldg,
                indices: b.indices,
                records: b.records,
              }
            : null,
          roads: tile.roads,
          crosswalks: tile.crosswalks,
          curbs: tile.curbs,
          water: tile.water,
          sidewalks: tile.sidewalks,
          railBeds: tile.railBeds,
          instances: tile.instances,
        };
        result.bytes += collectTransferables(result.mesh).reduce((n, buf) => n + buf.byteLength, 0);
      }),
    );
  }
  if (parts.has('gi')) {
    jobs.push(
      fetchVerified(fetchFn, request, files.giProbes, signal).then((bytes) => {
        let gi: ReturnType<typeof decodeGiProbeVolume>;
        try {
          gi = decodeGiProbeVolume(bytes);
        } catch (error) {
          throw decodeFailure(request, files.giProbes, error);
        }
        checkIdentity(request, files.giProbes, gi.header, gi.meta.cityId);
        result.gi = {
          originEasting: gi.originEasting,
          originNorthing: gi.originNorthing,
          originUpTp: gi.originUpTp,
          spacingM: gi.spacingM,
          dims: gi.dims,
          irradiance: gi.irradiance,
          validity: gi.validity,
        };
        result.bytes += arrayBytes(gi.irradiance, gi.validity);
      }),
    );
  }
  await Promise.all(jobs);
  return result;
}

/** Every distinct `ArrayBuffer` reachable from a payload (the postMessage transfer list). */
export function collectTransferables(
  value: unknown,
  out: ArrayBuffer[] = [],
  seen = new Set<ArrayBuffer>(),
): ArrayBuffer[] {
  if (ArrayBuffer.isView(value)) {
    const buf = value.buffer;
    if (buf instanceof ArrayBuffer && !seen.has(buf)) {
      seen.add(buf);
      out.push(buf);
    }
  } else if (Array.isArray(value)) {
    for (const v of value) {
      collectTransferables(v, out, seen);
    }
  } else if (value !== null && typeof value === 'object') {
    for (const v of Object.values(value)) {
      collectTransferables(v, out, seen);
    }
  }
  return out;
}

/** In-process loader with the same contract as the worker (tests, Node tools, SSR checks). */
export class InProcessTileDecoder implements TileDecoder {
  readonly #fetch: FetchLike;

  constructor(fetchFn: FetchLike) {
    this.#fetch = fetchFn;
  }

  load(request: LoadRequest, signal?: AbortSignal): Promise<TilePayload> {
    return loadTileParts(request, this.#fetch, signal);
  }

  dispose(): void {}
}
