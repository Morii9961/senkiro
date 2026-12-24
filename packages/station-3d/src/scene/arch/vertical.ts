import type { PlanRect, StationLevel, StationLinkKind } from '@senkiro/contracts';
import { joinsFloors, linkPorts } from '../../planGeometry.ts';
import { type Point3, stairTurn } from '../shape.ts';
import type { ArchitectureContext, Brushes } from './context.ts';

type VerticalKind = Exclude<StationLinkKind, 'gate' | 'passage'>;
type StairKind = Extract<StationLinkKind, 'stairs' | 'escalator'>;
const RUN_LIMIT = 12;

export function verticalCuts(ctx: ArchitectureContext) {
  const cuts = new Map<StationLevel['id'], PlanRect[]>();
  for (const link of ctx.dataset.links) {
    const slope = joinsFloors(link, ctx.places, ctx.floorOf);
    if (link.kind !== 'stairs' && link.kind !== 'escalator' && !slope) {
      continue;
    }
    const from = ctx.places.get(link.fromPlaceId);
    const to = ctx.places.get(link.toPlaceId);
    if (!from || !to || from.levelId === to.levelId) {
      continue;
    }
    const a = ctx.elevation(from);
    const b = ctx.elevation(to);
    const upper = a <= b ? to : from;
    const [p, q] = linkPorts(link, from, to);
    const run = Math.hypot(p.x - q.x, p.z - q.z);
    if (run > RUN_LIMIT && !slope) {
      continue;
    }
    const [lower, higher]: [Point3, Point3] =
      a <= b
        ? [
            [p.x, a, p.z],
            [q.x, b, q.z],
          ]
        : [
            [q.x, b, q.z],
            [p.x, a, p.z],
          ];
    const turn = link.kind === 'passage' ? lower : stairTurn(lower, higher, link.kind as StairKind);
    const [x, , z] = higher;
    const dx = turn[0] - x;
    const dz = turn[2] - z;
    // Keep the landing intact. Cut a narrow run behind its upper lip.
    const stride = Math.hypot(dx, dz);
    if (stride < 0.65) {
      continue;
    }
    const factor = Math.min(1, 1.5 / stride);
    const x1 = x + dx * factor;
    const z1 = z + dz * factor;
    const offset = 0.52;
    const list = cuts.get(upper.levelId) ?? [];
    list.push({
      x0: Math.min(x, x1) - offset,
      x1: Math.max(x, x1) + offset,
      z0: Math.min(z, z1) - offset,
      z1: Math.max(z, z1) + offset,
    });
    cuts.set(upper.levelId, list);
  }
  return cuts;
}

export function vertical(
  draw: Brushes,
  kind: VerticalKind,
  start: Point3,
  end: Point3,
  center: Point3,
  both: boolean,
  shown: Point3,
) {
  const stops = both ? [start, end] : [shown];
  for (const [x, y, z] of stops) {
    draw.box('contact', [x, y + 0.012, z], [2.7, 0.014, 2.4], { layer: 'contact' });
    if (kind === 'elevator') {
      for (const dx of [-0.53, 0.53]) {
        draw.box('gateCase', [x + dx, y + 0.66, z], [0.11, 1.32, 0.16]);
      }
      draw.box('vertical', [x, y + 1.31, z], [1.16, 0.15, 0.16], { role: 'liftDoor' });
    } else {
      draw.box('tactile', [x, y + 0.035, z], [0.92, 0.05, 0.22]);
    }
  }
  const [bottom, top] = start[1] <= end[1] ? [start, end] : [end, start];
  const run = Math.hypot(top[0] - bottom[0], top[2] - bottom[2]);
  if (kind === 'elevator') {
    if (both && run < 0.18) {
      const [x, y, z] = center;
      const rise = top[1] - bottom[1];
      draw.box('elevatorGlass', [x, y, z - 0.58], [1.14, rise, 0.075], { layer: 'glass' });
      for (const dx of [-0.57, 0.57]) {
        draw.box('elevatorGlass', [x + dx, y, z], [0.075, rise, 1.15], { layer: 'glass' });
      }
    }
    return;
  }
  const mid = stairTurn(bottom, top, kind);
  if (both && run <= RUN_LIMIT) {
    draw.box(
      kind === 'stairs' ? 'stairs' : 'escalator',
      [mid[0], mid[1] - 0.08, mid[2]],
      [1.06, 0.16, 0.96],
      { role: 'stairLanding' },
    );
    for (const [low, high] of [
      [bottom, mid],
      [mid, top],
    ] as const) {
      const dx = high[0] - low[0];
      const dz = high[2] - low[2];
      const yaw = Math.atan2(dx, dz);
      const length = Math.hypot(dx, dz);
      const rise = high[1] - low[1];
      if (length < 0.1) {
        continue;
      }
      const count = Math.max(3, Math.ceil(rise / 0.28));
      for (let index = 0; index < count; index += 1) {
        const t = (index + 0.5) / count;
        draw.box(
          kind === 'stairs' ? 'stairs' : 'escalator',
          [low[0] + dx * t, low[1] + rise * t - 0.09, low[2] + dz * t],
          [0.93, rise / count + 0.055, length / count + 0.04],
          { yaw },
        );
      }
      draw.bar(
        kind === 'stairs' ? 'stairsSide' : 'escalatorSide',
        [low[0], low[1] - 0.13, low[2]],
        [high[0], high[1] - 0.13, high[2]],
        1.03,
        0.16,
      );
      const sideX = Math.cos(yaw) * 0.51;
      const sideZ = -Math.sin(yaw) * 0.51;
      for (const sign of [-1, 1]) {
        const left: Point3 = [low[0] + sign * sideX, low[1] + 0.64, low[2] + sign * sideZ];
        const right: Point3 = [high[0] + sign * sideX, high[1] + 0.64, high[2] + sign * sideZ];
        draw.bar('railing', left, right, 0.075, 0.095);
        if (kind === 'escalator') {
          if (low === bottom) {
            draw.bar(
              'railing',
              [left[0] - (0.32 * dx) / length, left[1], left[2] - (0.32 * dz) / length],
              left,
              0.075,
              0.095,
            );
          }
          if (high === top) {
            draw.bar(
              'railing',
              right,
              [right[0] + (0.32 * dx) / length, right[1], right[2] + (0.32 * dz) / length],
              0.075,
              0.095,
            );
          }
        }
      }
    }
  }
  if ((both || top === shown) && run <= RUN_LIMIT) {
    const [x, y, z] = top;
    const dx = mid[0] - x;
    const dz = mid[2] - z;
    const yaw = Math.atan2(dx, dz);
    const sx = 0.55 * Math.cos(yaw);
    const sz = -0.55 * Math.sin(yaw);
    const fx = 0.45 * Math.sin(yaw);
    const fz = 0.45 * Math.cos(yaw);
    for (const sign of [-1, 1]) {
      draw.box(
        'vertical',
        [x + sign * sx + fx, y + 0.32, z + sign * sz + fz],
        [0.064, 0.64, 0.93],
        { layer: 'glass', yaw },
      );
    }
    draw.box('vertical', [x + 2 * fx, y + 0.32, z + 2 * fz], [1.1, 0.64, 0.064], {
      layer: 'glass',
      yaw,
    });
  }
}
