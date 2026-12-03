import {
  type AppTheme,
  computeJourneyCoverage,
  type JourneyCoverage,
  type JourneyRideInput,
  type JourneySnapshot,
  type LocalizedNames,
  type SkId,
  type TrackGraph,
  type TrackSegment,
} from '@senkiro/contracts';
import {
  getKansaiStationMunicipalityEvidence,
  KANSAI_MUNICIPALITY_VERSION,
  kansaiMunicipalities,
  kansaiStationMunicipalityCodes,
  type loadKansaiMunicipalityBoundaries,
  unresolvedKansaiStationMunicipalities,
} from '@senkiro/data-kansai/municipalities';

export type AtlasJourneyViewMode = 'line' | 'operator' | 'municipality';

export type MunicipalityBoundaryMap = Awaited<ReturnType<typeof loadKansaiMunicipalityBoundaries>>;

export interface SegmentLightingEvidence {
  readonly segment: TrackSegment;
  readonly lit: boolean;
  readonly rides: readonly JourneyRideInput[];
}

export interface MunicipalityLightingEvidence {
  readonly municipalityCode: string;
  readonly names: LocalizedNames;
  readonly prefectureCode: string;
  readonly firstVisitedAt: string;
  readonly triggeringRides: readonly {
    readonly rideId: SkId<'ride'>;
    readonly travelDate: string;
    readonly stationId: SkId<'station'>;
  }[];
}

export interface UnresolvedVisitEvidence {
  readonly stationId: SkId<'station'>;
  readonly travelDate: string;
  readonly rideId: SkId<'ride'>;
  readonly reason: 'expired-kyoto-ward' | 'ambiguous-or-edge' | 'out-of-version';
  readonly candidateCodes: readonly string[];
}

export interface AtlasLightingState {
  readonly scopedSegments: readonly TrackSegment[];
  readonly scopedCoverage: JourneyCoverage;
  readonly litSegmentIds: ReadonlySet<SkId<'segment'>>;
  readonly segmentEvidence: ReadonlyMap<SkId<'segment'>, SegmentLightingEvidence>;
  readonly litMunicipalities: ReadonlyMap<string, MunicipalityLightingEvidence>;
  readonly unresolvedVisits: readonly UnresolvedVisitEvidence[];
}

export function computeAtlasLightingState(
  trackGraph: TrackGraph,
  snapshot: JourneySnapshot,
  filter: {
    readonly mode: AtlasJourneyViewMode;
    readonly lineId?: SkId<'line'> | null;
    readonly operatorId?: SkId<'operator'> | null;
  },
): AtlasLightingState {
  const scopedSegments = trackGraph.segments.filter((segment) => {
    const { catalogDate } = snapshot.query;
    if (
      (segment.validFrom && segment.validFrom > catalogDate) ||
      (segment.validTo && segment.validTo <= catalogDate)
    ) {
      return false;
    }
    if (filter.mode === 'line' && filter.lineId) {
      return segment.railLineIds.includes(filter.lineId);
    }
    if (filter.mode === 'operator' && filter.operatorId) {
      return segment.operatorId === filter.operatorId;
    }
    return true;
  });

  // Strict segment-ID highlight rule: never infer lit segments from lineId/operatorId.
  const litSegmentIds = new Set<SkId<'segment'>>(snapshot.highlights.segmentIds);
  const scopedCoverage = computeJourneyCoverage(scopedSegments, litSegmentIds);

  const ridesBySegment = new Map<SkId<'segment'>, JourneyRideInput[]>();
  for (const entry of snapshot.timeline) {
    for (const segId of entry.ride.segmentIds) {
      const list = ridesBySegment.get(segId) ?? [];
      list.push(entry);
      ridesBySegment.set(segId, list);
    }
  }

  const segmentEvidence = new Map<SkId<'segment'>, SegmentLightingEvidence>();
  for (const seg of trackGraph.segments) {
    segmentEvidence.set(seg.id, {
      segment: seg,
      lit: litSegmentIds.has(seg.id),
      rides: ridesBySegment.get(seg.id) ?? [],
    });
  }

  // Municipality evidence resolved strictly by each countable visit's ride.travelDate
  const unresolvedIndex = new Map(
    unresolvedKansaiStationMunicipalities.map((row) => [row.stationId, row]),
  );
  const validatedCodes = new Set(snapshot.highlights.municipalityCodes);
  const litMunicipalities = new Map<string, MunicipalityLightingEvidence>();
  const unresolvedVisits: UnresolvedVisitEvidence[] = [];

  for (const entry of snapshot.timeline) {
    for (const visit of entry.visits) {
      if (visit.visitKind === 'passed_through') {
        continue;
      }
      const evidence = getKansaiStationMunicipalityEvidence(
        visit.stationId,
        entry.ride.travelDate,
        KANSAI_MUNICIPALITY_VERSION,
      );
      if (evidence && validatedCodes.has(evidence.municipalityCode)) {
        const existing = litMunicipalities.get(evidence.municipalityCode);
        const trigger = {
          rideId: entry.ride.id,
          travelDate: entry.ride.travelDate,
          stationId: visit.stationId,
        };
        if (!existing) {
          litMunicipalities.set(evidence.municipalityCode, {
            municipalityCode: evidence.municipalityCode,
            names: evidence.names,
            prefectureCode: evidence.prefectureCode,
            firstVisitedAt: entry.ride.travelDate,
            triggeringRides: [trigger],
          });
        } else {
          const earliest =
            entry.ride.travelDate.localeCompare(existing.firstVisitedAt) < 0
              ? entry.ride.travelDate
              : existing.firstVisitedAt;
          litMunicipalities.set(evidence.municipalityCode, {
            ...existing,
            firstVisitedAt: earliest,
            triggeringRides: [...existing.triggeringRides, trigger],
          });
        }
      } else if (!evidence) {
        const staticCode = kansaiStationMunicipalityCodes.get(visit.stationId);
        const entryInfo = staticCode ? kansaiMunicipalities.get(staticCode) : undefined;
        const unresolvedRow = unresolvedIndex.get(visit.stationId);
        const isExpiredKyoto =
          entryInfo !== undefined &&
          entryInfo.validTo !== null &&
          entry.ride.travelDate >= entryInfo.validTo;
        unresolvedVisits.push({
          stationId: visit.stationId,
          travelDate: entry.ride.travelDate,
          rideId: entry.ride.id,
          reason: isExpiredKyoto
            ? 'expired-kyoto-ward'
            : unresolvedRow
              ? 'ambiguous-or-edge'
              : 'out-of-version',
          candidateCodes: isExpiredKyoto && staticCode ? [staticCode] : [],
        });
      }
    }
  }

  return {
    scopedSegments,
    scopedCoverage,
    litSegmentIds,
    segmentEvidence,
    litMunicipalities,
    unresolvedVisits,
  };
}

/**
 * MapLibre GL overlay specification for W2 integration onto `AtlasMapView`
 * without modifying `AtlasMapView.tsx` during Wave 1.
 */
export const ATLAS_JOURNEY_LIT_LAYER_ID = 'sk-journey-lit-segments';
export const ATLAS_JOURNEY_HALO_LAYER_ID = 'sk-journey-lit-halo';
export const ATLAS_JOURNEY_MUNI_SOURCE_ID = 'sk-journey-municipalities';
export const ATLAS_JOURNEY_MUNI_FILL_LAYER_ID = 'sk-journey-municipality-fill';

export function buildAtlasJourneyOverlayPaint(
  snapshot: JourneySnapshot,
  theme: AppTheme,
): {
  readonly litSegmentIds: readonly SkId<'segment'>[];
  readonly litMunicipalityCodes: readonly string[];
  readonly accentColor: string;
  readonly haloColor: string;
  readonly dimOpacity: number;
} {
  return {
    litSegmentIds: snapshot.highlights.segmentIds,
    litMunicipalityCodes: snapshot.highlights.municipalityCodes,
    accentColor: theme === 'dark' ? '#ff8a65' : '#b8432a',
    haloColor: theme === 'dark' ? '#ffd0bf' : '#ffffff',
    dimOpacity: 0.28,
  };
}
