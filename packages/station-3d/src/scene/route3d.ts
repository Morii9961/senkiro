import type { PlanPoint, SkId, StationHubDataset, StationRouteFound } from '@senkiro/contracts';
import { type BoxGeometry, InstancedMesh, type MeshBasicMaterial } from 'three';
import { linkPorts, walkOnDeck } from '../planGeometry.ts';
import { barMatrix, boxMatrix, stairTurn, storeyHeight } from './shape.ts';

export interface RoutePoint extends PlanPoint {
  y: number;
  levelId: SkId<'level'> | null;
}

/** Traverse through the same ports used to build the gate, walkway opening or shaft. */
export function buildRoutePoints(
  dataset: StationHubDataset,
  route: StationRouteFound,
  exploded = false,
): RoutePoint[] {
  const places = new Map(dataset.places.map((place) => [place.id, place]));
  const links = new Map(dataset.links.map((link) => [link.id, link]));
  const levels = new Map(dataset.levels.map((level) => [level.id, level]));
  const points: RoutePoint[] = [];
  function add(point: PlanPoint, levelId: SkId<'level'>) {
    const y = storeyHeight(levels.get(levelId), exploded) + 0.19;
    const prior = points.at(-1);
    if (!prior || prior.x !== point.x || prior.z !== point.z || prior.y !== y) {
      points.push({ ...point, y, levelId });
    }
  }
  let at: PlanPoint | undefined;
  for (const step of route.steps) {
    const a = places.get(step.fromPlaceId);
    const b = places.get(step.toPlaceId);
    const link = links.get(step.linkId);
    if (!a || !b || !link) {
      continue;
    }
    const [entry, exit] = linkPorts(link, a, b);
    if (!at) {
      add(a.anchor, a.levelId);
    }
    for (const point of walkOnDeck(a, at ?? a.anchor, entry)) {
      add(point, a.levelId);
    }
    if (a.levelId === b.levelId || link.kind === 'elevator') {
      // An offset legacy shaft switches level vertically at one end, then uses its exit.
      add(entry, b.levelId);
      add({ x: entry.x, z: exit.z }, b.levelId);
    }
    if (link.kind === 'stairs' || link.kind === 'escalator') {
      const [x, y, z] = stairTurn(
        [entry.x, storeyHeight(levels.get(a.levelId), exploded) + 0.19, entry.z],
        [exit.x, storeyHeight(levels.get(b.levelId), exploded) + 0.19, exit.z],
        link.kind,
      );
      points.push({ x, y, z, levelId: null });
    }
    add(exit, b.levelId);
    at = exit;
  }
  const destination = places.get(route.steps.at(-1)?.toPlaceId ?? 'sk:place:route:missing');
  if (destination && at) {
    for (const point of walkOnDeck(destination, at, destination.anchor)) {
      add(point, destination.levelId);
    }
  }
  return points;
}

/** Exactly two instanced passes regardless of route length. */
export function routeMeshes(
  points: readonly RoutePoint[],
  geometry: BoxGeometry,
  halo: MeshBasicMaterial,
  accent: MeshBasicMaterial,
) {
  if (points.length < 2) {
    return [];
  }
  return [halo, accent].map((material, pass) => {
    const width = pass === 0 ? 0.28 : 0.14;
    const matrices = points.flatMap((b, i) => {
      const a = points[i - 1];
      if (!a) {
        return [];
      }
      const segment = barMatrix([a.x, a.y, a.z], [b.x, b.y, b.z], width, width * 0.6);
      return segment ? [segment, boxMatrix([b.x, b.y, b.z], [width, width * 0.65, width])] : [];
    });
    for (const point of [points[0], points.at(-1)]) {
      if (point) {
        matrices.push(boxMatrix([point.x, point.y + 0.75, point.z], [width, 1.5, width]));
        matrices.push(
          boxMatrix([point.x, point.y + 1.53, point.z], [width + 0.21, 0.12, width + 0.21]),
        );
      }
    }
    const mesh = new InstancedMesh(geometry, material, matrices.length);
    for (const [i, matrix] of matrices.entries()) {
      mesh.setMatrixAt(i, matrix);
    }
    mesh.name = pass === 0 ? 'route outline' : 'route accent';
    mesh.renderOrder = 90 + pass;
    mesh.frustumCulled = false;
    return mesh;
  });
}
