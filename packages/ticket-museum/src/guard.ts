import {
  assertValidCommemorativeTicket,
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
  readonly confirmedConnection?: boolean;
}

const ALLOWED_RENDER_OPTION_KEYS = new Set<string>(['locale', 'theme', 'confirmedConnection']);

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
  readonly confirmedConnection?: true;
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
  if (
    options.confirmedConnection !== undefined &&
    typeof options.confirmedConnection !== 'boolean'
  ) {
    issues.push('invalid confirmed connection option');
  }
  if (issues.length > 0) {
    throw new ContractViolationError('INVALID_COMMEMORATIVE_TICKET', issues);
  }
  return {
    locale: options.locale as Locale,
    theme: theme as TicketRenderTheme,
    ...(options.confirmedConnection === true ? { confirmedConnection: true as const } : {}),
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
  readonly hasMuseumMark: boolean;
  readonly forbiddenMatches: readonly string[];
  readonly viewBox: string | null;
}

function readSvgAttribute(attrs: string, name: string): string | null {
  const regex = new RegExp(`\\b${name}\\s*=\\s*["']([^"']*)["']`, 'i');
  return regex.exec(attrs)?.[1]?.trim() ?? null;
}

function readStyleProperty(attrs: string, prop: string): string | null {
  const style = readSvgAttribute(attrs, 'style');
  if (style === null) {
    return null;
  }
  const regex = new RegExp(`(?:^|;)\\s*${prop}\\s*:\\s*([^;]+)`, 'i');
  return regex.exec(style)?.[1]?.trim() ?? null;
}

function isHiddenOrZeroOpacity(attrs: string): boolean {
  const display = readStyleProperty(attrs, 'display') ?? readSvgAttribute(attrs, 'display');
  if (display?.toLowerCase() === 'none') {
    return true;
  }
  const visibility =
    readStyleProperty(attrs, 'visibility') ?? readSvgAttribute(attrs, 'visibility');
  if (visibility?.toLowerCase() === 'hidden' || visibility?.toLowerCase() === 'collapse') {
    return true;
  }
  const fill = readStyleProperty(attrs, 'fill') ?? readSvgAttribute(attrs, 'fill');
  if (fill !== null && (fill.toLowerCase() === 'none' || fill.toLowerCase() === 'transparent')) {
    return true;
  }
  for (const prop of ['opacity', 'fill-opacity'] as const) {
    const raw = readStyleProperty(attrs, prop) ?? readSvgAttribute(attrs, prop);
    if (raw !== null) {
      const num = Number(raw);
      if (!Number.isFinite(num) || num <= 0.05) {
        return true;
      }
    }
  }
  return false;
}

/**
 * The one wording on every ticket and poster that tells it is not a real one, printed where a
 * real ticket names its issuing office (P4-S12, Morii 2026-12-28). It replaces the drawn
 * `COMMEMORATIVE_WATERMARK`, which stays the stored value of every ticket.
 */
export const MUSEUM_MARK = 'SENKIRO記念館';

type ViewBox = readonly [number, number, number, number];

function isInside([minX, minY, w, h]: ViewBox, x: number, y: number): boolean {
  return x >= minX && x <= minX + w && y >= minY && y <= minY + h;
}

/** The mark as a text node, readable and inside the picture. */
function hasVisibleMarkText(svg: string, box: ViewBox): boolean {
  for (const [, attrs = '', inner = ''] of svg.matchAll(/<text\b([^>]*)>([\s\S]*?)<\/text>/gi)) {
    if (inner.replace(/<[^>]*>/g, '').trim() !== MUSEUM_MARK || isHiddenOrZeroOpacity(attrs)) {
      continue;
    }
    const size = Number.parseFloat(
      readStyleProperty(attrs, 'font-size') ?? readSvgAttribute(attrs, 'font-size') ?? '',
    );
    const x = Number.parseFloat(readSvgAttribute(attrs, 'x') ?? '');
    const y = Number.parseFloat(readSvgAttribute(attrs, 'y') ?? '');
    if (size >= 12 && isInside(box, x, y)) {
      return true;
    }
  }
  return false;
}

/** The mark in printer dots: a filled path that is wide enough to read and wholly inside. */
function hasVisibleMarkDots(svg: string, box: ViewBox): boolean {
  const groups = svg.matchAll(
    /<g data-museum-mark="([^"]*)"([^>]*)><path d="([^"]*)" fill="#[0-9a-f]{6}"\/>/g,
  );
  for (const [, mark, attrs = '', d = ''] of groups) {
    const dots = [...d.matchAll(/M(-?\d+) (-?\d+)h(\d+)/g)].map(
      ([, x, y, w]) => [Number(x), Number(y), Number(x) + Number(w)] as const,
    );
    if (mark !== MUSEUM_MARK || dots.length === 0 || /[\s;"](?!aria-label)[a-z-]+=/.test(attrs)) {
      continue;
    }
    const width = Math.max(...dots.map(([, , end]) => end)) - Math.min(...dots.map(([x]) => x));
    if (
      width >= box[2] * 0.15 &&
      dots.every(([x, y, end]) => isInside(box, x, y) && isInside(box, end, y + 1))
    ) {
      return true;
    }
  }
  return false;
}

/**
 * Pure structural inspection helper for rendered SVGs.
 * Strips comments and non-rendered metadata, verifies that `MUSEUM_MARK` is drawn visibly
 * and in bounds, and blocks machine-readable/external image tags.
 */
export function inspectRenderedSvgSafety(svg: string): RenderedSvgSafetyReport {
  const sanitized = svg
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(?:desc|title|metadata)\b[^>]*>[\s\S]*?<\/(?:desc|title|metadata)>/gi, '');
  const forbiddenMatches = FORBIDDEN_SVG_PATTERNS.filter(({ pattern }) => pattern.test(svg)).map(
    ({ label }) => label,
  );
  const viewBoxMatch = /viewBox="([^"]+)"/.exec(sanitized);
  const viewBoxRaw = viewBoxMatch?.[1] ?? null;
  let viewBoxParts: [number, number, number, number] | null = null;
  if (viewBoxRaw !== null) {
    const nums = viewBoxRaw
      .trim()
      .split(/[\s,]+/)
      .map(Number);
    if (nums.length === 4 && nums.every((n) => Number.isFinite(n))) {
      viewBoxParts = [nums[0] ?? 0, nums[1] ?? 0, nums[2] ?? 0, nums[3] ?? 0];
    }
  }
  const hasMuseumMark =
    viewBoxParts !== null &&
    viewBoxParts[2] > 0 &&
    viewBoxParts[3] > 0 &&
    (hasVisibleMarkText(sanitized, viewBoxParts) || hasVisibleMarkDots(sanitized, viewBoxParts));
  return {
    ok: hasMuseumMark && forbiddenMatches.length === 0 && viewBoxParts !== null,
    hasMuseumMark,
    forbiddenMatches,
    viewBox: viewBoxRaw,
  };
}
