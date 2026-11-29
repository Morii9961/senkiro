/**
 * Screen layout of the floor badges of the 3D view: one column beside the model, top to
 * bottom in floor order (highest floor first), each badge tied to a corner of its slab by
 * a 1 px leader when it sits away from it. Pure, so the order can be tested without WebGL.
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

export function floorColumn(
  marks: readonly FloorMark[],
  viewport: { width: number; height: number },
  border = 8,
  gap = 6,
  /** Space kept free at the bottom (the legend button sits there). */
  bottomInset = 0,
): FloorSlot[] {
  const inside = ({ x, y }: ScreenPoint) =>
    x >= 0 && y >= 0 && x <= viewport.width && y <= viewport.height;
  const visible = marks
    .map((mark) => ({ ...mark, corners: mark.corners.filter(inside) }))
    .filter(({ corners, width, height }) => corners.length > 0 && width > 0 && height > 0)
    .sort((a, b) => b.ordinal - a.ordinal);
  if (visible.length === 0) {
    return [];
  }
  const widest = Math.max(...visible.map(({ width }) => width));
  const modelLeft = Math.min(...visible.flatMap(({ corners }) => corners.map(({ x }) => x)));
  const right = Math.max(border + widest, modelLeft - gap * 2);
  // Each floor refers to its leftmost slab corner, the one nearest the column.
  const anchors = visible.map(({ corners }) =>
    corners.reduce((best, corner) => (corner.x < best.x ? corner : best)),
  );
  const ys: number[] = [];
  // Top-down: each badge level with its anchor, never above the badge of the floor over it.
  for (const [i, mark] of visible.entries()) {
    const prior = visible[i - 1];
    const floorY = prior === undefined ? border : (ys[i - 1] ?? 0) + prior.height + gap;
    ys.push(Math.max(border, floorY, (anchors[i]?.y ?? 0) - mark.height / 2));
  }
  // Bottom-up: pull the column back inside the viewport, keeping the order.
  for (let i = visible.length - 1; i >= 0; i -= 1) {
    const mark = visible[i];
    const below = visible[i + 1];
    if (mark === undefined) {
      continue;
    }
    const ceiling =
      below === undefined ? viewport.height - border - bottomInset : (ys[i + 1] ?? 0) - gap;
    ys[i] = Math.min(ys[i] ?? 0, ceiling - mark.height);
  }
  return visible.map((mark, i) => {
    const y = ys[i] ?? border;
    const x = right - mark.width;
    const anchor = anchors[i] ?? { x: right, y: y + mark.height / 2 };
    const edgeX = Math.max(x, Math.min(x + mark.width, anchor.x));
    const edgeY = Math.max(y, Math.min(y + mark.height, anchor.y));
    return {
      key: mark.key,
      ordinal: mark.ordinal,
      x,
      y,
      width: mark.width,
      height: mark.height,
      anchor,
      leader: Math.hypot(anchor.x - edgeX, anchor.y - edgeY) >= 4,
    };
  });
}
