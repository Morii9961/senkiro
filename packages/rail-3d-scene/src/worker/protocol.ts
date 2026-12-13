export type DecodeAssetKind = 'tile_chunk' | 'e235_glb';

export interface DecodeWorkerRequest {
  readonly id: number;
  readonly generation: number;
  readonly kind: DecodeAssetKind;
  readonly assetId: string;
  readonly contentHash: string;
  readonly url?: string;
  readonly payload?: ArrayBuffer;
}

export interface DecodedTileBuffers {
  readonly positions: ArrayBuffer;
  readonly normals: ArrayBuffer;
  readonly uvs: ArrayBuffer;
  readonly indices: ArrayBuffer;
  readonly vertexCount: number;
  readonly triangleCount: number;
}

export interface DecodedGlbSummary {
  readonly glbBuffer: ArrayBuffer;
  readonly dracoCompressed: boolean;
  readonly meshCount: number;
  readonly nodeNames: readonly string[];
  readonly materialNames: readonly string[];
  readonly sceneCount: number;
}

export interface DecodeWorkerSuccess {
  readonly id: number;
  readonly generation: number;
  readonly assetId: string;
  readonly contentHash: string;
  readonly kind: DecodeAssetKind;
  readonly ok: true;
  readonly cpuBackingBytes: number;
  readonly tile?: DecodedTileBuffers;
  readonly glb?: DecodedGlbSummary;
}

export interface DecodeWorkerFailure {
  readonly id: number;
  readonly generation: number;
  readonly assetId: string;
  readonly contentHash: string;
  readonly kind: DecodeAssetKind;
  readonly ok: false;
  readonly error: string;
  readonly statusCode?: number;
}

export type DecodeWorkerResponse = DecodeWorkerSuccess | DecodeWorkerFailure;

export interface EncodedTileChunkInput {
  readonly positions: Float32Array;
  readonly normals: Float32Array;
  readonly uvs: Float32Array;
  readonly indices: Uint32Array;
}

const TILE_MAGIC = 0x534b3344; // 'SK3D'

/**
 * Pack tile geometry into a compact binary payload suitable for Transferable Worker transport.
 * Layout (little-endian):
 * [0..16): magic(u32), vertexCount(u32), indexCount(u32), reserved(u32)
 * followed by positions(f32*3*v), normals(f32*3*v), uvs(f32*2*v), indices(u32*i)
 */
export function encodeTileChunkBinary(input: EncodedTileChunkInput): ArrayBuffer {
  const vertexCount = input.positions.length / 3;
  if (
    !Number.isInteger(vertexCount) ||
    input.normals.length !== vertexCount * 3 ||
    input.uvs.length !== vertexCount * 2
  ) {
    throw new RangeError('Mismatched tile chunk vertex attribute lengths');
  }
  const indexCount = input.indices.length;
  const headerBytes = 16;
  const posBytes = input.positions.byteLength;
  const normBytes = input.normals.byteLength;
  const uvBytes = input.uvs.byteLength;
  const idxBytes = input.indices.byteLength;
  const buffer = new ArrayBuffer(headerBytes + posBytes + normBytes + uvBytes + idxBytes);
  const view = new DataView(buffer);
  view.setUint32(0, TILE_MAGIC, true);
  view.setUint32(4, vertexCount, true);
  view.setUint32(8, indexCount, true);
  view.setUint32(12, 0, true);

  let offset = headerBytes;
  new Uint8Array(buffer, offset, posBytes).set(
    new Uint8Array(input.positions.buffer, input.positions.byteOffset, posBytes),
  );
  offset += posBytes;
  new Uint8Array(buffer, offset, normBytes).set(
    new Uint8Array(input.normals.buffer, input.normals.byteOffset, normBytes),
  );
  offset += normBytes;
  new Uint8Array(buffer, offset, uvBytes).set(
    new Uint8Array(input.uvs.buffer, input.uvs.byteOffset, uvBytes),
  );
  offset += uvBytes;
  new Uint8Array(buffer, offset, idxBytes).set(
    new Uint8Array(input.indices.buffer, input.indices.byteOffset, idxBytes),
  );

  return buffer;
}

export function decodeTileChunkBinary(buffer: ArrayBuffer): DecodedTileBuffers {
  if (buffer.byteLength < 16) {
    throw new RangeError('Tile chunk binary too small');
  }
  const view = new DataView(buffer);
  const magic = view.getUint32(0, true);
  if (magic !== TILE_MAGIC) {
    throw new RangeError('Invalid tile chunk magic header');
  }
  const vertexCount = view.getUint32(4, true);
  const indexCount = view.getUint32(8, true);
  const posBytes = vertexCount * 3 * 4;
  const normBytes = vertexCount * 3 * 4;
  const uvBytes = vertexCount * 2 * 4;
  const idxBytes = indexCount * 4;
  const expectedBytes = 16 + posBytes + normBytes + uvBytes + idxBytes;
  if (buffer.byteLength !== expectedBytes) {
    throw new RangeError(
      `Tile chunk byte length mismatch: ${buffer.byteLength} != ${expectedBytes}`,
    );
  }

  let offset = 16;
  const positions = buffer.slice(offset, offset + posBytes);
  offset += posBytes;
  const normals = buffer.slice(offset, offset + normBytes);
  offset += normBytes;
  const uvs = buffer.slice(offset, offset + uvBytes);
  offset += uvBytes;
  const indices = buffer.slice(offset, offset + idxBytes);

  const posView = new Float32Array(positions);
  for (let i = 0; i < posView.length; i += 1) {
    if (!Number.isFinite(posView[i])) {
      throw new RangeError('Non-finite vertex coordinate in tile chunk');
    }
  }
  const idxView = new Uint32Array(indices);
  for (let i = 0; i < idxView.length; i += 1) {
    const idx = idxView[i] ?? 0;
    if (idx >= vertexCount) {
      throw new RangeError('Out-of-bounds triangle index in tile chunk');
    }
  }

  return {
    positions,
    normals,
    uvs,
    indices,
    vertexCount,
    triangleCount: Math.floor(indexCount / 3),
  };
}

interface GlbJsonPartial {
  readonly extensionsRequired?: readonly string[];
  readonly scenes?: readonly unknown[];
  readonly meshes?: readonly unknown[];
  readonly nodes?: readonly { readonly name?: string }[];
  readonly materials?: readonly { readonly name?: string }[];
}

export function inspectAndValidateGlb(buffer: ArrayBuffer): DecodedGlbSummary {
  if (buffer.byteLength < 28) {
    throw new RangeError('GLB binary too small');
  }
  const view = new DataView(buffer);
  const magic = view.getUint32(0, true);
  const version = view.getUint32(4, true);
  const declaredLength = view.getUint32(8, true);
  // 0x46546C67 === 'glTF' in little-endian
  if (magic !== 0x46546c67 || version !== 2 || declaredLength !== buffer.byteLength) {
    throw new RangeError('Invalid GLB v2 header');
  }
  const jsonChunkLength = view.getUint32(12, true);
  const jsonChunkType = view.getUint32(16, true);
  if (jsonChunkType !== 0x4e4f534a || 20 + jsonChunkLength > buffer.byteLength) {
    throw new RangeError('Invalid GLB JSON chunk');
  }
  const jsonBytes = new Uint8Array(buffer, 20, jsonChunkLength);
  const text = new TextDecoder().decode(jsonBytes);
  const parsed = JSON.parse(text) as GlbJsonPartial;

  const dracoCompressed = Boolean(
    parsed.extensionsRequired?.includes('KHR_draco_mesh_compression'),
  );
  const nodeNames = (parsed.nodes ?? [])
    .map((n) => n.name)
    .filter((name): name is string => typeof name === 'string');
  const materialNames = (parsed.materials ?? [])
    .map((m) => m.name)
    .filter((name): name is string => typeof name === 'string');

  return {
    glbBuffer: buffer,
    dracoCompressed,
    meshCount: parsed.meshes?.length ?? 0,
    nodeNames,
    materialNames,
    sceneCount: parsed.scenes?.length ?? 0,
  };
}
