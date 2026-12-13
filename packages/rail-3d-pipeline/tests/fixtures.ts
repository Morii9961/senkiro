import { type EcefPoint, ecefSurfaceUpNormal, grs80GeodeticToEcef } from '../src/coords.ts';
import { encodeGsiDemPixel } from '../src/gsi-dem.ts';
import { encodePngRgb } from '../src/png.ts';

const TEXT_ENCODER = new TextEncoder();

function padBytes(bytes: Uint8Array, alignment: number, fillByte: number): Uint8Array {
  const rem = bytes.byteLength % alignment;
  if (rem === 0) {
    return bytes;
  }
  const padded = new Uint8Array(bytes.byteLength + (alignment - rem));
  padded.set(bytes);
  padded.fill(fillByte, bytes.byteLength);
  return padded;
}

/**
 * Builds a minimal valid RIFF/WEBP `VP8L` lossless image header with specified pixel dimensions.
 */
export function buildSyntheticWebpLossless(
  width: number,
  height: number,
  extraPayloadBytes = 64,
): Uint8Array {
  const vp8lPayloadLen = 5 + extraPayloadBytes;
  const paddedVp8lLen = vp8lPayloadLen + (vp8lPayloadLen % 2);
  const riffSize = 4 + 8 + paddedVp8lLen;
  const out = new Uint8Array(8 + riffSize);
  const view = new DataView(out.buffer);

  out.set(TEXT_ENCODER.encode('RIFF'), 0);
  view.setUint32(4, riffSize, true);
  out.set(TEXT_ENCODER.encode('WEBP'), 8);
  out.set(TEXT_ENCODER.encode('VP8L'), 12);
  view.setUint32(16, vp8lPayloadLen, true);
  out[20] = 0x2f; // VP8L signature
  const bits = ((width - 1) & 0x3fff) | (((height - 1) & 0x3fff) << 14);
  view.setUint32(21, bits >>> 0, true);
  return out;
}

/**
 * Builds a strictly 4-byte-aligned glTF 2.0 `.glb` binary container.
 */
export function buildSyntheticGlb(
  gltfJson: Record<string, unknown>,
  binPayload: Uint8Array,
): Uint8Array {
  const jsonBytes = padBytes(TEXT_ENCODER.encode(JSON.stringify(gltfJson)), 4, 0x20);
  const binBytes = padBytes(binPayload, 4, 0x00);

  const totalLength =
    12 + 8 + jsonBytes.byteLength + (binBytes.byteLength > 0 ? 8 + binBytes.byteLength : 0);
  const out = new Uint8Array(totalLength);
  const view = new DataView(out.buffer);

  view.setUint32(0, 0x46546c67, true); // 'glTF'
  view.setUint32(4, 2, true);
  view.setUint32(8, totalLength, true);

  let cursor = 12;
  view.setUint32(cursor, jsonBytes.byteLength, true);
  view.setUint32(cursor + 4, 0x4e4f534a, true); // 'JSON'
  out.set(jsonBytes, cursor + 8);
  cursor += 8 + jsonBytes.byteLength;

  if (binBytes.byteLength > 0) {
    view.setUint32(cursor, binBytes.byteLength, true);
    view.setUint32(cursor + 4, 0x004e4942, true); // 'BIN\0'
    out.set(binBytes, cursor + 8);
  }

  return out;
}

/**
 * Builds a strictly 8-byte-aligned 3D Tiles 1.0 `.b3dm` binary container.
 */
export function buildSyntheticB3dm(params: {
  readonly featureTableJson: Record<string, unknown>;
  readonly featureTableBin?: Uint8Array;
  readonly batchTableJson?: Record<string, unknown>;
  readonly batchTableBin?: Uint8Array;
  readonly glbBytes: Uint8Array;
}): Uint8Array {
  const ftJson = padBytes(TEXT_ENCODER.encode(JSON.stringify(params.featureTableJson)), 8, 0x20);
  const ftBin = padBytes(params.featureTableBin ?? new Uint8Array(0), 8, 0x00);
  const btJson = params.batchTableJson
    ? padBytes(TEXT_ENCODER.encode(JSON.stringify(params.batchTableJson)), 8, 0x20)
    : new Uint8Array(0);
  const btBin = padBytes(params.batchTableBin ?? new Uint8Array(0), 8, 0x00);

  const byteLength =
    28 +
    ftJson.byteLength +
    ftBin.byteLength +
    btJson.byteLength +
    btBin.byteLength +
    params.glbBytes.byteLength;

  const out = new Uint8Array(byteLength);
  const view = new DataView(out.buffer);

  view.setUint32(0, 0x6d643362, true); // 'b3dm'
  view.setUint32(4, 1, true);
  view.setUint32(8, byteLength, true);
  view.setUint32(12, ftJson.byteLength, true);
  view.setUint32(16, ftBin.byteLength, true);
  view.setUint32(20, btJson.byteLength, true);
  view.setUint32(24, btBin.byteLength, true);

  let cursor = 28;
  out.set(ftJson, cursor);
  cursor += ftJson.byteLength;
  out.set(ftBin, cursor);
  cursor += ftBin.byteLength;
  out.set(btJson, cursor);
  cursor += btJson.byteLength;
  out.set(btBin, cursor);
  cursor += btBin.byteLength;
  out.set(params.glbBytes, cursor);
  return out;
}

/**
 * Generates an ECEF-relative building box (local offsets around `originEcef`) oriented to
 * the local East-North-Up tangent frame at `(lonDeg, latDeg)` so roof triangles point strictly Up.
 * Returns separate roof (2 tris) and wall+floor (10 tris) index lists so tests can bind
 * distinct materials/WebP atlases to walls vs roofs.
 */
export function buildLocalEnuBuildingBox(params: {
  readonly lonDeg: number;
  readonly latDeg: number;
  readonly ellipsoidalBaseH: number;
  readonly widthM: number;
  readonly depthM: number;
  readonly heightM: number;
}): {
  readonly originEcef: EcefPoint;
  readonly positions: Float32Array;
  readonly roofIndices: Uint16Array;
  readonly wallIndices: Uint16Array;
  readonly floorIndices: Uint16Array;
} {
  const originEcef = grs80GeodeticToEcef(params.lonDeg, params.latDeg, params.ellipsoidalBaseH);
  const [ux, uy, uz] = ecefSurfaceUpNormal(originEcef);
  const lonRad = (params.lonDeg * Math.PI) / 180;
  // East unit vector in ECEF
  const ex = -Math.sin(lonRad);
  const ey = Math.cos(lonRad);
  const ez = 0;
  // North = Up x East
  const nx = uy * ez - uz * ey;
  const ny = uz * ex - ux * ez;
  const nz = ux * ey - uy * ex;

  const hw = params.widthM / 2;
  const hd = params.depthM / 2;
  const h = params.heightM;

  const toLocal = (east: number, north: number, up: number): readonly [number, number, number] => [
    east * ex + north * nx + up * ux,
    east * ey + north * ny + up * uy,
    east * ez + north * nz + up * uz,
  ];

  // 8 corners: 0..3 bottom (SW, SE, NE, NW), 4..7 top (SW, SE, NE, NW)
  const corners = [
    toLocal(-hw, -hd, 0), // 0 SW bottom
    toLocal(hw, -hd, 0), // 1 SE bottom
    toLocal(hw, hd, 0), // 2 NE bottom
    toLocal(-hw, hd, 0), // 3 NW bottom
    toLocal(-hw, -hd, h), // 4 SW top
    toLocal(hw, -hd, h), // 5 SE top
    toLocal(hw, hd, h), // 6 NE top
    toLocal(-hw, hd, h), // 7 NW top
  ];

  const positions = new Float32Array(corners.length * 3);
  for (let i = 0; i < corners.length; i += 1) {
    const c = corners[i];
    if (c !== undefined) {
      positions[i * 3] = c[0];
      positions[i * 3 + 1] = c[1];
      positions[i * 3 + 2] = c[2];
    }
  }

  // CCW outward winding in right-handed ENU:
  // Roof (+Up): (4, 5, 6), (4, 6, 7)
  const roofIndices = new Uint16Array([4, 5, 6, 4, 6, 7]);
  // Floor (-Up): (0, 2, 1), (0, 3, 2)
  const floorIndices = new Uint16Array([0, 2, 1, 0, 3, 2]);
  // 4 walls (8 tris)
  const wallIndices = new Uint16Array([
    0,
    1,
    5,
    0,
    5,
    4, // South wall
    1,
    2,
    6,
    1,
    6,
    5, // East wall
    2,
    3,
    7,
    2,
    7,
    6, // North wall
    3,
    0,
    4,
    3,
    4,
    7, // West wall
  ]);

  return { originEcef, positions, roofIndices, wallIndices, floorIndices };
}

/**
 * Generates a synthetic GSI Elevation PNG tile (`dem5a_png` or `dem_png`) for testing.
 */
export function buildSyntheticGsiDemPng(
  width: number,
  height: number,
  heightAt: (x: number, y: number) => number | null,
): Uint8Array {
  const rgb = new Uint8Array(width * height * 3);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const [r, g, b] = encodeGsiDemPixel(heightAt(x, y));
      const idx = (y * width + x) * 3;
      rgb[idx] = r;
      rgb[idx + 1] = g;
      rgb[idx + 2] = b;
    }
  }
  return encodePngRgb(width, height, rgb);
}

/**
 * Concatenates multiple binary chunks with 4-byte alignment, returning offsets & lengths.
 */
export function packBinaryBuffers(chunks: readonly Uint8Array[]): {
  readonly buffer: Uint8Array;
  readonly views: readonly { readonly byteOffset: number; readonly byteLength: number }[];
} {
  const views: { readonly byteOffset: number; readonly byteLength: number }[] = [];
  let cursor = 0;
  for (const chunk of chunks) {
    const aligned = (cursor + 3) & ~3;
    views.push({ byteOffset: aligned, byteLength: chunk.byteLength });
    cursor = aligned + chunk.byteLength;
  }
  const total = (cursor + 3) & ~3;
  const buffer = new Uint8Array(total);
  for (let i = 0; i < chunks.length; i += 1) {
    const chunk = chunks[i];
    const view = views[i];
    if (chunk !== undefined && view !== undefined) {
      buffer.set(chunk, view.byteOffset);
    }
  }
  return { buffer, views };
}
