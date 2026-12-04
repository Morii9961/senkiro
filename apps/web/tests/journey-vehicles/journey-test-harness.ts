import {
  type ConfirmJourneyRidesInput,
  computeJourneyCoverage,
  countVisitedStations,
  type JourneyAccess,
  type JourneyFailureCode,
  type JourneyQuery,
  type JourneyResult,
  type JourneyRideInput,
  type JourneySnapshot,
  type JourneyWriteReceipt,
  type LineSegmentRef,
  type SkId,
  type TrackGraph,
} from '@senkiro/contracts';
import { kansaiTrackGraph } from '@senkiro/data-kansai';
import {
  getKansaiStationMunicipalityEvidence,
  KANSAI_MUNICIPALITY_VERSION,
} from '@senkiro/data-kansai/municipalities';

/**
 * Explicit test-only in-memory JourneyAccess store fixture.
 * Enforces W0 `JourneyAccess` semantics (idempotent confirmationKey replay,
 * conflict detection, synthetic exclusion, undo history, and real coverage math)
 * for component-level S2/S3 tests without touching P3-S1's SQLite package.
 */
export class MemoryJourneyStoreFixture
  implements
    Pick<JourneyAccess, 'confirmRides' | 'editRide' | 'undoRide' | 'deleteRide' | 'readJourney'>
{
  private entries = new Map<SkId<'ride'>, JourneyRideInput>();
  private history = new Map<SkId<'ride'>, JourneyRideInput | null>();
  private confirmations = new Map<string, { payload: string; rideIds: readonly SkId<'ride'>[] }>();
  private forcedFailure: JourneyFailureCode | null = null;

  constructor(
    private readonly graph: TrackGraph = kansaiTrackGraph,
    seed: readonly JourneyRideInput[] = [],
  ) {
    for (const entry of seed) {
      this.entries.set(entry.ride.id, entry);
    }
  }

  failNextWrite(code: JourneyFailureCode | null): void {
    this.forcedFailure = code;
  }

  seedProbeSynthetic(entry: JourneyRideInput): void {
    this.entries.set(entry.ride.id, entry);
  }

  async confirmRides(input: ConfirmJourneyRidesInput): Promise<JourneyResult<JourneyWriteReceipt>> {
    if (this.forcedFailure) {
      const code = this.forcedFailure;
      this.forcedFailure = null;
      return { ok: false, code, message: `Simulated ${code}` };
    }
    const serialized = JSON.stringify(input.legs);
    const prev = this.confirmations.get(input.confirmationKey);
    if (prev) {
      if (prev.payload === serialized) {
        return { ok: true, value: { rideIds: prev.rideIds } };
      }
      return { ok: false, code: 'CONFLICT', message: 'Conflicting confirmationKey payload' };
    }
    const rideIds: SkId<'ride'>[] = [];
    for (const leg of input.legs) {
      this.history.set(leg.ride.id, null);
      this.entries.set(leg.ride.id, leg);
      rideIds.push(leg.ride.id);
    }
    this.confirmations.set(input.confirmationKey, { payload: serialized, rideIds });
    return { ok: true, value: { rideIds } };
  }

  async editRide(input: JourneyRideInput): Promise<JourneyResult<JourneyWriteReceipt>> {
    if (this.forcedFailure) {
      const code = this.forcedFailure;
      this.forcedFailure = null;
      return { ok: false, code, message: `Simulated ${code}` };
    }
    const existing = this.entries.get(input.ride.id);
    if (!existing) {
      return { ok: false, code: 'NOT_FOUND', message: 'Ride not found' };
    }
    this.history.set(input.ride.id, existing);
    this.entries.set(input.ride.id, {
      ...input,
      ride: {
        ...input.ride,
        createdAt: existing.ride.createdAt,
      },
    });
    return { ok: true, value: { rideIds: [input.ride.id] } };
  }

  async undoRide(rideId: SkId<'ride'>): Promise<JourneyResult<JourneyWriteReceipt>> {
    if (this.forcedFailure) {
      const code = this.forcedFailure;
      this.forcedFailure = null;
      return { ok: false, code, message: `Simulated ${code}` };
    }
    if (!this.history.has(rideId)) {
      return { ok: false, code: 'NOT_FOUND', message: 'No undo history' };
    }
    const prev = this.history.get(rideId);
    this.history.delete(rideId);
    if (prev === null || prev === undefined) {
      this.entries.delete(rideId);
    } else {
      this.entries.set(rideId, prev);
    }
    return { ok: true, value: { rideIds: [rideId] } };
  }

  async deleteRide(rideId: SkId<'ride'>): Promise<JourneyResult<JourneyWriteReceipt>> {
    if (this.forcedFailure) {
      const code = this.forcedFailure;
      this.forcedFailure = null;
      return { ok: false, code, message: `Simulated ${code}` };
    }
    const existing = this.entries.get(rideId);
    if (!existing) {
      return { ok: false, code: 'NOT_FOUND', message: 'Ride not found' };
    }
    this.history.set(rideId, existing);
    this.entries.delete(rideId);
    return { ok: true, value: { rideIds: [rideId] } };
  }

  async readJourney(query: JourneyQuery): Promise<JourneyResult<JourneySnapshot>> {
    const scopedSegments = this.graph.segments.filter((seg) => {
      if (query.operatorIds && !query.operatorIds.includes(seg.operatorId)) {
        return false;
      }
      if (query.lineIds && !seg.railLineIds.some((lid) => query.lineIds?.includes(lid))) {
        return false;
      }
      return true;
    });
    const scopedSegIds = new Set(scopedSegments.map((s) => s.id));

    const eligible = [...this.entries.values()]
      .filter((entry) => entry.ride.provenance.dataNature !== 'synthetic')
      .filter((entry) => {
        if (!query.lineIds && !query.operatorIds) {
          return true;
        }
        return entry.ride.segmentIds.some((sid) => scopedSegIds.has(sid));
      })
      .sort((a, b) => {
        const dateCmp = b.ride.travelDate.localeCompare(a.ride.travelDate);
        return dateCmp !== 0 ? dateCmp : a.ride.id.localeCompare(b.ride.id);
      });

    const riddenSegs = new Set<SkId<'segment'>>();
    const allVisits = [];
    const vehicleIds = new Set<SkId<'vehicle'>>();
    const muniCodes = new Set<string>();
    const prefCodes = new Set<string>();

    for (const entry of eligible) {
      for (const sid of entry.ride.segmentIds) {
        riddenSegs.add(sid);
      }
      for (const v of entry.visits) {
        allVisits.push(v);
        if (v.visitKind !== 'passed_through') {
          const ev = getKansaiStationMunicipalityEvidence(
            v.stationId,
            entry.ride.travelDate,
            KANSAI_MUNICIPALITY_VERSION,
          );
          if (ev) {
            muniCodes.add(ev.municipalityCode);
            prefCodes.add(ev.prefectureCode);
          }
        }
      }
      if (entry.ride.vehicleSeriesId) {
        vehicleIds.add(entry.ride.vehicleSeriesId);
      }
    }

    const coverage = computeJourneyCoverage(scopedSegments, riddenSegs);
    const stationSet = new Set<SkId<'station'>>();
    for (const v of allVisits) {
      if (v.visitKind !== 'passed_through') {
        stationSet.add(v.stationId);
      }
    }

    return {
      ok: true,
      value: {
        query,
        timeline: eligible,
        coverage,
        counts: {
          riddenSegments: coverage.riddenSegments,
          visitedStations: countVisitedStations(allVisits),
          municipalities: muniCodes.size,
          prefectures: prefCodes.size,
          vehicleSeries: vehicleIds.size,
        },
        highlights: {
          segmentIds: [...riddenSegs],
          stationIds: [...stationSet],
          municipalityCodes: [...muniCodes],
          prefectureCodes: [...prefCodes],
          vehicleSeriesIds: [...vehicleIds],
        },
      },
    };
  }
}

export function createTestQuery(overrides: Partial<JourneyQuery> = {}): JourneyQuery {
  return {
    region: 'kansai',
    trackVersion: 'kansai-v1',
    municipalityVersion: KANSAI_MUNICIPALITY_VERSION,
    catalogDate: '2026-12-03',
    ...overrides,
  };
}

export function createSyntheticSpecSegments(): readonly LineSegmentRef[] {
  const kms: (number | null)[] = [1, 1, 2, null, null];
  return kms.map((operatingKm, i) => ({
    id: `sk:segment:kansai:spec-s${i + 1}` as SkId<'segment'>,
    operatingKm,
  }));
}
