import {
  assertValidCommemorativeTicket,
  COMMEMORATIVE_WATERMARK,
  type CommemorativeTicket,
  type CommemorativeTicketDraft,
  ContractViolationError,
  isLocale,
  type JourneyPosterInput,
  type Locale,
} from '@senkiro/contracts';

export type TicketRenderTheme = 'light' | 'dark';

export interface TicketRenderOptions {
  readonly locale: Locale;
  readonly theme?: TicketRenderTheme;
}

const ALLOWED_RENDER_OPTION_KEYS = new Set<string>(['locale', 'theme']);

const FORBIDDEN_KEY_PATTERN =
  /qr|aztec|code_?128|pdf_?417|bar_?code|data_?matrix|magnetic|mag_?stripe|nfc|rfid|symbology|hide_?watermark|omit_?watermark|watermark_?opacity|watermark_?override|crop_?watermark|disable_?watermark|custom_?svg|raw_?svg|image_?payload|image_?url|data_?uri|external_?image|stamp_?svg|logo_?url|custom_?html/i;

const MARKUP_INJECTION_PATTERN =
  /[<>]|javascript:|data:image\/|xlink:href|on(?:load|error|click)=|https?:\/\//i;

const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isValidIsoCalendarDate(value: string): boolean {
  const match = ISO_DATE_PATTERN.exec(value);
  if (match === null) {
    return false;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
  );
}

function collectKeyAndMarkupViolations(
  value: unknown,
  path: string,
  issues: string[],
  seen = new Set<unknown>(),
): void {
  if (typeof value === 'string') {
    if (MARKUP_INJECTION_PATTERN.test(value)) {
      issues.push(`markup/protocol injection detected in ${path}`);
    }
    return;
  }
  if (Array.isArray(value)) {
    for (const [index, item] of value.entries()) {
      collectKeyAndMarkupViolations(item, `${path}[${index}]`, issues, seen);
    }
    return;
  }
  if (!isRecord(value) || seen.has(value)) {
    return;
  }
  seen.add(value);
  for (const [key, entry] of Object.entries(value)) {
    if (key !== 'allowsBarcode' && FORBIDDEN_KEY_PATTERN.test(key)) {
      issues.push(`forbidden field "${path}.${key}" is rejected on commemorative tickets`);
    }
    collectKeyAndMarkupViolations(entry, `${path}.${key}`, issues, seen);
  }
}

/**
 * Escapes all XML/SVG-significant characters before inserting text into SVG elements.
 */
export function escapeXml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

/**
 * Strict S1 guard wrapping `@senkiro/contracts#assertValidCommemorativeTicket` with
 * recursive anti-barcode/anti-watermark-bypass/anti-markup checks.
 */
export function validateCommemorativeTicketStrict(input: unknown): CommemorativeTicket {
  if (!isRecord(input)) {
    throw new ContractViolationError('INVALID_COMMEMORATIVE_TICKET', [
      'ticket payload must be a non-null object',
    ]);
  }

  const issues: string[] = [];
  try {
    assertValidCommemorativeTicket(input as unknown as CommemorativeTicketDraft);
  } catch (error: unknown) {
    if (error instanceof ContractViolationError) {
      issues.push(...error.issues);
    } else {
      issues.push(String(error));
    }
  }

  collectKeyAndMarkupViolations(input, 'ticket', issues);

  if (typeof input.travelDate !== 'string' || !isValidIsoCalendarDate(input.travelDate)) {
    issues.push(`invalid travelDate ${JSON.stringify(input.travelDate)}`);
  }

  if (input.seatClassLabel !== null && typeof input.seatClassLabel !== 'string') {
    issues.push('seatClassLabel must be string or null');
  }

  if (issues.length > 0) {
    throw new ContractViolationError('INVALID_COMMEMORATIVE_TICKET', issues);
  }

  return input as unknown as CommemorativeTicket;
}

/**
 * Rejects any undocumented render options (such as watermark opacity, hiding, cropping,
 * barcode symbology requests, or custom image payloads).
 */
export function validateRenderOptions(options: unknown): {
  readonly locale: Locale;
  readonly theme: TicketRenderTheme;
} {
  if (!isRecord(options)) {
    throw new ContractViolationError('INVALID_COMMEMORATIVE_TICKET', [
      'render options must be an object',
    ]);
  }
  const issues: string[] = [];
  for (const [key, value] of Object.entries(options)) {
    if (!ALLOWED_RENDER_OPTION_KEYS.has(key) || FORBIDDEN_KEY_PATTERN.test(key)) {
      issues.push(`forbidden render option "${key}"`);
    }
    if (typeof value === 'string' && MARKUP_INJECTION_PATTERN.test(value)) {
      issues.push(`markup/protocol injection detected in options.${key}`);
    }
  }
  if (!isLocale(options.locale)) {
    issues.push(`invalid locale ${JSON.stringify(options.locale)}`);
  }
  const theme = options.theme ?? 'light';
  if (theme !== 'light' && theme !== 'dark') {
    issues.push(`invalid theme ${JSON.stringify(options.theme)}`);
  }
  if (issues.length > 0) {
    throw new ContractViolationError('INVALID_COMMEMORATIVE_TICKET', issues);
  }
  return {
    locale: options.locale as Locale,
    theme: theme as TicketRenderTheme,
  };
}

/**
 * Validates `JourneyPosterInput` per W0 contract:
 * - Ticket passes strict commemorative validation
 * - `ticket.rideId` is non-null (detached tickets cannot produce a linked ride poster)
 * - The linked ride exists in `snapshot.timeline` and is non-synthetic
 */
export function validatePosterInputStrict(input: unknown): JourneyPosterInput {
  if (!isRecord(input)) {
    throw new ContractViolationError('INVALID_COMMEMORATIVE_TICKET', [
      'poster input must be an object',
    ]);
  }

  const issues: string[] = [];
  let validatedTicket: CommemorativeTicket | null = null;
  try {
    validatedTicket = validateCommemorativeTicketStrict(input.ticket);
  } catch (error: unknown) {
    if (error instanceof ContractViolationError) {
      issues.push(...error.issues);
    } else {
      issues.push(String(error));
    }
  }

  collectKeyAndMarkupViolations(input, 'poster', issues);

  if (validatedTicket !== null && validatedTicket.rideId === null) {
    issues.push('poster requires a ticket linked to an eligible ride (rideId is null)');
  }

  if (!isRecord(input.snapshot) || !Array.isArray(input.snapshot.timeline)) {
    issues.push('poster requires a valid JourneySnapshot with timeline');
  } else if (validatedTicket !== null && validatedTicket.rideId !== null) {
    const linked = input.snapshot.timeline.find(
      (entry): entry is { ride: { id: string; provenance?: { dataNature?: string } } } =>
        isRecord(entry) && isRecord(entry.ride) && entry.ride.id === validatedTicket?.rideId,
    );
    if (!linked) {
      issues.push(`linked ride "${validatedTicket.rideId}" is missing from snapshot.timeline`);
    } else if (linked.ride.provenance?.dataNature === 'synthetic') {
      issues.push('synthetic rides cannot be used for journey posters');
    }
  }

  if (issues.length > 0) {
    throw new ContractViolationError('INVALID_COMMEMORATIVE_TICKET', issues);
  }

  return input as unknown as JourneyPosterInput;
}

const FORBIDDEN_SVG_PATTERNS: readonly { label: string; pattern: RegExp }[] = [
  { label: '<image', pattern: /<image\b/i },
  { label: '<foreignObject', pattern: /<foreignObject\b/i },
  { label: '<script', pattern: /<script\b/i },
  { label: 'data:image', pattern: /data:image\//i },
  { label: 'external http(s) URL', pattern: /https?:\/\/(?!www\.w3\.org\/2000\/svg\b)/i },
  { label: 'xlink:href', pattern: /xlink:href/i },
];

export interface RenderedSvgSafetyReport {
  readonly ok: boolean;
  readonly hasExactWatermark: boolean;
  readonly forbiddenMatches: readonly string[];
  readonly viewBox: string | null;
}

/**
 * Pure structural inspection helper for exported/rendered SVGs.
 */
export function inspectRenderedSvgSafety(svg: string): RenderedSvgSafetyReport {
  const hasExactWatermark =
    svg.includes(escapeXml(COMMEMORATIVE_WATERMARK)) || svg.includes(COMMEMORATIVE_WATERMARK);
  const forbiddenMatches = FORBIDDEN_SVG_PATTERNS.filter(({ pattern }) => pattern.test(svg)).map(
    ({ label }) => label,
  );
  const viewBoxMatch = /viewBox="([^"]+)"/.exec(svg);
  return {
    ok: hasExactWatermark && forbiddenMatches.length === 0 && viewBoxMatch !== null,
    hasExactWatermark,
    forbiddenMatches,
    viewBox: viewBoxMatch?.[1] ?? null,
  };
}
