/**
 * Pure TypeScript, zero-dependency OSM `.osm.pbf` streaming reader (two-pass).
 *
 * Pass 1 streams `BlobHeader`/`Blob` records (`inflateSync`), captures matching `place`
 * nodes inside `bbox`, filters target ways (`coastline`, `waterway`, closed `water`
 * polygons, major `highway`s), records `DenseNodes` block offsets, and collects needed
 * node IDs into a sorted, deduplicated `Float64Array`.
 * Pass 2 re-reads only the `DenseNodes`/`Node` blocks and binary-searches node IDs to
 * populate coordinates before assembling GeoJSON features.
 */
import { closeSync, openSync, readSync, statSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import type { GeoBBox } from './ksj-reader.ts';

export type OsmBasemapKind = 'coastline' | 'waterway' | 'water_polygon' | 'road' | 'place';

export interface OsmWaterPolygonFeature {
  id: number;
  kind: 'water_polygon';
  subkind: string;
  rings: Array<Array<readonly [number, number]>>;
}

export interface OsmLineFeature {
  id: number;
  kind: 'coastline' | 'waterway' | 'road';
  subkind: string;
  coords: Array<readonly [number, number]>;
}

export interface OsmPlaceFeature {
  id: number;
  kind: 'place';
  subkind: 'city' | 'town' | 'suburb';
  coord: readonly [number, number];
  name: string;
  nameJa: string;
  nameEn: string;
  nameZh: string;
}

export interface OsmBasemapExtract {
  coastlines: OsmLineFeature[];
  waterways: OsmLineFeature[];
  waterPolygons: OsmWaterPolygonFeature[];
  roads: OsmLineFeature[];
  places: OsmPlaceFeature[];
}

class PbfCursor {
  pos = 0;
  readonly buf: Buffer;
  readonly end: number;

  constructor(buf: Buffer, start = 0, end = buf.length) {
    this.buf = buf;
    this.pos = start;
    this.end = end;
  }

  hasMore(): boolean {
    return this.pos < this.end;
  }

  /** Unsigned varint up to 53 bits (OSM IDs ~1.3e10 fit safely without 32-bit shift truncation). */
  readVarint(): number {
    let result = 0;
    let multiplier = 1;
    while (this.pos < this.end) {
      const byte = this.buf[this.pos++] ?? 0;
      result += (byte & 0x7f) * multiplier;
      if ((byte & 0x80) === 0) {
        return result;
      }
      multiplier *= 128;
    }
    return result;
  }

  readSignedVarint64(): number {
    // Handle standard two's-complement negative int64 if ever encountered, else positive varint.
    const start = this.pos;
    let result = 0;
    let multiplier = 1;
    let count = 0;
    while (this.pos < this.end) {
      const byte = this.buf[this.pos++] ?? 0;
      if (count < 7) {
        result += (byte & 0x7f) * multiplier;
        multiplier *= 128;
      }
      count++;
      if ((byte & 0x80) === 0) {
        if (count >= 8) {
          // Fallback to BigInt for full 64-bit signed values
          let big = 0n;
          let shift = 0n;
          for (let i = start; i < this.pos; i++) {
            const b = BigInt(this.buf[i] ?? 0);
            big |= (b & 0x7fn) << shift;
            shift += 7n;
          }
          if ((big & (1n << 63n)) !== 0n) {
            big -= 1n << 64n;
          }
          return Number(big);
        }
        return result;
      }
    }
    return result;
  }

  readSint(): number {
    const u = this.readVarint();
    return u % 2 === 0 ? u / 2 : -((u + 1) / 2);
  }

  readBytes(): Buffer {
    const len = this.readVarint();
    const slice = this.buf.subarray(this.pos, this.pos + len);
    this.pos += len;
    return slice;
  }

  skipField(wireType: number): void {
    if (wireType === 0) {
      this.readVarint();
    } else if (wireType === 1) {
      this.pos += 8;
    } else if (wireType === 2) {
      const len = this.readVarint();
      this.pos += len;
    } else if (wireType === 5) {
      this.pos += 4;
    } else {
      this.pos = this.end;
    }
  }
}

function readExact(fd: number, buf: Buffer, offset: number): number {
  let total = 0;
  while (total < buf.length) {
    const n = readSync(fd, buf, total, buf.length - total, offset + total);
    if (n === 0) {
      break;
    }
    total += n;
  }
  return total;
}

function parseBlobHeader(buf: Buffer): { type: string; datasize: number } {
  const c = new PbfCursor(buf);
  let type = '';
  let datasize = 0;
  while (c.hasMore()) {
    const tag = c.readVarint();
    const field = tag >>> 3;
    const wire = tag & 7;
    if (field === 1 && wire === 2) {
      type = c.readBytes().toString('utf8');
    } else if (field === 3 && wire === 0) {
      datasize = c.readVarint();
    } else {
      c.skipField(wire);
    }
  }
  return { type, datasize };
}

function decompressBlob(buf: Buffer): Buffer {
  const c = new PbfCursor(buf);
  let raw: Buffer | null = null;
  let zlibData: Buffer | null = null;
  while (c.hasMore()) {
    const tag = c.readVarint();
    const field = tag >>> 3;
    const wire = tag & 7;
    if (field === 1 && wire === 2) {
      raw = c.readBytes();
    } else if (field === 3 && wire === 2) {
      zlibData = c.readBytes();
    } else {
      c.skipField(wire);
    }
  }
  if (raw !== null) {
    return raw;
  }
  if (zlibData !== null) {
    return inflateSync(zlibData);
  }
  return Buffer.alloc(0);
}

interface ParsedPrimitiveBlock {
  strings: string[];
  granularity: number;
  latOffset: number;
  lonOffset: number;
  nodeGroups: Buffer[];
  denseGroups: Buffer[];
  wayGroups: Buffer[];
}

function parsePrimitiveBlock(buf: Buffer): ParsedPrimitiveBlock {
  const c = new PbfCursor(buf);
  const strings: string[] = [];
  let granularity = 100;
  let latOffset = 0;
  let lonOffset = 0;
  const nodeGroups: Buffer[] = [];
  const denseGroups: Buffer[] = [];
  const wayGroups: Buffer[] = [];

  while (c.hasMore()) {
    const tag = c.readVarint();
    const field = tag >>> 3;
    const wire = tag & 7;
    if (field === 1 && wire === 2) {
      const stSlice = c.readBytes();
      const sc = new PbfCursor(stSlice);
      while (sc.hasMore()) {
        const stag = sc.readVarint();
        if (stag >>> 3 === 1 && (stag & 7) === 2) {
          strings.push(sc.readBytes().toString('utf8'));
        } else {
          sc.skipField(stag & 7);
        }
      }
    } else if (field === 2 && wire === 2) {
      const groupSlice = c.readBytes();
      const gc = new PbfCursor(groupSlice);
      while (gc.hasMore()) {
        const gtag = gc.readVarint();
        const gf = gtag >>> 3;
        const gw = gtag & 7;
        if (gf === 1 && gw === 2) {
          nodeGroups.push(gc.readBytes());
        } else if (gf === 2 && gw === 2) {
          denseGroups.push(gc.readBytes());
        } else if (gf === 3 && gw === 2) {
          wayGroups.push(gc.readBytes());
        } else {
          gc.skipField(gw);
        }
      }
    } else if (field === 17 && wire === 0) {
      granularity = c.readVarint();
    } else if (field === 18 && wire === 0) {
      latOffset = c.readSignedVarint64();
    } else if (field === 19 && wire === 0) {
      lonOffset = c.readSignedVarint64();
    } else {
      c.skipField(wire);
    }
  }
  return { strings, granularity, latOffset, lonOffset, nodeGroups, denseGroups, wayGroups };
}

function inBBox(lon: number, lat: number, bbox: GeoBBox, padDeg = 0): boolean {
  return (
    lon >= bbox[0] - padDeg &&
    lon <= bbox[2] + padDeg &&
    lat >= bbox[1] - padDeg &&
    lat <= bbox[3] + padDeg
  );
}

const ROAD_HIGHWAYS = new Set(['motorway', 'trunk', 'primary', 'secondary']);
const PLACE_TYPES = new Set(['city', 'town', 'suburb']);

interface RawWay {
  id: number;
  kind: 'coastline' | 'waterway' | 'water_polygon' | 'road';
  subkind: string;
  refs: number[];
}

function parsePackedVarints(buf: Buffer): number[] {
  const c = new PbfCursor(buf);
  const out: number[] = [];
  while (c.hasMore()) {
    out.push(c.readVarint());
  }
  return out;
}

function parsePackedSints(buf: Buffer): number[] {
  const c = new PbfCursor(buf);
  const out: number[] = [];
  while (c.hasMore()) {
    out.push(c.readSint());
  }
  return out;
}

function extractPlacesFromDense(
  denseBuf: Buffer,
  block: ParsedPrimitiveBlock,
  bbox: GeoBBox,
  places: OsmPlaceFeature[],
): void {
  const placeIdx = block.strings.indexOf('place');
  if (placeIdx === -1) {
    return;
  }
  const c = new PbfCursor(denseBuf);
  let idBuf: Buffer | null = null;
  let latBuf: Buffer | null = null;
  let lonBuf: Buffer | null = null;
  let kvBuf: Buffer | null = null;
  while (c.hasMore()) {
    const tag = c.readVarint();
    const field = tag >>> 3;
    const wire = tag & 7;
    if (field === 1 && wire === 2) {
      idBuf = c.readBytes();
    } else if (field === 8 && wire === 2) {
      latBuf = c.readBytes();
    } else if (field === 9 && wire === 2) {
      lonBuf = c.readBytes();
    } else if (field === 10 && wire === 2) {
      kvBuf = c.readBytes();
    } else {
      c.skipField(wire);
    }
  }
  if (idBuf === null || latBuf === null || lonBuf === null || kvBuf === null) {
    return;
  }
  const ids = parsePackedSints(idBuf);
  const lats = parsePackedSints(latBuf);
  const lons = parsePackedSints(lonBuf);
  const kv = parsePackedVarints(kvBuf);

  let curId = 0;
  let curLat = 0;
  let curLon = 0;
  let kvPos = 0;
  for (let i = 0; i < ids.length; i++) {
    curId += ids[i] ?? 0;
    curLat += lats[i] ?? 0;
    curLon += lons[i] ?? 0;
    let placeType = '';
    let name = '';
    let nameJa = '';
    let nameEn = '';
    let nameZh = '';
    while (kvPos < kv.length) {
      const kIdx = kv[kvPos++] ?? 0;
      if (kIdx === 0) {
        break;
      }
      const vIdx = kv[kvPos++] ?? 0;
      const k = block.strings[kIdx] ?? '';
      const v = block.strings[vIdx] ?? '';
      if (k === 'place') {
        placeType = v;
      } else if (k === 'name') {
        name = v;
      } else if (k === 'name:ja') {
        nameJa = v;
      } else if (k === 'name:en') {
        nameEn = v;
      } else if (k === 'name:zh' || k === 'name:zh-Hans') {
        if (nameZh === '' || k === 'name:zh-Hans') {
          nameZh = v;
        }
      }
    }
    if (PLACE_TYPES.has(placeType) && name !== '') {
      const lat = 1e-9 * (block.latOffset + block.granularity * curLat);
      const lon = 1e-9 * (block.lonOffset + block.granularity * curLon);
      if (inBBox(lon, lat, bbox)) {
        places.push({
          id: curId,
          kind: 'place',
          subkind: placeType as 'city' | 'town' | 'suburb',
          coord: [lon, lat],
          name,
          nameJa: nameJa || name,
          nameEn: nameEn || name,
          nameZh: nameZh || name,
        });
      }
    }
  }
}

function classifyAndCollectWay(
  wayBuf: Buffer,
  strings: readonly string[],
  rawWays: RawWay[],
  neededNodeIds: number[],
): void {
  const c = new PbfCursor(wayBuf);
  let id = 0;
  let keys: number[] = [];
  let vals: number[] = [];
  let refsBuf: Buffer | null = null;
  while (c.hasMore()) {
    const tag = c.readVarint();
    const field = tag >>> 3;
    const wire = tag & 7;
    if (field === 1 && wire === 0) {
      id = c.readVarint();
    } else if (field === 2 && wire === 2) {
      keys = parsePackedVarints(c.readBytes());
    } else if (field === 3 && wire === 2) {
      vals = parsePackedVarints(c.readBytes());
    } else if (field === 8 && wire === 2) {
      refsBuf = c.readBytes();
    } else {
      c.skipField(wire);
    }
  }
  if (refsBuf === null || keys.length === 0) {
    return;
  }

  let natural = '';
  let waterway = '';
  let highway = '';
  let area = '';
  for (let i = 0; i < keys.length; i++) {
    const k = strings[keys[i] ?? 0] ?? '';
    const v = strings[vals[i] ?? 0] ?? '';
    if (k === 'natural') {
      natural = v;
    } else if (k === 'waterway') {
      waterway = v;
    } else if (k === 'highway') {
      highway = v;
    } else if (k === 'area') {
      area = v;
    }
  }

  let kind: RawWay['kind'] | null = null;
  let subkind = '';
  if (natural === 'coastline') {
    kind = 'coastline';
    subkind = 'coastline';
  } else if ((waterway === 'river' || waterway === 'canal') && area !== 'yes') {
    kind = 'waterway';
    subkind = waterway;
  } else if (natural === 'water' || waterway === 'riverbank') {
    kind = 'water_polygon';
    subkind = natural === 'water' ? 'water' : 'riverbank';
  } else if (ROAD_HIGHWAYS.has(highway) && area !== 'yes') {
    kind = 'road';
    subkind = highway;
  }
  if (kind === null) {
    return;
  }

  const refDeltas = parsePackedSints(refsBuf);
  if (refDeltas.length < 2) {
    return;
  }
  const refs: number[] = [];
  let cur = 0;
  for (const d of refDeltas) {
    cur += d;
    refs.push(cur);
  }
  if (kind === 'water_polygon') {
    if (refs.length < 4 || refs[0] !== refs[refs.length - 1]) {
      return;
    }
  }

  rawWays.push({ id, kind, subkind, refs });
  for (const r of refs) {
    neededNodeIds.push(r);
  }
}

function binarySearchId(arr: Float64Array, target: number): number {
  let lo = 0;
  let hi = arr.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >>> 1;
    const v = arr[mid] ?? -1;
    if (v === target) {
      return mid;
    }
    if (v < target) {
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  return -1;
}

function populateNodesFromDense(
  denseBuf: Buffer,
  block: ParsedPrimitiveBlock,
  uniqueIds: Float64Array,
  nodeLon: Float64Array,
  nodeLat: Float64Array,
  nodeFound: Uint8Array,
): void {
  const c = new PbfCursor(denseBuf);
  let idBuf: Buffer | null = null;
  let latBuf: Buffer | null = null;
  let lonBuf: Buffer | null = null;
  while (c.hasMore()) {
    const tag = c.readVarint();
    const field = tag >>> 3;
    const wire = tag & 7;
    if (field === 1 && wire === 2) {
      idBuf = c.readBytes();
    } else if (field === 8 && wire === 2) {
      latBuf = c.readBytes();
    } else if (field === 9 && wire === 2) {
      lonBuf = c.readBytes();
    } else {
      c.skipField(wire);
    }
  }
  if (idBuf === null || latBuf === null || lonBuf === null) {
    return;
  }
  const idCursor = new PbfCursor(idBuf);
  const latCursor = new PbfCursor(latBuf);
  const lonCursor = new PbfCursor(lonBuf);
  let curId = 0;
  let curLat = 0;
  let curLon = 0;
  while (idCursor.hasMore()) {
    curId += idCursor.readSint();
    curLat += latCursor.readSint();
    curLon += lonCursor.readSint();
    const idx = binarySearchId(uniqueIds, curId);
    if (idx !== -1) {
      nodeLon[idx] = 1e-9 * (block.lonOffset + block.granularity * curLon);
      nodeLat[idx] = 1e-9 * (block.latOffset + block.granularity * curLat);
      nodeFound[idx] = 1;
    }
  }
}

function populateNode(
  nodeBuf: Buffer,
  block: ParsedPrimitiveBlock,
  uniqueIds: Float64Array,
  nodeLon: Float64Array,
  nodeLat: Float64Array,
  nodeFound: Uint8Array,
): void {
  const c = new PbfCursor(nodeBuf);
  let id = 0;
  let latRaw = 0;
  let lonRaw = 0;
  while (c.hasMore()) {
    const tag = c.readVarint();
    const field = tag >>> 3;
    const wire = tag & 7;
    if (field === 1 && wire === 0) {
      id = c.readSignedVarint64();
    } else if (field === 8 && wire === 0) {
      latRaw = c.readSint();
    } else if (field === 9 && wire === 0) {
      lonRaw = c.readSint();
    } else {
      c.skipField(wire);
    }
  }
  const idx = binarySearchId(uniqueIds, id);
  if (idx !== -1) {
    nodeLon[idx] = 1e-9 * (block.lonOffset + block.granularity * lonRaw);
    nodeLat[idx] = 1e-9 * (block.latOffset + block.granularity * latRaw);
    nodeFound[idx] = 1;
  }
}

function perpendicularDistance(
  pt: readonly [number, number],
  start: readonly [number, number],
  end: readonly [number, number],
): number {
  const dx = end[0] - start[0];
  const dy = end[1] - start[1];
  if (dx === 0 && dy === 0) {
    return Math.hypot(pt[0] - start[0], pt[1] - start[1]);
  }
  const num = Math.abs(dy * pt[0] - dx * pt[1] + end[0] * start[1] - end[1] * start[0]);
  return num / Math.hypot(dx, dy);
}

/** Ramer-Douglas-Peucker simplification to keep vector tiles compact while preserving shape. */
export function simplifyCoords(
  coords: ReadonlyArray<readonly [number, number]>,
  tolerance: number,
): Array<readonly [number, number]> {
  if (coords.length <= 2) {
    return coords.map(([x, y]) => [x, y]);
  }
  let maxDist = 0;
  let splitIdx = 0;
  const first = coords[0];
  const last = coords[coords.length - 1];
  if (first === undefined || last === undefined) {
    return [];
  }
  for (let i = 1; i < coords.length - 1; i++) {
    const pt = coords[i];
    if (pt === undefined) {
      continue;
    }
    const d = perpendicularDistance(pt, first, last);
    if (d > maxDist) {
      maxDist = d;
      splitIdx = i;
    }
  }
  if (maxDist > tolerance) {
    const left = simplifyCoords(coords.slice(0, splitIdx + 1), tolerance);
    const right = simplifyCoords(coords.slice(splitIdx), tolerance);
    return [...left.slice(0, -1), ...right];
  }
  return [first, last];
}

function approxRingAreaSqMeters(ring: ReadonlyArray<readonly [number, number]>): number {
  if (ring.length < 4) {
    return 0;
  }
  let area = 0;
  const refLat = ring[0]?.[1] ?? 35;
  const mPerLon = 111_320 * Math.cos((refLat * Math.PI) / 180);
  const mPerLat = 110_540;
  for (let i = 0; i < ring.length - 1; i++) {
    const a = ring[i];
    const b = ring[i + 1];
    if (a === undefined || b === undefined) {
      continue;
    }
    area += a[0] * mPerLon * (b[1] * mPerLat) - b[0] * mPerLon * (a[1] * mPerLat);
  }
  return Math.abs(area) / 2;
}

/**
 * Reads an `.osm.pbf` extract and returns basemap features clipped/filtered to `bbox`.
 */
export function readOsmBasemapPbf(
  filePath: string,
  bbox: GeoBBox,
  options?: { minWaterAreaM2?: number; simplifyToleranceDeg?: number },
): OsmBasemapExtract {
  const minWaterAreaM2 = options?.minWaterAreaM2 ?? 2000;
  const simplifyTol = options?.simplifyToleranceDeg ?? 0.00004;
  const fileSize = statSync(filePath).size;
  const fd = openSync(filePath, 'r');

  const nodeBlobSpans: Array<{ offset: number; length: number }> = [];
  const rawWays: RawWay[] = [];
  const neededNodeIds: number[] = [];
  const places: OsmPlaceFeature[] = [];

  try {
    // Pass 1: Scan all blobs sequentially
    let cursor = 0;
    const lenBuf = Buffer.allocUnsafe(4);
    while (cursor + 4 <= fileSize) {
      if (readExact(fd, lenBuf, cursor) < 4) {
        break;
      }
      cursor += 4;
      const headerLen = lenBuf.readInt32BE(0);
      if (headerLen <= 0 || cursor + headerLen > fileSize) {
        break;
      }
      const headerBuf = Buffer.allocUnsafe(headerLen);
      readExact(fd, headerBuf, cursor);
      cursor += headerLen;
      const { type, datasize } = parseBlobHeader(headerBuf);
      if (datasize <= 0 || cursor + datasize > fileSize) {
        break;
      }
      const blobOffset = cursor;
      cursor += datasize;
      if (type !== 'OSMData') {
        continue;
      }
      const blobBuf = Buffer.allocUnsafe(datasize);
      readExact(fd, blobBuf, blobOffset);
      const raw = decompressBlob(blobBuf);
      const block = parsePrimitiveBlock(raw);

      if (block.denseGroups.length > 0 || block.nodeGroups.length > 0) {
        nodeBlobSpans.push({ offset: blobOffset, length: datasize });
        for (const dense of block.denseGroups) {
          extractPlacesFromDense(dense, block, bbox, places);
        }
      }

      if (block.wayGroups.length > 0) {
        const hasWantedTag =
          block.strings.includes('natural') ||
          block.strings.includes('waterway') ||
          block.strings.includes('highway');
        if (hasWantedTag) {
          for (const wayBuf of block.wayGroups) {
            classifyAndCollectWay(wayBuf, block.strings, rawWays, neededNodeIds);
          }
        }
      }
    }

    // Deduplicate & sort needed node IDs
    neededNodeIds.sort((a, b) => a - b);
    let uniqueCount = 0;
    for (let i = 0; i < neededNodeIds.length; i++) {
      if (i === 0 || neededNodeIds[i] !== neededNodeIds[i - 1]) {
        neededNodeIds[uniqueCount++] = neededNodeIds[i] ?? 0;
      }
    }
    const uniqueIds = new Float64Array(uniqueCount);
    for (let i = 0; i < uniqueCount; i++) {
      uniqueIds[i] = neededNodeIds[i] ?? 0;
    }
    neededNodeIds.length = 0;

    const nodeLon = new Float64Array(uniqueCount);
    const nodeLat = new Float64Array(uniqueCount);
    const nodeFound = new Uint8Array(uniqueCount);

    // Pass 2: Re-read only node-bearing blobs
    if (uniqueCount > 0) {
      for (const span of nodeBlobSpans) {
        const blobBuf = Buffer.allocUnsafe(span.length);
        readExact(fd, blobBuf, span.offset);
        const raw = decompressBlob(blobBuf);
        const block = parsePrimitiveBlock(raw);
        for (const dense of block.denseGroups) {
          populateNodesFromDense(dense, block, uniqueIds, nodeLon, nodeLat, nodeFound);
        }
        for (const nodeBuf of block.nodeGroups) {
          populateNode(nodeBuf, block, uniqueIds, nodeLon, nodeLat, nodeFound);
        }
      }
    }

    const coastlines: OsmLineFeature[] = [];
    const waterways: OsmLineFeature[] = [];
    const waterPolygons: OsmWaterPolygonFeature[] = [];
    const roads: OsmLineFeature[] = [];

    for (const way of rawWays) {
      const coords: Array<readonly [number, number]> = [];
      let allFound = true;
      let anyInside = false;
      for (const refId of way.refs) {
        const idx = binarySearchId(uniqueIds, refId);
        if (idx === -1 || nodeFound[idx] !== 1) {
          allFound = false;
          if (way.kind === 'water_polygon') {
            break;
          }
          continue;
        }
        const lon = nodeLon[idx] ?? 0;
        const lat = nodeLat[idx] ?? 0;
        if (inBBox(lon, lat, bbox, 0.05)) {
          anyInside = true;
        }
        coords.push([lon, lat]);
      }

      if (!anyInside || coords.length < 2) {
        continue;
      }

      if (way.kind === 'water_polygon') {
        if (!allFound || coords.length < 4) {
          continue;
        }
        if (approxRingAreaSqMeters(coords) < minWaterAreaM2) {
          continue;
        }
        const simplified = simplifyCoords(coords, simplifyTol);
        if (simplified.length < 4) {
          continue;
        }
        const first = simplified[0];
        const last = simplified[simplified.length - 1];
        if (
          first !== undefined &&
          last !== undefined &&
          (first[0] !== last[0] || first[1] !== last[1])
        ) {
          simplified.push([first[0], first[1]]);
        }
        waterPolygons.push({
          id: way.id,
          kind: 'water_polygon',
          subkind: way.subkind,
          rings: [simplified],
        });
      } else {
        const simplified = simplifyCoords(coords, simplifyTol);
        if (simplified.length < 2) {
          continue;
        }
        const feat: OsmLineFeature = {
          id: way.id,
          kind: way.kind,
          subkind: way.subkind,
          coords: simplified,
        };
        if (way.kind === 'coastline') {
          coastlines.push(feat);
        } else if (way.kind === 'waterway') {
          waterways.push(feat);
        } else {
          roads.push(feat);
        }
      }
    }

    // Deterministic ordering
    coastlines.sort((a, b) => a.id - b.id);
    waterways.sort((a, b) => a.id - b.id);
    waterPolygons.sort((a, b) => a.id - b.id);
    roads.sort((a, b) => a.id - b.id);
    places.sort((a, b) => a.id - b.id);

    return { coastlines, waterways, waterPolygons, roads, places };
  } finally {
    closeSync(fd);
  }
}
