/**
 * The few corridor IDs the 2D shell needs in its entry chunk (P3.5-3D-V2-W0-S2, CR-1).
 *
 * Everything else about a corridor (`coverage.ts`, the entry card, the return snapshot, the
 * Shinjuku bridge, the overlay) loads on demand. `coverage.ts` re-exports these constants,
 * and its `CORRIDOR_COVERAGE` table is built from them, so the two cannot disagree on IDs.
 */
import type { AppRegion, SkId } from '@senkiro/contracts';

export const SHIN_OKUBO_STATION_ID: SkId<'station'> = 'sk:station:kanto:jr-east-shin-okubo';
export const SHINJUKU_PLATFORM_13_14_ID: SkId<'place'> = 'sk:place:shinjuku:jr-east-shinjuku-13-14';
export const TOKYO_CORE_SANDBOX_CORRIDOR_ID = 'tokyo-core-sandbox';

/** Departure stations that show a 3D corridor entry card, per region. */
const CORRIDOR_ENTRY_STATIONS: Readonly<Partial<Record<AppRegion, readonly string[]>>> = {
  kanto: [SHIN_OKUBO_STATION_ID],
};

/** Whether the Atlas entry for this station shows a 3D corridor entry card. */
export function hasCorridorEntry(stationId: string, region: AppRegion): boolean {
  return CORRIDOR_ENTRY_STATIONS[region]?.includes(stationId) ?? false;
}
