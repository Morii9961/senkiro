import {
  COMMEMORATIVE_WATERMARK,
  type CommemorativeTicket,
  type Locale,
  type LocalizedNames,
  resolveLocalizedName,
} from '@senkiro/contracts';
import { FACE_STYLE_SPECS, styledFaceCanvas } from './face-styles.ts';
import {
  FARE_PRODUCT_SPECS,
  type MuseumFareProductKind,
  type MuseumTicketFace,
  validateMuseumTicketFace,
} from './fare-products.ts';
import {
  escapeXml,
  type TicketRenderOptions,
  validateCommemorativeTicketStrict,
  validateRenderOptions,
} from './guard.ts';
import { wrapTicketText } from './layout-text.ts';
import { buildStyledFaceSvgInner } from './render-styled-face.ts';
import type { RenderedSvgArtifact } from './render-ticket.ts';
import { sealRenderedArtifact } from './sealed-artifact.ts';

/** Fixed face canvas shared by every product (keeps poster and export sizes stable). */
export const FACE_CANVAS = {
  width: 860,
  height: 500,
  watermarkBandY: 446,
  watermarkBandHeight: 54,
} as const;

const FONT_PRINT =
  "'BIZ UDGothic', 'MS Gothic', 'Osaka-Mono', 'Noto Sans Mono CJK JP', 'Noto Sans Mono CJK SC', ui-monospace, monospace";
const FONT_SANS =
  "system-ui, -apple-system, 'Segoe UI', 'Hiragino Sans', 'Noto Sans JP', 'Noto Sans SC', 'Microsoft YaHei', sans-serif";
const FONT_LATIN_MONO = "ui-monospace, 'Cascadia Mono', Consolas, 'Courier New', monospace";

const ROUTE_TIERS = [46, 40, 34, 29, 24, 20, 17] as const;

interface FacePalette {
  readonly ground: string;
  readonly pattern: string;
  readonly ink: string;
  readonly muted: string;
  readonly rule: string;
  readonly stripe: string;
  readonly ghost: string;
  readonly bandBg: string;
  readonly bandText: string;
}

const PALETTES: Readonly<Record<'jr-orange' | 'jr-blue' | 'private', FacePalette>> = {
  'jr-orange': {
    ground: '#f2d7b0',
    pattern: '#ddb07a',
    ink: '#2b2118',
    muted: '#6b5542',
    rule: '#7a4f2a',
    stripe: '#e8c595',
    ghost: 'rgba(43, 33, 24, 0.09)',
    bandBg: '#241c15',
    bandText: '#fbf6ee',
  },
  'jr-blue': {
    ground: '#dcedf0',
    pattern: '#b3d4db',
    ink: '#1c2a2e',
    muted: '#4a6066',
    rule: '#2f4f57',
    stripe: '#bde1e8',
    ghost: 'rgba(28, 42, 46, 0.09)',
    bandBg: '#1a2629',
    bandText: '#f4fafb',
  },
  private: {
    ground: '#efede6',
    pattern: '#d4cfc1',
    ink: '#25221d',
    muted: '#615a4e',
    rule: '#4a443a',
    stripe: '#e2ddd0',
    ghost: 'rgba(37, 34, 29, 0.09)',
    bandBg: '#24211c',
    bandText: '#fbfaf6',
  },
};

function paletteFor(kind: MuseumFareProductKind): FacePalette {
  if (kind === 'jr-ltd-exp-reserved') {
    return PALETTES['jr-blue'];
  }
  if (kind === 'private-fare') {
    return PALETTES.private;
  }
  return PALETTES['jr-orange'];
}

const FACE_COPY: Readonly<
  Record<
    Locale,
    {
      travelDate: string;
      record: string;
      detached: string;
      conditions: readonly [string, string];
      formatDate: (iso: string) => string;
      formatShortDate: (iso: string) => string;
      dep: (t: string) => string;
      arr: (t: string) => string;
      car: (c: string) => string;
      seat: (s: string) => string;
      amount: (yen: number) => string;
    }
  >
> = {
  'zh-CN': {
    travelDate: '乘车日',
    record: 'SENKIRO 收藏号',
    detached: '已脱离原乘车记录',
    conditions: ['限发售当日有效', '限同一列车自由席乘坐一次'],
    formatDate: (iso) => {
      const [y, m, d] = iso.split('-');
      return `${y}年${Number(m)}月${Number(d)}日`;
    },
    formatShortDate: (iso) => {
      const [, m, d] = iso.split('-');
      return `${Number(m)}月${Number(d)}日`;
    },
    dep: (t) => `${t} 开`,
    arr: (t) => `${t} 到`,
    car: (c) => `${c}号车`,
    seat: (s) => `${s}座`,
    amount: (yen) => `¥${groupYen(yen)}`,
  },
  ja: {
    travelDate: '乗車日',
    record: 'SENKIRO 収蔵番号',
    detached: '元記録から独立保存',
    conditions: ['発売当日限り有効', '同一列車の自由席に1回限り有効'],
    formatDate: (iso) => {
      const [y, m, d] = iso.split('-');
      return `${y}年${Number(m)}月${Number(d)}日`;
    },
    formatShortDate: (iso) => {
      const [, m, d] = iso.split('-');
      return `${Number(m)}月${Number(d)}日`;
    },
    dep: (t) => `（${t}発）`,
    arr: (t) => `（${t}着）`,
    car: (c) => `${c}号車`,
    seat: (s) => {
      const match = /^(\d{1,2})([A-E])$/.exec(s);
      return match ? `${match[1]}番${match[2]}席` : s;
    },
    amount: (yen) => `¥${groupYen(yen)}`,
  },
  en: {
    travelDate: 'TRAVEL DATE',
    record: 'SENKIRO RECORD',
    detached: 'Detached snapshot',
    conditions: ['Valid on the day of issue only', 'One non-reserved seat on one train'],
    formatDate: (iso) => iso,
    formatShortDate: (iso) => {
      const months = [
        'JAN',
        'FEB',
        'MAR',
        'APR',
        'MAY',
        'JUN',
        'JUL',
        'AUG',
        'SEP',
        'OCT',
        'NOV',
        'DEC',
      ];
      const [, m, d] = iso.split('-');
      return `${months[Number(m) - 1] ?? m}. ${Number(d)}`;
    },
    dep: (t) => `(${t} DEP)`,
    arr: (t) => `(${t} ARR)`,
    car: (c) => `CAR ${c}`,
    seat: (s) => {
      const match = /^(\d{1,2})([A-E])$/.exec(s);
      return match ? `SEAT ${match[1]}-${match[2]}` : s;
    },
    amount: (yen) => `¥${groupYen(yen)}`,
  },
};

function groupYen(yen: number): string {
  const digits = String(Math.trunc(yen));
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

interface StationTexts {
  readonly primary: string;
  readonly secondary: string | null;
}

function stationTexts(names: LocalizedNames, locale: Locale): StationTexts {
  const primary = resolveLocalizedName(names, locale).text;
  const rawSecondary = locale === 'en' ? names.ja : names.en;
  const secondary =
    rawSecondary === null || rawSecondary === undefined || rawSecondary.trim() === primary
      ? null
      : locale === 'en'
        ? rawSecondary.trim()
        : rawSecondary.trim().toUpperCase();
  return { primary, secondary };
}

function t(
  x: number,
  y: number,
  content: string,
  opts: {
    readonly size: number;
    readonly fill: string;
    readonly family?: string;
    readonly weight?: number;
    readonly anchor?: 'start' | 'middle' | 'end';
    readonly spacing?: string;
    readonly baseline?: 'hanging' | 'central' | 'alphabetic';
  },
): string {
  return `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" fill="${opts.fill}" font-family="${opts.family ?? FONT_PRINT}" font-size="${opts.size}" font-weight="${opts.weight ?? 400}" text-anchor="${opts.anchor ?? 'start'}"${opts.spacing ? ` letter-spacing="${opts.spacing}"` : ''} dominant-baseline="${opts.baseline ?? 'hanging'}">${escapeXml(content)}</text>`;
}

/** Renders a wrapped station block; returns markup and the bottom Y it used. */
function stationBlock(
  station: StationTexts,
  x: number,
  topY: number,
  width: number,
  anchor: 'start' | 'end' | 'middle',
  p: FacePalette,
  tiers: readonly number[] = ROUTE_TIERS,
): { readonly svg: string; readonly bottom: number } {
  const wrapped = wrapTicketText(station.primary, width, 2, tiers);
  const parts: string[] = [];
  let y = topY;
  for (const line of wrapped.lines) {
    parts.push(
      t(x, y, line, {
        size: wrapped.fontSize,
        fill: p.ink,
        weight: 700,
        anchor,
        spacing: wrapped.fontSize >= 34 ? '0.12em' : '0.04em',
      }),
    );
    y += wrapped.lineHeight;
  }
  if (station.secondary !== null) {
    const romanWrapped = wrapTicketText(station.secondary, width, 2, [13, 11.5, 10]);
    for (const line of romanWrapped.lines) {
      parts.push(
        t(x, y + 2, line, {
          size: romanWrapped.fontSize,
          fill: p.muted,
          family: FONT_LATIN_MONO,
          weight: 600,
          anchor,
          spacing: '0.06em',
        }),
      );
      y += romanWrapped.lineHeight;
    }
  }
  return { svg: parts.join('\n      '), bottom: y };
}

function patternDefs(uid: string, p: FacePalette): string {
  return `
    <clipPath id="face-clip-${uid}">
      <rect x="0" y="0" width="${FACE_CANVAS.width}" height="${FACE_CANVAS.height}" rx="10" />
    </clipPath>
    <pattern id="face-lattice-${uid}" width="36" height="24" patternUnits="userSpaceOnUse">
      <path d="M 0 12 L 18 0 L 36 12 L 18 24 Z" fill="none" stroke="${p.pattern}" stroke-width="0.8" opacity="0.7" />
      <path d="M 18 7 V 17 M 13 12 H 23" stroke="${p.pattern}" stroke-width="0.7" opacity="0.55" />
    </pattern>`;
}

function commonOverlay(ticket: CommemorativeTicket, locale: Locale, p: FacePalette): string {
  const copy = FACE_COPY[locale];
  const { width: w, height: h, watermarkBandY, watermarkBandHeight } = FACE_CANVAS;
  const serial = ticket.id.replace('sk:ticket:', '').toUpperCase();
  return `
      <g transform="translate(${w / 2}, ${(h * 0.6).toFixed(1)}) rotate(-9)">
        ${t(0, 0, COMMEMORATIVE_WATERMARK, { size: 30, fill: p.ghost, family: FONT_LATIN_MONO, weight: 700, anchor: 'middle', spacing: '0.16em', baseline: 'central' })}
      </g>
      ${t(w - 40, 412, `${copy.record} ${serial}`, { size: 10.5, fill: p.muted, family: FONT_LATIN_MONO, anchor: 'end' })}
      ${ticket.rideId === null ? t(w - 40, 394, copy.detached, { size: 11, fill: p.muted, family: FONT_SANS, weight: 700, anchor: 'end' }) : ''}
      <rect x="0" y="${watermarkBandY}" width="${w}" height="${watermarkBandHeight}" fill="${p.bandBg}" />
      ${t(w / 2, watermarkBandY + watermarkBandHeight / 2, COMMEMORATIVE_WATERMARK, { size: 16, fill: p.bandText, family: FONT_LATIN_MONO, weight: 700, anchor: 'middle', spacing: '0.16em', baseline: 'central' })}`;
}

function issuerBox(face: MuseumTicketFace, x: number, y: number, p: FacePalette): string {
  if (face.issuerLabel.value === null) {
    return '';
  }
  const label = face.issuerLabel.value;
  const width = Math.max(64, Math.round(label.length * 17 + 20));
  return `
      <rect x="${x}" y="${y}" width="${width}" height="30" rx="3" fill="none" stroke="${p.ink}" stroke-width="1.6" />
      ${t(x + width / 2, y + 15, label, { size: 15, fill: p.ink, weight: 700, anchor: 'middle', baseline: 'central' })}`;
}

function amountText(face: MuseumTicketFace, locale: Locale): string | null {
  return face.amountYen.value === null ? null : FACE_COPY[locale].amount(face.amountYen.value);
}

function routeRow(
  ticket: CommemorativeTicket,
  locale: Locale,
  p: FacePalette,
  topY: number,
  arrow: 'triangle' | 'line',
): { readonly svg: string; readonly bottom: number } {
  const origin = stationTexts(ticket.displayOrigin, locale);
  const destination = stationTexts(ticket.displayDestination, locale);
  const left = stationBlock(origin, 40, topY, 340, 'start', p);
  const right = stationBlock(destination, 470, topY, 350, 'start', p);
  const arrowY = topY + 22;
  const arrowSvg =
    arrow === 'triangle'
      ? `<polygon points="${408},${arrowY - 13} ${436},${arrowY} ${408},${arrowY + 13}" fill="${p.ink}" />`
      : `<g stroke="${p.ink}" stroke-width="3" fill="none" stroke-linecap="round"><line x1="398" y1="${arrowY}" x2="440" y2="${arrowY}" /><polyline points="428,${arrowY - 9} 441,${arrowY} 428,${arrowY + 9}" /></g>`;
  return {
    svg: `${left.svg}\n      ${arrowSvg}\n      ${right.svg}`,
    bottom: Math.max(left.bottom, right.bottom),
  };
}

function jrFareBody(
  ticket: CommemorativeTicket,
  face: MuseumTicketFace,
  locale: Locale,
  p: FacePalette,
  unreserved: boolean,
): string {
  const copy = FACE_COPY[locale];
  const spec = FARE_PRODUCT_SPECS[face.kind];
  const title = unreserved
    ? `${t(40, 70, spec.printedTitleEn, { size: 14, fill: p.ink, family: FONT_LATIN_MONO, weight: 700, spacing: '0.08em' })}
      ${t(40, 90, spec.printedTitleJa.split('').join(' '), { size: 28, fill: p.ink, weight: 700 })}
      <line x1="40" y1="128" x2="560" y2="128" stroke="${p.rule}" stroke-width="1.6" />`
    : `${t(40, 76, spec.printedTitleJa.split('').join(' '), { size: 28, fill: p.ink, weight: 700 })}
      ${t(176, 84, `(${spec.printedTitleEn})`, { size: 17, fill: p.ink, family: FONT_LATIN_MONO, weight: 700, spacing: '0.06em' })}
      <line x1="40" y1="128" x2="560" y2="128" stroke="${p.rule}" stroke-width="1.2" opacity="0.6" />`;
  const route = routeRow(ticket, locale, p, 150, 'triangle');
  const amount = amountText(face, locale);
  const conditionsY = Math.max(route.bottom + 18, 318);
  const conditions = unreserved
    ? copy.conditions
        .map((line, i) =>
          t(40, conditionsY + i * 22, `• ${line}`, { size: 14, fill: p.ink, weight: 600 }),
        )
        .join('\n      ')
    : '';
  return `
      ${issuerBox(face, 40, 26, p)}
      ${title}
      ${route.svg}
      ${amount === null ? '' : t(820, Math.max(route.bottom + 22, 250), amount, { size: 34, fill: p.ink, family: FONT_LATIN_MONO, weight: 700, anchor: 'end' })}
      ${conditions}
      ${t(40, 404, `${copy.travelDate} ${copy.formatDate(ticket.travelDate)}`, { size: 14, fill: p.ink, weight: 600 })}`;
}

function jrReservedBody(
  ticket: CommemorativeTicket,
  face: MuseumTicketFace,
  locale: Locale,
  p: FacePalette,
): string {
  const copy = FACE_COPY[locale];
  const spec = FARE_PRODUCT_SPECS[face.kind];
  const route = routeRow(ticket, locale, p, 108, 'line');
  const specY = Math.max(route.bottom + 14, 238);
  const timeParts = [
    face.departureTime.value === null ? null : copy.dep(face.departureTime.value),
    face.arrivalTime.value === null ? null : copy.arr(face.arrivalTime.value),
  ].filter((part): part is string => part !== null);
  const seatParts = [
    face.car.value === null ? null : copy.car(face.car.value),
    face.seat.value === null ? null : copy.seat(face.seat.value),
  ].filter((part): part is string => part !== null);
  const amount = amountText(face, locale);
  return `
      <rect x="0" y="${specY + 92}" width="${FACE_CANVAS.width}" height="36" fill="${p.stripe}" />
      ${issuerBox(face, 40, 22, p)}
      ${t(430, 22, spec.printedTitleJa.split('').join(' '), { size: 24, fill: p.ink, weight: 700, anchor: 'middle' })}
      ${t(430, 54, spec.printedTitleEn, { size: 13, fill: p.ink, family: FONT_LATIN_MONO, weight: 700, anchor: 'middle', spacing: '0.06em' })}
      <line x1="330" y1="76" x2="530" y2="76" stroke="${p.rule}" stroke-width="1.6" />
      ${route.svg}
      ${t(40, specY, `${copy.formatShortDate(ticket.travelDate)} ${timeParts.join(' ')}`.trim(), { size: 21, fill: p.ink, weight: 700 })}
      ${seatParts.length > 0 ? t(820, specY, seatParts.join(' '), { size: 21, fill: p.ink, weight: 700, anchor: 'end' }) : ''}
      ${face.trainName.value === null ? '' : t(40, specY + 32, face.trainName.value, { size: 19, fill: p.ink, weight: 700 })}
      ${amount === null ? '' : t(40, specY + 62, amount, { size: 26, fill: p.ink, family: FONT_LATIN_MONO, weight: 700 })}
      ${t(40, 404, `${copy.travelDate} ${copy.formatDate(ticket.travelDate)}`, { size: 13, fill: p.muted, weight: 600 })}`;
}

function privateFareBody(
  ticket: CommemorativeTicket,
  face: MuseumTicketFace,
  locale: Locale,
  p: FacePalette,
): string {
  const copy = FACE_COPY[locale];
  const origin = stationTexts(ticket.displayOrigin, locale);
  const destination = stationTexts(ticket.displayDestination, locale);
  const left = stationBlock(origin, 100, 120, 300, 'start', p, [40, 34, 28, 23, 19, 16]);
  const right = stationBlock(destination, 480, 120, 300, 'start', p, [40, 34, 28, 23, 19, 16]);
  const bottom = Math.max(left.bottom, right.bottom);
  const amount =
    face.amountYen.value === null
      ? null
      : locale === 'en'
        ? copy.amount(face.amountYen.value)
        : `${groupYen(face.amountYen.value)}円`;
  return `
      <rect x="0" y="0" width="72" height="${FACE_CANVAS.watermarkBandY}" fill="${p.stripe}" />
      <rect x="${FACE_CANVAS.width - 26}" y="0" width="26" height="${FACE_CANVAS.watermarkBandY}" fill="${p.stripe}" />
      <g transform="translate(40, 223) rotate(-90)">
        ${t(0, 0, copy.formatDate(ticket.travelDate), { size: 17, fill: p.ink, weight: 700, anchor: 'middle', baseline: 'central' })}
      </g>
      ${face.issuerLabel.value === null ? '' : t(100, 34, face.issuerLabel.value, { size: 24, fill: p.ink, weight: 700, spacing: '0.12em' })}
      <line x1="100" y1="86" x2="800" y2="86" stroke="${p.rule}" stroke-width="1" opacity="0.55" />
      ${left.svg}
      <g stroke="${p.ink}" stroke-width="2.6" fill="none"><line x1="420" y1="142" x2="456" y2="142" /></g>
      ${right.svg}
      ${amount === null ? '' : t(800, Math.max(bottom + 20, 300), amount, { size: 34, fill: p.ink, family: FONT_PRINT, weight: 700, anchor: 'end' })}`;
}

/** Canvas of a face: v1.1 faces keep {@link FACE_CANVAS}; styled faces follow their stock. */
export function faceCanvasOf(face: Pick<MuseumTicketFace, 'kind' | 'styleId'>): {
  readonly width: number;
  readonly height: number;
} {
  if (face.styleId === undefined) {
    return { width: FACE_CANVAS.width, height: FACE_CANVAS.height };
  }
  const canvas = styledFaceCanvas(face.kind);
  return { width: canvas.width, height: canvas.height };
}

/**
 * Internal face generator shared by face exports and the poster. Assumes validated inputs.
 * Faces carrying a v1.2 `styleId` use the operator style; others keep the P3.5-F1 look.
 */
export function buildFaceSvgInner(
  ticket: CommemorativeTicket,
  face: MuseumTicketFace,
  locale: Locale,
  uid: string,
  confirmedConnection = false,
): {
  readonly spec: { readonly width: number; readonly height: number };
  readonly defs: string;
  readonly body: string;
} {
  if (face.styleId !== undefined) {
    return buildStyledFaceSvgInner(ticket, face, face.styleId, uid, confirmedConnection);
  }
  const p = paletteFor(face.kind);
  const { width: w, height: h } = FACE_CANVAS;
  const content =
    face.kind === 'jr-fare'
      ? jrFareBody(ticket, face, locale, p, false)
      : face.kind === 'jr-ltd-exp-unreserved'
        ? jrFareBody(ticket, face, locale, p, true)
        : face.kind === 'jr-ltd-exp-reserved'
          ? jrReservedBody(ticket, face, locale, p)
          : privateFareBody(ticket, face, locale, p);
  const body = `
    <g clip-path="url(#face-clip-${uid})" data-face-kind="${face.kind}">
      <rect width="${w}" height="${h}" fill="${p.ground}" />
      <rect width="${w}" height="${FACE_CANVAS.watermarkBandY}" fill="url(#face-lattice-${uid})" />
      ${content}
      ${commonOverlay(ticket, locale, p)}
    </g>
    <rect x="0.7" y="0.7" width="${w - 1.4}" height="${h - 1.4}" rx="10" fill="none" stroke="${p.rule}" stroke-width="1.2" opacity="0.5" />`;
  return { spec: { width: w, height: h }, defs: patternDefs(uid, p), body };
}

/**
 * Fixed render entry for product-specific faces. Validates the contract ticket, the face facts
 * and the render options, then seals the SVG so only this output can be exported.
 */
export function renderTicketFaceSvg(
  rawTicket: unknown,
  rawFace: unknown,
  rawOptions: TicketRenderOptions,
): RenderedSvgArtifact {
  const ticket = validateCommemorativeTicketStrict(rawTicket);
  const face = validateMuseumTicketFace(rawFace);
  const { locale, confirmedConnection } = validateRenderOptions(rawOptions);
  const uid = `f-${face.kind}-${ticket.id.replace(/[^a-z0-9]/gi, '-')}`;
  const inner = buildFaceSvgInner(ticket, face, locale, uid, confirmedConnection);
  const title =
    face.styleId === undefined
      ? FARE_PRODUCT_SPECS[face.kind].uiName[locale]
      : `${FARE_PRODUCT_SPECS[face.kind].uiName[locale]} · ${FACE_STYLE_SPECS[face.styleId].uiName[locale]}`;
  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${inner.spec.width} ${inner.spec.height}" width="${inner.spec.width}" height="${inner.spec.height}" role="img" aria-label="${escapeXml(`${title} — ${COMMEMORATIVE_WATERMARK}`)}">`,
    `  <defs>${inner.defs}</defs>`,
    `  ${inner.body}`,
    `</svg>`,
  ].join('\n');
  return sealRenderedArtifact('ticket', {
    svg,
    width: inner.spec.width,
    height: inner.spec.height,
  });
}
