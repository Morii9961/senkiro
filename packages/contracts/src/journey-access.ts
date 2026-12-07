import type { AppRegion } from './app-search-params.ts';
import type { SkId } from './ids.ts';
import type {
  CommemorativeTicket,
  JourneyCoverage,
  RideRecord,
  RideSegment,
  VisitedStation,
} from './journey.ts';
import type { LocalizedNames } from './locale.ts';

export interface StationMunicipalityEvidence {
  stationId: SkId<'station'>;
  municipalityCode: string;
  names: LocalizedNames;
  prefectureCode: string;
}

/** Structurally compatible with the v1 local-db RecordRideInput. */
export interface JourneyRideInput {
  ride: RideRecord;
  segments: readonly RideSegment[];
  visits: readonly VisitedStation[];
  municipalities?: readonly StationMunicipalityEvidence[];
}

export interface ConfirmJourneyRidesInput {
  /** Allocate once per actual confirmation and retain across retries. */
  confirmationKey: string;
  travelDate: string;
  /** Non-empty; ride.id is allocated once per leg, before the first write. */
  legs: readonly [JourneyRideInput, ...JourneyRideInput[]];
}

export interface JourneyWriteReceipt {
  /** In submitted order for a confirmation; one ID for an edit, undo or deletion. */
  rideIds: readonly SkId<'ride'>[];
}

export type JourneyFailureCode =
  | 'INVALID_INPUT'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'UNSUPPORTED_VERSION'
  | 'INVALID_BACKUP'
  | 'REPLACE_CONFIRMATION_REQUIRED'
  | 'STORAGE_FAILURE';

export type JourneyResult<T> =
  | { ok: true; value: T }
  | { ok: false; code: JourneyFailureCode; message: string };

export interface JourneyQuery {
  region: AppRegion;
  /** Exact versions of the catalogs selected for the read. */
  trackVersion: string;
  municipalityVersion: string;
  /** ISO calendar date used to select the track and administrative catalog. */
  catalogDate: string;
  /** Omitted means all in the region; an empty list selects nothing. Filters intersect. */
  lineIds?: readonly SkId<'line'>[];
  operatorIds?: readonly SkId<'operator'>[];
}

export interface JourneyHighlights {
  segmentIds: readonly SkId<'segment'>[];
  stationIds: readonly SkId<'station'>[];
  municipalityCodes: readonly string[];
  prefectureCodes: readonly string[];
  vehicleSeriesIds: readonly SkId<'vehicle'>[];
}

export interface JourneySnapshot {
  query: JourneyQuery;
  /** Eligible records ordered by travelDate descending, then ride ID ascending. */
  timeline: readonly JourneyRideInput[];
  coverage: JourneyCoverage;
  counts: {
    riddenSegments: number;
    visitedStations: number;
    municipalities: number;
    prefectures: number;
    vehicleSeries: number;
  };
  highlights: JourneyHighlights;
}

/** Saved fact data for S2 to derive names and render the required ticket watermark. */
export interface JourneyTicketCandidate {
  ride: RideRecord;
  originNames: LocalizedNames;
  destinationNames: LocalizedNames;
}

export interface JourneyPosterInput {
  /** The linked ride must be eligible and present in snapshot.timeline. */
  ticket: CommemorativeTicket & { rideId: SkId<'ride'> };
  /** Same eligible ride and catalog filter as the poster's statistic and map layers. */
  snapshot: JourneySnapshot;
}

export type JourneyBackupPayload =
  | { format: 'json'; text: string }
  | { format: 'csv'; text: string }
  | { format: 'sqlite'; bytes: Uint8Array };

export type JourneyBackupFormat = JourneyBackupPayload['format'];

export interface JourneyBackupInfo {
  format: JourneyBackupFormat;
  /** `inspectBackup` returns the source backup version (`1 | 2`); `restoreBackup` returns the migrated database version (`2`). */
  schemaVersion: 1 | 2;
}

export interface RestoreJourneyBackupInput {
  backup: JourneyBackupPayload;
  /** Explicit approval to replace all six existing tables. */
  confirmReplace: boolean;
}

/** Driver-neutral interface for S1 persistence and independently injected S2/S3 callbacks. */
export interface JourneyAccess {
  /** Compare the original confirmation on replay; reject conflicts and commit all legs atomically. */
  confirmRides(input: ConfirmJourneyRidesInput): Promise<JourneyResult<JourneyWriteReceipt>>;
  /** Full replacement of the ride and evidence, retaining its ID and creation time. */
  editRide(input: JourneyRideInput): Promise<JourneyResult<JourneyWriteReceipt>>;
  /** Reverses a saved confirmation or change for this ride; absent undo history yields NOT_FOUND. */
  undoRide(rideId: SkId<'ride'>): Promise<JourneyResult<JourneyWriteReceipt>>;
  deleteRide(rideId: SkId<'ride'>): Promise<JourneyResult<JourneyWriteReceipt>>;
  /** All fields are computed in one read transaction from the same eligible records. */
  readJourney(query: JourneyQuery): Promise<JourneyResult<JourneySnapshot>>;
  /** Unknown, deleted or synthetic ride returns a successful null result. */
  readTicketCandidate(rideId: SkId<'ride'>): Promise<JourneyResult<JourneyTicketCandidate | null>>;
  /** Validate at runtime; same ID and content can be replayed; changed content conflicts. */
  saveTicket(ticket: CommemorativeTicket): Promise<JourneyResult<CommemorativeTicket>>;
  /** Returns persisted snapshots including tickets with a null rideId. */
  listTickets(): Promise<JourneyResult<readonly CommemorativeTicket[]>>;
  exportBackup(format: JourneyBackupFormat): Promise<JourneyResult<JourneyBackupPayload>>;
  /** Validates without replacing existing data. */
  inspectBackup(backup: JourneyBackupPayload): Promise<JourneyResult<JourneyBackupInfo>>;
  /** Revalidates and replaces in one transaction; any failure preserves the old database. */
  restoreBackup(input: RestoreJourneyBackupInput): Promise<JourneyResult<JourneyBackupInfo>>;
}
