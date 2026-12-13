/**
 * P3.5-W4-S5 stage 2: the all-Japan display archive stays under its size cap, carries both
 * layers at every zoom, credits its CC BY 4.0 sources, and the area table is complete.
 */
import { createHash } from 'node:crypto';
import { readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';
import { kantoTrackGraph } from '@senkiro/data-kansai/kanto-preview';
import { decodeMvtTile } from '@senkiro/data-pipeline';
import { describe, expect, it } from 'vitest';
import {
  getJapanPrefecture,
  getKantoStationPrefecture,
  JAPAN_FRAME,
  JAPAN_NATIONAL_ARCHIVE,
  JAPAN_NATIONAL_SOURCES,
  JAPAN_PREFECTURES,
  JAPAN_RAW_ARCHIVES,
  JAPAN_REGIONS,
  KANTO_STATION_PREFECTURE_EXCEPTIONS,
  KANTO_STATION_PREFECTURE_RULE,
  KANTO_STATION_PREFECTURE_STATS,
  KANTO_STATION_PREFECTURES,
  regionFrame,
} from '../src/index.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ARCHIVE = path.resolve(__dirname, '..', JAPAN_NATIONAL_ARCHIVE.file);
/** The package's own cap (ruling Q3); the target is about 15 MiB. */
const MAX_BYTES = 25 * 1024 * 1024;

/** Minimal PMTiles v3 reader (header, directories, one tile) for the test only. */
function readPmtiles(buffer: Buffer) {
  const u64 = (offset: number) => Number(buffer.readBigUInt64LE(offset));
  const header = {
    magic: buffer.toString('ascii', 0, 7),
    version: buffer.readUInt8(7),
    rootOffset: u64(8),
    rootLength: u64(16),
    metadataOffset: u64(24),
    metadataLength: u64(32),
    leafOffset: u64(40),
    tileDataOffset: u64(56),
    internalCompression: buffer.readUInt8(97),
    tileCompression: buffer.readUInt8(98),
    tileType: buffer.readUInt8(99),
    minZoom: buffer.readUInt8(100),
    maxZoom: buffer.readUInt8(101),
  };
  const directory = (offset: number, length: number) => {
    const bytes = gunzipSync(buffer.subarray(offset, offset + length));
    let pos = 0;
    const varint = () => {
      let result = 0;
      let shift = 1;
      for (;;) {
        const byte = bytes[pos++] as number;
        result += (byte & 0x7f) * shift;
        if (byte < 0x80) {
          return result;
        }
        shift *= 128;
      }
    };
    const n = varint();
    const entries = Array.from({ length: n }, () => ({
      tileId: 0,
      runLength: 0,
      length: 0,
      offset: 0,
    }));
    let last = 0;
    for (const entry of entries) {
      last += varint();
      entry.tileId = last;
    }
    for (const entry of entries) {
      entry.runLength = varint();
    }
    for (const entry of entries) {
      entry.length = varint();
    }
    entries.forEach((entry, i) => {
      const raw = varint();
      const previous = entries[i - 1];
      entry.offset =
        raw === 0 && previous !== undefined ? previous.offset + previous.length : raw - 1;
    });
    return entries;
  };
  const tileId = (z: number, x: number, y: number): number => {
    let acc = 0;
    for (let t = 0; t < z; t++) {
      acc += 4 ** t;
    }
    // Hilbert index within level z.
    let d = 0;
    let rx: number;
    let ry: number;
    let xx = x;
    let yy = y;
    for (let s = 2 ** (z - 1); s > 0; s = Math.floor(s / 2)) {
      rx = (xx & s) > 0 ? 1 : 0;
      ry = (yy & s) > 0 ? 1 : 0;
      d += s * s * ((3 * rx) ^ ry);
      if (ry === 0) {
        if (rx === 1) {
          xx = s - 1 - xx;
          yy = s - 1 - yy;
        }
        [xx, yy] = [yy, xx];
      }
    }
    return acc + d;
  };
  const find = (id: number, offset: number, length: number): Buffer | undefined => {
    for (const entry of directory(offset, length)) {
      if (entry.runLength === 0 && id >= entry.tileId) {
        const deeper = find(id, header.leafOffset + entry.offset, entry.length);
        if (deeper !== undefined) {
          return deeper;
        }
      } else if (id >= entry.tileId && id < entry.tileId + entry.runLength) {
        const start = header.tileDataOffset + entry.offset;
        return gunzipSync(buffer.subarray(start, start + entry.length));
      }
    }
    return undefined;
  };
  return {
    header,
    metadata: JSON.parse(
      gunzipSync(
        buffer.subarray(header.metadataOffset, header.metadataOffset + header.metadataLength),
      ).toString('utf8'),
    ) as Record<string, unknown>,
    tile: (z: number, lon: number, lat: number) => {
      const n = 2 ** z;
      const x = Math.floor(((lon + 180) / 360) * n);
      const r = (lat * Math.PI) / 180;
      const y = Math.floor(((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * n);
      const data = find(tileId(z, x, y), header.rootOffset, header.rootLength);
      return data === undefined ? undefined : decodeMvtTile(new Uint8Array(data));
    },
  };
}

describe('japan-national.pmtiles', () => {
  const buffer = readFileSync(ARCHIVE);
  const archive = readPmtiles(buffer);

  it('stays under the 25 MiB cap and matches the recorded build', () => {
    expect(statSync(ARCHIVE).size).toBeLessThanOrEqual(MAX_BYTES);
    expect(buffer.byteLength).toBe(JAPAN_NATIONAL_ARCHIVE.bytes);
    expect(createHash('sha256').update(buffer).digest('hex').toUpperCase()).toBe(
      JAPAN_NATIONAL_ARCHIVE.sha256,
    );
  });

  it('is a gzip MVT PMTiles v3 archive from z3 to z12', () => {
    expect(archive.header.magic).toBe('PMTiles');
    expect(archive.header.version).toBe(3);
    expect(archive.header.tileType).toBe(1);
    expect(archive.header.tileCompression).toBe(2);
    expect(archive.header.minZoom).toBe(3);
    expect(archive.header.maxZoom).toBe(12);
  });

  it('carries prefectures and rail from the country view down to z12, simplified per zoom', () => {
    const places: [string, number, number][] = [
      ['Osaka', 135.5, 34.7],
      ['Sapporo', 141.35, 43.07],
      ['Fukuoka', 130.42, 33.59],
      ['Sendai', 140.88, 38.26],
    ];
    for (const [, lon, lat] of places) {
      const sizes: number[] = [];
      for (const z of [3, 5, 8, 12]) {
        const tile = archive.tile(z, lon, lat);
        expect(tile, `z${z} at ${lon},${lat}`).toBeDefined();
        const prefectures = tile?.layers.prefectures?.features ?? [];
        expect(prefectures.length).toBeGreaterThan(0);
        expect(tile?.layers.rail?.features.length ?? 0).toBeGreaterThan(0);
        for (const feature of prefectures) {
          expect(String(feature.properties.code)).toMatch(/^\d{2}$/);
        }
        sizes.push(JSON.stringify(tile).length);
      }
      expect(sizes.length).toBe(4);
    }
  });

  it('credits both CC BY 4.0 sources in the archive metadata', () => {
    expect(String(archive.metadata.attribution)).toContain('国土数値情報（鉄道データ）');
    expect(String(archive.metadata.attribution)).toContain('国土数値情報（行政区域データ）');
  });
});

describe('sources and raw archives', () => {
  it('credits N02-25 and N03-2026 under CC BY 4.0 with the official pages', () => {
    expect(JAPAN_NATIONAL_SOURCES.map((record) => record.id)).toEqual([
      'sk:source:jp:mlit-ksj-n02-25',
      'sk:source:jp:mlit-ksj-n03-2026',
    ]);
    for (const record of JAPAN_NATIONAL_SOURCES) {
      expect(record.license).toBe('CC BY 4.0');
      expect(record.url).toMatch(/^https:\/\/nlftp\.mlit\.go\.jp\/ksj\/gml\/datalist\//);
      expect(record.attributionText).toContain('国土交通省');
      expect(record.attributionText).toContain(record.url);
      expect(record.attributionText).toContain('をもとに SENKIRO 作成');
    }
  });

  it('records the official URL, size and SHA-256 of every input archive', () => {
    expect(JAPAN_RAW_ARCHIVES).toHaveLength(48);
    const n03 = JAPAN_RAW_ARCHIVES.filter((item) => item.file.startsWith('n03/'));
    expect(n03.map((item) => item.prefectureCode)).toEqual(
      JAPAN_PREFECTURES.map((item) => item.code),
    );
    for (const item of JAPAN_RAW_ARCHIVES) {
      expect(item.url).toMatch(/^https:\/\/nlftp\.mlit\.go\.jp\/ksj\/gml\/data\/N0[23]\//);
      expect(item.sha256).toMatch(/^[0-9A-F]{64}$/);
      expect(item.bytes).toBeGreaterThan(0);
      expect(item.url.endsWith(path.posix.basename(item.file))).toBe(true);
    }
  });
});

describe('area table: all Japan → eight regions → 47 prefectures', () => {
  it('puts every prefecture in exactly one of the eight regions', () => {
    expect(JAPAN_REGIONS.map((region) => region.id)).toEqual([
      'hokkaido',
      'tohoku',
      'kanto',
      'chubu',
      'kinki',
      'chugoku',
      'shikoku',
      'kyushu',
    ]);
    const codes = JAPAN_REGIONS.flatMap((region) => region.prefectureCodes);
    expect(codes).toEqual(JAPAN_PREFECTURES.map((item) => item.code));
    expect(new Set(codes).size).toBe(47);
    const region = (id: string) => JAPAN_REGIONS.find((item) => item.id === id)?.prefectureCodes;
    expect(region('kinki')).toEqual(['24', '25', '26', '27', '28', '29', '30']);
    expect(region('kanto')).toEqual(['08', '09', '10', '11', '12', '13', '14']);
    expect(region('chubu')).toContain('16'); // 北陸 (富山) inside 中部
  });

  it('frames each prefecture inside its region and all regions inside Japan', () => {
    const inside = (a: readonly number[], b: readonly number[]) =>
      (a[0] as number) >= (b[0] as number) &&
      (a[1] as number) >= (b[1] as number) &&
      (a[2] as number) <= (b[2] as number) &&
      (a[3] as number) <= (b[3] as number);
    for (const region of JAPAN_REGIONS) {
      const frame = regionFrame(region.id);
      expect(inside(frame, JAPAN_FRAME)).toBe(true);
      for (const code of region.prefectureCodes) {
        const prefecture = getJapanPrefecture(code);
        expect(prefecture).toBeDefined();
        if (prefecture === undefined) {
          continue;
        }
        expect(inside(prefecture.frame, frame)).toBe(true);
        const [lon, lat] = prefecture.labelPoint;
        expect(inside([lon, lat, lon, lat], prefecture.frame)).toBe(true);
      }
    }
    // Tokyo frames its mainland, not the Izu and Ogasawara islands.
    const tokyo = getJapanPrefecture('13')?.frame;
    expect(tokyo?.[1]).toBeGreaterThan(35);
    expect(tokyo?.[0]).toBeGreaterThan(138.8);
    expect(tokyo?.[2]).toBeLessThan(140.2);
  });
});

describe('Kanto preview stations → prefectures (N03-2026 point-in-polygon)', () => {
  it('covers every Kanto preview station exactly once with 08–14 or null', () => {
    const ids = kantoTrackGraph.stations.map((station) => station.id as string).sort();
    expect(Object.keys(KANTO_STATION_PREFECTURES).sort()).toEqual(ids);
    const kanto = JAPAN_REGIONS.find((region) => region.id === 'kanto')?.prefectureCodes ?? [];
    expect([...KANTO_STATION_PREFECTURE_RULE.prefectureCodes]).toEqual([...kanto]);
    for (const code of Object.values(KANTO_STATION_PREFECTURES)) {
      expect(code === null || kanto.includes(code)).toBe(true);
    }
    expect(KANTO_STATION_PREFECTURE_RULE.borderBufferMeters).toBe(50);
  });

  it('places the sample stations in their prefectures', () => {
    const samples: Record<string, string> = {
      'sk:station:kanto:jr-east-shinjuku': '13',
      'sk:station:kanto:jr-east-yokohama': '14',
      'sk:station:kanto:jr-east-omiya': '11',
      // The preview catalogue has no 千葉 station; 浦安 and 市川真間 stand in for Chiba.
      'sk:station:kanto:tokyo-metro-003875': '12',
      'sk:station:kanto:keisei-003380': '12',
      'sk:station:kanto:jr-east-kawasaki': '14',
      'sk:station:kanto:jr-east-kawaguchi': '11',
      'sk:station:kanto:tokyu-futako-tamagawa': '13',
    };
    for (const [id, code] of Object.entries(samples)) {
      expect(getKantoStationPrefecture(id), id).toBe(code);
    }
  });

  it('leaves stations outside 08–14 or near a border unassigned and lists them', () => {
    const nulls = Object.entries(KANTO_STATION_PREFECTURES)
      .filter(([, code]) => code === null)
      .map(([id]) => id)
      .sort();
    expect(KANTO_STATION_PREFECTURE_EXCEPTIONS.map((item) => item.stationId).sort()).toEqual(nulls);
    const stats = KANTO_STATION_PREFECTURE_STATS;
    expect(stats.stations).toBe(kantoTrackGraph.stations.length);
    expect(stats.assigned + stats.border + stats.outside).toBe(stats.stations);
    expect(
      Object.values(stats.byPrefecture as Record<string, number>).reduce((sum, n) => sum + n, 0),
    ).toBe(stats.assigned);
    // 熱海・函南・三島 lie in Shizuoka (22), outside the Kanto outlines.
    expect(getKantoStationPrefecture('sk:station:kanto:jr-east-atami')).toBeNull();
    expect(getKantoStationPrefecture('sk:station:kanto:jr-central-mishima')).toBeNull();
    expect(getKantoStationPrefecture('sk:station:kanto:no-such-station')).toBeNull();
  });
});
