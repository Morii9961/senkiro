import { createThreeDracoAdapter } from './draco.ts';
import {
  composeGltfNodeMatrixFloat64,
  GLTF_YUP_TO_ZUP_MAT4,
  IDENTITY_MAT4,
  multiplyMat4Float64,
  transformPointMat4Float64,
} from './math.ts';
import type {
  DracoDecoderAdapter,
  ExtractedFeature,
  GltfUpAxis,
  Mat4,
  ParsedTileResult,
  ParseTileOptions,
  RtcSource,
  TileContainerFormat,
  TilesetVersion,
  Vec3,
  WallStripSummary,
  WebpImageInfo,
} from './types.ts';
import {
  classifyFeatureTriangles,
  computeLocalFootprintBounds,
  extractGmlIdFromProperties,
  parseWebpHeader,
} from './wall-stripper.ts';

const GLB_MAGIC = 0x46546c67; // 'glTF'
const GLB_CHUNK_JSON = 0x4e4f534a; // 'JSON'
const GLB_CHUNK_BIN = 0x004e4942; // 'BIN\0'
const TEXT_DECODER = new TextDecoder('utf-8');

interface GltfBufferView {
  readonly buffer: number;
  readonly byteOffset?: number;
  readonly byteLength: number;
  readonly byteStride?: number;
}

interface GltfAccessor {
  readonly bufferView?: number;
  readonly byteOffset?: number;
  readonly componentType: number;
  readonly count: number;
  readonly type: string;
}

interface GltfImage {
  readonly uri?: string;
  readonly mimeType?: string;
  readonly bufferView?: number;
}

interface GltfTexture {
  readonly source?: number;
  readonly extensions?: {
    readonly EXT_texture_webp?: { readonly source?: number };
  };
}

interface GltfMaterial {
  readonly pbrMetallicRoughness?: {
    readonly baseColorTexture?: { readonly index: number };
  };
}

interface ExtMeshFeatureIdSpec {
  readonly featureCount: number;
  readonly attribute?: number;
  readonly propertyTable?: number;
  readonly label?: string;
}

interface GltfPrimitive {
  readonly attributes: Readonly<Record<string, number>>;
  readonly indices?: number;
  readonly material?: number;
  readonly mode?: number;
  readonly extensions?: {
    readonly KHR_draco_mesh_compression?: {
      readonly bufferView: number;
      readonly attributes: Readonly<Record<string, number>>;
    };
    readonly EXT_mesh_features?: {
      readonly featureIds?: readonly ExtMeshFeatureIdSpec[];
    };
  };
}

interface GltfMesh {
  readonly name?: string;
  readonly primitives: readonly GltfPrimitive[];
}

interface GltfNode {
  readonly mesh?: number;
  readonly children?: readonly number[];
  readonly matrix?: readonly number[];
  readonly translation?: readonly number[];
  readonly rotation?: readonly number[];
  readonly scale?: readonly number[];
}

interface StructuralPropertySchema {
  readonly type: string;
  readonly componentType?: string;
  readonly enumType?: string;
  readonly array?: boolean;
}

interface StructuralClassSchema {
  readonly properties?: Readonly<Record<string, StructuralPropertySchema>>;
}

interface StructuralPropertyTableProp {
  readonly values: number;
  readonly stringOffsets?: number;
  readonly stringOffsetType?: string;
  readonly arrayOffsets?: number;
  readonly arrayOffsetType?: string;
}

interface StructuralPropertyTable {
  readonly name?: string;
  readonly class: string;
  readonly count: number;
  readonly properties?: Readonly<Record<string, StructuralPropertyTableProp>>;
}

interface ExtStructuralMetadata {
  readonly schema?: {
    readonly id?: string;
    readonly classes?: Readonly<Record<string, StructuralClassSchema>>;
    readonly enums?: Readonly<
      Record<
        string,
        {
          readonly valueType?: string;
          readonly values?: readonly { readonly name: string; readonly value: number }[];
        }
      >
    >;
  };
  readonly propertyTables?: readonly StructuralPropertyTable[];
}

interface GltfJson {
  readonly asset?: { readonly version?: string };
  readonly extensionsUsed?: readonly string[];
  readonly extensionsRequired?: readonly string[];
  readonly extensions?: {
    readonly CESIUM_RTC?: { readonly center?: readonly number[] };
    readonly EXT_structural_metadata?: ExtStructuralMetadata;
  };
  readonly scene?: number;
  readonly scenes?: readonly { readonly nodes?: readonly number[] }[];
  readonly nodes?: readonly GltfNode[];
  readonly meshes?: readonly GltfMesh[];
  readonly materials?: readonly GltfMaterial[];
  readonly textures?: readonly GltfTexture[];
  readonly images?: readonly GltfImage[];
  readonly bufferViews?: readonly GltfBufferView[];
  readonly accessors?: readonly GltfAccessor[];
}

export interface EmbeddedGlbContext {
  readonly containerFormat: TileContainerFormat;
  readonly tileVersion: TilesetVersion;
  readonly featureTableRtcCenter: Vec3 | null;
  readonly batchTableProperties: readonly Readonly<Record<string, unknown>>[];
}

/**
 * Checks whether a buffer starts with the glTF 2.0 `.glb` magic (`glTF`).
 */
export function isGlbBuffer(bytes: Uint8Array): boolean {
  if (bytes.byteLength < 12) {
    return false;
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return view.getUint32(0, true) === GLB_MAGIC;
}

function parseGlbChunks(bytes: Uint8Array): { readonly json: GltfJson; readonly bin: Uint8Array } {
  if (bytes.byteLength < 20) {
    throw new Error(`GLB buffer too short (${bytes.byteLength} bytes).`);
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const magic = view.getUint32(0, true);
  if (magic !== GLB_MAGIC) {
    throw new Error(`Invalid GLB magic 0x${magic.toString(16)}; expected "glTF".`);
  }
  const version = view.getUint32(4, true);
  if (version !== 2) {
    throw new Error(`Unsupported GLB version ${version}; expected 2.`);
  }
  const totalLength = view.getUint32(8, true);
  if (totalLength > bytes.byteLength) {
    throw new Error(
      `GLB declared length (${totalLength}) exceeds buffer length (${bytes.byteLength}).`,
    );
  }

  let offset = 12;
  let json: GltfJson | null = null;
  let bin: Uint8Array = new Uint8Array(0);

  while (offset + 8 <= totalLength) {
    const chunkLen = view.getUint32(offset, true);
    const chunkType = view.getUint32(offset + 4, true);
    offset += 8;
    if (offset + chunkLen > totalLength) {
      throw new Error(`GLB chunk overflows container length at offset ${offset}.`);
    }
    const chunkData = bytes.subarray(offset, offset + chunkLen);
    if (chunkType === GLB_CHUNK_JSON) {
      const text = TEXT_DECODER.decode(chunkData).replace(/\0+$/g, '').trim();
      json = JSON.parse(text) as GltfJson;
    } else if (chunkType === GLB_CHUNK_BIN) {
      bin = chunkData;
    }
    offset += chunkLen;
  }

  if (json === null) {
    throw new Error('GLB container missing JSON chunk.');
  }
  return { json, bin };
}

function getBufferViewSlice(gltf: GltfJson, bin: Uint8Array, bufferViewIndex: number): Uint8Array {
  const bv = gltf.bufferViews?.[bufferViewIndex];
  if (bv === undefined) {
    throw new Error(`Missing glTF bufferView[${bufferViewIndex}].`);
  }
  const start = bv.byteOffset ?? 0;
  const end = start + bv.byteLength;
  if (start < 0 || end > bin.byteLength) {
    throw new Error(`glTF bufferView[${bufferViewIndex}] range [${start}, ${end}] out of bounds.`);
  }
  return bin.subarray(start, end);
}

function accessorTypeComponents(type: string): number {
  switch (type) {
    case 'SCALAR':
      return 1;
    case 'VEC2':
      return 2;
    case 'VEC3':
      return 3;
    case 'VEC4':
      return 4;
    case 'MAT2':
      return 4;
    case 'MAT3':
      return 9;
    case 'MAT4':
      return 16;
    default:
      throw new Error(`Unsupported glTF accessor type "${type}".`);
  }
}

function accessorComponentBytes(componentType: number): number {
  switch (componentType) {
    case 5120: // BYTE
    case 5121: // UNSIGNED_BYTE
      return 1;
    case 5122: // SHORT
    case 5123: // UNSIGNED_SHORT
      return 2;
    case 5125: // UNSIGNED_INT
    case 5126: // FLOAT
      return 4;
    default:
      throw new Error(`Unsupported glTF componentType ${componentType}.`);
  }
}

function readGltfComponent(view: DataView, byteOffset: number, componentType: number): number {
  switch (componentType) {
    case 5120:
      return view.getInt8(byteOffset);
    case 5121:
      return view.getUint8(byteOffset);
    case 5122:
      return view.getInt16(byteOffset, true);
    case 5123:
      return view.getUint16(byteOffset, true);
    case 5125:
      return view.getUint32(byteOffset, true);
    case 5126:
      return view.getFloat32(byteOffset, true);
    default:
      throw new Error(`Unsupported glTF componentType ${componentType}.`);
  }
}

function readGltfAccessorAsNumbers(
  gltf: GltfJson,
  bin: Uint8Array,
  accessorIndex: number,
): { readonly values: Float64Array; readonly itemSize: number; readonly count: number } {
  const accessor = gltf.accessors?.[accessorIndex];
  if (accessor === undefined) {
    throw new Error(`Missing glTF accessor[${accessorIndex}].`);
  }
  if (accessor.bufferView === undefined) {
    throw new Error(`glTF accessor[${accessorIndex}] has no bufferView.`);
  }
  const bv = gltf.bufferViews?.[accessor.bufferView];
  if (bv === undefined) {
    throw new Error(`Missing glTF bufferView[${accessor.bufferView}].`);
  }
  const itemSize = accessorTypeComponents(accessor.type);
  const compSize = accessorComponentBytes(accessor.componentType);
  const stride = bv.byteStride ?? itemSize * compSize;
  const baseOffset = (bv.byteOffset ?? 0) + (accessor.byteOffset ?? 0);
  const view = new DataView(bin.buffer, bin.byteOffset, bin.byteLength);

  const values = new Float64Array(accessor.count * itemSize);
  for (let i = 0; i < accessor.count; i += 1) {
    const elemOffset = baseOffset + i * stride;
    for (let c = 0; c < itemSize; c += 1) {
      values[i * itemSize + c] = readGltfComponent(
        view,
        elemOffset + c * compSize,
        accessor.componentType,
      );
    }
  }
  return { values, itemSize, count: accessor.count };
}

function readUnsignedOffset(view: DataView, index: number, offsetType: string): number {
  switch (offsetType) {
    case 'UINT8':
      return view.getUint8(index);
    case 'UINT16':
      return view.getUint16(index * 2, true);
    case 'UINT64':
      return Number(view.getBigUint64(index * 8, true));
    default:
      return view.getUint32(index * 4, true);
  }
}

function readStructuralScalar(
  view: DataView,
  index: number,
  componentType: string,
): number | bigint {
  switch (componentType) {
    case 'INT8':
      return view.getInt8(index);
    case 'UINT8':
      return view.getUint8(index);
    case 'INT16':
      return view.getInt16(index * 2, true);
    case 'UINT16':
      return view.getUint16(index * 2, true);
    case 'INT32':
      return view.getInt32(index * 4, true);
    case 'UINT32':
      return view.getUint32(index * 4, true);
    case 'INT64':
      return view.getBigInt64(index * 8, true);
    case 'UINT64':
      return view.getBigUint64(index * 8, true);
    case 'FLOAT32':
      return view.getFloat32(index * 4, true);
    case 'FLOAT64':
      return view.getFloat64(index * 8, true);
    default:
      throw new Error(`Unsupported EXT_structural_metadata componentType "${componentType}".`);
  }
}

interface DecodedPropertyTable {
  readonly className: string;
  readonly rows: readonly Readonly<Record<string, unknown>>[];
}

function decodeStructuralMetadataTables(
  gltf: GltfJson,
  bin: Uint8Array,
): readonly DecodedPropertyTable[] {
  const ext = gltf.extensions?.EXT_structural_metadata;
  if (!ext?.propertyTables || ext.propertyTables.length === 0) {
    return [];
  }

  const classes = ext.schema?.classes ?? {};
  const enums = ext.schema?.enums ?? {};
  const decoded: DecodedPropertyTable[] = [];

  for (const table of ext.propertyTables) {
    const classSchema = classes[table.class];
    const rows: Record<string, unknown>[] = [];
    for (let i = 0; i < table.count; i += 1) {
      rows.push({});
    }

    if (table.properties) {
      for (const [propName, propRef] of Object.entries(table.properties)) {
        const propSchema = classSchema?.properties?.[propName];
        const valuesBytes = getBufferViewSlice(gltf, bin, propRef.values);
        const valuesView = new DataView(
          valuesBytes.buffer,
          valuesBytes.byteOffset,
          valuesBytes.byteLength,
        );

        const propType =
          propSchema?.type ?? (propRef.stringOffsets !== undefined ? 'STRING' : 'SCALAR');

        if (propType === 'STRING' && propRef.stringOffsets !== undefined) {
          const offsetsBytes = getBufferViewSlice(gltf, bin, propRef.stringOffsets);
          const offsetsView = new DataView(
            offsetsBytes.buffer,
            offsetsBytes.byteOffset,
            offsetsBytes.byteLength,
          );
          const offsetType = propRef.stringOffsetType ?? 'UINT32';

          for (let i = 0; i < table.count; i += 1) {
            const start = readUnsignedOffset(offsetsView, i, offsetType);
            const end = readUnsignedOffset(offsetsView, i + 1, offsetType);
            const row = rows[i];
            if (row !== undefined && start <= end && end <= valuesBytes.byteLength) {
              row[propName] = TEXT_DECODER.decode(valuesBytes.subarray(start, end));
            }
          }
        } else if (propType === 'BOOLEAN') {
          for (let i = 0; i < table.count; i += 1) {
            const byte = valuesBytes[i >> 3] ?? 0;
            const row = rows[i];
            if (row !== undefined) {
              row[propName] = ((byte >> (i & 7)) & 1) === 1;
            }
          }
        } else if (propType === 'ENUM' && propSchema?.enumType) {
          const enumDef = enums[propSchema.enumType];
          const valueType = enumDef?.valueType ?? 'UINT16';
          const nameByCode = new Map<number, string>();
          for (const entry of enumDef?.values ?? []) {
            nameByCode.set(entry.value, entry.name);
          }
          for (let i = 0; i < table.count; i += 1) {
            const rawCode = Number(readStructuralScalar(valuesView, i, valueType));
            const row = rows[i];
            if (row !== undefined) {
              row[propName] = nameByCode.get(rawCode) ?? rawCode;
            }
          }
        } else if (propType === 'SCALAR') {
          const compType = propSchema?.componentType ?? 'FLOAT32';
          for (let i = 0; i < table.count; i += 1) {
            const row = rows[i];
            if (row !== undefined) {
              row[propName] = readStructuralScalar(valuesView, i, compType);
            }
          }
        }
      }
    }

    decoded.push({ className: table.class, rows });
  }

  return decoded;
}

function collectMeshNodes(
  gltf: GltfJson,
): readonly { readonly meshIndex: number; readonly matrix: Mat4 }[] {
  const nodes = gltf.nodes ?? [];
  if (nodes.length === 0) {
    return (gltf.meshes ?? []).map((_, meshIndex) => ({ meshIndex, matrix: IDENTITY_MAT4 }));
  }

  const results: { readonly meshIndex: number; readonly matrix: Mat4 }[] = [];
  const rootIndices =
    gltf.scenes?.[gltf.scene ?? 0]?.nodes ??
    (() => {
      const childSet = new Set<number>();
      for (const n of nodes) {
        for (const c of n.children ?? []) {
          childSet.add(c);
        }
      }
      return nodes.map((_, idx) => idx).filter((idx) => !childSet.has(idx));
    })();

  const visit = (nodeIndex: number, parentMatrix: Mat4): void => {
    const node = nodes[nodeIndex];
    if (node === undefined) {
      return;
    }
    const localMatrix = composeGltfNodeMatrixFloat64(node);
    const worldMatrix = multiplyMat4Float64(parentMatrix, localMatrix);
    if (node.mesh !== undefined) {
      results.push({ meshIndex: node.mesh, matrix: worldMatrix });
    }
    for (const childIdx of node.children ?? []) {
      visit(childIdx, worldMatrix);
    }
  };

  for (const rootIdx of rootIndices) {
    visit(rootIdx, IDENTITY_MAT4);
  }
  return results;
}

function resolveMaterialBaseColorImageIndex(
  gltf: GltfJson,
  materialIndex: number | undefined,
): number | null {
  if (materialIndex === undefined) {
    return null;
  }
  const mat = gltf.materials?.[materialIndex];
  const texIndex = mat?.pbrMetallicRoughness?.baseColorTexture?.index;
  if (texIndex === undefined) {
    return null;
  }
  const tex = gltf.textures?.[texIndex];
  if (tex === undefined) {
    return null;
  }
  const webpSource = tex.extensions?.EXT_texture_webp?.source;
  if (webpSource !== undefined) {
    return webpSource;
  }
  return tex.source ?? null;
}

function inspectTileImages(
  gltf: GltfJson,
  bin: Uint8Array,
): {
  readonly imageByteLengths: readonly number[];
  readonly webpImages: readonly WebpImageInfo[];
} {
  const webpReferenced = new Set<number>();
  for (const tex of gltf.textures ?? []) {
    const src = tex.extensions?.EXT_texture_webp?.source;
    if (src !== undefined) {
      webpReferenced.add(src);
    }
  }

  const imageByteLengths: number[] = [];
  const webpImages: WebpImageInfo[] = [];

  for (let i = 0; i < (gltf.images?.length ?? 0); i += 1) {
    const img = gltf.images?.[i];
    if (img === undefined) {
      imageByteLengths.push(0);
      continue;
    }
    let imgBytes: Uint8Array = new Uint8Array(0);
    if (img.bufferView !== undefined) {
      imgBytes = getBufferViewSlice(gltf, bin, img.bufferView);
    } else if (img.uri?.startsWith('data:')) {
      const comma = img.uri.indexOf(',');
      if (comma >= 0) {
        const b64 = img.uri.slice(comma + 1);
        imgBytes = new Uint8Array(Buffer.from(b64, 'base64'));
      }
    }
    imageByteLengths.push(imgBytes.byteLength);

    const webpInfo = parseWebpHeader(imgBytes, i, img.mimeType ?? '', webpReferenced.has(i));
    if (webpInfo !== null) {
      webpImages.push(webpInfo);
    }
  }

  return { imageByteLengths, webpImages };
}

interface FeatureAccumulator {
  readonly featureId: number;
  readonly metadataSource: 'b3dm-batch-table' | 'ext-structural-metadata' | 'none';
  readonly metadataClass: string | null;
  readonly properties: Readonly<Record<string, unknown>>;
  readonly positionsEcef: number[];
  readonly indices: number[];
  texturedTriangles: number;
  untexturedTriangles: number;
}

/**
 * Parses a `.glb` payload (either standalone 3D Tiles 1.1 `.glb` or embedded inside 1.0 `.b3dm`).
 */
export async function parseGlbTilePayload(
  glbBytes: Uint8Array,
  context: EmbeddedGlbContext,
  options: ParseTileOptions = {},
): Promise<ParsedTileResult> {
  const { json: gltf, bin } = parseGlbChunks(glbBytes);
  const stripWallAtlases = options.stripWallAtlases ?? true;
  const retainRoofTextures = options.retainRoofTextures ?? false;
  const roofNormalCosThreshold = options.roofNormalCosThreshold ?? 0.45;
  const tilesetTransform = options.tilesetTransform ?? IDENTITY_MAT4;

  // Combine FeatureTable.RTC_CENTER and glTF extensions.CESIUM_RTC.center (per W0-S1 Q2).
  const rawCesiumRtc = gltf.extensions?.CESIUM_RTC?.center;
  const cesiumRtcCenter: Vec3 | null =
    Array.isArray(rawCesiumRtc) &&
    rawCesiumRtc.length === 3 &&
    typeof rawCesiumRtc[0] === 'number' &&
    typeof rawCesiumRtc[1] === 'number' &&
    typeof rawCesiumRtc[2] === 'number'
      ? [rawCesiumRtc[0], rawCesiumRtc[1], rawCesiumRtc[2]]
      : null;

  let rtcCenter: Vec3 | null = null;
  let rtcSource: RtcSource = 'none';
  if (context.featureTableRtcCenter !== null && cesiumRtcCenter !== null) {
    rtcCenter = [
      context.featureTableRtcCenter[0] + cesiumRtcCenter[0],
      context.featureTableRtcCenter[1] + cesiumRtcCenter[1],
      context.featureTableRtcCenter[2] + cesiumRtcCenter[2],
    ];
    rtcSource = 'both';
  } else if (context.featureTableRtcCenter !== null) {
    rtcCenter = context.featureTableRtcCenter;
    rtcSource = 'feature-table';
  } else if (cesiumRtcCenter !== null) {
    rtcCenter = cesiumRtcCenter;
    rtcSource = 'cesium-rtc-extension';
  }

  // Up-axis: respect explicit option; default 'Z' when RTC is already ECEF-aligned, 'Y' otherwise.
  const gltfUpAxis: GltfUpAxis = options.gltfUpAxis ?? (rtcCenter !== null ? 'Z' : 'Y');

  const structuralTables = decodeStructuralMetadataTables(gltf, bin);
  const { imageByteLengths, webpImages } = inspectTileImages(gltf, bin);

  let dracoAdapter: DracoDecoderAdapter | null = options.dracoDecoder ?? null;
  let dracoPrimitivesDecoded = 0;

  const featureMap = new Map<string, FeatureAccumulator>();
  const imageUsedOnWall = new Set<number>();
  const imageUsedOnRoofOnly = new Set<number>();
  let totalTexturedTriangles = 0;

  const getOrCreateFeature = (featureId: number, tableIndex: number | null): FeatureAccumulator => {
    const key = `${tableIndex ?? 'batch'}:${featureId}`;
    const existing = featureMap.get(key);
    if (existing !== undefined) {
      return existing;
    }

    let metadataSource: FeatureAccumulator['metadataSource'] = 'none';
    let metadataClass: string | null = null;
    let properties: Readonly<Record<string, unknown>> = {};

    if (tableIndex !== null) {
      const table = structuralTables[tableIndex];
      const row = table?.rows[featureId];
      if (table !== undefined && row !== undefined) {
        metadataSource = 'ext-structural-metadata';
        metadataClass = table.className;
        properties = row;
      }
    } else if (context.batchTableProperties[featureId] !== undefined) {
      metadataSource = 'b3dm-batch-table';
      properties = context.batchTableProperties[featureId] ?? {};
    }

    const created: FeatureAccumulator = {
      featureId,
      metadataSource,
      metadataClass,
      properties,
      positionsEcef: [],
      indices: [],
      texturedTriangles: 0,
      untexturedTriangles: 0,
    };
    featureMap.set(key, created);
    return created;
  };

  const meshInstances = collectMeshNodes(gltf);

  for (const instance of meshInstances) {
    const mesh = gltf.meshes?.[instance.meshIndex];
    if (mesh === undefined) {
      continue;
    }

    for (const primitive of mesh.primitives) {
      // Only triangles (mode === undefined or 4)
      if (primitive.mode !== undefined && primitive.mode !== 4) {
        continue;
      }

      const imageIdx = resolveMaterialBaseColorImageIndex(gltf, primitive.material);
      const hasTexture = imageIdx !== null;

      let posValues: Float64Array;
      let vertexCount = 0;
      let triIndices: Uint32Array;
      let batchIds: Float64Array | null = null;
      let featureIdAttr: Float64Array | null = null;
      let activePropertyTableIndex: number | null = null;

      const meshFeaturesSpec = primitive.extensions?.EXT_mesh_features?.featureIds?.[0];
      const featureIdSemantic =
        meshFeaturesSpec?.attribute !== undefined
          ? `_FEATURE_ID_${meshFeaturesSpec.attribute}`
          : '_FEATURE_ID_0';
      if (meshFeaturesSpec?.propertyTable !== undefined) {
        activePropertyTableIndex = meshFeaturesSpec.propertyTable;
      }

      const dracoExt = primitive.extensions?.KHR_draco_mesh_compression;
      if (dracoExt !== undefined) {
        if (dracoAdapter === null) {
          dracoAdapter = createThreeDracoAdapter();
        }
        const dracoBytes = getBufferViewSlice(gltf, bin, dracoExt.bufferView);
        const decoded = await dracoAdapter.decode(dracoBytes, dracoExt.attributes);
        dracoPrimitivesDecoded += 1;

        const decodedPos = decoded.attributes.POSITION;
        if (decodedPos === undefined) {
          throw new Error('Draco primitive missing POSITION attribute.');
        }
        posValues = Float64Array.from(decodedPos.array);
        vertexCount = Math.floor(posValues.length / 3);
        triIndices = decoded.indices;

        const decodedBatch = decoded.attributes._BATCHID;
        if (decodedBatch !== undefined) {
          batchIds = Float64Array.from(decodedBatch.array);
        }
        const decodedFid = decoded.attributes[featureIdSemantic];
        if (decodedFid !== undefined) {
          featureIdAttr = Float64Array.from(decodedFid.array);
        }
      } else {
        const posAccIdx = primitive.attributes.POSITION;
        if (posAccIdx === undefined) {
          continue;
        }
        const posData = readGltfAccessorAsNumbers(gltf, bin, posAccIdx);
        posValues = posData.values;
        vertexCount = posData.count;

        if (primitive.indices !== undefined) {
          const idxData = readGltfAccessorAsNumbers(gltf, bin, primitive.indices);
          triIndices = new Uint32Array(idxData.count);
          for (let i = 0; i < idxData.count; i += 1) {
            triIndices[i] = idxData.values[i] ?? 0;
          }
        } else {
          triIndices = new Uint32Array(vertexCount);
          for (let i = 0; i < vertexCount; i += 1) {
            triIndices[i] = i;
          }
        }

        const batchAccIdx = primitive.attributes._BATCHID;
        if (batchAccIdx !== undefined) {
          batchIds = readGltfAccessorAsNumbers(gltf, bin, batchAccIdx).values;
        }
        const fidAccIdx = primitive.attributes[featureIdSemantic];
        if (fidAccIdx !== undefined) {
          featureIdAttr = readGltfAccessorAsNumbers(gltf, bin, fidAccIdx).values;
        }
      }

      // Transform every vertex in strict Float64: node -> [Y->Z] -> +RTC -> tilesetTransform.
      const transformed = new Float64Array(vertexCount * 3);
      for (let v = 0; v < vertexCount; v += 1) {
        const lx = posValues[v * 3] ?? 0;
        const ly = posValues[v * 3 + 1] ?? 0;
        const lz = posValues[v * 3 + 2] ?? 0;

        let [x, y, z] = transformPointMat4Float64(instance.matrix, lx, ly, lz);
        if (gltfUpAxis === 'Y') {
          [x, y, z] = transformPointMat4Float64(GLTF_YUP_TO_ZUP_MAT4, x, y, z);
        }
        if (rtcCenter !== null) {
          x += rtcCenter[0];
          y += rtcCenter[1];
          z += rtcCenter[2];
        }
        [x, y, z] = transformPointMat4Float64(tilesetTransform, x, y, z);

        transformed[v * 3] = x;
        transformed[v * 3 + 1] = y;
        transformed[v * 3 + 2] = z;
      }

      // Partition triangles by featureId and track texture image usage for Q3 wall stripping.
      const triCount = Math.floor(triIndices.length / 3);
      const localVertexMaps = new Map<string, Map<number, number>>();

      // Classify primitive triangles quickly for image wall/roof tagging
      const primClassification = classifyFeatureTriangles(
        transformed,
        null,
        triIndices,
        roofNormalCosThreshold,
      );
      if (imageIdx !== null) {
        if (primClassification.wallTriangles > 0 || primClassification.floorTriangles > 0) {
          imageUsedOnWall.add(imageIdx);
        } else if (primClassification.roofTriangles > 0) {
          imageUsedOnRoofOnly.add(imageIdx);
        } else {
          imageUsedOnWall.add(imageIdx);
        }
      }

      for (let t = 0; t < triCount; t += 1) {
        const i0 = triIndices[t * 3] ?? 0;
        const i1 = triIndices[t * 3 + 1] ?? 0;
        const i2 = triIndices[t * 3 + 2] ?? 0;

        let fid = 0;
        let tableIdx: number | null = null;
        if (featureIdAttr !== null) {
          fid = Math.round(featureIdAttr[i0] ?? 0);
          tableIdx = activePropertyTableIndex ?? (structuralTables.length > 0 ? 0 : null);
        } else if (meshFeaturesSpec !== undefined && meshFeaturesSpec.attribute === undefined) {
          fid = 0;
          tableIdx = activePropertyTableIndex ?? (structuralTables.length > 0 ? 0 : null);
        } else if (batchIds !== null) {
          fid = Math.round(batchIds[i0] ?? 0);
          tableIdx = null;
        }

        const acc = getOrCreateFeature(fid, tableIdx);
        const fKey = `${tableIdx ?? 'batch'}:${fid}`;
        let vMap = localVertexMaps.get(fKey);
        if (vMap === undefined) {
          vMap = new Map<number, number>();
          localVertexMaps.set(fKey, vMap);
        }

        const triVerts = [i0, i1, i2] as const;
        for (const origIdx of triVerts) {
          let mapped = vMap.get(origIdx);
          if (mapped === undefined) {
            mapped = acc.positionsEcef.length / 3;
            vMap.set(origIdx, mapped);
            acc.positionsEcef.push(
              transformed[origIdx * 3] ?? 0,
              transformed[origIdx * 3 + 1] ?? 0,
              transformed[origIdx * 3 + 2] ?? 0,
            );
          }
          acc.indices.push(mapped);
        }

        if (hasTexture) {
          acc.texturedTriangles += 1;
          totalTexturedTriangles += 1;
        } else {
          acc.untexturedTriangles += 1;
        }
      }
    }
  }

  // Finalize features with optional injected coordinate transform + surface classification.
  const features: ExtractedFeature[] = [];
  let totalTriangles = 0;
  let totalRoofTriangles = 0;
  let totalWallTriangles = 0;
  let totalFloorTriangles = 0;
  let totalOtherTriangles = 0;

  for (const acc of featureMap.values()) {
    const positionsEcef = new Float64Array(acc.positionsEcef);
    const indices = new Uint32Array(acc.indices);

    let minX = Number.POSITIVE_INFINITY;
    let minY = Number.POSITIVE_INFINITY;
    let minZ = Number.POSITIVE_INFINITY;
    let maxX = Number.NEGATIVE_INFINITY;
    let maxY = Number.NEGATIVE_INFINITY;
    let maxZ = Number.NEGATIVE_INFINITY;

    let positionsLocal: Float64Array | null = null;
    if (options.transformer !== undefined) {
      positionsLocal = new Float64Array(positionsEcef.length);
    }

    for (let i = 0; i < positionsEcef.length; i += 3) {
      const x = positionsEcef[i] ?? 0;
      const y = positionsEcef[i + 1] ?? 0;
      const z = positionsEcef[i + 2] ?? 0;
      if (x < minX) {
        minX = x;
      }
      if (y < minY) {
        minY = y;
      }
      if (z < minZ) {
        minZ = z;
      }
      if (x > maxX) {
        maxX = x;
      }
      if (y > maxY) {
        maxY = y;
      }
      if (z > maxZ) {
        maxZ = z;
      }

      if (positionsLocal !== null && options.transformer !== undefined) {
        const local = options.transformer.ecefToCorridorLocal({ x, y, z });
        positionsLocal[i] = local.xEastM;
        positionsLocal[i + 1] = local.yTpM ?? Number.NaN;
        positionsLocal[i + 2] = local.zSouthM;
      }
    }

    const cls = classifyFeatureTriangles(
      positionsEcef,
      positionsLocal,
      indices,
      roofNormalCosThreshold,
    );

    const triCount = Math.floor(indices.length / 3);
    totalTriangles += triCount;
    totalRoofTriangles += cls.roofTriangles;
    totalWallTriangles += cls.wallTriangles;
    totalFloorTriangles += cls.floorTriangles;
    totalOtherTriangles += cls.otherTriangles;

    features.push({
      featureId: acc.featureId,
      gmlId: extractGmlIdFromProperties(acc.properties),
      metadataSource: acc.metadataSource,
      metadataClass: acc.metadataClass,
      properties: acc.properties,
      positionsEcef,
      positionsLocal,
      indices,
      surfaceClasses: cls.surfaceClasses,
      roofIndices: cls.roofIndices,
      footprintBoundsLocal: computeLocalFootprintBounds(positionsLocal),
      boundsEcef: {
        min: [
          Number.isFinite(minX) ? minX : 0,
          Number.isFinite(minY) ? minY : 0,
          Number.isFinite(minZ) ? minZ : 0,
        ],
        max: [
          Number.isFinite(maxX) ? maxX : 0,
          Number.isFinite(maxY) ? maxY : 0,
          Number.isFinite(maxZ) ? maxZ : 0,
        ],
      },
      textureStats: {
        totalTriangles: triCount,
        texturedTriangles: acc.texturedTriangles,
        untexturedTriangles: acc.untexturedTriangles,
        roofTriangles: cls.roofTriangles,
        wallTriangles: cls.wallTriangles,
        floorTriangles: cls.floorTriangles,
        otherTriangles: cls.otherTriangles,
      },
      wallTexturesStripped: stripWallAtlases,
    });
  }

  // Compute Q3 wall atlas stripping byte accounting.
  let strippedImageCount = 0;
  let strippedWallImageBytes = 0;
  let retainedRoofImageCount = 0;
  let retainedRoofImageBytes = 0;

  for (let i = 0; i < imageByteLengths.length; i += 1) {
    const byteLen = imageByteLengths[i] ?? 0;
    const isRoofOnly = imageUsedOnRoofOnly.has(i) && !imageUsedOnWall.has(i);
    if (!stripWallAtlases) {
      retainedRoofImageCount += 1;
      retainedRoofImageBytes += byteLen;
    } else if (retainRoofTextures && isRoofOnly) {
      retainedRoofImageCount += 1;
      retainedRoofImageBytes += byteLen;
    } else {
      strippedImageCount += 1;
      strippedWallImageBytes += byteLen;
    }
  }

  const wallStrip: WallStripSummary = {
    wallAtlasesStripped: stripWallAtlases,
    retainRoofTextures,
    totalImagesInTile: imageByteLengths.length,
    webpImageCount: webpImages.length,
    strippedImageCount,
    strippedWallImageBytes,
    retainedRoofImageCount,
    retainedRoofImageBytes,
    totalTriangles,
    roofTriangles: totalRoofTriangles,
    wallTriangles: totalWallTriangles,
    floorTriangles: totalFloorTriangles,
    otherTriangles: totalOtherTriangles,
    texturedTrianglesBeforeStrip: totalTexturedTriangles,
    untexturedRatioBeforeStrip:
      totalTriangles > 0 ? (totalTriangles - totalTexturedTriangles) / totalTriangles : 1,
  };

  return {
    containerFormat: context.containerFormat,
    tileVersion: context.tileVersion,
    uri: options.uri ?? null,
    extensionsUsed: gltf.extensionsUsed ?? [],
    extensionsRequired: gltf.extensionsRequired ?? [],
    rtcCenter,
    rtcSource,
    tilesetTransform,
    gltfUpAxis,
    webpImages,
    features,
    wallStrip,
    dracoPrimitivesDecoded,
    structuralMetadataClasses: structuralTables.map((t) => t.className),
  };
}
