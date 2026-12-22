import { deflateSync } from 'node:zlib';
import { getBuiltinCityPack, projectToJprcs, unprojectFromJprcs } from '@senkiro/city-3d-core';
import { describe, expect, it } from 'vitest';
import { assembleRings, extractOsmFeatures, parseWidth } from '../src/compiler/osm/osm-features.ts';
import { OsmPbfError, readOsmPbf, readOverpassJson } from '../src/compiler/osm/osm-pbf.ts';
import {
  type ByteRange,
  fetchInChunks,
  MemoryFetcher,
  SourceFetchError,
} from '../src/compiler/sources/fetcher.ts';
import { buildOsmPbf, type PbfNode, type PbfWay } from './fixtures/synthetic-city.ts';

const BOX = { west: 135, east: 136, south: 34, north: 35 };

const nodes: PbfNode[] = [
  { id: 12_345_678_901, lon: 135.5, lat: 34.7, tags: { natural: 'tree', 'name:ja': '桜' } },
  { id: 7, lon: 135.1234567, lat: 34.7654321 },
  { id: 8, lon: 135.2, lat: 34.6 },
  { id: 9, lon: 140.0, lat: 40.0, tags: { natural: 'tree' } },
];
const ways: PbfWay[] = [
  { id: 100, refs: [8, 7, 9], tags: { highway: 'residential', name: '道' } },
  { id: 101, refs: [9], tags: { highway: 'service' } },
];

describe('OSM PBF', () => {
  it('round-trips dense nodes, ways and relations, filtered to the box', () => {
    const data = readOsmPbf(
      buildOsmPbf(nodes, ways, [
        {
          id: 55,
          tags: { type: 'multipolygon', natural: 'water' },
          members: [
            { type: 1, ref: 100, role: 'outer' },
            { type: 0, ref: 7, role: '' },
          ],
        },
        { id: 56, tags: { type: 'route' }, members: [{ type: 1, ref: 101, role: '' }] },
      ]),
      BOX,
    );
    expect([...data.nodes.keys()].sort((a, b) => a - b)).toEqual([7, 8, 12_345_678_901]);
    expect(data.nodes.get(12_345_678_901)?.tags).toEqual({ natural: 'tree', 'name:ja': '桜' });
    expect(data.nodes.get(7)?.lon).toBeCloseTo(135.1234567, 9);
    expect(data.nodes.get(7)?.lat).toBeCloseTo(34.7654321, 9);
    expect(data.nodes.get(7)?.tags).toBeNull();
    expect([...data.ways]).toEqual([
      [100, { refs: [8, 7, 9], tags: { highway: 'residential', name: '道' } }],
    ]);
    expect(data.relations).toEqual([
      {
        id: 55,
        tags: { type: 'multipolygon', natural: 'water' },
        members: [
          { type: 'way', ref: 100, role: 'outer' },
          { type: 'node', ref: 7, role: '' },
        ],
      },
    ]);
    expect(data.replicationTimestamp).toBe(new Date(1_766_000_000_000).toISOString());
  });

  it('skips unknown length-delimited fields without losing its place', () => {
    // BlobHeader with an `indexdata` field (2) between type and datasize.
    const payload = new Uint8Array(deflateSync(new Uint8Array(0)));
    const blob = Uint8Array.of(0x10, 0, 0x1a, payload.length, ...payload);
    const type = new TextEncoder().encode('OSMData');
    const header = Uint8Array.of(0x0a, type.length, ...type, 0x12, 3, 9, 9, 9, 0x18, blob.length);
    const file = Uint8Array.of(0, 0, 0, header.length, ...header, ...blob);
    expect(readOsmPbf(file, BOX).nodes.size).toBe(0);
  });

  it('rejects truncated and unsorted files', () => {
    const pbf = buildOsmPbf(nodes, ways);
    expect(() => readOsmPbf(pbf.subarray(0, pbf.length - 5), BOX)).toThrow(OsmPbfError);
    // Two extracts back to back put nodes after ways.
    const doubled = new Uint8Array(pbf.length * 2);
    doubled.set(pbf);
    doubled.set(pbf, pbf.length);
    expect(() => readOsmPbf(doubled, BOX)).toThrow(/not sorted/);
  });

  it('reads Overpass JSON into the same structure', () => {
    const data = readOverpassJson(
      JSON.stringify({
        osm3s: { timestamp_osm_base: '2026-12-21T00:00:00Z' },
        elements: [
          { type: 'node', id: 1, lon: 135.5, lat: 34.5, tags: { natural: 'tree' } },
          { type: 'way', id: 2, nodes: [1], tags: { highway: 'service' } },
        ],
      }),
    );
    expect(data.nodes.get(1)?.tags).toEqual({ natural: 'tree' });
    expect(data.ways.get(2)?.refs).toEqual([1]);
    expect(data.replicationTimestamp).toBe('2026-12-21T00:00:00Z');
  });
});

describe('chunked downloads', () => {
  it('reassembles ranges in order and requests only ranges for large files', async () => {
    const bytes = Uint8Array.from({ length: 1000 }, (_, i) => (i * 31) % 251);
    const ranges: ByteRange[] = [];
    class Spy extends MemoryFetcher {
      override fetch(url: string, range?: ByteRange): Promise<Uint8Array> {
        if (range) {
          ranges.push(range);
        }
        return super.fetch(url, range);
      }
    }
    const f = new Spy().set('u', bytes);
    expect(await fetchInChunks(f, 'u', 300)).toEqual(bytes);
    expect(ranges.map((r) => r.end - r.start + 1).sort((a, b) => a - b)).toEqual([
      100, 300, 300, 300,
    ]);
    await expect(fetchInChunks(f, 'missing')).rejects.toThrow(SourceFetchError);
  });
});

describe('OSM classification', () => {
  const epsg = getBuiltinCityPack('osaka-umeda-loop').epsgZone;
  const origin = projectToJprcs(epsg, 135.5, 34.7);
  const node = (id: number, e: number, n: number, tags?: Record<string, string>): PbfNode => {
    const p = unprojectFromJprcs(epsg, origin.easting + e, origin.northing + n);
    return tags ? { id, lon: p.lonDeg, lat: p.latDeg, tags } : { id, lon: p.lonDeg, lat: p.latDeg };
  };
  const square = [node(1, 0, 0), node(2, 100, 0), node(3, 100, 100), node(4, 0, 100)];
  const read = (w: PbfWay[], extra: PbfNode[] = []) =>
    extractOsmFeatures(readOsmPbf(buildOsmPbf([...square, ...extra], w), BOX), epsg);

  it('never drapes tunnels or bridges; bridges become overhead occluders', () => {
    const f = read([
      { id: 1, refs: [1, 2], tags: { highway: 'primary' } },
      { id: 2, refs: [2, 3], tags: { highway: 'motorway', bridge: 'viaduct', layer: '2' } },
      { id: 3, refs: [3, 4], tags: { highway: 'primary', tunnel: 'yes' } },
      { id: 4, refs: [1, 3], tags: { railway: 'rail', bridge: 'yes' } },
      { id: 5, refs: [1, 4], tags: { railway: 'subway', tunnel: 'yes', layer: '-2' } },
      { id: 6, refs: [2, 4], tags: { railway: 'rail' } },
      { id: 7, refs: [1, 2, 3, 4, 1], tags: { building: 'roof', min_height: '5', height: '6' } },
      { id: 8, refs: [1, 3], tags: { highway: 'pedestrian', bridge: 'yes', layer: '1' } },
      {
        id: 10,
        refs: [1, 2, 3, 4, 1],
        tags: { highway: 'pedestrian', area: 'yes', layer: '1' },
      },
      { id: 9, refs: [2, 4], tags: { highway: 'steps', layer: '1' } },
    ]);
    expect(f.sidewalks).toEqual([]);
    expect(f.pedestrianAreas).toEqual([]);
    expect(f.roads.map((r) => r.id)).toEqual(['osm:way/1']);
    expect(f.railways.map((r) => r.id)).toEqual(['osm:way/6']);
    expect(new Set(f.overhead.map((o) => `${o.id} ${o.shape} ${o.clearanceM}`))).toEqual(
      new Set([
        'osm:way/2 line 12',
        'osm:way/4 line 6',
        'osm:way/7 polygon 5',
        'osm:way/8 line 6',
        'osm:way/10 polygon 6',
      ]),
    );
    expect(f.stats.tunnelsSkipped).toBe(2);
  });

  it('reads widths, sidewalk sides, water rings and unmarked crossings', () => {
    const f = read([
      { id: 1, refs: [1, 2], tags: { highway: 'tertiary', width: '7.5 m', sidewalk: 'left' } },
      { id: 2, refs: [1, 2, 3, 4, 1], tags: { natural: 'water' } },
      {
        id: 3,
        refs: [1, 3],
        tags: { highway: 'footway', footway: 'crossing', crossing: 'unmarked' },
      },
      { id: 4, refs: [2, 4], tags: { highway: 'footway', footway: 'crossing', crossing: 'zebra' } },
    ]);
    expect(f.roads[0]).toMatchObject({ width: 7.5, sidewalkLeft: true, sidewalkRight: false });
    expect(f.waterAreas[0]?.outer).toHaveLength(8);
    expect(f.crossings.map((c) => c.id)).toEqual(['osm:way/4']);
    expect(parseWidth('12')).toBe(12);
    expect(parseWidth('wide')).toBeNull();
  });

  it('joins multipolygon members into rings and counts what cannot be closed', () => {
    expect(
      assembleRings([
        [1, 2, 3],
        [5, 4, 3],
        [5, 1],
      ]),
    ).toMatchObject({ open: 0 });
    expect(
      assembleRings([
        [1, 2, 3],
        [5, 4, 3],
        [5, 1],
      ]).rings[0],
    ).toHaveLength(5);
    expect(
      assembleRings([
        [1, 2],
        [3, 4],
      ]),
    ).toEqual({ rings: [], open: 2 });
  });
});
