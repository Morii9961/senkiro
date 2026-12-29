import {
  COMMEMORATIVE_WATERMARK,
  ContractViolationError,
  FACE_FIELD_STATUSES,
  type FaceFieldStatus,
  isPrintedTicketKind,
  isPrintedTicketLayoutId,
  PRINTED_DISCOUNTS,
  PRINTED_STOPOVER_RULES,
  type PrintedTicketFace,
  type PrintedTicketKind,
  type PrintedTicketLayoutId,
} from '@senkiro/contracts';
import { MUSEUM_MARK } from '../guard.ts';

/** Printed facts of a face, in the order the field table lists them. */
export const PRINTED_FACE_FIELDS = [
  'carrierLabel',
  'origin',
  'destination',
  'via',
  'shinkansenSection',
  'markRow',
  'validFrom',
  'validTo',
  'validityDays',
  'stopover',
  'travelDate',
  'departureTime',
  'arrivalTime',
  'trainName',
  'vehicleLabel',
  'car',
  'seat',
  'smokingRule',
  'amountYen',
  'discount',
  'connectionYen',
  'rebooked',
  'product',
  'coverage',
  'remarks',
  'salesChannel',
  'cardPurchase',
  'issues',
] as const;
export type PrintedFaceField = (typeof PRINTED_FACE_FIELDS)[number];

const FARE_FIELDS: readonly PrintedFaceField[] = [
  'origin',
  'destination',
  'via',
  'shinkansenSection',
  'markRow',
  'validFrom',
  'validTo',
  'stopover',
  'amountYen',
  'discount',
  'salesChannel',
  'cardPurchase',
  'issues',
];
const RESERVED_FIELDS: readonly PrintedFaceField[] = [
  'origin',
  'destination',
  'travelDate',
  'departureTime',
  'arrivalTime',
  'trainName',
  'car',
  'seat',
  'smokingRule',
  'amountYen',
  'rebooked',
  'salesChannel',
  'cardPurchase',
  'issues',
];
const PRIVATE_EXPRESS_FIELDS: readonly PrintedFaceField[] = [
  'carrierLabel',
  'origin',
  'destination',
  'travelDate',
  'departureTime',
  'arrivalTime',
  'trainName',
  'vehicleLabel',
  'car',
  'seat',
  'amountYen',
  'issues',
];

/**
 * Which kinds each layout has a real ticket for, and which facts that ticket prints. A pair
 * that is not listed has no reference yet and is refused rather than imitated.
 */
export const PRINTED_LAYOUT_FIELDS: Readonly<
  Record<PrintedTicketLayoutId, Partial<Record<PrintedTicketKind, readonly PrintedFaceField[]>>>
> = {
  'jr-mars-85': {
    'jr-fare': FARE_FIELDS,
    'jr-reserved-seat': RESERVED_FIELDS,
    'jr-ltd-exp-reserved': RESERVED_FIELDS,
  },
  'jr-mars-pass': {
    'jr-free-pass': [
      'product',
      'coverage',
      'validFrom',
      'validTo',
      'amountYen',
      'remarks',
      'cardPurchase',
      'issues',
    ],
  },
  'odakyu-ltd-exp': { 'private-ltd-exp': PRIVATE_EXPRESS_FIELDS },
  'odakyu-free-pass': {
    'private-free-pass': [
      'product',
      'coverage',
      'origin',
      'validFrom',
      'validTo',
      'amountYen',
      'issues',
    ],
  },
  'shinano-fare': {
    'private-fare': [
      'carrierLabel',
      'origin',
      'destination',
      'via',
      'validFrom',
      'validityDays',
      'stopover',
      'amountYen',
      'issues',
    ],
  },
  'tobu-vending': {
    'private-fare': [
      'carrierLabel',
      'origin',
      'destination',
      'validFrom',
      'validTo',
      'stopover',
      'amountYen',
      'discount',
      'issues',
    ],
  },
};

const MARKUP = /[<>]|javascript:|data:|https?:\/\//i;
const TIME = /^(?:[01]?\d|2[0-3]):[0-5]\d$/;
/** Numbers that cannot be mistaken for an issued ticket: zeros, with a part number at most. */
const FICTIONAL_SERIAL = /^0{5}-\d{2}$|^0+A0+$|^0{4}$/;
/** A commemorative face names a commemorative counter, never a real station or office. */
const FICTIONAL_OFFICE = /^記念|^SENKIRO/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isIsoDate(value: unknown): boolean {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function isText(value: unknown, max: number): value is string {
  return (
    typeof value === 'string' &&
    value.trim().length > 0 &&
    [...value].length <= max &&
    !MARKUP.test(value)
  );
}

function isTextOrNull(value: unknown, max: number): boolean {
  return value === null || isText(value, max);
}

function hasOnly(value: Record<string, unknown>, keys: readonly string[]): boolean {
  return (
    Object.keys(value).length === keys.length && keys.every((key) => Object.hasOwn(value, key))
  );
}

function isEndpoint(value: unknown): boolean {
  return (
    isRecord(value) &&
    hasOnly(value, ['name', 'roman', 'areaMark', 'lineHint']) &&
    isText(value.name, 12) &&
    isTextOrNull(value.roman, 40) &&
    isTextOrNull(value.areaMark, 1) &&
    isTextOrNull(value.lineHint, 3)
  );
}

const ISSUE_KEYS = [
  'issuedOn',
  'office',
  'machineCode',
  'serial',
  'controlCode',
  'sideCode',
] as const;

/** Machine and control codes keep their shape but carry zeros only. */
function isBlankCode(value: unknown): boolean {
  return isTextOrNull(value, 10) && !/[1-9]/.test(String(value ?? ''));
}

function isIssue(value: unknown): boolean {
  return (
    isRecord(value) &&
    hasOnly(value, ISSUE_KEYS) &&
    (value.issuedOn === null || isIsoDate(value.issuedOn)) &&
    isText(value.office, 12) &&
    FICTIONAL_OFFICE.test(value.office) &&
    [value.machineCode, value.controlCode, value.sideCode].every(isBlankCode) &&
    typeof value.serial === 'string' &&
    value.serial.length <= 24 &&
    FICTIONAL_SERIAL.test(value.serial)
  );
}

const inRange = (value: unknown, min: number, max: number) =>
  typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max;

const CHECKS: Readonly<Record<PrintedFaceField, (value: unknown) => boolean>> = {
  carrierLabel: (v) => isText(v, 10),
  origin: isEndpoint,
  destination: isEndpoint,
  via: (v) => Array.isArray(v) && v.length > 0 && v.length <= 12 && v.every((x) => isText(x, 8)),
  shinkansenSection: (v) => typeof v === 'boolean',
  markRow: (v) =>
    isRecord(v) &&
    hasOnly(v, ['solid', 'dots']) &&
    inRange(v.solid, 0, 12) &&
    inRange(v.dots, 0, 12) &&
    Number(v.solid) + Number(v.dots) <= 12,
  validFrom: isIsoDate,
  validTo: isIsoDate,
  validityDays: (v) => inRange(v, 1, 200),
  stopover: (v) => (PRINTED_STOPOVER_RULES as readonly unknown[]).includes(v),
  travelDate: isIsoDate,
  departureTime: (v) => typeof v === 'string' && TIME.test(v),
  arrivalTime: (v) => typeof v === 'string' && TIME.test(v),
  trainName: (v) => isText(v, 20),
  vehicleLabel: (v) => isText(v, 8),
  car: (v) => typeof v === 'string' && /^\d{1,2}$/.test(v),
  seat: (v) => typeof v === 'string' && /^\d{1,3}[A-Z]?$/.test(v),
  smokingRule: (v) => v === 'non-smoking',
  amountYen: (v) => inRange(v, 0, 999_999),
  discount: (v) => (PRINTED_DISCOUNTS as readonly unknown[]).includes(v),
  connectionYen: (v) => inRange(v, 0, 999_999),
  rebooked: (v) => typeof v === 'boolean',
  product: (v) =>
    isRecord(v) &&
    hasOnly(v, ['name', 'subtitle']) &&
    isText(v.name, 24) &&
    isTextOrNull(v.subtitle, 24),
  coverage: (v) =>
    Array.isArray(v) && v.length > 0 && v.length <= 12 && v.every((x) => isText(x, 16)),
  remarks: (v) =>
    Array.isArray(v) && v.length > 0 && v.length <= 4 && v.every((x) => isText(x, 120)),
  salesChannel: (v) => isText(v, 8),
  cardPurchase: (v) => typeof v === 'boolean',
  // The ticket is handed over by the museum: its name closes the issuing lines.
  issues: (v) =>
    Array.isArray(v) &&
    v.length >= 1 &&
    v.length <= 2 &&
    v.every(isIssue) &&
    v.at(-1).office === MUSEUM_MARK,
};

const ROOT_KEYS = new Set<string>([
  'kind',
  'layoutId',
  'nonValidWatermark',
  'allowsBarcode',
  ...PRINTED_FACE_FIELDS,
]);

/** Refuses unknown keys, bad formats, real-looking numbers and facts the layout never prints. */
export function validatePrintedTicketFace(raw: unknown): PrintedTicketFace {
  const issues: string[] = [];
  if (!isRecord(raw)) {
    throw new ContractViolationError('INVALID_COMMEMORATIVE_TICKET', [
      'printed ticket face must be an object',
    ]);
  }
  for (const key of Object.keys(raw)) {
    if (!ROOT_KEYS.has(key)) {
      issues.push(`unknown printed face field "${key}"`);
    }
  }
  if (raw.nonValidWatermark !== COMMEMORATIVE_WATERMARK) {
    issues.push('printed face must carry the exact watermark');
  }
  if (raw.allowsBarcode !== false) {
    issues.push('allowsBarcode must be false');
  }
  const printed =
    isPrintedTicketLayoutId(raw.layoutId) && isPrintedTicketKind(raw.kind)
      ? PRINTED_LAYOUT_FIELDS[raw.layoutId][raw.kind]
      : undefined;
  if (printed === undefined) {
    issues.push(
      `no reference ticket for kind ${JSON.stringify(raw.kind)} in layout ${JSON.stringify(raw.layoutId)}`,
    );
  }
  for (const key of PRINTED_FACE_FIELDS) {
    const field = raw[key];
    if (!isRecord(field) || !hasOnly(field, ['value', 'status', 'sourceRef'])) {
      issues.push(`${key} must be a face field object`);
      continue;
    }
    if (!FACE_FIELD_STATUSES.includes(field.status as FaceFieldStatus)) {
      issues.push(`invalid status for ${key}`);
    }
    if (field.sourceRef !== null && !isText(field.sourceRef, 200)) {
      issues.push(`invalid sourceRef for ${key}`);
    }
    if ((field.value === null) !== (field.status === 'missing')) {
      issues.push(`${key}: a missing field has no value and a value is never missing`);
    }
    if (field.value === null) {
      continue;
    }
    if (printed !== undefined && !printed.includes(key)) {
      issues.push(`${key} is not printed on this ticket`);
    }
    if (!CHECKS[key](field.value)) {
      issues.push(`${key} has an invalid value`);
    }
  }
  const from = isRecord(raw.validFrom) ? raw.validFrom.value : null;
  const to = isRecord(raw.validTo) ? raw.validTo.value : null;
  if (typeof from === 'string' && typeof to === 'string' && from > to) {
    issues.push('validFrom is after validTo');
  }
  if (issues.length > 0) {
    throw new ContractViolationError('INVALID_COMMEMORATIVE_TICKET', issues);
  }
  return raw as unknown as PrintedTicketFace;
}

/**
 * The stopover line as real tickets word it, `null` when the ticket prints none. Every zone on
 * the reference tickets is 東京都区内; how a 東京山手線内 ticket words it is not known, so that
 * line stays blank instead of borrowing 都区市内.
 */
export function stopoverLine(face: PrintedTicketFace): string | null {
  const rule = face.stopover.value;
  if (rule === 'void') {
    return '下車前途無効';
  }
  const inYamanote = [face.origin, face.destination].some(({ value }) =>
    value?.name.endsWith('山手線内'),
  );
  return rule === 'void-in-zone' && !inYamanote ? '券面表示の都区市内各駅下車前途無効' : null;
}

export interface PrintedFaceRow {
  readonly field: PrintedFaceField;
  readonly status: FaceFieldStatus;
  readonly value: string | null;
  readonly sourceRef: string | null;
}

/** Every fact this ticket prints, with a `null` value where nothing is recorded. */
export function describePrintedFace(face: PrintedTicketFace): readonly PrintedFaceRow[] {
  const fields = PRINTED_LAYOUT_FIELDS[face.layoutId][face.kind] ?? [];
  return fields.map((field) => {
    const { value, status, sourceRef } = face[field];
    if (field === 'stopover' && value === 'void-in-zone' && stopoverLine(face) === null) {
      return { field, status: 'missing', sourceRef, value: null };
    }
    return { field, status, sourceRef, value: value === null ? null : plain(field, value) };
  });
}

function plain(field: PrintedFaceField, value: unknown): string {
  if (field === 'amountYen' || field === 'connectionYen') {
    return `¥${String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ',')}`;
  }
  if (Array.isArray(value)) {
    return value
      .map((item) => plain(field, item))
      .join(field === 'via' || field === 'coverage' ? '・' : ' / ');
  }
  if (isRecord(value)) {
    if (field === 'markRow') {
      return `■ × ${value.solid} · × ${value.dots}`;
    }
    if (field === 'origin' || field === 'destination') {
      return `${value.lineHint === null ? '' : `(${value.lineHint})`}${value.name}`;
    }
    return Object.values(value)
      .filter((part) => part !== null)
      .join(' ');
  }
  return String(value);
}
