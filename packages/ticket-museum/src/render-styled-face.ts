import {
  COMMEMORATIVE_WATERMARK,
  type CommemorativeTicket,
  type LocalizedNames,
  type MuseumTicketFace,
  resolveLocalizedName,
  type TicketFaceStyleId,
} from '@senkiro/contracts';
import {
  FACE_STYLE_SPECS,
  type FaceStylePalette,
  type FaceStyleSpec,
  type GroundPattern,
  isJrOperatorId,
  type StyledFaceCanvas,
  styledFaceCanvas,
} from './face-styles.ts';
import { escapeXml } from './guard.ts';
import { wrapTicketText } from './layout-text.ts';

/**
 * P3.5-W4-S6 · Renders a face with an operator style. Printed copy follows the Japanese
 * wording seen on the reference faces whatever the UI locale; station names print in
 * Japanese with the romanised name underneath, as on C04, C07 and C09.
 *
 * Facts come only from the ticket and its face (route, travel date, recorded fields). The
 * validity lines are product rules visible on the references; they sit beside the permanent
 * "SAMPLE · 記念用 · 乗車不可" watermark, so the card can never be read as a valid ticket.
 */

const FONT_PRINT =
  "'BIZ UDGothic', 'MS Gothic', 'Osaka-Mono', 'Noto Sans Mono CJK JP', 'Noto Sans Mono CJK SC', ui-monospace, monospace";
const FONT_MINCHO =
  "'BIZ UDMincho', 'Yu Mincho', 'MS Mincho', 'Hiragino Mincho ProN', 'Noto Serif CJK JP', serif";
const FONT_LATIN = "ui-monospace, 'Cascadia Mono', Consolas, 'Courier New', monospace";
/** Latin digits for amounts (CJK monospace commas print full-width), CJK fallback for 円. */
const FONT_AMOUNT = `${FONT_LATIN.replace(', monospace', '')}, ${FONT_PRINT}`;

/** Product-rule lines printed on the references (C02, C03, C07, C09, C13; 13B for 自由席). */
export const STYLED_VALIDITY_LINES = {
  fare: ['発売当日限り有効', '下車前途無効'],
  unreserved: ['発売当日限り有効', '同一列車の自由席に1回限り有効'],
} as const;

interface TextOpts {
  readonly size: number;
  readonly fill: string;
  readonly family?: string;
  readonly weight?: number;
  readonly anchor?: 'start' | 'middle' | 'end';
  readonly spacing?: string;
  readonly baseline?: 'hanging' | 'central' | 'alphabetic';
}

function t(x: number, y: number, content: string, o: TextOpts): string {
  return `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" fill="${o.fill}" font-family="${o.family ?? FONT_PRINT}" font-size="${o.size}" font-weight="${o.weight ?? 400}" text-anchor="${o.anchor ?? 'start'}"${o.spacing ? ` letter-spacing="${o.spacing}"` : ''} dominant-baseline="${o.baseline ?? 'hanging'}">${escapeXml(content)}</text>`;
}

function groupYen(yen: number): string {
  return String(Math.trunc(yen)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

function spaced(text: string): string {
  return text.split('').join(' ');
}

function dateParts(iso: string): { y: number; m: number; d: number } {
  const [y, m, d] = iso.split('-').map(Number);
  return { y: y ?? 0, m: m ?? 0, d: d ?? 0 };
}

/** Japanese era year, as printed on C13 (平成元年…). Reiwa from 2019-05-01. */
export function japaneseEraDate(iso: string): string {
  const { y, m, d } = dateParts(iso);
  const reiwa = y > 2019 || (y === 2019 && m >= 5);
  const eraYear = reiwa ? y - 2018 : y - 1988;
  const era = reiwa ? '令和' : '平成';
  return `${era}${eraYear === 1 ? '元' : eraYear}年${m}月${d}日`;
}

function formatDate(iso: string, style: FaceStyleSpec['dateStyle']): string {
  const { y, m, d } = dateParts(iso);
  if (style === 'kanji') {
    return japaneseEraDate(iso);
  }
  return style === 'dash'
    ? `${y}-${m}-${d}`
    : `${y}.${String(m).padStart(2, '0')}.${String(d).padStart(2, '0')}`;
}

interface StationPrint {
  readonly primary: string;
  readonly roman: string | null;
}

function stationPrint(names: LocalizedNames, upper: boolean): StationPrint {
  const primary = (names.ja?.trim() || resolveLocalizedName(names, 'ja').text).trim();
  const en = names.en?.trim() ?? '';
  const roman = en.length === 0 || en === primary ? null : upper ? en.toUpperCase() : en;
  return { primary, roman };
}

function stationBlock(
  station: StationPrint,
  x: number,
  topY: number,
  width: number,
  anchor: 'start' | 'middle' | 'end',
  p: FaceStylePalette,
  tiers: readonly number[],
  family: string = FONT_PRINT,
): { readonly svg: string; readonly bottom: number } {
  const wrapped = wrapTicketText(station.primary, width, 2, tiers);
  const parts: string[] = [];
  let y = topY;
  for (const line of wrapped.lines) {
    parts.push(
      t(x, y, line, {
        size: wrapped.fontSize,
        fill: p.ink,
        family,
        weight: 700,
        anchor,
        spacing: wrapped.fontSize >= 34 ? '0.1em' : '0.03em',
      }),
    );
    y += wrapped.lineHeight;
  }
  if (station.roman !== null) {
    const roman = wrapTicketText(station.roman, width, 1, [14, 12, 10.5]);
    for (const line of roman.lines) {
      parts.push(
        t(x, y + 2, line, {
          size: roman.fontSize,
          fill: p.muted,
          family: FONT_LATIN,
          weight: 600,
          anchor,
          spacing: '0.06em',
        }),
      );
      y += roman.lineHeight;
    }
  }
  return { svg: parts.join('\n      '), bottom: y };
}

/** Ground patterns: SENKIRO drawings in the observed colour family, never traced. */
function patternDef(id: string, kind: GroundPattern, p: FaceStylePalette): string {
  const c = p.pattern;
  switch (kind) {
    case 'band-hatch':
      return `<pattern id="${id}" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><line x1="0" y1="0" x2="0" y2="10" stroke="${c}" stroke-width="0.9" opacity="0.55" /></pattern>`;
    case 'weave':
      return `<pattern id="${id}" width="16" height="16" patternUnits="userSpaceOnUse"><path d="M0 4 H8 M8 12 H16 M4 8 V16 M12 0 V8" stroke="${c}" stroke-width="1.1" fill="none" opacity="0.75" /><rect x="0" y="0" width="16" height="16" fill="none" stroke="${c}" stroke-width="0.5" opacity="0.45" /></pattern>`;
    case 'diamond':
      return `<pattern id="${id}" width="28" height="18" patternUnits="userSpaceOnUse"><path d="M0 9 L14 0 L28 9 L14 18 Z" fill="none" stroke="${c}" stroke-width="0.8" opacity="0.7" /><circle cx="14" cy="9" r="1.2" fill="${c}" opacity="0.6" /></pattern>`;
    case 'pill-scatter':
      return `<pattern id="${id}" width="22" height="14" patternUnits="userSpaceOnUse"><rect x="2" y="3" width="7" height="3.2" rx="1.6" fill="${c}" opacity="0.55" /><rect x="13" y="10" width="7" height="3.2" rx="1.6" fill="${c}" opacity="0.55" /></pattern>`;
    case 'fine-stripe':
      return `<pattern id="${id}" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(-20)"><line x1="0" y1="0" x2="0" y2="6" stroke="${c}" stroke-width="0.7" opacity="0.6" /></pattern>`;
    case 'dot':
      return `<pattern id="${id}" width="9" height="9" patternUnits="userSpaceOnUse"><circle cx="2.5" cy="2.5" r="1.4" fill="${c}" opacity="0.7" /><circle cx="7" cy="7" r="1.4" fill="${c}" opacity="0.7" /></pattern>`;
    case 'rule-lines':
      return `<pattern id="${id}" width="12" height="12" patternUnits="userSpaceOnUse"><line x1="0" y1="11.5" x2="12" y2="11.5" stroke="${c}" stroke-width="0.6" opacity="0.6" /></pattern>`;
    case 'micro-grid':
      return `<pattern id="${id}" width="8" height="8" patternUnits="userSpaceOnUse"><path d="M8 0 V8 H0" fill="none" stroke="${c}" stroke-width="0.45" opacity="0.55" /></pattern>`;
    case 'rose-weave':
      return `<pattern id="${id}" width="14" height="14" patternUnits="userSpaceOnUse"><path d="M0 7 Q3.5 2 7 7 T14 7" fill="none" stroke="${c}" stroke-width="0.9" opacity="0.7" /><path d="M7 0 V14" stroke="${c}" stroke-width="0.4" opacity="0.45" /></pattern>`;
    case 'senkiro-grid':
      return `<pattern id="${id}" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M20 0 V20 H0" fill="none" stroke="${c}" stroke-width="0.6" opacity="0.6" /><circle cx="10" cy="10" r="0.9" fill="${c}" opacity="0.6" /></pattern>`;
    case 'none':
      return '';
  }
  return '';
}

interface FaceContext {
  readonly confirmedConnection: boolean;
  readonly ticket: CommemorativeTicket;
  readonly face: MuseumTicketFace;
  readonly spec: FaceStyleSpec;
  readonly p: FaceStylePalette;
  readonly canvas: StyledFaceCanvas;
}

function issuerText(face: MuseumTicketFace): string | null {
  return face.issuerLabel.value;
}

function amountYen(face: MuseumTicketFace): number | null {
  return face.amountYen.value;
}

function validityLines(face: MuseumTicketFace): readonly string[] {
  return face.kind === 'jr-ltd-exp-unreserved'
    ? STYLED_VALIDITY_LINES.unreserved
    : STYLED_VALIDITY_LINES.fare;
}

function titleFor(face: MuseumTicketFace): string {
  switch (face.kind) {
    case 'jr-ltd-exp-unreserved':
      return '自由席特急券';
    case 'jr-ltd-exp-reserved':
      return '特急券';
    default:
      return '乗車券';
  }
}

function serialOf(ticket: CommemorativeTicket): string {
  return ticket.id.replace('sk:ticket:', '').toUpperCase();
}

/** Bottom line shared by every style: date, issuer, SENKIRO record number, layout note. */
function footer(c: FaceContext, y: number, x0: number, x1: number, withDate = true): string {
  const issuer = issuerText(c.face);
  const left = [withDate ? formatDate(c.ticket.travelDate, c.spec.dateStyle) : null, issuer]
    .filter((part): part is string => part !== null)
    .join('　');
  const note =
    c.spec.id === 'generic-original' ? 'SENKIRO オリジナル様式' : '記念券・版式参考・寸法近似';
  return `
      ${t(x0, y, left, { size: 15, fill: c.p.ink, weight: 700 })}
      ${t(x1, y - 16, note, { size: 10.5, fill: c.p.muted, anchor: 'end' })}
      ${t(x1, y + 2, `SENKIRO 収蔵 ${serialOf(c.ticket)}`, { size: 10.5, fill: c.p.muted, family: FONT_LATIN, anchor: 'end' })}`;
}

function amountMark(
  c: FaceContext,
  x: number,
  y: number,
  form: 'yen-mark' | 'en',
  size = 36,
): string {
  const yen = amountYen(c.face);
  if (yen === null) {
    return '';
  }
  const text = form === 'yen-mark' ? `¥${groupYen(yen)}` : `${groupYen(yen)}円`;
  return t(x, y, text, { size, fill: c.p.ink, family: FONT_AMOUNT, weight: 700, anchor: 'end' });
}

function routeRow(
  c: FaceContext,
  y: number,
  x0: number,
  x1: number,
  arrow: 'triangle' | 'double' | 'line',
  tiers: readonly number[],
): { readonly svg: string; readonly bottom: number } {
  const upper = c.spec.isJr;
  const origin = stationPrint(c.ticket.displayOrigin, upper);
  const destination = stationPrint(c.ticket.displayDestination, upper);
  const mid = (x0 + x1) / 2;
  const colW = (x1 - x0) / 2 - 44;
  const left = stationBlock(origin, x0, y, colW, 'start', c.p, tiers);
  const right = stationBlock(destination, mid + 36, y, colW, 'start', c.p, tiers);
  const ay = y + (tiers[0] ?? 40) / 2;
  const arrowSvg =
    arrow === 'triangle'
      ? `<polygon points="${mid - 12},${ay - 13} ${mid + 14},${ay} ${mid - 12},${ay + 13}" fill="${c.p.ink}" />`
      : arrow === 'double'
        ? `<g fill="none" stroke="${c.p.ink}" stroke-width="2.6" stroke-linejoin="round"><line x1="${mid - 20}" y1="${ay - 5}" x2="${mid + 10}" y2="${ay - 5}" /><line x1="${mid - 20}" y1="${ay + 5}" x2="${mid + 10}" y2="${ay + 5}" /><polyline points="${mid + 2},${ay - 13} ${mid + 18},${ay} ${mid + 2},${ay + 13}" /></g>`
        : `<g stroke="${c.p.ink}" stroke-width="3" fill="none" stroke-linecap="round"><line x1="${mid - 20}" y1="${ay}" x2="${mid + 18}" y2="${ay}" /><polyline points="${mid + 6},${ay - 9} ${mid + 19},${ay} ${mid + 6},${ay + 9}" /></g>`;
  return {
    svg: `${left.svg}\n      ${arrowSvg}\n      ${right.svg}`,
    bottom: Math.max(left.bottom, right.bottom),
  };
}

const BIG_TIERS = [46, 40, 34, 29, 24, 20] as const;
const MID_TIERS = [40, 34, 29, 24, 20, 17] as const;

/** JR A-type fare / non-reserved face (C02, C03, C04, TKT-JRW-BASE, 13B). */
function jrEdmondsonBody(c: FaceContext): string {
  const { width: w, bodyHeight: h } = c.canvas;
  const band =
    c.p.band === null
      ? ''
      : `<rect x="0" y="${Math.round(h * 0.62)}" width="${w}" height="${Math.round(h * 0.11)}" fill="${c.p.band}" opacity="0.85" />`;
  const route = routeRow(c, 112, 44, w - 44, c.spec.routeArrow, BIG_TIERS);
  const validityY = Math.max(route.bottom + 22, 262);
  const lines = validityLines(c.face)
    .map((line, i) => t(44 + i * 250, validityY, line, { size: 16, fill: c.p.ink, weight: 700 }))
    .join('\n      ');
  return `
      ${band}
      ${t(44, 30, spaced(titleFor(c.face)), { size: 30, fill: c.p.ink, weight: 700, family: FONT_MINCHO })}
      <line x1="44" y1="84" x2="${w - 44}" y2="84" stroke="${c.p.rule}" stroke-width="1.1" opacity="0.5" />
      ${route.svg}
      ${amountMark(c, w - 44, validityY - 6, 'yen-mark')}
      ${lines}
      ${footer(c, h - 46, 44, w - 44)}`;
}

/**
 * Private-railway A-type face. With `sideColumns` the date runs down a left column and the
 * number down a right one (KHN/HSN/OSM diagrams); otherwise the face spans the card (C07,
 * C08, C09). Issuer on the top line, station pair, amount, validity lines.
 */
function privateEdmondsonBody(c: FaceContext): string {
  const { width: w, bodyHeight: h } = c.canvas;
  const cols = c.spec.sideColumns;
  const colW = cols ? 62 : 0;
  const x0 = colW + (cols ? 30 : 44);
  const x1 = w - colW - (cols ? 30 : 44);
  const issuer = issuerText(c.face);
  const title = c.spec.bilingual ? '乗車券  Ticket' : '乗車券';
  const route = routeRow(c, 108, x0, x1, c.spec.routeArrow, MID_TIERS);
  const validityY = Math.max(route.bottom + 24, 272);
  const lines = validityLines(c.face)
    .map((line, i) => t(x0 + i * 230, validityY, line, { size: 15, fill: c.p.ink, weight: 700 }))
    .join('\n      ');
  const date = formatDate(c.ticket.travelDate, c.spec.dateStyle);
  const columns = cols
    ? `
      <line x1="${colW}" y1="0" x2="${colW}" y2="${h}" stroke="${c.p.rule}" stroke-width="1" opacity="0.45" />
      <line x1="${w - colW}" y1="0" x2="${w - colW}" y2="${h}" stroke="${c.p.rule}" stroke-width="1" opacity="0.45" />
      <g transform="translate(${colW / 2}, ${h / 2}) rotate(-90)">
        ${t(0, 0, date, { size: 17, fill: c.p.ink, weight: 700, anchor: 'middle', baseline: 'central' })}
      </g>
      <g transform="translate(${w - colW / 2}, ${h / 2}) rotate(90)">
        ${t(0, 0, serialOf(c.ticket).slice(-14), { size: 12, fill: c.p.muted, family: FONT_LATIN, weight: 700, anchor: 'middle', baseline: 'central' })}
      </g>`
    : '';
  return `
      ${columns}
      ${issuer === null ? '' : t(x0, 28, issuer, { size: 24, fill: c.p.ink, weight: 700, spacing: '0.14em' })}
      ${t(x1, 32, title, { size: 17, fill: c.p.accent, weight: 700, anchor: 'end', spacing: '0.08em' })}
      <line x1="${x0}" y1="78" x2="${x1}" y2="78" stroke="${c.p.rule}" stroke-width="1" opacity="0.5" />
      ${route.svg}
      ${amountMark(c, x1, validityY - 4, 'en', 34)}
      ${lines}
      ${footer(c, h - 46, x0, x1, !cols)}`;
}

/** Card faces of Tokyo Metro, Toei and Kyoto (C11, C12, C14): parenthesised issuer, bilingual title. */
function passEdmondsonBody(c: FaceContext): string {
  const { width: w, bodyHeight: h } = c.canvas;
  const issuer = issuerText(c.face);
  const issuerLine = issuer === null ? null : c.spec.issuerInParens ? `(${issuer})` : issuer;
  const route = routeRow(c, 122, 48, w - 48, 'line', MID_TIERS);
  const validityY = Math.max(route.bottom + 22, 276);
  const lines = validityLines(c.face)
    .map((line, i) => t(48 + i * 240, validityY, line, { size: 15, fill: c.p.ink, weight: 700 }))
    .join('\n      ');
  return `
      ${t(48, 26, `記念 No.${serialOf(c.ticket).slice(-6)}`, { size: 13, fill: c.p.muted, family: FONT_LATIN, weight: 700 })}
      ${issuerLine === null ? '' : t(w - 48, 26, issuerLine, { size: 16, fill: c.p.ink, weight: 700, anchor: 'end' })}
      ${t(48, 56, titleFor(c.face), { size: 30, fill: c.p.ink, weight: 700, spacing: '0.1em' })}
      ${c.spec.bilingual ? t(200, 66, 'Ticket', { size: 16, fill: c.p.accent, family: FONT_LATIN, weight: 700, spacing: '0.06em' }) : ''}
      <rect x="44" y="102" width="${w - 88}" height="1.2" fill="${c.p.accent}" opacity="0.6" />
      ${route.svg}
      ${amountMark(c, w - 48, validityY - 4, 'en', 32)}
      ${lines}
      ${footer(c, h - 46, 48, w - 48)}`;
}

/** JR + private connection ticket (C13): two tiers, issuer section above, other company below. */
function renrakuEdmondsonBody(c: FaceContext): string {
  const { width: w, bodyHeight: h } = c.canvas;
  const issuer = issuerText(c.face);
  const issuerIsJr =
    c.face.issuerLabel.sourceRef !== null && isJrOperatorId(c.face.issuerLabel.sourceRef);
  const otherLabel = c.confirmedConnection || issuerIsJr ? '連絡会社線' : 'JR線';
  const origin = stationPrint(c.ticket.displayOrigin, false);
  const destination = stationPrint(c.ticket.displayDestination, false);
  const upper = stationBlock(origin, 230, 74, 400, 'start', c.p, MID_TIERS);
  const lowerTop = Math.max(upper.bottom + 30, 188);
  const lower = stationBlock(destination, 230, lowerTop, 400, 'start', c.p, MID_TIERS);
  const validityY = Math.max(lower.bottom + 20, 318);
  return `
      ${t(44, 24, spaced('連絡乗車券'), { size: 22, fill: c.p.ink, weight: 700, family: FONT_MINCHO })}
      ${t(w - 44, 28, '連 絡', { size: 18, fill: c.p.accent, weight: 700, anchor: 'end' })}
      <line x1="44" y1="62" x2="${w - 44}" y2="62" stroke="${c.p.rule}" stroke-width="1" opacity="0.5" />
      ${issuer === null ? '' : t(44, 84, issuer, { size: 19, fill: c.p.ink, weight: 700 })}
      ${t(44, 112, '発', { size: 16, fill: c.p.muted, weight: 700 })}
      ${upper.svg}
      <line x1="44" y1="${lowerTop - 14}" x2="${w - 44}" y2="${lowerTop - 14}" stroke="${c.p.rule}" stroke-width="1" stroke-dasharray="6 5" opacity="0.6" />
      ${t(44, lowerTop + 8, otherLabel, { size: 19, fill: c.p.ink, weight: 700 })}
      ${t(44, lowerTop + 36, '着', { size: 16, fill: c.p.muted, weight: 700 })}
      <polygon points="190,${lowerTop - 36} 210,${lowerTop - 36} 200,${lowerTop - 22}" fill="${c.p.ink}" />
      ${lower.svg}
      ${amountMark(c, w - 44, lowerTop + 6, 'en', 34)}
      ${(c.confirmedConnection ? [] : validityLines(c.face))
        .map((line, i) =>
          t(44 + i * 250, validityY, line, { size: 15, fill: c.p.ink, weight: 700 }),
        )
        .join('\n      ')}
      ${footer(c, h - 46, 44, w - 44)}`;
}

/** SENKIRO's own layout for operators without a reference face. */
function genericEdmondsonBody(c: FaceContext): string {
  const { width: w, bodyHeight: h } = c.canvas;
  const issuer = issuerText(c.face);
  const route = routeRow(c, 112, 48, w - 48, 'line', MID_TIERS);
  const validityY = Math.max(route.bottom + 22, 270);
  return `
      ${t(48, 30, `${titleFor(c.face)}（記念）`, { size: 26, fill: c.p.ink, weight: 700 })}
      ${issuer === null ? '' : t(w - 48, 34, issuer, { size: 18, fill: c.p.ink, weight: 700, anchor: 'end' })}
      <line x1="48" y1="80" x2="${w - 48}" y2="80" stroke="${c.p.rule}" stroke-width="1" opacity="0.5" />
      ${route.svg}
      ${amountMark(c, w - 48, validityY - 4, 'yen-mark', 32)}
      ${t(48, validityY, 'SENKIRO ORIGINAL LAYOUT', { size: 13, fill: c.p.muted, family: FONT_LATIN, weight: 700, spacing: '0.12em' })}
      ${footer(c, h - 46, 48, w - 48)}`;
}

/** Mars reserved face (C01, C05, TKT-JRW-RES): title, ⇒ route with times, train, car/seat, amount. */
function marsReservedBody(c: FaceContext): string {
  const { width: w, bodyHeight: h } = c.canvas;
  const f = c.face;
  const route = routeRow(c, 104, 44, w - 44, 'double', BIG_TIERS);
  const timeY = route.bottom + 8;
  const mid = w / 2;
  const { m, d } = dateParts(c.ticket.travelDate);
  const seatText =
    f.car.value === null && f.seat.value === null
      ? null
      : [
          f.car.value === null ? null : `${f.car.value}号車`,
          f.seat.value === null
            ? null
            : (() => {
                const match = /^(\d{1,2})([A-E])$/.exec(f.seat.value ?? '');
                return match ? `${match[1]}番${match[2]}席` : f.seat.value;
              })(),
        ]
          .filter((part): part is string => part !== null)
          .join(' ');
  const rowY = Math.max(timeY + 40, 264);
  return `
      ${t(44, 30, spaced(titleFor(f)), { size: 34, fill: c.p.ink, weight: 700, family: FONT_MINCHO })}
      <line x1="44" y1="88" x2="${w - 44}" y2="88" stroke="${c.p.rule}" stroke-width="1.2" opacity="0.5" />
      ${route.svg}
      ${f.departureTime.value === null ? '' : t(44, timeY, `（${f.departureTime.value}発）`, { size: 20, fill: c.p.ink, weight: 700 })}
      ${f.arrivalTime.value === null ? '' : t(mid + 36, timeY, `（${f.arrivalTime.value}着）`, { size: 20, fill: c.p.ink, weight: 700 })}
      <line x1="44" y1="${rowY - 14}" x2="${w - 44}" y2="${rowY - 14}" stroke="${c.p.rule}" stroke-width="1" opacity="0.4" />
      ${t(44, rowY, `${m}月${d}日`, { size: 26, fill: c.p.ink, weight: 700 })}
      ${f.trainName.value === null ? '' : t(220, rowY, f.trainName.value, { size: 26, fill: c.p.ink, weight: 700 })}
      ${seatText === null ? '' : t(w - 44, rowY + 48, seatText, { size: 28, fill: c.p.ink, weight: 700, anchor: 'end' })}
      ${amountMark(c, w - 44, rowY + 100, 'yen-mark', 36)}
      ${footer(c, h - 46, 44, w - 44)}`;
}

/**
 * Builds the inner SVG for a styled face. Assumes the ticket and face were validated and
 * that `face.styleId` is set.
 */
export function buildStyledFaceSvgInner(
  ticket: CommemorativeTicket,
  face: MuseumTicketFace,
  styleId: TicketFaceStyleId,
  uid: string,
  confirmedConnection = false,
): {
  readonly spec: { readonly width: number; readonly height: number };
  readonly defs: string;
  readonly body: string;
} {
  const spec = FACE_STYLE_SPECS[styleId];
  const reserved = face.kind === 'jr-ltd-exp-reserved';
  const p = reserved ? (spec.paletteReserved ?? spec.paletteFare) : spec.paletteFare;
  const pattern = reserved ? spec.patternReserved : spec.patternFare;
  const canvas = styledFaceCanvas(face.kind);
  const c: FaceContext = { ticket, face, spec, p, canvas, confirmedConnection };
  const { width: w, height: h, bodyHeight, watermarkBandY, watermarkBandHeight } = canvas;
  const content = reserved
    ? marsReservedBody(c)
    : spec.family === 'jr-edmondson'
      ? jrEdmondsonBody(c)
      : spec.family === 'private-edmondson'
        ? privateEdmondsonBody(c)
        : spec.family === 'pass-edmondson'
          ? passEdmondsonBody(c)
          : spec.family === 'renraku-edmondson'
            ? renrakuEdmondsonBody(c)
            : genericEdmondsonBody(c);
  const patternId = `sf-ground-${uid}`;
  const patternSvg = patternDef(patternId, pattern, p);
  const defs = `
    <clipPath id="sf-clip-${uid}">
      <rect x="0" y="0" width="${w}" height="${h}" rx="8" />
    </clipPath>
    ${patternSvg}`;
  const body = `
    <g clip-path="url(#sf-clip-${uid})" data-face-kind="${face.kind}" data-face-style="${styleId}">
      <rect width="${w}" height="${h}" fill="${p.paper}" />
      ${patternSvg === '' ? '' : `<rect width="${w}" height="${bodyHeight}" fill="url(#${patternId})" />`}
      ${content}
      <g transform="translate(${w / 2}, ${(bodyHeight * 0.56).toFixed(1)}) rotate(-9)">
        ${t(0, 0, COMMEMORATIVE_WATERMARK, { size: 30, fill: p.ghost, family: FONT_LATIN, weight: 700, anchor: 'middle', spacing: '0.16em', baseline: 'central' })}
      </g>
      ${ticket.rideId === null ? t(w - 44, 14, '元記録から独立保存', { size: 11, fill: p.muted, weight: 700, anchor: 'end' }) : ''}
      <rect x="0" y="${watermarkBandY}" width="${w}" height="${watermarkBandHeight}" fill="${p.bandBg}" />
      ${t(w / 2, watermarkBandY + watermarkBandHeight / 2, COMMEMORATIVE_WATERMARK, { size: 16, fill: p.bandText, family: FONT_LATIN, weight: 700, anchor: 'middle', spacing: '0.16em', baseline: 'central' })}
    </g>
    <rect x="0.7" y="0.7" width="${w - 1.4}" height="${h - 1.4}" rx="8" fill="none" stroke="${p.rule}" stroke-width="1.2" opacity="0.45" />`;
  return { spec: { width: w, height: h }, defs, body };
}
