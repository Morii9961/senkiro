import { deflateSync, inflateSync } from 'node:zlib';

const PNG_SIGNATURE = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array, initial = 0xffffffff): number {
  let c = initial >>> 0;
  for (let i = 0; i < bytes.byteLength; i += 1) {
    const b = bytes[i] ?? 0;
    c = (CRC_TABLE[(c ^ b) & 0xff] ?? 0) ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function paethPredictor(a: number, b: number, c: number): number {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) {
    return a;
  }
  if (pb <= pc) {
    return b;
  }
  return c;
}

export interface DecodedPng {
  readonly width: number;
  readonly height: number;
  readonly colorType: number;
  /** RGB buffer (`width * height * 3` bytes, row-major top-to-bottom). */
  readonly rgb: Uint8Array;
}

/**
 * Pure TypeScript 8-bit PNG decoder (color types 0 Grayscale, 2 RGB, 3 Indexed, 6 RGBA)
 * using Node's built-in `zlib.inflateSync` with full CRC32 and PNG filter validation.
 */
export function decodePng(bytes: Uint8Array): DecodedPng {
  if (bytes.byteLength < 33) {
    throw new Error(`PNG buffer too short (${bytes.byteLength} bytes).`);
  }
  for (let i = 0; i < PNG_SIGNATURE.length; i += 1) {
    if (bytes[i] !== PNG_SIGNATURE[i]) {
      throw new Error('Invalid PNG signature.');
    }
  }

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let offset = 8;
  let width = 0;
  let height = 0;
  let bitDepth = 0;
  let colorType = -1;
  let palette: Uint8Array | null = null;
  const idatChunks: Uint8Array[] = [];
  let sawIhdr = false;
  let sawIend = false;

  while (offset + 12 <= bytes.byteLength) {
    const length = view.getUint32(offset, false);
    const typeBytes = bytes.subarray(offset + 4, offset + 8);
    const chunkType = String.fromCharCode(
      typeBytes[0] ?? 0,
      typeBytes[1] ?? 0,
      typeBytes[2] ?? 0,
      typeBytes[3] ?? 0,
    );
    const dataStart = offset + 8;
    const dataEnd = dataStart + length;
    if (dataEnd + 4 > bytes.byteLength) {
      throw new Error(`PNG chunk "${chunkType}" truncated at offset ${offset}.`);
    }

    const expectedCrc = view.getUint32(dataEnd, false);
    const actualCrc = crc32(bytes.subarray(offset + 4, dataEnd));
    if (actualCrc !== expectedCrc) {
      throw new Error(
        `PNG CRC mismatch in chunk "${chunkType}" (expected 0x${expectedCrc.toString(16)}, got 0x${actualCrc.toString(16)}).`,
      );
    }

    const data = bytes.subarray(dataStart, dataEnd);
    if (chunkType === 'IHDR') {
      if (length !== 13) {
        throw new Error(`Invalid PNG IHDR length ${length}.`);
      }
      const ihdrView = new DataView(data.buffer, data.byteOffset, data.byteLength);
      width = ihdrView.getUint32(0, false);
      height = ihdrView.getUint32(4, false);
      bitDepth = data[8] ?? 0;
      colorType = data[9] ?? 0;
      const compression = data[10] ?? 0;
      const filterMethod = data[11] ?? 0;
      const interlace = data[12] ?? 0;
      if (bitDepth !== 8) {
        throw new Error(`Unsupported PNG bitDepth=${bitDepth}; only 8-bit PNG is supported.`);
      }
      if (compression !== 0 || filterMethod !== 0 || interlace !== 0) {
        throw new Error(
          `Unsupported PNG encoding (compression=${compression}, filter=${filterMethod}, interlace=${interlace}).`,
        );
      }
      sawIhdr = true;
    } else if (chunkType === 'PLTE') {
      palette = data;
    } else if (chunkType === 'IDAT') {
      idatChunks.push(data);
    } else if (chunkType === 'IEND') {
      sawIend = true;
      break;
    }

    offset = dataEnd + 4;
  }

  if (!sawIhdr || !sawIend || width <= 0 || height <= 0) {
    throw new Error('Malformed PNG: missing IHDR/IEND or invalid dimensions.');
  }

  let bytesPerPixel: number;
  switch (colorType) {
    case 0: // Grayscale
    case 3: // Indexed
      bytesPerPixel = 1;
      break;
    case 2: // RGB
      bytesPerPixel = 3;
      break;
    case 6: // RGBA
      bytesPerPixel = 4;
      break;
    default:
      throw new Error(`Unsupported PNG colorType=${colorType}.`);
  }

  const totalIdatLen = idatChunks.reduce((sum, c) => sum + c.byteLength, 0);
  const compressed = new Uint8Array(totalIdatLen);
  let pos = 0;
  for (const chunk of idatChunks) {
    compressed.set(chunk, pos);
    pos += chunk.byteLength;
  }

  const raw = new Uint8Array(inflateSync(compressed));
  const stride = width * bytesPerPixel;
  const expectedRawLen = height * (stride + 1);
  if (raw.byteLength < expectedRawLen) {
    throw new Error(`Decompressed PNG data too short (${raw.byteLength} < ${expectedRawLen}).`);
  }

  const reconstructed = new Uint8Array(height * stride);
  for (let y = 0; y < height; y += 1) {
    const filterType = raw[y * (stride + 1)] ?? 0;
    const srcRowStart = y * (stride + 1) + 1;
    const dstRowStart = y * stride;
    const prevRowStart = (y - 1) * stride;

    for (let x = 0; x < stride; x += 1) {
      const filt = raw[srcRowStart + x] ?? 0;
      const a = x >= bytesPerPixel ? (reconstructed[dstRowStart + x - bytesPerPixel] ?? 0) : 0;
      const b = y > 0 ? (reconstructed[prevRowStart + x] ?? 0) : 0;
      const c =
        x >= bytesPerPixel && y > 0 ? (reconstructed[prevRowStart + x - bytesPerPixel] ?? 0) : 0;

      let val: number;
      switch (filterType) {
        case 0:
          val = filt;
          break;
        case 1:
          val = (filt + a) & 0xff;
          break;
        case 2:
          val = (filt + b) & 0xff;
          break;
        case 3:
          val = (filt + ((a + b) >> 1)) & 0xff;
          break;
        case 4:
          val = (filt + paethPredictor(a, b, c)) & 0xff;
          break;
        default:
          throw new Error(`Unsupported PNG scanline filter type ${filterType} on row ${y}.`);
      }
      reconstructed[dstRowStart + x] = val;
    }
  }

  const rgb = new Uint8Array(width * height * 3);
  if (colorType === 2) {
    rgb.set(reconstructed);
  } else if (colorType === 6) {
    for (let i = 0, j = 0; i < reconstructed.byteLength; i += 4, j += 3) {
      rgb[j] = reconstructed[i] ?? 0;
      rgb[j + 1] = reconstructed[i + 1] ?? 0;
      rgb[j + 2] = reconstructed[i + 2] ?? 0;
    }
  } else if (colorType === 0) {
    for (let i = 0, j = 0; i < reconstructed.byteLength; i += 1, j += 3) {
      const g = reconstructed[i] ?? 0;
      rgb[j] = g;
      rgb[j + 1] = g;
      rgb[j + 2] = g;
    }
  } else if (colorType === 3) {
    if (palette === null) {
      throw new Error('Indexed PNG missing PLTE palette chunk.');
    }
    for (let i = 0, j = 0; i < reconstructed.byteLength; i += 1, j += 3) {
      const idx = (reconstructed[i] ?? 0) * 3;
      rgb[j] = palette[idx] ?? 0;
      rgb[j + 1] = palette[idx + 1] ?? 0;
      rgb[j + 2] = palette[idx + 2] ?? 0;
    }
  }

  return { width, height, colorType, rgb };
}

function makePngChunk(type: string, data: Uint8Array): Uint8Array {
  const chunk = new Uint8Array(12 + data.byteLength);
  const view = new DataView(chunk.buffer);
  view.setUint32(0, data.byteLength, false);
  chunk[4] = type.charCodeAt(0);
  chunk[5] = type.charCodeAt(1);
  chunk[6] = type.charCodeAt(2);
  chunk[7] = type.charCodeAt(3);
  chunk.set(data, 8);
  const checksum = crc32(chunk.subarray(4, 8 + data.byteLength));
  view.setUint32(8 + data.byteLength, checksum, false);
  return chunk;
}

/**
 * Pure TypeScript 8-bit RGB PNG encoder (for deterministic GSI DEM test fixtures).
 */
export function encodePngRgb(width: number, height: number, rgb: Uint8Array): Uint8Array {
  if (rgb.byteLength !== width * height * 3) {
    throw new Error(`encodePngRgb expected ${width * height * 3} bytes, got ${rgb.byteLength}.`);
  }

  const ihdr = new Uint8Array(13);
  const ihdrView = new DataView(ihdr.buffer);
  ihdrView.setUint32(0, width, false);
  ihdrView.setUint32(4, height, false);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 3;
  const raw = new Uint8Array(height * (stride + 1));
  for (let y = 0; y < height; y += 1) {
    raw[y * (stride + 1)] = 0; // None filter
    raw.set(rgb.subarray(y * stride, (y + 1) * stride), y * (stride + 1) + 1);
  }

  const compressed = new Uint8Array(deflateSync(raw));
  const ihdrChunk = makePngChunk('IHDR', ihdr);
  const idatChunk = makePngChunk('IDAT', compressed);
  const iendChunk = makePngChunk('IEND', new Uint8Array(0));

  const out = new Uint8Array(
    PNG_SIGNATURE.byteLength + ihdrChunk.byteLength + idatChunk.byteLength + iendChunk.byteLength,
  );
  let cursor = 0;
  out.set(PNG_SIGNATURE, cursor);
  cursor += PNG_SIGNATURE.byteLength;
  out.set(ihdrChunk, cursor);
  cursor += ihdrChunk.byteLength;
  out.set(idatChunk, cursor);
  cursor += idatChunk.byteLength;
  out.set(iendChunk, cursor);
  return out;
}
