import type { StationHeroAnchor } from '@senkiro/city-3d-core';
import type { TrackSegment } from '@senkiro/contracts';
import { ELIGIBLE_RIDE_SQL } from '@senkiro/local-db';
import type { RiddenSegment } from '@senkiro/world-3d-runtime';
import type { WorldCorridor } from '../../features/rail-3d/world-corridors.ts';
import { acquireLocalDb, releaseLocalDb } from '../../slots/adapters/local-db-probe.tsx';

export interface RiddenRow {
  readonly segmentId: string;
  readonly direction: string;
}

/**
 * Turns saved ride rows into stretches between this city's stations. A row whose segment is on
 * another line, or outside the city, contributes nothing; a ride of unknown direction lights both.
 */
export function riddenSegments(
  rows: readonly RiddenRow[],
  segments: readonly Pick<TrackSegment, 'id' | 'fromStationId' | 'toStationId' | 'railLineIds'>[],
  anchors: readonly Pick<StationHeroAnchor, 'anchorId' | 'stationRef'>[],
  lineId: NonNullable<WorldCorridor['ridesOf']>['lineId'],
): RiddenSegment[] {
  const byId = new Map(segments.map((s) => [s.id as string, s]));
  const anchorOf = new Map(anchors.map((a) => [a.stationRef, a.anchorId]));
  const rides = new Map<string, { fromAnchorId: string; toAnchorId: string; rides: number }>();
  const add = (from: string, to: string) => {
    const key = `${from}>${to}`;
    const entry = rides.get(key) ?? { fromAnchorId: from, toAnchorId: to, rides: 0 };
    entry.rides += 1;
    rides.set(key, entry);
  };
  for (const row of rows) {
    const segment = byId.get(row.segmentId);
    const from = segment && anchorOf.get(segment.fromStationId);
    const to = segment && anchorOf.get(segment.toStationId);
    if (!segment?.railLineIds.includes(lineId) || !from || !to) {
      continue;
    }
    if (row.direction !== 'reverse') {
      add(from, to);
    }
    if (row.direction !== 'forward') {
      add(to, from);
    }
  }
  return [...rides.values()];
}

const ATLAS = {
  kansai: () => import('../../slots/adapters/atlas-kansai.ts').then((m) => m.kansaiAtlasBundle),
  kanto: () => import('../../slots/adapters/atlas-kanto.ts').then((m) => m.kantoPreviewAtlasBundle),
};

export type RiddenRead =
  | { readonly source: 'local_sqlite'; readonly segments: readonly RiddenSegment[] }
  | { readonly source: 'unavailable'; readonly segments: readonly [] };

/** Read-only: the person's own confirmed rides, or an honest "unavailable". */
export async function readRiddenSegments(
  { region, lineId }: NonNullable<WorldCorridor['ridesOf']>,
  anchors: readonly StationHeroAnchor[],
): Promise<RiddenRead> {
  let acquired = false;
  try {
    const { driver } = await acquireLocalDb();
    acquired = true;
    const rows = await driver.execute(
      `SELECT rs.segment_id, rs.direction
         FROM ride_segments AS rs
         JOIN ride_records AS rr ON rr.id = rs.ride_id
        WHERE ${ELIGIBLE_RIDE_SQL}
          AND rs.segment_id LIKE 'sk:segment:${region}:%'`,
    );
    if (rows.length === 0) {
      return { source: 'local_sqlite', segments: [] };
    }
    const atlas = await ATLAS[region]();
    return {
      source: 'local_sqlite',
      segments: riddenSegments(
        rows.map((r) => ({ segmentId: String(r[0]), direction: String(r[1]) })),
        atlas.trackGraph.segments,
        anchors,
        lineId,
      ),
    };
  } catch {
    return { source: 'unavailable', segments: [] };
  } finally {
    if (acquired) {
      releaseLocalDb();
    }
  }
}
