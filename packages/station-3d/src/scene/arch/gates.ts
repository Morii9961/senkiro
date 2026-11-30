import type { StationLink, StationPlace } from '@senkiro/contracts';
import { footprintBounds } from '../../planGeometry.ts';
import type { Point3 } from '../shape.ts';
import type { Brushes } from './context.ts';

function across(a: StationPlace, b: StationPlace): [number, number] {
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

export function gates(
  draw: Brushes,
  link: StationLink,
  a: StationPlace,
  b: StationPlace,
  [x, y, z]: Point3,
) {
  const [wx, wz] = across(a, b);
  const yaw = wx ? 0 : Math.PI / 2;
  const signal = link.gateKind === 'transfer' ? 'transferGate' : 'gate';
  const outward = Math.sign(wz * (b.anchor.x - a.anchor.x) + wx * (b.anchor.z - a.anchor.z));
  const readers =
    link.direction === 'forward' && a.fareZone.startsWith('paid:') && b.fareZone === 'unpaid'
      ? [-outward]
      : [-1, 1];
  draw.box('contact', [x, y + 0.012, z], [3.5, 0.013, 2.6], { layer: 'contact', yaw });
  for (let body = -2; body <= 2; body += 1) {
    const bx = x + wx * body * 0.69;
    const bz = z + wz * body * 0.69;
    draw.box('gateCase', [bx, y + 0.4, bz], [0.22, 0.8, 0.84], { yaw });
    for (const side of readers) {
      draw.box(
        'concreteEdge',
        [bx + wz * side * 0.24, y + 0.815, bz + wx * side * 0.24],
        [0.17, 0.038, 0.21],
        { yaw },
      );
    }
    if (body < 2) {
      draw.box(signal, [bx + wx * 0.345, y + 0.49, bz + wz * 0.345], [0.42, 0.17, 0.075], { yaw });
    }
  }
}
