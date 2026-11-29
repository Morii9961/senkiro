import type { StationHubDataset, StationLevel } from '@senkiro/contracts';
import { type Box3, Vector3 } from 'three';
import { floorLayout, fromSheet, northVector } from '../plan2d/layout.ts';

const UP = new Vector3(0, 1, 0);
const PITCH = (27.7 * Math.PI) / 180;
const YAW = (24.6 * Math.PI) / 180;
const HOME_FRAME = { width: 0.88, height: 0.84 };

export interface CameraPose {
  target: Vector3;
  direction: Vector3;
  span: number;
  zoom: number;
}

export interface CameraView {
  activeLevel: number | ReadonlySet<number> | null;
  exploded: boolean;
}

function median(values: number[]) {
  const sorted = values.sort((a, b) => a - b);
  return (
    ((sorted[Math.floor((sorted.length - 1) / 2)] ?? 0) +
      (sorted[Math.floor(sorted.length / 2)] ?? 0)) /
    2
  );
}

function storeys(dataset: StationHubDataset) {
  const elevations = new Map<number, number[]>();
  for (const level of dataset.levels) {
    const at = elevations.get(level.ordinal) ?? [];
    at.push(level.elevation);
    elevations.set(level.ordinal, at);
  }
  return [...elevations.entries()]
    .sort(([a], [b]) => a - b)
    .map(([ordinal, at]) => ({ ordinal, elevation: median(at) }));
}

export function displayScale(dataset: StationHubDataset) {
  if (dataset.complex.id === 'sk:complex:kanto:shinjuku') {
    return 0.55;
  }
  const levels = storeys(dataset);
  const gaps = levels.slice(1).flatMap((level, i) => {
    const prior = levels[i];
    return prior && level.elevation > prior.elevation
      ? [(level.elevation - prior.elevation) / (level.ordinal - prior.ordinal)]
      : [];
  });
  const gap = median(gaps);
  return gap > 0 ? 5 / gap : 1;
}

export function displayY(
  level: Pick<StationLevel, 'elevation' | 'ordinal'> | undefined,
  dataset: StationHubDataset,
  exploded: boolean,
  scale = displayScale(dataset),
) {
  if (!level) {
    return 0;
  }
  const elevation = level.elevation * scale;
  if (!exploded) {
    return elevation;
  }
  if (dataset.complex.id === 'sk:complex:kanto:shinjuku') {
    // Lab C's default explode slider uses 0.3 with a gain of 2.4.
    return elevation * (1 + 0.3 * 2.4);
  }
  return (
    elevation + level.ordinal * (dataset.complex.id === 'sk:complex:kansai:osaka-umeda' ? 4 : 7.5)
  );
}

export function homeDirection(dataset: StationHubDataset) {
  if (dataset.complex.id === 'sk:complex:kanto:shinjuku') {
    return {
      north: 'left',
      direction: new Vector3().setFromSphericalCoords(1, 1.1, -0.36),
    } as const;
  }
  if (dataset.complex.id === 'sk:complex:kansai:osaka-umeda') {
    return { north: 'up', direction: new Vector3(53, 67, 116).normalize() } as const;
  }
  const levels = new Map(dataset.levels.map(({ id, ordinal }) => [id, ordinal]));
  const area = new Map<number, number>();
  for (const place of dataset.places) {
    const floor = levels.get(place.levelId);
    if (floor === undefined || place.kind === 'entrance' || place.kind === 'landing') {
      continue;
    }
    const size = place.footprint.reduce((sum, r) => sum + (r.x1 - r.x0) * (r.z1 - r.z0), 0);
    area.set(floor, (area.get(floor) ?? 0) + size);
  }
  const main = [...area.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0;
  // Same quarter turn as the 2D plan of the main floor, so 3D and 2D share one compass.
  const turn = floorLayout(dataset, main, dataset.planNorth ?? 'z-').turn;
  const toWorld = (q: { x: number; y: number }) => {
    const p = fromSheet(turn, q);
    return new Vector3(p.x, 0, p.z);
  };
  // Screen down and screen right of the turned sheet, seen from above.
  const down = toWorld({ x: 0, y: 1 });
  const right = toWorld({ x: 1, y: 0 });
  const horizontal = down.multiplyScalar(Math.cos(YAW)).addScaledVector(right, Math.sin(YAW));
  const north = northVector(turn, dataset.planNorth ?? 'z-');
  return {
    north: north && north.x < 0 ? 'left' : 'up',
    direction: horizontal.multiplyScalar(Math.cos(PITCH)).addScaledVector(UP, Math.sin(PITCH)),
  } as const;
}

/** Footprint corners follow the visible floors without inheriting empty corners of a 3D AABB. */
export function sceneExtent(dataset: StationHubDataset, view: CameraView) {
  const levels = new Map(dataset.levels.map((level) => [level.id, level]));
  const scale = displayScale(dataset);
  return dataset.places.flatMap((place) => {
    const level = levels.get(place.levelId);
    if (
      view.activeLevel !== null &&
      (level === undefined ||
        (typeof view.activeLevel === 'number'
          ? view.activeLevel !== level.ordinal
          : !view.activeLevel.has(level.ordinal)))
    ) {
      return [];
    }
    const height = displayY(level, dataset, view.activeLevel === null && view.exploded, scale);
    if (place.kind === 'entrance' || place.kind === 'landing') {
      return [new Vector3(place.anchor.x, height, place.anchor.z)];
    }
    return place.footprint.flatMap(({ x0, x1, z0, z1 }) =>
      [x0, x1].flatMap((x) =>
        [z0, z1].flatMap((z) =>
          [height - 0.35, height + (place.kind === 'platform' ? 0.3 : 0.14)].map(
            (y) => new Vector3(x, y, z),
          ),
        ),
      ),
    );
  });
}

type Extent = readonly Vector3[] | Box3;

function project(extent: Extent, direction: Vector3) {
  const points =
    'min' in extent
      ? [extent.min.x, extent.max.x].flatMap((x) =>
          [extent.min.y, extent.max.y].flatMap((y) =>
            [extent.min.z, extent.max.z].map((z) => new Vector3(x, y, z)),
          ),
        )
      : extent;
  const right = UP.clone().cross(direction).normalize();
  const up = direction.clone().cross(right).normalize();
  let left = Infinity;
  let low = Infinity;
  let nearest = Infinity;
  let rightEdge = -Infinity;
  let high = -Infinity;
  let farthest = -Infinity;
  for (const point of points) {
    const x = point.dot(right);
    const y = point.dot(up);
    const z = point.dot(direction);
    left = Math.min(left, x);
    rightEdge = Math.max(rightEdge, x);
    low = Math.min(low, y);
    high = Math.max(high, y);
    nearest = Math.min(nearest, z);
    farthest = Math.max(farthest, z);
  }
  return points.length
    ? {
        target: right
          .multiplyScalar((left + rightEdge) / 2)
          .addScaledVector(up, (low + high) / 2)
          .addScaledVector(direction, (nearest + farthest) / 2),
        width: rightEdge - left,
        height: high - low,
        upY: up.y,
      }
    : { target: new Vector3(), width: 0, height: 0, upY: up.y };
}

function fitExtent(
  direction: Vector3,
  extent: Extent,
  aspect: number,
  frame = HOME_FRAME,
): CameraPose {
  const { target, width, height } = project(extent, direction);
  const span = Math.max((width + 1.2) / (frame.width * aspect), (height + 1.2) / frame.height, 4);
  return { target, span, direction, zoom: 1 };
}

export function homePose(dataset: StationHubDataset, view: CameraView, aspect: number) {
  return fitExtent(homeDirection(dataset).direction, sceneExtent(dataset, view), aspect);
}

export function refitPose(current: CameraPose, extent: Extent, aspect: number) {
  return fitExtent(current.direction, extent, aspect);
}

export function focusPose(
  box: Box3,
  aspect: number,
  current: CameraPose,
  routeStep = false,
): CameraPose {
  const direction = current.direction.clone();
  if (routeStep) {
    const pitch = Math.min(1.05, Math.max(0.62, Math.asin(direction.y)));
    direction.setY(0).normalize().multiplyScalar(Math.cos(pitch)).setY(Math.sin(pitch));
  }
  const { target, span } = fitExtent(direction, box, aspect, { width: 0.5, height: 0.42 });
  return {
    ...current,
    direction,
    target,
    zoom: Math.min(5, Math.max(1, current.span / Math.max(span, 17))),
  };
}

export function projectedShare(pose: CameraPose, extent: Extent, aspect: number) {
  const { width, height } = project(extent, pose.direction);
  return {
    width: (width * pose.zoom) / (pose.span * aspect),
    height: (height * pose.zoom) / pose.span,
  };
}

export function storeySeparation(pose: CameraPose, dataset: StationHubDataset, _aspect: number) {
  const levels = storeys(dataset).map((level) => displayY(level, dataset, true));
  const screenUp = pose.direction.clone().cross(UP.clone().cross(pose.direction).normalize()).y;
  const smallestRise = Math.min(
    ...levels.slice(1).map((height, i) => height - (levels[i] ?? height)),
  );
  return levels.length < 2 ? 0 : (smallestRise * screenUp * pose.zoom) / pose.span;
}

export function easeInOut(t: number) {
  return t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
}
