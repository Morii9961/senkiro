import type { EcefPosition } from '@senkiro/rail-3d-core';
import type * as THREE from 'three';

import type { PlateauTileContainer, PlateauTilesetVersion } from './registry.ts';

const RAD_TO_DEG = 180 / Math.PI;
const B3DM_MAGIC = 'b3dm';
const GLB_MAGIC = 'glTF';
const GLB_JSON_CHUNK_TYPE = 0x4e4f534a; // 'JSON'

export interface TilesetRegionDeg {
  readonly west: number;
  readonly south: number;
  readonly east: number;
  readonly north: number;
  readonly minHeightM: number;
  readonly maxHeightM: number;
}

export interface TilesetFormatDescriptor {
  readonly assetVersion: PlateauTilesetVersion;
  readonly rawVersion: string;
  readonly preferredContainer: PlateauTileContainer;
  readonly extensionsUsed: readonly string[];
  readonly extensionsRequired: readonly string[];
  readonly rootGeometricError: number;
  readonly rootRefine: 'REPLACE' | 'ADD';
  readonly rootRegionDeg: TilesetRegionDeg | null;
  readonly supportsStructuralMetadata: boolean;
  readonly supportsCesiumRtc: boolean;
}

export interface TileBinaryInspection {
  readonly container: PlateauTileContainer | 'unknown';
  readonly magic: string;
  readonly byteLength: number;
  readonly formatVersion: PlateauTilesetVersion;
  readonly rtcCenterEcef: EcefPosition | null;
  readonly gltfExtensionsUsed: readonly string[];
  readonly usesDraco: boolean;
  readonly usesWebpTexture: boolean;
  readonly usesMeshFeatures: boolean;
  readonly usesStructuralMetadata: boolean;
  readonly usesCesiumRtc: boolean;
  readonly imageMimeTypes: readonly string[];
  readonly featureCount: number | null;
}

export interface RawTilesetJsonLike {
  readonly asset?: {
    readonly version?: unknown;
  };
  readonly extensionsUsed?: unknown;
  readonly extensionsRequired?: unknown;
  readonly root?: {
    readonly geometricError?: unknown;
    readonly refine?: unknown;
    readonly boundingVolume?: {
      readonly region?: unknown;
    };
  };
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.filter((item): item is string => typeof item === 'string');
}

function parseRegionRad(region: unknown): TilesetRegionDeg | null {
  if (!Array.isArray(region) || region.length < 6) {
    return null;
  }
  const nums = region.slice(0, 6).map((v) => Number(v));
  if (nums.some((n) => !Number.isFinite(n))) {
    return null;
  }
  return {
    west: (nums[0] ?? 0) * RAD_TO_DEG,
    south: (nums[1] ?? 0) * RAD_TO_DEG,
    east: (nums[2] ?? 0) * RAD_TO_DEG,
    north: (nums[3] ?? 0) * RAD_TO_DEG,
    minHeightM: nums[4] ?? 0,
    maxHeightM: nums[5] ?? 0,
  };
}

/**
 * Inspects a fetched `tileset.json` and classifies it strictly by actual `asset.version`
 * (`1.0` -> `.b3dm` + `CESIUM_RTC` vs `1.1` -> `.glb` + `EXT_mesh_features` / `EXT_structural_metadata`),
 * overriding stale `catalogFormatVersion` metadata.
 */
export function inspectTilesetFormat(tileset: RawTilesetJsonLike): TilesetFormatDescriptor {
  const rawVersion =
    typeof tileset.asset?.version === 'string' ? tileset.asset.version.trim() : '1.0';
  const isV11 = rawVersion.startsWith('1.1');
  const assetVersion: PlateauTilesetVersion = isV11 ? '1.1' : '1.0';
  const extensionsUsed = asStringArray(tileset.extensionsUsed);
  const extensionsRequired = asStringArray(tileset.extensionsRequired);
  const rootGeometricError =
    typeof tileset.root?.geometricError === 'number' && Number.isFinite(tileset.root.geometricError)
      ? tileset.root.geometricError
      : 0;
  const rootRefine = tileset.root?.refine === 'ADD' ? 'ADD' : 'REPLACE';
  const rootRegionDeg = parseRegionRad(tileset.root?.boundingVolume?.region);

  return {
    assetVersion,
    rawVersion,
    preferredContainer: isV11 ? 'glb' : 'b3dm',
    extensionsUsed,
    extensionsRequired,
    rootGeometricError,
    rootRefine,
    rootRegionDeg,
    supportsStructuralMetadata:
      isV11 ||
      extensionsUsed.includes('3DTILES_metadata') ||
      extensionsUsed.includes('3DTILES_content_gltf'),
    supportsCesiumRtc: !isV11,
  };
}

function readAscii(bytes: Uint8Array, offset: number, length: number): string {
  let out = '';
  const end = Math.min(bytes.length, offset + length);
  for (let i = offset; i < end; i += 1) {
    out += String.fromCharCode(bytes[i] ?? 0);
  }
  return out;
}

function decodeUtf8(bytes: Uint8Array): string {
  return new TextDecoder('utf-8').decode(bytes).replace(/\0+$/g, '').trim();
}

interface EmbeddedGltfSummary {
  readonly extensionsUsed: readonly string[];
  readonly imageMimeTypes: readonly string[];
  readonly rtcCenterFromGltf: EcefPosition | null;
}

function parseGlbJsonSummary(glbBytes: Uint8Array): EmbeddedGltfSummary {
  if (glbBytes.byteLength < 20) {
    return { extensionsUsed: [], imageMimeTypes: [], rtcCenterFromGltf: null };
  }
  const view = new DataView(glbBytes.buffer, glbBytes.byteOffset, glbBytes.byteLength);
  const magic = readAscii(glbBytes, 0, 4);
  if (magic !== GLB_MAGIC) {
    return { extensionsUsed: [], imageMimeTypes: [], rtcCenterFromGltf: null };
  }
  const chunkLength = view.getUint32(12, true);
  const chunkType = view.getUint32(16, true);
  if (chunkType !== GLB_JSON_CHUNK_TYPE || 20 + chunkLength > glbBytes.byteLength) {
    return { extensionsUsed: [], imageMimeTypes: [], rtcCenterFromGltf: null };
  }
  const jsonText = decodeUtf8(glbBytes.subarray(20, 20 + chunkLength));
  try {
    const parsed = JSON.parse(jsonText) as {
      extensionsUsed?: unknown;
      images?: { mimeType?: unknown }[];
      extensions?: {
        CESIUM_RTC?: { center?: unknown };
      };
    };
    const extensionsUsed = asStringArray(parsed.extensionsUsed);
    const imageMimeSet = new Set<string>();
    if (Array.isArray(parsed.images)) {
      for (const img of parsed.images) {
        if (typeof img?.mimeType === 'string' && img.mimeType.length > 0) {
          imageMimeSet.add(img.mimeType);
        }
      }
    }
    let rtcCenterFromGltf: EcefPosition | null = null;
    const center = parsed.extensions?.CESIUM_RTC?.center;
    if (Array.isArray(center) && center.length >= 3) {
      const xM = Number(center[0]);
      const yM = Number(center[1]);
      const zM = Number(center[2]);
      if (Number.isFinite(xM) && Number.isFinite(yM) && Number.isFinite(zM)) {
        rtcCenterFromGltf = { xM, yM, zM };
      }
    }
    return {
      extensionsUsed,
      imageMimeTypes: [...imageMimeSet],
      rtcCenterFromGltf,
    };
  } catch {
    return { extensionsUsed: [], imageMimeTypes: [], rtcCenterFromGltf: null };
  }
}

/**
 * Dual-track binary inspector for 3D Tiles 1.0 (`.b3dm` + `CESIUM_RTC` / `RTC_CENTER`) and
 * 3D Tiles 1.1 (`.glb` + `EXT_mesh_features` / `EXT_structural_metadata`), also detecting
 * `KHR_draco_mesh_compression` and `EXT_texture_webp`.
 */
export function inspectTileBinary(buffer: ArrayBuffer | Uint8Array): TileBinaryInspection {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  const magic = bytes.byteLength >= 4 ? readAscii(bytes, 0, 4) : '';

  if (magic === B3DM_MAGIC && bytes.byteLength >= 28) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const featureTableJsonLen = view.getUint32(12, true);
    const featureTableBinLen = view.getUint32(16, true);
    const batchTableJsonLen = view.getUint32(20, true);
    const batchTableBinLen = view.getUint32(24, true);

    let rtcCenterEcef: EcefPosition | null = null;
    let featureCount: number | null = null;

    const ftStart = 28;
    const ftEnd = Math.min(bytes.byteLength, ftStart + featureTableJsonLen);
    if (featureTableJsonLen > 0 && ftEnd > ftStart) {
      const ftText = decodeUtf8(bytes.subarray(ftStart, ftEnd));
      try {
        const ft = JSON.parse(ftText) as {
          BATCH_LENGTH?: unknown;
          RTC_CENTER?: unknown;
        };
        if (typeof ft.BATCH_LENGTH === 'number' && Number.isFinite(ft.BATCH_LENGTH)) {
          featureCount = ft.BATCH_LENGTH;
        }
        if (Array.isArray(ft.RTC_CENTER) && ft.RTC_CENTER.length >= 3) {
          const xM = Number(ft.RTC_CENTER[0]);
          const yM = Number(ft.RTC_CENTER[1]);
          const zM = Number(ft.RTC_CENTER[2]);
          if (Number.isFinite(xM) && Number.isFinite(yM) && Number.isFinite(zM)) {
            rtcCenterEcef = { xM, yM, zM };
          }
        }
      } catch {
        // Ignore malformed feature table JSON in inspection path
      }
    }

    const glbOffset =
      28 + featureTableJsonLen + featureTableBinLen + batchTableJsonLen + batchTableBinLen;
    const glbSummary =
      glbOffset < bytes.byteLength
        ? parseGlbJsonSummary(bytes.subarray(glbOffset))
        : { extensionsUsed: [], imageMimeTypes: [], rtcCenterFromGltf: null };

    const finalRtc = rtcCenterEcef ?? glbSummary.rtcCenterFromGltf;
    const exts = glbSummary.extensionsUsed;
    return {
      container: 'b3dm',
      magic,
      byteLength: bytes.byteLength,
      formatVersion: '1.0',
      rtcCenterEcef: finalRtc,
      gltfExtensionsUsed: exts,
      usesDraco: exts.includes('KHR_draco_mesh_compression'),
      usesWebpTexture:
        exts.includes('EXT_texture_webp') || glbSummary.imageMimeTypes.includes('image/webp'),
      usesMeshFeatures: exts.includes('EXT_mesh_features'),
      usesStructuralMetadata: exts.includes('EXT_structural_metadata'),
      usesCesiumRtc: finalRtc !== null || exts.includes('CESIUM_RTC'),
      imageMimeTypes: glbSummary.imageMimeTypes,
      featureCount,
    };
  }

  if (magic === GLB_MAGIC && bytes.byteLength >= 20) {
    const glbSummary = parseGlbJsonSummary(bytes);
    const exts = glbSummary.extensionsUsed;
    return {
      container: 'glb',
      magic,
      byteLength: bytes.byteLength,
      formatVersion: '1.1',
      rtcCenterEcef: glbSummary.rtcCenterFromGltf,
      gltfExtensionsUsed: exts,
      usesDraco: exts.includes('KHR_draco_mesh_compression'),
      usesWebpTexture:
        exts.includes('EXT_texture_webp') || glbSummary.imageMimeTypes.includes('image/webp'),
      usesMeshFeatures: exts.includes('EXT_mesh_features'),
      usesStructuralMetadata: exts.includes('EXT_structural_metadata'),
      usesCesiumRtc: glbSummary.rtcCenterFromGltf !== null || exts.includes('CESIUM_RTC'),
      imageMimeTypes: glbSummary.imageMimeTypes,
      featureCount: null,
    };
  }

  return {
    container: 'unknown',
    magic,
    byteLength: bytes.byteLength,
    formatVersion: '1.0',
    rtcCenterEcef: null,
    gltfExtensionsUsed: [],
    usesDraco: false,
    usesWebpTexture: false,
    usesMeshFeatures: false,
    usesStructuralMetadata: false,
    usesCesiumRtc: false,
    imageMimeTypes: [],
    featureCount: null,
  };
}

/**
 * Deterministic 32-bit FNV-1a hash normalized to `(0, 1)` for stable per-building night window seeds.
 */
export function hashStringToUnitSeed(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return ((hash >>> 0) % 100000) / 100000;
}

/**
 * Extracts a deterministic per-mesh / per-building seed in `[0, 1)` from either:
 * - 3D Tiles 1.1 `EXT_mesh_features` / `EXT_structural_metadata` (`meshFeatures` / `structuralMetadata`)
 * - 3D Tiles 1.0 `_BATCHID` attribute / `batchTable`
 * - Stable object name + quantized spatial coordinates fallback
 */
export function extractStableBuildingSeed(
  object: THREE.Object3D,
  tileKey: string,
  fallbackWorldCenter?: { readonly x: number; readonly z: number },
): number {
  const userData = object.userData as Record<string, unknown>;
  const explicitId =
    typeof userData.gmlId === 'string'
      ? userData.gmlId
      : typeof userData.buildingId === 'string'
        ? userData.buildingId
        : null;
  if (explicitId) {
    return hashStringToUnitSeed(`id:${explicitId}`);
  }

  // Inspect 3D Tiles 1.1 EXT_mesh_features or 1.0 _BATCHID on geometry attributes
  const meshLike = object as Partial<THREE.Mesh>;
  const geom = meshLike.geometry;
  if (geom) {
    const featureIdAttr =
      geom.getAttribute('_FEATURE_ID_0') ??
      geom.getAttribute('_feature_id_0') ??
      geom.getAttribute('_BATCHID') ??
      geom.getAttribute('_batchid');
    if (featureIdAttr && featureIdAttr.count > 0) {
      const firstId = Math.round(featureIdAttr.getX(0));
      return hashStringToUnitSeed(`${tileKey}:fid:${firstId}`);
    }
  }

  const qx = fallbackWorldCenter
    ? Math.round(fallbackWorldCenter.x / 4)
    : Math.round(object.position.x / 4);
  const qz = fallbackWorldCenter
    ? Math.round(fallbackWorldCenter.z / 4)
    : Math.round(object.position.z / 4);
  return hashStringToUnitSeed(`${tileKey}:${object.name}:${qx}:${qz}`);
}
