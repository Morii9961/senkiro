import type { PlanRect, PlatformSide, StationPlace } from '@senkiro/contracts';
import type { Point3 } from '../shape.ts';
import type { Brushes } from './context.ts';

function edge(rect: PlanRect, side: PlatformSide, y: number, offset = 0): [Point3, Point3] {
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

export function platforms(draw: Brushes, place: StationPlace, base: number, top: number) {
  for (const rect of place.footprint) {
    for (const track of place.tracks ?? []) {
      const side = track.side;
      if (!side) {
        continue;
      }
      const hasNeighbor = place.footprint.some(
        (r) =>
          r !== rect &&
          ((((side === 'z-' && r.z1 === rect.z0) || (side === 'z+' && r.z0 === rect.z1)) &&
            r.x0 < rect.x1 &&
            rect.x0 < r.x1) ||
            (((side === 'x-' && r.x1 === rect.x0) || (side === 'x+' && r.x0 === rect.x1)) &&
              r.z0 < rect.z1 &&
              rect.z0 < r.z1)),
      );
      if (hasNeighbor) {
        continue;
      }
      draw.bar('trackBed', ...edge(rect, side, base - 0.22, 0.69), 1.02, 0.14);
      for (const offset of [0.38, 0.99]) {
        draw.bar('track', ...edge(rect, side, base - 0.08, offset), 0.11, 0.13);
      }
      draw.bar('concreteEdge', ...edge(rect, side, top + 0.02, -0.12), 0.18, 0.04);
      draw.bar('tactile', ...edge(rect, side, top + 0.034, -0.34), 0.14, 0.048);
      if (track.platformDoors?.status === 'installed') {
        draw.bar('platformDoor', ...edge(rect, side, top + 0.28, -0.14), 0.12, 0.56);
      }
    }
    const end = place.terminus?.end;
    if (end) {
      const outer = end === 'x-' ? 'x0' : end === 'x+' ? 'x1' : end === 'z-' ? 'z0' : 'z1';
      const isOuter = place.footprint.every((r) =>
        end.endsWith('-') ? r[outer] >= rect[outer] : r[outer] <= rect[outer],
      );
      if (isOuter) {
        draw.bar('bufferStop', ...edge(rect, end, top + 0.21, -0.09), 0.18, 0.42);
      }
    }
  }
}
