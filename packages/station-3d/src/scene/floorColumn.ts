/**
 * Screen layout of the floor badges of the 3D view. Badges read top to bottom in floor order
 * (highest floor first, never overlapping), and each badge sits beside an outer edge of its own
 * floor, tied to a slab corner by a short 1 px leader. A badge never covers a slab and its leader
 * never runs across one (P1-S4: the single left column drew leaders straight through Shinjuku's
 * model). When no clear spot exists the badge keeps the left column and the leader with the fewest
 * crossings. Pure, so the layout can be tested without WebGL.
 */

export interface ScreenPoint {
  x: number;
  y: number;
}

export interface FloorMark {
  key: string;
  ordinal: number;
  /** Projected slab corners of the floor, px. */
  corners: readonly ScreenPoint[];
  /**
   * Projected outline of every slab of the floor (one polygon each), px. Badges and leaders of
   * all floors keep clear of these. Omitted: nothing is avoided (the plain column).
   */
  slabs?: readonly (readonly ScreenPoint[])[];
  width: number;
  height: number;
}

export interface FloorSlot {
  key: string;
  ordinal: number;
  x: number;
  y: number;
  width: number;
  height: number;
  /** Slab corner the badge refers to. */
  anchor: ScreenPoint;
  /** A leader is drawn from the badge's edge to `anchor`. */
  leader: boolean;
}

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Badge edge point closest to `anchor`, where the leader starts. */
export function leaderStart(box: Box, anchor: ScreenPoint): ScreenPoint {
  return {
    x: Math.max(box.x, Math.min(box.x + box.width, anchor.x)),
    y: Math.max(box.y, Math.min(box.y + box.height, anchor.y)),
  };
}

const cross = (o: ScreenPoint, a: ScreenPoint, b: ScreenPoint) =>
  (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);

function segmentsCross(a: ScreenPoint, b: ScreenPoint, c: ScreenPoint, d: ScreenPoint) {
  return cross(c, d, a) * cross(c, d, b) < 0 && cross(a, b, c) * cross(a, b, d) < 0;
}

function crossesOutline(a: ScreenPoint, b: ScreenPoint, polygon: readonly ScreenPoint[]) {
  let previous = polygon.at(-1);
  for (const point of polygon) {
    if (previous && segmentsCross(a, b, previous, point)) {
      return true;
    }
    previous = point;
  }
  return false;
}

export function pointInPolygon(point: ScreenPoint, polygon: readonly ScreenPoint[]) {
  let hit = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i, i += 1) {
    const a = polygon[i];
    const b = polygon[j];
    if (
      a &&
      b &&
      a.y > point.y !== b.y > point.y &&
      point.x < ((b.x - a.x) * (point.y - a.y)) / (b.y - a.y) + a.x
    ) {
      hit = !hit;
    }
  }
  return hit;
}

function edges(polygon: readonly ScreenPoint[]): [ScreenPoint, ScreenPoint][] {
  return polygon.flatMap((point, i) => {
    const next = polygon[(i + 1) % polygon.length];
    return next ? [[point, next] as [ScreenPoint, ScreenPoint]] : [];
  });
}

function boxCorners({ x, y, width, height }: Box): ScreenPoint[] {
  return [
    { x, y },
    { x: x + width, y },
    { x: x + width, y: y + height },
    { x, y: y + height },
  ];
}

/** The badge (grown by `pad`) touches the slab outline. */
export function boxHitsPolygon(box: Box, polygon: readonly ScreenPoint[], pad = 0) {
  const grown = {
    x: box.x - pad,
    y: box.y - pad,
    width: box.width + pad * 2,
    height: box.height + pad * 2,
  };
  const square = boxCorners(grown);
  if (square.some((corner) => pointInPolygon(corner, polygon))) {
    return true;
  }
  const within = (p: ScreenPoint) =>
    p.x > grown.x && p.x < grown.x + grown.width && p.y > grown.y && p.y < grown.y + grown.height;
  if (polygon.some(within)) {
    return true;
  }
  return square.some((corner, index) => {
    const next = square[(index + 1) % square.length];
    return next !== undefined && crossesOutline(corner, next, polygon);
  });
}

/** The leader passes through the slab outline (its end on the slab corner itself does not count). */
export function leaderHitsPolygon(
  from: ScreenPoint,
  to: ScreenPoint,
  polygon: readonly ScreenPoint[],
) {
  const length = Math.hypot(to.x - from.x, to.y - from.y);
  if (length < 1) {
    return false;
  }
  const trim = Math.min(3, length / 2) / length;
  const end = { x: to.x - (to.x - from.x) * trim, y: to.y - (to.y - from.y) * trim };
  const middle = { x: (from.x + end.x) / 2, y: (from.y + end.y) / 2 };
  return (
    pointInPolygon(middle, polygon) ||
    pointInPolygon(end, polygon) ||
    edges(polygon).some(([c, d]) => segmentsCross(from, end, c, d))
  );
}

function segmentDistance(p: ScreenPoint, a: ScreenPoint, b: ScreenPoint) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const t =
    dx === 0 && dy === 0
      ? 0
      : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

/** Two leaders cross, or run within `gap` px of each other somewhere along their length. */
export function leadersTouch(
  a: readonly [ScreenPoint, ScreenPoint],
  b: readonly [ScreenPoint, ScreenPoint],
  gap: number,
) {
  if (segmentsCross(a[0], a[1], b[0], b[1])) {
    return true;
  }
  return (
    Math.min(
      segmentDistance(a[0], b[0], b[1]),
      segmentDistance(a[1], b[0], b[1]),
      segmentDistance(b[0], a[0], a[1]),
      segmentDistance(b[1], a[0], a[1]),
    ) < gap
  );
}

interface Bounds {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

function boundsOf(points: readonly ScreenPoint[]): Bounds {
  return {
    x0: Math.min(...points.map(({ x }) => x)),
    y0: Math.min(...points.map(({ y }) => y)),
    x1: Math.max(...points.map(({ x }) => x)),
    y1: Math.max(...points.map(({ y }) => y)),
  };
}

const apart = (a: Bounds, b: Bounds) => a.x1 < b.x0 || b.x1 < a.x0 || a.y1 < b.y0 || b.y1 < a.y0;

/** Convex hull (Andrew's monotone chain): only outer corners can take a badge beside them. */
export function convexHull(points: readonly ScreenPoint[]): ScreenPoint[] {
  const sorted = points.toSorted((a, b) => a.x - b.x || a.y - b.y);
  if (sorted.length < 3) {
    return sorted;
  }
  const half = (list: readonly ScreenPoint[]) => {
    const chain: ScreenPoint[] = [];
    for (const point of list) {
      while (chain.length >= 2) {
        const a = chain.at(-2);
        const b = chain.at(-1);
        if (!a || !b || cross(a, b, point) > 0) {
          break;
        }
        chain.pop();
      }
      chain.push(point);
    }
    chain.pop();
    return chain;
  };
  return [...half(sorted), ...half(sorted.toReversed())];
}

/**
 * Length (px) of the leader that runs over any slab outline, sampled every 2 px; its last 3 px
 * on the anchor corner do not count.
 */
export function crossedLength(
  from: ScreenPoint,
  to: ScreenPoint,
  slabs: readonly (readonly ScreenPoint[])[],
): number {
  return measureCrossing(
    from,
    to,
    slabs.map((outline) => ({ outline, bounds: boundsOf(outline) })),
  );
}

function measureCrossing(
  from: ScreenPoint,
  to: ScreenPoint,
  slabs: readonly { outline: readonly ScreenPoint[]; bounds: Bounds }[],
): number {
  const total = Math.hypot(to.x - from.x, to.y - from.y);
  const length = total - 3;
  if (length <= 1) {
    return 0;
  }
  const segment = boundsOf([from, to]);
  const near = slabs.filter(({ bounds }) => !apart(bounds, segment));
  if (near.length === 0) {
    return 0;
  }
  let over = 0;
  for (let d = 1; d < length; d += 2) {
    const point = {
      x: from.x + ((to.x - from.x) * d) / total,
      y: from.y + ((to.y - from.y) * d) / total,
    };
    if (
      near.some(
        ({ bounds, outline }) =>
          point.x >= bounds.x0 &&
          point.x <= bounds.x1 &&
          point.y >= bounds.y0 &&
          point.y <= bounds.y1 &&
          pointInPolygon(point, outline),
      )
    ) {
      over += 2;
    }
  }
  return over;
}

/** Polygon order of the four corners `labelModel` pushes per footprint rectangle. */
export function slabOutlines(corners: readonly ScreenPoint[]): ScreenPoint[][] {
  const outlines: ScreenPoint[][] = [];
  for (let i = 0; i + 3 < corners.length; i += 4) {
    const [a, b, c, d] = corners.slice(i, i + 4);
    if (a && b && c && d) {
      outlines.push([a, b, d, c]);
    }
  }
  return outlines;
}

export function floorColumn(
  marks: readonly FloorMark[],
  viewport: { width: number; height: number },
  border = 8,
  gap = 6,
  /** Space kept free at the bottom (the legend button sits there). */
  bottomInset = 0,
): FloorSlot[] {
  const onScreen = ({ x, y }: ScreenPoint) =>
    x >= 0 && y >= 0 && x <= viewport.width && y <= viewport.height;
  const visible = marks
    .map((mark) => ({ ...mark, corners: mark.corners.filter(onScreen) }))
    .filter(({ corners, width, height }) => corners.length > 0 && width > 0 && height > 0)
    .sort((a, b) => b.ordinal - a.ordinal);
  if (visible.length === 0) {
    return [];
  }
  const obstacles = visible.flatMap(({ key, slabs }) =>
    (slabs ?? []).map((outline) => ({ key, outline, bounds: boundsOf(outline) })),
  );
  const widest = Math.max(...visible.map(({ width }) => width));
  const modelLeft = Math.min(...visible.flatMap(({ corners }) => corners.map(({ x }) => x)));
  const right = Math.max(border + widest, modelLeft - gap * 2);
  const floorY = viewport.height - border - bottomInset;
  // Room the floors below still need, so every badge fits in order.
  const below = visible.map((_, i) =>
    visible.slice(i + 1).reduce((sum, mark) => sum + mark.height + gap, 0),
  );
  // The lowest outer point of each floor: a badge placed below it pushes that floor's badge
  // (and its leader) away from the floor, since badges keep floor order.
  const lowest = visible.map(({ corners }) => Math.max(...corners.map(({ y }) => y)));
  const slots: FloorSlot[] = [];
  const wires: [ScreenPoint, ScreenPoint][] = [];
  for (const [i, mark] of visible.entries()) {
    const prior = slots[i - 1];
    const top = prior === undefined ? border : prior.y + prior.height + gap;
    const bottom = Math.max(top, floorY - (below[i] ?? 0) - mark.height);
    const { width: w, height: h } = mark;
    const clampY = (y: number) => Math.max(top, Math.min(bottom, y));
    const clampX = (x: number) => Math.max(border, Math.min(viewport.width - border - w, x));
    const leftmost = Math.min(...mark.corners.map(({ x }) => x));
    const candidates: { box: Box; anchor: ScreenPoint; column: boolean }[] = [];
    const hull = convexHull(mark.corners);
    // Outer corners can take a badge beside them, and so can the middle of an outer edge when
    // it lies on one of the floor's slabs; across a gap between slabs the middle is empty floor.
    const ownEdges = (mark.slabs ?? []).flatMap(edges);
    const onSlab = (point: ScreenPoint) =>
      ownEdges.some(([a, b]) => segmentDistance(point, a, b) < 1.5);
    const anchors = hull.flatMap((corner, index) => {
      const next = hull[(index + 1) % hull.length];
      const middle = next && { x: (corner.x + next.x) / 2, y: (corner.y + next.y) / 2 };
      return middle && hull.length > 1 && onSlab(middle) ? [corner, middle] : [corner];
    });
    for (const anchor of anchors) {
      const near: [number, number][] = [1, 3, 6].flatMap((step) => {
        const d = gap * step;
        return [
          [anchor.x - d - w, anchor.y - h / 2],
          [anchor.x - d - w, anchor.y - h - d],
          [anchor.x - d - w, anchor.y + d],
          [anchor.x - w / 2, anchor.y - h - d],
          [anchor.x - w / 2, anchor.y + d],
          [anchor.x + d, anchor.y - h / 2],
          [anchor.x + d, anchor.y - h - d],
          [anchor.x + d, anchor.y + d],
        ] satisfies [number, number][];
      });
      // On the floor's own slab end, right at the corner: no leader at all. Used where the model
      // fills the view (zoomed in) and nothing beside the floor is clear.
      near.push(
        [anchor.x - w / 2, anchor.y - h / 2],
        [anchor.x, anchor.y - h / 2],
        [anchor.x - w, anchor.y - h / 2],
      );
      for (const [x, y] of near) {
        candidates.push({
          box: { x: clampX(x), y: clampY(y), width: w, height: h },
          anchor,
          column: false,
        });
      }
      candidates.push({
        box: { x: right - w, y: clampY(anchor.y - h / 2), width: w, height: h },
        anchor,
        column: true,
      });
    }
    let best:
      | { box: Box; anchor: ScreenPoint; start: ScreenPoint; length: number; score: number }
      | undefined;
    for (const { box, anchor, column } of candidates) {
      const start = leaderStart(box, anchor);
      const length = Math.hypot(anchor.x - start.x, anchor.y - start.y);
      const pushed = lowest
        .slice(i + 1)
        .reduce((sum, y) => sum + Math.max(0, box.y + h + gap - y), 0);
      const longLeader = Math.max(0, length - 80) * 2;
      const leftPenalty = (anchor.x - leftmost) * 0.05;
      const columnPenalty = column ? 4 : 0;
      // Obstacle and crossing penalties are nonnegative. Keep the first candidate on ties,
      // and skip geometry work if the cheapest possible score already loses.
      if (best && length + longLeader + pushed + leftPenalty + columnPenalty >= best.score) {
        continue;
      }
      const boxBounds = { x0: box.x - 2, y0: box.y - 2, x1: box.x + w + 2, y1: box.y + h + 2 };
      let covered = 0;
      let onOwnSlab = false;
      for (const { key, outline, bounds } of obstacles) {
        if (apart(bounds, boxBounds) || !boxHitsPolygon(box, outline, 2)) {
          continue;
        }
        if (key === mark.key) {
          onOwnSlab = true;
        } else {
          covered += 1;
        }
      }
      // A badge over another floor costs more than a short leader or an own-floor badge.
      const badgePenalty = covered * 400 + (onOwnSlab ? 45 : 0);
      const tangled = length >= 4 && wires.some((wire) => leadersTouch(wire, [start, anchor], 8));
      const tanglePenalty = tangled ? 60 : 0;
      const minimum =
        badgePenalty + length + longLeader + pushed + tanglePenalty + leftPenalty + columnPenalty;
      if (best && minimum >= best.score) {
        continue;
      }
      const crossed = length < 4 ? 0 : measureCrossing(start, anchor, obstacles);
      const score =
        badgePenalty +
        length +
        longLeader +
        crossed * 3 +
        pushed +
        tanglePenalty +
        leftPenalty +
        columnPenalty;
      if (!best || score < best.score) {
        best = { box, anchor, start, length, score };
      }
    }
    if (!best) {
      continue;
    }
    const leader = best.length >= 4;
    if (leader) {
      wires.push([best.start, best.anchor]);
    }
    slots.push({
      key: mark.key,
      ordinal: mark.ordinal,
      ...best.box,
      anchor: best.anchor,
      leader,
    });
  }
  return slots;
}
