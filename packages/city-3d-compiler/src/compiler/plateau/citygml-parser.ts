/**
 * Fast, allocation-light scanner for PLATEAU CityGML 2.0 (i-UR) files. PLATEAU files are large
 * (100+ MB per third-level mesh) and very regular, so the scanner walks element blocks with
 * `indexOf` instead of building a DOM. Coordinates are EPSG:6697 (JGD2011 latitude, longitude +
 * T.P. orthometric height); they are returned as interleaved [lon, lat, h].
 *
 * Whole files are scanned as UTF-8 bytes and decoded one feature at a time: a JavaScript string
 * cannot hold more than about 512 Mi characters, and some mesh files are larger than that.
 */

export type SurfaceKind = 'roof' | 'wall' | 'ground' | 'ceiling' | 'floor' | 'closure' | 'unknown';

export interface GmlPolygon {
  readonly surface: SurfaceKind;
  /** Interleaved [lon, lat, h, …]; closing vertex removed. */
  readonly exterior: Float64Array;
  readonly interiors: readonly Float64Array[];
}

export interface PlateauBuilding {
  readonly gmlId: string;
  readonly usage: string | null;
  readonly measuredHeightM: number | null;
  readonly storeysAboveGround: number | null;
  /** Which geometry was used: boundedBy surfaces of this LOD, or the LOD1 solid. */
  readonly lod: 1 | 2 | 3;
  readonly polygons: readonly GmlPolygon[];
}

export interface PlateauPointFeature {
  readonly gmlId: string;
  /** Interleaved [lon, lat, h] of the feature's base point. */
  readonly lonLatH: readonly [number, number, number];
  readonly heightM: number | null;
  readonly crownDiameterM: number | null;
  readonly classCode: string | null;
  readonly functionCode: string | null;
}

export class CityGmlError extends Error {
  override readonly name = 'CityGmlError';
}

const SURFACE_TAGS: readonly [string, SurfaceKind][] = [
  ['RoofSurface', 'roof'],
  ['WallSurface', 'wall'],
  ['GroundSurface', 'ground'],
  ['OuterCeilingSurface', 'ceiling'],
  ['OuterFloorSurface', 'floor'],
  ['ClosureSurface', 'closure'],
];

/** The part of `string` the scanner uses, so that it also runs over undecoded bytes. */
export type XmlSource = Pick<string, 'length' | 'indexOf' | 'charCodeAt' | 'slice'>;

/**
 * UTF-8 bytes as an `XmlSource` with byte offsets. Only `slice` decodes. Searching for ASCII tags
 * is safe because no byte of a multi-byte UTF-8 sequence is an ASCII code.
 */
export function utf8Source(bytes: Uint8Array): XmlSource {
  const buffer = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const decoder = new TextDecoder('utf-8');
  return {
    length: buffer.length,
    indexOf(needle, from = 0) {
      // Buffer.indexOf clamps its start offset to 2^31 − 1; a view has no such limit.
      const found = buffer.subarray(from).indexOf(needle, 0, 'latin1');
      return found < 0 ? -1 : from + found;
    },
    charCodeAt: (index) => buffer[index] ?? Number.NaN,
    slice: (start, end) => decoder.decode(buffer.subarray(start, end)),
  };
}

function sourceOf(xml: string | Uint8Array): XmlSource {
  return typeof xml === 'string' ? xml : utf8Source(xml);
}

/** Copies a short value out of its block; a plain slice would keep the whole block in memory. */
function detached(text: string): string;
function detached(text: string | null): string | null;
function detached(text: string | null): string | null {
  return text === null ? null : Buffer.from(text, 'utf8').toString('utf8');
}

/** Yields the text of every `<tag …>…</tag>` block (non-nesting tags only). */
export function* elementBlocks(
  xml: XmlSource,
  tag: string,
  from = 0,
  to = xml.length,
): Generator<string> {
  const open = `<${tag}`;
  const close = `</${tag}>`;
  let pos = from;
  while (pos < to) {
    const start = xml.indexOf(open, pos);
    if (start < 0 || start >= to) {
      return;
    }
    const next = xml.charCodeAt(start + open.length);
    // Must be `<tag ` or `<tag>` (not `<tagSomethingElse`).
    if (next !== 32 && next !== 62 && next !== 9 && next !== 10 && next !== 13) {
      pos = start + open.length;
      continue;
    }
    const selfClose = xml.indexOf('>', start);
    if (selfClose > 0 && xml.charCodeAt(selfClose - 1) === 47) {
      pos = selfClose + 1;
      continue;
    }
    const end = xml.indexOf(close, start);
    if (end < 0 || end + close.length > to) {
      throw new CityGmlError(`Unterminated <${tag}> at offset ${start}.`);
    }
    yield xml.slice(start, end + close.length);
    pos = end + close.length;
  }
}

function firstText(block: string, tag: string): string | null {
  const open = block.indexOf(`<${tag}`);
  if (open < 0) {
    return null;
  }
  const gt = block.indexOf('>', open);
  if (gt < 0 || block.charCodeAt(gt - 1) === 47) {
    return null;
  }
  const end = block.indexOf(`</${tag}>`, gt);
  if (end < 0) {
    return null;
  }
  const text = block.slice(gt + 1, end).trim();
  return text.length > 0 ? text : null;
}

function firstNumber(block: string, tag: string): number | null {
  const text = firstText(block, tag);
  if (text === null) {
    return null;
  }
  const value = Number(text);
  return Number.isFinite(value) ? value : null;
}

function gmlIdOf(block: string): string {
  const gt = block.indexOf('>');
  const head = block.slice(0, gt);
  const match = /gml:id="([^"]+)"/.exec(head);
  if (!match?.[1]) {
    throw new CityGmlError(`Element without gml:id: ${head.slice(0, 120)}`);
  }
  return match[1];
}

/** Parses "lat lon h lat lon h …" into interleaved [lon, lat, h] without the closing vertex. */
export function parsePosList(text: string): Float64Array {
  const parts = text.trim().split(/\s+/);
  if (parts.length % 3 !== 0) {
    throw new CityGmlError(`posList has ${parts.length} values, not a multiple of 3.`);
  }
  let n = parts.length / 3;
  if (
    n > 1 &&
    parts[0] === parts[(n - 1) * 3] &&
    parts[1] === parts[(n - 1) * 3 + 1] &&
    parts[2] === parts[(n - 1) * 3 + 2]
  ) {
    n -= 1;
  }
  const out = new Float64Array(n * 3);
  for (let i = 0; i < n; i += 1) {
    const lat = Number(parts[i * 3]);
    const lon = Number(parts[i * 3 + 1]);
    const h = Number(parts[i * 3 + 2]);
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || !Number.isFinite(h)) {
      throw new CityGmlError(`Non-numeric coordinate in posList near "${parts[i * 3]}".`);
    }
    out[i * 3] = lon;
    out[i * 3 + 1] = lat;
    out[i * 3 + 2] = h;
  }
  return out;
}

function ringCoords(ringBlock: string): Float64Array | null {
  const posList = firstText(ringBlock, 'gml:posList');
  if (posList !== null) {
    return parsePosList(posList);
  }
  const pos: string[] = [];
  for (const p of elementBlocks(ringBlock, 'gml:pos')) {
    pos.push(p.slice(p.indexOf('>') + 1, p.lastIndexOf('<')));
  }
  return pos.length > 0 ? parsePosList(pos.join(' ')) : null;
}

/** All `gml:Polygon`s inside a block, tagged with `surface`. */
export function polygonsIn(block: string, surface: SurfaceKind): GmlPolygon[] {
  const out: GmlPolygon[] = [];
  for (const poly of elementBlocks(block, 'gml:Polygon')) {
    let exterior: Float64Array | null = null;
    for (const ext of elementBlocks(poly, 'gml:exterior')) {
      exterior = ringCoords(ext);
      break;
    }
    if (!exterior || exterior.length < 9) {
      continue;
    }
    const interiors: Float64Array[] = [];
    for (const inner of elementBlocks(poly, 'gml:interior')) {
      const ring = ringCoords(inner);
      if (ring && ring.length >= 9) {
        interiors.push(ring);
      }
    }
    out.push({ surface, exterior, interiors });
  }
  return out;
}

function boundedSurfaces(block: string, lodTag: string): GmlPolygon[] {
  const out: GmlPolygon[] = [];
  for (const [tag, kind] of SURFACE_TAGS) {
    for (const surface of elementBlocks(block, `bldg:${tag}`)) {
      for (const lodBlock of elementBlocks(surface, lodTag)) {
        out.push(...polygonsIn(lodBlock, kind));
      }
    }
  }
  return out;
}

/** Parses every `bldg:Building` (BuildingParts merged into their parent). */
export function parseBuildings(xml: string | Uint8Array): PlateauBuilding[] {
  const out: PlateauBuilding[] = [];
  for (const block of elementBlocks(sourceOf(xml), 'bldg:Building')) {
    const gmlId = detached(gmlIdOf(block));
    let lod: 1 | 2 | 3 = 2;
    let polygons = boundedSurfaces(block, 'bldg:lod2MultiSurface');
    if (polygons.length === 0) {
      polygons = boundedSurfaces(block, 'bldg:lod3MultiSurface');
      lod = 3;
    }
    if (polygons.length === 0) {
      lod = 1;
      for (const solid of elementBlocks(block, 'bldg:lod1Solid')) {
        polygons.push(...polygonsIn(solid, 'unknown'));
      }
    }
    if (polygons.length === 0) {
      continue;
    }
    const storeys = firstNumber(block, 'bldg:storeysAboveGround');
    out.push({
      gmlId,
      usage: detached(firstText(block, 'bldg:usage')),
      measuredHeightM: firstNumber(block, 'bldg:measuredHeight'),
      storeysAboveGround:
        storeys !== null && Number.isInteger(storeys) && storeys >= 0 ? storeys : null,
      lod,
      polygons,
    });
  }
  return out;
}

/** Vertices this close to the lowest one belong to the object's foot. */
const FOOT_TOLERANCE_M = 0.2;

/** Foot of an object: centroid of its lowest vertices (a lamp's arm must not shift its pole). */
function basePoint(block: string): [number, number, number] | null {
  const rings: Float64Array[] = [];
  for (const tag of ['gml:posList', 'gml:pos']) {
    for (const list of elementBlocks(block, tag)) {
      rings.push(parsePosList(list.slice(list.indexOf('>') + 1, list.lastIndexOf('<'))));
    }
    if (rings.length > 0) {
      break;
    }
  }
  let minH = Number.POSITIVE_INFINITY;
  for (const r of rings) {
    for (let i = 2; i < r.length; i += 3) {
      minH = Math.min(minH, r[i] as number);
    }
  }
  let sx = 0;
  let sy = 0;
  let n = 0;
  for (const r of rings) {
    for (let i = 0; i < r.length; i += 3) {
      if ((r[i + 2] as number) <= minH + FOOT_TOLERANCE_M) {
        sx += r[i] as number;
        sy += r[i + 1] as number;
        n += 1;
      }
    }
  }
  return n > 0 ? [sx / n, sy / n, minH] : null;
}

/** `veg:SolitaryVegetationObject` (single trees) as base points with height and crown. */
export function parseSolitaryVegetation(xml: string | Uint8Array): PlateauPointFeature[] {
  const out: PlateauPointFeature[] = [];
  for (const block of elementBlocks(sourceOf(xml), 'veg:SolitaryVegetationObject')) {
    const p = basePoint(block);
    if (!p) {
      continue;
    }
    out.push({
      gmlId: detached(gmlIdOf(block)),
      lonLatH: p,
      heightM: firstNumber(block, 'veg:height'),
      crownDiameterM: firstNumber(block, 'veg:crownDiameter'),
      classCode: detached(firstText(block, 'veg:class')),
      functionCode: detached(firstText(block, 'veg:function')),
    });
  }
  return out;
}

/** `frn:CityFurniture` as base points with class/function codes (resolved via code lists). */
export function parseCityFurniture(xml: string | Uint8Array): PlateauPointFeature[] {
  const out: PlateauPointFeature[] = [];
  for (const block of elementBlocks(sourceOf(xml), 'frn:CityFurniture')) {
    const p = basePoint(block);
    if (!p) {
      continue;
    }
    out.push({
      gmlId: detached(gmlIdOf(block)),
      lonLatH: p,
      heightM: null,
      crownDiameterM: null,
      classCode: detached(firstText(block, 'frn:class')),
      functionCode: detached(firstText(block, 'frn:function')),
    });
  }
  return out;
}

/** PLATEAU code list (`codelists/*.xml`, gml:Dictionary) → code → name. */
export function parseCodeList(xml: string): Map<string, string> {
  const out = new Map<string, string>();
  for (const def of elementBlocks(xml, 'gml:Definition')) {
    const name = firstText(def, 'gml:name');
    const desc = firstText(def, 'gml:description');
    if (name !== null && desc !== null) {
      out.set(name, desc);
    }
  }
  return out;
}
