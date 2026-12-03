import {
  COMMEMORATIVE_WATERMARK,
  type CommemorativeTicket,
  type Locale,
  resolveLocalizedName,
} from '@senkiro/contracts';
import {
  escapeXml,
  type TicketRenderOptions,
  validateCommemorativeTicketStrict,
  validateRenderOptions,
} from './guard.ts';
import { wrapTicketText } from './layout-text.ts';
import { TICKET_TEMPLATE_SPECS, type TicketTemplateSpec } from './templates/specs.ts';

export interface RenderedSvgArtifact {
  readonly svg: string;
  readonly width: number;
  readonly height: number;
  readonly watermark: typeof COMMEMORATIVE_WATERMARK;
  readonly allowsBarcode: false;
}

const TICKET_COPY: Readonly<
  Record<
    Locale,
    {
      originLabel: string;
      destinationLabel: string;
      dateLabel: string;
      seatLabel: string;
      seatUnspecified: string;
      statusLabel: string;
      statusDetached: string;
      statusLinked: string;
      stampTop: string;
      stampBottom: string;
      serialPrefix: string;
    }
  >
> = {
  'zh-CN': {
    originLabel: '出发',
    destinationLabel: '到达',
    dateLabel: '乘车日期',
    seatLabel: '席别 / 备考',
    seatUnspecified: '未指定',
    statusLabel: '收藏快照',
    statusDetached: '已脱离原乘车记录（独立保留）',
    statusLinked: '关联实乘记录',
    stampTop: 'SENKIRO',
    stampBottom: '記念收藏',
    serialPrefix: '档案编号',
  },
  ja: {
    originLabel: '発駅',
    destinationLabel: '着駅',
    dateLabel: '乗車日',
    seatLabel: '座席・種別',
    seatUnspecified: '指定なし',
    statusLabel: '記録状態',
    statusDetached: '元記録から独立保存',
    statusLinked: '実乗記録と連携',
    stampTop: 'SENKIRO',
    stampBottom: '記念収蔵',
    serialPrefix: '収蔵番号',
  },
  en: {
    originLabel: 'FROM',
    destinationLabel: 'TO',
    dateLabel: 'TRAVEL DATE',
    seatLabel: 'CLASS / NOTE',
    seatUnspecified: 'Not specified',
    statusLabel: 'SNAPSHOT',
    statusDetached: 'Detached snapshot (preserved)',
    statusLinked: 'Linked to ride log',
    stampTop: 'SENKIRO',
    stampBottom: 'ARCHIVE',
    serialPrefix: 'RECORD',
  },
};

const FONT_SANS =
  "system-ui, -apple-system, 'Segoe UI', 'Hiragino Sans', 'Hiragino Kaku Gothic ProN', 'Noto Sans JP', 'Noto Sans SC', 'PingFang SC', 'Microsoft YaHei', sans-serif";
const FONT_SERIF =
  "'Hiragino Mincho ProN', 'Yu Mincho', 'Noto Serif JP', 'Noto Serif SC', Georgia, serif";
const FONT_MONO = "ui-monospace, 'SFMono-Regular', 'Cascadia Mono', Consolas, monospace";

function ticketSilhouettePath(spec: TicketTemplateSpec): string {
  const { width: w, height: h, punchNotch } = spec;
  if (!punchNotch.enabled) {
    return `M 14 0 H ${w - 14} Q ${w} 0 ${w} 14 V ${h - 14} Q ${w} ${h} ${w - 14} ${h} H 14 Q 0 ${h} 0 ${h - 14} V 14 Q 0 0 14 0 Z`;
  }
  const cy = punchNotch.centerY;
  const r = punchNotch.radius;
  const d = punchNotch.depth;
  return [
    `M 8 0 H ${w - 8} Q ${w} 0 ${w} 8`,
    `V ${cy - r}`,
    `L ${w - d * 0.62} ${cy - r * 0.45}`,
    `Q ${w - d} ${cy} ${w - d * 0.62} ${cy + r * 0.45}`,
    `L ${w} ${cy + r}`,
    `V ${h - 8} Q ${w} ${h} ${w - 8} ${h}`,
    `H 8 Q 0 ${h} 0 ${h - 8}`,
    `V 8 Q 0 0 8 0 Z`,
  ].join(' ');
}

function renderMultilineText(
  lines: readonly string[],
  x: number,
  topY: number,
  fontSize: number,
  lineHeight: number,
  fill: string,
  fontFamily: string,
  fontWeight: number,
  textAnchor: 'start' | 'middle' | 'end' = 'start',
): string {
  const totalHeight = (lines.length - 1) * lineHeight;
  const startY = topY - totalHeight * 0.28;
  return lines
    .map(
      (line, idx) =>
        `<text x="${x}" y="${(startY + idx * lineHeight).toFixed(1)}" fill="${fill}" font-family="${fontFamily}" font-size="${fontSize}" font-weight="${fontWeight}" text-anchor="${textAnchor}" dominant-baseline="hanging">${escapeXml(line)}</text>`,
    )
    .join('\n    ');
}

function renderSeijiPattern(spec: TicketTemplateSpec, uid: string): string {
  const p = spec.palette;
  return `
    <pattern id="seiji-guilloche-${uid}" width="44" height="38" patternUnits="userSpaceOnUse">
      <path d="M 22 0 L 44 19 L 22 38 L 0 19 Z" fill="none" stroke="${p.groundAccent}" stroke-width="0.9" opacity="0.55" />
      <circle cx="22" cy="19" r="9.5" fill="none" stroke="${p.groundAccent}" stroke-width="0.8" opacity="0.45" />
      <circle cx="0" cy="0" r="9.5" fill="none" stroke="${p.groundAccent}" stroke-width="0.8" opacity="0.3" />
      <circle cx="44" cy="38" r="9.5" fill="none" stroke="${p.groundAccent}" stroke-width="0.8" opacity="0.3" />
    </pattern>
  `;
}

function renderShowaFiberPattern(spec: TicketTemplateSpec, uid: string): string {
  const p = spec.palette;
  return `
    <pattern id="showa-grain-${uid}" width="64" height="48" patternUnits="userSpaceOnUse">
      <rect width="64" height="48" fill="${p.ground}" />
      <path d="M 6 12 L 18 14 M 34 8 L 46 6 M 14 34 L 28 32 M 44 38 L 58 41" stroke="${p.groundAccent}" stroke-width="1.2" opacity="0.7" />
      <line x1="0" y1="24" x2="64" y2="24" stroke="${p.groundAccent}" stroke-width="0.6" opacity="0.45" />
    </pattern>
  `;
}

function renderMaroonPattern(spec: TicketTemplateSpec, uid: string): string {
  const p = spec.palette;
  return `
    <pattern id="maroon-weave-${uid}" width="28" height="28" patternUnits="userSpaceOnUse">
      <path d="M 0 14 H 28 M 14 0 V 28" stroke="${p.frame}" stroke-width="0.6" opacity="0.18" />
      <circle cx="14" cy="14" r="2.2" fill="none" stroke="${p.frame}" stroke-width="0.7" opacity="0.22" />
    </pattern>
  `;
}

function renderOriginalMark(spec: TicketTemplateSpec, cx: number, cy: number): string {
  const p = spec.palette;
  if (spec.id === 'jnr-seiji') {
    return `
      <g transform="translate(${cx}, ${cy})">
        <circle cx="0" cy="0" r="14" fill="none" stroke="${p.frame}" stroke-width="1.5" />
        <line x1="-8" y1="-3" x2="8" y2="-3" stroke="${p.frame}" stroke-width="1.6" />
        <line x1="-8" y1="3" x2="8" y2="3" stroke="${p.frame}" stroke-width="1.6" />
        <circle cx="0" cy="0" r="3" fill="${p.accent}" />
      </g>
    `;
  }
  if (spec.id === 'showa-b-ticket') {
    return `
      <g transform="translate(${cx}, ${cy})">
        <rect x="-15" y="-11" width="30" height="22" rx="3" fill="none" stroke="${p.frame}" stroke-width="1.6" />
        <line x1="-10" y1="0" x2="10" y2="0" stroke="${p.accent}" stroke-width="1.6" />
        <line x1="0" y1="-6" x2="0" y2="6" stroke="${p.frame}" stroke-width="1.4" />
      </g>
    `;
  }
  return `
    <g transform="translate(${cx}, ${cy})">
      <polygon points="0,-14 14,0 0,14 -14,0" fill="none" stroke="${p.frame}" stroke-width="1.5" />
      <circle cx="0" cy="0" r="5" fill="none" stroke="${p.frame}" stroke-width="1.3" />
    </g>
  `;
}

function renderTemplateChrome(spec: TicketTemplateSpec, uid: string): string {
  const { width: w, height: h, palette: p } = spec;
  if (spec.id === 'jnr-seiji') {
    return `
      <rect width="${w}" height="${h}" fill="${p.ground}" />
      <rect width="${w}" height="${h}" fill="url(#seiji-guilloche-${uid})" />
      <rect x="16" y="14" width="${w - 32}" height="${h - 78}" rx="8" fill="none" stroke="${p.frame}" stroke-width="1.6" />
      <rect x="22" y="20" width="${w - 44}" height="${h - 90}" rx="5" fill="none" stroke="${p.ruleStroke}" stroke-width="1" />
      <rect x="22" y="20" width="${w - 44}" height="68" rx="5" fill="rgba(31, 100, 88, 0.08)" />
      <line x1="22" y1="88" x2="${w - 22}" y2="88" stroke="${p.frame}" stroke-width="1.2" />
    `;
  }
  if (spec.id === 'showa-b-ticket') {
    const notchCy = spec.punchNotch.centerY;
    const notchR = spec.punchNotch.radius;
    const notchD = spec.punchNotch.depth;
    return `
      <rect width="${w}" height="${h}" fill="url(#showa-grain-${uid})" />
      <rect x="18" y="16" width="${w - 50}" height="${h - 78}" rx="3" fill="none" stroke="${p.frame}" stroke-width="1.8" />
      <line x1="18" y1="78" x2="${w - 32}" y2="78" stroke="${p.frame}" stroke-width="1.2" />
      <line x1="18" y1="274" x2="${w - 32}" y2="274" stroke="${p.ruleStroke}" stroke-width="1" stroke-dasharray="5 4" />
      <path d="M ${w} ${notchCy - notchR} L ${w - notchD * 0.62} ${notchCy - notchR * 0.45} Q ${w - notchD} ${notchCy} ${w - notchD * 0.62} ${notchCy + notchR * 0.45} L ${w} ${notchCy + notchR}" fill="none" stroke="${p.frame}" stroke-width="2.2" />
    `;
  }
  return `
    <rect width="${w}" height="${h}" fill="${p.groundAccent}" />
    <rect x="18" y="16" width="${w - 36}" height="${h - 80}" rx="8" fill="${p.ground}" />
    <rect x="18" y="16" width="${w - 36}" height="${h - 80}" rx="8" fill="url(#maroon-weave-${uid})" />
    <rect x="26" y="24" width="${w - 52}" height="${h - 96}" rx="5" fill="none" stroke="${p.frame}" stroke-width="1.8" />
    <rect x="31" y="29" width="${w - 62}" height="${h - 106}" rx="3" fill="none" stroke="${p.frame}" stroke-width="0.9" opacity="0.7" />
    <rect x="26" y="24" width="${w - 52}" height="74" rx="4" fill="${p.groundAccent}" />
    <line x1="26" y1="98" x2="${w - 26}" y2="98" stroke="${p.frame}" stroke-width="1.5" />
  `;
}

/**
 * Internal SVG element generator shared by single-ticket exports and the HD journey poster.
 * Every call assumes `ticket` and `options` were already strictly validated.
 */
export function buildTicketSvgInner(
  ticket: CommemorativeTicket,
  locale: Locale,
  uid: string,
): { readonly spec: TicketTemplateSpec; readonly defs: string; readonly body: string } {
  const spec = TICKET_TEMPLATE_SPECS[ticket.templateId];
  const copy = TICKET_COPY[locale];
  const p = spec.palette;
  const { width: w, height: h, marginX } = spec;

  const originText = resolveLocalizedName(ticket.displayOrigin, locale).text;
  const destinationText = resolveLocalizedName(ticket.displayDestination, locale).text;
  const originWrapped = wrapTicketText(originText, spec.endpointColumnWidth, 3);
  const destinationWrapped = wrapTicketText(destinationText, spec.endpointColumnWidth, 3);

  const fontHeading = spec.id === 'kansai-maroon' ? FONT_SERIF : FONT_SANS;
  const serialCode = ticket.id.replace('sk:ticket:', '').toUpperCase();
  const seatValue =
    ticket.seatClassLabel && ticket.seatClassLabel.trim().length > 0
      ? ticket.seatClassLabel
      : copy.seatUnspecified;
  const statusValue = ticket.rideId === null ? copy.statusDetached : copy.statusLinked;

  const headerTextFill = spec.id === 'kansai-maroon' ? '#faf5eb' : p.ink;
  const headerMutedFill = spec.id === 'kansai-maroon' ? '#e5d4b0' : p.inkMuted;

  const defs = `
    <clipPath id="ticket-clip-${uid}">
      <path d="${ticketSilhouettePath(spec)}" />
    </clipPath>
    ${
      spec.id === 'jnr-seiji'
        ? renderSeijiPattern(spec, uid)
        : spec.id === 'showa-b-ticket'
          ? renderShowaFiberPattern(spec, uid)
          : renderMaroonPattern(spec, uid)
    }
  `;

  const rightColumnStartX = spec.arrowX + 32;
  const stampCx = w - (spec.punchNotch.enabled ? 116 : 96);
  const stampCy = spec.metaBandY + 34;

  const body = `
    <g clip-path="url(#ticket-clip-${uid})">
      ${renderTemplateChrome(spec, uid)}

      ${renderOriginalMark(spec, marginX + 16, spec.headerY + 12)}
      <text x="${marginX + 42}" y="${spec.headerY + 6}" fill="${headerTextFill}" font-family="${fontHeading}" font-size="18" font-weight="700" dominant-baseline="hanging">${escapeXml(spec.title[locale])}</text>
      <text x="${marginX + 42}" y="${spec.headerY + 28}" fill="${headerMutedFill}" font-family="${FONT_MONO}" font-size="11" font-weight="600" letter-spacing="0.06em" dominant-baseline="hanging">${escapeXml(spec.subtitle[locale])}</text>

      <rect x="${w - marginX - 116}" y="${spec.headerY + 2}" width="116" height="28" rx="4" fill="none" stroke="${spec.id === 'kansai-maroon' ? '#e5d4b0' : p.frame}" stroke-width="1.3" />
      <text x="${w - marginX - 58}" y="${spec.headerY + 17}" fill="${headerTextFill}" font-family="${FONT_MONO}" font-size="12" font-weight="700" text-anchor="middle" dominant-baseline="central">${escapeXml(spec.classMark[locale])}</text>

      <text x="${marginX}" y="${spec.endpointBandY - 30}" fill="${p.inkMuted}" font-family="${FONT_SANS}" font-size="11.5" font-weight="700" letter-spacing="0.08em" dominant-baseline="hanging">${escapeXml(copy.originLabel)}</text>
      ${renderMultilineText(
        originWrapped.lines,
        marginX,
        spec.endpointBandY,
        originWrapped.fontSize,
        originWrapped.lineHeight,
        p.ink,
        fontHeading,
        700,
      )}

      <g transform="translate(${spec.arrowX}, ${spec.endpointBandY + 16})">
        <line x1="-18" y1="0" x2="14" y2="0" stroke="${p.accent}" stroke-width="2.4" stroke-linecap="round" />
        <polyline points="6,-8 16,0 6,8" fill="none" stroke="${p.accent}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" />
      </g>

      <text x="${rightColumnStartX}" y="${spec.endpointBandY - 30}" fill="${p.inkMuted}" font-family="${FONT_SANS}" font-size="11.5" font-weight="700" letter-spacing="0.08em" dominant-baseline="hanging">${escapeXml(copy.destinationLabel)}</text>
      ${renderMultilineText(
        destinationWrapped.lines,
        rightColumnStartX,
        spec.endpointBandY,
        destinationWrapped.fontSize,
        destinationWrapped.lineHeight,
        p.ink,
        fontHeading,
        700,
      )}

      <line x1="${marginX}" y1="${spec.metaBandY - 18}" x2="${w - marginX - (spec.punchNotch.enabled ? 18 : 0)}" y2="${spec.metaBandY - 18}" stroke="${p.ruleStroke}" stroke-width="1.1" />

      <text x="${marginX}" y="${spec.metaBandY}" fill="${p.inkMuted}" font-family="${FONT_SANS}" font-size="11" font-weight="600" dominant-baseline="hanging">${escapeXml(copy.dateLabel)}</text>
      <text x="${marginX}" y="${spec.metaBandY + 17}" fill="${p.ink}" font-family="${FONT_MONO}" font-size="16" font-weight="700" dominant-baseline="hanging">${escapeXml(ticket.travelDate)}</text>

      <text x="${marginX + 165}" y="${spec.metaBandY}" fill="${p.inkMuted}" font-family="${FONT_SANS}" font-size="11" font-weight="600" dominant-baseline="hanging">${escapeXml(copy.seatLabel)}</text>
      <text x="${marginX + 165}" y="${spec.metaBandY + 17}" fill="${p.ink}" font-family="${FONT_SANS}" font-size="14" font-weight="600" dominant-baseline="hanging">${escapeXml(seatValue)}</text>

      <text x="${marginX}" y="${spec.metaBandY + 46}" fill="${p.inkMuted}" font-family="${FONT_SANS}" font-size="11" font-weight="600" dominant-baseline="hanging">${escapeXml(copy.statusLabel)}: ${escapeXml(statusValue)}</text>
      <text x="${marginX}" y="${spec.metaBandY + 64}" fill="${p.inkMuted}" font-family="${FONT_MONO}" font-size="10.5" dominant-baseline="hanging">${escapeXml(copy.serialPrefix)}: ${escapeXml(serialCode)}</text>

      <g transform="translate(${stampCx}, ${stampCy}) rotate(-8)">
        <circle cx="0" cy="0" r="30" fill="none" stroke="${p.stampInk}" stroke-width="1.8" opacity="0.86" />
        <circle cx="0" cy="0" r="25" fill="none" stroke="${p.stampInk}" stroke-width="0.9" stroke-dasharray="3 2" opacity="0.82" />
        <text x="0" y="-7" fill="${p.stampInk}" font-family="${FONT_MONO}" font-size="8.5" font-weight="700" text-anchor="middle" dominant-baseline="central">${escapeXml(copy.stampTop)}</text>
        <line x1="-18" y1="1" x2="18" y2="1" stroke="${p.stampInk}" stroke-width="0.9" opacity="0.82" />
        <text x="0" y="11" fill="${p.stampInk}" font-family="${FONT_SANS}" font-size="9" font-weight="700" text-anchor="middle" dominant-baseline="central">${escapeXml(copy.stampBottom)}</text>
      </g>

      <g transform="translate(${w / 2}, ${h * 0.48}) rotate(-14)" opacity="0.92">
        <text x="0" y="0" fill="${p.watermarkGhost}" font-family="${FONT_MONO}" font-size="28" font-weight="700" letter-spacing="0.16em" text-anchor="middle" dominant-baseline="central">${escapeXml(COMMEMORATIVE_WATERMARK)}</text>
      </g>

      <rect x="0" y="${spec.watermarkBandY}" width="${w}" height="${spec.watermarkBandHeight}" fill="${p.watermarkBandBg}" />
      <text x="${w / 2}" y="${spec.watermarkBandY + spec.watermarkBandHeight / 2}" fill="${p.watermarkBandText}" font-family="${FONT_MONO}" font-size="16" font-weight="700" letter-spacing="0.16em" text-anchor="middle" dominant-baseline="central">${escapeXml(COMMEMORATIVE_WATERMARK)}</text>
    </g>
    <path d="${ticketSilhouettePath(spec)}" fill="none" stroke="${p.frame}" stroke-width="1.4" opacity="0.72" />
  `;

  return { spec, defs, body };
}

/**
 * Single public entry point to render any commemorative ticket to safe, self-contained SVG.
 * Always embeds `SAMPLE · 記念用 · 乗車不可` in vector geometry/text with zero barcodes.
 */
export function renderTicketSvg(
  rawTicket: unknown,
  rawOptions: TicketRenderOptions,
): RenderedSvgArtifact {
  const ticket = validateCommemorativeTicketStrict(rawTicket);
  const { locale } = validateRenderOptions(rawOptions);
  const uid = `t-${ticket.templateId}`;
  const { spec, defs, body } = buildTicketSvgInner(ticket, locale, uid);

  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${spec.width} ${spec.height}" width="${spec.width}" height="${spec.height}" role="img" aria-label="${escapeXml(`${spec.title[locale]} — ${COMMEMORATIVE_WATERMARK}`)}">`,
    `  <defs>${defs}</defs>`,
    `  ${body}`,
    `</svg>`,
  ].join('\n');

  return {
    svg,
    width: spec.width,
    height: spec.height,
    watermark: COMMEMORATIVE_WATERMARK,
    allowsBarcode: false,
  };
}
