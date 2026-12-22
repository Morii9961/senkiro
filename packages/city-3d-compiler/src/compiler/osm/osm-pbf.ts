/**
 * OSM PBF reader (single pass). Keeps nodes inside a lon/lat box, the ways that reference at least
 * one kept node, and the relations that reference a kept way. Requires the
 * `Sort.Type_then_ID` order every Geofabrik extract uses (nodes, then ways, then relations) and
 * throws if it is violated instead of silently missing geometry.
 */

import { inflateSync } from 'node:zlib';
import type { LonLatBox } from '../sources/geo-grids.ts';

export type OsmTags = Readonly<Record<string, string>>;

export interface OsmNode {
  readonly lon: number;
  readonly lat: number;
  readonly tags: OsmTags | null;
}

export interface OsmWay {
  readonly refs: readonly number[];
  readonly tags: OsmTags;
}

export interface OsmRelationMember {
  readonly type: 'node' | 'way' | 'relation';
  readonly ref: number;
  readonly role: string;
}

export interface OsmRelation {
  readonly id: number;
  readonly tags: OsmTags;
  readonly members: readonly OsmRelationMember[];
}

export interface OsmData {
  readonly nodes: Map<number, OsmNode>;
  readonly ways: Map<number, OsmWay>;
  readonly relations: OsmRelation[];
  /** OSM replication timestamp from the PBF header, if present. */
  readonly replicationTimestamp: string | null;
}

export class OsmPbfError extends Error {
  override readonly name = 'OsmPbfError';
}

/** Minimal protobuf wire reader (varints decoded as JS numbers; safe for OSM ids < 2^53). */
class Pb {
  readonly buf: Uint8Array;
  pos: number;
  readonly end: number;

  constructor(buf: Uint8Array, start = 0, end = buf.length) {
    this.buf = buf;
    this.pos = start;
    this.end = end;
  }

  varint(): number {
    let result = 0;
    let shift = 1;
    for (;;) {
      if (this.pos >= this.end) {
        throw new OsmPbfError('Truncated varint.');
      }
      const b = this.buf[this.pos] as number;
      this.pos += 1;
      result += (b & 0x7f) * shift;
      if (b < 0x80) {
        return result;
      }
      shift *= 128;
    }
  }

  svarint(): number {
    const v = this.varint();
    return v % 2 === 1 ? -(v + 1) / 2 : v / 2;
  }

  bytes(): Uint8Array {
    const len = this.varint();
    const start = this.pos;
    this.pos += len;
    if (this.pos > this.end) {
      throw new OsmPbfError('Truncated length-delimited field.');
    }
    return this.buf.subarray(start, this.pos);
  }

  /** Returns [fieldNumber, wireType] or null at the end. */
  tag(): [number, number] | null {
    if (this.pos >= this.end) {
      return null;
    }
    const t = this.varint();
    return [Math.floor(t / 8), t % 8];
  }

  skip(wire: number): void {
    switch (wire) {
      case 0:
        this.varint();
        return;
      case 1:
        this.pos += 8;
        return;
      case 2: {
        // Read the length first: `this.pos += this.varint()` would add to the pre-varint position.
        const len = this.varint();
        this.pos += len;
        return;
      }
      case 5:
        this.pos += 4;
        return;
      default:
        throw new OsmPbfError(`Unsupported wire type ${wire}.`);
    }
  }

  packedVarints(signed: boolean, delta: boolean): number[] {
    const data = this.bytes();
    const r = new Pb(data);
    const out: number[] = [];
    let acc = 0;
    while (r.pos < r.end) {
      const v = signed ? r.svarint() : r.varint();
      acc = delta ? acc + v : v;
      out.push(acc);
    }
    return out;
  }
}

const UTF8 = new TextDecoder('utf-8');

function blobData(blob: Uint8Array): Uint8Array {
  const r = new Pb(blob);
  let raw: Uint8Array | null = null;
  let zlib: Uint8Array | null = null;
  for (let t = r.tag(); t; t = r.tag()) {
    const [f, w] = t;
    if (f === 1 && w === 2) {
      raw = r.bytes();
    } else if (f === 3 && w === 2) {
      zlib = r.bytes();
    } else if ((f === 4 || f === 6 || f === 7) && w === 2) {
      throw new OsmPbfError('Only raw and zlib PBF blobs are supported.');
    } else {
      r.skip(w);
    }
  }
  if (raw) {
    return raw;
  }
  if (zlib) {
    return new Uint8Array(inflateSync(zlib));
  }
  throw new OsmPbfError('Blob carries no data.');
}

interface Block {
  strings: string[];
  granularity: number;
  latOffset: number;
  lonOffset: number;
}

function tagsFrom(
  keys: readonly number[],
  vals: readonly number[],
  strings: readonly string[],
): OsmTags {
  const tags: Record<string, string> = {};
  for (let i = 0; i < keys.length; i += 1) {
    tags[strings[keys[i] as number] as string] = strings[vals[i] as number] as string;
  }
  return tags;
}

export function readOsmPbf(bytes: Uint8Array, box: LonLatBox): OsmData {
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const nodes = new Map<number, OsmNode>();
  const ways = new Map<number, OsmWay>();
  const relations: OsmRelation[] = [];
  let phase = 0; // 0 nodes, 1 ways, 2 relations
  let replicationTimestamp: string | null = null;
  const inBox = (lon: number, lat: number): boolean =>
    lon >= box.west && lon <= box.east && lat >= box.south && lat <= box.north;
  const advance = (to: number): void => {
    if (to < phase) {
      throw new OsmPbfError('PBF is not sorted Type_then_ID (nodes, ways, relations).');
    }
    phase = to;
  };
  let p = 0;
  while (p + 4 <= bytes.length) {
    const headerLen = dv.getUint32(p);
    const header = new Pb(bytes, p + 4, p + 4 + headerLen);
    let type = '';
    let dataSize = 0;
    for (let t = header.tag(); t; t = header.tag()) {
      const [f, w] = t;
      if (f === 1 && w === 2) {
        type = UTF8.decode(header.bytes());
      } else if (f === 3 && w === 0) {
        dataSize = header.varint();
      } else {
        header.skip(w);
      }
    }
    const blobStart = p + 4 + headerLen;
    const blob = bytes.subarray(blobStart, blobStart + dataSize);
    p = blobStart + dataSize;
    if (blob.length !== dataSize) {
      throw new OsmPbfError('Truncated PBF blob.');
    }
    const data = blobData(blob);
    if (type === 'OSMHeader') {
      const r = new Pb(data);
      for (let t = r.tag(); t; t = r.tag()) {
        const [f, w] = t;
        if (f === 32 && w === 0) {
          replicationTimestamp = new Date(r.varint() * 1000).toISOString();
        } else {
          r.skip(w);
        }
      }
      continue;
    }
    if (type !== 'OSMData') {
      continue;
    }
    const block: Block = { strings: [], granularity: 100, latOffset: 0, lonOffset: 0 };
    const groups: Uint8Array[] = [];
    const r = new Pb(data);
    for (let t = r.tag(); t; t = r.tag()) {
      const [f, w] = t;
      if (f === 1 && w === 2) {
        const st = new Pb(r.bytes());
        for (let s = st.tag(); s; s = st.tag()) {
          if (s[0] === 1 && s[1] === 2) {
            block.strings.push(UTF8.decode(st.bytes()));
          } else {
            st.skip(s[1]);
          }
        }
      } else if (f === 2 && w === 2) {
        groups.push(r.bytes());
      } else if (f === 17 && w === 0) {
        block.granularity = r.varint();
      } else if (f === 19 && w === 0) {
        block.latOffset = r.varint();
      } else if (f === 20 && w === 0) {
        block.lonOffset = r.varint();
      } else {
        r.skip(w);
      }
    }
    const coord = (offset: number, value: number): number =>
      1e-9 * (offset + block.granularity * value);
    for (const group of groups) {
      const g = new Pb(group);
      for (let t = g.tag(); t; t = g.tag()) {
        const [f, w] = t;
        if (f === 2 && w === 2) {
          advance(0);
          readDense(new Pb(g.bytes()), block, coord, inBox, nodes);
        } else if (f === 1 && w === 2) {
          advance(0);
          readNode(new Pb(g.bytes()), block, coord, inBox, nodes);
        } else if (f === 3 && w === 2) {
          advance(1);
          readWay(new Pb(g.bytes()), block, nodes, ways);
        } else if (f === 4 && w === 2) {
          advance(2);
          readRelation(new Pb(g.bytes()), block, ways, relations);
        } else {
          g.skip(w);
        }
      }
    }
  }
  return { nodes, ways, relations, replicationTimestamp };
}

function readDense(
  r: Pb,
  block: Block,
  coord: (offset: number, v: number) => number,
  inBox: (lon: number, lat: number) => boolean,
  nodes: Map<number, OsmNode>,
): void {
  let ids: number[] = [];
  let lats: number[] = [];
  let lons: number[] = [];
  let kv: number[] = [];
  for (let t = r.tag(); t; t = r.tag()) {
    const [f, w] = t;
    if (f === 1 && w === 2) {
      ids = r.packedVarints(true, true);
    } else if (f === 8 && w === 2) {
      lats = r.packedVarints(true, true);
    } else if (f === 9 && w === 2) {
      lons = r.packedVarints(true, true);
    } else if (f === 10 && w === 2) {
      kv = r.packedVarints(false, false);
    } else {
      r.skip(w);
    }
  }
  let k = 0;
  for (let i = 0; i < ids.length; i += 1) {
    const lat = coord(block.latOffset, lats[i] as number);
    const lon = coord(block.lonOffset, lons[i] as number);
    const keep = inBox(lon, lat);
    let tags: Record<string, string> | null = null;
    while (k < kv.length && kv[k] !== 0) {
      if (keep) {
        tags ??= {};
        tags[block.strings[kv[k] as number] as string] = block.strings[
          kv[k + 1] as number
        ] as string;
      }
      k += 2;
    }
    k += 1;
    if (keep) {
      nodes.set(ids[i] as number, { lon, lat, tags });
    }
  }
}

function readNode(
  r: Pb,
  block: Block,
  coord: (offset: number, v: number) => number,
  inBox: (lon: number, lat: number) => boolean,
  nodes: Map<number, OsmNode>,
): void {
  let id = 0;
  let lat = 0;
  let lon = 0;
  let keys: number[] = [];
  let vals: number[] = [];
  for (let t = r.tag(); t; t = r.tag()) {
    const [f, w] = t;
    if (f === 1 && w === 0) {
      id = r.svarint();
    } else if (f === 2 && w === 2) {
      keys = r.packedVarints(false, false);
    } else if (f === 3 && w === 2) {
      vals = r.packedVarints(false, false);
    } else if (f === 8 && w === 0) {
      lat = coord(block.latOffset, r.svarint());
    } else if (f === 9 && w === 0) {
      lon = coord(block.lonOffset, r.svarint());
    } else {
      r.skip(w);
    }
  }
  if (inBox(lon, lat)) {
    nodes.set(id, { lon, lat, tags: keys.length > 0 ? tagsFrom(keys, vals, block.strings) : null });
  }
}

function readWay(
  r: Pb,
  block: Block,
  nodes: Map<number, OsmNode>,
  ways: Map<number, OsmWay>,
): void {
  let id = 0;
  let keys: number[] = [];
  let vals: number[] = [];
  let refs: number[] = [];
  for (let t = r.tag(); t; t = r.tag()) {
    const [f, w] = t;
    if (f === 1 && w === 0) {
      id = r.varint();
    } else if (f === 2 && w === 2) {
      keys = r.packedVarints(false, false);
    } else if (f === 3 && w === 2) {
      vals = r.packedVarints(false, false);
    } else if (f === 8 && w === 2) {
      refs = r.packedVarints(true, true);
    } else {
      r.skip(w);
    }
  }
  if (refs.some((ref) => nodes.has(ref))) {
    ways.set(id, { refs, tags: tagsFrom(keys, vals, block.strings) });
  }
}

const MEMBER_TYPES = ['node', 'way', 'relation'] as const;

function readRelation(
  r: Pb,
  block: Block,
  ways: Map<number, OsmWay>,
  relations: OsmRelation[],
): void {
  let id = 0;
  let keys: number[] = [];
  let vals: number[] = [];
  let roles: number[] = [];
  let memids: number[] = [];
  let types: number[] = [];
  for (let t = r.tag(); t; t = r.tag()) {
    const [f, w] = t;
    if (f === 1 && w === 0) {
      id = r.varint();
    } else if (f === 2 && w === 2) {
      keys = r.packedVarints(false, false);
    } else if (f === 3 && w === 2) {
      vals = r.packedVarints(false, false);
    } else if (f === 8 && w === 2) {
      roles = r.packedVarints(false, false);
    } else if (f === 9 && w === 2) {
      memids = r.packedVarints(true, true);
    } else if (f === 10 && w === 2) {
      types = r.packedVarints(false, false);
    } else {
      r.skip(w);
    }
  }
  const members = memids.map((ref, i) => ({
    type: MEMBER_TYPES[types[i] as number] ?? 'node',
    ref,
    role: block.strings[roles[i] as number] ?? '',
  }));
  if (members.some((m) => m.type === 'way' && ways.has(m.ref))) {
    relations.push({ id, tags: tagsFrom(keys, vals, block.strings), members });
  }
}

/** Overpass API JSON (`[out:json]`) → the same structure as the PBF reader. */
export function readOverpassJson(text: string): OsmData {
  const json = JSON.parse(text) as {
    osm3s?: { timestamp_osm_base?: string };
    elements?: {
      type: string;
      id: number;
      lat?: number;
      lon?: number;
      tags?: Record<string, string>;
      nodes?: number[];
      members?: { type: string; ref: number; role: string }[];
    }[];
  };
  const nodes = new Map<number, OsmNode>();
  const ways = new Map<number, OsmWay>();
  const relations: OsmRelation[] = [];
  for (const el of json.elements ?? []) {
    if (el.type === 'node' && el.lat !== undefined && el.lon !== undefined) {
      nodes.set(el.id, { lon: el.lon, lat: el.lat, tags: el.tags ?? null });
    } else if (el.type === 'way') {
      ways.set(el.id, { refs: el.nodes ?? [], tags: el.tags ?? {} });
    } else if (el.type === 'relation') {
      relations.push({
        id: el.id,
        tags: el.tags ?? {},
        members: (el.members ?? []).map((m) => ({
          type: m.type === 'way' ? 'way' : m.type === 'relation' ? 'relation' : 'node',
          ref: m.ref,
          role: m.role,
        })),
      });
    }
  }
  return { nodes, ways, relations, replicationTimestamp: json.osm3s?.timestamp_osm_base ?? null };
}
