import type { Vec3 } from './types.ts';

export interface ParsedB3dmContainer {
  readonly version: number;
  readonly byteLength: number;
  readonly batchLength: number;
  readonly rtcCenter: Vec3 | null;
  readonly featureTableJson: Readonly<Record<string, unknown>>;
  readonly batchTableProperties: readonly Readonly<Record<string, unknown>>[];
  readonly glbBytes: Uint8Array;
}

const B3DM_HEADER_BYTES = 28;
const B3DM_MAGIC = 0x6d643362; // 'b3dm' little-endian

const TEXT_DECODER = new TextDecoder('utf-8');

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseJsonChunk(bytes: Uint8Array, label: string): Record<string, unknown> {
  if (bytes.byteLength === 0) {
    return {};
  }
  const text = TEXT_DECODER.decode(bytes).replace(/\0+$/g, '').trim();
  if (text.length === 0) {
    return {};
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch (error) {
    throw new Error(
      `Invalid b3dm ${label} JSON: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
  if (!isRecord(parsed)) {
    throw new Error(`b3dm ${label} JSON must be an object.`);
  }
  return parsed;
}

function readBinaryComponent(
  view: DataView,
  byteOffset: number,
  componentType: string,
): number | bigint {
  switch (componentType) {
    case 'BYTE':
      return view.getInt8(byteOffset);
    case 'UNSIGNED_BYTE':
      return view.getUint8(byteOffset);
    case 'SHORT':
      return view.getInt16(byteOffset, true);
    case 'UNSIGNED_SHORT':
      return view.getUint16(byteOffset, true);
    case 'INT':
      return view.getInt32(byteOffset, true);
    case 'UNSIGNED_INT':
      return view.getUint32(byteOffset, true);
    case 'FLOAT':
      return view.getFloat32(byteOffset, true);
    case 'DOUBLE':
      return view.getFloat64(byteOffset, true);
    default:
      throw new Error(`Unsupported b3dm binary componentType "${componentType}".`);
  }
}

function componentByteSize(componentType: string): number {
  switch (componentType) {
    case 'BYTE':
    case 'UNSIGNED_BYTE':
      return 1;
    case 'SHORT':
    case 'UNSIGNED_SHORT':
      return 2;
    case 'INT':
    case 'UNSIGNED_INT':
    case 'FLOAT':
      return 4;
    case 'DOUBLE':
      return 8;
    default:
      throw new Error(`Unsupported b3dm binary componentType "${componentType}".`);
  }
}

function typeElementCount(typeName: string): number {
  switch (typeName) {
    case 'SCALAR':
      return 1;
    case 'VEC2':
      return 2;
    case 'VEC3':
      return 3;
    case 'VEC4':
      return 4;
    default:
      throw new Error(`Unsupported b3dm binary property type "${typeName}".`);
  }
}

function extractFeatureTableRtcCenter(
  ftJson: Record<string, unknown>,
  ftBin: Uint8Array,
): Vec3 | null {
  const rawRtc = ftJson.RTC_CENTER;
  if (rawRtc === undefined || rawRtc === null) {
    return null;
  }
  if (Array.isArray(rawRtc) && rawRtc.length === 3) {
    const [x, y, z] = rawRtc;
    if (typeof x === 'number' && typeof y === 'number' && typeof z === 'number') {
      return [x, y, z];
    }
  }
  if (isRecord(rawRtc) && typeof rawRtc.byteOffset === 'number') {
    const offset = rawRtc.byteOffset;
    const compType = typeof rawRtc.componentType === 'string' ? rawRtc.componentType : 'FLOAT';
    const elemSize = componentByteSize(compType);
    if (offset < 0 || offset + elemSize * 3 > ftBin.byteLength) {
      throw new Error(`b3dm FeatureTable RTC_CENTER binary offset ${offset} out of bounds.`);
    }
    const view = new DataView(ftBin.buffer, ftBin.byteOffset, ftBin.byteLength);
    const x = Number(readBinaryComponent(view, offset, compType));
    const y = Number(readBinaryComponent(view, offset + elemSize, compType));
    const z = Number(readBinaryComponent(view, offset + elemSize * 2, compType));
    return [x, y, z];
  }
  throw new Error('Malformed b3dm FeatureTable RTC_CENTER.');
}

function decodeBatchTableProperties(
  btJson: Record<string, unknown>,
  btBin: Uint8Array,
  batchLength: number,
): readonly Readonly<Record<string, unknown>>[] {
  const perFeature: Record<string, unknown>[] = [];
  for (let i = 0; i < batchLength; i += 1) {
    perFeature.push({});
  }

  const btView =
    btBin.byteLength > 0 ? new DataView(btBin.buffer, btBin.byteOffset, btBin.byteLength) : null;

  for (const [key, value] of Object.entries(btJson)) {
    if (key === 'extensions' || key === 'extras' || key === 'HIERARCHY') {
      continue;
    }

    if (Array.isArray(value)) {
      const limit = Math.max(batchLength, value.length);
      while (perFeature.length < limit) {
        perFeature.push({});
      }
      for (let i = 0; i < value.length; i += 1) {
        const row = perFeature[i];
        if (row !== undefined) {
          row[key] = value[i];
        }
      }
      continue;
    }

    if (
      isRecord(value) &&
      typeof value.byteOffset === 'number' &&
      typeof value.componentType === 'string' &&
      typeof value.type === 'string' &&
      btView !== null
    ) {
      const compType = value.componentType;
      const elemSize = componentByteSize(compType);
      const elemCount = typeElementCount(value.type);
      const baseOffset = value.byteOffset;
      for (let i = 0; i < batchLength; i += 1) {
        const itemOffset = baseOffset + i * elemCount * elemSize;
        if (itemOffset + elemCount * elemSize > btBin.byteLength) {
          break;
        }
        const row = perFeature[i];
        if (row === undefined) {
          continue;
        }
        if (elemCount === 1) {
          row[key] = readBinaryComponent(btView, itemOffset, compType);
        } else {
          const tuple: (number | bigint)[] = [];
          for (let c = 0; c < elemCount; c += 1) {
            tuple.push(readBinaryComponent(btView, itemOffset + c * elemSize, compType));
          }
          row[key] = tuple;
        }
      }
    }
  }

  return perFeature;
}

/**
 * Checks if a byte buffer begins with the 3D Tiles 1.0 `.b3dm` magic header (`b3dm`).
 */
export function isB3dmBuffer(bytes: Uint8Array): boolean {
  if (bytes.byteLength < B3DM_HEADER_BYTES) {
    return false;
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return view.getUint32(0, true) === B3DM_MAGIC;
}

/**
 * Parses a 3D Tiles 1.0 Batched 3D Model (`.b3dm`) binary container.
 * Extracts `FeatureTable.RTC_CENTER`, `BatchTable` properties (JSON & binary), and embedded `.glb`.
 */
export function parseB3dmContainer(bytes: Uint8Array): ParsedB3dmContainer {
  if (bytes.byteLength < B3DM_HEADER_BYTES) {
    throw new Error(`b3dm buffer too short (${bytes.byteLength} bytes; expected >= 28).`);
  }

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const magic = view.getUint32(0, true);
  if (magic !== B3DM_MAGIC) {
    throw new Error(`Invalid b3dm magic 0x${magic.toString(16)}; expected "b3dm".`);
  }

  const version = view.getUint32(4, true);
  if (version !== 1) {
    throw new Error(`Unsupported b3dm version ${version}; expected 1.`);
  }

  const byteLength = view.getUint32(8, true);
  if (byteLength > bytes.byteLength) {
    throw new Error(
      `b3dm declared byteLength (${byteLength}) exceeds buffer length (${bytes.byteLength}).`,
    );
  }

  const ftJsonLen = view.getUint32(12, true);
  const ftBinLen = view.getUint32(16, true);
  const btJsonLen = view.getUint32(20, true);
  const btBinLen = view.getUint32(24, true);

  let cursor = B3DM_HEADER_BYTES;
  const ftJsonBytes = bytes.subarray(cursor, cursor + ftJsonLen);
  cursor += ftJsonLen;
  const ftBinBytes = bytes.subarray(cursor, cursor + ftBinLen);
  cursor += ftBinLen;
  const btJsonBytes = bytes.subarray(cursor, cursor + btJsonLen);
  cursor += btJsonLen;
  const btBinBytes = bytes.subarray(cursor, cursor + btBinLen);
  cursor += btBinLen;

  if (cursor > byteLength) {
    throw new Error(
      `b3dm table lengths (${cursor} bytes) exceed declared byteLength (${byteLength}).`,
    );
  }

  const featureTableJson = parseJsonChunk(ftJsonBytes, 'FeatureTable');
  const batchTableJson = parseJsonChunk(btJsonBytes, 'BatchTable');

  const rawBatchLength = featureTableJson.BATCH_LENGTH;
  const batchLength =
    typeof rawBatchLength === 'number' && Number.isInteger(rawBatchLength) && rawBatchLength >= 0
      ? rawBatchLength
      : 0;

  const rtcCenter = extractFeatureTableRtcCenter(featureTableJson, ftBinBytes);
  const batchTableProperties = decodeBatchTableProperties(batchTableJson, btBinBytes, batchLength);
  const glbBytes = bytes.subarray(cursor, byteLength);

  return {
    version,
    byteLength,
    batchLength,
    rtcCenter,
    featureTableJson,
    batchTableProperties,
    glbBytes,
  };
}
