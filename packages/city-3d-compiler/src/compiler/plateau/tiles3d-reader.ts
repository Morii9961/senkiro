/**
 * PLATEAU 3D Tiles reader (1.0 `.b3dm` and 1.1 `.glb`). Walks `tileset.json` (including external
 * tilesets) down to the finest leaves touching the area, extracts triangles per feature (batch id /
 * `_FEATURE_ID_0`) with their `gml_id` and attributes, and returns ECEF-derived geodetic
 * positions. 3D Tiles positions are *ellipsoidal* heights; callers must convert them once through
 * the height guard. Compressed geometry (Draco / meshopt) is refused with an explicit error.
 */

import type { ByteFetcher } from '../sources/fetcher.ts';
import type { LonLatBox } from '../sources/geo-grids.ts';
import type { GmlPolygon, PlateauBuilding } from './citygml-parser.ts';

export class Tiles3dError extends Error {
  override readonly name = 'Tiles3dError';
}

const UTF8 = new TextDecoder('utf-8');
const GRS80_A = 6_378_137;
const GRS80_F = 1 / 298.257222101;
const E2 = GRS80_F * (2 - GRS80_F);

/** ECEF metres → [lonDeg, latDeg, ellipsoidal h] on GRS80 (Bowring, iterated). */
export function ecefToGeodetic(x: number, y: number, z: number): [number, number, number] {
  const lon = Math.atan2(y, x);
  const p = Math.hypot(x, y);
  let lat = Math.atan2(z, p * (1 - E2));
  let h = 0;
  for (let i = 0; i < 6; i += 1) {
    const sin = Math.sin(lat);
    const n = GRS80_A / Math.sqrt(1 - E2 * sin * sin);
    h = p / Math.cos(lat) - n;
    lat = Math.atan2(z, p * (1 - (E2 * n) / (n + h)));
  }
  return [(lon * 180) / Math.PI, (lat * 180) / Math.PI, h];
}

export function geodeticToEcef(
  lonDeg: number,
  latDeg: number,
  h: number,
): [number, number, number] {
  const lon = (lonDeg * Math.PI) / 180;
  const lat = (latDeg * Math.PI) / 180;
  const sin = Math.sin(lat);
  const n = GRS80_A / Math.sqrt(1 - E2 * sin * sin);
  return [
    (n + h) * Math.cos(lat) * Math.cos(lon),
    (n + h) * Math.cos(lat) * Math.sin(lon),
    (n * (1 - E2) + h) * sin,
  ];
}

interface Glb {
  readonly json: GltfJson;
  readonly bin: Uint8Array | null;
}

interface GltfJson {
  readonly extensionsUsed?: string[];
  readonly scene?: number;
  readonly scenes?: { nodes?: number[] }[];
  readonly nodes?: {
    mesh?: number;
    children?: number[];
    matrix?: number[];
    translation?: number[];
    rotation?: number[];
    scale?: number[];
  }[];
  readonly meshes?: { primitives: GltfPrimitive[] }[];
  readonly accessors?: {
    bufferView?: number;
    byteOffset?: number;
    componentType: number;
    count: number;
    type: string;
  }[];
  readonly bufferViews?: {
    buffer: number;
    byteOffset?: number;
    byteLength: number;
    byteStride?: number;
  }[];
  readonly extensions?: Record<string, unknown>;
}

interface GltfPrimitive {
  readonly attributes: Record<string, number>;
  readonly indices?: number;
  readonly mode?: number;
  readonly extensions?: Record<string, unknown>;
}

export function parseGlb(bytes: Uint8Array): Glb {
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.length < 20 || dv.getUint32(0, true) !== 0x46546c67) {
    throw new Tiles3dError('Not a GLB container.');
  }
  if (dv.getUint32(4, true) !== 2) {
    throw new Tiles3dError(`GLB version ${dv.getUint32(4, true)} is not supported.`);
  }
  let json: GltfJson | null = null;
  let bin: Uint8Array | null = null;
  let p = 12;
  const total = Math.min(dv.getUint32(8, true), bytes.length);
  while (p + 8 <= total) {
    const len = dv.getUint32(p, true);
    const type = dv.getUint32(p + 4, true);
    const data = bytes.subarray(p + 8, p + 8 + len);
    if (type === 0x4e4f534a) {
      json = JSON.parse(UTF8.decode(data)) as GltfJson;
    } else if (type === 0x004e4942) {
      bin = data;
    }
    p += 8 + len;
  }
  if (!json) {
    throw new Tiles3dError('GLB has no JSON chunk.');
  }
  return { json, bin };
}

export interface B3dm {
  readonly featureTable: Record<string, unknown>;
  readonly batchTable: Record<string, unknown>;
  readonly glb: Uint8Array;
}

export function parseB3dm(bytes: Uint8Array): B3dm {
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (UTF8.decode(bytes.subarray(0, 4)) !== 'b3dm') {
    throw new Tiles3dError('Not a b3dm tile.');
  }
  const ftJson = dv.getUint32(12, true);
  const ftBin = dv.getUint32(16, true);
  const btJson = dv.getUint32(20, true);
  const btBin = dv.getUint32(24, true);
  let p = 28;
  const featureTable = JSON.parse(UTF8.decode(bytes.subarray(p, p + ftJson)) || '{}') as Record<
    string,
    unknown
  >;
  p += ftJson + ftBin;
  const batchTable =
    btJson > 0
      ? (JSON.parse(UTF8.decode(bytes.subarray(p, p + btJson))) as Record<string, unknown>)
      : {};
  p += btJson + btBin;
  return { featureTable, batchTable, glb: bytes.subarray(p, dv.getUint32(8, true)) };
}

type Mat4 = number[];
/** glTF is y-up; 3D Tiles is z-up: rotate +90° about X. */
const Y_UP_TO_Z_UP: Mat4 = [1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0, 0, 0, 0, 1];

function mul(a: Mat4, b: Mat4): Mat4 {
  const out = new Array<number>(16).fill(0);
  for (let c = 0; c < 4; c += 1) {
    for (let r = 0; r < 4; r += 1) {
      let s = 0;
      for (let k = 0; k < 4; k += 1) {
        s += (a[k * 4 + r] as number) * (b[c * 4 + k] as number);
      }
      out[c * 4 + r] = s;
    }
  }
  return out;
}

function nodeMatrix(node: NonNullable<GltfJson['nodes']>[number]): Mat4 {
  if (node.matrix) {
    return node.matrix;
  }
  const [tx, ty, tz] = node.translation ?? [0, 0, 0];
  const [qx, qy, qz, qw] = node.rotation ?? [0, 0, 0, 1];
  const [sx, sy, sz] = node.scale ?? [1, 1, 1];
  const x = qx as number;
  const y = qy as number;
  const z = qz as number;
  const w = qw as number;
  return [
    (1 - 2 * (y * y + z * z)) * (sx as number),
    2 * (x * y + z * w) * (sx as number),
    2 * (x * z - y * w) * (sx as number),
    0,
    2 * (x * y - z * w) * (sy as number),
    (1 - 2 * (x * x + z * z)) * (sy as number),
    2 * (y * z + x * w) * (sy as number),
    0,
    2 * (x * z + y * w) * (sz as number),
    2 * (y * z - x * w) * (sz as number),
    (1 - 2 * (x * x + y * y)) * (sz as number),
    0,
    tx as number,
    ty as number,
    tz as number,
    1,
  ];
}

const COMPONENTS: Record<string, number> = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };

function readAccessor(glb: Glb, index: number): Float64Array {
  const acc = glb.json.accessors?.[index];
  if (!acc) {
    throw new Tiles3dError(`Accessor ${index} is missing.`);
  }
  const comps = COMPONENTS[acc.type];
  if (!comps || acc.bufferView === undefined || !glb.bin) {
    throw new Tiles3dError(`Accessor ${index} has no readable buffer data.`);
  }
  const bv = glb.json.bufferViews?.[acc.bufferView];
  if (bv?.buffer !== 0) {
    throw new Tiles3dError(`Accessor ${index} references an unsupported buffer view.`);
  }
  const size = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 }[acc.componentType];
  if (!size) {
    throw new Tiles3dError(`Component type ${acc.componentType} is not supported.`);
  }
  const stride = bv.byteStride ?? size * comps;
  const base = (bv.byteOffset ?? 0) + (acc.byteOffset ?? 0);
  const dv = new DataView(glb.bin.buffer, glb.bin.byteOffset, glb.bin.byteLength);
  const out = new Float64Array(acc.count * comps);
  for (let i = 0; i < acc.count; i += 1) {
    for (let c = 0; c < comps; c += 1) {
      const o = base + i * stride + c * size;
      let v: number;
      switch (acc.componentType) {
        case 5126:
          v = dv.getFloat32(o, true);
          break;
        case 5125:
          v = dv.getUint32(o, true);
          break;
        case 5123:
          v = dv.getUint16(o, true);
          break;
        case 5122:
          v = dv.getInt16(o, true);
          break;
        case 5121:
          v = dv.getUint8(o);
          break;
        default:
          v = dv.getInt8(o);
      }
      out[i * comps + c] = v;
    }
  }
  return out;
}

export interface FeatureTriangles {
  /** Feature (batch) id → ECEF triangle soup [x,y,z × 3 per triangle]. */
  readonly byFeature: Map<number, number[]>;
}

/** Extracts world (ECEF) triangles per feature id from a GLB. */
export function extractFeatureTriangles(
  glb: Glb,
  rtcCenter: readonly number[] | null,
): FeatureTriangles {
  const used = glb.json.extensionsUsed ?? [];
  for (const ext of ['KHR_draco_mesh_compression', 'EXT_meshopt_compression']) {
    if (used.includes(ext)) {
      throw new Tiles3dError(
        `${ext} geometry is not decoded by this compiler; use the dataset's CityGML (citygmlZipUrl) instead.`,
      );
    }
  }
  const rtc =
    rtcCenter ??
    (glb.json.extensions?.CESIUM_RTC as { center?: number[] } | undefined)?.center ??
    null;
  const byFeature = new Map<number, number[]>();
  const visit = (nodeIndex: number, parent: Mat4): void => {
    const node = glb.json.nodes?.[nodeIndex];
    if (!node) {
      return;
    }
    const m = mul(parent, nodeMatrix(node));
    if (node.mesh !== undefined) {
      for (const prim of glb.json.meshes?.[node.mesh]?.primitives ?? []) {
        if ((prim.mode ?? 4) !== 4 || prim.attributes.POSITION === undefined) {
          continue;
        }
        const pos = readAccessor(glb, prim.attributes.POSITION);
        const fidAttr = prim.attributes._BATCHID ?? prim.attributes._FEATURE_ID_0;
        const fid = fidAttr !== undefined ? readAccessor(glb, fidAttr) : null;
        const idx =
          prim.indices !== undefined
            ? readAccessor(glb, prim.indices)
            : Float64Array.from({ length: pos.length / 3 }, (_, i) => i);
        for (let t = 0; t + 2 < idx.length; t += 3) {
          const tri: number[] = [];
          for (let k = 0; k < 3; k += 1) {
            const v = idx[t + k] as number;
            const x = pos[v * 3] as number;
            const y = pos[v * 3 + 1] as number;
            const z = pos[v * 3 + 2] as number;
            tri.push(
              (m[0] as number) * x +
                (m[4] as number) * y +
                (m[8] as number) * z +
                (m[12] as number) +
                (rtc?.[0] ?? 0),
              (m[1] as number) * x +
                (m[5] as number) * y +
                (m[9] as number) * z +
                (m[13] as number) +
                (rtc?.[1] ?? 0),
              (m[2] as number) * x +
                (m[6] as number) * y +
                (m[10] as number) * z +
                (m[14] as number) +
                (rtc?.[2] ?? 0),
            );
          }
          const feature = fid ? (fid[idx[t] as number] as number) : 0;
          let list = byFeature.get(feature);
          if (!list) {
            list = [];
            byFeature.set(feature, list);
          }
          list.push(...tri);
        }
      }
    }
    for (const child of node.children ?? []) {
      visit(child, m);
    }
  };
  const scene = glb.json.scenes?.[glb.json.scene ?? 0];
  for (const root of scene?.nodes ?? []) {
    visit(root, Y_UP_TO_Z_UP);
  }
  return { byFeature };
}

interface TilesetTile {
  readonly boundingVolume?: { region?: number[] };
  readonly content?: { uri?: string; url?: string };
  readonly children?: TilesetTile[];
}

function regionIntersects(region: readonly number[] | undefined, box: LonLatBox): boolean {
  if (!region || region.length < 4) {
    return true;
  }
  const [w, s, e, n] = region.map((r) => (r * 180) / Math.PI) as [number, number, number, number];
  return !(e < box.west || w > box.east || n < box.south || s > box.north);
}

/** Collects leaf content URLs of a tileset intersecting `box` (external tilesets followed). */
export async function collectLeafContents(
  fetcher: ByteFetcher,
  tilesetUrl: string,
  box: LonLatBox,
  depth = 0,
): Promise<string[]> {
  if (depth > 8) {
    throw new Tiles3dError(`${tilesetUrl}: external tileset nesting is too deep.`);
  }
  const json = JSON.parse(UTF8.decode(await fetcher.fetch(tilesetUrl))) as { root?: TilesetTile };
  if (!json.root) {
    throw new Tiles3dError(`${tilesetUrl}: tileset has no root.`);
  }
  const out: string[] = [];
  const walk = async (tile: TilesetTile): Promise<void> => {
    if (!regionIntersects(tile.boundingVolume?.region, box)) {
      return;
    }
    const kids = (tile.children ?? []).filter((c) =>
      regionIntersects(c.boundingVolume?.region, box),
    );
    const uri = tile.content?.uri ?? tile.content?.url;
    if (kids.length === 0 && uri) {
      const url = new URL(uri, tilesetUrl).toString();
      if (/\.json(\?|$)/.test(uri)) {
        out.push(...(await collectLeafContents(fetcher, url, box, depth + 1)));
      } else {
        out.push(url);
      }
    }
    for (const kid of kids) {
      await walk(kid);
    }
  };
  await walk(json.root);
  return out;
}

function propertyAt(table: Record<string, unknown>, keys: readonly string[], i: number): unknown {
  for (const key of keys) {
    const column = table[key];
    if (Array.isArray(column)) {
      return column[i];
    }
  }
  return undefined;
}

export interface Tiles3dBuildingsResult {
  /** Buildings with ellipsoidal heights in `polygons` (h, not H) until the caller converts them. */
  readonly buildings: PlateauBuilding[];
  readonly contents: number;
}

/**
 * Reads buildings from a PLATEAU 3D Tiles tileset. Each feature's triangles become polygons with
 * `surface: 'unknown'` (classified later by their normal). Heights are ellipsoidal.
 */
export async function readTiles3dBuildings(
  fetcher: ByteFetcher,
  tilesetUrl: string,
  box: LonLatBox,
): Promise<Tiles3dBuildingsResult> {
  const urls = await collectLeafContents(fetcher, tilesetUrl, box);
  const byId = new Map<string, { building: PlateauBuilding; polygons: GmlPolygon[] }>();
  for (const url of urls) {
    const bytes = await fetcher.fetch(url);
    const magic = UTF8.decode(bytes.subarray(0, 4));
    let glb: Glb;
    let rtc: number[] | null = null;
    let table: Record<string, unknown> = {};
    if (magic === 'b3dm') {
      const b3dm = parseB3dm(bytes);
      glb = parseGlb(b3dm.glb);
      rtc = (b3dm.featureTable.RTC_CENTER as number[] | undefined) ?? null;
      table = b3dm.batchTable;
    } else if (magic === 'glTF') {
      glb = parseGlb(bytes);
      table = readPropertyTable(glb);
    } else {
      throw new Tiles3dError(`${url}: unsupported tile content "${magic}".`);
    }
    const { byFeature } = extractFeatureTriangles(glb, rtc);
    for (const [feature, tris] of byFeature) {
      const gmlId = propertyAt(table, ['gml_id', 'gml:id', '_gml_id'], feature);
      if (typeof gmlId !== 'string' || gmlId.length === 0) {
        throw new Tiles3dError(`${url}: feature ${feature} has no gml_id property.`);
      }
      let entry = byId.get(gmlId);
      if (!entry) {
        const height = Number(
          propertyAt(table, ['bldg:measuredHeight', 'measuredHeight'], feature),
        );
        const storeys = Number(
          propertyAt(table, ['bldg:storeysAboveGround', 'storeysAboveGround'], feature),
        );
        const usage = propertyAt(table, ['bldg:usage', 'usage'], feature);
        const polygons: GmlPolygon[] = [];
        entry = {
          polygons,
          building: {
            gmlId,
            usage: typeof usage === 'string' && usage.length > 0 ? usage : null,
            measuredHeightM: Number.isFinite(height) ? height : null,
            storeysAboveGround: Number.isInteger(storeys) && storeys >= 0 ? storeys : null,
            lod: 2,
            polygons,
          },
        };
        byId.set(gmlId, entry);
      }
      for (let t = 0; t + 8 < tris.length; t += 9) {
        const exterior = new Float64Array(9);
        for (let k = 0; k < 3; k += 1) {
          const [lon, lat, h] = ecefToGeodetic(
            tris[t + k * 3] as number,
            tris[t + k * 3 + 1] as number,
            tris[t + k * 3 + 2] as number,
          );
          exterior[k * 3] = lon;
          exterior[k * 3 + 1] = lat;
          exterior[k * 3 + 2] = h;
        }
        entry.polygons.push({ surface: 'unknown', exterior, interiors: [] });
      }
    }
  }
  return { buildings: [...byId.values()].map((e) => e.building), contents: urls.length };
}

/** Minimal EXT_structural_metadata reader: first property table, STRING/SCALAR columns. */
function readPropertyTable(glb: Glb): Record<string, unknown> {
  const meta = glb.json.extensions?.EXT_structural_metadata as
    | {
        schema?: {
          classes?: Record<
            string,
            { properties?: Record<string, { type?: string; componentType?: string }> }
          >;
        };
        propertyTables?: {
          class: string;
          count: number;
          properties: Record<string, { values: number; stringOffsets?: number }>;
        }[];
      }
    | undefined;
  const pt = meta?.propertyTables?.[0];
  if (!pt || !glb.bin) {
    return {};
  }
  const cls = meta?.schema?.classes?.[pt.class]?.properties ?? {};
  const out: Record<string, unknown> = {};
  const view = (bvIndex: number): Uint8Array => {
    const bv = glb.json.bufferViews?.[bvIndex];
    if (!bv || !glb.bin) {
      throw new Tiles3dError(`Property buffer view ${bvIndex} is missing.`);
    }
    return glb.bin.subarray(bv.byteOffset ?? 0, (bv.byteOffset ?? 0) + bv.byteLength);
  };
  for (const [name, prop] of Object.entries(pt.properties)) {
    const def = cls[name];
    const values = view(prop.values);
    const dv = new DataView(values.buffer, values.byteOffset, values.byteLength);
    if (def?.type === 'STRING' && prop.stringOffsets !== undefined) {
      const offs = view(prop.stringOffsets);
      const ov = new DataView(offs.buffer, offs.byteOffset, offs.byteLength);
      out[name] = Array.from({ length: pt.count }, (_, i) =>
        UTF8.decode(values.subarray(ov.getUint32(i * 4, true), ov.getUint32((i + 1) * 4, true))),
      );
    } else if (def?.type === 'SCALAR' && def.componentType === 'FLOAT64') {
      out[name] = Array.from({ length: pt.count }, (_, i) => dv.getFloat64(i * 8, true));
    } else if (def?.type === 'SCALAR' && def.componentType === 'INT32') {
      out[name] = Array.from({ length: pt.count }, (_, i) => dv.getInt32(i * 4, true));
    }
  }
  return out;
}
