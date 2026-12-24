/**
 * Reads individual entries of a (possibly multi-gigabyte) remote zip through HTTP range requests:
 * end-of-central-directory → central directory → only the local entries that are needed. Entry
 * bytes are CRC-checked after inflating; a mismatch is an error, never a partial result.
 */

import { inflateRawSync } from 'node:zlib';
import { crc32 } from '@senkiro/city-3d-core';
import type { ByteFetcher } from './fetcher.ts';

export interface ZipEntry {
  readonly name: string;
  /** 0 = stored, 8 = deflate. */
  readonly method: number;
  readonly compressedSize: number;
  readonly uncompressedSize: number;
  readonly localHeaderOffset: number;
  readonly crc32: number;
}

export class ZipFormatError extends Error {
  override readonly name = 'ZipFormatError';
}

const EOCD_SIG = 0x06054b50;
const ZIP64_LOCATOR_SIG = 0x07064b50;
const ZIP64_EOCD_SIG = 0x06064b50;
const CENTRAL_SIG = 0x02014b50;
const LOCAL_SIG = 0x04034b50;
const UTF8 = new TextDecoder('utf-8');

function view(bytes: Uint8Array): DataView {
  return new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
}

/** Parses a central directory blob into entries (handles ZIP64 extra fields). */
export function parseCentralDirectory(cd: Uint8Array, expectedCount: number): ZipEntry[] {
  const v = view(cd);
  const entries: ZipEntry[] = [];
  let p = 0;
  while (p + 46 <= cd.length && entries.length < expectedCount) {
    if (v.getUint32(p, true) !== CENTRAL_SIG) {
      throw new ZipFormatError(`Bad central directory signature at ${p}.`);
    }
    const method = v.getUint16(p + 10, true);
    const crc = v.getUint32(p + 16, true);
    let compressedSize = v.getUint32(p + 20, true);
    let uncompressedSize = v.getUint32(p + 24, true);
    const nameLen = v.getUint16(p + 28, true);
    const extraLen = v.getUint16(p + 30, true);
    const commentLen = v.getUint16(p + 32, true);
    let localHeaderOffset = v.getUint32(p + 42, true);
    const name = UTF8.decode(cd.subarray(p + 46, p + 46 + nameLen));
    let x = p + 46 + nameLen;
    const extraEnd = x + extraLen;
    while (x + 4 <= extraEnd) {
      const id = v.getUint16(x, true);
      const size = v.getUint16(x + 2, true);
      if (id === 0x0001) {
        let q = x + 4;
        if (uncompressedSize === 0xffffffff) {
          uncompressedSize = Number(v.getBigUint64(q, true));
          q += 8;
        }
        if (compressedSize === 0xffffffff) {
          compressedSize = Number(v.getBigUint64(q, true));
          q += 8;
        }
        if (localHeaderOffset === 0xffffffff) {
          localHeaderOffset = Number(v.getBigUint64(q, true));
        }
      }
      x += 4 + size;
    }
    entries.push({ name, method, compressedSize, uncompressedSize, localHeaderOffset, crc32: crc });
    p = extraEnd + commentLen;
  }
  if (entries.length !== expectedCount) {
    throw new ZipFormatError(
      `Central directory lists ${entries.length} entries, expected ${expectedCount}.`,
    );
  }
  return entries;
}

export class RemoteZip {
  readonly url: string;
  readonly totalBytes: number;
  readonly entries: readonly ZipEntry[];
  readonly #byName: Map<string, ZipEntry>;
  readonly #fetcher: ByteFetcher;

  private constructor(
    fetcher: ByteFetcher,
    url: string,
    totalBytes: number,
    entries: readonly ZipEntry[],
  ) {
    this.#fetcher = fetcher;
    this.url = url;
    this.totalBytes = totalBytes;
    this.entries = entries;
    this.#byName = new Map(entries.map((e) => [e.name, e]));
  }

  static async open(fetcher: ByteFetcher, sourceUrl: string): Promise<RemoteZip> {
    const url = await fetcher.resolve(sourceUrl);
    const total = await fetcher.size(url);
    const tailLen = Math.min(total, 65_535 + 22 + 20);
    const tail = await fetcher.fetch(url, { start: total - tailLen, end: total - 1 });
    const tv = view(tail);
    let eocd = -1;
    for (let i = tail.length - 22; i >= 0; i -= 1) {
      if (tv.getUint32(i, true) === EOCD_SIG) {
        eocd = i;
        break;
      }
    }
    if (eocd < 0) {
      throw new ZipFormatError(`${url}: end of central directory not found.`);
    }
    let count = tv.getUint16(eocd + 10, true);
    let cdSize = tv.getUint32(eocd + 12, true);
    let cdOffset = tv.getUint32(eocd + 16, true);
    if (count === 0xffff || cdSize === 0xffffffff || cdOffset === 0xffffffff) {
      const loc = eocd - 20;
      if (loc < 0 || tv.getUint32(loc, true) !== ZIP64_LOCATOR_SIG) {
        throw new ZipFormatError(`${url}: ZIP64 locator missing.`);
      }
      const z64Offset = Number(tv.getBigUint64(loc + 8, true));
      const rec = await fetcher.fetch(url, { start: z64Offset, end: z64Offset + 55 });
      const rv = view(rec);
      if (rv.getUint32(0, true) !== ZIP64_EOCD_SIG) {
        throw new ZipFormatError(`${url}: ZIP64 end record missing.`);
      }
      count = Number(rv.getBigUint64(32, true));
      cdSize = Number(rv.getBigUint64(40, true));
      cdOffset = Number(rv.getBigUint64(48, true));
    }
    const cd = await fetcher.fetch(url, { start: cdOffset, end: cdOffset + cdSize - 1 });
    return new RemoteZip(fetcher, url, total, parseCentralDirectory(cd, count));
  }

  entry(name: string): ZipEntry | undefined {
    return this.#byName.get(name);
  }

  async read(entry: ZipEntry): Promise<Uint8Array> {
    const head = await this.#fetcher.fetch(this.url, {
      start: entry.localHeaderOffset,
      end: entry.localHeaderOffset + 29,
    });
    const hv = view(head);
    if (hv.getUint32(0, true) !== LOCAL_SIG) {
      throw new ZipFormatError(`${this.url}: bad local header for ${entry.name}.`);
    }
    const dataStart =
      entry.localHeaderOffset + 30 + hv.getUint16(26, true) + hv.getUint16(28, true);
    const raw =
      entry.compressedSize === 0
        ? new Uint8Array(0)
        : await this.#fetcher.fetch(this.url, {
            start: dataStart,
            end: dataStart + entry.compressedSize - 1,
          });
    let out: Uint8Array;
    if (entry.method === 0) {
      out = raw;
    } else if (entry.method === 8) {
      const inflated = inflateRawSync(raw);
      out = new Uint8Array(inflated.buffer, inflated.byteOffset, inflated.byteLength);
    } else {
      throw new ZipFormatError(`${entry.name}: unsupported zip method ${entry.method}.`);
    }
    if (out.length !== entry.uncompressedSize) {
      throw new ZipFormatError(
        `${entry.name}: inflated ${out.length} bytes, expected ${entry.uncompressedSize}.`,
      );
    }
    const actual = crc32(out);
    if (actual !== entry.crc32) {
      throw new ZipFormatError(
        `${entry.name}: CRC-32 0x${actual.toString(16)} does not match 0x${entry.crc32.toString(16)}.`,
      );
    }
    return out;
  }
}
