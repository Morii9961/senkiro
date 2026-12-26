/**
 * PNG in and out with nothing but node:zlib, so that the same input gives the same bytes on every
 * machine that runs the same Node version. Eight bits, no interlace: what the fleet GLBs carry.
 */
import { crc32, deflateSync, inflateSync } from 'node:zlib';

export interface Picture {
  readonly width: number;
  readonly height: number;
  /** RGBA, eight bits. */
  readonly data: Uint8Array;
}

const SIGNATURE = Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10);
const CHANNELS: Readonly<Record<number, number>> = { 0: 1, 2: 3, 4: 2, 6: 4 };

export function decodePng(bytes: Uint8Array): Picture {
  if (SIGNATURE.some((b, i) => bytes[i] !== b)) {
    throw new Error('Not a PNG.');
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let width = 0;
  let height = 0;
  let channels = 0;
  let kind = 0;
  const parts: Uint8Array[] = [];
  for (let at = 8; at < bytes.length; ) {
    const size = view.getUint32(at);
    const type = String.fromCharCode(...bytes.subarray(at + 4, at + 8));
    const body = bytes.subarray(at + 8, at + 8 + size);
    if (type === 'IHDR') {
      width = view.getUint32(at + 8);
      height = view.getUint32(at + 12);
      kind = body[9] as number;
      channels = CHANNELS[kind] ?? 0;
      if (body[8] !== 8 || channels === 0 || body[12] !== 0) {
        throw new Error(`PNG type ${kind}, ${body[8]} bits, interlace ${body[12]}: not supported.`);
      }
    } else if (type === 'tRNS') {
      throw new Error('PNG with a tRNS chunk: not supported.');
    } else if (type === 'IDAT') {
      parts.push(body);
    }
    at += size + 12;
  }
  const stride = width * channels;
  const raw = inflateSync(Buffer.concat(parts), { chunkSize: (stride + 1) * height + 64 });
  const lines = new Uint8Array(stride * height);
  for (let y = 0; y < height; y += 1) {
    const filter = raw[y * (stride + 1)] as number;
    const from = y * (stride + 1) + 1;
    const to = y * stride;
    if (filter === 0) {
      lines.set(raw.subarray(from, from + stride), to);
      continue;
    }
    for (let x = 0; x < stride; x += 1) {
      const a = x >= channels ? (lines[to + x - channels] as number) : 0;
      const b = y > 0 ? (lines[to + x - stride] as number) : 0;
      const c = x >= channels && y > 0 ? (lines[to + x - stride - channels] as number) : 0;
      lines[to + x] = (raw[from + x] as number) + predict(filter, a, b, c);
    }
  }
  const data = new Uint8Array(width * height * 4);
  const grey = channels < 3;
  for (let i = 0; i < width * height; i += 1) {
    const p = i * channels;
    data[i * 4] = lines[p] as number;
    data[i * 4 + 1] = lines[grey ? p : p + 1] as number;
    data[i * 4 + 2] = lines[grey ? p : p + 2] as number;
    data[i * 4 + 3] = channels % 2 === 0 ? (lines[p + channels - 1] as number) : 255;
  }
  return { width, height, data };
}

function predict(filter: number, a: number, b: number, c: number): number {
  switch (filter) {
    case 0:
      return 0;
    case 1:
      return a;
    case 2:
      return b;
    case 3:
      return (a + b) >> 1;
    case 4:
      return paeth(a, b, c);
    default:
      throw new Error(`PNG filter ${filter} does not exist.`);
  }
}

function paeth(a: number, b: number, c: number): number {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
}

export function encodePng({ width, height, data }: Picture): Uint8Array {
  let opaque = true;
  for (let i = 3; i < data.length; i += 4) {
    if (data[i] !== 255) {
      opaque = false;
      break;
    }
  }
  const channels = opaque ? 3 : 4;
  const stride = width * channels;
  const lines = new Uint8Array(stride * height);
  for (let i = 0; i < width * height; i += 1) {
    for (let k = 0; k < channels; k += 1) {
      lines[i * channels + k] = data[i * 4 + k] as number;
    }
  }
  const raw = new Uint8Array((stride + 1) * height);
  const trial = new Uint8Array(stride);
  for (let y = 0; y < height; y += 1) {
    let least = Number.POSITIVE_INFINITY;
    const to = y * (stride + 1);
    for (let filter = 0; filter < 5; filter += 1) {
      let sum = 0;
      for (let x = 0; x < stride; x += 1) {
        const at = y * stride + x;
        const a = x >= channels ? (lines[at - channels] as number) : 0;
        const b = y > 0 ? (lines[at - stride] as number) : 0;
        const c = x >= channels && y > 0 ? (lines[at - stride - channels] as number) : 0;
        const v = ((lines[at] as number) - predict(filter, a, b, c)) & 255;
        trial[x] = v;
        sum += v < 128 ? v : 256 - v;
      }
      if (sum < least) {
        least = sum;
        raw[to] = filter;
        raw.set(trial, to + 1);
      }
    }
  }
  const head = new Uint8Array(13);
  const view = new DataView(head.buffer);
  view.setUint32(0, width);
  view.setUint32(4, height);
  head.set([8, opaque ? 2 : 6, 0, 0, 0], 8);
  return Buffer.concat([
    SIGNATURE,
    chunk('IHDR', head),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', new Uint8Array(0)),
  ]);
}

function chunk(type: string, body: Uint8Array): Uint8Array {
  const out = Buffer.alloc(body.length + 12);
  out.writeUInt32BE(body.length, 0);
  out.write(type, 4, 'ascii');
  out.set(body, 8);
  out.writeUInt32BE(crc32(out.subarray(4, body.length + 8)), body.length + 8);
  return out;
}

/** How the numbers of a picture average: light, directions, or plain values. */
export type PictureKind = 'color' | 'normal' | 'data';

const LINEAR = Float64Array.from({ length: 256 }, (_, i) => {
  const c = i / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
});

function toSrgb(v: number): number {
  return 255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
}

/** Shrinks a picture by the mean of the area each new pixel covers. */
export function shrink(p: Picture, width: number, height: number, kind: PictureKind): Picture {
  if (width > p.width || height > p.height) {
    throw new Error(`Cannot grow a picture from ${p.width}x${p.height} to ${width}x${height}.`);
  }
  // Weighted colour, alpha; the colour counts by its alpha.
  const sums = new Float64Array(width * height * 4);
  const columns = shares(p.width, width);
  const rows = shares(p.height, height);
  const { data: from } = p;
  const color = kind === 'color';
  for (let r = 0; r < rows.length; r += 3) {
    const line = (rows[r] as number) * p.width;
    const target = (rows[r + 1] as number) * width;
    const wy = rows[r + 2] as number;
    for (let c = 0; c < columns.length; c += 3) {
      const at = (line + (columns[c] as number)) * 4;
      const to = (target + (columns[c + 1] as number)) * 4;
      const w = wy * (columns[c + 2] as number);
      const alpha = (w * (from[at + 3] as number)) / 255;
      for (let k = 0; k < 3; k += 1) {
        const v = from[at + k] as number;
        sums[to + k] = (sums[to + k] as number) + (color ? alpha * (LINEAR[v] as number) : w * v);
      }
      sums[to + 3] = (sums[to + 3] as number) + alpha;
    }
  }
  const data = new Uint8Array(width * height * 4);
  for (let i = 0; i < data.length; i += 4) {
    const alpha = sums[i + 3] as number;
    let [x, y, z] = [sums[i] as number, sums[i + 1] as number, sums[i + 2] as number];
    if (color) {
      [x, y, z] = alpha > 0 ? [toSrgb(x / alpha), toSrgb(y / alpha), toSrgb(z / alpha)] : [0, 0, 0];
    } else if (kind === 'normal') {
      const n = [x, y, z].map((v) => v / 127.5 - 1) as [number, number, number];
      const length = Math.hypot(...n) || 1;
      [x, y, z] = n.map((v) => (v / length + 1) * 127.5) as [number, number, number];
    }
    data[i] = Math.round(x);
    data[i + 1] = Math.round(y);
    data[i + 2] = Math.round(z);
    data[i + 3] = Math.round(alpha * 255);
  }
  return { width, height, data };
}

/** Triples: old pixel, new pixel, share of the new one it fills. */
function shares(from: number, to: number): Float64Array {
  const step = from / to;
  const out: number[] = [];
  for (let i = 0; i < to; i += 1) {
    const [a, b] = [i * step, (i + 1) * step];
    for (let k = Math.floor(a); k < Math.min(from, Math.ceil(b - 1e-9)); k += 1) {
      out.push(k, i, (Math.min(b, k + 1) - Math.max(a, k)) / step);
    }
  }
  return Float64Array.from(out);
}

/** Mean of each channel, 0 to 1. */
export function mean({ data }: Picture): [number, number, number, number] {
  const sum: [number, number, number, number] = [0, 0, 0, 0];
  for (let i = 0; i < data.length; i += 1) {
    sum[(i % 4) as 0] += data[i] as number;
  }
  return sum.map((v) => v / (data.length / 4) / 255) as [number, number, number, number];
}
