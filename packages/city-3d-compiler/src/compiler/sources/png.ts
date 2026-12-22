/**
 * Minimal 8-bit PNG codec (grey, RGB, palette, grey+alpha, RGBA; no interlace) built on Node's
 * zlib. Used for GSI elevation tiles; the encoder exists for fixtures and debug output.
 */

import { deflateSync, inflateSync } from 'node:zlib';
import { crc32 } from '@senkiro/city-3d-core';

const SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10];

export class PngFormatError extends Error {
  override readonly name = 'PngFormatError';
}

export interface DecodedRgb {
  readonly width: number;
  readonly height: number;
  /** RGB bytes, row-major, top row first. */
  readonly rgb: Uint8Array;
}

function paeth(a: number, b: number, c: number): number {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) {
    return a;
  }
  return pb <= pc ? b : c;
}

export function decodePngRgb(bytes: Uint8Array): DecodedRgb {
  for (let i = 0; i < SIGNATURE.length; i += 1) {
    if (bytes[i] !== SIGNATURE[i]) {
      throw new PngFormatError('Not a PNG file.');
    }
  }
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let p = 8;
  let width = 0;
  let height = 0;
  let colorType = -1;
  let palette: Uint8Array | null = null;
  const idat: Uint8Array[] = [];
  while (p + 12 <= bytes.length) {
    const len = dv.getUint32(p);
    const type = String.fromCharCode(
      bytes[p + 4] as number,
      bytes[p + 5] as number,
      bytes[p + 6] as number,
      bytes[p + 7] as number,
    );
    if (p + 12 + len > bytes.length) {
      throw new PngFormatError(`Chunk ${type} is truncated.`);
    }
    const data = bytes.subarray(p + 8, p + 8 + len);
    if (crc32(bytes, p + 4, p + 8 + len) !== dv.getUint32(p + 8 + len)) {
      throw new PngFormatError(`Chunk ${type} fails its CRC.`);
    }
    if (type === 'IHDR') {
      width = dv.getUint32(p + 8);
      height = dv.getUint32(p + 12);
      const bitDepth = data[8];
      colorType = data[9] as number;
      if (bitDepth !== 8) {
        throw new PngFormatError(`Bit depth ${bitDepth} is not supported.`);
      }
      if (data[12] !== 0) {
        throw new PngFormatError('Interlaced PNGs are not supported.');
      }
    } else if (type === 'PLTE') {
      palette = data.slice();
    } else if (type === 'IDAT') {
      idat.push(data);
    } else if (type === 'IEND') {
      break;
    }
    p += 12 + len;
  }
  const channels = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[colorType];
  if (channels === undefined || width === 0 || height === 0) {
    throw new PngFormatError(`Unsupported colour type ${colorType}.`);
  }
  if (colorType === 3 && !palette) {
    throw new PngFormatError('Palette PNG without PLTE.');
  }
  const total = idat.reduce((n, c) => n + c.length, 0);
  const z = new Uint8Array(total);
  let o = 0;
  for (const c of idat) {
    z.set(c, o);
    o += c.length;
  }
  const raw = new Uint8Array(inflateSync(z));
  const stride = width * channels;
  if (raw.length < (stride + 1) * height) {
    throw new PngFormatError('Image data is shorter than the header declares.');
  }
  const pix = new Uint8Array(stride * height);
  for (let y = 0; y < height; y += 1) {
    const filter = raw[y * (stride + 1)];
    const src = y * (stride + 1) + 1;
    const dst = y * stride;
    for (let x = 0; x < stride; x += 1) {
      const rawByte = raw[src + x] as number;
      const a = x >= channels ? (pix[dst + x - channels] as number) : 0;
      const b = y > 0 ? (pix[dst - stride + x] as number) : 0;
      const c = x >= channels && y > 0 ? (pix[dst - stride + x - channels] as number) : 0;
      let value: number;
      switch (filter) {
        case 0:
          value = rawByte;
          break;
        case 1:
          value = rawByte + a;
          break;
        case 2:
          value = rawByte + b;
          break;
        case 3:
          value = rawByte + ((a + b) >> 1);
          break;
        case 4:
          value = rawByte + paeth(a, b, c);
          break;
        default:
          throw new PngFormatError(`Unknown filter ${filter} on row ${y}.`);
      }
      pix[dst + x] = value & 0xff;
    }
  }
  const rgb = new Uint8Array(width * height * 3);
  for (let i = 0; i < width * height; i += 1) {
    if (colorType === 2 || colorType === 6) {
      rgb[i * 3] = pix[i * channels] as number;
      rgb[i * 3 + 1] = pix[i * channels + 1] as number;
      rgb[i * 3 + 2] = pix[i * channels + 2] as number;
    } else if (colorType === 3) {
      const idx = (pix[i] as number) * 3;
      if (!palette || idx + 2 >= palette.length) {
        throw new PngFormatError('Palette index out of range.');
      }
      rgb[i * 3] = palette[idx] as number;
      rgb[i * 3 + 1] = palette[idx + 1] as number;
      rgb[i * 3 + 2] = palette[idx + 2] as number;
    } else {
      const g = pix[i * channels] as number;
      rgb[i * 3] = g;
      rgb[i * 3 + 1] = g;
      rgb[i * 3 + 2] = g;
    }
  }
  return { width, height, rgb };
}

function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const dv = new DataView(out.buffer);
  dv.setUint32(0, data.length);
  for (let i = 0; i < 4; i += 1) {
    out[4 + i] = type.charCodeAt(i);
  }
  out.set(data, 8);
  dv.setUint32(8 + data.length, crc32(out, 4, 8 + data.length));
  return out;
}

/** Encodes RGB (top row first) as an 8-bit truecolour PNG. */
export function encodePngRgb(width: number, height: number, rgb: Uint8Array): Uint8Array {
  if (rgb.length !== width * height * 3) {
    throw new PngFormatError('RGB buffer does not match the image size.');
  }
  const ihdr = new Uint8Array(13);
  const hv = new DataView(ihdr.buffer);
  hv.setUint32(0, width);
  hv.setUint32(4, height);
  ihdr[8] = 8;
  ihdr[9] = 2;
  const raw = new Uint8Array((width * 3 + 1) * height);
  for (let y = 0; y < height; y += 1) {
    raw.set(rgb.subarray(y * width * 3, (y + 1) * width * 3), y * (width * 3 + 1) + 1);
  }
  const parts = [
    Uint8Array.from(SIGNATURE),
    chunk('IHDR', ihdr),
    chunk('IDAT', new Uint8Array(deflateSync(raw))),
    chunk('IEND', new Uint8Array(0)),
  ];
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const part of parts) {
    out.set(part, o);
    o += part.length;
  }
  return out;
}
