import { ecefSurfaceUpNormal } from '../coords.ts';
import {
  SURFACE_CLASS_FLOOR,
  SURFACE_CLASS_OTHER,
  SURFACE_CLASS_ROOF,
  SURFACE_CLASS_WALL,
  type Vec3,
  type WebpImageInfo,
} from './types.ts';

/**
 * Inspects raw bytes for a RIFF/WEBP header and decodes VP8, VP8L, or VP8X dimensions.
 */
export function parseWebpHeader(
  bytes: Uint8Array,
  imageIndex: number,
  mimeType: string,
  referencedByExtTextureWebp: boolean,
): WebpImageInfo | null {
  const isWebpMagic =
    bytes.byteLength >= 16 &&
    bytes[0] === 0x52 && // R
    bytes[1] === 0x49 && // I
    bytes[2] === 0x46 && // F
    bytes[3] === 0x46 && // F
    bytes[8] === 0x57 && // W
    bytes[9] === 0x45 && // E
    bytes[10] === 0x42 && // B
    bytes[11] === 0x50; // P

  if (!isWebpMagic && mimeType.toLowerCase() !== 'image/webp' && !referencedByExtTextureWebp) {
    return null;
  }

  let format: WebpImageInfo['format'] = 'unknown';
  let width: number | null = null;
  let height: number | null = null;

  if (isWebpMagic && bytes.byteLength >= 30) {
    const fourcc = String.fromCharCode(
      bytes[12] ?? 0,
      bytes[13] ?? 0,
      bytes[14] ?? 0,
      bytes[15] ?? 0,
    );
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

    if (fourcc === 'VP8X') {
      format = 'VP8X';
      const wMinus1 = (bytes[24] ?? 0) | ((bytes[25] ?? 0) << 8) | ((bytes[26] ?? 0) << 16);
      const hMinus1 = (bytes[27] ?? 0) | ((bytes[28] ?? 0) << 8) | ((bytes[29] ?? 0) << 16);
      width = wMinus1 + 1;
      height = hMinus1 + 1;
    } else if (fourcc === 'VP8L' && bytes[20] === 0x2f) {
      format = 'VP8L';
      const bits = view.getUint32(21, true);
      width = (bits & 0x3fff) + 1;
      height = ((bits >> 14) & 0x3fff) + 1;
    } else if (
      fourcc === 'VP8 ' &&
      bytes[23] === 0x9d &&
      bytes[24] === 0x01 &&
      bytes[25] === 0x2a
    ) {
      format = 'VP8';
      width = view.getUint16(26, true) & 0x3fff;
      height = view.getUint16(28, true) & 0x3fff;
    }
  }

  return {
    imageIndex,
    byteLength: bytes.byteLength,
    mimeType: mimeType || 'image/webp',
    width,
    height,
    format,
    referencedByExtTextureWebp,
  };
}

/**
 * Classifies each triangle in a feature mesh into `ROOF`, `WALL`, `FLOOR`, or `OTHER`
 * using the local vertical up vector (either corridor `+Y` or ECEF ellipsoidal surface normal).
 */
export function classifyFeatureTriangles(
  positionsEcef: Float64Array,
  positionsLocal: Float64Array | null,
  indices: Uint32Array,
  roofNormalCosThreshold = 0.45,
): {
  readonly surfaceClasses: Uint8Array;
  readonly roofIndices: Uint32Array;
  readonly roofTriangles: number;
  readonly wallTriangles: number;
  readonly floorTriangles: number;
  readonly otherTriangles: number;
} {
  const triCount = Math.floor(indices.length / 3);
  const surfaceClasses = new Uint8Array(triCount);
  const roofIndexList: number[] = [];

  let roofTriangles = 0;
  let wallTriangles = 0;
  let floorTriangles = 0;
  let otherTriangles = 0;

  // Determine up vector once per feature if ECEF, or exact (0,1,0) if corridor local is available.
  let upVec: Vec3 = [0, 1, 0];
  const useLocal = positionsLocal !== null && positionsLocal.length === positionsEcef.length;
  const pos = useLocal ? positionsLocal : positionsEcef;

  if (!useLocal && positionsEcef.length >= 3) {
    const cx = positionsEcef[0] ?? 0;
    const cy = positionsEcef[1] ?? 0;
    const cz = positionsEcef[2] ?? 0;
    if (Math.hypot(cx, cy, cz) > 1_000_000) {
      upVec = ecefSurfaceUpNormal({ x: cx, y: cy, z: cz });
    }
  }

  const [ux, uy, uz] = upVec;

  for (let t = 0; t < triCount; t += 1) {
    const i0 = indices[t * 3] ?? 0;
    const i1 = indices[t * 3 + 1] ?? 0;
    const i2 = indices[t * 3 + 2] ?? 0;

    const ax = pos[i0 * 3] ?? 0;
    const ay = pos[i0 * 3 + 1] ?? 0;
    const az = pos[i0 * 3 + 2] ?? 0;

    const bx = pos[i1 * 3] ?? 0;
    const by = pos[i1 * 3 + 1] ?? 0;
    const bz = pos[i1 * 3 + 2] ?? 0;

    const cx = pos[i2 * 3] ?? 0;
    const cy = pos[i2 * 3 + 1] ?? 0;
    const cz = pos[i2 * 3 + 2] ?? 0;

    const e1x = bx - ax;
    const e1y = by - ay;
    const e1z = bz - az;
    const e2x = cx - ax;
    const e2y = cy - ay;
    const e2z = cz - az;

    const nx = e1y * e2z - e1z * e2y;
    const ny = e1z * e2x - e1x * e2z;
    const nz = e1x * e2y - e1y * e2x;
    const len = Math.hypot(nx, ny, nz);

    if (len < 1e-12) {
      surfaceClasses[t] = SURFACE_CLASS_OTHER;
      otherTriangles += 1;
      continue;
    }

    const cosUp = (nx * ux + ny * uy + nz * uz) / len;
    if (cosUp >= roofNormalCosThreshold) {
      surfaceClasses[t] = SURFACE_CLASS_ROOF;
      roofTriangles += 1;
      roofIndexList.push(i0, i1, i2);
    } else if (cosUp <= -roofNormalCosThreshold) {
      surfaceClasses[t] = SURFACE_CLASS_FLOOR;
      floorTriangles += 1;
    } else {
      surfaceClasses[t] = SURFACE_CLASS_WALL;
      wallTriangles += 1;
    }
  }

  return {
    surfaceClasses,
    roofIndices: new Uint32Array(roofIndexList),
    roofTriangles,
    wallTriangles,
    floorTriangles,
    otherTriangles,
  };
}

/**
 * Computes 2D outer footprint bounding box `[minX, minZ, maxX, maxZ]` in corridor local space.
 */
export function computeLocalFootprintBounds(
  positionsLocal: Float64Array | null,
): readonly [number, number, number, number] | null {
  if (positionsLocal === null || positionsLocal.length < 3) {
    return null;
  }
  let minX = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let minZ = Number.POSITIVE_INFINITY;
  let maxZ = Number.NEGATIVE_INFINITY;

  for (let i = 0; i < positionsLocal.length; i += 3) {
    const x = positionsLocal[i] ?? 0;
    const z = positionsLocal[i + 2] ?? 0;
    if (x < minX) {
      minX = x;
    }
    if (x > maxX) {
      maxX = x;
    }
    if (z < minZ) {
      minZ = z;
    }
    if (z > maxZ) {
      maxZ = z;
    }
  }
  return [minX, minZ, maxX, maxZ];
}

/**
 * Extracts canonical `gml:id` string from PLATEAU feature metadata (supporting both
 * 3D Tiles 1.0 BatchTable and 3D Tiles 1.1 `EXT_structural_metadata` key variants).
 */
export function extractGmlIdFromProperties(
  properties: Readonly<Record<string, unknown>>,
): string | null {
  const candidates = ['gml:id', 'gml_id', '_gml_id', 'gmlId', 'id', 'ID'];
  for (const key of candidates) {
    const value = properties[key];
    if (typeof value === 'string' && value.trim().length > 0) {
      return value.trim();
    }
  }
  return null;
}
