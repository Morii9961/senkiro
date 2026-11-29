import type { StationPlace } from '@senkiro/contracts';
import { linkPorts } from '../../planGeometry.ts';
import type { Point3 } from '../shape.ts';
import type { ArchitectureContext, Brushes } from './context.ts';

export function platformFittings(
  draw: Brushes,
  place: StationPlace,
  top: number,
  ctx: ArchitectureContext,
) {
  const ports = ctx.dataset.links.flatMap((link) => {
    const otherId =
      link.fromPlaceId === place.id
        ? link.toPlaceId
        : link.toPlaceId === place.id
          ? link.fromPlaceId
          : null;
    const other = otherId && ctx.places.get(otherId);
    return other ? [linkPorts(link, place, other)[0]] : [];
  });
  for (const { x0, x1, z0, z1 } of place.footprint) {
    if (Math.min(x1 - x0, z1 - z0) < 1.4) {
      continue;
    }
    const alongX = x1 - x0 >= z1 - z0;
    const length = alongX ? x1 - x0 : z1 - z0;
    for (let s = 2; s < length - 1.7; s += 6) {
      const x = alongX ? x0 + s : (x0 + x1) / 2;
      const z = alongX ? (z0 + z1) / 2 : z0 + s;
      if (ports.some((p) => Math.hypot(p.x - x, p.z - z) < 1.8)) {
        continue;
      }
      const yaw = alongX ? 0 : Math.PI / 2;
      draw.box('column', [x, top + 0.89, z], [0.19, 1.78, 0.19], { role: 'fitting' });
      draw.box('gateCase', [x, top + 1.75, z], [0.86, 0.23, 0.14], { yaw });
      const seat: Point3 = alongX ? [x + 0.66, top + 0.35, z] : [x, top + 0.35, z + 0.66];
      draw.box('stairsSide', seat, [0.9, 0.16, 0.39], { yaw });
      draw.box('column', [seat[0], top + 0.13, seat[2]], [0.53, 0.27, 0.24], { yaw });
    }
  }
}
