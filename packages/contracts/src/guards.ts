/**
 * Runtime honesty guards for the hard invariants of contract §1. Each guard collects every
 * problem it finds and throws one {@link ContractViolationError} listing them all.
 */
import type { Provenance, SourceRecord } from './base.ts';
import { ContractViolationError } from './errors.ts';
import { isSkId } from './ids.ts';
import {
  COMMEMORATIVE_TEMPLATE_IDS,
  COMMEMORATIVE_WATERMARK,
  type CommemorativeTicket,
  FACE_FIELD_STATUSES,
  isMuseumFareProductKind,
  isTicketFaceStyleId,
} from './journey.ts';

export { assertHonestFareQuote } from './fare.ts';

/** A ticket as produced by an editor or a JSON payload, before validation. */
export type CommemorativeTicketDraft = Omit<
  CommemorativeTicket,
  'nonValidWatermark' | 'allowsBarcode' | 'templateId' | 'fareProductKind' | 'face' | 'partSet'
> & {
  nonValidWatermark: string;
  allowsBarcode: boolean;
  templateId: string;
  fareProductKind: unknown;
  face: unknown;
  partSet: unknown;
};

/** Field names suggesting a machine-readable code. Their presence alone is a violation. */
const MACHINE_READABLE_KEY = /qr|bar_?code|magnetic|mag_?stripe|nfc|aztec|data_?matrix|pdf_?417/i;

const FACE_KEYS = new Set([
  'kind',
  'issuerLabel',
  'trainName',
  'departureTime',
  'arrivalTime',
  'car',
  'seat',
  'amountYen',
  'styleId',
]);
const FACE_FIELD_KEYS = new Set(['value', 'status', 'sourceRef']);
const FACE_STRING_FIELDS = [
  'issuerLabel',
  'trainName',
  'departureTime',
  'arrivalTime',
  'car',
  'seat',
] as const;
const PART_SET_KEYS = new Set(['setId', 'part', 'partCount']);

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function validateFaceStructure(raw: unknown, expectedKind: unknown, issues: string[]): void {
  if (raw === null) {
    return;
  }
  if (!isPlainRecord(raw)) {
    issues.push('face must be an object or null');
    return;
  }
  for (const key of Object.keys(raw)) {
    if (MACHINE_READABLE_KEY.test(key)) {
      issues.push(`machine-readable field "face.${key}" is forbidden on commemorative tickets`);
    } else if (!FACE_KEYS.has(key)) {
      issues.push(`unknown face field "${key}"`);
    }
  }
  if (!isMuseumFareProductKind(raw.kind)) {
    issues.push(`unknown face.kind ${JSON.stringify(raw.kind)}`);
  } else if (expectedKind !== raw.kind) {
    issues.push(
      `face.kind ${JSON.stringify(raw.kind)} does not match fareProductKind ${JSON.stringify(expectedKind)}`,
    );
  }

  if (Object.hasOwn(raw, 'styleId') && !isTicketFaceStyleId(raw.styleId)) {
    issues.push(`unknown face.styleId ${JSON.stringify(raw.styleId)}`);
  }

  const checkField = (key: string, kind: 'string' | 'number') => {
    const field = raw[key];
    if (!isPlainRecord(field)) {
      issues.push(`face.${key} must be a face field object`);
      return;
    }
    for (const fieldKey of Object.keys(field)) {
      if (!FACE_FIELD_KEYS.has(fieldKey)) {
        issues.push(`unknown key "face.${key}.${fieldKey}"`);
      }
    }
    if (
      typeof field.status !== 'string' ||
      !(FACE_FIELD_STATUSES as readonly string[]).includes(field.status)
    ) {
      issues.push(`invalid status for face.${key}`);
    }
    if (field.sourceRef !== null && typeof field.sourceRef !== 'string') {
      issues.push(`face.${key}.sourceRef must be string or null`);
    }
    if (field.value === null) {
      if (field.status !== 'missing') {
        issues.push(`face.${key} has null value but status ${JSON.stringify(field.status)}`);
      }
      return;
    }
    if (field.status === 'missing') {
      issues.push(`face.${key} carries a value while marked missing`);
    }
    if (kind === 'number') {
      if (
        typeof field.value !== 'number' ||
        !Number.isInteger(field.value) ||
        field.value < 0 ||
        field.value > 999_999
      ) {
        issues.push(`face.${key}.value must be an integer yen amount between 0 and 999999`);
      }
    } else if (typeof field.value !== 'string') {
      issues.push(`face.${key}.value must be a string`);
    }
  };

  for (const key of FACE_STRING_FIELDS) {
    checkField(key, 'string');
  }
  checkField('amountYen', 'number');
}

function validatePartSetStructure(raw: unknown, issues: string[]): void {
  if (raw === null) {
    return;
  }
  if (!isPlainRecord(raw)) {
    issues.push('partSet must be an object or null');
    return;
  }
  for (const key of Object.keys(raw)) {
    if (!PART_SET_KEYS.has(key)) {
      issues.push(`unknown partSet field "${key}"`);
    }
  }
  if (typeof raw.setId !== 'string' || raw.setId.trim().length === 0) {
    issues.push('partSet.setId must be a non-empty string');
  }
  if (typeof raw.part !== 'number' || !Number.isSafeInteger(raw.part) || raw.part < 1) {
    issues.push('partSet.part must be a positive safe integer');
  }
  if (
    typeof raw.partCount !== 'number' ||
    !Number.isSafeInteger(raw.partCount) ||
    raw.partCount < 1
  ) {
    issues.push('partSet.partCount must be a positive safe integer');
  }
  if (
    typeof raw.part === 'number' &&
    typeof raw.partCount === 'number' &&
    Number.isSafeInteger(raw.part) &&
    Number.isSafeInteger(raw.partCount) &&
    raw.part > raw.partCount
  ) {
    issues.push('partSet.part must not exceed partSet.partCount');
  }
}

/**
 * Invariant 5. The ticket must be a non-valid collectible: exact watermark literal, barcode
 * permanently disabled, a known template, a `ticket` SkId, structural validity of
 * `fareProductKind` / `face` / `partSet`, and no field that could carry a
 * QR code, barcode or magnetic stripe payload.
 */
export function assertValidCommemorativeTicket(
  ticket: CommemorativeTicket | CommemorativeTicketDraft,
): asserts ticket is CommemorativeTicket {
  const issues: string[] = [];
  if (ticket.nonValidWatermark !== COMMEMORATIVE_WATERMARK) {
    issues.push(
      `nonValidWatermark must be exactly ${JSON.stringify(COMMEMORATIVE_WATERMARK)}, got ${JSON.stringify(ticket.nonValidWatermark)}`,
    );
  }
  if (ticket.allowsBarcode !== false) {
    issues.push('allowsBarcode must be false');
  }
  if (!(COMMEMORATIVE_TEMPLATE_IDS as readonly string[]).includes(ticket.templateId)) {
    issues.push(`unknown templateId ${JSON.stringify(ticket.templateId)}`);
  }
  if (!isSkId(ticket.id, 'ticket')) {
    issues.push(`id ${JSON.stringify(ticket.id)} is not a ticket SkId`);
  }
  if (ticket.fareProductKind !== null && !isMuseumFareProductKind(ticket.fareProductKind)) {
    issues.push(
      `ticket ${String(ticket.id)}: unknown fareProductKind ${JSON.stringify(ticket.fareProductKind)}`,
    );
  }
  validateFaceStructure(ticket.face, ticket.fareProductKind, issues);
  validatePartSetStructure(ticket.partSet, issues);
  for (const key of Object.keys(ticket)) {
    if (key !== 'allowsBarcode' && MACHINE_READABLE_KEY.test(key)) {
      issues.push(`machine-readable field "${key}" is forbidden on commemorative tickets`);
    }
  }
  if (issues.length > 0) {
    throw new ContractViolationError('INVALID_COMMEMORATIVE_TICKET', issues);
  }
}

export interface ProvenancedRecord {
  id?: string;
  provenance: Provenance;
}

/** A main (CC BY / commercial-compatible) dataset to be checked for ODbL contamination. */
export interface MainDatasetForIsolationCheck {
  sources: readonly SourceRecord[];
  records: readonly ProvenancedRecord[];
}

/**
 * Invariant 7. A main dataset must not register or reference any share-alike source
 * (e.g. OpenStreetMap, ODbL 1.0). A source whose share-alike status is `'unknown'` is
 * rejected too: its licence must be resolved first. Every referenced `sourceId` must
 * resolve in the dataset's own registry, otherwise isolation cannot be verified.
 * ODbL layers (e.g. `TrackVerticalLayer`, urban chunks) belong in separate datasets and
 * join main data only by `SkId`.
 */
export function assertOdbLIsolation(dataset: MainDatasetForIsolationCheck): void {
  const issues: string[] = [];
  const registry = new Map<string, SourceRecord>();
  for (const source of dataset.sources) {
    registry.set(source.id, source);
    if (source.shareAlike === true) {
      issues.push(`share-alike source "${source.id}" (${source.license}) is in the main dataset`);
    } else if (source.shareAlike === 'unknown') {
      issues.push(`source "${source.id}" has unknown share-alike status`);
    }
  }
  for (const [index, record] of dataset.records.entries()) {
    const label = record.id ?? `records[${index}]`;
    for (const sourceId of record.provenance.sourceIds) {
      if (!registry.has(sourceId)) {
        issues.push(`${label} references unregistered source "${sourceId}"`);
      }
    }
  }
  if (issues.length > 0) {
    throw new ContractViolationError('ODBL_ISOLATION_VIOLATION', issues);
  }
}
