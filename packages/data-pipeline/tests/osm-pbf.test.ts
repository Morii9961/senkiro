import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { deflateSync } from 'node:zlib';
import { Compression, PMTiles, type RangeResponse, type Source } from 'pmtiles';
import { describe, expect, it } from 'vitest';
import { decodeMvtTile } from '../src/mvt-decoder.ts';
import { readOsmBasemapPbf } from '../src/osm-pbf-reader.ts';
import { buildPmtilesArchive } from '../src/pmtiles-writer.ts';

function encodeVarint(n: number): number[] {
  const out: number[] = [];
  let v = n;
  while (v >= 128) {
    out.push((v % 128) | 0x80);
    v = Math.floor(v / 128);
  }
  out.push(v);
  return out;
}

function encodeSint(n: number): number[] {
  const u = n >= 0 ? n * 2 : -n * 2 - 1;
  return encodeVarint(u);
}

function fieldBytes(fieldNum: number, bytes: readonly number[]): number[] {
  return [...encodeVarint((fieldNum << 3) | 2), ...encodeVarint(bytes.length), ...bytes];
}

function fieldVarint(fieldNum: number, val: number): number[] {
  return [...encodeVarint((fieldNum << 3) | 0), ...encodeVarint(val)];
}

function packVarints(vals: readonly number[]): number[] {
  return vals.flatMap((v) => encodeVarint(v));
}

function packSints(vals: readonly number[]): number[] {
  return vals.flatMap((v) => encodeSint(v));
}

function buildMinimalPbf(): Buffer {
  // StringTable: 0="", 1="place", 2="city", 3="name", 4="Osaka",
  // 5="waterway", 6="river", 7="natural", 8="water", 9="highway", 10="secondary"
  const strings = [
    '',
    'place',
    'city',
    'name',
    'Osaka',
    'waterway',
    'river',
    'natural',
    'water',
    'highway',
    'secondary',
  ];
  const stringTable = strings.flatMap((s) => fieldBytes(1, [...Buffer.from(s, 'utf8')]));

  // 5 nodes with > 2^32 IDs (5_000_000_000 .. 5_000_000_004)
  // lat/lon in nanodegrees / 100: (34.69, 135.50) etc.
  const rawIds = [5_000_000_000, 5_000_000_001, 5_000_000_002, 5_000_000_003, 5_000_000_004];
  const rawLats = [346_900_000, 346_950_000, 346_950_000, 346_900_000, 346_800_000];
  const rawLons = [1_355_000_000, 1_355_000_000, 1_355_050_000, 1_355_050_000, 1_355_100_000];
  const idDeltas = rawIds.map((v, i) => (i === 0 ? v : v - (rawIds[i - 1] ?? 0)));
  const latDeltas = rawLats.map((v, i) => (i === 0 ? v : v - (rawLats[i - 1] ?? 0)));
  const lonDeltas = rawLons.map((v, i) => (i === 0 ? v : v - (rawLons[i - 1] ?? 0)));
  // Node 0 has place=city, name=Osaka; nodes 1..4 have no tags
  const keysVals = [1, 2, 3, 4, 0, 0, 0, 0, 0];

  const denseNodes = [
    ...fieldBytes(1, packSints(idDeltas)),
    ...fieldBytes(8, packSints(latDeltas)),
    ...fieldBytes(9, packSints(lonDeltas)),
    ...fieldBytes(10, packVarints(keysVals)),
  ];

  // Way 1: water polygon (0 -> 1 -> 2 -> 3 -> 0)
  const w1Refs = [5_000_000_000, 1, 1, 1, -3];
  const way1 = [
    ...fieldVarint(1, 101),
    ...fieldBytes(2, packVarints([7])),
    ...fieldBytes(3, packVarints([8])),
    ...fieldBytes(8, packSints(w1Refs)),
  ];

  // Way 2: secondary road (0 -> 4)
  const w2Refs = [5_000_000_000, 4];
  const way2 = [
    ...fieldVarint(1, 102),
    ...fieldBytes(2, packVarints([9])),
    ...fieldBytes(3, packVarints([10])),
    ...fieldBytes(8, packSints(w2Refs)),
  ];

  const group1 = fieldBytes(2, denseNodes);
  const group2 = [...fieldBytes(3, way1), ...fieldBytes(3, way2)];
  const primitiveBlock = Buffer.from([
    ...fieldBytes(1, stringTable),
    ...fieldBytes(2, group1),
    ...fieldBytes(2, group2),
  ]);

  const compressed = deflateSync(primitiveBlock);
  const blob = Buffer.from([
    ...fieldVarint(2, primitiveBlock.length),
    ...fieldBytes(3, [...compressed]),
  ]);
  const blobHeader = Buffer.from([
    ...fieldBytes(1, [...Buffer.from('OSMData', 'utf8')]),
    ...fieldVarint(3, blob.length),
  ]);
  const lenPrefix = Buffer.alloc(4);
  lenPrefix.writeInt32BE(blobHeader.length, 0);
  return Buffer.concat([lenPrefix, blobHeader, blob]);
}

function bufferSource(buf: Buffer): Source {
  return {
    getKey: () => 'memory',
    async getBytes(offset: number, length: number): Promise<RangeResponse> {
      const slice = buf.subarray(offset, Math.min(buf.length, offset + length));
      const copy = new Uint8Array(slice.length);
      copy.set(slice);
      return { data: copy.buffer };
    },
  };
}

describe('readOsmBasemapPbf and Polygon PMTiles round-trip', () => {
  it('decodes >32-bit node IDs, places, water polygons and roads from a PBF blob', async () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'senkiro-osm-'));
    try {
      const pbfPath = path.join(dir, 'sample.osm.pbf');
      writeFileSync(pbfPath, buildMinimalPbf());
      const extracted = readOsmBasemapPbf(pbfPath, [135.4, 34.6, 135.6, 34.8]);
      expect(extracted.places).toHaveLength(1);
      expect(extracted.places[0]?.name).toBe('Osaka');
      expect(extracted.waterPolygons).toHaveLength(1);
      expect(extracted.roads).toHaveLength(1);
      expect(extracted.roads[0]?.subkind).toBe('secondary');

      // Also verify Polygon PMTiles v3 encoding + decoding round-trip
      const archive = buildPmtilesArchive({
        minZoom: 10,
        maxZoom: 12,
        bounds: [135.4, 34.6, 135.6, 34.8],
        center: [135.5, 34.7, 11],
        layers: [
          {
            name: 'water_polygons',
            featureCollection: {
              type: 'FeatureCollection',
              features: extracted.waterPolygons.map((p) => ({
                type: 'Feature',
                properties: { id: p.id, subkind: p.subkind },
                geometry: { type: 'Polygon', coordinates: p.rings },
              })),
            },
          },
        ],
      });
      const pm = new PMTiles(bufferSource(archive));
      const header = await pm.getHeader();
      expect(header.tileCompression).toBe(Compression.Gzip);
      // Tile containing (135.502, 34.692) at z12
      const n = 2 ** 12;
      const x = Math.floor(((135.502 + 180) / 360) * n);
      const latRad = (34.692 * Math.PI) / 180;
      const y = Math.floor(
        ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n,
      );
      const tile = await pm.getZxy(12, x, y);
      expect(tile).toBeDefined();
      const decoded = decodeMvtTile(new Uint8Array(tile?.data ?? new ArrayBuffer(0)));
      expect(decoded.layers.water_polygons?.features).toHaveLength(1);
      expect(decoded.layers.water_polygons?.features[0]?.type).toBe(3);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
