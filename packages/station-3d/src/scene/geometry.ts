import type {
  FareZone,
  PlanPoint,
  PlanRect,
  PlatformSide,
  StationHubDataset,
  StationPlace,
} from '@senkiro/contracts';
import { type Matrix4, Vector3 } from 'three';
import type { StationSelectionId } from '../plan2d/StationPlan2D.tsx';
import { deckWalls, footprintBounds, linkPorts, openingsFor } from '../planGeometry.ts';
import type { StationPalette } from '../theme.ts';
import { displayScale, displayY } from './camera.ts';
import { Finish } from './materials.ts';
import { barMatrix, boxMatrix, type Point3, stairTurn } from './shape.ts';

export type SceneLayer = 'architecture' | 'ghost' | 'glass' | 'contact';
type Tone = keyof StationPalette;

export interface StationInstance {
  owner: StationSelectionId;
  tone: Tone;
  matrix: Matrix4;
  layer: SceneLayer;
  finish: (typeof Finish)[keyof typeof Finish];
  fareZone?: FareZone;
  role?: 'deck' | 'wall';
}

function finishFor(tone: Tone, layer: SceneLayer): StationInstance['finish'] {
  if (layer === 'glass') {
    return Finish.glass;
  }
  if (tone === 'tactile') {
    return Finish.tactile;
  }
  if (tone === 'trackBed' || tone === 'roadway') {
    return Finish.ballast;
  }
  if (tone === 'unpaid' || tone === 'paid') {
    return Finish.tile;
  }
  if (tone === 'platform' || tone === 'wall' || tone === 'stairs' || tone === 'column') {
    return Finish.concrete;
  }
  return Finish.metal;
}

const DECK = 0.38;
const EDGE = 0.85;

function platformEdge(rect: PlanRect, side: PlatformSide, y: number, offset = 0): [Point3, Point3] {
  if (side === 'x-' || side === 'x+') {
    const x = side === 'x-' ? rect.x0 - offset : rect.x1 + offset;
    return [
      [x, y, rect.z0],
      [x, y, rect.z1],
    ];
  }
  const z = side === 'z-' ? rect.z0 - offset : rect.z1 + offset;
  return [
    [rect.x0, y, z],
    [rect.x1, y, z],
  ];
}

function areaTone(place: StationPlace): Tone {
  if (place.kind === 'entrance' || place.kind === 'landing') {
    return place.kind === 'entrance' ? 'entrance' : 'vertical';
  }
  if (place.fareZone === 'roadway' || place.fareZone === 'unpaid') {
    return place.fareZone;
  }
  return place.kind === 'platform' ? 'platform' : 'paid';
}

function gateAcross(a: StationPlace, b: StationPlace): [number, number] {
  const from = footprintBounds(a.footprint);
  const to = footprintBounds(b.footprint);
  if (from && to) {
    if (from.z1 <= to.z0 || to.z1 <= from.z0) {
      return [1, 0];
    }
    if (from.x1 <= to.x0 || to.x1 <= from.x0) {
      return [0, 1];
    }
  }
  return Math.abs(a.anchor.x - b.anchor.x) >= Math.abs(a.anchor.z - b.anchor.z) ? [0, 1] : [1, 0];
}

/** Walls, gate lane counts and device dimensions are schematic architectural rules. */
export function buildStationInstances(
  dataset: StationHubDataset,
  active: number | null,
  exploded: boolean,
) {
  const instances: StationInstance[] = [];
  const anchors = new Map<StationSelectionId, Vector3>();
  const levels = new Map(dataset.levels.map((level) => [level.id, level]));
  const places = new Map(dataset.places.map((place) => [place.id, place]));
  const visible = (place: StationPlace) =>
    active === null || levels.get(place.levelId)?.ordinal === active;
  const scale = displayScale(dataset);
  const y = (place: StationPlace) =>
    displayY(levels.get(place.levelId), dataset, exploded && active === null, scale);
  const onDeck = (p: PlanPoint, place: StationPlace): Point3 => [p.x, y(place), p.z];

  const box = (
    owner: StationSelectionId,
    tone: Tone,
    at: Point3,
    size: Point3,
    layer: SceneLayer = 'architecture',
    yaw = 0,
  ) =>
    instances.push({
      owner,
      tone,
      matrix: boxMatrix(at, size, yaw),
      layer,
      finish: finishFor(tone, layer),
    });
  const bar = (
    owner: StationSelectionId,
    tone: Tone,
    a: Point3,
    b: Point3,
    width: number,
    depth: number,
    layer: SceneLayer = 'architecture',
  ) => {
    const matrix = barMatrix(a, b, width, depth);
    if (matrix) {
      instances.push({ owner, tone, matrix, layer, finish: finishFor(tone, layer) });
    }
  };

  for (const place of dataset.places) {
    const height = y(place);
    anchors.set(place.id, new Vector3(place.anchor.x, height, place.anchor.z));
    if (place.kind === 'landing' || place.kind === 'entrance') {
      if (visible(place)) {
        box(
          place.id,
          areaTone(place),
          [place.anchor.x, height + 0.08, place.anchor.z],
          [0.5, 0.16, 0.5],
        );
      }
      continue;
    }
    for (const r of place.footprint) {
      const layer = visible(place) ? 'architecture' : 'ghost';
      instances.push({
        owner: place.id,
        tone: layer === 'ghost' ? 'ghost' : areaTone(place),
        layer,
        role: 'deck',
        finish: finishFor(areaTone(place), layer),
        fareZone: place.fareZone,
        matrix: boxMatrix(
          [(r.x0 + r.x1) / 2, height - DECK / 2, (r.z0 + r.z1) / 2],
          [r.x1 - r.x0, DECK, r.z1 - r.z0],
        ),
      });
    }
    if (!visible(place)) {
      continue;
    }
    if (place.kind !== 'platform' && place.fareZone !== 'roadway') {
      const walls = deckWalls(place.footprint, openingsFor(place, dataset.links, places));
      for (const wall of walls) {
        const middle = (wall.from + wall.to) / 2;
        const length = wall.to - wall.from;
        const center: Point3 =
          wall.axis === 'x'
            ? [middle, height + EDGE / 2, wall.fixed]
            : [wall.fixed, height + EDGE / 2, middle];
        const size: Point3 = wall.axis === 'x' ? [length, EDGE, 0.13] : [0.13, EDGE, length];
        instances.push({
          owner: place.id,
          tone: 'wall',
          layer: 'architecture',
          finish: Finish.concrete,
          matrix: boxMatrix(center, size),
          role: 'wall',
        });
        if (place.fareZone.startsWith('paid:')) {
          const base: Point3 = [center[0], height + 0.1, center[2]];
          const trim: Point3 = [size[0] + 0.04, 0.2, size[2] + 0.04];
          instances.push({
            owner: place.id,
            tone: 'paid',
            layer: 'architecture',
            finish: Finish.tile,
            matrix: boxMatrix(base, trim),
            fareZone: place.fareZone,
          });
        }
      }
    }
    const extent = footprintBounds(place.footprint);
    if (place.kind !== 'platform' || !extent) {
      continue;
    }
    for (const track of place.tracks ?? []) {
      if (!track.side) {
        continue;
      }
      bar(
        place.id,
        'trackBed',
        ...platformEdge(extent, track.side, height - 0.36, 0.72),
        1.05,
        0.14,
      );
      for (const offset of [0.42, 1.03]) {
        bar(
          place.id,
          'track',
          ...platformEdge(extent, track.side, height - 0.24, offset),
          0.13,
          0.13,
        );
      }
      bar(
        place.id,
        'concreteEdge',
        ...platformEdge(extent, track.side, height + 0.02, -0.12),
        0.22,
        0.045,
      );
      bar(
        place.id,
        'tactile',
        ...platformEdge(extent, track.side, height + 0.032, -0.35),
        0.14,
        0.048,
      );
      if (track.platformDoors?.status === 'installed') {
        const [start, end] = platformEdge(extent, track.side, height + 0.4, -0.15);
        const length = Math.hypot(end[0] - start[0], end[2] - start[2]);
        const count = Math.max(1, Math.min(35, Math.floor(length / 2.1)));
        const point = (t: number): Point3 => [
          start[0] + (end[0] - start[0]) * t,
          start[1],
          start[2] + (end[2] - start[2]) * t,
        ];
        for (let j = 0; j < count; j += 1) {
          bar(
            place.id,
            'platformDoor',
            point((j + 0.14) / count),
            point((j + 0.86) / count),
            0.12,
            0.76,
          );
        }
      }
    }
    if (place.terminus) {
      bar(
        place.id,
        'bufferStop',
        ...platformEdge(extent, place.terminus.end, height + 0.21, -0.12),
        0.18,
        0.42,
      );
    }
  }

  for (const link of dataset.links) {
    const a = places.get(link.fromPlaceId);
    const b = places.get(link.toPlaceId);
    if (!a || !b || (!visible(a) && !visible(b))) {
      continue;
    }
    const [entry, exit] = linkPorts(link, a, b);
    const start = onDeck(entry, a);
    const end = onDeck(exit, b);
    const both = visible(a) && visible(b);
    const levelPoint = visible(a) ? start : end;
    const center: Point3 = both
      ? [(start[0] + end[0]) / 2, (start[1] + end[1]) / 2, (start[2] + end[2]) / 2]
      : levelPoint;
    anchors.set(link.id, new Vector3(...center));
    if (link.kind === 'passage') {
      continue;
    }
    if (link.kind === 'gate') {
      const [wx, wz] = gateAcross(a, b);
      const yaw = wx ? 0 : Math.PI / 2;
      const signal = link.gateKind === 'transfer' ? 'transferGate' : 'gate';
      const [x, height, z] = center;
      box(link.id, 'contact', [x, height + 0.012, z], [4.2, 0.013, 2.6], 'contact', yaw);
      for (let lane = -2; lane <= 2; lane += 1) {
        box(
          link.id,
          'gateCase',
          [x + wx * lane * 0.72, height + 0.41, z + wz * lane * 0.72],
          [0.24, 0.82, 0.86],
          'architecture',
          yaw,
        );
        box(
          link.id,
          'concreteEdge',
          [x + wx * lane * 0.72, height + 0.83, z + wz * lane * 0.72],
          [0.22, 0.045, 0.64],
          'architecture',
          yaw,
        );
        if (lane < 2) {
          box(
            link.id,
            signal,
            [x + wx * (lane + 0.5) * 0.72, height + 0.5, z + wz * (lane + 0.5) * 0.72],
            [0.42, 0.16, 0.08],
            'architecture',
            yaw,
          );
        }
      }
      continue;
    }
    const stops = both ? [start, end] : [levelPoint];
    for (const [x, height, z] of stops) {
      box(link.id, 'contact', [x, height + 0.012, z], [2.9, 0.014, 2.6], 'contact');
      if (link.kind === 'elevator') {
        for (const dx of [-0.53, 0.53]) {
          box(link.id, 'gateCase', [x + dx, height + 0.66, z], [0.11, 1.32, 0.16]);
        }
        box(link.id, 'vertical', [x, height + 1.3, z], [1.16, 0.13, 0.16]);
      } else {
        box(link.id, 'tactile', [x, height + 0.035, z], [0.92, 0.05, 0.22]);
      }
    }
    const top = start[1] < end[1] ? end : start;
    const bottom = start[1] < end[1] ? start : end;
    const run = Math.hypot(top[0] - bottom[0], top[2] - bottom[2]);
    if (link.kind === 'elevator') {
      if (both && run < 0.18) {
        const [x, height, z] = center;
        const rise = top[1] - bottom[1];
        box(link.id, 'elevatorGlass', [x, height, z - 0.58], [1.14, rise, 0.075], 'glass');
        for (const dx of [-0.57, 0.57]) {
          box(link.id, 'elevatorGlass', [x + dx, height, z], [0.075, rise, 1.15], 'glass');
        }
      }
      continue;
    }

    if (both && run <= 12) {
      const mid = stairTurn(bottom, top, link.kind);
      for (const [low, high] of [
        [bottom, mid],
        [mid, top],
      ] as const) {
        const yaw = Math.atan2(high[0] - low[0], high[2] - low[2]);
        const length = Math.hypot(high[0] - low[0], high[2] - low[2]);
        if (link.kind === 'stairs' && length > 0.1) {
          const count = Math.max(3, Math.ceil((high[1] - low[1]) / 0.27));
          for (let index = 0; index < count; index += 1) {
            const t = (index + 0.5) / count;
            box(
              link.id,
              'stairs',
              [
                low[0] + (high[0] - low[0]) * t,
                low[1] + (high[1] - low[1]) * t - 0.11,
                low[2] + (high[2] - low[2]) * t,
              ],
              [0.95, (high[1] - low[1]) / count + 0.06, length / count + 0.05],
              'architecture',
              yaw,
            );
          }
        } else {
          bar(link.id, 'escalator', low, high, 0.72, 0.24);
        }
        const sideX = Math.cos(yaw) * 0.5;
        const sideZ = -Math.sin(yaw) * 0.5;
        for (const sign of [-1, 1]) {
          bar(
            link.id,
            'railing',
            [low[0] + sign * sideX, low[1] + 0.64, low[2] + sign * sideZ],
            [high[0] + sign * sideX, high[1] + 0.64, high[2] + sign * sideZ],
            0.07,
            0.12,
          );
        }
      }
    }
    if (both || top === levelPoint) {
      const [x, height, z] = top;
      for (const dx of [-0.5, 0.5]) {
        box(link.id, 'vertical', [x + dx, height + 0.34, z - 0.4], [0.065, 0.68, 0.84], 'glass');
      }
      box(link.id, 'vertical', [x, height + 0.34, z - 0.83], [1, 0.68, 0.065], 'glass');
    }
  }
  return { instances, anchors };
}
