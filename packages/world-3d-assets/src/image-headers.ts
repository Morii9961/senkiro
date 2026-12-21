/**
 * Header-level validation for the three formats the asset library accepts. These checks are
 * deliberately strict: a file served as HTML by a dev-server fallback, a truncated download or a
 * renamed placeholder fails here before any GPU upload.
 */

export interface ImageHeaderInfo {
  readonly format: 'jpeg' | 'png' | 'radiance-hdr';
  readonly width: number;
  readonly height: number;
}

export class ImageHeaderError extends Error {
  override readonly name = 'ImageHeaderError';
}

const JPEG_SOF_MARKERS = new Set([
  0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf,
]);

/** JPEG: SOI, a frame header with non-zero dimensions, and EOI as the final two bytes. */
export function inspectJpeg(bytes: Uint8Array): ImageHeaderInfo {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) {
    throw new ImageHeaderError('Not a JPEG: missing SOI marker FF D8.');
  }
  if (bytes[bytes.length - 2] !== 0xff || bytes[bytes.length - 1] !== 0xd9) {
    throw new ImageHeaderError('JPEG does not end with EOI marker FF D9 (truncated?).');
  }
  let offset = 2;
  while (offset + 4 <= bytes.length) {
    if (bytes[offset] !== 0xff) {
      throw new ImageHeaderError(`JPEG marker expected at byte ${offset}.`);
    }
    let marker = bytes[offset + 1] as number;
    while (marker === 0xff && offset + 2 < bytes.length) {
      offset += 1;
      marker = bytes[offset + 1] as number;
    }
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      offset += 2;
      continue;
    }
    if (marker === 0xd9 || marker === 0xda) {
      break;
    }
    const length = ((bytes[offset + 2] as number) << 8) | (bytes[offset + 3] as number);
    if (length < 2 || offset + 2 + length > bytes.length) {
      throw new ImageHeaderError(`JPEG segment 0x${marker.toString(16)} overruns the file.`);
    }
    if (JPEG_SOF_MARKERS.has(marker)) {
      const height = ((bytes[offset + 5] as number) << 8) | (bytes[offset + 6] as number);
      const width = ((bytes[offset + 7] as number) << 8) | (bytes[offset + 8] as number);
      if (width === 0 || height === 0) {
        throw new ImageHeaderError('JPEG frame header has zero dimensions.');
      }
      return { format: 'jpeg', width, height };
    }
    offset += 2 + length;
  }
  throw new ImageHeaderError('JPEG has no frame header (SOFn) before the image data.');
}

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

/** PNG: signature, IHDR as the first chunk, IEND at the end. */
export function inspectPng(bytes: Uint8Array): ImageHeaderInfo {
  if (bytes.length < 45 || PNG_SIGNATURE.some((b, i) => bytes[i] !== b)) {
    throw new ImageHeaderError('Not a PNG: bad signature.');
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const ihdr = String.fromCharCode(...bytes.subarray(12, 16));
  if (view.getUint32(8) !== 13 || ihdr !== 'IHDR') {
    throw new ImageHeaderError('PNG does not start with an IHDR chunk.');
  }
  const iend = String.fromCharCode(...bytes.subarray(bytes.length - 8, bytes.length - 4));
  if (iend !== 'IEND') {
    throw new ImageHeaderError('PNG does not end with an IEND chunk (truncated?).');
  }
  const width = view.getUint32(16);
  const height = view.getUint32(20);
  if (width === 0 || height === 0) {
    throw new ImageHeaderError('PNG IHDR has zero dimensions.');
  }
  return { format: 'png', width, height };
}

/**
 * Radiance RGBE (`.hdr`): `#?RADIANCE` (or `#?RGBE`) signature, `FORMAT=32-bit_rle_rgbe`, a blank
 * line, a standard `-Y h +X w` resolution line, and pixel data that starts like an RLE scanline
 * of the declared width (or flat RGBE data).
 */
export function inspectRadianceHdr(bytes: Uint8Array): ImageHeaderInfo {
  const headLength = Math.min(bytes.length, 4096);
  let head = '';
  for (let i = 0; i < headLength; i += 1) {
    head += String.fromCharCode(bytes[i] as number);
  }
  if (!head.startsWith('#?RADIANCE\n') && !head.startsWith('#?RGBE\n')) {
    throw new ImageHeaderError('Not a Radiance HDR: missing "#?RADIANCE" signature.');
  }
  const blank = head.indexOf('\n\n');
  if (blank < 0) {
    throw new ImageHeaderError('Radiance HDR header is not terminated by a blank line.');
  }
  const headerLines = head.slice(0, blank).split('\n');
  if (!headerLines.includes('FORMAT=32-bit_rle_rgbe')) {
    throw new ImageHeaderError('Radiance HDR is not FORMAT=32-bit_rle_rgbe.');
  }
  const resolutionEnd = head.indexOf('\n', blank + 2);
  const resolution = head.slice(blank + 2, resolutionEnd);
  const match = /^-Y (\d+) \+X (\d+)$/.exec(resolution);
  if (resolutionEnd < 0 || !match) {
    throw new ImageHeaderError(`Radiance HDR resolution line "${resolution}" is not "-Y h +X w".`);
  }
  const height = Number(match[1]);
  const width = Number(match[2]);
  const data = resolutionEnd + 1;
  if (width === 0 || height === 0 || bytes.length - data < 4) {
    throw new ImageHeaderError('Radiance HDR has no pixel data.');
  }
  const isNewRle = bytes[data] === 2 && bytes[data + 1] === 2;
  if (isNewRle) {
    const scanWidth = ((bytes[data + 2] as number) << 8) | (bytes[data + 3] as number);
    if (scanWidth !== width) {
      throw new ImageHeaderError(`Radiance HDR scanline width ${scanWidth} ≠ declared ${width}.`);
    }
  } else if (bytes.length - data < width * height * 4) {
    throw new ImageHeaderError('Radiance HDR flat pixel data is shorter than declared.');
  }
  return { format: 'radiance-hdr', width, height };
}
