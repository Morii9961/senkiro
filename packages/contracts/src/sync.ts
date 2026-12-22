/**
 * Multi-device sync contract (v1.3, P4-W0-S1): HLC ordering, the push and pull messages, the
 * merge rule and the account data requests. It holds pure functions only; the server
 * (`apps/api`) and the client (`packages/sync-client`) own storage and transport.
 */
import { z } from 'zod';
import {
  compareCodePoints,
  instantToEpochMs,
  isBlank,
  isCalendarDate,
  isInstant,
  isPlainRecord,
  zodIssues,
} from './checks.ts';
import { ContractViolationError } from './errors.ts';
import { assertValidCommemorativeTicket } from './guards.ts';
import { isSkId, type SkId } from './ids.ts';
import {
  type CommemorativeTicket,
  type MunicipalityVisit,
  parseHlc,
  type RideRecord,
  type RideSegment,
  type SyncEntityType,
  type SyncOpLogEntry,
  VISIT_KINDS,
  type VisitedStation,
} from './journey.ts';
import type { JourneyBackupPayload, JourneyRideInput } from './journey-access.ts';

export const SYNC_PROTOCOL_VERSION = 1 as const;

/** Operations per push request. */
export const SYNC_MAX_PUSH_OPS = 200;
/** Upper bound of {@link SyncPullRequest.limit}. */
export const SYNC_MAX_PULL_LIMIT = 500;
/** Upper bound of `payloadJson.length` (UTF-16 code units, so both sides measure alike). */
export const SYNC_MAX_PAYLOAD_LENGTH = 1_000_000;
/**
 * How far an operation's HLC may run ahead of the server clock. There is no lower bound:
 * rides recorded offline months ago are legitimate.
 */
export const SYNC_MAX_FUTURE_SKEW_MS = 5 * 60_000;

// ---------------------------------------------------------------------------
// HLC ordering
// ---------------------------------------------------------------------------

export interface HlcTimestamp {
  /** Epoch milliseconds, whichever of the two time notations the HLC used. */
  timeMs: number;
  counter: number;
  /**
   * Unique per installation. Local `opId`s are built from the HLC, so two devices sharing a
   * node ID can mint the same `opId` for different operations.
   */
  nodeId: string;
}

/** Numeric HLC fields; `null` when malformed or beyond the safe-integer range. */
export function readHlcTimestamp(hlc: string): HlcTimestamp | null {
  const parsed = parseHlc(hlc);
  if (parsed === null) {
    return null;
  }
  const { time, counter, nodeId } = parsed;
  const timeMs = /^\d+$/.test(time) ? Number(time) : instantToEpochMs(time);
  if (timeMs === null || !Number.isSafeInteger(timeMs) || !Number.isSafeInteger(counter)) {
    return null;
  }
  return { timeMs, counter, nodeId };
}

function requireHlc(hlc: string): HlcTimestamp {
  const timestamp = readHlcTimestamp(hlc);
  if (timestamp === null) {
    throw new ContractViolationError('INVALID_SYNC_OP', [`malformed HLC ${JSON.stringify(hlc)}`]);
  }
  return timestamp;
}

function compareTimestamps(a: HlcTimestamp, b: HlcTimestamp): number {
  return (
    Math.sign(a.timeMs - b.timeMs) ||
    Math.sign(a.counter - b.counter) ||
    compareCodePoints(a.nodeId, b.nodeId)
  );
}

/**
 * Orders two HLCs by numeric time, numeric counter, then `nodeId` code points, returning
 * -1, 0 or 1. Never sort HLC strings: counters are not zero-padded (`…-10-a` sorts before
 * `…-9-a`) and the time may be written as milliseconds or as ISO 8601.
 *
 * Throws `INVALID_SYNC_OP` on a malformed HLC.
 */
export function compareHlc(a: string, b: string): number {
  return compareTimestamps(requireHlc(a), requireHlc(b));
}

/** True when the HLC runs further ahead of `serverNowMs` than the contract tolerates. */
export function isHlcTooFarAhead(hlc: string, serverNowMs: number): boolean {
  return requireHlc(hlc).timeMs - serverNowMs > SYNC_MAX_FUTURE_SKEW_MS;
}

// ---------------------------------------------------------------------------
// Payloads the local database actually writes
// ---------------------------------------------------------------------------

/**
 * The entity types local code writes today. `ride_segment`, `visited_station` and
 * `municipality_visit` are legal in {@link SyncEntityType} and in the SQLite CHECK, but no
 * code path emits them: those rows travel inside the ride payload. They therefore have no
 * agreed payload shape, and a server rejects them with `UNSUPPORTED_ENTITY_TYPE`.
 */
export const SYNCED_ENTITY_TYPES = ['ride', 'ticket'] as const satisfies readonly SyncEntityType[];
export type SyncedEntityType = (typeof SYNCED_ENTITY_TYPES)[number];

/** A station visit as stored, with the municipality evidence resolved when it was recorded. */
export interface SyncedStationVisit extends VisitedStation {
  municipalityCode: string | null;
}

/** Complete replacement state of one ride. Every ride `upsert` carries all four parts. */
export interface RideSyncFacts {
  ride: RideRecord;
  segments: readonly RideSegment[];
  visits: readonly SyncedStationVisit[];
  /**
   * Municipalities this ride alone qualifies for. The `municipality_visits` table aggregates
   * over all rides, so it is recomputed after a merge and never copied from here.
   */
  municipalityVisits: readonly MunicipalityVisit[];
}

/** Undo bookkeeping stored beside the facts. It never takes part in conflict resolution. */
export type RideSyncJournal =
  /** `JourneyRepository.recordRide`: facts only. */
  | { action?: undefined }
  | {
      action: 'confirm';
      /** Present on the first leg of a confirmation only. */
      confirmation?: { key: string; submitted: string; rideIds: readonly SkId<'ride'>[] };
    }
  | { action: 'edit'; before: JourneyRideInput }
  /** `reverses` is the `opId` of the undone operation. */
  | { action: 'undo'; reverses: string };

export type RideUpsertPayload = RideSyncFacts & RideSyncJournal;

/** Undoing a confirmation deletes the ride and records what it reversed. */
export type RideDeletePayload = null | { action: 'undo'; reverses: string };

export type TicketUpsertPayload =
  /** `JourneyRepository.saveCommemorativeTicket`: the bare ticket. */
  | CommemorativeTicket
  | {
      action: 'collect';
      ticket: CommemorativeTicket;
      /** `ConnectionTicketCoverage` of `@senkiro/local-db`; validated there. */
      connectionCoverage?: unknown;
    };

/** An operation without the device-local `syncedAt` marker. */
export type SyncOp = Omit<SyncOpLogEntry, 'syncedAt'>;

/** Entity state carried by one operation, independent of which writer produced it. */
export type SyncEntityState =
  | { kind: 'ride'; facts: RideSyncFacts }
  | { kind: 'ticket'; ticket: CommemorativeTicket; connectionCoverage: unknown }
  | { kind: 'tombstone' };

function rideFactsIssues(payload: Record<string, unknown>, entityId: string): string[] {
  const { ride, segments, visits, municipalityVisits } = payload;
  if (
    !isPlainRecord(ride) ||
    !Array.isArray(segments) ||
    !Array.isArray(visits) ||
    !Array.isArray(municipalityVisits)
  ) {
    return ['ride payload needs ride, segments, visits and municipalityVisits'];
  }
  const issues: string[] = [];
  if (!isSkId(ride.id, 'ride') || ride.id !== entityId) {
    issues.push('ride.id must be a ride SkId equal to entityId');
  }
  if (!isPlainRecord(ride.provenance)) {
    issues.push('ride.provenance must be an object');
  }
  if (!isCalendarDate(ride.travelDate)) {
    issues.push('ride.travelDate must be a YYYY-MM-DD calendar date');
  }
  if (!isSkId(ride.originStationId, 'station') || !isSkId(ride.destinationStationId, 'station')) {
    issues.push('ride endpoints must be station SkIds');
  }
  for (const [index, row] of (segments as unknown[]).entries()) {
    if (!isPlainRecord(row) || row.rideId !== entityId || !isSkId(row.segmentId, 'segment')) {
      issues.push(`segments[${index}] must be a segment of this ride`);
    }
  }
  for (const [index, row] of (visits as unknown[]).entries()) {
    if (
      !isPlainRecord(row) ||
      row.rideId !== entityId ||
      !isSkId(row.stationId, 'station') ||
      !(VISIT_KINDS as readonly unknown[]).includes(row.visitKind)
    ) {
      issues.push(`visits[${index}] must be a station visit of this ride`);
    } else if (
      row.municipalityCode !== null &&
      (isBlank(row.municipalityCode) || row.visitKind === 'passed_through')
    ) {
      issues.push(`visits[${index}] cannot carry this municipalityCode`);
    }
  }
  for (const [index, row] of (municipalityVisits as unknown[]).entries()) {
    if (
      !isPlainRecord(row) ||
      row.triggeredByRideId !== entityId ||
      isBlank(row.municipalityCode)
    ) {
      issues.push(`municipalityVisits[${index}] must be triggered by this ride`);
    }
  }
  return issues;
}

function invalidPayload(issues: readonly string[]): never {
  throw new ContractViolationError('INVALID_SYNC_OP', issues);
}

/**
 * Reads the entity state from an operation, accepting every payload variant listed in
 * {@link RideUpsertPayload} and {@link TicketUpsertPayload}. Undo journals are ignored, and a
 * `delete` is a tombstone whatever its payload says.
 *
 * Structural check only. Before writing SQLite, a client still runs the full `local-db`
 * validation. Throws `INVALID_SYNC_OP`.
 */
export function readSyncEntityState(
  op: Pick<SyncOp, 'entityType' | 'entityId' | 'op' | 'payloadJson'>,
): SyncEntityState {
  const { entityType, entityId } = op;
  if (!(SYNCED_ENTITY_TYPES as readonly string[]).includes(entityType)) {
    invalidPayload([`entity type ${JSON.stringify(entityType)} has no agreed payload`]);
  }
  if (!isSkId(entityId, entityType as SyncedEntityType)) {
    invalidPayload([`entityId ${JSON.stringify(entityId)} is not a ${entityType} SkId`]);
  }
  let payload: unknown = null;
  if (op.payloadJson !== null) {
    try {
      payload = JSON.parse(op.payloadJson);
    } catch {
      invalidPayload(['payloadJson is not valid JSON']);
    }
  }
  if (op.op === 'delete') {
    return { kind: 'tombstone' };
  }
  if (!isPlainRecord(payload)) {
    invalidPayload(['an upsert must carry an object payload']);
  }
  if (entityType === 'ride') {
    const issues = rideFactsIssues(payload, entityId);
    if (issues.length > 0) {
      invalidPayload(issues);
    }
    const { ride, segments, visits, municipalityVisits } = payload as unknown as RideSyncFacts;
    return { kind: 'ride', facts: { ride, segments, visits, municipalityVisits } };
  }
  const collected = payload.action === 'collect';
  const ticket = (collected ? payload.ticket : payload) as CommemorativeTicket;
  if (!isPlainRecord(ticket) || ticket.id !== entityId) {
    invalidPayload(['ticket.id must equal entityId']);
  }
  assertValidCommemorativeTicket(ticket);
  return {
    kind: 'ticket',
    ticket,
    connectionCoverage: collected ? (payload.connectionCoverage ?? null) : null,
  };
}

// ---------------------------------------------------------------------------
// Merge rule
// ---------------------------------------------------------------------------

/** Total order of operations: HLC first, then `opId` code points for equal HLCs. */
export function compareSyncOps(
  a: Pick<SyncOp, 'hlc' | 'opId'>,
  b: Pick<SyncOp, 'hlc' | 'opId'>,
): number {
  return compareHlc(a.hlc, b.hlc) || compareCodePoints(a.opId, b.opId);
}

/** Same operation, ignoring `syncedAt`. A shared `opId` with other content is a conflict. */
export function isSameSyncOp(a: SyncOp, b: SyncOp): boolean {
  return (
    a.opId === b.opId &&
    a.hlc === b.hlc &&
    a.entityType === b.entityType &&
    a.entityId === b.entityId &&
    a.op === b.op &&
    a.payloadJson === b.payloadJson &&
    a.createdAt === b.createdAt
  );
}

export interface ResolvedSyncEntity {
  entityType: SyncEntityType;
  entityId: string;
  /** True when the winner is a `delete`. The entry stays as a tombstone and is never dropped. */
  deleted: boolean;
  winner: SyncOp;
}

/**
 * The merge rule: per `(entityType, entityId)` the operation with the greatest
 * {@link compareSyncOps} position wins, `delete` included. A later `upsert` revives an entity.
 *
 * The result does not depend on arrival order or on repeated operations, and it can be built
 * up in steps: `resolveSyncOps([...previous.map((e) => e.winner), ...newOps])` equals resolving
 * the whole history. That holds only while tombstones are kept; dropping one lets an older
 * `upsert` arriving late bring the entity back.
 *
 * References between entities are not resolved: a live ticket may name a tombstoned ride. The
 * local schema and the backup format represent that as `rideId: null`.
 *
 * Output is sorted by entity type and ID. Throws `INVALID_SYNC_OP` on a malformed HLC, or when
 * one `opId` names two different operations.
 */
export function resolveSyncOps(ops: Iterable<SyncOp>): ResolvedSyncEntity[] {
  const seen = new Map<string, SyncOp>();
  const winners = new Map<string, { op: SyncOp; at: HlcTimestamp }>();
  for (const op of ops) {
    const known = seen.get(op.opId);
    if (known !== undefined) {
      if (!isSameSyncOp(known, op)) {
        throw new ContractViolationError('INVALID_SYNC_OP', [
          `opId ${JSON.stringify(op.opId)} names two different operations`,
        ]);
      }
      continue;
    }
    seen.set(op.opId, op);
    const at = requireHlc(op.hlc);
    const key = JSON.stringify([op.entityType, op.entityId]);
    const current = winners.get(key);
    const order =
      current === undefined
        ? 1
        : compareTimestamps(at, current.at) || compareCodePoints(op.opId, current.op.opId);
    if (order > 0) {
      winners.set(key, { op, at });
    }
  }
  return [...winners.values()]
    .map(({ op }): ResolvedSyncEntity => {
      const { opId, hlc, entityType, entityId, op: operation, payloadJson, createdAt } = op;
      return {
        entityType,
        entityId,
        deleted: operation === 'delete',
        // Rebuilt without `syncedAt`: replicas of one operation differ in it.
        winner: { opId, hlc, entityType, entityId, op: operation, payloadJson, createdAt },
      };
    })
    .sort(
      (a, b) =>
        compareCodePoints(a.entityType, b.entityType) || compareCodePoints(a.entityId, b.entityId),
    );
}

// ---------------------------------------------------------------------------
// Push
// ---------------------------------------------------------------------------

export const SYNC_REJECTION_CODES = [
  /** Missing or mistyped field, unknown `op`, or a malformed HLC. */
  'MALFORMED_OP',
  /** The HLC is more than {@link SYNC_MAX_FUTURE_SKEW_MS} ahead of the server. */
  'CLOCK_TOO_FAR_AHEAD',
  'UNSUPPORTED_ENTITY_TYPE',
  'PAYLOAD_TOO_LARGE',
  /** The payload does not match {@link readSyncEntityState}. */
  'INVALID_PAYLOAD',
  /** Synthetic rides are self-check rows that the UI promises never to upload. */
  'SYNTHETIC_RECORD',
  /** The server holds a different operation under this `opId`; nothing was overwritten. */
  'OP_ID_CONFLICT',
] as const;
export type SyncRejectionCode = (typeof SYNC_REJECTION_CODES)[number];

/** Only a clock rejection can succeed when the identical operation is sent again later. */
export function isRetryableSyncRejection(code: SyncRejectionCode): boolean {
  return code === 'CLOCK_TOO_FAR_AHEAD';
}

export interface SyncPushRequest {
  protocolVersion: typeof SYNC_PROTOCOL_VERSION;
  /**
   * Stable random ID of this installation. It identifies the sender only: operations restored
   * from a backup legitimately carry another node's ID in their HLC.
   */
  deviceId: string;
  /** At most {@link SYNC_MAX_PUSH_OPS}. The server ignores `syncedAt`. */
  ops: SyncOpLogEntry[];
}

export type SyncPushOpResult =
  /** Stored. This says nothing about winning the merge; an outdated edit is accepted too. */
  | { opId: string; status: 'accepted' }
  /** The identical operation was already stored. The client treats it like `accepted`. */
  | { opId: string; status: 'duplicate' }
  | { opId: string; status: 'rejected'; code: SyncRejectionCode; message: string };

export interface SyncPushResponse {
  /** One result per submitted operation, in request order. */
  results: SyncPushOpResult[];
  /** ISO 8601 instant; the client stores it as `syncedAt` of accepted and duplicate operations. */
  serverTime: string;
}

export interface SyncOpRejection {
  code: SyncRejectionCode;
  message: string;
}

/**
 * Judges one operation on its own; `null` means it may be sent and stored. The client runs it
 * before pushing, so a synthetic ride never leaves the device, and the server runs it again.
 * `OP_ID_CONFLICT` needs the stored log, so the server decides that one with
 * {@link isSameSyncOp}.
 */
export function checkSyncOp(op: unknown, nowMs: number): SyncOpRejection | null {
  if (!isPlainRecord(op)) {
    return { code: 'MALFORMED_OP', message: 'operation must be an object' };
  }
  const malformed: string[] = [];
  for (const key of ['opId', 'entityType', 'entityId']) {
    if (isBlank(op[key])) {
      malformed.push(`${key} must be a non-empty string`);
    }
  }
  if (typeof op.hlc !== 'string' || readHlcTimestamp(op.hlc) === null) {
    malformed.push('hlc is malformed');
  }
  if (op.op !== 'upsert' && op.op !== 'delete') {
    malformed.push('op must be upsert or delete');
  }
  if (op.payloadJson !== null && typeof op.payloadJson !== 'string') {
    malformed.push('payloadJson must be a string or null');
  }
  if (!isInstant(op.createdAt)) {
    malformed.push('createdAt must be an ISO 8601 instant');
  }
  if (malformed.length > 0) {
    return { code: 'MALFORMED_OP', message: malformed.join('; ') };
  }
  const entry = op as unknown as SyncOp;
  if (isHlcTooFarAhead(entry.hlc, nowMs)) {
    return {
      code: 'CLOCK_TOO_FAR_AHEAD',
      message: `hlc is more than ${SYNC_MAX_FUTURE_SKEW_MS} ms ahead of the clock`,
    };
  }
  if (!(SYNCED_ENTITY_TYPES as readonly string[]).includes(entry.entityType)) {
    return {
      code: 'UNSUPPORTED_ENTITY_TYPE',
      message: `entity type ${JSON.stringify(entry.entityType)} is not synced`,
    };
  }
  if (entry.payloadJson !== null && entry.payloadJson.length > SYNC_MAX_PAYLOAD_LENGTH) {
    return {
      code: 'PAYLOAD_TOO_LARGE',
      message: `payloadJson exceeds ${SYNC_MAX_PAYLOAD_LENGTH} UTF-16 code units`,
    };
  }
  try {
    const state = readSyncEntityState(entry);
    if (state.kind === 'ride' && state.facts.ride.provenance.dataNature === 'synthetic') {
      return { code: 'SYNTHETIC_RECORD', message: 'synthetic rides stay on the device' };
    }
  } catch (error) {
    if (error instanceof ContractViolationError) {
      return { code: 'INVALID_PAYLOAD', message: error.issues.join('; ') };
    }
    throw error;
  }
  return null;
}

// ---------------------------------------------------------------------------
// Pull
// ---------------------------------------------------------------------------

declare const syncCursorBrand: unique symbol;

/**
 * Position in the server's per-account log, derived from a server-assigned sequence number.
 * Opaque: clients store it and send it back, and never parse, compare or build one.
 *
 * It is not an HLC and must not be derived from one. A device that was offline pushes
 * operations with old HLCs; with an HLC cursor, every device that had already pulled past
 * that time would never see them. The brand makes `cursor: op.hlc` a type error, and
 * {@link asSyncCursor} rejects HLC-shaped strings at runtime.
 *
 * The sequence must become visible in order. A plain PostgreSQL sequence does not guarantee
 * that: transactions take numbers when they insert but commit in any order, so a reader can
 * pass number 11 before number 10 appears. Assign numbers under a per-account lock.
 */
export type SyncCursor = string & { readonly [syncCursorBrand]: true };

export function asSyncCursor(value: string): SyncCursor {
  if (isBlank(value) || parseHlc(value) !== null) {
    throw new ContractViolationError('INVALID_SYNC_MESSAGE', [
      `${JSON.stringify(value)} is not a sync cursor`,
    ]);
  }
  return value as SyncCursor;
}

export interface SyncPullRequest {
  protocolVersion: typeof SYNC_PROTOCOL_VERSION;
  deviceId: string;
  /** `null` reads the account's log from the start. */
  cursor: SyncCursor | null;
  /** 1 to {@link SYNC_MAX_PULL_LIMIT}. */
  limit: number;
}

export interface SyncPullResponse {
  /**
   * Operations after the cursor in server order, which is not HLC order: merge them with
   * {@link resolveSyncOps}. The requesting device's own operations are included, because a
   * reinstalled device needs them; known `opId`s are skipped. `syncedAt` is always set.
   *
   * Append them to the local operation log before the next local write. The local clock takes
   * its high-water mark from that log, and only then does a new edit sort after what it saw.
   */
  ops: SyncOpLogEntry[];
  /** Store it in the transaction that stores `ops`. `null` only while the log is empty. */
  nextCursor: SyncCursor | null;
  hasMore: boolean;
}

export const SYNC_ERROR_CODES = [
  'UNAUTHENTICATED',
  'PROTOCOL_MISMATCH',
  'INVALID_REQUEST',
  /** Unknown to this account. Pull again from `null`; repeated operations are harmless. */
  'INVALID_CURSOR',
  'INTERNAL',
] as const;
export type SyncErrorCode = (typeof SYNC_ERROR_CODES)[number];

/** The whole request failed and nothing was stored. */
export interface SyncErrorResponse {
  error: { code: SyncErrorCode; message: string };
}

// ---------------------------------------------------------------------------
// Account data
// ---------------------------------------------------------------------------

export interface AccountExportRequest {
  protocolVersion: typeof SYNC_PROTOCOL_VERSION;
}

/** Everything the server holds about the account. */
export interface AccountExportResponse {
  generatedAt: string;
  account: { accountId: string; email: string | null; createdAt: string };
  devices: { deviceId: string; firstSeenAt: string; lastSeenAt: string }[];
  /**
   * The existing JSON backup (`JourneyBackup` of `@senkiro/local-db`, current schema version),
   * complete with the operation log, so `JourneyAccess.restoreBackup` accepts it unchanged.
   */
  backup: Extract<JourneyBackupPayload, { format: 'json' }>;
}

export interface AccountDeletionRequest {
  protocolVersion: typeof SYNC_PROTOCOL_VERSION;
  /** Must equal the signed-in account; guards against deleting the wrong one. */
  confirmAccountId: string;
}

/**
 * Sent only after the deletion is committed. Operations, tombstones, devices, sessions and
 * credentials are physically removed; nothing is kept as "soft deleted". Data on the user's
 * devices stays. A device that later joins another account first resets its cursor to `null`
 * and every local `syncedAt` to `null`, otherwise its history would never be uploaded there.
 */
export interface AccountDeletionResponse {
  accountId: string;
  deletedAt: string;
  deletedOps: number;
}

// ---------------------------------------------------------------------------
// Message validation
// ---------------------------------------------------------------------------

const nonBlank = z.string().refine((value) => !isBlank(value), 'must not be blank');
const instant = z.string().refine(isInstant, 'must be an ISO 8601 instant');
const protocolVersion = z.literal(SYNC_PROTOCOL_VERSION);
const cursor = z
  .custom<SyncCursor>(
    (value) => typeof value === 'string' && !isBlank(value) && parseHlc(value) === null,
    'must be an opaque server cursor, not an HLC',
  )
  .nullable();

const pushEnvelope = z.strictObject({
  protocolVersion,
  deviceId: nonBlank,
  ops: z.array(z.looseObject({ opId: nonBlank })).max(SYNC_MAX_PUSH_OPS),
});
const pullRequest = z.strictObject({
  protocolVersion,
  deviceId: nonBlank,
  cursor,
  limit: z.int().min(1).max(SYNC_MAX_PULL_LIMIT),
});
const pushResponse = z.strictObject({
  results: z.array(
    z.discriminatedUnion('status', [
      z.strictObject({ opId: nonBlank, status: z.literal('accepted') }),
      z.strictObject({ opId: nonBlank, status: z.literal('duplicate') }),
      z.strictObject({
        opId: nonBlank,
        status: z.literal('rejected'),
        code: z.enum(SYNC_REJECTION_CODES),
        message: nonBlank,
      }),
    ]),
  ),
  serverTime: instant,
});
const pullResponse = z.strictObject({
  ops: z.array(
    z.strictObject({
      opId: nonBlank,
      hlc: z.string().refine((value) => readHlcTimestamp(value) !== null, 'malformed HLC'),
      entityType: z.enum(SYNCED_ENTITY_TYPES),
      entityId: nonBlank,
      op: z.enum(['upsert', 'delete']),
      payloadJson: z.string().nullable(),
      syncedAt: instant,
      createdAt: instant,
    }),
  ),
  nextCursor: cursor,
  hasMore: z.boolean(),
});
const deletionRequest = z.strictObject({ protocolVersion, confirmAccountId: nonBlank });

function parseMessage<T>(schema: z.ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (!result.success) {
    throw new ContractViolationError('INVALID_SYNC_MESSAGE', zodIssues(result.error));
  }
  return result.data;
}

function requireConsistent(issues: readonly string[]): void {
  if (issues.length > 0) {
    throw new ContractViolationError('INVALID_SYNC_MESSAGE', issues);
  }
}

/** A push whose envelope is valid. Each operation still has to pass {@link checkSyncOp}. */
export interface SyncPushEnvelope extends Omit<SyncPushRequest, 'ops'> {
  ops: { opId: string; [key: string]: unknown }[];
}

/**
 * Validates the envelope only, so that one bad operation is rejected on its own instead of
 * blocking the batch. An operation without an `opId` cannot be answered and fails the request.
 */
export function parseSyncPushRequest(value: unknown): SyncPushEnvelope {
  return parseMessage(pushEnvelope, value);
}

export function parseSyncPullRequest(value: unknown): SyncPullRequest {
  return parseMessage(pullRequest, value);
}

/** Checks the shape and that the results answer the request one by one, in order. */
export function parseSyncPushResponse(
  value: unknown,
  request: { readonly ops: readonly { readonly opId: string }[] },
): SyncPushResponse {
  const response = parseMessage(pushResponse, value);
  requireConsistent(
    response.results.length === request.ops.length &&
      response.results.every(({ opId }, index) => opId === request.ops[index]?.opId)
      ? []
      : ['results must answer every submitted operation in request order'],
  );
  return response;
}

/** Checks the shape and that following `nextCursor` always makes progress. */
export function parseSyncPullResponse(value: unknown, request: SyncPullRequest): SyncPullResponse {
  const response = parseMessage(pullResponse, value);
  const { ops, nextCursor, hasMore } = response;
  const issues: string[] = [];
  if (ops.length > request.limit) {
    issues.push(`page holds ${ops.length} operations, more than the limit ${request.limit}`);
  }
  if (new Set(ops.map(({ opId }) => opId)).size !== ops.length) {
    issues.push('page repeats an opId');
  }
  if (hasMore && ops.length === 0) {
    issues.push('hasMore needs a non-empty page');
  }
  if (ops.length > 0 && (nextCursor === null || nextCursor === request.cursor)) {
    issues.push('a non-empty page must advance the cursor');
  }
  if (ops.length === 0 && nextCursor !== request.cursor) {
    issues.push('an empty page must return the request cursor');
  }
  requireConsistent(issues);
  return response;
}

export function parseAccountDeletionRequest(value: unknown): AccountDeletionRequest {
  return parseMessage(deletionRequest, value);
}
