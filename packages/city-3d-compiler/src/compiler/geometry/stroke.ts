/**
 * Turns polylines into ribbon triangles (mitred, with a bevel past the miter limit) and point
 * joints into small discs. Output is flat 2D triangles [x0,y0,x1,y1,x2,y2, …].
 */

export interface RibbonOptions {
  readonly width: number;
  /** Lateral shift of the ribbon centre (left positive), metres. */
  readonly offset?: number;
  readonly miterLimit?: number;
}

/** Unit left normal of segment i of a flat polyline. */
function segmentNormal(pts: readonly number[], i: number): [number, number] | null {
  const dx = (pts[(i + 1) * 2] as number) - (pts[i * 2] as number);
  const dy = (pts[(i + 1) * 2 + 1] as number) - (pts[i * 2 + 1] as number);
  const len = Math.hypot(dx, dy);
  return len > 1e-9 ? [-dy / len, dx / len] : null;
}

/** Removes consecutive duplicate points. */
export function dedupePolyline(pts: readonly number[]): number[] {
  const out: number[] = [];
  for (let i = 0; i < pts.length; i += 2) {
    const x = pts[i] as number;
    const y = pts[i + 1] as number;
    const n = out.length;
    if (n >= 2 && Math.hypot((out[n - 2] as number) - x, (out[n - 1] as number) - y) < 1e-6) {
      continue;
    }
    out.push(x, y);
  }
  return out;
}

/** Offset copies of the polyline at `left` and `right` lateral distances (miter joins). */
export function offsetPolyline(pts: readonly number[], lateral: number, miterLimit = 3): number[] {
  const n = pts.length / 2;
  const out: number[] = [];
  for (let i = 0; i < n; i += 1) {
    const prev = i > 0 ? segmentNormal(pts, i - 1) : null;
    const next = i < n - 1 ? segmentNormal(pts, i) : null;
    let mx: number;
    let my: number;
    let scale = 1;
    if (prev && next) {
      mx = prev[0] + next[0];
      my = prev[1] + next[1];
      const ml = Math.hypot(mx, my);
      if (ml < 1e-6) {
        mx = next[0];
        my = next[1];
      } else {
        mx /= ml;
        my /= ml;
        const cos = mx * next[0] + my * next[1];
        scale = Math.min(1 / Math.max(cos, 1e-6), miterLimit);
      }
    } else {
      const only = prev ?? next;
      if (!only) {
        return [];
      }
      [mx, my] = only;
    }
    out.push(
      (pts[i * 2] as number) + mx * lateral * scale,
      (pts[i * 2 + 1] as number) + my * lateral * scale,
    );
  }
  return out;
}

/** Ribbon of `width` centred on the (optionally shifted) polyline. */
export function ribbonTriangles(points: readonly number[], options: RibbonOptions): number[] {
  const pts = dedupePolyline(points);
  if (pts.length < 4) {
    return [];
  }
  const centre = options.offset ?? 0;
  const left = offsetPolyline(pts, centre + options.width / 2, options.miterLimit);
  const right = offsetPolyline(pts, centre - options.width / 2, options.miterLimit);
  const out: number[] = [];
  for (let i = 0; i + 1 < pts.length / 2; i += 1) {
    const l0x = left[i * 2] as number;
    const l0y = left[i * 2 + 1] as number;
    const l1x = left[(i + 1) * 2] as number;
    const l1y = left[(i + 1) * 2 + 1] as number;
    const r0x = right[i * 2] as number;
    const r0y = right[i * 2 + 1] as number;
    const r1x = right[(i + 1) * 2] as number;
    const r1y = right[(i + 1) * 2 + 1] as number;
    out.push(r0x, r0y, r1x, r1y, l1x, l1y, r0x, r0y, l1x, l1y, l0x, l0y);
  }
  return out;
}

/** A regular polygon disc (used to fill road joints at intersections). */
export function discTriangles(x: number, y: number, radius: number, sides = 12): number[] {
  const out: number[] = [];
  for (let i = 0; i < sides; i += 1) {
    const a0 = (i / sides) * Math.PI * 2;
    const a1 = ((i + 1) / sides) * Math.PI * 2;
    out.push(
      x,
      y,
      x + Math.cos(a0) * radius,
      y + Math.sin(a0) * radius,
      x + Math.cos(a1) * radius,
      y + Math.sin(a1) * radius,
    );
  }
  return out;
}
