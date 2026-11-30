import type { PlanRect, StationPlace } from '@senkiro/contracts';
import { type Brushes, deckTop } from './context.ts';

function subtract(part: PlanRect, cut: PlanRect): PlanRect[] {
  const x0 = Math.max(part.x0, cut.x0);
  const x1 = Math.min(part.x1, cut.x1);
  const z0 = Math.max(part.z0, cut.z0);
  const z1 = Math.min(part.z1, cut.z1);
  if (x1 <= x0 || z1 <= z0) {
    return [part];
  }
  return [
    { ...part, x1: x0 },
    { ...part, x0: x1 },
    { x0, x1, z0: part.z0, z1: z0 },
    { x0, x1, z0: z1, z1: part.z1 },
  ].filter((r) => r.x1 - r.x0 > 0.001 && r.z1 - r.z0 > 0.001);
}

export function slabs(
  draw: Brushes,
  place: StationPlace,
  elevation: number,
  openings: readonly PlanRect[],
) {
  const tone =
    place.kind === 'platform'
      ? 'platform'
      : place.fareZone.startsWith('paid:')
        ? 'paid'
        : place.fareZone === 'roadway'
          ? 'roadway'
          : 'unpaid';
  const top = deckTop(place);
  for (const r of openings.reduce(
    (parts, cut) => parts.flatMap((part) => subtract(part, cut)),
    [...place.footprint],
  )) {
    draw.box(
      tone,
      [(r.x0 + r.x1) / 2, elevation + (top - 0.35) / 2, (r.z0 + r.z1) / 2],
      [r.x1 - r.x0, top + 0.35, r.z1 - r.z0],
      { role: 'deck', fareZone: place.fareZone },
    );
  }
}

export function entrance(draw: Brushes, place: StationPlace, top: number) {
  const { x, z } = place.anchor;
  for (const dx of [-0.44, 0.44]) {
    draw.box('gateCase', [x + dx, top + 0.55, z], [0.12, 1.1, 0.18]);
  }
  draw.box('entrance', [x, top + 1.1, z], [1.01, 0.2, 0.21]);
}
