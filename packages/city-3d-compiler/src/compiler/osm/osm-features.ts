/**
 * Classifies OSM data into street-scene features in absolute zone-plane metres. Only generic OSM
 * tagging conventions are used (no per-city rules). Anything that is not at ground level (bridges,
 * viaducts, `layer ≥ 1`) is kept apart as an overhead occluder for GI and never draped; tunnels and
 * underground features are dropped. Rings that cannot be closed inside the fetched area are
 * counted, not guessed.
 */

import { type JprcsEpsg, projectLonLatArray } from '@senkiro/city-3d-core';
import { FURNITURE_VARIANTS } from '../plateau/furniture-classes.ts';
import type { OsmData, OsmTags } from './osm-pbf.ts';

export type Pt2 = readonly [number, number];

export interface LineFeature {
  readonly id: string;
  /** Flat [e0, n0, e1, n1, …] absolute plane metres. */
  readonly points: number[];
  readonly width: number;
  readonly tags: OsmTags;
}

export interface RoadFeature extends LineFeature {
  readonly highway: string;
  readonly sidewalkLeft: boolean;
  readonly sidewalkRight: boolean;
}

export interface AreaFeature {
  readonly id: string;
  readonly outer: number[];
  readonly holes: number[][];
}

export interface OverheadFeature {
  readonly roadBridge?: boolean;
  readonly id: string;
  /** `polygon`: closed footprint; `line`: centre line swept to `width`. */
  readonly shape: 'polygon' | 'line';
  /** Flat [e0, n0, …] absolute plane metres. */
  readonly points: number[];
  readonly width: number;
  /** Height of the underside and the top above local terrain, metres. */
  readonly clearanceM: number;
  readonly thicknessM: number;
}

export type PointKind = 'tree' | 'streetlight' | 'furniture' | 'crossing';

export interface PointFeature {
  readonly id: string;
  readonly kind: PointKind;
  readonly e: number;
  readonly n: number;
  readonly heightM: number | null;
  readonly variant: number;
  readonly tags: OsmTags;
}

export interface OsmFeatures {
  readonly roads: RoadFeature[];
  readonly sidewalks: LineFeature[];
  readonly pedestrianAreas: AreaFeature[];
  readonly crossings: LineFeature[];
  readonly kerbs: LineFeature[];
  readonly railways: LineFeature[];
  readonly waterAreas: AreaFeature[];
  readonly waterLines: LineFeature[];
  readonly overhead: OverheadFeature[];
  readonly points: PointFeature[];
  readonly stats: {
    readonly tunnelsSkipped: number;
    readonly elevatedAsOccluders: number;
    readonly openRingsSkipped: number;
    readonly truncatedLines: number;
  };
}

const ROAD_WIDTH_M: Readonly<Record<string, number>> = {
  motorway: 10,
  trunk: 12,
  primary: 12,
  secondary: 10,
  tertiary: 8,
  unclassified: 6,
  residential: 5,
  living_street: 4.5,
  service: 3.5,
  road: 6,
  busway: 6,
  motorway_link: 6,
  trunk_link: 6,
  primary_link: 6,
  secondary_link: 6,
  tertiary_link: 6,
};
const SIDEWALK_WIDTH_M = 2.5;
const TRACK_BED_WIDTH_M = 3.6;
const LEVEL_HEIGHT_M = 6;

/** OSM `amenity` / `emergency` / `highway` values that map one-to-one onto a variant. */
const FURNITURE_VARIANT: Readonly<Record<string, number>> = FURNITURE_VARIANTS;

export function parseWidth(value: string | undefined): number | null {
  if (!value) {
    return null;
  }
  const m = /^\s*([0-9]+(?:\.[0-9]+)?)\s*(m)?\s*$/.exec(value);
  const w = m ? Number(m[1]) : Number.NaN;
  return Number.isFinite(w) && w > 0 && w < 200 ? w : null;
}

function layerOf(tags: OsmTags): number {
  const l = Number(tags.layer ?? 0);
  return Number.isFinite(l) ? l : 0;
}

function isUnderground(tags: OsmTags): boolean {
  return (
    (tags.tunnel !== undefined && tags.tunnel !== 'no') ||
    tags.covered === 'yes' ||
    tags.indoor === 'yes' ||
    tags.location === 'underground' ||
    layerOf(tags) < 0
  );
}

function isElevated(tags: OsmTags): boolean {
  return (tags.bridge !== undefined && tags.bridge !== 'no') || layerOf(tags) >= 1;
}

/** An elevated deck with a closed outline (footbridge plaza, station concourse roof, …). */
function deckOver(id: string, tags: OsmTags, points: number[]): OverheadFeature {
  return {
    id,
    shape: 'polygon',
    points,
    width: 0,
    clearanceM: Math.max(1, layerOf(tags)) * LEVEL_HEIGHT_M,
    thicknessM: 1.5,
  };
}

function sidewalkSides(tags: OsmTags): { left: boolean; right: boolean } {
  const both = tags.sidewalk ?? tags['sidewalk:both'];
  let left = both === 'both' || both === 'left' || both === 'yes';
  let right = both === 'both' || both === 'right' || both === 'yes';
  if (tags['sidewalk:left'] === 'yes') {
    left = true;
  }
  if (tags['sidewalk:right'] === 'yes') {
    right = true;
  }
  return { left, right };
}

function crossingMarked(tags: OsmTags): boolean {
  if (tags.crossing === 'unmarked' || tags['crossing:markings'] === 'no') {
    return false;
  }
  return (
    tags.crossing !== undefined ||
    (tags['crossing:markings'] !== undefined && tags['crossing:markings'] !== 'no')
  );
}

function hash32(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Joins open way segments into closed rings by matching endpoints. */
export function assembleRings(segments: readonly number[][]): { rings: number[][]; open: number } {
  const pending = segments.filter((s) => s.length >= 2).map((s) => [...s]);
  const rings: number[][] = [];
  let open = 0;
  while (pending.length > 0) {
    let ring = pending.pop() as number[];
    let progressed = true;
    while (ring[0] !== ring[ring.length - 1] && progressed) {
      progressed = false;
      for (let i = 0; i < pending.length; i += 1) {
        const s = pending[i] as number[];
        const last = ring[ring.length - 1];
        if (s[0] === last) {
          ring = ring.concat(s.slice(1));
        } else if (s[s.length - 1] === last) {
          ring = ring.concat([...s].reverse().slice(1));
        } else {
          continue;
        }
        pending.splice(i, 1);
        progressed = true;
        break;
      }
    }
    if (ring.length >= 4 && ring[0] === ring[ring.length - 1]) {
      rings.push(ring.slice(0, -1));
    } else {
      open += 1;
    }
  }
  return { rings, open };
}

export function extractOsmFeatures(data: OsmData, epsg: JprcsEpsg): OsmFeatures {
  const ids = [...data.nodes.keys()];
  const lonLat = new Float64Array(ids.length * 2);
  ids.forEach((id, i) => {
    const node = data.nodes.get(id);
    lonLat[i * 2] = node?.lon ?? 0;
    lonLat[i * 2 + 1] = node?.lat ?? 0;
  });
  const plane = projectLonLatArray(epsg, lonLat);
  const pos = new Map<number, Pt2>();
  ids.forEach((id, i) => {
    pos.set(id, [plane[i * 2] as number, plane[i * 2 + 1] as number]);
  });

  let tunnelsSkipped = 0;
  let elevated = 0;
  let openRings = 0;
  let truncated = 0;

  /** Splits a way into runs of nodes that are present (the fetch box may cut it). */
  const runs = (refs: readonly number[]): number[][] => {
    const out: number[][] = [];
    let cur: number[] = [];
    for (const ref of refs) {
      const p = pos.get(ref);
      if (p) {
        cur.push(p[0], p[1]);
      } else if (cur.length > 0) {
        out.push(cur);
        cur = [];
      }
    }
    if (cur.length > 0) {
      out.push(cur);
    }
    if (out.length !== 1 || out[0]?.length !== refs.length * 2) {
      truncated += 1;
    }
    return out.filter((r) => r.length >= 4);
  };
  const closedRing = (refs: readonly number[]): number[] | null => {
    if (refs.length < 4 || refs[0] !== refs[refs.length - 1]) {
      return null;
    }
    const out: number[] = [];
    for (const ref of refs.slice(0, -1)) {
      const p = pos.get(ref);
      if (!p) {
        openRings += 1;
        return null;
      }
      out.push(p[0], p[1]);
    }
    return out;
  };

  const f: Omit<OsmFeatures, 'stats'> = {
    roads: [],
    sidewalks: [],
    pedestrianAreas: [],
    crossings: [],
    kerbs: [],
    railways: [],
    waterAreas: [],
    waterLines: [],
    overhead: [],
    points: [],
  };

  for (const [wayId, way] of data.ways) {
    const t = way.tags;
    const id = `osm:way/${wayId}`;
    const highway = t.highway;
    const isArea = t.area === 'yes' || t['area:highway'] !== undefined;
    if (highway || t.railway || t.waterway || t.barrier === 'kerb') {
      if (isUnderground(t)) {
        tunnelsSkipped += 1;
        continue;
      }
    }
    if (highway && isElevated(t)) {
      // Decks of every kind, footbridges included; stairs and lifts leading up have no deck.
      if (highway === 'steps' || highway === 'elevator' || highway === 'corridor') {
        continue;
      }
      elevated += 1;
      const deck = isArea ? closedRing(way.refs) : null;
      if (deck) {
        f.overhead.push(deckOver(id, t, deck));
        continue;
      }
      const width = parseWidth(t.width) ?? ROAD_WIDTH_M[highway] ?? 3;
      for (const run of runs(way.refs)) {
        f.overhead.push({
          id,
          shape: 'line',
          points: run,
          width,
          roadBridge:
            t.bridge !== undefined && t.bridge !== 'no' && ROAD_WIDTH_M[highway] !== undefined,
          clearanceM: Math.max(1, layerOf(t)) * LEVEL_HEIGHT_M,
          thicknessM: 1.5,
        });
      }
      continue;
    }
    if (t.railway && isElevated(t)) {
      for (const run of runs(way.refs)) {
        f.overhead.push({
          id,
          shape: 'line',
          points: run,
          width: TRACK_BED_WIDTH_M + 1,
          clearanceM: Math.max(1, layerOf(t)) * LEVEL_HEIGHT_M,
          thicknessM: 1.5,
        });
      }
      elevated += 1;
      continue;
    }
    if (highway && isArea && (highway === 'pedestrian' || t['area:highway'] !== undefined)) {
      const ring = closedRing(way.refs);
      if (ring) {
        f.pedestrianAreas.push({ id, outer: ring, holes: [] });
      }
      continue;
    }
    if (highway && ROAD_WIDTH_M[highway] !== undefined) {
      const lanes = Number(t.lanes);
      const width =
        parseWidth(t.width) ??
        (Number.isInteger(lanes) && lanes > 0
          ? lanes * 3.0 + 1
          : (ROAD_WIDTH_M[highway] as number));
      const sides = sidewalkSides(t);
      for (const run of runs(way.refs)) {
        f.roads.push({
          id,
          points: run,
          width,
          tags: t,
          highway,
          sidewalkLeft: sides.left,
          sidewalkRight: sides.right,
        });
      }
      continue;
    }
    if (
      highway &&
      (t.footway === 'crossing' || t.cycleway === 'crossing' || t.path === 'crossing')
    ) {
      if (crossingMarked(t)) {
        for (const run of runs(way.refs)) {
          f.crossings.push({ id, points: run, width: parseWidth(t.width) ?? 4, tags: t });
        }
      }
      continue;
    }
    if (
      highway === 'footway' ||
      highway === 'pedestrian' ||
      highway === 'path' ||
      highway === 'cycleway'
    ) {
      const width =
        parseWidth(t.width) ??
        (highway === 'pedestrian' ? 5 : t.footway === 'sidewalk' ? SIDEWALK_WIDTH_M : 2);
      for (const run of runs(way.refs)) {
        f.sidewalks.push({ id, points: run, width, tags: t });
      }
      continue;
    }
    if (t.barrier === 'kerb') {
      for (const run of runs(way.refs)) {
        f.kerbs.push({ id, points: run, width: 0.15, tags: t });
      }
      continue;
    }
    if (t.railway && ['rail', 'light_rail', 'subway', 'narrow_gauge'].includes(t.railway)) {
      for (const run of runs(way.refs)) {
        f.railways.push({ id, points: run, width: TRACK_BED_WIDTH_M, tags: t });
      }
      continue;
    }
    if (
      t.natural === 'water' ||
      t.waterway === 'riverbank' ||
      t.landuse === 'reservoir' ||
      t.landuse === 'basin'
    ) {
      const ring = closedRing(way.refs);
      if (ring) {
        f.waterAreas.push({ id, outer: ring, holes: [] });
      }
      continue;
    }
    if (t.waterway && ['river', 'canal', 'stream', 'ditch', 'drain'].includes(t.waterway)) {
      const width =
        parseWidth(t.width) ??
        ({ river: 10, canal: 6, stream: 2, ditch: 1, drain: 1 } as Record<string, number>)[
          t.waterway
        ] ??
        2;
      for (const run of runs(way.refs)) {
        f.waterLines.push({ id, points: run, width, tags: t });
      }
      continue;
    }
    if (t.building === 'roof' || t.man_made === 'canopy') {
      const ring = closedRing(way.refs);
      if (ring) {
        const min = parseWidth(t.min_height) ?? 4;
        const top = parseWidth(t.height) ?? min + 0.5;
        f.overhead.push({
          id,
          shape: 'polygon',
          points: ring,
          width: 0,
          clearanceM: min,
          thicknessM: Math.max(0.3, top - min),
        });
      }
    }
  }

  for (const rel of data.relations) {
    const t = rel.tags;
    if (t.type !== 'multipolygon') {
      continue;
    }
    const water =
      t.natural === 'water' ||
      t.waterway === 'riverbank' ||
      t.landuse === 'reservoir' ||
      t.landuse === 'basin';
    const pedestrian = t.highway === 'pedestrian' || t['area:highway'] !== undefined;
    if ((!water && !pedestrian) || isUnderground(t)) {
      continue;
    }
    const outerSeg: number[][] = [];
    const innerSeg: number[][] = [];
    for (const m of rel.members) {
      const way = m.type === 'way' ? data.ways.get(m.ref) : undefined;
      if (!way) {
        continue;
      }
      (m.role === 'inner' ? innerSeg : outerSeg).push([...way.refs]);
    }
    const toPlane = (ring: number[]): number[] | null => {
      const out: number[] = [];
      for (const ref of ring) {
        const p = pos.get(ref);
        if (!p) {
          return null;
        }
        out.push(p[0], p[1]);
      }
      return out;
    };
    const outers = assembleRings(outerSeg);
    const inners = assembleRings(innerSeg);
    openRings += outers.open + inners.open;
    const holes = inners.rings.map(toPlane).filter((r): r is number[] => r !== null);
    for (const ring of outers.rings) {
      const outer = toPlane(ring);
      if (!outer) {
        openRings += 1;
        continue;
      }
      if (isElevated(t)) {
        elevated += 1;
        f.overhead.push(deckOver(`osm:relation/${rel.id}`, t, outer));
        continue;
      }
      const area = { id: `osm:relation/${rel.id}`, outer, holes };
      (water ? f.waterAreas : f.pedestrianAreas).push(area);
    }
  }

  for (const [nodeId, node] of data.nodes) {
    const t = node.tags;
    if (!t) {
      continue;
    }
    const p = pos.get(nodeId) as Pt2;
    const id = `osm:node/${nodeId}`;
    if (isUnderground(t)) {
      continue;
    }
    if (t.natural === 'tree') {
      f.points.push({
        id,
        kind: 'tree',
        e: p[0],
        n: p[1],
        heightM: parseWidth(t.height),
        variant: hash32(id) % 4,
        tags: t,
      });
    } else if (t.highway === 'street_lamp') {
      f.points.push({
        id,
        kind: 'streetlight',
        e: p[0],
        n: p[1],
        heightM: parseWidth(t.height),
        variant: 0,
        tags: t,
      });
    } else if (t.highway === 'crossing' && crossingMarked(t)) {
      f.points.push({ id, kind: 'crossing', e: p[0], n: p[1], heightM: null, variant: 0, tags: t });
    } else {
      const key = t.amenity ?? t.emergency ?? t.highway;
      const variant = key !== undefined ? FURNITURE_VARIANT[key] : undefined;
      if (variant !== undefined) {
        f.points.push({ id, kind: 'furniture', e: p[0], n: p[1], heightM: null, variant, tags: t });
      }
    }
  }

  return {
    ...f,
    stats: {
      tunnelsSkipped,
      elevatedAsOccluders: elevated,
      openRingsSkipped: openRings,
      truncatedLines: truncated,
    },
  };
}
