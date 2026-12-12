/**
 * Test seam for the footprint E2E (P3.5-W4-S5). Only when a test sets
 * `__SENKIRO_FOOTPRINT_DEBUG__` before the page loads does the Journey page put a seeding
 * function on `__SENKIRO_FOOTPRINT_SEED__`: it confirms manual rides through the same
 * `JourneyAccess.confirmRides` the ride composer uses, so the footprint is tested without
 * depending on the composer's screens.
 */
import type { JourneyAccess, SkId, TrackGraph } from '@senkiro/contracts';
import {
  buildManualRideLeg,
  listLineOrderedSegments,
} from '../../journey/manual-segment-builder.ts';

/** Opt-in flag a test sets before load (also exposes the live map). */
export const FOOTPRINT_DEBUG_GLOBAL = '__SENKIRO_FOOTPRINT_DEBUG__';
export const FOOTPRINT_MAP_GLOBAL = '__SENKIRO_FOOTPRINT_MAP__';
export const FOOTPRINT_SEED_GLOBAL = '__SENKIRO_FOOTPRINT_SEED__';

export interface FootprintSeedRide {
  readonly lineId: string;
  /** Index of the first segment in the line's station order. */
  readonly from: number;
  readonly count: number;
  readonly travelDate: string;
}

export function installFootprintSeed(
  access: JourneyAccess,
  graph: TrackGraph,
  onSeeded: () => Promise<void>,
): () => void {
  if (Reflect.get(globalThis, FOOTPRINT_DEBUG_GLOBAL) !== true) {
    return () => undefined;
  }
  let serial = 0;
  const stamp = Date.now().toString(36);
  const seed = async (rides: readonly FootprintSeedRide[]): Promise<number> => {
    let confirmed = 0;
    for (const ride of rides) {
      const lineId = ride.lineId as SkId<'line'>;
      const segments = listLineOrderedSegments(graph, lineId).slice(
        ride.from,
        ride.from + ride.count,
      );
      serial += 1;
      const built = buildManualRideLeg({
        graph,
        rideId: `sk:ride:kansai:footprint-e2e-${stamp}-${serial}` as SkId<'ride'>,
        travelDate: ride.travelDate,
        selectedSegmentIds: segments.map(({ id }) => id),
        direction: 'forward',
        primaryLineId: lineId,
        vehicleSeriesId: null,
        farePaidYen: null,
      });
      if (!built.ok) {
        throw new Error(`footprint seed: ${built.reason} on ${ride.lineId}`);
      }
      const result = await access.confirmRides({
        confirmationKey: `footprint-e2e-${stamp}-${serial}`,
        travelDate: ride.travelDate,
        legs: [built.input],
      });
      if (!result.ok) {
        throw new Error(`footprint seed: ${result.code}`);
      }
      confirmed += 1;
    }
    await onSeeded();
    return confirmed;
  };
  Reflect.set(globalThis, FOOTPRINT_SEED_GLOBAL, seed);
  return () => {
    if (Reflect.get(globalThis, FOOTPRINT_SEED_GLOBAL) === seed) {
      Reflect.deleteProperty(globalThis, FOOTPRINT_SEED_GLOBAL);
    }
  };
}
