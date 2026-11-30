import type {
  PlanPoint,
  SkId,
  StationHubDataset,
  StationPlace,
  StationRouteFound,
} from '@senkiro/contracts';
import { type BufferGeometry, InstancedMesh, type Matrix4, type MeshBasicMaterial } from 'three';
import { linkPorts, walkOnDeck } from '../planGeometry.ts';
import { deckTop } from './arch/context.ts';
import { displayScale, displayY } from './camera.ts';
import { barMatrix, boxMatrix, type Point3, stairTurn } from './shape.ts';

export interface RoutePoint extends PlanPoint {
  y: number;
  leg: number;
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
  const scale = displayScale(dataset);
  const yOn = (place: StationPlace) =>
    displayY(levels.get(place.levelId), dataset, exploded, scale) + deckTop(place) + 0.3;
  const points: RoutePoint[] = [];
  function add(point: PlanPoint, place: StationPlace, leg: number) {
    const { levelId } = place;
    const y = yOn(place);
    const prior = points.at(-1);
    if (!prior || prior.x !== point.x || prior.z !== point.z || prior.y !== y) {
      points.push({ ...point, y, levelId, leg });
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
      add(a.anchor, a, step.index);
    }
    for (const point of walkOnDeck(a, at ?? a.anchor, entry)) {
      add(point, a, step.index);
    }
    if (a.levelId === b.levelId || link.kind === 'elevator') {
      // An offset legacy shaft switches level vertically at one end, then uses its exit.
      add(entry, b, step.index);
      add({ x: entry.x, z: exit.z }, b, step.index);
    }
    if (link.kind === 'stairs' || link.kind === 'escalator') {
      const [x, y, z] = stairTurn([entry.x, yOn(a), entry.z], [exit.x, yOn(b), exit.z], link.kind);
      points.push({ x, y, z, levelId: null, leg: step.index });
    }
    add(exit, b, step.index);
    at = exit;
  }
  const destination = places.get(route.steps.at(-1)?.toPlaceId ?? 'sk:place:route:missing');
  if (destination && at) {
    for (const point of walkOnDeck(destination, at, destination.anchor)) {
      add(point, destination, route.steps.at(-1)?.index ?? 0);
    }
  }
  return points;
}

/** Keep the current deck and the adjoining vertical segment visible in a cutaway. */
export function routeSegments(
  points: readonly RoutePoint[],
  activeLevels?: ReadonlySet<SkId<'level'>>,
) {
  return points.flatMap((b, index) => {
    const a = points[index - 1];
    if (!a) {
      return [];
    }
    if (!activeLevels) {
      return [[a, b] as const];
    }
    const onDeck = (point: RoutePoint) => point.levelId !== null && activeLevels.has(point.levelId);
    const [aHere, bHere] = [onDeck(a), onDeck(b)];
    if (aHere === bHere) {
      return aHere ? [[a, b] as const] : [];
    }
    const offDeck = aHere ? b : a;
    const cut =
      offDeck.levelId === null
        ? offDeck
        : { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2, levelId: null, leg: b.leg };
    return [aHere ? ([a, cut] as const) : ([cut, b] as const)];
  });
}

export const ROUTE_WIDTH = { overview: 0.26, focus: 0.32, context: 0.16, halo: 0.14 } as const;
/** Least on-screen widths, px: the core stays legible from the fitted view. */
export const ROUTE_MIN_PX = { core: 3, context: 2, halo: 2.4 } as const;

/**
 * Core and halo widths of a route segment, model units. `pixel` is the model size of one
 * screen pixel (0 = ignore): far out the line keeps `ROUTE_MIN_PX`, close up the model
 * width — so it never turns hairline at home nor fat when zoomed in.
 */
export function routeWidth(kind: 'overview' | 'focus' | 'context', pixel = 0) {
  const core = Math.max(
    ROUTE_WIDTH[kind],
    (kind === 'context' ? ROUTE_MIN_PX.context : ROUTE_MIN_PX.core) * pixel,
  );
  return { core, outline: core + Math.max(ROUTE_WIDTH.halo, ROUTE_MIN_PX.halo * pixel) };
}
const ARROW_SPACING = 4;

/** Arrow centers are spaced along the polyline and skip bends and steep runs. */
export function routeArrows(segments: ReturnType<typeof routeSegments>) {
  const arrows: { point: Point3; heading: readonly [number, number] }[] = [];
  let since = 0;
  for (const [a, b] of segments) {
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const length = Math.hypot(dx, dz);
    if (length < 0.01 || Math.abs(a.y - b.y) > 0.2) {
      continue;
    }
    for (let at = ARROW_SPACING - since; at <= length; at += ARROW_SPACING) {
      if (at > 0.25 && at < length - 0.25) {
        const f = at / length;
        arrows.push({
          point: [a.x + dx * f, a.y + (b.y - a.y) * f, a.z + dz * f],
          heading: [dx / length, dz / length],
        });
      }
    }
    since = (since + length) % ARROW_SPACING;
  }
  return arrows;
}

export function routeEndpoints(points: readonly RoutePoint[], active?: ReadonlySet<SkId<'level'>>) {
  return [points[0], points.length > 1 ? points.at(-1) : undefined].flatMap((point) =>
    point && (!active || (point.levelId !== null && active.has(point.levelId))) ? [point] : [],
  );
}

export function routeMeshes(
  points: readonly RoutePoint[],
  segments: ReturnType<typeof routeSegments>,
  geometry: { box: BufferGeometry; disc: BufferGeometry },
  materials: { halo: MeshBasicMaterial; accent: MeshBasicMaterial; dim: MeshBasicMaterial },
  active?: ReadonlySet<SkId<'level'>>,
  focus?: number,
  pixel = 0,
) {
  const full: Matrix4[] = [];
  const dim: Matrix4[] = [];
  const outline = [];
  for (const [a, b] of segments) {
    const focused = focus === b.leg;
    const { core: width, outline: wide } = routeWidth(
      focus === undefined ? 'overview' : focused ? 'focus' : 'context',
      pixel,
    );
    const start: Point3 = [a.x, a.y, a.z];
    const end: Point3 = [b.x, b.y, b.z];
    const bar = barMatrix(start, end, width, width * 0.6);
    const edge = barMatrix(start, end, wide, width * 0.6);
    if (bar && edge) {
      const target = focus === undefined || focused ? full : dim;
      target.push(bar, boxMatrix(end, [width, width * 0.6, width]));
      outline.push(edge, boxMatrix(end, [wide, width * 0.6, wide]));
    }
  }
  const arrows = routeArrows(
    focus === undefined ? segments : segments.filter(([, point]) => point.leg === focus),
  ).flatMap(({ point: [x, y, z], heading: [dx, dz] }) => {
    const tip: Point3 = [x + 0.16 * dx, y, z + 0.16 * dz];
    return [-1, 1].flatMap((sign) => {
      const tail: Point3 = [x - 0.14 * dx - 0.11 * dz * sign, y, z - 0.14 * dz + 0.11 * dx * sign];
      const bar = barMatrix(tail, tip, 0.051, 0.02);
      return bar ? [bar] : [];
    });
  });
  const discs = routeEndpoints(points, active);
  const endcaps = (size: number) =>
    discs.map(({ x, y, z }) => boxMatrix([x, y, z], [size, 1, size]));
  const batches = [
    ['route outline', geometry.box, materials.halo, outline],
    ['route context', geometry.box, materials.dim, dim],
    ['route accent', geometry.box, materials.accent, full],
    ['route arrows', geometry.box, materials.halo, arrows],
    ['route endpoint outlines', geometry.disc, materials.halo, endcaps(1.22)],
    ['route endpoints', geometry.disc, materials.accent, endcaps(1)],
  ] as const;
  return batches.flatMap(([name, meshGeometry, material, matrices], order) => {
    if (matrices.length === 0) {
      return [];
    }
    const mesh = new InstancedMesh(meshGeometry, material, matrices.length);
    for (const [i, matrix] of matrices.entries()) {
      mesh.setMatrixAt(i, matrix);
    }
    mesh.name = name;
    mesh.renderOrder = 90 + order;
    mesh.frustumCulled = false;
    return [mesh];
  });
}
