/**
 * Compiled city tile = a standard SENK3D v1 kind-1 container (decodable by
 * `@senkiro/city-3d-core` `decodeCityTile` / `decodeSenK3dContainer`) plus two forward-compatible
 * extension chunks that the v1 reader keeps in `unknownChunks`:
 *
 * - `WALK`: sidewalks, footways and pedestrian areas (paving material),
 * - `RAIL`: ground-level railway trackbed corridors (ballast material).
 *
 * Both use exactly the draped-surface payload layout of `ROAD` (u32 vertex count, u32 index count,
 * f32 positions, f32 uvs, u32 indices). This module has no Node dependencies (used by the worker).
 */

import {
  CITY_TILE_SIZE_M,
  type CityTileData,
  type DecodedCityTile,
  type DrapedSurface,
  decodeCityTile,
  decodeSenK3dContainer,
  encodeCityTile,
  encodeSenK3dContainer,
  MAX_ORTHOMETRIC_M,
  MIN_ORTHOMETRIC_M,
  type RawChunk,
  SENK3D_KIND,
  SenK3dFormatError,
  TILE_LOCAL_MARGIN_M,
} from '@senkiro/city-3d-core';

export const SENK3D_EXT_CHUNK = {
  SIDEWALKS: 'WALK',
  RAIL_BEDS: 'RAIL',
} as const;

export interface CompiledCityTileData extends CityTileData {
  readonly sidewalks: DrapedSurface | null;
  readonly railBeds: DrapedSurface | null;
}

export interface DecodedCompiledCityTile extends DecodedCityTile {
  readonly sidewalks: DrapedSurface | null;
  readonly railBeds: DrapedSurface | null;
}

function invalid(message: string): never {
  throw new SenK3dFormatError('INVALID_DATA', message);
}

export function validateDrapedSurface(label: string, s: DrapedSurface): void {
  if (s.positions.length % 3 !== 0) {
    invalid(`${label}: positions length ${s.positions.length} is not a multiple of 3.`);
  }
  const v = s.positions.length / 3;
  const lo = -TILE_LOCAL_MARGIN_M;
  const hi = CITY_TILE_SIZE_M + TILE_LOCAL_MARGIN_M;
  for (let i = 0; i < v; i += 1) {
    const e = s.positions[i * 3] as number;
    const n = s.positions[i * 3 + 1] as number;
    const u = s.positions[i * 3 + 2] as number;
    if (!(e >= lo && e <= hi && n >= lo && n <= hi)) {
      invalid(`${label}: vertex ${i} at (${e}, ${n}) is not tile-local.`);
    }
    if (!(u >= MIN_ORTHOMETRIC_M && u <= MAX_ORTHOMETRIC_M)) {
      invalid(`${label}: vertex ${i} height ${u} m is outside the orthometric range.`);
    }
  }
  if (s.uvs.length !== v * 2 || !s.uvs.every(Number.isFinite)) {
    invalid(`${label}: uvs must hold ${v * 2} finite values.`);
  }
  if (s.indices.length % 3 !== 0 || s.indices.some((i) => i >= v)) {
    invalid(`${label}: indices must be triangles referencing ${v} vertices.`);
  }
}

export function encodeDrapedChunk(type: string, s: DrapedSurface): RawChunk {
  validateDrapedSurface(type, s);
  const v = s.positions.length / 3;
  const payload = new Uint8Array(
    8 + s.positions.byteLength + s.uvs.byteLength + s.indices.byteLength,
  );
  const dv = new DataView(payload.buffer);
  dv.setUint32(0, v, true);
  dv.setUint32(4, s.indices.length, true);
  let o = 8;
  for (const arr of [s.positions, s.uvs, s.indices]) {
    payload.set(new Uint8Array(arr.buffer, arr.byteOffset, arr.byteLength), o);
    o += arr.byteLength;
  }
  return { type, payload };
}

export function decodeDrapedChunk(chunk: RawChunk): DrapedSurface {
  const p = chunk.payload;
  if (p.length < 8) {
    throw new SenK3dFormatError('TRUNCATED', `Chunk ${chunk.type} is too short.`);
  }
  const dv = new DataView(p.buffer, p.byteOffset, p.byteLength);
  const v = dv.getUint32(0, true);
  const n = dv.getUint32(4, true);
  const expected = 8 + v * 12 + v * 8 + n * 4;
  if (p.length !== expected) {
    throw new SenK3dFormatError(
      'INVALID_DATA',
      `Chunk ${chunk.type} is ${p.length} bytes, expected ${expected}.`,
    );
  }
  const copy = (offset: number, bytes: number): ArrayBuffer =>
    p.slice(offset, offset + bytes).buffer;
  const surface: DrapedSurface = {
    positions: new Float32Array(copy(8, v * 12)),
    uvs: new Float32Array(copy(8 + v * 12, v * 8)),
    indices: new Uint32Array(copy(8 + v * 20, n * 4)),
  };
  validateDrapedSurface(chunk.type, surface);
  return surface;
}

/** Encodes a tile with the core codec, then appends the extension chunks. */
export function encodeCompiledCityTile(tile: CompiledCityTileData): Uint8Array {
  const base = encodeCityTile(tile);
  const extras: RawChunk[] = [];
  if (tile.sidewalks) {
    extras.push(encodeDrapedChunk(SENK3D_EXT_CHUNK.SIDEWALKS, tile.sidewalks));
  }
  if (tile.railBeds) {
    extras.push(encodeDrapedChunk(SENK3D_EXT_CHUNK.RAIL_BEDS, tile.railBeds));
  }
  if (extras.length === 0) {
    return base;
  }
  const { chunks } = decodeSenK3dContainer(base, SENK3D_KIND.CITY_TILE);
  return encodeSenK3dContainer(
    { kind: SENK3D_KIND.CITY_TILE, epsg: tile.epsg, tile: tile.tile, packScope: false },
    [...chunks, ...extras],
  );
}

export function decodeCompiledCityTile(input: Uint8Array | ArrayBuffer): DecodedCompiledCityTile {
  const decoded = decodeCityTile(input);
  let sidewalks: DrapedSurface | null = null;
  let railBeds: DrapedSurface | null = null;
  for (const chunk of decoded.unknownChunks) {
    if (chunk.type === SENK3D_EXT_CHUNK.SIDEWALKS) {
      if (sidewalks) {
        throw new SenK3dFormatError('DUPLICATE_CHUNK', 'WALK appears more than once.');
      }
      sidewalks = decodeDrapedChunk(chunk);
    } else if (chunk.type === SENK3D_EXT_CHUNK.RAIL_BEDS) {
      if (railBeds) {
        throw new SenK3dFormatError('DUPLICATE_CHUNK', 'RAIL appears more than once.');
      }
      railBeds = decodeDrapedChunk(chunk);
    }
  }
  return { ...decoded, sidewalks, railBeds };
}
