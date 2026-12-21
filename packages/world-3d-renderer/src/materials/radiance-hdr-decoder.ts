import { toHalfFloat } from '@senkiro/city-3d-core';
import { inspectRadianceHdr, MissingRealWorldAssetError } from '@senkiro/world-3d-assets';
import * as THREE from 'three';

export interface DecodedRadianceHdr {
  readonly width: number;
  readonly height: number;
  /** Linear RGBA float32 pixels, length = width * height * 4 (row 0 = top of equirectangular map). */
  readonly rgbaFloat32: Float32Array;
  readonly maxLuminance: number;
}

/**
 * Decodes a verified Greg Ward 32-bit RLE (or uncompressed) Radiance `.hdr` file into linear
 * floating-point RGBA radiance values. Rejects malformed headers or truncated scanlines with
 * `MissingRealWorldAssetError('BAD_HEADER', ...)` — never synthesizes fallback pixels.
 */
export function decodeRadianceHdr(
  bytes: Uint8Array,
  assetPath = 'unknown.hdr',
): DecodedRadianceHdr {
  try {
    inspectRadianceHdr(bytes);
  } catch (error) {
    throw new MissingRealWorldAssetError(
      'BAD_HEADER',
      assetPath,
      error instanceof Error ? error.message : String(error),
    );
  }

  // Locate header end (blank line) + resolution line (-Y h +X w)
  let pos = 0;
  const maxHeader = Math.min(bytes.length, 4096);
  let blankPos = -1;
  for (let i = 0; i < maxHeader - 1; i += 1) {
    if (bytes[i] === 0x0a && bytes[i + 1] === 0x0a) {
      blankPos = i;
      break;
    }
  }
  if (blankPos < 0) {
    throw new MissingRealWorldAssetError(
      'BAD_HEADER',
      assetPath,
      'Radiance HDR header missing blank-line terminator.',
    );
  }

  let resEnd = -1;
  for (let i = blankPos + 2; i < maxHeader; i += 1) {
    if (bytes[i] === 0x0a) {
      resEnd = i;
      break;
    }
  }
  if (resEnd < 0) {
    throw new MissingRealWorldAssetError(
      'BAD_HEADER',
      assetPath,
      'Radiance HDR missing resolution line terminator.',
    );
  }

  let resLine = '';
  for (let i = blankPos + 2; i < resEnd; i += 1) {
    resLine += String.fromCharCode(bytes[i] ?? 0);
  }
  const match = /^-Y (\d+) \+X (\d+)$/.exec(resLine);
  if (!match) {
    throw new MissingRealWorldAssetError(
      'BAD_HEADER',
      assetPath,
      `Unsupported Radiance HDR resolution line "${resLine}".`,
    );
  }

  const height = Number(match[1]);
  const width = Number(match[2]);
  pos = resEnd + 1;

  const rgbaFloat32 = new Float32Array(width * height * 4);
  const scanline = new Uint8Array(width * 4);
  let maxLuminance = 0;

  for (let y = 0; y < height; y += 1) {
    if (pos + 4 > bytes.length) {
      throw new MissingRealWorldAssetError(
        'BAD_HEADER',
        assetPath,
        `Radiance HDR truncated at scanline ${y}/${height}.`,
      );
    }

    const b0 = bytes[pos] ?? 0;
    const b1 = bytes[pos + 1] ?? 0;
    const b2 = bytes[pos + 2] ?? 0;
    const b3 = bytes[pos + 3] ?? 0;

    // New-style adaptive RLE scanline
    if (b0 === 2 && b1 === 2 && (b2 & 0x80) === 0) {
      const scanWidth = (b2 << 8) | b3;
      if (scanWidth !== width) {
        throw new MissingRealWorldAssetError(
          'BAD_HEADER',
          assetPath,
          `Radiance HDR scanline ${y} width ${scanWidth} != ${width}.`,
        );
      }
      pos += 4;

      for (let channel = 0; channel < 4; channel += 1) {
        let x = 0;
        while (x < width) {
          if (pos >= bytes.length) {
            throw new MissingRealWorldAssetError(
              'BAD_HEADER',
              assetPath,
              `Radiance HDR truncated during RLE channel ${channel} on row ${y}.`,
            );
          }
          const code = bytes[pos] ?? 0;
          pos += 1;
          if (code > 128) {
            const runLen = code - 128;
            if (pos >= bytes.length || x + runLen > width) {
              throw new MissingRealWorldAssetError(
                'BAD_HEADER',
                assetPath,
                `Radiance HDR RLE run overruns scanline ${y}.`,
              );
            }
            const val = bytes[pos] ?? 0;
            pos += 1;
            for (let k = 0; k < runLen; k += 1) {
              scanline[(x + k) * 4 + channel] = val;
            }
            x += runLen;
          } else {
            const literalLen = code;
            if (literalLen === 0 || pos + literalLen > bytes.length || x + literalLen > width) {
              throw new MissingRealWorldAssetError(
                'BAD_HEADER',
                assetPath,
                `Radiance HDR RLE literal overruns scanline ${y}.`,
              );
            }
            for (let k = 0; k < literalLen; k += 1) {
              scanline[(x + k) * 4 + channel] = bytes[pos + k] ?? 0;
            }
            pos += literalLen;
            x += literalLen;
          }
        }
      }
    } else {
      // Uncompressed flat RGBE scanline
      const rowBytes = width * 4;
      if (pos + rowBytes > bytes.length) {
        throw new MissingRealWorldAssetError(
          'BAD_HEADER',
          assetPath,
          `Radiance HDR uncompressed scanline ${y} truncated.`,
        );
      }
      scanline.set(bytes.subarray(pos, pos + rowBytes));
      pos += rowBytes;
    }

    // Flip Y for Three.js DataTexture default (flipY = true on equirectangular textures) or write
    // bottom-to-top so flipY = false works seamlessly with WebGL2 uploads.
    const dstRow = (height - 1 - y) * width * 4;
    for (let x = 0; x < width; x += 1) {
      const si = x * 4;
      const e = scanline[si + 3] ?? 0;
      const di = dstRow + si;
      if (e === 0) {
        rgbaFloat32[di] = 0;
        rgbaFloat32[di + 1] = 0;
        rgbaFloat32[di + 2] = 0;
        rgbaFloat32[di + 3] = 1;
      } else {
        const scale = 2 ** (e - 128 - 8);
        const r = ((scanline[si] ?? 0) + 0.5) * scale;
        const g = ((scanline[si + 1] ?? 0) + 0.5) * scale;
        const b = ((scanline[si + 2] ?? 0) + 0.5) * scale;
        rgbaFloat32[di] = r;
        rgbaFloat32[di + 1] = g;
        rgbaFloat32[di + 2] = b;
        rgbaFloat32[di + 3] = 1;
        const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        if (lum > maxLuminance) {
          maxLuminance = lum;
        }
      }
    }
  }

  return { width, height, rgbaFloat32, maxLuminance };
}

export interface HdriTextureOptions {
  readonly dataType?: typeof THREE.HalfFloatType | typeof THREE.FloatType;
}

/**
 * Decodes a Radiance `.hdr` buffer into a linear equirectangular `THREE.DataTexture`.
 */
export function decodeRadianceHdrToDataTexture(
  bytes: Uint8Array,
  assetPath: string,
  options: HdriTextureOptions = {},
): { readonly texture: THREE.DataTexture; readonly decoded: DecodedRadianceHdr } {
  const decoded = decodeRadianceHdr(bytes, assetPath);
  const dataType = options.dataType ?? THREE.HalfFloatType;

  let texture: THREE.DataTexture;
  if (dataType === THREE.HalfFloatType) {
    const halfData = new Uint16Array(decoded.rgbaFloat32.length);
    for (let i = 0; i < decoded.rgbaFloat32.length; i += 1) {
      // Clamp to IEEE 754 binary16 finite range (65504) to prevent Inf in PMREM convolution
      const clamped = Math.min(65_504, Math.max(0, decoded.rgbaFloat32[i] ?? 0));
      halfData[i] = toHalfFloat(clamped);
    }
    texture = new THREE.DataTexture(
      halfData,
      decoded.width,
      decoded.height,
      THREE.RGBAFormat,
      THREE.HalfFloatType,
    );
  } else {
    texture = new THREE.DataTexture(
      decoded.rgbaFloat32,
      decoded.width,
      decoded.height,
      THREE.RGBAFormat,
      THREE.FloatType,
    );
  }

  texture.mapping = THREE.EquirectangularReflectionMapping;
  texture.colorSpace = THREE.LinearSRGBColorSpace;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  texture.flipY = false;
  texture.needsUpdate = true;

  return { texture, decoded };
}
