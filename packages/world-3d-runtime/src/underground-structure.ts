import {
  type UndergroundModuleKey,
  type UndergroundSection,
  undergroundPlatformKit,
} from '@senkiro/rail-3d-assets';
import { GeometryBuffers } from '@senkiro/world-3d-motion';
import type { GpuResourceRegistry } from '@senkiro/world-3d-renderer';
import * as THREE from 'three';
import { type MergedPart, mergeByMaterial } from './glb-kit.ts';
import {
  BAY_PITCH_M,
  PLATFORM_HEIGHT_M,
  type PlatformBay,
  type PlatformRun,
} from './platform-plan.ts';
import { ProximityInstances } from './proximity-instances.ts';
import { DETAIL_LAYER, MIRROR_CLASS, MIRROR_LAYER } from './reflection-buffers.ts';
import {
  BOX_HALF_M,
  boxProfile,
  type CrossSection,
  edgeShift,
  type PlatformPlace,
  type ProfilePlacement,
  type ProfilePoint,
  platformExtent,
  platformProfile,
  type StationSpan,
  sweepAcross,
  type TunnelSpan,
  trackProfile,
  type UndergroundPlan,
  wallAcross,
} from './underground-plan.ts';

const kit = undergroundPlatformKit;
/** Heights above rail top: floor of the tunnel, box ceiling and its chamfer, station ceiling. */
const BED_V = -0.42;
const BOX_CEILING_V = 4.9;
const BOX_CHAMFER_V = 4.55;
const STATION_CEILING_V = 5.2;
/** Track centre to the wall behind it, in a station as in the box. */
const WALL_M = 2.35;
/** The portal wall of the kit reaches this far from the track towards the other one. */
const PORTAL_REACH_M = 3.2;
/** Platform floor ends this far before the end of an end bay, where steps lead down. */
const STEPS_M = 1.5;
const SIDE_END_WALL_M = 0.3;
/** Tunnel sweeps are cut into pieces so that what is out of sight is not drawn. */
const PIECE_M = 240;
/** Tracks further apart than this leave room for a row of columns between them. */
const COLUMN_HALF_M = 2.9;
const STRUCTURE_M = 700;
const DETAIL_M = 130;
/** Studs of the yellow line and ribs of the edge are solid; from here on their texture will do. */
const STUDS_M = 34;
const FINE: ReadonlySet<string> = new Set(['tactile_studs', 'tactile_pads', 'edge_details']);
/** Solids closer together than this belong to one bracket. */
const REPEAT_GAP_M = 0.06;
/** A platform this wide has two rows of columns instead of one. */
const TWO_ROWS_M = 9.5;

export interface StructureContext {
  readonly plan: UndergroundPlan;
  readonly modules: ReadonlyMap<UndergroundModuleKey, THREE.Object3D>;
  readonly registry: GpuResourceRegistry;
  readonly materialOf: (name: string) => THREE.Material;
  readonly group: THREE.Group;
  readonly fields: ProximityInstances[];
}

/** The kit modules a corridor needs, before anything is loaded. */
export function modulesFor(plan: UndergroundPlan): UndergroundModuleKey[] {
  const keys = new Set<UndergroundModuleKey>(['island-end']);
  for (const station of plan.stations) {
    if (station.kind === 'island') {
      keys.add('island-bay').add('island-stair').add('trackway-single');
    } else {
      keys.add('side-bay').add('trackway-double');
    }
  }
  for (const span of plan.tunnels) {
    if (span.kind === 'circle') {
      keys.add('tunnel-circle').add('portal-circle');
    } else {
      keys.add('tunnel-box');
      if (plan.pair.span(span.fromM, span.toM).some((c) => c.halfM > COLUMN_HALF_M)) {
        keys.add('trackway-double');
      }
    }
  }
  return [...keys];
}

/** Bay frame of the kit: X along the run's track, Y up from the surface, Z to the right. */
export function kitFrame(
  plan: UndergroundPlan,
  place: PlatformPlace,
  chainageM: number,
  widthM: number,
  edgeM: number,
): THREE.Matrix4 {
  const { run, kind } = place;
  const { pair } = plan;
  const track = run.trackId === pair.forwardId ? pair.forward : pair.reverse;
  const p = track.sample(chainageM);
  const out = run.side === 'left' ? 1 : -1;
  // A side bay is measured from its back wall, half a nominal width behind the bay's origin.
  const k = out * (kind === 'side' ? edgeM + widthM - kit.sideWidthM / 2 : edgeM + widthM / 2);
  const x = new THREE.Vector3(p.tx, p.ty, p.tz).normalize();
  const z = new THREE.Vector3(-p.lx, 0, -p.lz);
  if (kind === 'side' && run.side === 'right') {
    x.negate();
    z.negate();
  }
  const y = new THREE.Vector3().crossVectors(z, x).normalize();
  return new THREE.Matrix4()
    .makeBasis(x, y, z)
    .setPosition(p.x + p.lx * k, p.y + PLATFORM_HEIGHT_M, p.z + p.lz * k);
}

export const bayFrameOf = (
  plan: UndergroundPlan,
  place: PlatformPlace,
  bay: PlatformBay,
): THREE.Matrix4 => kitFrame(plan, place, bay.chainageM, bay.widthM, bay.edgeM);

/** How far the outer parts of a bay move on a platform of this width. */
export function bayShiftM(place: PlatformPlace, widthM: number): number {
  return place.kind === 'side' ? widthM - kit.sideWidthM : (widthM - kit.islandWidthM) / 2;
}

interface Piece {
  readonly triangles: number[];
  /** Bounds: x, then y, then z. */
  readonly box: [number, number, number, number, number, number];
}

/** The separate solids a part was merged from. */
function piecesOf(geometry: THREE.BufferGeometry): Piece[] {
  const position = geometry.getAttribute('position');
  const index = geometry.index as THREE.BufferAttribute;
  const parent = new Int32Array(position.count);
  const welded = new Map<string, number>();
  for (let i = 0; i < position.count; i += 1) {
    const key = `${Math.round(position.getX(i) * 2000)},${Math.round(position.getY(i) * 2000)},${Math.round(position.getZ(i) * 2000)}`;
    const first = welded.get(key);
    parent[i] = first ?? i;
    if (first === undefined) {
      welded.set(key, i);
    }
  }
  const root = (i: number): number => {
    let r = i;
    while (parent[r] !== r) {
      parent[r] = parent[parent[r] as number] as number;
      r = parent[r] as number;
    }
    return r;
  };
  for (let t = 0; t < index.count; t += 3) {
    const a = root(index.getX(t));
    parent[root(index.getX(t + 1))] = a;
    parent[root(index.getX(t + 2))] = a;
  }
  const pieces = new Map<number, Piece>();
  for (let t = 0; t < index.count; t += 3) {
    const r = root(index.getX(t));
    let piece = pieces.get(r);
    if (!piece) {
      piece = { triangles: [], box: [1e9, -1e9, 1e9, -1e9, 1e9, -1e9] };
      pieces.set(r, piece);
    }
    for (let k = 0; k < 3; k += 1) {
      const i = index.getX(t + k);
      piece.triangles.push(i);
      [position.getX(i), position.getY(i), position.getZ(i)].forEach((v, axis) => {
        const { box } = piece as Piece;
        box[axis * 2] = Math.min(box[axis * 2] as number, v);
        box[axis * 2 + 1] = Math.max(box[axis * 2 + 1] as number, v);
      });
    }
  }
  return [...pieces.values()];
}

/** Those triangles alone, moved by `-x` along the track. */
function extract(
  source: THREE.BufferGeometry,
  triangles: readonly number[],
  x = 0,
): THREE.BufferGeometry {
  const used = new Map<number, number>();
  const index = triangles.map((i) => {
    const at = used.get(i) ?? used.size;
    used.set(i, at);
    return at;
  });
  const g = new THREE.BufferGeometry();
  for (const [name, attribute] of Object.entries(source.attributes)) {
    const { itemSize } = attribute;
    const out = new Float32Array(used.size * itemSize);
    for (const [from, to] of used) {
      for (let k = 0; k < itemSize; k += 1) {
        out[to * itemSize + k] = attribute.getComponent(from, k);
      }
    }
    if (name === 'position') {
      for (let i = 0; i < out.length; i += 3) {
        out[i] = (out[i] as number) - x;
      }
    }
    g.setAttribute(name, new THREE.BufferAttribute(out, itemSize));
  }
  g.setIndex(index);
  return g;
}

type Side = -1 | 0 | 1;
type PartGeometry = Pick<MergedPart, 'geometry' | 'materialName'>;

/** Splits a part by which way its solids move: -1, 0 or 1 times the shift of the bay. */
function splitByShift(
  part: PartGeometry,
  classify: (centreZ: number) => Side,
): Map<Side, THREE.BufferGeometry> {
  const lists = new Map<Side, number[]>();
  for (const { triangles, box } of piecesOf(part.geometry)) {
    const side = classify((box[4] + box[5]) / 2);
    const list = lists.get(side) ?? [];
    for (const i of triangles) {
      list.push(i);
    }
    lists.set(side, list);
  }
  return new Map([...lists].map(([side, list]) => [side, extract(part.geometry, list)]));
}

interface Repeat {
  readonly geometry: THREE.BufferGeometry;
  readonly materialName: string;
  /** Where along the module the same thing stands. */
  readonly offsets: number[];
}

/**
 * Takes a module of the kit apart into the single brackets, hangers and rail fixings it repeats, so
 * that on a curve each of them stands on the track, and not on a chord twelve metres long.
 */
export function repeatsOf(part: PartGeometry): Repeat[] {
  const groups: Piece[] = [];
  for (const piece of piecesOf(part.geometry).sort((a, b) => a.box[0] - b.box[0])) {
    const last = groups.at(-1);
    if (last && piece.box[0] < last.box[1] + REPEAT_GAP_M) {
      for (const i of piece.triangles) {
        last.triangles.push(i);
      }
      for (let k = 0; k < 6; k += 2) {
        last.box[k] = Math.min(last.box[k] as number, piece.box[k] as number);
        last.box[k + 1] = Math.max(last.box[k + 1] as number, piece.box[k + 1] as number);
      }
    } else {
      groups.push({ triangles: [...piece.triangles], box: [...piece.box] });
    }
  }
  const repeats = new Map<string, Repeat>();
  for (const { triangles, box } of groups) {
    const x = (box[0] + box[1]) / 2;
    const shape = [triangles.length, box[1] - box[0], ...box.slice(2)]
      .map((v) => Math.round(v * 100))
      .join();
    const same = repeats.get(shape);
    if (same) {
      same.offsets.push(x);
    } else {
      repeats.set(shape, {
        geometry: extract(part.geometry, triangles, x),
        materialName: part.materialName,
        offsets: [x],
      });
    }
  }
  return [...repeats.values()];
}

/** Geometry buckets of one stretch, one mesh per material. */
class Sweep {
  readonly #buckets = new Map<
    string,
    { material: string; floor: boolean; buffers: GeometryBuffers }
  >();

  into(material: string, floor = false): GeometryBuffers {
    const key = `${material}|${floor}`;
    let bucket = this.#buckets.get(key);
    if (!bucket) {
      bucket = { material, floor, buffers: new GeometryBuffers() };
      this.#buckets.set(key, bucket);
    }
    return bucket.buffers;
  }

  section(
    section: UndergroundSection,
    cuts: readonly CrossSection[],
    profile: readonly ProfilePoint[],
    placement: ProfilePlacement,
  ): void {
    const out = this.into(
      section.material,
      section.node === 'paving' || section.node === 'edge_band',
    );
    const start = out.vertexCount;
    sweepAcross(cuts, profile, section.closed, placement, out);
    scaleSweptUvs(out, start, section.textureRepeatM);
  }

  wall(
    material: string,
    cut: CrossSection,
    corners: readonly (readonly [number, number])[],
    seenFrom: 'behind' | 'ahead',
  ): void {
    const out = this.into(material);
    const start = out.vertexCount;
    wallAcross(cut, corners, seenFrom, out);
    const repeat = kit.sections.find((s) => s.material === material)?.textureRepeatM ?? null;
    scaleSweptUvs(out, start, repeat);
  }

  build(name: string, ctx: StructureContext): void {
    for (const { material, floor, buffers } of this.#buckets.values()) {
      if (buffers.vertexCount === 0) {
        continue;
      }
      const geometry = ctx.registry.trackGeometry(buffers.toGeometry());
      const mesh = new THREE.Mesh(geometry, ctx.materialOf(material));
      mesh.name = `${name}-${material}`;
      mesh.receiveShadow = true;
      if (floor) {
        const count = geometry.getAttribute('position').count;
        geometry.setAttribute(
          'aFacade',
          new THREE.BufferAttribute(new Float32Array(count).fill(MIRROR_CLASS.satinFloor), 1),
        );
        mesh.layers.enable(MIRROR_LAYER);
      }
      ctx.group.add(mesh);
    }
  }
}

/** Scales raw metre UVs `[acrossM, alongM]` by `1 / textureRepeatM` in place. */
export function scaleSweptUvs(
  buffers: GeometryBuffers,
  startVertex: number,
  textureRepeatM: readonly number[] | null,
): void {
  const [across = 0, along = 0] = textureRepeatM ?? [];
  if (!(across > 0) || !(along > 0)) {
    return;
  }
  for (let v = startVertex; v < buffers.vertexCount; v += 1) {
    buffers.uvs[v * 2] = (buffers.uvs[v * 2] as number) / across;
    buffers.uvs[v * 2 + 1] = (buffers.uvs[v * 2 + 1] as number) / along;
  }
}

const sectionsOf = (key: UndergroundModuleKey): readonly UndergroundSection[] =>
  kit.sections.filter((s) => s.modules.includes(key));

const rect = (u0: number, u1: number, v0: number, v1: number) =>
  [
    [u0, v0],
    [u1, v0],
    [u1, v1],
    [u0, v1],
  ] as const;

/** Builds floors, ceilings, walls, tunnels and everything the kit sets out along them. */
export function buildUndergroundStructure(ctx: StructureContext): void {
  const { plan } = ctx;
  for (const station of plan.stations) {
    for (const place of station.platforms) {
      sweepPlatform(ctx, place);
    }
    sweepTrackways(ctx, station);
  }
  for (const span of plan.tunnels) {
    sweepTunnel(ctx, span);
  }
  closeEnds(ctx);
  placeTrackDetails(ctx);
  placeBays(ctx);
}

function median(values: readonly number[]): number {
  return [...values].sort((a, b) => a - b)[values.length >> 1] ?? 0;
}

function sweepPlatform(ctx: StructureContext, place: PlatformPlace): void {
  const { pair } = ctx.plan;
  const { run, kind } = place;
  const island = kind === 'island';
  const sweep = new Sweep();
  const sections = sectionsOf(island ? 'island-bay' : 'side-bay');
  const width = median(run.bays.map((b) => b.widthM));
  const nominal = island ? kit.islandWidthM : kit.sideWidthM;
  const extent = (cut: CrossSection) => platformExtent(pair, place, cut);
  const { towardsFar } = extent(pair.at(place.fromM));
  const otherId = run.trackId === pair.forwardId ? pair.reverseId : pair.forwardId;
  const ends = island ? STEPS_M : SIDE_END_WALL_M;
  const floor = pair.span(place.fromM + ends, place.toM - ends);
  const full = pair.span(place.fromM, place.toM);

  const own: ProfilePlacement = {
    originU: (c) => pair.trackU(run.trackId, c),
    direction: towardsFar,
    shiftM: (c) => edgeShift(Math.abs(extent(c).nearU - pair.trackU(run.trackId, c))),
  };
  const across: ProfilePlacement = {
    originU: (c) => pair.trackU(otherId, c),
    direction: -towardsFar as 1 | -1,
    shiftM: (c) => edgeShift(Math.abs(extent(c).farU - pair.trackU(otherId, c))),
  };
  const body = (direction: 1 | -1): ProfilePlacement =>
    island
      ? {
          originU: (c) => (extent(c).nearU + extent(c).farU) / 2,
          direction,
          shiftM: (c) => (Math.abs(extent(c).farU - extent(c).nearU) - nominal) / 2,
          baseV: PLATFORM_HEIGHT_M,
        }
      : {
          originU: (c) => extent(c).farU,
          direction: -towardsFar as 1 | -1,
          shiftM: (c) => Math.abs(extent(c).farU - extent(c).nearU) - nominal,
          baseV: PLATFORM_HEIGHT_M,
        };

  const opening = island ? stairOpening(ctx.plan, place) : null;
  const pieces = opening
    ? [
        pair.span(place.fromM, opening.fromM),
        pair.span(opening.toM, Math.max(opening.toM + 0.1, place.toM)),
      ]
    : [full];
  const stairCeiling = kit.sections.find((s) => s.id === 'ceiling-stair');

  for (const section of sections) {
    if (section.frame === 'track') {
      const profile = trackProfile(section, 1);
      sweep.section(section, floor, profile, own);
      if (island) {
        sweep.section(section, floor, profile, across);
      }
      continue;
    }
    const profile = platformProfile(section, width - nominal);
    const isFloor = section.node === 'paving';
    const parted = section.id === 'ceiling-inner' || section.id === 'ceiling-vault';
    for (const direction of section.bothSides ? ([1, -1] as const) : ([1] as const)) {
      for (const cuts of isFloor ? [floor] : parted ? pieces : [full]) {
        sweep.section(section, cuts, profile, body(direction));
      }
    }
  }
  if (opening && stairCeiling) {
    const cuts = pair.span(opening.fromM, opening.toM);
    const profile = platformProfile(stairCeiling, width - nominal);
    for (const direction of [1, -1] as const) {
      sweep.section(stairCeiling, cuts, profile, body(direction));
    }
  }
  sweep.build('senk-ug-sweep', ctx);
}

/** Where the ceiling is cut for the stairs, in forward chainage. */
function stairOpening(
  plan: UndergroundPlan,
  place: PlatformPlace,
): { fromM: number; toM: number } | null {
  const { pair } = plan;
  const bay = place.run.bays[place.run.stairBay];
  const hole = kit.openings['island-stair'].ceiling;
  if (!bay || !hole) {
    return null;
  }
  const at = pair.forwardM(place.run.trackId, bay.chainageM);
  const [a, b] =
    place.run.trackId === pair.forwardId
      ? [at + hole.fromX, at + hole.toX]
      : [at - hole.toX, at - hole.fromX];
  return { fromM: Math.max(place.fromM, a), toM: Math.min(place.toM, b) };
}

function sweepTrackways(ctx: StructureContext, station: StationSpan): void {
  const { pair } = ctx.plan;
  const sweep = new Sweep();
  const cuts = pair.span(station.fromM, station.toM);
  if (station.kind === 'side') {
    for (const section of sectionsOf('trackway-double')) {
      // The bed and the soffit run on a little under the platform and its ceiling.
      const profile = boxProfile(section).map((p) =>
        Math.abs(p.u) > 3.7 ? { ...p, u: p.u + Math.sign(p.u) * 0.15 } : p,
      );
      sweep.section(section, cuts, profile, boxPlacement(1));
    }
  } else {
    const place = station.platforms[0] as PlatformPlace;
    for (const trackId of [pair.forwardId, pair.reverseId]) {
      const inwards = pair.trackU(trackId, cuts[0] as CrossSection) > 0 ? -1 : 1;
      for (const section of sectionsOf('trackway-single')) {
        sweep.section(section, cuts, trackProfile(section, 1.5), {
          originU: (c) => pair.trackU(trackId, c),
          direction: inwards,
          shiftM: (c) => {
            const { nearU, farU } = platformExtent(pair, place, c);
            const edge = trackId === place.run.trackId ? nearU : farU;
            return edgeShift(Math.abs(edge - pair.trackU(trackId, c)));
          },
        });
      }
    }
  }
  sweep.build('senk-ug-track', ctx);
}

const boxPlacement = (direction: 1 | -1): ProfilePlacement => ({
  originU: () => 0,
  direction,
  shiftM: (c) => c.halfM - BOX_HALF_M,
});

function sweepTunnel(ctx: StructureContext, span: TunnelSpan): void {
  const { pair } = ctx.plan;
  const sections = sectionsOf(span.kind === 'box' ? 'tunnel-box' : 'tunnel-circle');
  const n = Math.max(1, Math.round((span.toM - span.fromM) / PIECE_M));
  for (let i = 0; i < n; i += 1) {
    const length = (span.toM - span.fromM) / n;
    const cuts = pair.span(span.fromM + i * length, span.fromM + (i + 1) * length);
    const sweep = new Sweep();
    for (const section of sections) {
      if (span.kind === 'box') {
        const profile = boxProfile(section);
        for (const direction of section.bothSides ? ([1, -1] as const) : ([1] as const)) {
          sweep.section(section, cuts, profile, boxPlacement(direction));
        }
        continue;
      }
      const profile = trackProfile(section, null);
      for (const trackId of [pair.forwardId, pair.reverseId]) {
        sweep.section(section, cuts, profile, {
          originU: (c) => pair.trackU(trackId, c),
          direction: pair.trackU(trackId, cuts[0] as CrossSection) > 0 ? -1 : 1,
        });
      }
    }
    sweep.build('senk-ug-tunnel', ctx);
  }
}

/** Everything that stands across the tunnel: ends of platforms, steps in the ceiling, portals. */
function closeEnds(ctx: StructureContext): void {
  const { plan } = ctx;
  const { pair } = plan;
  const sweep = new Sweep();
  const portals: { readonly cut: CrossSection; readonly tunnelAhead: boolean }[] = [];
  const concrete = 'mat_ug_concrete';

  for (const station of plan.stations) {
    for (const atEnd of [false, true]) {
      const endM = atEnd ? station.toM : station.fromM;
      const cut = pair.at(endM);
      const inside = atEnd ? 'behind' : 'ahead';
      const outside = atEnd ? 'ahead' : 'behind';
      const inwards = atEnd ? -1 : 1;
      const next = plan.tunnels.find((t) => Math.abs((atEnd ? t.fromM : t.toM) - endM) < 1);
      const w = cut.halfM + WALL_M;
      if (!next) {
        sweep.wall(concrete, cut, rect(-w - 8, w + 8, BED_V, STATION_CEILING_V), inside);
      } else if (next.kind === 'box') {
        sweep.wall(concrete, cut, rect(-w, w, BOX_CEILING_V, STATION_CEILING_V), inside);
        for (const s of [-1, 1]) {
          const c = BOX_CEILING_V - BOX_CHAMFER_V;
          sweep.wall(
            concrete,
            cut,
            [
              [s * w, BOX_CHAMFER_V],
              [s * w, BOX_CEILING_V],
              [s * (w - c), BOX_CEILING_V],
            ],
            inside,
          );
        }
      } else {
        portals.push({ cut, tunnelAhead: atEnd });
      }
      for (const place of station.platforms) {
        if (place.kind === 'side') {
          const face = pair.at(endM + inwards * SIDE_END_WALL_M);
          const a = platformExtent(pair, place, face);
          const b = platformExtent(pair, place, cut);
          const tile = 'mat_ug_wall_panel';
          sweep.wall(tile, face, rect(a.nearU, a.farU, BED_V, STATION_CEILING_V), inside);
          sweep.wall(concrete, cut, rect(b.nearU, b.farU, BED_V, STATION_CEILING_V), outside);
          reveal(sweep, concrete, face, a.nearU, cut, b.nearU, -a.towardsFar as 1 | -1);
          continue;
        }
        // The kit's end wall is 7.2 m wide; a wider platform needs a pier on either side of it.
        const face = pair.at(endM + inwards * (STEPS_M + 0.05));
        const a = platformExtent(pair, place, face);
        const b = platformExtent(pair, place, cut);
        for (const edge of ['nearU', 'farU'] as const) {
          const wide = Math.abs(a.farU - a.nearU) - kit.islandWidthM;
          if (wide <= 0.02) {
            continue;
          }
          const sign = Math.sign(a[edge] - (a.nearU + a.farU) / 2);
          const ring = (u: number) => rect(u - (sign * wide) / 2, u, BED_V, STATION_CEILING_V);
          sweep.wall(concrete, face, ring(a[edge]), inside);
          sweep.wall(concrete, cut, ring(b[edge]), outside);
          reveal(sweep, concrete, face, a[edge], cut, b[edge], sign as 1 | -1);
        }
      }
    }
  }

  plan.tunnels.forEach((span, i) => {
    const before = plan.tunnels[i - 1];
    if (before && Math.abs(before.toM - span.fromM) < 1e-3 && before.kind !== span.kind) {
      portals.push({ cut: pair.at(span.fromM), tunnelAhead: span.kind === 'circle' });
    }
    // Dark ends of the modelled line.
    for (const [m, inside] of [
      [pair.fromM, 'ahead'],
      [pair.toM, 'behind'],
    ] as const) {
      if (Math.abs((inside === 'ahead' ? span.fromM : span.toM) - m) < 0.5) {
        const cut = pair.at(m);
        const w = cut.halfM + (span.kind === 'box' ? WALL_M : 3.1);
        sweep.wall(concrete, cut, rect(-w, w, BED_V, 5), inside);
      }
    }
  });
  for (const { cut, tunnelAhead } of portals) {
    const gap = cut.halfM - PORTAL_REACH_M;
    if (gap > 0.01) {
      sweep.wall(
        concrete,
        cut,
        rect(-gap, gap, BED_V, STATION_CEILING_V),
        tunnelAhead ? 'behind' : 'ahead',
      );
    }
  }
  sweep.build('senk-ug-end', ctx);
  placePortals(ctx, portals);
}

/** The narrow face of a wall between its two sides, looking along `towards` in u. */
function reveal(
  sweep: Sweep,
  material: string,
  a: CrossSection,
  ua: number,
  b: CrossSection,
  ub: number,
  towards: 1 | -1,
): void {
  const [first, uFirst, second, uSecond] = a.sM < b.sM ? [a, ua, b, ub] : [b, ub, a, ua];
  const points: ProfilePoint[] = [
    { u: 0, v: BED_V, w: 0 },
    { u: 0, v: STATION_CEILING_V, w: 0 },
  ];
  // An edge going up has its outward normal on the left, at -u.
  sweepAcross(
    [first, second],
    towards === -1 ? points : [...points].reverse(),
    false,
    { originU: (c) => (c === first ? uFirst : uSecond), direction: 1 },
    sweep.into(material),
  );
}

function placePortals(
  ctx: StructureContext,
  portals: readonly { readonly cut: CrossSection; readonly tunnelAhead: boolean }[],
): void {
  const root = ctx.modules.get('portal-circle');
  if (!root || portals.length === 0) {
    return;
  }
  const { pair } = ctx.plan;
  // Kit: the tube begins at +X, the wall reaches further towards the platform at +Z.
  const sets = { plain: [] as THREE.Matrix4[], mirrored: [] as THREE.Matrix4[] };
  for (const { cut, tunnelAhead } of portals) {
    for (const trackId of [pair.forwardId, pair.reverseId]) {
      const u = pair.trackU(trackId, cut);
      const inwards = u > 0 ? -1 : 1;
      const m = trackFrame(ctx.plan, cut, u, !tunnelAhead);
      sets[(inwards === 1) === tunnelAhead ? 'plain' : 'mirrored'].push(m);
    }
  }
  for (const [name, matrices] of Object.entries(sets)) {
    const holder = new THREE.Group();
    const parent = root.parent;
    holder.add(root);
    root.scale.z = name === 'mirrored' ? -1 : 1;
    const parts = mergeByMaterial(holder);
    root.scale.z = 1;
    root.removeFromParent();
    parent?.add(root);
    addField(ctx, `senk-ug-portals-${name}`, parts, matrices, STRUCTURE_M);
  }
}

/** Track-centred frame at rail top; `turned` faces against forward travel. */
export function trackFrame(
  plan: UndergroundPlan,
  cut: CrossSection,
  u: number,
  turned: boolean,
): THREE.Matrix4 {
  const { pair } = plan;
  const onForward = u * pair.trackU(pair.forwardId, cut) >= 0;
  // Where the tracks part each runs its own way, and what belongs to it follows it.
  const p = onForward ? pair.forward.sample(cut.sM) : pair.reverse.sample(cut.reverseM);
  const s = (turned ? -1 : 1) * (p.hx * cut.rz - p.hz * cut.rx > 0 ? 1 : -1);
  const x = new THREE.Vector3(p.tx * s, p.ty * s, p.tz * s).normalize();
  const z = new THREE.Vector3(-p.lx * s, 0, -p.lz * s);
  const y = new THREE.Vector3().crossVectors(z, x).normalize();
  return new THREE.Matrix4()
    .makeBasis(x, y, z)
    .setPosition(cut.x + cut.rx * u, cut.y, cut.z + cut.rz * u);
}

function addField(
  ctx: StructureContext,
  name: string,
  parts: readonly Pick<MergedPart, 'geometry' | 'materialName'>[],
  matrices: readonly THREE.Matrix4[],
  maxDistanceM: number,
): void {
  if (parts.length === 0 || matrices.length === 0) {
    for (const p of parts) {
      p.geometry.dispose();
    }
    return;
  }
  const field = new ProximityInstances(
    name,
    parts.map((p) => ({
      geometry: ctx.registry.trackGeometry(p.geometry),
      material: ctx.materialOf(p.materialName),
      maxDistanceM,
      ...(maxDistanceM <= DETAIL_M ? { layer: DETAIL_LAYER } : {}),
    })),
    ctx.registry,
    maxDistanceM <= DETAIL_M ? 10 : 24,
  );
  field.set('all', matrices);
  ctx.fields.push(field);
  ctx.group.add(field.group);
}

/** Merges chosen nodes of a module, dropping its swept runs and everything else. */
function partsOf(root: THREE.Object3D, names: readonly string[]): MergedPart[] {
  const wanted = new Set(names);
  const within = (n: THREE.Object3D): boolean => {
    for (let p: THREE.Object3D | null = n; p; p = p.parent) {
      if (wanted.has(p.name)) {
        return true;
      }
    }
    return false;
  };
  const holds = (n: THREE.Object3D): boolean => {
    let found = false;
    n.traverse((c) => {
      found ||= wanted.has(c.name);
    });
    return found;
  };
  return mergeByMaterial(root, { include: (n) => n === root || within(n) || holds(n) });
}

/** Evenly spread stations of a repeating module, `pitch` metres apart or a little closer. */
function along(fromM: number, toM: number, pitchM: number): number[] {
  const n = Math.max(1, Math.round((toM - fromM) / pitchM));
  return Array.from({ length: n }, (_, i) => fromM + ((i + 0.5) * (toM - fromM)) / n);
}

/** Lamps, cable brackets, rail fixings, overhead rail hangers and columns between the tracks. */
function placeTrackDetails(ctx: StructureContext): void {
  const { plan, modules } = ctx;
  const { pair } = plan;
  const spots = new Map<UndergroundModuleKey, { readonly atM: number; readonly scale: number }[]>();
  const add = (key: UndergroundModuleKey, fromM: number, toM: number) => {
    const list = spots.get(key) ?? [];
    const at = along(fromM, toM, BAY_PITCH_M);
    const scale = (toM - fromM) / at.length / BAY_PITCH_M;
    list.push(...at.map((atM) => ({ atM, scale })));
    spots.set(key, list);
  };
  for (const s of plan.stations) {
    add(s.kind === 'island' ? 'trackway-single' : 'trackway-double', s.fromM, s.toM);
  }
  for (const t of plan.tunnels) {
    add(t.kind === 'box' ? 'tunnel-box' : 'tunnel-circle', t.fromM, t.toM);
  }
  const columns: THREE.Matrix4[] = [];
  for (const [key, modulesAt] of spots) {
    const root = modules.get(key);
    if (!root) {
      continue;
    }
    // Every frame looks along the line, so both halves of a double-track module keep their side.
    const double = key === 'tunnel-box' || key === 'trackway-double';
    const place = (parts: readonly Repeat[], side: -1 | 1, maxM: number) => {
      for (const { geometry, materialName, offsets } of parts) {
        const matrices = modulesAt.flatMap(({ atM, scale }) =>
          offsets.map((x) => {
            // A single-track module faces its platform or walkway, which lies between the tracks.
            const turned = !double && side > 0;
            const cut = pair.at(atM + (turned ? -x : x) * scale);
            const frame = trackFrame(plan, cut, side * cut.halfM, turned);
            return double
              ? frame.multiply(new THREE.Matrix4().makeTranslation(0, 0, -side * BOX_HALF_M))
              : frame;
          }),
        );
        addField(ctx, `senk-ug-${key}`, [{ geometry, materialName }], matrices, maxM);
      }
    };
    const placed = kit.modules[key].placedNodes.filter((n) => !n.startsWith('centre_'));
    for (const node of placed) {
      const maxM = node === 'wall_lamps' ? STRUCTURE_M : DETAIL_M;
      for (const part of partsOf(root, [node])) {
        if (!double) {
          const repeats = repeatsOf(part);
          place(repeats, -1, maxM);
          place(repeats, 1, maxM);
          continue;
        }
        for (const [side, geometry] of splitByShift(part, (z) => (z < 0 ? -1 : 1))) {
          place(repeatsOf({ geometry, materialName: part.materialName }), side as -1 | 1, maxM);
        }
      }
    }
    if (double) {
      columns.push(
        ...modulesAt
          .map(({ atM }) => pair.at(atM))
          .filter((c) => key === 'trackway-double' || c.halfM > COLUMN_HALF_M)
          .map((c) => trackFrame(plan, c, 0, false)),
      );
    }
  }
  const double = modules.get('trackway-double');
  if (double) {
    addField(
      ctx,
      'senk-ug-centre-columns',
      partsOf(double, ['centre_columns', 'centre_beam']),
      columns,
      STRUCTURE_M,
    );
  }
}

function placeBays(ctx: StructureContext): void {
  const { plan, modules } = ctx;
  const places = plan.stations.flatMap((s) => s.platforms);
  const shiftIsland = (z: number): Side => (Math.abs(z) < 2 ? 0 : z < 0 ? -1 : 1);
  const shiftSide = (z: number): Side => (z + kit.sideWidthM / 2 < 1.5 ? 0 : 1);
  const bays = (
    key: UndergroundModuleKey,
    kind: PlatformPlace['kind'],
    nodes: readonly string[],
    pick: (run: PlatformRun, i: number) => boolean,
    fit: 'shift' | 'stretch' | 'squeeze' = 'shift',
  ) => {
    const root = modules.get(key);
    const at = places
      .filter((p) => p.kind === kind)
      .flatMap((place) =>
        place.run.bays.flatMap((bay, i) => {
          if (!pick(place.run, i)) {
            return [];
          }
          const m = bayFrameOf(plan, place, bay);
          // End pieces are drawn for the far end of travel.
          if (key === 'island-end' && i === 0) {
            m.multiply(new THREE.Matrix4().makeRotationY(Math.PI));
          }
          return [{ m, place, bay }];
        }),
      );
    if (!root || at.length === 0 || nodes.length === 0) {
      return;
    }
    if (fit !== 'shift') {
      const parts = partsOf(root, nodes);
      const nominal = kit.islandWidthM;
      addField(
        ctx,
        `senk-ug-${key}-${fit}`,
        parts,
        at.map(({ m, place, bay }) => {
          const k = bay.widthM / nominal;
          // From a side bay's origin the middle of the platform is half its extra width away.
          const z = place.kind === 'side' ? bayShiftM(place, bay.widthM) / 2 : 0;
          return m
            .clone()
            .multiply(
              new THREE.Matrix4()
                .makeTranslation(0, 0, z)
                .scale(new THREE.Vector3(1, 1, fit === 'squeeze' ? Math.min(1, k) : k)),
            );
        }),
        STRUCTURE_M,
      );
      return;
    }
    for (const maxM of [STRUCTURE_M, STUDS_M]) {
      const own = nodes.filter((n) => (FINE.has(n) ? STUDS_M : STRUCTURE_M) === maxM);
      const split = new Map<Side, PartGeometry[]>();
      for (const p of own.length > 0 ? partsOf(root, own) : []) {
        for (const [w, geometry] of splitByShift(p, kind === 'island' ? shiftIsland : shiftSide)) {
          split.set(w, [...(split.get(w) ?? []), { geometry, materialName: p.materialName }]);
        }
      }
      for (const [w, list] of split) {
        addField(
          ctx,
          `senk-ug-${key}${w === 0 ? '' : w < 0 ? '-left' : '-right'}`,
          list,
          at.map(({ m, place, bay }) =>
            m
              .clone()
              .multiply(
                new THREE.Matrix4().makeTranslation(0, 0, w * bayShiftM(place, bay.widthM)),
              ),
          ),
          maxM,
        );
      }
    }
  };

  const isEnd = (run: PlatformRun, i: number) => i === 0 || i === run.bays.length - 1;
  bays(
    'island-bay',
    'island',
    kit.modules['island-bay'].placedNodes,
    (run, i) => i !== run.stairBay && !isEnd(run, i),
  );
  bays(
    'island-stair',
    'island',
    kit.modules['island-stair'].placedNodes,
    (r, i) => i === r.stairBay,
  );
  bays('side-bay', 'side', kit.modules['side-bay'].placedNodes, () => true);
  const whole = ['end_wall', 'service_steps'];
  const fence = ['end_fence', 'end_gate'];
  bays(
    'island-end',
    'island',
    kit.modules['island-end'].placedNodes.filter((n) => !whole.includes(n) && !fence.includes(n)),
    (run, i) => i !== run.stairBay && isEnd(run, i),
  );
  bays('island-end', 'island', whole, isEnd, 'squeeze');
  bays('island-end', 'island', fence, isEnd, 'stretch');
  bays('island-end', 'side', fence, isEnd, 'stretch');
}

/** Places platform columns, in one row or two, keeping them clear of the stairs. */
export function placeColumns(
  ctx: StructureContext,
  root: THREE.Object3D,
  rowsOf: (place: PlatformPlace) => 1 | 2 | undefined,
): void {
  const footprint = kit.openings['island-stair'].footprint;
  const matrices: THREE.Matrix4[] = [];
  for (const station of ctx.plan.stations) {
    for (const place of station.platforms) {
      if (place.kind !== 'island') {
        continue;
      }
      const { run } = place;
      run.bays.forEach((bay, i) => {
        if (i === 0 || i === run.bays.length - 1) {
          return;
        }
        const rows = rowsOf(place) ?? (bay.widthM >= TWO_ROWS_M ? 2 : 1);
        const base = bayFrameOf(ctx.plan, place, bay);
        for (const x of [-3, 3]) {
          for (const z of rows === 2 ? [-bay.widthM / 4, bay.widthM / 4] : [0]) {
            const clear = 0.35;
            const inStairs =
              i === run.stairBay &&
              footprint !== null &&
              x > footprint.fromX - clear &&
              x < footprint.toX + clear &&
              Math.abs(z) < footprint.halfWidthM + clear;
            if (!inStairs) {
              matrices.push(base.clone().multiply(new THREE.Matrix4().makeTranslation(x, 0, z)));
            }
          }
        }
      });
    }
  }
  addField(ctx, 'senk-ug-columns', mergeByMaterial(root), matrices, 260);
}
