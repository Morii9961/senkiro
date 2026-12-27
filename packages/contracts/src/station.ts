/**
 * Graph 2 · StationGraph (contract §5.2): multi-level indoor space of a hub, unifying the
 * Lab B (Umeda) and Lab C (Shinjuku) models. Drives `<StationExplorer />` and step-free
 * wayfinding.
 */
import type { AppHub } from './app-search-params.ts';
import type { BaseEntity, SourcedFact, SourceRecord } from './base.ts';
import type { SkId } from './ids.ts';
import type { LocalizedNames } from './locale.ts';
import type { Operator, RailLine, Station, StationComplex } from './track.ts';

export type GeometryConfidence = 'verified' | 'schematic' | 'unknown';
export type ExistenceConfidence = 'verified' | 'unverified';
export type ConnectionConfidence = 'verified' | 'inferred';
/** `null` = no source says either way. */
export type StepFree = boolean | null;
/** Fare area of a place, e.g. `'paid:jr-west'`, `'paid:osaka-metro'`. */
export type FareZone = 'unpaid' | 'roadway' | `paid:${string}`;

/** Plan-view coordinates in metres (x east-west, z north-south). */
export interface PlanPoint {
  x: number;
  z: number;
}

export interface PlanRect {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
}

export function isPaidFareZone(zone: FareZone): zone is `paid:${string}` {
  return zone.startsWith('paid:') && zone.length > 'paid:'.length;
}

export interface StationLevel extends BaseEntity<'level'> {
  complexId: SkId<'complex'>;
  stationId: SkId<'station'> | null;
  operatorId: SkId<'operator'> | null;
  /** e.g. `"B1F"`. */
  label: string;
  /** Unique vertical ordering across the whole complex. */
  ordinal: number;
  elevation: number;
  elevationNote: string;
}

export type PlatformSide = 'z-' | 'z+' | 'x-' | 'x+';

export interface PlatformTrackService {
  railLineId: SkId<'line'>;
  towards: LocalizedNames;
}

export interface PlatformTrack {
  /** 番線, as printed (may be non-numeric). */
  number: string;
  services: PlatformTrackService[];
  side?: PlatformSide | null;
  /** Absent = not established by any source (not the same as "no doors"). */
  platformDoors?: SourcedFact<{ status: 'installed' | 'planned' | 'none'; since: string | null }>;
  /** This track alone ends here, while others at the platform run through. */
  terminus?: SourcedFact<{ end: PlatformSide }>;
  /** Other numbers of the same pair of rails: the platform across the track or further along it. */
  sameTrackAs?: { placeId: SkId<'place'>; number: string }[];
}

export type StationPlaceKind = 'platform' | 'concourse' | 'passage' | 'entrance' | 'landing';
export type StationPlaceManager = 'railway' | 'commercial' | 'public-road' | 'unknown';

export interface StationPlace extends BaseEntity<'place'> {
  complexId: SkId<'complex'>;
  levelId: SkId<'level'>;
  stationId: SkId<'station'> | null;
  /** Further stations that share this place, e.g. two companies' stations at one platform. */
  sharedStationIds?: SkId<'station'>[];
  kind: StationPlaceKind;
  fareZone: FareZone;
  manager: StationPlaceManager | null;
  footprint: PlanRect[];
  anchor: PlanPoint;
  existence: ExistenceConfidence;
  geometryConfidence: GeometryConfidence;
  asOf: string | null;
  tracks?: PlatformTrack[];
  /** Every track of the platform ends here. One of several: `PlatformTrack.terminus`. */
  terminus?: SourcedFact<{ end: PlatformSide }>;
  leadsTo?: LocalizedNames;
}

export type StationLinkKind = 'passage' | 'gate' | 'stairs' | 'escalator' | 'elevator';
/** What a `passage` uses to overcome a height difference. */
export type PassageWay = 'ramp' | 'moving_walkway' | 'steps' | 'escalator' | 'elevator';
export type StationLinkDirection = 'both' | 'forward' | 'unknown';

export interface StationLink extends BaseEntity<'link'> {
  complexId: SkId<'complex'>;
  kind: StationLinkKind;
  fromPlaceId: SkId<'place'>;
  toPlaceId: SkId<'place'>;
  direction: StationLinkDirection;
  connection: ConnectionConfidence;
  stepFree: StepFree;
  hasSteps: boolean | null;
  gateKind?: 'ticket' | 'transfer';
  /**
   * `passage` only: how it climbs, every way listed. On one floor this records a half-level
   * difference; only a `ramp` or `moving_walkway` may join two floors. Absent = nothing recorded.
   */
  ways?: PassageWay[];
  position?: PlanPoint;
  hoursNote?: string | null;
  declaredSpan?: [SkId<'level'>, SkId<'level'>] | null;
}

export type StationExternalLinkKind =
  | 'official_floor_map'
  | 'official_timetable'
  | 'operator_info'
  | 'accessibility_info'
  | 'other';

/** Pointer to an official page (floor map, timetable …); SENKIRO does not copy its content. */
export interface StationExternalLink {
  kind: StationExternalLinkKind;
  label: LocalizedNames;
  url: string;
  operatorId: SkId<'operator'> | null;
  stationId: SkId<'station'> | null;
  sourceId: string | null;
}

/** Indoor graph of one hub (levels, places, links). */
export interface StationGraph {
  complexId: SkId<'complex'>;
  levels: StationLevel[];
  places: StationPlace[];
  links: StationLink[];
}

/**
 * A way through one company's paid area that an operator's plan draws from gate to gate, for people
 * who have no other business in it: the confirmed exceptions to "never through a third company".
 */
export interface StationPaidAreaWay {
  fareZone: FareZone;
  /** The gates on the drawn line. Entering by one and leaving by another follows it. */
  gateIds: SkId<'link'>[];
}

/** Self-contained export of one hub (e.g. Umeda, Shinjuku). */
export interface StationHubDataset {
  complex: StationComplex;
  operators: Operator[];
  lines: RailLine[];
  stations: Station[];
  levels: StationLevel[];
  places: StationPlace[];
  links: StationLink[];
  externalLinks?: StationExternalLink[];
  sources: SourceRecord[];
  disclaimer: LocalizedNames;
  /**
   * Model axis that points north on the plan (`'x-'`: north is towards −x). Absent means
   * the orientation has not been verified; consumers must not draw a north arrow then.
   */
  planNorth?: PlatformSide;
  /** Absent = no plan is recorded as drawing such a way. */
  paidAreaWays?: SourcedFact<StationPaidAreaWay>[];
}

export type StationRouteMode = 'standard' | 'step_free';

export interface StationRouteQuery {
  complexId: SkId<'complex'>;
  fromPlaceId: SkId<'place'>;
  toPlaceId: SkId<'place'>;
  mode: StationRouteMode;
  /** Whether `connection: 'inferred'` links may be used. Engines default to `true`. */
  allowInferred?: boolean;
}

export interface StationRouteStep {
  index: number;
  linkId: SkId<'link'>;
  kind: StationLinkKind;
  fromPlaceId: SkId<'place'>;
  toPlaceId: SkId<'place'>;
  fromLevelId: SkId<'level'>;
  toLevelId: SkId<'level'>;
  stepFree: StepFree;
  connection: ConnectionConfidence;
}

/**
 * Why a route enters a third company's paid area. None of them says that a passenger must do so in
 * reality, or which ticket is needed.
 *
 * - `drawn_on_operator_plan`: a plan draws this way from gate to gate (see `drawnWay`).
 * - `only_way_in_model`: the model knows no other way in this mode. It does not record every way
 *   outside the station, so nothing follows about whether one exists.
 * - `only_confirmed_way`: on the confirmed alternative of a `step_free` route only. Another way is
 *   in the model, but no source confirms that all of it is step-free.
 */
export type StationPaidAreaReason =
  | 'drawn_on_operator_plan'
  | 'only_way_in_model'
  | 'only_confirmed_way';

/** A paid area on the way that belongs to neither end's company. */
export interface StationRouteViaPaidArea {
  /** Index of the step whose gate enters the area. */
  stepIndex: number;
  fareZone: FareZone;
  /** Companies running the area; empty when the dataset does not say. */
  operatorIds: SkId<'operator'>[];
  /** Engines always state it; absent only in results stored before it existed. */
  reason?: StationPaidAreaReason;
  /** The plan behind `drawn_on_operator_plan`, from the dataset's `paidAreaWays`. */
  drawnWay?: SourcedFact<{ gateIds: SkId<'link'>[] }>;
}

export interface StationRouteFound {
  reachable: true;
  mode: StationRouteMode;
  steps: StationRouteStep[];
  /** Levels in visiting order, consecutive duplicates removed. */
  levelSequence: SkId<'level'>[];
  gatePasses: number;
  levelChanges: number;
  inferredLinkCount: number;
  /** Steps whose step-free status no source confirms. */
  unconfirmedStepFreeCount: number;
  /**
   * Present only when no route avoids another company's paid area. Whether a ticket allows
   * passing through is not verified.
   */
  viaPaidAreas?: StationRouteViaPaidArea[];
  /** No surveyed distances/durations exist yet; stay `null` until a source provides them. */
  distanceMeters: number | null;
  durationMinutes: number | null;
}

export type StationRouteFailureReason = 'unknown-place' | 'unreachable' | 'step-free-unavailable';

/** Honest failure: never routes through `'roadway'` or unverified cross-operator paid links. */
export interface StationRouteNotFound {
  reachable: false;
  mode: StationRouteMode;
  reason: StationRouteFailureReason;
  detail: string;
  steps: [];
}

export type StationRouteResult = StationRouteFound | StationRouteNotFound;

export interface HubTransferMetrics {
  fromPlaceId: SkId<'place'>;
  toPlaceId: SkId<'place'>;
  gatePasses: number;
  levelChanges: number;
  steps: number;
  inferredLinkCount: number;
  unconfirmedStepFreeCount: number;
}

/** Platform-to-platform transfer metrics derived offline from the indoor model. */
export interface HubTransferProfile {
  complexId: SkId<'complex'>;
  hub: AppHub;
  fromStationId: SkId<'station'>;
  fromLineId: SkId<'line'>;
  toStationId: SkId<'station'>;
  toLineId: SkId<'line'>;
  standard: HubTransferMetrics | null;
  stepFree: HubTransferMetrics | null;
  modelAsOf: string;
}
