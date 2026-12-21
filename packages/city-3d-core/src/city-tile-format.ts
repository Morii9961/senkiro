/**
 * SENK3D v1 — compact, city-agnostic binary container for 256 m city tiles and their companion
 * grids. One header layout, three kinds:
 *
 * | kind | file               | content                                                           |
 * |------|--------------------|-------------------------------------------------------------------|
 * | 1    | `tile.senk3d`      | buildings (+ roof/facade UVs, `aFacade`, `aBldg`), draped roads,   |
 * |      |                    | crosswalks, curbs, water, street-light/tree/furniture instances   |
 * | 2    | `terrain.bin`      | regular height grid (orthometric T.P.), 5 m lattice per tile      |
 * | 3    | `gi-probes.bin`    | 3D irradiance probe volume, six directions per probe (ambient cube)|
 *
 * Byte order is little-endian throughout. Header (32 bytes):
 *
 * ```
 *  0  char[6] "SENK3D"          16  u16 EPSG code (6669–6687)
 *  6  u8  format version (1)    18  u16 tile size in metres (256)
 *  7  u8  kind (1, 2, 3)        20  i32 tile x  (easting  / 256, floored)
 *  8  u32 total byte length     24  i32 tile y  (northing / 256, floored)
 * 12  u32 CRC-32 of [32, end)   28  u16 chunk count, 30 u16 flags (bit 0: pack scope)
 * ```
 *
 * Each chunk is `u32 FourCC, u32 payload length`, then the payload padded with zeros to a
 * multiple of four bytes. Readers keep unknown chunks (forward compatibility) and reject
 * duplicates of known ones. Every coordinate in a tile is metres relative to the tile's
 * south-west corner on the zone plane (east, north) plus orthometric height (up); grids carry
 * their absolute plane origin as float64.
 */

import {
  crc32,
  fromHalfFloat,
  isLittleEndianHost,
  toHalfFloat,
  Utf8DecodeError,
  utf8Decode,
  utf8Encode,
} from './binary-utils.ts';
import { CITY_TILE_SIZE_M, type TileIndex } from './city-pack-config.ts';
import { isJprcsEpsg, type JprcsEpsg } from './jprcs.ts';

export const SENK3D_MAGIC = 'SENK3D';
export const SENK3D_FORMAT_VERSION = 1;
export const SENK3D_HEADER_BYTES = 32;
export const SENK3D_CHUNK_HEADER_BYTES = 8;
export const SENK3D_FLAG_PACK_SCOPE = 0x0001;
/** Sentinel for "no string" in string-table references. */
export const SENK3D_NULL_INDEX = 0xffffffff;
const NULL_U16 = 0xffff;

export const SENK3D_KIND = {
  CITY_TILE: 1,
  TERRAIN_GRID: 2,
  GI_PROBE_VOLUME: 3,
} as const;
export type SenK3dKind = (typeof SENK3D_KIND)[keyof typeof SENK3D_KIND];

export const SENK3D_CHUNK = {
  META: 'META',
  STRINGS: 'STRS',
  BUILDINGS: 'BLDG',
  ROADS: 'ROAD',
  CROSSWALKS: 'XWLK',
  CURBS: 'CURB',
  WATER: 'WATR',
  INSTANCES: 'INST',
  TERRAIN: 'TERR',
  GI_PROBES: 'GIPR',
} as const;

/** Horizontal tile-local coordinates may overhang the tile by this much (buildings, curbs). */
export const TILE_LOCAL_MARGIN_M = CITY_TILE_SIZE_M;
/** Plausible orthometric heights in Japan, from deep subway boxes to above Mt Fuji. */
export const MIN_ORTHOMETRIC_M = -500;
export const MAX_ORTHOMETRIC_M = 4_000;
/** Nominal spacing of the per-tile terrain lattice (aligned to absolute multiples on the plane). */
export const TERRAIN_GRID_SPACING_M = 5;

/**
 * Semantic facade/roof classes carried per vertex in `aFacade` and per building. Each maps to one
 * real-photo PBR set in `@senkiro/world-3d-assets` except the glass curtain wall, which the
 * renderer shades with its reflection path and therefore has no texture set.
 */
export const FACADE_CLASSES = [
  { id: 1, key: 'wall_concrete', surface: 'wall', pbrSet: 'wall_concrete' },
  { id: 2, key: 'wall_tile', surface: 'wall', pbrSet: 'wall_tile' },
  { id: 3, key: 'wall_plaster', surface: 'wall', pbrSet: 'wall_plaster' },
  { id: 4, key: 'wall_brick', surface: 'wall', pbrSet: 'wall_brick' },
  { id: 5, key: 'wall_siding', surface: 'wall', pbrSet: 'wall_siding' },
  { id: 6, key: 'roof_concrete', surface: 'roof', pbrSet: 'roof_concrete' },
  { id: 7, key: 'wall_glass_curtain', surface: 'wall', pbrSet: null },
] as const;
export type FacadeClass = (typeof FACADE_CLASSES)[number];
export type FacadeClassId = FacadeClass['id'];
export const FACADE_PBR_SET_IDS = FACADE_CLASSES.flatMap((c) => (c.pbrSet ? [c.pbrSet] : []));

export function isFacadeClassId(value: number): value is FacadeClassId {
  return FACADE_CLASSES.some((c) => c.id === value);
}

export const STREET_INSTANCE_KIND = {
  STREETLIGHT: 1,
  TREE: 2,
  STREET_FURNITURE: 3,
} as const;
export type StreetInstanceKind = (typeof STREET_INSTANCE_KIND)[keyof typeof STREET_INSTANCE_KIND];

/** Ambient-cube directions, in this order, in every GI probe record. */
export const GI_PROBE_DIRECTIONS = ['+east', '-east', '+north', '-north', '+up', '-up'] as const;
export const GI_PROBE_ENCODING_RGB16F_6DIR = 1;

export type SenK3dErrorCode =
  | 'BAD_MAGIC'
  | 'UNSUPPORTED_VERSION'
  | 'KIND_MISMATCH'
  | 'LENGTH_MISMATCH'
  | 'TRUNCATED'
  | 'CRC_MISMATCH'
  | 'BAD_HEADER'
  | 'CHUNK_OUT_OF_BOUNDS'
  | 'DUPLICATE_CHUNK'
  | 'MISSING_CHUNK'
  | 'INVALID_DATA'
  | 'UNSUPPORTED_HOST';

export class SenK3dFormatError extends Error {
  override readonly name = 'SenK3dFormatError';
  readonly code: SenK3dErrorCode;

  constructor(code: SenK3dErrorCode, message: string) {
    super(`[SENK3D ${code}] ${message}`);
    this.code = code;
  }
}

function fail(code: SenK3dErrorCode, message: string): never {
  throw new SenK3dFormatError(code, message);
}

function requireLittleEndianHost(): void {
  if (!isLittleEndianHost()) {
    fail('UNSUPPORTED_HOST', 'SENK3D v1 typed-array copies require a little-endian host.');
  }
}

// --- Public data shapes --------------------------------------------------------------------------

export interface SenK3dMeta {
  readonly cityId: string;
  /** Ids from `CityPackConfig.attributions` covering every source that fed this file. */
  readonly attributionIds: readonly string[];
}

export interface SenK3dHeader {
  readonly formatVersion: number;
  readonly kind: SenK3dKind;
  readonly byteLength: number;
  readonly crc32: number;
  readonly epsg: JprcsEpsg;
  readonly tileSizeM: number;
  readonly tile: TileIndex;
  readonly chunkCount: number;
  readonly flags: number;
  readonly packScope: boolean;
}

export interface RawChunk {
  readonly type: string;
  readonly payload: Uint8Array;
}

export interface BuildingRecord {
  /** PLATEAU `gml:id` (or other stable source id). */
  readonly gmlId: string;
  readonly usage: string | null;
  readonly measuredHeightM: number | null;
  /** Ground level at the footprint, orthometric T.P. metres. */
  readonly groundTpM: number | null;
  readonly storeysAboveGround: number | null;
  readonly facadeClass: FacadeClassId;
  readonly roofClass: FacadeClassId;
  /** Linear-workflow base colour, 0xRRGGBBAA, multiplied with the mean-normalised PBR albedo. */
  readonly baseColorRgba8: number;
}

export interface BuildingMesh {
  /** Tile-local (east, north, up) triples. */
  readonly positions: Float32Array;
  /** snorm8 (x, y, z) per vertex, ENU axes. */
  readonly normals: Int8Array;
  /** Facade UV (u along the wall, v up) or roof UV (east, north), in metres. */
  readonly uvs: Float32Array;
  /** `aFacade`: facade/roof class per vertex. */
  readonly aFacade: Uint8Array;
  /** `aBldg`: index into `records` per vertex. */
  readonly aBldg: Uint32Array;
  readonly indices: Uint32Array;
  readonly records: readonly BuildingRecord[];
}

/** Road, crosswalk, curb or water geometry already draped on the terrain at compile time. */
export interface DrapedSurface {
  readonly positions: Float32Array;
  /** Metres; for crosswalks u runs across the stripes. */
  readonly uvs: Float32Array;
  readonly indices: Uint32Array;
}

export interface StreetInstances {
  readonly positions: Float32Array;
  readonly yawRad: Float32Array;
  readonly scale: Float32Array;
  readonly kind: Uint8Array;
  readonly variant: Uint16Array;
  /** Source feature id per instance (PLATEAU frn/veg gml:id, OSM node id), or `null`. */
  readonly sourceRefs: readonly (string | null)[];
}

export interface CityTileData {
  readonly epsg: JprcsEpsg;
  readonly tile: TileIndex;
  readonly meta: SenK3dMeta;
  readonly buildings: BuildingMesh | null;
  readonly roads: DrapedSurface | null;
  readonly crosswalks: DrapedSurface | null;
  readonly curbs: DrapedSurface | null;
  readonly water: DrapedSurface | null;
  readonly instances: StreetInstances | null;
}

export interface DecodedCityTile extends CityTileData {
  readonly header: SenK3dHeader;
  readonly unknownChunks: readonly RawChunk[];
}

export interface TerrainGridData {
  readonly epsg: JprcsEpsg;
  readonly tile: TileIndex;
  readonly packScope: boolean;
  readonly meta: SenK3dMeta;
  /** Absolute plane coordinates of sample (0, 0). */
  readonly originEasting: number;
  readonly originNorthing: number;
  readonly spacingM: number;
  readonly cols: number;
  readonly rows: number;
  /** Row-major, rows south → north, columns west → east; orthometric T.P.; `NaN` = no data. */
  readonly heights: Float32Array;
}

export interface DecodedTerrainGrid extends TerrainGridData {
  readonly header: SenK3dHeader;
  readonly minHeightM: number;
  readonly maxHeightM: number;
  readonly noDataCount: number;
  readonly unknownChunks: readonly RawChunk[];
}

export interface GiProbeVolumeData {
  readonly epsg: JprcsEpsg;
  readonly tile: TileIndex;
  readonly packScope: boolean;
  readonly meta: SenK3dMeta;
  readonly originEasting: number;
  readonly originNorthing: number;
  /** Orthometric height of probe layer 0. */
  readonly originUpTp: number;
  readonly spacingM: readonly [number, number, number];
  /** Probe counts along east, north, up. */
  readonly dims: readonly [number, number, number];
  /**
   * binary16 RGB irradiance: six direction blocks in `GI_PROBE_DIRECTIONS` order, each holding
   * nx·ny·nz RGB triples with x fastest, then y, then z — one block per `Data3DTexture`.
   */
  readonly irradiance: Uint16Array;
  /** 1 = probe usable, 0 = probe buried in geometry. */
  readonly validity: Uint8Array;
}

export interface DecodedGiProbeVolume extends GiProbeVolumeData {
  readonly header: SenK3dHeader;
  readonly unknownChunks: readonly RawChunk[];
}

// --- Low-level writer / reader -------------------------------------------------------------------

class PayloadWriter {
  readonly #parts: Uint8Array[] = [];
  #length = 0;

  #push(part: Uint8Array): void {
    this.#parts.push(part);
    this.#length += part.length;
  }

  u8(value: number): this {
    this.#push(Uint8Array.of(value));
    return this;
  }

  u16(value: number): this {
    const b = new Uint8Array(2);
    new DataView(b.buffer).setUint16(0, value, true);
    this.#push(b);
    return this;
  }

  u32(value: number): this {
    const b = new Uint8Array(4);
    new DataView(b.buffer).setUint32(0, value, true);
    this.#push(b);
    return this;
  }

  f32(value: number): this {
    const b = new Uint8Array(4);
    new DataView(b.buffer).setFloat32(0, value, true);
    this.#push(b);
    return this;
  }

  f64(value: number): this {
    const b = new Uint8Array(8);
    new DataView(b.buffer).setFloat64(0, value, true);
    this.#push(b);
    return this;
  }

  array(view: ArrayBufferView): this {
    this.#push(new Uint8Array(view.buffer, view.byteOffset, view.byteLength).slice());
    return this;
  }

  pad4(): this {
    const rem = this.#length % 4;
    if (rem !== 0) {
      this.#push(new Uint8Array(4 - rem));
    }
    return this;
  }

  finish(): Uint8Array {
    const out = new Uint8Array(this.#length);
    let offset = 0;
    for (const part of this.#parts) {
      out.set(part, offset);
      offset += part.length;
    }
    return out;
  }
}

class PayloadReader {
  readonly #bytes: Uint8Array;
  readonly #view: DataView;
  readonly #chunk: string;
  #pos = 0;

  constructor(chunk: RawChunk) {
    this.#bytes = chunk.payload;
    this.#view = new DataView(
      chunk.payload.buffer,
      chunk.payload.byteOffset,
      chunk.payload.byteLength,
    );
    this.#chunk = chunk.type;
  }

  #need(bytes: number): number {
    if (!Number.isSafeInteger(bytes) || bytes < 0 || this.#pos + bytes > this.#bytes.length) {
      fail(
        'TRUNCATED',
        `Chunk ${this.#chunk} needs ${bytes} more bytes at offset ${this.#pos} of ${this.#bytes.length}.`,
      );
    }
    const at = this.#pos;
    this.#pos += bytes;
    return at;
  }

  u8(): number {
    return this.#view.getUint8(this.#need(1));
  }

  u16(): number {
    return this.#view.getUint16(this.#need(2), true);
  }

  u32(): number {
    return this.#view.getUint32(this.#need(4), true);
  }

  f32(): number {
    return this.#view.getFloat32(this.#need(4), true);
  }

  f64(): number {
    return this.#view.getFloat64(this.#need(8), true);
  }

  #slice(bytes: number): ArrayBuffer {
    const at = this.#need(bytes);
    return this.#bytes.slice(at, at + bytes).buffer;
  }

  f32Array(count: number): Float32Array {
    return new Float32Array(this.#slice(count * 4));
  }

  u32Array(count: number): Uint32Array {
    return new Uint32Array(this.#slice(count * 4));
  }

  u16Array(count: number): Uint16Array {
    return new Uint16Array(this.#slice(count * 2));
  }

  u8Array(count: number): Uint8Array {
    return new Uint8Array(this.#slice(count));
  }

  i8Array(count: number): Int8Array {
    return new Int8Array(this.#slice(count));
  }

  pad4(): void {
    const rem = this.#pos % 4;
    if (rem !== 0) {
      this.#need(4 - rem);
    }
  }

  expectEnd(): void {
    if (this.#pos !== this.#bytes.length) {
      fail(
        'INVALID_DATA',
        `Chunk ${this.#chunk} has ${this.#bytes.length - this.#pos} unexpected trailing bytes.`,
      );
    }
  }
}

function fourCcToU32(type: string): number {
  if (!/^[A-Z0-9]{4}$/.test(type)) {
    fail(
      'INVALID_DATA',
      `Chunk type ${JSON.stringify(type)} must be four upper-case ASCII characters.`,
    );
  }
  return (
    (type.charCodeAt(0) |
      (type.charCodeAt(1) << 8) |
      (type.charCodeAt(2) << 16) |
      (type.charCodeAt(3) << 24)) >>>
    0
  );
}

function u32ToFourCc(value: number): string {
  return String.fromCharCode(
    value & 0xff,
    (value >>> 8) & 0xff,
    (value >>> 16) & 0xff,
    value >>> 24,
  );
}

interface ContainerHeaderInput {
  readonly kind: SenK3dKind;
  readonly epsg: JprcsEpsg;
  readonly tile: TileIndex;
  readonly packScope: boolean;
}

function assertHeaderInput(input: ContainerHeaderInput): void {
  if (!isJprcsEpsg(input.epsg)) {
    fail('BAD_HEADER', `EPSG:${String(input.epsg)} is not a JGD2011 plane rectangular zone.`);
  }
  for (const [label, value] of [
    ['tile.tx', input.tile.tx],
    ['tile.ty', input.tile.ty],
  ] as const) {
    if (!Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff) {
      fail('BAD_HEADER', `${label} must be a 32-bit integer, got ${String(value)}.`);
    }
  }
}

/** Assembles a SENK3D container from already-encoded chunk payloads. */
export function encodeSenK3dContainer(
  input: ContainerHeaderInput,
  chunks: readonly RawChunk[],
): Uint8Array {
  requireLittleEndianHost();
  assertHeaderInput(input);
  if (chunks.length > 0xffff) {
    fail('INVALID_DATA', 'Too many chunks.');
  }
  let total = SENK3D_HEADER_BYTES;
  for (const chunk of chunks) {
    total += SENK3D_CHUNK_HEADER_BYTES + Math.ceil(chunk.payload.length / 4) * 4;
  }
  const out = new Uint8Array(total);
  const view = new DataView(out.buffer);
  for (let i = 0; i < SENK3D_MAGIC.length; i += 1) {
    out[i] = SENK3D_MAGIC.charCodeAt(i);
  }
  view.setUint8(6, SENK3D_FORMAT_VERSION);
  view.setUint8(7, input.kind);
  view.setUint32(8, total, true);
  view.setUint16(16, input.epsg, true);
  view.setUint16(18, CITY_TILE_SIZE_M, true);
  view.setInt32(20, input.tile.tx, true);
  view.setInt32(24, input.tile.ty, true);
  view.setUint16(28, chunks.length, true);
  view.setUint16(30, input.packScope ? SENK3D_FLAG_PACK_SCOPE : 0, true);
  let offset = SENK3D_HEADER_BYTES;
  for (const chunk of chunks) {
    view.setUint32(offset, fourCcToU32(chunk.type), true);
    view.setUint32(offset + 4, chunk.payload.length, true);
    out.set(chunk.payload, offset + SENK3D_CHUNK_HEADER_BYTES);
    offset += SENK3D_CHUNK_HEADER_BYTES + Math.ceil(chunk.payload.length / 4) * 4;
  }
  view.setUint32(12, crc32(out, SENK3D_HEADER_BYTES, total), true);
  return out;
}

function toBytes(input: Uint8Array | ArrayBuffer): Uint8Array {
  return input instanceof Uint8Array ? input : new Uint8Array(input);
}

/** Parses and validates only the 32-byte header (no CRC); useful for routing by kind. */
export function readSenK3dHeader(input: Uint8Array | ArrayBuffer): SenK3dHeader {
  const bytes = toBytes(input);
  if (bytes.length < SENK3D_HEADER_BYTES) {
    fail(
      'TRUNCATED',
      `File is ${bytes.length} bytes; a SENK3D header needs ${SENK3D_HEADER_BYTES}.`,
    );
  }
  for (let i = 0; i < SENK3D_MAGIC.length; i += 1) {
    if (bytes[i] !== SENK3D_MAGIC.charCodeAt(i)) {
      fail('BAD_MAGIC', 'File does not start with "SENK3D".');
    }
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const formatVersion = view.getUint8(6);
  if (formatVersion !== SENK3D_FORMAT_VERSION) {
    fail(
      'UNSUPPORTED_VERSION',
      `Format version ${formatVersion} is not supported (expected ${SENK3D_FORMAT_VERSION}).`,
    );
  }
  const kind = view.getUint8(7);
  if (kind !== 1 && kind !== 2 && kind !== 3) {
    fail('BAD_HEADER', `Unknown SENK3D kind ${kind}.`);
  }
  const epsg = view.getUint16(16, true);
  if (!isJprcsEpsg(epsg)) {
    fail('BAD_HEADER', `EPSG:${epsg} is not a JGD2011 plane rectangular zone.`);
  }
  const tileSizeM = view.getUint16(18, true);
  if (tileSizeM !== CITY_TILE_SIZE_M) {
    fail('BAD_HEADER', `Tile size ${tileSizeM} m is not the v1 tile size ${CITY_TILE_SIZE_M} m.`);
  }
  const flags = view.getUint16(30, true);
  if ((flags & ~SENK3D_FLAG_PACK_SCOPE) !== 0) {
    fail('BAD_HEADER', `Unknown header flags 0x${flags.toString(16)}.`);
  }
  return {
    formatVersion,
    kind,
    byteLength: view.getUint32(8, true),
    crc32: view.getUint32(12, true),
    epsg,
    tileSizeM,
    tile: { tx: view.getInt32(20, true), ty: view.getInt32(24, true) },
    chunkCount: view.getUint16(28, true),
    flags,
    packScope: (flags & SENK3D_FLAG_PACK_SCOPE) !== 0,
  };
}

/** Full container validation: header, exact length, CRC-32 and chunk bounds. */
export function decodeSenK3dContainer(
  input: Uint8Array | ArrayBuffer,
  expectedKind?: SenK3dKind,
): { header: SenK3dHeader; chunks: RawChunk[] } {
  requireLittleEndianHost();
  const bytes = toBytes(input);
  const header = readSenK3dHeader(bytes);
  if (expectedKind !== undefined && header.kind !== expectedKind) {
    fail('KIND_MISMATCH', `Expected SENK3D kind ${expectedKind}, found ${header.kind}.`);
  }
  if (header.byteLength !== bytes.length) {
    fail(
      bytes.length < header.byteLength ? 'TRUNCATED' : 'LENGTH_MISMATCH',
      `Header declares ${header.byteLength} bytes but ${bytes.length} were supplied.`,
    );
  }
  const actualCrc = crc32(bytes, SENK3D_HEADER_BYTES, bytes.length);
  if (actualCrc !== header.crc32) {
    fail(
      'CRC_MISMATCH',
      `CRC-32 0x${actualCrc.toString(16)} does not match header 0x${header.crc32.toString(16)}.`,
    );
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const chunks: RawChunk[] = [];
  let offset = SENK3D_HEADER_BYTES;
  for (let i = 0; i < header.chunkCount; i += 1) {
    if (offset + SENK3D_CHUNK_HEADER_BYTES > bytes.length) {
      fail('CHUNK_OUT_OF_BOUNDS', `Chunk ${i} header starts past the end of the file.`);
    }
    const type = u32ToFourCc(view.getUint32(offset, true));
    const length = view.getUint32(offset + 4, true);
    const start = offset + SENK3D_CHUNK_HEADER_BYTES;
    const padded = Math.ceil(length / 4) * 4;
    if (start + padded > bytes.length) {
      fail('CHUNK_OUT_OF_BOUNDS', `Chunk ${type} (${length} bytes) runs past the end of the file.`);
    }
    chunks.push({ type, payload: bytes.slice(start, start + length) });
    offset = start + padded;
  }
  if (offset !== bytes.length) {
    fail('LENGTH_MISMATCH', `${bytes.length - offset} bytes follow the last declared chunk.`);
  }
  return { header, chunks };
}

const KNOWN_CHUNKS_BY_KIND: Record<SenK3dKind, readonly string[]> = {
  1: ['META', 'STRS', 'BLDG', 'ROAD', 'XWLK', 'CURB', 'WATR', 'INST'],
  2: ['META', 'TERR'],
  3: ['META', 'GIPR'],
};

function splitChunks(
  kind: SenK3dKind,
  chunks: readonly RawChunk[],
): { known: Map<string, RawChunk>; unknown: RawChunk[] } {
  const known = new Map<string, RawChunk>();
  const unknown: RawChunk[] = [];
  for (const chunk of chunks) {
    if (KNOWN_CHUNKS_BY_KIND[kind].includes(chunk.type)) {
      if (known.has(chunk.type)) {
        fail('DUPLICATE_CHUNK', `Chunk ${chunk.type} appears more than once.`);
      }
      known.set(chunk.type, chunk);
    } else {
      unknown.push(chunk);
    }
  }
  return { known, unknown };
}

// --- META / STRS ----------------------------------------------------------------------------------

const CITY_ID_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;

function assertMeta(meta: SenK3dMeta): void {
  if (!CITY_ID_PATTERN.test(meta.cityId)) {
    fail('INVALID_DATA', `META.cityId ${JSON.stringify(meta.cityId)} is not a kebab-case id.`);
  }
  if (
    !Array.isArray(meta.attributionIds) ||
    meta.attributionIds.length === 0 ||
    !meta.attributionIds.every((id) => typeof id === 'string' && id.length > 0)
  ) {
    fail('INVALID_DATA', 'META.attributionIds must list at least one source attribution id.');
  }
}

function encodeMeta(meta: SenK3dMeta): RawChunk {
  assertMeta(meta);
  const json = JSON.stringify({ cityId: meta.cityId, attributionIds: [...meta.attributionIds] });
  return { type: SENK3D_CHUNK.META, payload: utf8Encode(json) };
}

function decodeMeta(chunk: RawChunk | undefined): SenK3dMeta {
  if (!chunk) {
    fail('MISSING_CHUNK', 'Required META chunk is missing.');
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(utf8Decode(chunk.payload));
  } catch (error) {
    const reason =
      error instanceof Utf8DecodeError || error instanceof SyntaxError
        ? error.message
        : String(error);
    fail('INVALID_DATA', `META is not valid UTF-8 JSON: ${reason}`);
  }
  if (typeof parsed !== 'object' || parsed === null) {
    fail('INVALID_DATA', 'META must be a JSON object.');
  }
  const record = parsed as Record<string, unknown>;
  const meta: SenK3dMeta = {
    cityId: typeof record.cityId === 'string' ? record.cityId : '',
    attributionIds: Array.isArray(record.attributionIds)
      ? (record.attributionIds as unknown[]).map((v) => (typeof v === 'string' ? v : ''))
      : [],
  };
  assertMeta(meta);
  return meta;
}

class StringTableBuilder {
  readonly #index = new Map<string, number>();
  readonly #values: string[] = [];

  ref(value: string | null): number {
    if (value === null) {
      return SENK3D_NULL_INDEX;
    }
    const existing = this.#index.get(value);
    if (existing !== undefined) {
      return existing;
    }
    const id = this.#values.length;
    this.#values.push(value);
    this.#index.set(value, id);
    return id;
  }

  get size(): number {
    return this.#values.length;
  }

  encode(): RawChunk {
    const encoded = this.#values.map(utf8Encode);
    const offsets = new Uint32Array(encoded.length + 1);
    let total = 0;
    encoded.forEach((bytes, i) => {
      offsets[i] = total;
      total += bytes.length;
    });
    offsets[encoded.length] = total;
    const w = new PayloadWriter().u32(encoded.length).array(offsets);
    for (const bytes of encoded) {
      w.array(bytes);
    }
    return { type: SENK3D_CHUNK.STRINGS, payload: w.finish() };
  }
}

function decodeStrings(chunk: RawChunk | undefined): string[] {
  if (!chunk) {
    return [];
  }
  const r = new PayloadReader(chunk);
  const count = r.u32();
  const offsets = r.u32Array(count + 1);
  const data = r.u8Array(chunk.payload.length - 4 - (count + 1) * 4);
  r.expectEnd();
  const out: string[] = [];
  for (let i = 0; i < count; i += 1) {
    const start = offsets[i] as number;
    const end = offsets[i + 1] as number;
    if (start > end || end > data.length) {
      fail(
        'INVALID_DATA',
        `String ${i} has offsets ${start}..${end} outside ${data.length} bytes.`,
      );
    }
    try {
      out.push(utf8Decode(data, start, end));
    } catch (error) {
      fail(
        'INVALID_DATA',
        `String ${i}: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }
  if (offsets[count] !== data.length) {
    fail('INVALID_DATA', 'String table length does not match its final offset.');
  }
  return out;
}

function resolveString(strings: readonly string[], index: number, label: string): string | null {
  if (index === SENK3D_NULL_INDEX) {
    return null;
  }
  const value = strings[index];
  if (value === undefined) {
    fail(
      'INVALID_DATA',
      `${label} references string ${index} but the table has ${strings.length}.`,
    );
  }
  return value;
}

// --- Geometry validation --------------------------------------------------------------------------

function assertTileLocalPositions(label: string, positions: Float32Array): number {
  if (positions.length % 3 !== 0) {
    fail('INVALID_DATA', `${label}: positions length ${positions.length} is not a multiple of 3.`);
  }
  const lo = -TILE_LOCAL_MARGIN_M;
  const hi = CITY_TILE_SIZE_M + TILE_LOCAL_MARGIN_M;
  for (let i = 0; i < positions.length; i += 3) {
    const e = positions[i] as number;
    const n = positions[i + 1] as number;
    const u = positions[i + 2] as number;
    if (!(e >= lo && e <= hi && n >= lo && n <= hi)) {
      fail(
        'INVALID_DATA',
        `${label}: vertex ${i / 3} at (${e}, ${n}) is not tile-local (allowed ${lo}..${hi} m); absolute plane coordinates must not be written into tiles.`,
      );
    }
    if (!(u >= MIN_ORTHOMETRIC_M && u <= MAX_ORTHOMETRIC_M)) {
      fail(
        'INVALID_DATA',
        `${label}: vertex ${i / 3} height ${u} m is outside the orthometric range.`,
      );
    }
  }
  return positions.length / 3;
}

function assertTriangleIndices(label: string, indices: Uint32Array, vertexCount: number): void {
  if (indices.length % 3 !== 0) {
    fail('INVALID_DATA', `${label}: index count ${indices.length} is not a multiple of 3.`);
  }
  for (let i = 0; i < indices.length; i += 1) {
    if ((indices[i] as number) >= vertexCount) {
      fail(
        'INVALID_DATA',
        `${label}: index ${i} = ${indices[i]} exceeds vertex count ${vertexCount}.`,
      );
    }
  }
}

function assertFiniteArray(label: string, values: Float32Array): void {
  for (let i = 0; i < values.length; i += 1) {
    if (!Number.isFinite(values[i])) {
      fail('INVALID_DATA', `${label}[${i}] is not finite.`);
    }
  }
}

function assertLength(label: string, actual: number, expected: number): void {
  if (actual !== expected) {
    fail('INVALID_DATA', `${label} has ${actual} values, expected ${expected}.`);
  }
}

function nullableFloat(value: number | null): number {
  return value === null ? Number.NaN : value;
}

function floatOrNull(value: number): number | null {
  return Number.isNaN(value) ? null : value;
}

// --- BLDG -----------------------------------------------------------------------------------------

/** Size of one building record at the end of the BLDG chunk. */
export const BUILDING_RECORD_BYTES = 24;

function validateBuildings(mesh: BuildingMesh): void {
  const v = assertTileLocalPositions('BLDG', mesh.positions);
  assertLength('BLDG.normals', mesh.normals.length, v * 3);
  assertLength('BLDG.uvs', mesh.uvs.length, v * 2);
  assertFiniteArray('BLDG.uvs', mesh.uvs);
  assertLength('BLDG.aFacade', mesh.aFacade.length, v);
  assertLength('BLDG.aBldg', mesh.aBldg.length, v);
  assertTriangleIndices('BLDG', mesh.indices, v);
  for (let i = 0; i < v; i += 1) {
    if (!isFacadeClassId(mesh.aFacade[i] as number)) {
      fail('INVALID_DATA', `BLDG.aFacade[${i}] = ${mesh.aFacade[i]} is not a facade class.`);
    }
    if ((mesh.aBldg[i] as number) >= mesh.records.length) {
      fail(
        'INVALID_DATA',
        `BLDG.aBldg[${i}] = ${mesh.aBldg[i]} exceeds ${mesh.records.length} buildings.`,
      );
    }
  }
  mesh.records.forEach((rec, i) => {
    if (rec.gmlId.length === 0) {
      fail('INVALID_DATA', `Building ${i} has an empty gmlId.`);
    }
    if (!isFacadeClassId(rec.facadeClass) || !isFacadeClassId(rec.roofClass)) {
      fail('INVALID_DATA', `Building ${rec.gmlId} has an invalid facade/roof class.`);
    }
    for (const [label, value] of [
      ['measuredHeightM', rec.measuredHeightM],
      ['groundTpM', rec.groundTpM],
    ] as const) {
      if (value !== null && !Number.isFinite(value)) {
        fail('INVALID_DATA', `Building ${rec.gmlId} ${label} must be finite or null.`);
      }
    }
    if (
      rec.storeysAboveGround !== null &&
      (!Number.isInteger(rec.storeysAboveGround) ||
        rec.storeysAboveGround < 0 ||
        rec.storeysAboveGround >= NULL_U16)
    ) {
      fail('INVALID_DATA', `Building ${rec.gmlId} storeysAboveGround is out of range.`);
    }
    if (
      !Number.isInteger(rec.baseColorRgba8) ||
      rec.baseColorRgba8 < 0 ||
      rec.baseColorRgba8 > 0xffffffff
    ) {
      fail(
        'INVALID_DATA',
        `Building ${rec.gmlId} baseColorRgba8 must be a 32-bit unsigned integer.`,
      );
    }
  });
}

function encodeBuildings(mesh: BuildingMesh, strings: StringTableBuilder): RawChunk {
  validateBuildings(mesh);
  const w = new PayloadWriter()
    .u32(mesh.positions.length / 3)
    .u32(mesh.indices.length)
    .u32(mesh.records.length)
    .u32(0)
    .array(mesh.positions)
    .array(mesh.normals)
    .pad4()
    .array(mesh.uvs)
    .array(mesh.aFacade)
    .pad4()
    .array(mesh.aBldg)
    .array(mesh.indices);
  for (const rec of mesh.records) {
    w.u32(strings.ref(rec.gmlId))
      .u32(strings.ref(rec.usage))
      .f32(nullableFloat(rec.measuredHeightM))
      .f32(nullableFloat(rec.groundTpM))
      .u32(rec.baseColorRgba8)
      .u16(rec.storeysAboveGround ?? NULL_U16)
      .u8(rec.facadeClass)
      .u8(rec.roofClass);
  }
  return { type: SENK3D_CHUNK.BUILDINGS, payload: w.finish() };
}

function decodeBuildings(chunk: RawChunk, strings: readonly string[]): BuildingMesh {
  const r = new PayloadReader(chunk);
  const vertexCount = r.u32();
  const indexCount = r.u32();
  const buildingCount = r.u32();
  if (r.u32() !== 0) {
    fail('INVALID_DATA', 'BLDG reserved field must be zero.');
  }
  const positions = r.f32Array(vertexCount * 3);
  const normals = r.i8Array(vertexCount * 3);
  r.pad4();
  const uvs = r.f32Array(vertexCount * 2);
  const aFacade = r.u8Array(vertexCount);
  r.pad4();
  const aBldg = r.u32Array(vertexCount);
  const indices = r.u32Array(indexCount);
  const records: BuildingRecord[] = [];
  for (let i = 0; i < buildingCount; i += 1) {
    const gmlId = resolveString(strings, r.u32(), `Building ${i} gmlId`);
    if (gmlId === null) {
      fail('INVALID_DATA', `Building ${i} has no gmlId.`);
    }
    const usage = resolveString(strings, r.u32(), `Building ${i} usage`);
    const measuredHeightM = floatOrNull(r.f32());
    const groundTpM = floatOrNull(r.f32());
    const baseColorRgba8 = r.u32();
    const storeys = r.u16();
    const facadeClass = r.u8();
    const roofClass = r.u8();
    if (!isFacadeClassId(facadeClass) || !isFacadeClassId(roofClass)) {
      fail('INVALID_DATA', `Building ${gmlId} has an invalid facade/roof class.`);
    }
    records.push({
      gmlId,
      usage,
      measuredHeightM,
      groundTpM,
      storeysAboveGround: storeys === NULL_U16 ? null : storeys,
      facadeClass,
      roofClass,
      baseColorRgba8,
    });
  }
  r.expectEnd();
  const mesh: BuildingMesh = { positions, normals, uvs, aFacade, aBldg, indices, records };
  validateBuildings(mesh);
  return mesh;
}

// --- Draped surfaces -------------------------------------------------------------------------------

function validateDraped(label: string, surface: DrapedSurface): void {
  const v = assertTileLocalPositions(label, surface.positions);
  assertLength(`${label}.uvs`, surface.uvs.length, v * 2);
  assertFiniteArray(`${label}.uvs`, surface.uvs);
  assertTriangleIndices(label, surface.indices, v);
}

function encodeDraped(type: string, surface: DrapedSurface): RawChunk {
  validateDraped(type, surface);
  const payload = new PayloadWriter()
    .u32(surface.positions.length / 3)
    .u32(surface.indices.length)
    .array(surface.positions)
    .array(surface.uvs)
    .array(surface.indices)
    .finish();
  return { type, payload };
}

function decodeDraped(chunk: RawChunk): DrapedSurface {
  const r = new PayloadReader(chunk);
  const vertexCount = r.u32();
  const indexCount = r.u32();
  const surface: DrapedSurface = {
    positions: r.f32Array(vertexCount * 3),
    uvs: r.f32Array(vertexCount * 2),
    indices: r.u32Array(indexCount),
  };
  r.expectEnd();
  validateDraped(chunk.type, surface);
  return surface;
}

// --- INST -------------------------------------------------------------------------------------------

const INSTANCE_KINDS = new Set<number>(Object.values(STREET_INSTANCE_KIND));

function validateInstances(set: StreetInstances): void {
  const n = assertTileLocalPositions('INST', set.positions);
  assertLength('INST.yawRad', set.yawRad.length, n);
  assertLength('INST.scale', set.scale.length, n);
  assertLength('INST.kind', set.kind.length, n);
  assertLength('INST.variant', set.variant.length, n);
  assertLength('INST.sourceRefs', set.sourceRefs.length, n);
  assertFiniteArray('INST.yawRad', set.yawRad);
  for (let i = 0; i < n; i += 1) {
    const s = set.scale[i] as number;
    if (!(Number.isFinite(s) && s > 0)) {
      fail('INVALID_DATA', `INST.scale[${i}] must be a positive finite number.`);
    }
    if (!INSTANCE_KINDS.has(set.kind[i] as number)) {
      fail('INVALID_DATA', `INST.kind[${i}] = ${set.kind[i]} is not a street instance kind.`);
    }
  }
}

function encodeInstances(set: StreetInstances, strings: StringTableBuilder): RawChunk {
  validateInstances(set);
  const refs = Uint32Array.from(set.sourceRefs, (ref) => strings.ref(ref));
  const payload = new PayloadWriter()
    .u32(set.kind.length)
    .array(set.positions)
    .array(set.yawRad)
    .array(set.scale)
    .array(set.kind)
    .pad4()
    .array(set.variant)
    .pad4()
    .array(refs)
    .finish();
  return { type: SENK3D_CHUNK.INSTANCES, payload };
}

function decodeInstances(chunk: RawChunk, strings: readonly string[]): StreetInstances {
  const r = new PayloadReader(chunk);
  const n = r.u32();
  const positions = r.f32Array(n * 3);
  const yawRad = r.f32Array(n);
  const scale = r.f32Array(n);
  const kind = r.u8Array(n);
  r.pad4();
  const variant = r.u16Array(n);
  r.pad4();
  const refs = r.u32Array(n);
  r.expectEnd();
  const sourceRefs = Array.from(refs, (ref, i) =>
    resolveString(strings, ref, `INST[${i}].sourceRef`),
  );
  const set: StreetInstances = { positions, yawRad, scale, kind, variant, sourceRefs };
  validateInstances(set);
  return set;
}

// --- City tile (kind 1) -------------------------------------------------------------------------------

const DRAPED_FIELDS = [
  ['roads', SENK3D_CHUNK.ROADS],
  ['crosswalks', SENK3D_CHUNK.CROSSWALKS],
  ['curbs', SENK3D_CHUNK.CURBS],
  ['water', SENK3D_CHUNK.WATER],
] as const;

export function encodeCityTile(tile: CityTileData): Uint8Array {
  const strings = new StringTableBuilder();
  const body: RawChunk[] = [];
  if (tile.buildings) {
    body.push(encodeBuildings(tile.buildings, strings));
  }
  for (const [field, type] of DRAPED_FIELDS) {
    const surface = tile[field];
    if (surface) {
      body.push(encodeDraped(type, surface));
    }
  }
  if (tile.instances) {
    body.push(encodeInstances(tile.instances, strings));
  }
  const chunks: RawChunk[] = [encodeMeta(tile.meta)];
  if (strings.size > 0) {
    chunks.push(strings.encode());
  }
  chunks.push(...body);
  return encodeSenK3dContainer(
    { kind: SENK3D_KIND.CITY_TILE, epsg: tile.epsg, tile: tile.tile, packScope: false },
    chunks,
  );
}

export function decodeCityTile(input: Uint8Array | ArrayBuffer): DecodedCityTile {
  const { header, chunks } = decodeSenK3dContainer(input, SENK3D_KIND.CITY_TILE);
  if (header.packScope) {
    fail('BAD_HEADER', 'City tiles cannot carry the pack-scope flag.');
  }
  const { known, unknown } = splitChunks(SENK3D_KIND.CITY_TILE, chunks);
  const meta = decodeMeta(known.get(SENK3D_CHUNK.META));
  const strings = decodeStrings(known.get(SENK3D_CHUNK.STRINGS));
  const bldg = known.get(SENK3D_CHUNK.BUILDINGS);
  const inst = known.get(SENK3D_CHUNK.INSTANCES);
  const draped = (type: string): DrapedSurface | null => {
    const chunk = known.get(type);
    return chunk ? decodeDraped(chunk) : null;
  };
  return {
    header,
    epsg: header.epsg,
    tile: header.tile,
    meta,
    buildings: bldg ? decodeBuildings(bldg, strings) : null,
    roads: draped(SENK3D_CHUNK.ROADS),
    crosswalks: draped(SENK3D_CHUNK.CROSSWALKS),
    curbs: draped(SENK3D_CHUNK.CURBS),
    water: draped(SENK3D_CHUNK.WATER),
    instances: inst ? decodeInstances(inst, strings) : null,
    unknownChunks: unknown,
  };
}

// --- Terrain grid (kind 2) ----------------------------------------------------------------------------

export interface TerrainLattice {
  readonly originEasting: number;
  readonly originNorthing: number;
  readonly spacingM: number;
  readonly cols: number;
  readonly rows: number;
}

/**
 * The per-tile terrain lattice: samples sit on absolute multiples of `spacingM` on the zone plane
 * and the lattice covers the whole tile, so neighbouring tiles share identical edge samples.
 */
export function terrainLatticeForTile(
  tile: TileIndex,
  spacingM: number = TERRAIN_GRID_SPACING_M,
): TerrainLattice {
  if (!(spacingM > 0)) {
    fail('INVALID_DATA', 'Terrain spacing must be positive.');
  }
  const minE = tile.tx * CITY_TILE_SIZE_M;
  const minN = tile.ty * CITY_TILE_SIZE_M;
  const originEasting = Math.floor(minE / spacingM) * spacingM;
  const originNorthing = Math.floor(minN / spacingM) * spacingM;
  const lastE = Math.ceil((minE + CITY_TILE_SIZE_M) / spacingM) * spacingM;
  const lastN = Math.ceil((minN + CITY_TILE_SIZE_M) / spacingM) * spacingM;
  return {
    originEasting,
    originNorthing,
    spacingM,
    cols: Math.round((lastE - originEasting) / spacingM) + 1,
    rows: Math.round((lastN - originNorthing) / spacingM) + 1,
  };
}

function terrainStats(grid: TerrainGridData): { min: number; max: number; noData: number } {
  let min = Number.POSITIVE_INFINITY;
  let max = Number.NEGATIVE_INFINITY;
  let noData = 0;
  for (let i = 0; i < grid.heights.length; i += 1) {
    const h = grid.heights[i] as number;
    if (Number.isNaN(h)) {
      noData += 1;
    } else {
      min = Math.min(min, h);
      max = Math.max(max, h);
    }
  }
  return { min, max, noData };
}

function validateTerrain(grid: TerrainGridData): void {
  for (const [label, value] of [
    ['originEasting', grid.originEasting],
    ['originNorthing', grid.originNorthing],
  ] as const) {
    if (!Number.isFinite(value)) {
      fail('INVALID_DATA', `TERR.${label} must be finite.`);
    }
  }
  if (!(Number.isFinite(grid.spacingM) && grid.spacingM > 0)) {
    fail('INVALID_DATA', 'TERR.spacingM must be positive.');
  }
  if (
    !Number.isInteger(grid.cols) ||
    !Number.isInteger(grid.rows) ||
    grid.cols < 2 ||
    grid.rows < 2
  ) {
    fail('INVALID_DATA', `TERR grid ${grid.cols}×${grid.rows} must be at least 2×2.`);
  }
  assertLength('TERR.heights', grid.heights.length, grid.cols * grid.rows);
  for (let i = 0; i < grid.heights.length; i += 1) {
    const h = grid.heights[i] as number;
    if (!Number.isNaN(h) && !(h >= MIN_ORTHOMETRIC_M && h <= MAX_ORTHOMETRIC_M)) {
      fail('INVALID_DATA', `TERR.heights[${i}] = ${h} is outside the orthometric range.`);
    }
  }
}

export function encodeTerrainGrid(grid: TerrainGridData): Uint8Array {
  validateTerrain(grid);
  const stats = terrainStats(grid);
  const terr = new PayloadWriter()
    .f64(grid.originEasting)
    .f64(grid.originNorthing)
    .f32(grid.spacingM)
    .u32(grid.cols)
    .u32(grid.rows)
    .f32(stats.noData === grid.heights.length ? Number.NaN : stats.min)
    .f32(stats.noData === grid.heights.length ? Number.NaN : stats.max)
    .u32(stats.noData)
    .array(grid.heights)
    .finish();
  return encodeSenK3dContainer(
    { kind: SENK3D_KIND.TERRAIN_GRID, epsg: grid.epsg, tile: grid.tile, packScope: grid.packScope },
    [encodeMeta(grid.meta), { type: SENK3D_CHUNK.TERRAIN, payload: terr }],
  );
}

export function decodeTerrainGrid(input: Uint8Array | ArrayBuffer): DecodedTerrainGrid {
  const { header, chunks } = decodeSenK3dContainer(input, SENK3D_KIND.TERRAIN_GRID);
  const { known, unknown } = splitChunks(SENK3D_KIND.TERRAIN_GRID, chunks);
  const meta = decodeMeta(known.get(SENK3D_CHUNK.META));
  const terr = known.get(SENK3D_CHUNK.TERRAIN);
  if (!terr) {
    fail('MISSING_CHUNK', 'Terrain file has no TERR chunk.');
  }
  const r = new PayloadReader(terr);
  const originEasting = r.f64();
  const originNorthing = r.f64();
  const spacingM = r.f32();
  const cols = r.u32();
  const rows = r.u32();
  const storedMin = r.f32();
  const storedMax = r.f32();
  const storedNoData = r.u32();
  if (cols * rows > 64 * 1024 * 1024) {
    fail('INVALID_DATA', `TERR grid ${cols}×${rows} is implausibly large.`);
  }
  const heights = r.f32Array(cols * rows);
  r.expectEnd();
  const grid: TerrainGridData = {
    epsg: header.epsg,
    tile: header.tile,
    packScope: header.packScope,
    meta,
    originEasting,
    originNorthing,
    spacingM,
    cols,
    rows,
    heights,
  };
  validateTerrain(grid);
  const stats = terrainStats(grid);
  const sameFloat = (a: number, b: number): boolean =>
    (Number.isNaN(a) && Number.isNaN(b)) || Math.fround(a) === Math.fround(b);
  const allNoData = stats.noData === heights.length;
  if (
    stats.noData !== storedNoData ||
    !sameFloat(storedMin, allNoData ? Number.NaN : stats.min) ||
    !sameFloat(storedMax, allNoData ? Number.NaN : stats.max)
  ) {
    fail('INVALID_DATA', 'TERR summary (min/max/no-data count) does not match the samples.');
  }
  return {
    ...grid,
    header,
    minHeightM: storedMin,
    maxHeightM: storedMax,
    noDataCount: storedNoData,
    unknownChunks: unknown,
  };
}

export class TerrainSampleError extends Error {
  override readonly name = 'TerrainSampleError';
}

/** Bilinear height at absolute plane coordinates; throws outside the grid or next to no-data. */
export function sampleTerrainHeight(
  grid: TerrainGridData,
  easting: number,
  northing: number,
): number {
  const fx = (easting - grid.originEasting) / grid.spacingM;
  const fy = (northing - grid.originNorthing) / grid.spacingM;
  if (!(fx >= 0 && fy >= 0 && fx <= grid.cols - 1 && fy <= grid.rows - 1)) {
    throw new TerrainSampleError(`(${easting}, ${northing}) lies outside the terrain grid.`);
  }
  const x0 = Math.min(Math.floor(fx), grid.cols - 2);
  const y0 = Math.min(Math.floor(fy), grid.rows - 2);
  const tx = fx - x0;
  const ty = fy - y0;
  const at = (x: number, y: number): number => grid.heights[y * grid.cols + x] as number;
  const h00 = at(x0, y0);
  const h10 = at(x0 + 1, y0);
  const h01 = at(x0, y0 + 1);
  const h11 = at(x0 + 1, y0 + 1);
  if ([h00, h10, h01, h11].some(Number.isNaN)) {
    throw new TerrainSampleError(`Terrain has no data around (${easting}, ${northing}).`);
  }
  return h00 * (1 - tx) * (1 - ty) + h10 * tx * (1 - ty) + h01 * (1 - tx) * ty + h11 * tx * ty;
}

// --- GI probe volume (kind 3) --------------------------------------------------------------------------

function probeCount(dims: readonly [number, number, number]): number {
  return dims[0] * dims[1] * dims[2];
}

function validateGi(volume: GiProbeVolumeData): void {
  for (const [label, value] of [
    ['originEasting', volume.originEasting],
    ['originNorthing', volume.originNorthing],
    ['originUpTp', volume.originUpTp],
  ] as const) {
    if (!Number.isFinite(value)) {
      fail('INVALID_DATA', `GIPR.${label} must be finite.`);
    }
  }
  if (!(volume.originUpTp >= MIN_ORTHOMETRIC_M && volume.originUpTp <= MAX_ORTHOMETRIC_M)) {
    fail('INVALID_DATA', 'GIPR.originUpTp is outside the orthometric range.');
  }
  if (volume.spacingM.length !== 3 || !volume.spacingM.every((s) => Number.isFinite(s) && s > 0)) {
    fail('INVALID_DATA', 'GIPR.spacingM must hold three positive values.');
  }
  if (
    volume.dims.length !== 3 ||
    !volume.dims.every((d) => Number.isInteger(d) && d >= 1 && d <= 4096)
  ) {
    fail('INVALID_DATA', 'GIPR.dims must hold three integers in 1..4096.');
  }
  const n = probeCount(volume.dims);
  assertLength('GIPR.irradiance', volume.irradiance.length, n * GI_PROBE_DIRECTIONS.length * 3);
  assertLength('GIPR.validity', volume.validity.length, n);
  for (let i = 0; i < volume.irradiance.length; i += 1) {
    const bits = volume.irradiance[i] as number;
    if ((bits & 0x8000) !== 0 && bits !== 0x8000) {
      fail('INVALID_DATA', `GIPR.irradiance[${i}] is negative.`);
    }
    if ((bits & 0x7c00) === 0x7c00) {
      fail('INVALID_DATA', `GIPR.irradiance[${i}] is NaN or infinite.`);
    }
  }
  for (let i = 0; i < n; i += 1) {
    const v = volume.validity[i] as number;
    if (v !== 0 && v !== 1) {
      fail('INVALID_DATA', `GIPR.validity[${i}] = ${v} must be 0 or 1.`);
    }
  }
}

export function encodeGiProbeVolume(volume: GiProbeVolumeData): Uint8Array {
  validateGi(volume);
  const payload = new PayloadWriter()
    .f64(volume.originEasting)
    .f64(volume.originNorthing)
    .f32(volume.originUpTp)
    .f32(volume.spacingM[0])
    .f32(volume.spacingM[1])
    .f32(volume.spacingM[2])
    .u32(volume.dims[0])
    .u32(volume.dims[1])
    .u32(volume.dims[2])
    .u32(GI_PROBE_ENCODING_RGB16F_6DIR)
    .array(volume.irradiance)
    .array(volume.validity)
    .finish();
  return encodeSenK3dContainer(
    {
      kind: SENK3D_KIND.GI_PROBE_VOLUME,
      epsg: volume.epsg,
      tile: volume.tile,
      packScope: volume.packScope,
    },
    [encodeMeta(volume.meta), { type: SENK3D_CHUNK.GI_PROBES, payload }],
  );
}

export function decodeGiProbeVolume(input: Uint8Array | ArrayBuffer): DecodedGiProbeVolume {
  const { header, chunks } = decodeSenK3dContainer(input, SENK3D_KIND.GI_PROBE_VOLUME);
  const { known, unknown } = splitChunks(SENK3D_KIND.GI_PROBE_VOLUME, chunks);
  const meta = decodeMeta(known.get(SENK3D_CHUNK.META));
  const gipr = known.get(SENK3D_CHUNK.GI_PROBES);
  if (!gipr) {
    fail('MISSING_CHUNK', 'GI probe file has no GIPR chunk.');
  }
  const r = new PayloadReader(gipr);
  const originEasting = r.f64();
  const originNorthing = r.f64();
  const originUpTp = r.f32();
  const spacingM: [number, number, number] = [r.f32(), r.f32(), r.f32()];
  const dims: [number, number, number] = [r.u32(), r.u32(), r.u32()];
  const encoding = r.u32();
  if (encoding !== GI_PROBE_ENCODING_RGB16F_6DIR) {
    fail('INVALID_DATA', `GIPR encoding ${encoding} is not supported.`);
  }
  if (!dims.every((d) => d >= 1 && d <= 4096)) {
    fail('INVALID_DATA', 'GIPR.dims must hold three integers in 1..4096.');
  }
  const n = probeCount(dims);
  const irradiance = r.u16Array(n * GI_PROBE_DIRECTIONS.length * 3);
  const validity = r.u8Array(n);
  r.expectEnd();
  const volume: GiProbeVolumeData = {
    epsg: header.epsg,
    tile: header.tile,
    packScope: header.packScope,
    meta,
    originEasting,
    originNorthing,
    originUpTp,
    spacingM,
    dims,
    irradiance,
    validity,
  };
  validateGi(volume);
  return { ...volume, header, unknownChunks: unknown };
}

/** Converts linear float RGB irradiance (same layout as `irradiance`) to binary16 bits. */
export function packIrradianceHalf(linearRgb: Float32Array | readonly number[]): Uint16Array {
  return Uint16Array.from(linearRgb, (value) => {
    if (!(Number.isFinite(value) && value >= 0)) {
      fail('INVALID_DATA', `Irradiance ${value} must be a finite non-negative number.`);
    }
    return toHalfFloat(value);
  });
}

/** Offset of the RGB triple for probe (ix, iy, iz) in direction `dir` (index into GI_PROBE_DIRECTIONS). */
export function giProbeOffset(
  dims: readonly [number, number, number],
  dir: number,
  ix: number,
  iy: number,
  iz: number,
): number {
  const [nx, ny, nz] = dims;
  if (dir < 0 || dir >= 6 || ix < 0 || iy < 0 || iz < 0 || ix >= nx || iy >= ny || iz >= nz) {
    throw new RangeError(
      `Probe (${ix}, ${iy}, ${iz}) direction ${dir} is outside ${nx}×${ny}×${nz}.`,
    );
  }
  return (((dir * nz + iz) * ny + iy) * nx + ix) * 3;
}

export function readProbeIrradiance(
  volume: GiProbeVolumeData,
  dir: number,
  ix: number,
  iy: number,
  iz: number,
): [number, number, number] {
  const o = giProbeOffset(volume.dims, dir, ix, iy, iz);
  return [
    fromHalfFloat(volume.irradiance[o] as number),
    fromHalfFloat(volume.irradiance[o + 1] as number),
    fromHalfFloat(volume.irradiance[o + 2] as number),
  ];
}
