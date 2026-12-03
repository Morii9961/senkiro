import {
  type JourneyRideInput,
  makeLocalizedNames,
  type RideRecord,
  type RideSegment,
  type SkId,
  type StationMunicipalityEvidence,
  type TrackGraph,
  type TrackSegment,
  type VisitedStation,
} from '@senkiro/contracts';
import {
  getKansaiStationMunicipalityEvidence,
  KANSAI_MUNICIPALITY_VERSION,
} from '@senkiro/data-kansai/municipalities';
import type { RideDraft } from '../route/ride-draft.ts';

export type TravelDirection = 'forward' | 'reverse';

export interface OrderedSegmentChainResult {
  readonly contiguous: boolean;
  readonly chains: readonly (readonly TrackSegment[])[];
  readonly orderedSegments: readonly TrackSegment[];
  readonly originStationId: SkId<'station'> | null;
  readonly destinationStationId: SkId<'station'> | null;
  readonly stationOrder: readonly SkId<'station'>[];
  readonly knownKm: number;
  readonly unknownKmCount: number;
  readonly lineIds: readonly SkId<'line'>[];
}

export interface ReviewLegItem {
  readonly key: string;
  readonly sourceKind: 'draft' | 'missing-segments';
  readonly include: boolean;
  readonly legId: string | null;
  readonly lineId: SkId<'line'> | null;
  readonly segmentIds: readonly SkId<'segment'>[];
  readonly direction: TravelDirection;
  readonly farePaidYen: number | null;
  readonly vehicleSeriesId: SkId<'vehicle'> | null;
  readonly trainNumber: string | null;
  readonly notes: string | null;
}

export interface ConfirmationSession {
  readonly confirmationKey: string;
  readonly rideIds: readonly SkId<'ride'>[];
}

export function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const parsed = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export function allocateConfirmationSession(legCount: number): ConfirmationSession {
  const randomSlug =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().toLowerCase()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  const confirmationKey = `conf-${randomSlug}`;
  const rideIds: SkId<'ride'>[] = [];
  for (let i = 0; i < legCount; i += 1) {
    rideIds.push(`sk:ride:kansai:${randomSlug}-leg-${i + 1}`);
  }
  return { confirmationKey, rideIds };
}

/**
 * Returns segments belonging to `lineId` ordered cleanly along station adjacency.
 */
export function listLineOrderedSegments(
  graph: TrackGraph,
  lineId: SkId<'line'>,
): readonly TrackSegment[] {
  const lineSegments = graph.segments.filter((segment) => segment.railLineIds.includes(lineId));
  if (lineSegments.length <= 1) {
    return lineSegments;
  }

  const adj = new Map<string, TrackSegment[]>();
  for (const seg of lineSegments) {
    const listA = adj.get(seg.fromStationId) ?? [];
    listA.push(seg);
    adj.set(seg.fromStationId, listA);
    const listB = adj.get(seg.toStationId) ?? [];
    listB.push(seg);
    adj.set(seg.toStationId, listB);
  }

  // Prefer starting at a degree-1 endpoint so linear routes stay in true geographic order.
  const endpoint = [...adj.entries()].find(([, list]) => list.length === 1)?.[0];
  const remaining = new Set(lineSegments.map((seg) => seg.id));
  const ordered: TrackSegment[] = [];

  const walkFrom = (startStation: string) => {
    let cursor = startStation;
    while (true) {
      const candidates = (adj.get(cursor) ?? []).filter((seg) => remaining.has(seg.id));
      const next = candidates[0];
      if (!next) {
        break;
      }
      remaining.delete(next.id);
      ordered.push(next);
      cursor = next.fromStationId === cursor ? next.toStationId : next.fromStationId;
    }
  };

  if (endpoint) {
    walkFrom(endpoint);
  }
  for (const seg of lineSegments) {
    if (remaining.has(seg.id)) {
      walkFrom(seg.fromStationId);
    }
  }
  return ordered;
}

function orientSegmentPair(
  first: TrackSegment,
  second: TrackSegment,
  direction: TravelDirection,
): { firstEnd: SkId<'station'>; shared: SkId<'station'> } | null {
  const firstStations = [first.fromStationId, first.toStationId] as const;
  const secondStations = new Set([second.fromStationId, second.toStationId]);
  const shared = firstStations.find((s) => secondStations.has(s));
  if (!shared) {
    return null;
  }
  const firstEnd = first.fromStationId === shared ? first.toStationId : first.fromStationId;
  if (direction === 'reverse') {
    return { firstEnd, shared };
  }
  return { firstEnd, shared };
}

/**
 * Checks whether a subset of TrackSegments forms one contiguous path and computes
 * directed station traversal, line IDs, and known/unknown operating km.
 */
export function analyzeSegmentSelection(
  graph: TrackGraph,
  selectedIds: readonly SkId<'segment'>[],
  direction: TravelDirection,
): OrderedSegmentChainResult {
  const byId = new Map(graph.segments.map((seg) => [seg.id, seg]));
  const selectedUnique: TrackSegment[] = [];
  const seen = new Set<string>();
  for (const id of selectedIds) {
    if (seen.has(id)) {
      continue;
    }
    const seg = byId.get(id);
    if (seg) {
      seen.add(id);
      selectedUnique.push(seg);
    }
  }

  if (selectedUnique.length === 0) {
    return {
      contiguous: false,
      chains: [],
      orderedSegments: [],
      originStationId: null,
      destinationStationId: null,
      stationOrder: [],
      knownKm: 0,
      unknownKmCount: 0,
      lineIds: [],
    };
  }

  // Group into contiguous chains using adjacency graph
  const adj = new Map<string, TrackSegment[]>();
  for (const seg of selectedUnique) {
    const a = adj.get(seg.fromStationId) ?? [];
    a.push(seg);
    adj.set(seg.fromStationId, a);
    const b = adj.get(seg.toStationId) ?? [];
    b.push(seg);
    adj.set(seg.toStationId, b);
  }

  const unused = new Set(selectedUnique.map((seg) => seg.id));
  const chains: TrackSegment[][] = [];

  for (const seed of selectedUnique) {
    if (!unused.has(seed.id)) {
      continue;
    }
    // BFS to gather connected component
    const component = new Set<TrackSegment>();
    const queue = [seed];
    unused.delete(seed.id);
    while (queue.length > 0) {
      const cur = queue.shift();
      if (!cur) {
        continue;
      }
      component.add(cur);
      for (const end of [cur.fromStationId, cur.toStationId]) {
        for (const neighbor of adj.get(end) ?? []) {
          if (unused.has(neighbor.id)) {
            unused.delete(neighbor.id);
            queue.push(neighbor);
          }
        }
      }
    }

    // Check simple path property (degree <= 2 for every station in component, <= 2 endpoints)
    const compDeg = new Map<string, TrackSegment[]>();
    for (const seg of component) {
      const la = compDeg.get(seg.fromStationId) ?? [];
      la.push(seg);
      compDeg.set(seg.fromStationId, la);
      const lb = compDeg.get(seg.toStationId) ?? [];
      lb.push(seg);
      compDeg.set(seg.toStationId, lb);
    }
    const startStation =
      [...compDeg.entries()].find(([, list]) => list.length === 1)?.[0] ?? seed.fromStationId;

    const chain: TrackSegment[] = [];
    const compUnused = new Set(component);
    let cursor = startStation;
    while (compUnused.size > 0) {
      const next = (compDeg.get(cursor) ?? []).find((seg) => compUnused.has(seg));
      if (!next) {
        break;
      }
      compUnused.delete(next);
      chain.push(next);
      cursor = next.fromStationId === cursor ? next.toStationId : next.fromStationId;
    }
    // If branching exists so compUnused isn't empty, push remaining segments as separate pieces
    for (const leftover of compUnused) {
      chains.push([leftover]);
    }
    if (chain.length > 0) {
      chains.push(chain);
    }
  }

  const primaryChain = chains[0] ?? [];
  const orientedChain = direction === 'reverse' ? [...primaryChain].reverse() : [...primaryChain];
  const contiguous = chains.length === 1;

  // Derive station sequence for the ordered segments
  const stationOrder: SkId<'station'>[] = [];
  if (orientedChain.length === 1) {
    const only = orientedChain[0];
    if (only) {
      if (direction === 'forward') {
        stationOrder.push(only.fromStationId, only.toStationId);
      } else {
        stationOrder.push(only.toStationId, only.fromStationId);
      }
    }
  } else if (orientedChain.length >= 2) {
    const first = orientedChain[0];
    const second = orientedChain[1];
    if (first && second) {
      const pair = orientSegmentPair(first, second, direction);
      if (pair) {
        stationOrder.push(pair.firstEnd, pair.shared);
        let cursor: SkId<'station'> = pair.shared;
        for (let i = 1; i < orientedChain.length; i += 1) {
          const seg = orientedChain[i];
          if (!seg) {
            continue;
          }
          const nextStation = seg.fromStationId === cursor ? seg.toStationId : seg.fromStationId;
          stationOrder.push(nextStation);
          cursor = nextStation;
        }
      }
    }
  }

  let knownKm = 0;
  let unknownKmCount = 0;
  const lineIdSet = new Set<SkId<'line'>>();
  for (const seg of selectedUnique) {
    if (seg.operatingKm === null) {
      unknownKmCount += 1;
    } else {
      knownKm += seg.operatingKm;
    }
    for (const lid of seg.railLineIds) {
      lineIdSet.add(lid);
    }
  }

  return {
    contiguous,
    chains: chains.map((c) => (direction === 'reverse' ? [...c].reverse() : c)),
    orderedSegments: orientedChain,
    originStationId: stationOrder[0] ?? null,
    destinationStationId: stationOrder[stationOrder.length - 1] ?? null,
    stationOrder,
    knownKm: Number(knownKm.toFixed(2)),
    unknownKmCount,
    lineIds: [...lineIdSet],
  };
}

export interface BuildManualRideLegParams {
  readonly graph: TrackGraph;
  readonly rideId: SkId<'ride'>;
  readonly travelDate: string;
  readonly selectedSegmentIds: readonly SkId<'segment'>[];
  readonly direction: TravelDirection;
  readonly primaryLineId: SkId<'line'> | null;
  readonly vehicleSeriesId: SkId<'vehicle'> | null;
  readonly trainNumber?: string | null;
  readonly farePaidYen: number | null;
  readonly notes?: string | null;
  readonly existingRide?: RideRecord;
  readonly timestamp?: string;
}

export type BuildManualRideLegResult =
  | { ok: true; input: JourneyRideInput; analysis: OrderedSegmentChainResult }
  | {
      ok: false;
      reason: 'invalid-date' | 'empty-segments' | 'non-contiguous' | 'invalid-fare';
      analysis: OrderedSegmentChainResult;
    };

export function buildManualRideLeg(params: BuildManualRideLegParams): BuildManualRideLegResult {
  const analysis = analyzeSegmentSelection(
    params.graph,
    params.selectedSegmentIds,
    params.direction,
  );
  if (!isValidIsoDate(params.travelDate)) {
    return { ok: false, reason: 'invalid-date', analysis };
  }
  if (analysis.orderedSegments.length === 0) {
    return { ok: false, reason: 'empty-segments', analysis };
  }
  if (!analysis.contiguous || !analysis.originStationId || !analysis.destinationStationId) {
    return { ok: false, reason: 'non-contiguous', analysis };
  }
  if (
    params.farePaidYen !== null &&
    (!Number.isFinite(params.farePaidYen) || params.farePaidYen < 0)
  ) {
    return { ok: false, reason: 'invalid-fare', analysis };
  }

  const nowIso = params.timestamp ?? new Date().toISOString();
  const ride: RideRecord = {
    id: params.existingRide?.id ?? params.rideId,
    travelDate: params.travelDate,
    originStationId: analysis.originStationId,
    destinationStationId: analysis.destinationStationId,
    segmentIds: analysis.orderedSegments.map((seg) => seg.id),
    lineId: params.primaryLineId ?? analysis.lineIds[0] ?? null,
    vehicleSeriesId: params.vehicleSeriesId,
    trainNumber: params.trainNumber ?? null,
    farePaidYen: params.farePaidYen,
    notes: params.notes?.trim() ? params.notes.trim() : null,
    externalIds: params.existingRide?.externalIds ?? {},
    names: params.existingRide?.names ?? makeLocalizedNames(),
    provenance: {
      sourceIds: ['sk:source:user:self-reported'],
      dataNature: 'unknown',
      lastVerifiedAt: null,
      note: 'User self-reported manual ride entry.',
    },
    validFrom: null,
    validTo: null,
    createdAt: params.existingRide?.createdAt ?? nowIso,
    updatedAt: nowIso,
  };

  const segments: RideSegment[] = analysis.orderedSegments.map((seg) => ({
    rideId: ride.id,
    segmentId: seg.id,
    direction: params.direction,
    operatingKm: seg.operatingKm,
  }));

  // Invariant 6: only origin & destination are boarded/alighted; intermediate stations are passed_through.
  const visits: VisitedStation[] = analysis.stationOrder.map((stationId, idx) => ({
    rideId: ride.id,
    stationId,
    visitKind:
      idx === 0
        ? 'boarded'
        : idx === analysis.stationOrder.length - 1
          ? 'alighted'
          : 'passed_through',
  }));

  const municipalities: StationMunicipalityEvidence[] = [];
  const seenMuniStations = new Set<string>();
  for (const visit of visits) {
    if (visit.visitKind === 'passed_through' || seenMuniStations.has(visit.stationId)) {
      continue;
    }
    seenMuniStations.add(visit.stationId);
    const evidence = getKansaiStationMunicipalityEvidence(
      visit.stationId,
      params.travelDate,
      KANSAI_MUNICIPALITY_VERSION,
    );
    if (evidence) {
      municipalities.push(evidence);
    }
  }

  return {
    ok: true,
    input: {
      ride,
      segments,
      visits,
      municipalities,
    },
    analysis,
  };
}

export function draftsToReviewLegs(
  drafts: readonly RideDraft[],
  skipped: readonly { legId: string; reason: 'missing-segments' }[],
): readonly ReviewLegItem[] {
  const items: ReviewLegItem[] = [];
  for (const [idx, draft] of drafts.entries()) {
    items.push({
      key: `draft-${idx}`,
      sourceKind: 'draft',
      include: true,
      legId: null,
      lineId: draft.lineId,
      segmentIds: [...draft.segmentIds],
      direction: 'forward',
      farePaidYen: draft.farePaidYen,
      vehicleSeriesId: draft.vehicleSeriesId,
      trainNumber: draft.trainNumber,
      notes: draft.notes,
    });
  }
  for (const [idx, skip] of skipped.entries()) {
    items.push({
      key: `missing-${idx}-${skip.legId}`,
      sourceKind: 'missing-segments',
      include: false,
      legId: skip.legId,
      lineId: null,
      segmentIds: [],
      direction: 'forward',
      farePaidYen: null,
      vehicleSeriesId: null,
      trainNumber: null,
      notes: null,
    });
  }
  return items;
}
