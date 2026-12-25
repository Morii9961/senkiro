/**
 * SYNTHETIC TEST FIXTURES — not real data. Builds, for any `CityPackConfig`, a `MemoryFetcher`
 * serving source files in the real wire formats at the URLs the config declares:
 * GSI elevation PNG tiles (DEM5A with a no-data pond, DEM10B complete), seamlessphoto JPEG
 * tiles, a PLATEAU-style CityGML zip (bldg/veg/frn + a code list) and an OSM PBF extract.
 * Geometry is placed relative to the config's own origin, so the same generator exercises any
 * city and any plane rectangular zone.
 */

import { deflateRawSync, deflateSync } from 'node:zlib';
import {
  type CityPackConfig,
  crc32,
  createCityFrame,
  type TileIndex,
  unprojectFromJprcs,
} from '@senkiro/city-3d-core';
import jpeg from 'jpeg-js';
import { planeRectToLonLatBox, tilePlaneRect, unionRects } from '../../src/compiler/context.ts';
import { MemoryFetcher } from '../../src/compiler/sources/fetcher.ts';
import {
  globalPixelToLonLat,
  type LonLatBox,
  mesh3CodesCovering,
  XYZ_TILE_PX,
  xyzTilesCovering,
  xyzTileUrl,
} from '../../src/compiler/sources/geo-grids.ts';
import { encodePngRgb } from '../../src/compiler/sources/png.ts';

export interface SyntheticCity {
  readonly fetcher: MemoryFetcher;
  readonly tiles: TileIndex[];
  /** Synthetic terrain height (T.P.) at absolute plane coordinates. */
  readonly groundAt: (e: number, n: number) => number;
  /** Absolute plane coordinates of the synthetic features. */
  readonly anchors: {
    readonly sloped: { e: number; n: number };
    readonly pond: { e: number; n: number; radius: number };
  };
  readonly buildingIds: readonly string[];
}

// --- zip writer ------------------------------------------------------------------------------------

export function buildZip(files: readonly { name: string; data: Uint8Array }[]): Uint8Array {
  const parts: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;
  const enc = new TextEncoder();
  for (const f of files) {
    const name = enc.encode(f.name);
    const comp = new Uint8Array(deflateRawSync(f.data));
    const crc = crc32(f.data);
    const local = new Uint8Array(30 + name.length);
    const lv = new DataView(local.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(8, 8, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, comp.length, true);
    lv.setUint32(22, f.data.length, true);
    lv.setUint16(26, name.length, true);
    local.set(name, 30);
    const cd = new Uint8Array(46 + name.length);
    const cv = new DataView(cd.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(10, 8, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, comp.length, true);
    cv.setUint32(24, f.data.length, true);
    cv.setUint16(28, name.length, true);
    cv.setUint32(42, offset, true);
    cd.set(name, 46);
    parts.push(local, comp);
    central.push(cd);
    offset += local.length + comp.length;
  }
  const cdSize = central.reduce((n, c) => n + c.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, cdSize, true);
  ev.setUint32(16, offset, true);
  return concat([...parts, ...central, eocd]);
}

function concat(parts: readonly Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}

// --- protobuf / OSM PBF writer -------------------------------------------------------------------------

class PbWriter {
  readonly bytes: number[] = [];

  varint(v: number): this {
    let x = v;
    while (x >= 0x80) {
      this.bytes.push((x % 0x80) | 0x80);
      x = Math.floor(x / 0x80);
    }
    this.bytes.push(x);
    return this;
  }

  key(field: number, wire: number): this {
    return this.varint(field * 8 + wire);
  }

  uint(field: number, v: number): this {
    return this.key(field, 0).varint(v);
  }

  sint(field: number, v: number): this {
    return this.key(field, 0).varint(v < 0 ? -2 * v - 1 : 2 * v);
  }

  bytesField(field: number, data: Uint8Array | readonly number[]): this {
    this.key(field, 2).varint(data.length);
    for (const b of data) {
      this.bytes.push(b);
    }
    return this;
  }

  packed(field: number, values: readonly number[], signed: boolean, delta: boolean): this {
    const inner = new PbWriter();
    let prev = 0;
    for (const v of values) {
      const d = delta ? v - prev : v;
      prev = v;
      inner.varint(signed ? (d < 0 ? -2 * d - 1 : 2 * d) : d);
    }
    return this.bytesField(field, inner.bytes);
  }

  finish(): Uint8Array {
    return Uint8Array.from(this.bytes);
  }
}

export interface PbfNode {
  readonly id: number;
  readonly lon: number;
  readonly lat: number;
  readonly tags?: Record<string, string>;
}
export interface PbfWay {
  readonly id: number;
  readonly refs: readonly number[];
  readonly tags: Record<string, string>;
}
export interface PbfRelation {
  readonly id: number;
  readonly tags: Record<string, string>;
  readonly members: readonly { type: 0 | 1 | 2; ref: number; role: string }[];
}

export function buildOsmPbf(
  nodes: readonly PbfNode[],
  ways: readonly PbfWay[],
  relations: readonly PbfRelation[] = [],
): Uint8Array {
  const enc = new TextEncoder();
  const strings = [''];
  const sid = (s: string): number => {
    let i = strings.indexOf(s);
    if (i < 0) {
      i = strings.length;
      strings.push(s);
    }
    return i;
  };
  const blob = (type: string, data: Uint8Array): Uint8Array => {
    const b = new PbWriter()
      .uint(2, data.length)
      .bytesField(3, new Uint8Array(deflateSync(data)))
      .finish();
    const h = new PbWriter().bytesField(1, enc.encode(type)).uint(3, b.length).finish();
    const len = new Uint8Array(4);
    new DataView(len.buffer).setUint32(0, h.length);
    return concat([len, h, b]);
  };
  const header = new PbWriter()
    .bytesField(4, enc.encode('OsmSchema-V0.6'))
    .bytesField(4, enc.encode('DenseNodes'))
    .bytesField(5, enc.encode('Sort.Type_then_ID'))
    .uint(32, 1_766_000_000)
    .finish();
  const sorted = [...nodes].sort((a, b) => a.id - b.id);
  const kv: number[] = [];
  for (const n of sorted) {
    for (const [k, v] of Object.entries(n.tags ?? {})) {
      kv.push(sid(k), sid(v));
    }
    kv.push(0);
  }
  const dense = new PbWriter()
    .packed(
      1,
      sorted.map((n) => n.id),
      true,
      true,
    )
    .packed(
      8,
      sorted.map((n) => Math.round(n.lat * 1e7)),
      true,
      true,
    )
    .packed(
      9,
      sorted.map((n) => Math.round(n.lon * 1e7)),
      true,
      true,
    )
    .packed(10, kv, false, false)
    .finish();
  const nodeGroup = new PbWriter().bytesField(2, dense).finish();
  const wayGroup = new PbWriter();
  for (const w of [...ways].sort((a, b) => a.id - b.id)) {
    const entries = Object.entries(w.tags);
    wayGroup.bytesField(
      3,
      new PbWriter()
        .uint(1, w.id)
        .packed(
          2,
          entries.map(([k]) => sid(k)),
          false,
          false,
        )
        .packed(
          3,
          entries.map(([, v]) => sid(v)),
          false,
          false,
        )
        .packed(8, w.refs, true, true)
        .finish(),
    );
  }
  const relGroup = new PbWriter();
  for (const r of relations) {
    const entries = Object.entries(r.tags);
    relGroup.bytesField(
      4,
      new PbWriter()
        .uint(1, r.id)
        .packed(
          2,
          entries.map(([k]) => sid(k)),
          false,
          false,
        )
        .packed(
          3,
          entries.map(([, v]) => sid(v)),
          false,
          false,
        )
        .packed(
          8,
          r.members.map((m) => sid(m.role)),
          false,
          false,
        )
        .packed(
          9,
          r.members.map((m) => m.ref),
          true,
          true,
        )
        .packed(
          10,
          r.members.map((m) => m.type),
          false,
          false,
        )
        .finish(),
    );
  }
  const block = (group: Uint8Array): Uint8Array => {
    const st = new PbWriter();
    for (const s of strings) {
      st.bytesField(1, enc.encode(s));
    }
    return new PbWriter().bytesField(1, st.finish()).bytesField(2, group).uint(17, 100).finish();
  };
  const groups = [
    nodeGroup,
    wayGroup.finish(),
    ...(relations.length > 0 ? [relGroup.finish()] : []),
  ];
  // String table must be complete before blocks are serialised.
  const blocks = groups.map(block);
  return concat([blob('OSMHeader', header), ...blocks.map((b) => blob('OSMData', b))]);
}

// --- CityGML ----------------------------------------------------------------------------------------

type LL = (e: number, n: number) => [number, number];

function posList(ll: LL, pts: readonly (readonly [number, number, number])[]): string {
  const closed = [...pts, pts[0] as readonly [number, number, number]];
  return closed
    .map(([e, n, z]) => {
      const [lon, lat] = ll(e, n);
      return `${lat.toFixed(10)} ${lon.toFixed(10)} ${z.toFixed(3)}`;
    })
    .join(' ');
}

function polygonXml(
  ll: LL,
  outer: readonly (readonly [number, number, number])[],
  inner?: readonly (readonly [number, number, number])[],
): string {
  return `<gml:Polygon><gml:exterior><gml:LinearRing><gml:posList>${posList(ll, outer)}</gml:posList></gml:LinearRing></gml:exterior>${
    inner
      ? `<gml:interior><gml:LinearRing><gml:posList>${posList(ll, inner)}</gml:posList></gml:LinearRing></gml:interior>`
      : ''
  }</gml:Polygon>`;
}

export interface BoxSpec {
  readonly id: string;
  readonly e: number;
  readonly n: number;
  readonly w: number;
  readonly d: number;
  readonly base: number;
  readonly height: number;
  readonly usage: string;
  readonly lod: 1 | 2;
  readonly courtyard?: boolean;
}

export function buildingXml(ll: LL, b: BoxSpec): string {
  const x0 = b.e - b.w / 2;
  const x1 = b.e + b.w / 2;
  const y0 = b.n - b.d / 2;
  const y1 = b.n + b.d / 2;
  const z0 = b.base;
  const z1 = b.base + b.height;
  const roof: [number, number, number][] = [
    [x0, y0, z1],
    [x1, y0, z1],
    [x1, y1, z1],
    [x0, y1, z1],
  ];
  const hole: [number, number, number][] | undefined = b.courtyard
    ? [
        [b.e - b.w / 6, b.n - b.d / 6, z1],
        [b.e - b.w / 6, b.n + b.d / 6, z1],
        [b.e + b.w / 6, b.n + b.d / 6, z1],
        [b.e + b.w / 6, b.n - b.d / 6, z1],
      ]
    : undefined;
  const walls: [number, number, number][][] = [
    [
      [x0, y0, z0],
      [x1, y0, z0],
      [x1, y0, z1],
      [x0, y0, z1],
    ],
    [
      [x1, y0, z0],
      [x1, y1, z0],
      [x1, y1, z1],
      [x1, y0, z1],
    ],
    [
      [x1, y1, z0],
      [x0, y1, z0],
      [x0, y1, z1],
      [x1, y1, z1],
    ],
    [
      [x0, y1, z0],
      [x0, y0, z0],
      [x0, y0, z1],
      [x0, y1, z1],
    ],
  ];
  const ground: [number, number, number][] = [
    [x0, y0, z0],
    [x0, y1, z0],
    [x1, y1, z0],
    [x1, y0, z0],
  ];
  const head = `<bldg:Building gml:id="${b.id}"><bldg:usage codeSpace="../../codelists/Building_usage.xml">${b.usage}</bldg:usage><bldg:measuredHeight uom="m">${b.height}</bldg:measuredHeight><bldg:storeysAboveGround>${Math.max(1, Math.round(b.height / 3.5))}</bldg:storeysAboveGround>`;
  let geom: string;
  if (b.lod === 2) {
    const surf = (tag: string, poly: string): string =>
      `<bldg:boundedBy><bldg:${tag} gml:id="${b.id}-${tag}-${Math.abs(poly.length)}"><bldg:lod2MultiSurface><gml:MultiSurface><gml:surfaceMember>${poly}</gml:surfaceMember></gml:MultiSurface></bldg:lod2MultiSurface></bldg:${tag}></bldg:boundedBy>`;
    geom =
      surf('RoofSurface', polygonXml(ll, roof, hole)) +
      walls.map((w) => surf('WallSurface', polygonXml(ll, w))).join('') +
      surf('GroundSurface', polygonXml(ll, ground));
  } else {
    geom = `<bldg:lod1Solid><gml:Solid><gml:exterior><gml:CompositeSurface>${[
      ground,
      ...walls,
      roof,
    ]
      .map((p) => `<gml:surfaceMember>${polygonXml(ll, p)}</gml:surfaceMember>`)
      .join('')}</gml:CompositeSurface></gml:exterior></gml:Solid></bldg:lod1Solid>`;
  }
  return `<core:cityObjectMember>${head}${geom}</bldg:Building></core:cityObjectMember>`;
}

const GML_HEAD =
  '\ufeff<?xml version="1.0" encoding="UTF-8"?>\n<core:CityModel xmlns:core="http://www.opengis.net/citygml/2.0" xmlns:bldg="http://www.opengis.net/citygml/building/2.0" xmlns:veg="http://www.opengis.net/citygml/vegetation/2.0" xmlns:frn="http://www.opengis.net/citygml/cityfurniture/2.0" xmlns:gml="http://www.opengis.net/gml">';
const GML_TAIL = '</core:CityModel>';

// --- generator ----------------------------------------------------------------------------------------

/**
 * @param tiles tiles (relative to the tile containing the config origin) to populate.
 */
export function createSyntheticCity(
  config: CityPackConfig,
  relTiles: readonly { dx: number; dy: number }[] = [
    { dx: 0, dy: 0 },
    { dx: 1, dy: 0 },
    { dx: 0, dy: 1 },
    { dx: 1, dy: 1 },
  ],
  /** Tile column (relative) from which on no elevation product has data, as over open water. */
  seaFromDx = Number.POSITIVE_INFINITY,
): SyntheticCity {
  const frame = createCityFrame(config);
  const o = frame.originJprcs;
  const t0 = { tx: Math.floor(o.easting / 256), ty: Math.floor(o.northing / 256) };
  const tiles = relTiles.map((r) => ({ tx: t0.tx + r.dx, ty: t0.ty + r.dy }));
  const baseE = t0.tx * 256;
  const baseN = t0.ty * 256;
  // A gentle slope (3 % toward the north-east) plus a hill — exercises skirts and draping.
  const groundAt = (e: number, n: number): number =>
    20 +
    0.03 * (e - baseE) +
    0.02 * (n - baseN) +
    4 * Math.sin((e - baseE) / 90) * Math.cos((n - baseN) / 110);
  const ll: LL = (e, n) => {
    const p = unprojectFromJprcs(config.epsgZone, e, n);
    return [p.lonDeg, p.latDeg];
  };
  const pond = { e: baseE + 300, n: baseN + 300, radius: 18 };
  const fetcher = new MemoryFetcher();
  const area = unionRects(tiles.map((t) => tilePlaneRect(t, 400)));
  const box: LonLatBox = planeRectToLonLatBox(frame, area);

  // GSI elevation tiles.
  const zone = config.epsgZone;
  for (const src of config.gsiDemSources) {
    for (const t of xyzTilesCovering(box, src.zoom)) {
      const rgb = new Uint8Array(XYZ_TILE_PX * XYZ_TILE_PX * 3);
      for (let py = 0; py < XYZ_TILE_PX; py += 1) {
        for (let px = 0; px < XYZ_TILE_PX; px += 1) {
          const [lon, lat] = globalPixelToLonLat(
            t.x * 256 + px + 0.5,
            t.y * 256 + py + 0.5,
            src.zoom,
          );
          const p = frame.lonLatToJprcs(lon, lat);
          const i = (py * XYZ_TILE_PX + px) * 3;
          const na =
            p.easting > baseE + seaFromDx * 256 - 20 ||
            (src.priority === 1 &&
              Math.hypot(p.easting - pond.e, p.northing - pond.n) < pond.radius);
          const raw = na ? 0x800000 : Math.round(groundAt(p.easting, p.northing) * 100);
          rgb[i] = (raw >> 16) & 0xff;
          rgb[i + 1] = (raw >> 8) & 0xff;
          rgb[i + 2] = raw & 0xff;
        }
      }
      fetcher.set(xyzTileUrl(src.tileUrlTemplate, src.zoom, t.x, t.y), encodePngRgb(256, 256, rgb));
    }
  }
  void zone;

  // Aerial photo tiles: red grows southward, green eastward (orientation checks).
  const ortho = config.gsiOrthoSource;
  const photoTiles = xyzTilesCovering(
    planeRectToLonLatBox(frame, unionRects(tiles.map((t) => tilePlaneRect(t, 8)))),
    ortho.zoom,
  );
  const ys = photoTiles.map((t) => t.y);
  const xs = photoTiles.map((t) => t.x);
  const y0 = Math.min(...ys) * 256;
  const ySpan = (Math.max(...ys) + 1) * 256 - y0;
  const x0 = Math.min(...xs) * 256;
  const xSpan = (Math.max(...xs) + 1) * 256 - x0;
  for (const t of photoTiles) {
    const data = new Uint8Array(256 * 256 * 4);
    for (let py = 0; py < 256; py += 1) {
      for (let px = 0; px < 256; px += 1) {
        const i = (py * 256 + px) * 4;
        data[i] = Math.round(((t.y * 256 + py - y0) / ySpan) * 255);
        data[i + 1] = Math.round(((t.x * 256 + px - x0) / xSpan) * 255);
        data[i + 2] = 96;
        data[i + 3] = 255;
      }
    }
    fetcher.set(
      xyzTileUrl(ortho.tileUrlTemplate, ortho.zoom, t.x, t.y),
      new Uint8Array(jpeg.encode({ data, width: 256, height: 256 }, 85).data),
    );
  }

  // PLATEAU-style CityGML zip (one per distinct zip URL).
  const sloped = { e: baseE + 128, n: baseN + 60 };
  const specs: BoxSpec[] = [];
  const buildingIds: string[] = [];
  tiles.forEach((t, k) => {
    const ce = t.tx * 256 + 128;
    const cn = t.ty * 256 + 128;
    const mk = (
      id: string,
      e: number,
      n: number,
      w: number,
      d: number,
      h: number,
      usage: string,
      lod: 1 | 2,
      courtyard = false,
    ): void => {
      let maxG = Number.NEGATIVE_INFINITY;
      for (const [de, dn] of [
        [-w / 2, -d / 2],
        [w / 2, -d / 2],
        [w / 2, d / 2],
        [-w / 2, d / 2],
      ] as const) {
        maxG = Math.max(maxG, groundAt(e + de, n + dn));
      }
      specs.push({ id, e, n, w, d, base: maxG, height: h, usage, lod, courtyard });
      buildingIds.push(id);
    };
    mk(`bldg_syn_${k}_office`, ce + 40, cn + 50, 30, 24, 75, '401', 2, k === 0);
    mk(`bldg_syn_${k}_house`, ce - 60, cn - 40, 10, 9, 8, '411', 1);
    if (k === 0) {
      mk('bldg_syn_sloped', sloped.e, sloped.n, 40, 12, 12, '412', 2);
    }
  });
  const meshes = mesh3CodesCovering(box);
  const byMesh = new Map<string, BoxSpec[]>();
  for (const s of specs) {
    const [lon, lat] = ll(s.e, s.n);
    const code = mesh3CodesCovering({ west: lon, east: lon, south: lat, north: lat })[0] as string;
    byMesh.set(code, [...(byMesh.get(code) ?? []), s]);
  }
  const enc = new TextEncoder();
  const zipFiles: { name: string; data: Uint8Array }[] = [];
  for (const code of meshes) {
    const list = byMesh.get(code);
    if (list) {
      zipFiles.push({
        name: `udx/bldg/${code}_bldg_6697_op.gml`,
        data: enc.encode(GML_HEAD + list.map((s) => buildingXml(ll, s)).join('') + GML_TAIL),
      });
    }
  }
  const treeAt = { e: baseE + 100, n: baseN + 20 };
  const lampAt = { e: baseE + 150, n: baseN + 20 };
  const pointXml = (
    tag: string,
    id: string,
    at: { e: number; n: number },
    extra: string,
  ): string => {
    const [lon, lat] = ll(at.e, at.n);
    const g = groundAt(at.e, at.n);
    return `<core:cityObjectMember><${tag} gml:id="${id}">${extra}<gml:MultiSurface><gml:surfaceMember><gml:Polygon><gml:exterior><gml:LinearRing><gml:posList>${lat} ${lon} ${g} ${lat + 1e-6} ${lon} ${g} ${lat} ${lon + 1e-6} ${g} ${lat} ${lon} ${g}</gml:posList></gml:LinearRing></gml:exterior></gml:Polygon></gml:surfaceMember></gml:MultiSurface></${tag}></core:cityObjectMember>`;
  };
  const [tlon, tlat] = ll(treeAt.e, treeAt.n);
  const treeMesh = mesh3CodesCovering({
    west: tlon,
    east: tlon,
    south: tlat,
    north: tlat,
  })[0] as string;
  const [llon, llat] = ll(lampAt.e, lampAt.n);
  const lampMesh = mesh3CodesCovering({
    west: llon,
    east: llon,
    south: llat,
    north: llat,
  })[0] as string;
  zipFiles.push({
    name: `udx/veg/${treeMesh}_veg_6697_op.gml`,
    data: enc.encode(
      `${GML_HEAD}${pointXml('veg:SolitaryVegetationObject', 'veg_syn_tree', treeAt, '<veg:height uom="m">12</veg:height>')}${GML_TAIL}`,
    ),
  });
  zipFiles.push({
    name: `udx/frn/${lampMesh}_frn_6697_op.gml`,
    data: enc.encode(
      `${GML_HEAD}${pointXml('frn:CityFurniture', 'frn_syn_lamp', lampAt, '<frn:function codeSpace="../../codelists/CityFurniture_function.xml">9001</frn:function>')}${GML_TAIL}`,
    ),
  });
  zipFiles.push({
    name: 'codelists/CityFurniture_function.xml',
    data: enc.encode(
      '<gml:Dictionary xmlns:gml="http://www.opengis.net/gml"><gml:dictionaryEntry><gml:Definition gml:id="d1"><gml:description>街路灯（合成テスト）</gml:description><gml:name>9001</gml:name></gml:Definition></gml:dictionaryEntry></gml:Dictionary>',
    ),
  });
  const zip = buildZip(zipFiles);
  for (const url of new Set(
    config.plateauDatasets.map((d) => d.citygmlZipUrl).filter((u): u is string => u !== null),
  )) {
    fetcher.set(url, zip);
  }

  // OSM extract.
  const nodes: PbfNode[] = [];
  let nid = 1000;
  const node = (e: number, n: number, tags?: Record<string, string>): number => {
    const [lon, lat] = ll(e, n);
    nid += 1;
    nodes.push(tags ? { id: nid, lon, lat, tags } : { id: nid, lon, lat });
    return nid;
  };
  const line = (pts: readonly [number, number][]): number[] => pts.map(([e, n]) => node(e, n));
  const ways: PbfWay[] = [];
  const span = 512;
  const roadN = baseN + 210;
  const ewRoad = line([
    [baseE - 100, roadN],
    [baseE + 200, roadN],
    [baseE + span + 100, roadN],
  ]);
  ways.push({ id: 1, refs: ewRoad, tags: { highway: 'secondary', sidewalk: 'both', lanes: '2' } });
  const nsRoad = [
    node(baseE + 200, baseN - 100),
    ewRoad[1] as number,
    node(baseE + 200, baseN + span + 100),
  ];
  ways.push({ id: 2, refs: nsRoad, tags: { highway: 'residential' } });
  ways.push({
    id: 3,
    refs: line([
      [baseE + 260, roadN - 8],
      [baseE + 260, roadN + 8],
    ]),
    tags: { highway: 'footway', footway: 'crossing', crossing: 'marked' },
  });
  ways.push({
    id: 4,
    refs: line([
      [baseE + 40, baseN - 100],
      [baseE + 60, baseN + span + 100],
    ]),
    tags: { railway: 'rail' },
  });
  ways.push({
    id: 5,
    refs: line([
      [baseE - 100, baseN + 450],
      [baseE + span + 100, baseN + 450],
    ]),
    tags: { highway: 'primary', bridge: 'yes', layer: '1' },
  });
  const ring: [number, number][] = [];
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * Math.PI * 2;
    ring.push([pond.e + Math.cos(a) * pond.radius, pond.n + Math.sin(a) * pond.radius]);
  }
  const pondRefs = line(ring);
  ways.push({ id: 6, refs: [...pondRefs, pondRefs[0] as number], tags: { natural: 'water' } });
  ways.push({
    id: 7,
    refs: line([
      [baseE + 380, baseN + 20],
      [baseE + 380, baseN + 180],
    ]),
    tags: { highway: 'footway', footway: 'sidewalk' },
  });
  ways.push({
    id: 8,
    refs: line([
      [baseE + 120, baseN + 220],
      [baseE + 120, baseN + 230],
    ]),
    tags: { highway: 'footway', tunnel: 'yes' },
  });
  node(baseE + 230, roadN + 6, { natural: 'tree', height: '9' });
  node(baseE + 240, roadN - 6, { highway: 'street_lamp' });
  node(baseE + 250, roadN + 7, { amenity: 'bench' });
  node(baseE + 320, roadN, { highway: 'crossing', crossing: 'marked' });
  const pbf = buildOsmPbf(nodes, ways);
  for (const s of config.osmSources) {
    fetcher.set(s.url, pbf);
  }

  return {
    fetcher,
    tiles,
    groundAt,
    anchors: { sloped, pond },
    buildingIds,
  };
}
