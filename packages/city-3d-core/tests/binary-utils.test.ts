import { describe, expect, it } from 'vitest';
import {
  crc32,
  fromHalfFloat,
  isLittleEndianHost,
  toHalfFloat,
  Utf8DecodeError,
  utf8Decode,
  utf8Encode,
} from '../src/index.ts';

describe('crc32', () => {
  it('matches the IEEE check value', () => {
    expect(crc32(utf8Encode('123456789'))).toBe(0xcbf43926);
    expect(crc32(new Uint8Array(0))).toBe(0);
  });

  it('honours start/end offsets', () => {
    const bytes = utf8Encode('xx123456789yy');
    expect(crc32(bytes, 2, 11)).toBe(0xcbf43926);
  });
});

describe('utf8', () => {
  it('matches the platform encoder for mixed scripts', () => {
    const text = 'bldg_0001 · 建築物 · ジオイド · 🚃';
    const ours = utf8Encode(text);
    expect(ours).toEqual(new TextEncoder().encode(text));
    expect(utf8Decode(ours)).toBe(text);
  });

  it('rejects malformed sequences instead of substituting U+FFFD', () => {
    expect(() => utf8Decode(Uint8Array.of(0xe3, 0x81))).toThrow(Utf8DecodeError);
    expect(() => utf8Decode(Uint8Array.of(0xc0, 0xaf))).toThrow(/Overlong/);
    expect(() => utf8Decode(Uint8Array.of(0xff))).toThrow(/lead byte/);
    expect(() => utf8Decode(Uint8Array.of(0xed, 0xa0, 0x80))).toThrow(/code point/);
  });
});

describe('binary16', () => {
  it.each([
    [0, 0x0000],
    [1, 0x3c00],
    [-2, 0xc000],
    [0.5, 0x3800],
    [65504, 0x7bff],
    [65520, 0x7c00],
    [2 ** -24, 0x0001],
    [2 ** -14, 0x0400],
    [0.1, 0x2e66],
    [Number.POSITIVE_INFINITY, 0x7c00],
  ])('%f → 0x%s', (value, bits) => {
    expect(toHalfFloat(value)).toBe(bits);
  });

  it('round-trips every finite half value', () => {
    const mismatches: number[] = [];
    for (let bits = 0; bits < 0x10000; bits += 1) {
      if ((bits & 0x7c00) === 0x7c00) {
        continue;
      }
      const value = fromHalfFloat(bits);
      const back = toHalfFloat(value);
      if (!(back === bits || (value === 0 && (back & 0x7fff) === 0))) {
        mismatches.push(bits);
      }
    }
    expect(mismatches).toEqual([]);
  });

  it('keeps NaN as NaN', () => {
    expect(Number.isNaN(fromHalfFloat(toHalfFloat(Number.NaN)))).toBe(true);
  });

  it('runs on a little-endian host', () => {
    expect(isLittleEndianHost()).toBe(true);
  });
});
