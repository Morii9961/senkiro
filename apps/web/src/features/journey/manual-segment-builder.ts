import {
  type ConfirmJourneyRidesInput,
  type JourneyRideInput,
  type LocalizedNames,
  makeLocalizedNames,
  type Provenance,
  type RideRecord,
  type RideSegment,
  type RouteRideLeg,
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

export type BuildRideLegFailureReason =
  | 'invalid-date'
  | 'empty-segments'
  | 'unknown-segment'
  | 'duplicate-segment'
  | 'non-contiguous'
  | 'endpoint-mismatch'
  | 'synthetic-draft'
  | 'invalid-fare';

export interface OrderedSegmentChainResult {
  readonly contiguous: boolean;
  readonly chains: readonly (readonly TrackSegment[])[];
  readonly orderedSegments: readonly TrackSegment[];
  readonly segmentDirections: readonly TravelDirection[];
  readonly originStationId: SkId<'station'> | null;
  readonly destinationStationId: SkId<'station'> | null;
  readonly stationOrder: readonly SkId<'station'>[];
  readonly unknownSegmentIds: readonly SkId<'segment'>[];
  readonly duplicateSegmentIds: readonly SkId<'segment'>[];
  readonly knownKm: number;
  readonly unknownKmCount: number;
  readonly lineIds: readonly SkId<'line'>[];
}

export interface DirectedSegmentChainResult {
  readonly segments: readonly TrackSegment[];
  readonly segmentDirections: readonly TravelDirection[];
  readonly stationOrder: readonly SkId<'station'>[];
  readonly knownKm: number;
  readonly unknownKmCount: number;
  readonly lineIds: readonly SkId<'line'>[];
}

export type DirectedDraftAnalysisResult =
  | { ok: true; analysis: DirectedSegmentChainResult }
  | {
      ok: false;
      reason:
        | 'empty-segments'
        | 'unknown-segment'
        | 'duplicate-segment'
        | 'non-contiguous'
        | 'endpoint-mismatch';
    };

export interface ReviewLegItem {
  readonly key: string;
  readonly sourceKind: 'draft' | 'missing-segments';
  readonly include: boolean;
  readonly legId: string | null;
  readonly routeLeg?: RouteRideLeg;
  readonly originStationId: SkId<'station'> | null;
  readonly destinationStationId: SkId<'station'> | null;
  readonly lineId: SkId<'line'> | null;
  readonly segmentIds: readonly SkId<'segment'>[];
  readonly direction: TravelDirection;
  readonly farePaidYen: number | null;
  readonly fareInputText: string;
  readonly quotedFareYen?: number;
  readonly vehicleSeriesId: SkId<'vehicle'> | null;
  readonly trainNumber: string | null;
  readonly notes: string | null;
  readonly externalIds: Readonly<Record<string, string>>;
  readonly names: LocalizedNames;
  readonly provenance: Provenance;
  readonly validFrom: string | null;
  readonly validTo: string | null;
  readonly isSynthetic: boolean;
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

function resolveSegmentDirection(
  seg: TrackSegment,
  fromStationId: SkId<'station'>,
  toStationId: SkId<'station'>,
): TravelDirection | null {
  if (seg.fromStationId === fromStationId && seg.toStationId === toStationId) {
    return 'forward';
  }
  if (seg.toStationId === fromStationId && seg.fromStationId === toStationId) {
    return 'reverse';
  }
  return null;
}

function computeSegmentDirections(
  orderedSegments: readonly TrackSegment[],
  stationOrder: readonly SkId<'station'>[],
): readonly TravelDirection[] {
  const dirs: TravelDirection[] = [];
  for (let i = 0; i < orderedSegments.length; i += 1) {
    const seg = orderedSegments[i];
    const fromId = stationOrder[i];
    const toId = stationOrder[i + 1];
    if (!seg || !fromId || !toId) {
      continue;
    }
    const dir = resolveSegmentDirection(seg, fromId, toId);
    dirs.push(dir ?? 'forward');
  }
  return dirs;
}

function collectMunicipalitiesForVisits(
  visits: readonly VisitedStation[],
  travelDate: string,
): StationMunicipalityEvidence[] {
  const municipalities: StationMunicipalityEvidence[] = [];
  const seenMuniStations = new Set<string>();
  for (const visit of visits) {
    if (visit.visitKind === 'passed_through' || seenMuniStations.has(visit.stationId)) {
      continue;
    }
    seenMuniStations.add(visit.stationId);
    const evidence = getKansaiStationMunicipalityEvidence(
      visit.stationId,
      travelDate,
      KANSAI_MUNICIPALITY_VERSION,
    );
    if (evidence) {
      municipalities.push(evidence);
    }
  }
  return municipalities;
}

function cloneProvenance(provenance: Provenance): Provenance {
  return {
    ...provenance,
    sourceIds: [...provenance.sourceIds],
  };
}

/**
 * Checks whether a subset of TrackSegments forms one contiguous path and computes
 * directed station traversal, per-segment topological directions, line IDs, and km.
 */
export function analyzeSegmentSelection(
  graph: TrackGraph,
  selectedIds: readonly SkId<'segment'>[],
  direction: TravelDirection,
  primaryLineId?: SkId<'line'> | null,
): OrderedSegmentChainResult {
  const byId = new Map(graph.segments.map((seg) => [seg.id, seg]));
  const selectedUnique: TrackSegment[] = [];
  const seen = new Set<string>();
  const unknownSegmentIds: SkId<'segment'>[] = [];
  const duplicateSegmentIds: SkId<'segment'>[] = [];

  for (const id of selectedIds) {
    if (seen.has(id)) {
      duplicateSegmentIds.push(id);
      continue;
    }
    const seg = byId.get(id);
    if (!seg) {
      unknownSegmentIds.push(id);
      continue;
    }
    seen.add(id);
    selectedUnique.push(seg);
  }

  const effectiveLineId =
    primaryLineId ??
    selectedUnique
      .find((seg) => seg.railLineIds.length > 0)
      ?.railLineIds.find((lid) => selectedUnique.every((seg) => seg.railLineIds.includes(lid))) ??
    null;

  const segmentOrderRank = new Map<string, number>();
  if (effectiveLineId) {
    const lineOrdered = listLineOrderedSegments(graph, effectiveLineId);
    for (const [idx, seg] of lineOrdered.entries()) {
      segmentOrderRank.set(seg.id, idx);
    }
  }
  const graphBaseRank = segmentOrderRank.size;
  for (const [idx, seg] of graph.segments.entries()) {
    if (!segmentOrderRank.has(seg.id)) {
      segmentOrderRank.set(seg.id, graphBaseRank + idx);
    }
  }

  if (selectedUnique.length === 0) {
    return {
      contiguous: false,
      chains: [],
      orderedSegments: [],
      segmentDirections: [],
      originStationId: null,
      destinationStationId: null,
      stationOrder: [],
      unknownSegmentIds,
      duplicateSegmentIds,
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
    const degreeOneEndpoints = [...compDeg.entries()]
      .filter(([, list]) => list.length === 1)
      .sort(([stationA, listA], [stationB, listB]) => {
        const rankA = segmentOrderRank.get(listA[0]?.id ?? '') ?? Number.MAX_SAFE_INTEGER;
        const rankB = segmentOrderRank.get(listB[0]?.id ?? '') ?? Number.MAX_SAFE_INTEGER;
        return rankA !== rankB ? rankA - rankB : stationA.localeCompare(stationB);
      });
    const startStation = degreeOneEndpoints[0]?.[0] ?? seed.fromStationId;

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

  const contiguous =
    chains.length === 1 &&
    unknownSegmentIds.length === 0 &&
    duplicateSegmentIds.length === 0 &&
    orientedChain.length > 0 &&
    stationOrder.length === orientedChain.length + 1;
  const segmentDirections = computeSegmentDirections(orientedChain, stationOrder);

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
    segmentDirections,
    originStationId: stationOrder[0] ?? null,
    destinationStationId: stationOrder[stationOrder.length - 1] ?? null,
    stationOrder,
    unknownSegmentIds,
    duplicateSegmentIds,
    knownKm: Number(knownKm.toFixed(2)),
    unknownKmCount,
    lineIds: [...lineIdSet],
  };
}

/**
 * Validates and directs a Route draft's exact segment chain strictly along
 * `originStationId -> destinationStationId`, assigning per-segment topological direction.
 */
export function analyzeDirectedDraftSegments(
  graph: TrackGraph,
  segmentIds: readonly SkId<'segment'>[],
  originStationId: SkId<'station'>,
  destinationStationId: SkId<'station'>,
  routeLeg?: Pick<RouteRideLeg, 'throughServiceId' | 'stopStationIds'>,
): DirectedDraftAnalysisResult {
  if (segmentIds.length === 0) {
    return { ok: false, reason: 'empty-segments' };
  }

  const byId = new Map(graph.segments.map((seg) => [seg.id, seg]));
  const seen = new Set<string>();
  const resolved: TrackSegment[] = [];
  for (const id of segmentIds) {
    if (seen.has(id)) {
      return { ok: false, reason: 'duplicate-segment' };
    }
    const seg = byId.get(id);
    if (!seg) {
      return { ok: false, reason: 'unknown-segment' };
    }
    seen.add(id);
    resolved.push(seg);
  }

  const segmentDirections: TravelDirection[] = [];
  const stationOrder: SkId<'station'>[] = [originStationId];
  let cursor = originStationId;

  for (const [idx, seg] of resolved.entries()) {
    // The Route engine has already verified the handoff on this exact journey.
    if (
      idx > 0 &&
      routeLeg?.throughServiceId &&
      seg.fromStationId !== cursor &&
      seg.toStationId !== cursor &&
      seg.operatorId !== resolved[idx - 1]?.operatorId
    ) {
      const stop = routeLeg.stopStationIds.indexOf(cursor);
      const next = stop < 0 ? undefined : routeLeg.stopStationIds[stop + 1];
      if (next && (next === seg.fromStationId || next === seg.toStationId)) {
        const from = graph.stations.find(({ id }) => id === cursor);
        const to = graph.stations.find(({ id }) => id === next);
        if (from?.stationComplexId && to?.stationComplexId === from.stationComplexId) {
          stationOrder.push(next);
          cursor = next;
        }
      }
    }
    if (seg.fromStationId === cursor) {
      segmentDirections.push('forward');
      cursor = seg.toStationId;
      stationOrder.push(cursor);
    } else if (seg.toStationId === cursor) {
      segmentDirections.push('reverse');
      cursor = seg.fromStationId;
      stationOrder.push(cursor);
    } else {
      return {
        ok: false,
        reason: idx === 0 ? 'endpoint-mismatch' : 'non-contiguous',
      };
    }
  }

  if (cursor !== destinationStationId) {
    return { ok: false, reason: 'endpoint-mismatch' };
  }

  let knownKm = 0;
  let unknownKmCount = 0;
  const lineIdSet = new Set<SkId<'line'>>();
  for (const seg of resolved) {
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
    ok: true,
    analysis: {
      segments: resolved,
      segmentDirections,
      stationOrder,
      knownKm: Number(knownKm.toFixed(2)),
      unknownKmCount,
      lineIds: [...lineIdSet],
    },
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
      reason: BuildRideLegFailureReason;
      analysis: OrderedSegmentChainResult;
    };

export function buildManualRideLeg(params: BuildManualRideLegParams): BuildManualRideLegResult {
  const analysis = analyzeSegmentSelection(
    params.graph,
    params.selectedSegmentIds,
    params.direction,
    params.primaryLineId,
  );
  if (!isValidIsoDate(params.travelDate)) {
    return { ok: false, reason: 'invalid-date', analysis };
  }
  if (analysis.unknownSegmentIds.length > 0) {
    return { ok: false, reason: 'unknown-segment', analysis };
  }
  if (analysis.duplicateSegmentIds.length > 0) {
    return { ok: false, reason: 'duplicate-segment', analysis };
  }
  if (analysis.orderedSegments.length === 0) {
    return { ok: false, reason: 'empty-segments', analysis };
  }
  if (!analysis.contiguous || !analysis.originStationId || !analysis.destinationStationId) {
    return { ok: false, reason: 'non-contiguous', analysis };
  }
  if (
    params.farePaidYen !== null &&
    (!Number.isFinite(params.farePaidYen) ||
      params.farePaidYen < 0 ||
      !Number.isInteger(params.farePaidYen))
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
    trainNumber: params.trainNumber ?? params.existingRide?.trainNumber ?? null,
    farePaidYen: params.farePaidYen,
    notes: params.notes?.trim() ? params.notes.trim() : null,
    externalIds: params.existingRide ? { ...params.existingRide.externalIds } : {},
    names: params.existingRide ? { ...params.existingRide.names } : makeLocalizedNames(),
    provenance: {
      sourceIds: ['sk:source:user:self-reported'],
      dataNature: 'unknown',
      lastVerifiedAt: null,
      note: 'User self-reported manual ride entry.',
    },
    validFrom: params.existingRide?.validFrom ?? null,
    validTo: params.existingRide?.validTo ?? null,
    createdAt: params.existingRide?.createdAt ?? nowIso,
    updatedAt: nowIso,
  };

  const segments: RideSegment[] = analysis.orderedSegments.map((seg, idx) => ({
    rideId: ride.id,
    segmentId: seg.id,
    direction: analysis.segmentDirections[idx] ?? params.direction,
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

  const municipalities = collectMunicipalitiesForVisits(visits, params.travelDate);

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

export interface BuildReviewedRideLegParams {
  readonly graph: TrackGraph;
  readonly rideId: SkId<'ride'>;
  readonly travelDate: string;
  readonly leg: ReviewLegItem;
  readonly timestamp?: string;
  readonly through?: Parameters<typeof analyzeDirectedDraftSegments>[4];
}

export type BuildReviewedRideLegResult =
  | { ok: true; input: JourneyRideInput }
  | { ok: false; reason: BuildRideLegFailureReason };

export function buildReviewedRideLeg(
  params: BuildReviewedRideLegParams,
): BuildReviewedRideLegResult {
  const { leg, graph, rideId, travelDate } = params;

  if (leg.isSynthetic || leg.provenance.dataNature === 'synthetic') {
    return { ok: false, reason: 'synthetic-draft' };
  }
  if (!isValidIsoDate(travelDate)) {
    return { ok: false, reason: 'invalid-date' };
  }
  if (
    leg.farePaidYen !== null &&
    (!Number.isFinite(leg.farePaidYen) || leg.farePaidYen < 0 || !Number.isInteger(leg.farePaidYen))
  ) {
    return { ok: false, reason: 'invalid-fare' };
  }

  if (leg.sourceKind === 'missing-segments') {
    const manual = buildManualRideLeg({
      graph,
      rideId,
      travelDate,
      selectedSegmentIds: leg.segmentIds,
      direction: leg.direction,
      primaryLineId: leg.lineId,
      vehicleSeriesId: leg.vehicleSeriesId,
      trainNumber: leg.trainNumber,
      farePaidYen: leg.farePaidYen,
      notes: leg.notes,
      ...(params.timestamp !== undefined ? { timestamp: params.timestamp } : {}),
    });
    return manual.ok ? { ok: true, input: manual.input } : { ok: false, reason: manual.reason };
  }

  if (!leg.originStationId || !leg.destinationStationId) {
    return { ok: false, reason: 'endpoint-mismatch' };
  }

  const directed = analyzeDirectedDraftSegments(
    graph,
    leg.segmentIds,
    leg.originStationId,
    leg.destinationStationId,
    params.through ?? leg.routeLeg,
  );
  if (!directed.ok) {
    return { ok: false, reason: directed.reason };
  }

  const nowIso = params.timestamp ?? new Date().toISOString();
  const ride: RideRecord = {
    id: rideId,
    travelDate,
    originStationId: leg.originStationId,
    destinationStationId: leg.destinationStationId,
    segmentIds: directed.analysis.segments.map((seg) => seg.id),
    lineId: leg.lineId ?? directed.analysis.lineIds[0] ?? null,
    vehicleSeriesId: leg.vehicleSeriesId,
    trainNumber: leg.trainNumber,
    farePaidYen: leg.farePaidYen,
    notes: leg.notes?.trim() ? leg.notes.trim() : null,
    externalIds: { ...leg.externalIds },
    names: { ...leg.names },
    provenance: cloneProvenance(leg.provenance),
    validFrom: leg.validFrom,
    validTo: leg.validTo,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const segments: RideSegment[] = directed.analysis.segments.map((seg, idx) => ({
    rideId: ride.id,
    segmentId: seg.id,
    direction: directed.analysis.segmentDirections[idx] ?? 'forward',
    operatingKm: seg.operatingKm,
  }));

  const visits: VisitedStation[] = directed.analysis.stationOrder.map((stationId, idx) => ({
    rideId: ride.id,
    stationId,
    visitKind:
      idx === 0
        ? 'boarded'
        : idx === directed.analysis.stationOrder.length - 1
          ? 'alighted'
          : 'passed_through',
  }));

  const municipalities = collectMunicipalitiesForVisits(visits, travelDate);

  return {
    ok: true,
    input: {
      ride,
      segments,
      visits,
      municipalities,
    },
  };
}

export interface BuildEditedRideLegParams {
  readonly graph: TrackGraph;
  readonly existingEntry: JourneyRideInput;
  readonly routeGeometryEdited: boolean;
  readonly travelDate: string;
  readonly selectedSegmentIds: readonly SkId<'segment'>[];
  readonly direction: TravelDirection;
  readonly primaryLineId: SkId<'line'> | null;
  readonly vehicleSeriesId: SkId<'vehicle'> | null;
  readonly farePaidYen: number | null;
  readonly notes: string | null;
  readonly timestamp?: string;
}

export type BuildEditedRideLegResult =
  | { ok: true; input: JourneyRideInput }
  | { ok: false; reason: BuildRideLegFailureReason };

/**
 * Updates an existing saved ride while preserving unedited provenance, validity window,
 * trainNumber, segment directions, and countable visits when geometry was untouched.
 */
export function buildEditedRideLeg(params: BuildEditedRideLegParams): BuildEditedRideLegResult {
  const { existingEntry, routeGeometryEdited, travelDate, farePaidYen } = params;
  if (!isValidIsoDate(travelDate)) {
    return { ok: false, reason: 'invalid-date' };
  }
  if (
    farePaidYen !== null &&
    (!Number.isFinite(farePaidYen) || farePaidYen < 0 || !Number.isInteger(farePaidYen))
  ) {
    return { ok: false, reason: 'invalid-fare' };
  }

  if (!routeGeometryEdited) {
    const nowIso = params.timestamp ?? new Date().toISOString();
    const preservedVisits = existingEntry.visits.map((v) => ({ ...v }));
    const preservedMunicipalities =
      travelDate === existingEntry.ride.travelDate && existingEntry.municipalities !== undefined
        ? existingEntry.municipalities.map((m) => ({ ...m, names: { ...m.names } }))
        : collectMunicipalitiesForVisits(preservedVisits, travelDate);

    return {
      ok: true,
      input: {
        ride: {
          ...existingEntry.ride,
          travelDate,
          vehicleSeriesId: params.vehicleSeriesId,
          farePaidYen,
          notes: params.notes?.trim() ? params.notes.trim() : null,
          externalIds: { ...existingEntry.ride.externalIds },
          names: { ...existingEntry.ride.names },
          provenance: cloneProvenance(existingEntry.ride.provenance),
          updatedAt: nowIso,
        },
        segments: existingEntry.segments.map((s) => ({ ...s })),
        visits: preservedVisits,
        municipalities: preservedMunicipalities,
      },
    };
  }

  const rebuilt = buildManualRideLeg({
    graph: params.graph,
    rideId: existingEntry.ride.id,
    travelDate,
    selectedSegmentIds: params.selectedSegmentIds,
    direction: params.direction,
    primaryLineId: params.primaryLineId,
    vehicleSeriesId: params.vehicleSeriesId,
    trainNumber: existingEntry.ride.trainNumber,
    farePaidYen,
    notes: params.notes,
    existingRide: existingEntry.ride,
    ...(params.timestamp !== undefined ? { timestamp: params.timestamp } : {}),
  });
  return rebuilt.ok ? { ok: true, input: rebuilt.input } : { ok: false, reason: rebuilt.reason };
}

export function computeConfirmationContentFingerprint(
  travelDate: string,
  legs: readonly JourneyRideInput[],
): string {
  const normalizedLegs = legs.map((leg) => ({
    ride: {
      travelDate: leg.ride.travelDate,
      originStationId: leg.ride.originStationId,
      destinationStationId: leg.ride.destinationStationId,
      segmentIds: leg.ride.segmentIds,
      lineId: leg.ride.lineId,
      vehicleSeriesId: leg.ride.vehicleSeriesId,
      trainNumber: leg.ride.trainNumber,
      farePaidYen: leg.ride.farePaidYen,
      notes: leg.ride.notes,
      externalIds: leg.ride.externalIds,
      names: leg.ride.names,
      provenance: leg.ride.provenance,
      validFrom: leg.ride.validFrom,
      validTo: leg.ride.validTo,
    },
    segments: leg.segments.map((seg) => ({
      segmentId: seg.segmentId,
      direction: seg.direction,
      operatingKm: seg.operatingKm,
    })),
    visits: leg.visits.map((v) => ({
      stationId: v.stationId,
      visitKind: v.visitKind,
    })),
    municipalities: leg.municipalities ?? [],
  }));
  return JSON.stringify({ travelDate, legs: normalizedLegs });
}

export function stampConfirmationInput(
  session: ConfirmationSession,
  travelDate: string,
  templateLegs: readonly JourneyRideInput[],
  timestamp: string,
): ConfirmJourneyRidesInput {
  const stamped = templateLegs.map((leg, idx) => {
    const rideId = session.rideIds[idx] ?? leg.ride.id;
    return {
      ride: {
        ...leg.ride,
        id: rideId,
        externalIds: { ...leg.ride.externalIds },
        names: { ...leg.ride.names },
        provenance: cloneProvenance(leg.ride.provenance),
        createdAt: timestamp,
        updatedAt: timestamp,
      },
      segments: leg.segments.map((seg) => ({ ...seg, rideId })),
      visits: leg.visits.map((v) => ({ ...v, rideId })),
      ...(leg.municipalities
        ? {
            municipalities: leg.municipalities.map((m) => ({
              ...m,
              names: { ...m.names },
            })),
          }
        : {}),
    };
  });
  const first = stamped[0];
  if (!first) {
    throw new Error('Cannot stamp empty confirmation legs');
  }
  return {
    confirmationKey: session.confirmationKey,
    travelDate,
    legs: [first, ...stamped.slice(1)],
  };
}

export function draftsToReviewLegs(
  drafts: readonly RideDraft[],
  skipped: readonly { legId: string; reason: 'missing-segments' }[],
  routeLegs: readonly RouteRideLeg[] = [],
): readonly ReviewLegItem[] {
  const items: ReviewLegItem[] = [];
  const routed = routeLegs.filter(({ segmentIds }) => segmentIds.length > 0);
  for (const [idx, draft] of drafts.entries()) {
    const routeLeg = routed[idx];
    const isSynthetic = draft.provenance.dataNature === 'synthetic';
    items.push({
      key: `draft-${idx}`,
      sourceKind: 'draft',
      include: !isSynthetic,
      legId: routeLeg?.id ?? null,
      ...(routeLeg ? { routeLeg } : {}),
      originStationId: draft.originStationId,
      destinationStationId: draft.destinationStationId,
      lineId: draft.lineId,
      segmentIds: [...draft.segmentIds],
      direction: 'forward',
      farePaidYen: null,
      fareInputText: '',
      ...(draft.farePaidYen === null ? {} : { quotedFareYen: draft.farePaidYen }),
      vehicleSeriesId: draft.vehicleSeriesId,
      trainNumber: draft.trainNumber,
      notes: draft.notes,
      externalIds: {
        ...draft.externalIds,
        ...(draft.farePaidYen === null
          ? {}
          : {
              'senkiro:ride-entry:route-draft-quote': JSON.stringify({
                travelDate: draft.travelDate,
                amountYen: draft.farePaidYen,
              }),
            }),
      },
      names: { ...draft.names },
      provenance: cloneProvenance(draft.provenance),
      validFrom: draft.validFrom,
      validTo: draft.validTo,
      isSynthetic,
    });
  }
  for (const [idx, skip] of skipped.entries()) {
    const routeLeg = routeLegs.find(({ id }) => id === skip.legId);
    items.push({
      key: `missing-${idx}-${skip.legId}`,
      sourceKind: 'missing-segments',
      include: false,
      legId: skip.legId,
      ...(routeLeg ? { routeLeg } : {}),
      originStationId: routeLeg?.boardStationId ?? null,
      destinationStationId: routeLeg?.alightStationId ?? null,
      lineId: routeLeg?.railLineIds[0] ?? null,
      segmentIds: [],
      direction: 'forward',
      farePaidYen: null,
      fareInputText: '',
      vehicleSeriesId: null,
      trainNumber: null,
      notes: null,
      externalIds: {},
      names: makeLocalizedNames(),
      provenance: {
        sourceIds: ['sk:source:user:self-reported'],
        dataNature: 'unknown',
        lastVerifiedAt: null,
        note: 'User self-reported manual backfill entry.',
      },
      validFrom: null,
      validTo: null,
      isSynthetic: routeLeg?.provenance.dataNature === 'synthetic',
    });
  }
  return items;
}
