import {
  COMMEMORATIVE_WATERMARK,
  type JourneyRideInput,
  type Locale,
  resolveLocalizedName,
} from '@senkiro/contracts';
import { type MuseumTicketFace, validateMuseumTicketFace } from './fare-products.ts';
import {
  escapeXml,
  type TicketRenderOptions,
  validatePosterInputStrict,
  validateRenderOptions,
} from './guard.ts';
import { buildFaceSvgInner } from './render-face.ts';
import { buildTicketSvgInner, type RenderedSvgArtifact } from './render-ticket.ts';
import { sealRenderedArtifact } from './sealed-artifact.ts';
import { POSTER_SPEC } from './templates/specs.ts';

const POSTER_COPY: Readonly<
  Record<
    Locale,
    {
      title: string;
      subtitle: string;
      catalogPrefix: string;
      illuminationHeading: string;
      boardedLegend: string;
      passedLegend: string;
      coverageLabel: string;
      kmLabel: string;
      kmUnknownZero: string;
      unknownSegmentsNote: (count: number) => string;
      stationsLabel: string;
      municipalitiesLabel: string;
      prefecturesLabel: string;
      vehiclesLabel: string;
      rideHeading: string;
      rideDate: string;
      rideSegments: string;
      rideTrain: string;
      rideFare: string;
      unknownValue: string;
      honestyFooter: string;
    }
  >
> = {
  'zh-CN': {
    title: 'SENKIRO · 旅程纪念海报',
    subtitle: 'Every line, a story. · 实乘足迹与收藏纪念票',
    catalogPrefix: '目录快照',
    illuminationHeading: '本次实乘点亮轨迹与站点证据',
    boardedLegend: '实心点：实际上下/换乘站（计入到访）',
    passedLegend: '空心点：仅途经站点（不计入到访）',
    coverageLabel: '区段完乘率',
    kmLabel: '已知营业里程',
    kmUnknownZero: '无已知营业里程',
    unknownSegmentsNote: (count) => `未披露营业里程的 ${count} 个区段不计入公里分母`,
    stationsLabel: '实访车站',
    municipalitiesLabel: '点亮市区町村',
    prefecturesLabel: '点亮都道府县',
    vehiclesLabel: '实乘车型系列',
    rideHeading: '关联实乘记录摘要',
    rideDate: '乘车日期',
    rideSegments: '实乘区段数',
    rideTrain: '车次',
    rideFare: '实付金额',
    unknownValue: '未记录',
    honestyFooter: '本海报仅基于本地合格实乘记录生成，不含任何铁路运营方官方凭证或条码。',
  },
  ja: {
    title: 'SENKIRO · 旅の記録ポスター',
    subtitle: 'Every line, a story. · 実乗記録と記念きっぷ',
    catalogPrefix: 'カタログ基準',
    illuminationHeading: '実乗区間の点灯トレースと駅証拠',
    boardedLegend: '塗潰し：乗降・乗換駅（訪問に算入）',
    passedLegend: '白抜き：通過駅（訪問に不算入）',
    coverageLabel: '区間完乗率',
    kmLabel: '既知営業キロ',
    kmUnknownZero: '既知の営業キロなし',
    unknownSegmentsNote: (count) => `営業キロ未公表の ${count} 区間はキロ分母に含めません`,
    stationsLabel: '訪問駅数',
    municipalitiesLabel: '市区町村数',
    prefecturesLabel: '都道府県数',
    vehiclesLabel: '乗車車両系列',
    rideHeading: '関連する実乗記録',
    rideDate: '乗車日',
    rideSegments: '乗車区間数',
    rideTrain: '列車番号',
    rideFare: '支払運賃',
    unknownValue: '未記録',
    honestyFooter:
      '本ポスターは端末内の適格な実乗記録のみからローカル生成され、乗車券としては使用できません。',
  },
  en: {
    title: 'SENKIRO · Journey Keepsake Poster',
    subtitle: 'Every line, a story. · Eligible ride illumination & keepsake card',
    catalogPrefix: 'Catalog',
    illuminationHeading: 'Ride Illumination Trace & Station Visit Evidence',
    boardedLegend: 'Filled node: boarded / transferred / alighted (counted)',
    passedLegend: 'Hollow node: passed through only (not counted)',
    coverageLabel: 'Segment Completion',
    kmLabel: 'Known Operating Km',
    kmUnknownZero: 'No known operating km',
    unknownSegmentsNote: (count) =>
      `${count} segment(s) without disclosed operating km are excluded from the km denominator`,
    stationsLabel: 'Visited Stations',
    municipalitiesLabel: 'Municipalities',
    prefecturesLabel: 'Prefectures',
    vehiclesLabel: 'Vehicle Series',
    rideHeading: 'Linked Ride Record Summary',
    rideDate: 'Travel date',
    rideSegments: 'Ridden segments',
    rideTrain: 'Train',
    rideFare: 'Paid fare',
    unknownValue: 'Unrecorded',
    honestyFooter:
      'Generated locally from eligible user ride logs only. Not an official railway ticket; contains no machine-readable code.',
  },
};

const FONT_SANS =
  "system-ui, -apple-system, 'Segoe UI', 'Hiragino Sans', 'Hiragino Kaku Gothic ProN', 'Noto Sans JP', 'Noto Sans SC', 'PingFang SC', 'Microsoft YaHei', sans-serif";
const FONT_MONO = "ui-monospace, 'SFMono-Regular', 'Cascadia Mono', Consolas, monospace";

function formatPercent(ratio: number): string {
  return `${(ratio * 100).toFixed(1)}%`;
}

function formatKm(km: number): string {
  return Number.isInteger(km) ? `${km}` : km.toFixed(1);
}

function shortenSlug(id: string): string {
  const parts = id.split(':');
  return parts.at(-1) ?? id;
}

function renderIlluminationStrip(
  linkedRide: JourneyRideInput,
  originDisplayName: string,
  destinationDisplayName: string,
  y: number,
  width: number,
  marginX: number,
  palette: {
    panelBg: string;
    panelBorder: string;
    text: string;
    muted: string;
    accent: string;
    trackBg: string;
  },
  locale: Locale,
): string {
  const copy = POSTER_COPY[locale];
  const innerW = width - marginX * 2;
  const visits = linkedRide.visits;
  const nodeCount = Math.max(2, Math.min(visits.length, 10));
  const displayedVisits =
    visits.length <= 10 ? visits : [...visits.slice(0, 5), ...visits.slice(visits.length - 5)];

  const trackLeft = marginX + 46;
  const trackRight = width - marginX - 46;
  const trackY = y + 96;
  const stepX = nodeCount > 1 ? (trackRight - trackLeft) / (displayedVisits.length - 1) : 0;

  const nodesSvg = displayedVisits
    .map((visit, index) => {
      const cx =
        displayedVisits.length === 1 ? (trackLeft + trackRight) / 2 : trackLeft + index * stepX;
      const countable = visit.visitKind !== 'passed_through';
      const fill = countable ? palette.accent : palette.panelBg;
      const stroke = countable ? palette.panelBg : palette.muted;
      const isFirst = index === 0;
      const isLast = index === displayedVisits.length - 1 && displayedVisits.length > 1;
      const label = isFirst
        ? originDisplayName
        : isLast
          ? destinationDisplayName
          : shortenSlug(visit.stationId).slice(0, 14);
      const labelX = isFirst ? trackLeft - 8 : isLast ? trackRight + 8 : cx;
      const anchor = isFirst ? 'start' : isLast ? 'end' : 'middle';
      const labelY = index % 2 === 0 ? trackY - 22 : trackY + 24;
      return `
        <circle cx="${cx.toFixed(1)}" cy="${trackY}" r="${countable ? 8 : 6.5}" fill="${fill}" stroke="${stroke}" stroke-width="2.5" />
        <text x="${labelX.toFixed(1)}" y="${labelY}" fill="${countable ? palette.text : palette.muted}" font-family="${FONT_SANS}" font-size="11.5" font-weight="${countable ? 700 : 500}" text-anchor="${anchor}" dominant-baseline="central">${escapeXml(label)}</text>
      `;
    })
    .join('\n');

  const segmentBars = linkedRide.segments
    .slice(0, 28)
    .map((seg, idx) => {
      const barW = Math.max(
        10,
        Math.min(28, (innerW - 72) / Math.max(1, linkedRide.segments.length) - 4),
      );
      const bx = marginX + 36 + idx * (barW + 4);
      const fill = seg.operatingKm === null ? palette.muted : palette.accent;
      const dash = seg.operatingKm === null ? 'stroke-dasharray="3 2"' : '';
      return `<rect x="${bx.toFixed(1)}" y="${y + 138}" width="${barW.toFixed(1)}" height="8" rx="3" fill="${fill}" opacity="${seg.operatingKm === null ? '0.45' : '0.9'}" ${dash} />`;
    })
    .join('\n');

  return `
    <rect x="${marginX}" y="${y}" width="${innerW}" height="188" rx="10" fill="${palette.panelBg}" stroke="${palette.panelBorder}" stroke-width="1.2" />
    <text x="${marginX + 24}" y="${y + 20}" fill="${palette.text}" font-family="${FONT_SANS}" font-size="15" font-weight="700" dominant-baseline="hanging">${escapeXml(copy.illuminationHeading)}</text>
    <text x="${marginX + 24}" y="${y + 43}" fill="${palette.muted}" font-family="${FONT_SANS}" font-size="11.5" dominant-baseline="hanging">${escapeXml(copy.boardedLegend)} · ${escapeXml(copy.passedLegend)}</text>
    <line x1="${trackLeft}" y1="${trackY}" x2="${trackRight}" y2="${trackY}" stroke="${palette.trackBg}" stroke-width="4" stroke-linecap="round" />
    <line x1="${trackLeft}" y1="${trackY}" x2="${trackRight}" y2="${trackY}" stroke="${palette.accent}" stroke-width="2.5" stroke-linecap="round" opacity="0.8" />
    ${nodesSvg}
    ${segmentBars}
    <text x="${marginX + 36}" y="${y + 158}" fill="${palette.muted}" font-family="${FONT_MONO}" font-size="11" dominant-baseline="hanging">${escapeXml(
      `${copy.rideSegments}: ${linkedRide.segments.length}`,
    )}</text>
  `;
}

/**
 * Renders the local HD journey poster combining an eligible linked ticket and the
 * matching `JourneySnapshot` (same filter & eligibility domain).
 */
export function renderPosterSvg(
  rawInput: unknown,
  rawOptions: TicketRenderOptions,
): RenderedSvgArtifact {
  return renderPosterInternal(rawInput, null, rawOptions);
}

/**
 * Same poster, with the ticket drawn by its product-specific face (P3.5-W1-S4).
 * The face must belong to the poster's ticket kind; it is validated like any face input.
 */
export function renderPosterWithFaceSvg(
  rawInput: unknown,
  rawFace: unknown,
  rawOptions: TicketRenderOptions,
): RenderedSvgArtifact {
  return renderPosterInternal(rawInput, validateMuseumTicketFace(rawFace), rawOptions);
}

function renderPosterInternal(
  rawInput: unknown,
  face: MuseumTicketFace | null,
  rawOptions: TicketRenderOptions,
): RenderedSvgArtifact {
  const input = validatePosterInputStrict(rawInput);
  const { locale, theme } = validateRenderOptions(rawOptions);
  const copy = POSTER_COPY[locale];

  const { width: w, height: h, marginX, watermarkBandHeight } = POSTER_SPEC;
  const isDark = theme === 'dark';

  const p = isDark
    ? {
        bg: '#181c22',
        panelBg: '#232830',
        panelBorder: 'rgba(238, 241, 245, 0.16)',
        text: '#eef1f5',
        muted: '#c6ceda',
        accent: '#ff8a65',
        trackBg: 'rgba(180, 188, 200, 0.2)',
        watermarkBg: '#0e1014',
        watermarkText: '#f5f6f8',
      }
    : {
        bg: '#f4f1ea',
        panelBg: '#fbfaf6',
        panelBorder: 'rgba(35, 39, 46, 0.16)',
        text: '#23272e',
        muted: '#4f5662',
        accent: '#b8432a',
        trackBg: 'rgba(35, 39, 46, 0.14)',
        watermarkBg: '#23272e',
        watermarkText: '#fbfaf6',
      };

  const linkedRide = input.snapshot.timeline.find(({ ride }) => ride.id === input.ticket.rideId);
  if (!linkedRide) {
    throw new Error('Linked ride missing after validation');
  }

  const originDisplayName = resolveLocalizedName(input.ticket.displayOrigin, locale).text;
  const destinationDisplayName = resolveLocalizedName(input.ticket.displayDestination, locale).text;

  const posterUid = `poster-${input.ticket.id.replace(/[^a-z0-9]/gi, '-')}`;
  const innerTicket =
    face === null
      ? buildTicketSvgInner(input.ticket, locale, posterUid)
      : buildFaceSvgInner(input.ticket, face, locale, posterUid);
  // Taller styled stock (Mars, 5.75 × 8.5) is scaled down to keep the poster's lower panels.
  const POSTER_TICKET_MAX_HEIGHT = 580;
  const ticketScale = Math.min(
    (w - marginX * 2) / innerTicket.spec.width,
    POSTER_TICKET_MAX_HEIGHT / innerTicket.spec.height,
  );
  const ticketX = (w - innerTicket.spec.width * ticketScale) / 2;
  const ticketY = 128;
  const ticketRenderedHeight = innerTicket.spec.height * ticketScale;

  const stripY = Math.round(ticketY + ticketRenderedHeight + 24);
  const statsY = stripY + 206;
  const statsBoxW = (w - marginX * 2 - 36) / 3;
  const statsBoxH = 96;

  const { coverage, counts, query } = input.snapshot;
  const kmText =
    coverage.knownKmRatio === null
      ? copy.kmUnknownZero
      : `${formatKm(coverage.knownRiddenKm)} / ${formatKm(coverage.knownTotalKm)} km (${formatPercent(coverage.knownKmRatio)})`;

  const statCards: readonly { label: string; value: string }[] = [
    {
      label: copy.coverageLabel,
      value: `${coverage.riddenSegments} / ${coverage.totalSegments} (${formatPercent(coverage.segmentRatio)})`,
    },
    {
      label: copy.kmLabel,
      value: kmText,
    },
    { label: copy.stationsLabel, value: `${counts.visitedStations}` },
    { label: copy.municipalitiesLabel, value: `${counts.municipalities}` },
    { label: copy.prefecturesLabel, value: `${counts.prefectures}` },
    { label: copy.vehiclesLabel, value: `${counts.vehicleSeries}` },
  ];

  const statsSvg = statCards
    .map((card, index) => {
      const col = index % 3;
      const row = Math.floor(index / 3);
      const bx = marginX + col * (statsBoxW + 18);
      const by = statsY + row * (statsBoxH + 14);
      return `
        <rect x="${bx}" y="${by}" width="${statsBoxW}" height="${statsBoxH}" rx="8" fill="${p.panelBg}" stroke="${p.panelBorder}" stroke-width="1.2" />
        <text x="${bx + 18}" y="${by + 18}" fill="${p.muted}" font-family="${FONT_SANS}" font-size="12" font-weight="600" dominant-baseline="hanging">${escapeXml(card.label)}</text>
        <text x="${bx + 18}" y="${by + 48}" fill="${p.text}" font-family="${FONT_MONO}" font-size="18.5" font-weight="700" dominant-baseline="hanging">${escapeXml(card.value)}</text>
      `;
    })
    .join('\n');

  const unknownBannerY = statsY + statsBoxH * 2 + 26;
  const unknownBannerSvg =
    coverage.unknownKmSegments > 0
      ? `
        <rect x="${marginX}" y="${unknownBannerY}" width="${w - marginX * 2}" height="36" rx="6" fill="${p.panelBg}" stroke="${p.panelBorder}" stroke-width="1" />
        <rect x="${marginX}" y="${unknownBannerY}" width="4" height="36" rx="2" fill="${p.muted}" />
        <text x="${marginX + 18}" y="${unknownBannerY + 18}" fill="${p.muted}" font-family="${FONT_SANS}" font-size="12" font-weight="600" dominant-baseline="central">${escapeXml(copy.unknownSegmentsNote(coverage.unknownKmSegments))}</text>
      `
      : '';

  const summaryY = unknownBannerY + (coverage.unknownKmSegments > 0 ? 50 : 4);
  const fareText =
    linkedRide.ride.farePaidYen !== null ? `¥${linkedRide.ride.farePaidYen}` : copy.unknownValue;
  const trainText = linkedRide.ride.trainNumber ?? copy.unknownValue;

  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${escapeXml(`${copy.title} — ${COMMEMORATIVE_WATERMARK}`)}">`,
    `  <defs>${innerTicket.defs}</defs>`,
    `  <rect width="${w}" height="${h}" fill="${p.bg}" />`,
    `  <rect x="${marginX}" y="38" width="6" height="62" rx="2" fill="${p.accent}" />`,
    `  <text x="${marginX + 20}" y="40" fill="${p.text}" font-family="${FONT_SANS}" font-size="28" font-weight="700" dominant-baseline="hanging">${escapeXml(copy.title)}</text>`,
    `  <text x="${marginX + 20}" y="78" fill="${p.muted}" font-family="${FONT_SANS}" font-size="14" dominant-baseline="hanging">${escapeXml(copy.subtitle)}</text>`,
    `  <text x="${w - marginX}" y="48" fill="${p.muted}" font-family="${FONT_MONO}" font-size="12" text-anchor="end" dominant-baseline="hanging">${escapeXml(`${copy.catalogPrefix}: ${query.region.toUpperCase()} · ${query.catalogDate}`)}</text>`,
    `  <text x="${w - marginX}" y="70" fill="${p.muted}" font-family="${FONT_MONO}" font-size="11" text-anchor="end" dominant-baseline="hanging">${escapeXml(`${query.trackVersion} / ${query.municipalityVersion}`)}</text>`,
    `  <g transform="translate(${ticketX.toFixed(2)}, ${ticketY}) scale(${ticketScale.toFixed(6)})">`,
    `    ${innerTicket.body}`,
    `  </g>`,
    `  ${renderIlluminationStrip(linkedRide, originDisplayName, destinationDisplayName, stripY, w, marginX, p, locale)}`,
    `  ${statsSvg}`,
    `  ${unknownBannerSvg}`,
    `  <rect x="${marginX}" y="${summaryY}" width="${w - marginX * 2}" height="92" rx="8" fill="${p.panelBg}" stroke="${p.panelBorder}" stroke-width="1.2" />`,
    `  <text x="${marginX + 20}" y="${summaryY + 16}" fill="${p.text}" font-family="${FONT_SANS}" font-size="14" font-weight="700" dominant-baseline="hanging">${escapeXml(copy.rideHeading)}</text>`,
    `  <text x="${marginX + 20}" y="${summaryY + 44}" fill="${p.muted}" font-family="${FONT_MONO}" font-size="12.5" dominant-baseline="hanging">${escapeXml(`${copy.rideDate}: ${linkedRide.ride.travelDate}   ·   ${copy.rideTrain}: ${trainText}   ·   ${copy.rideFare}: ${fareText}`)}</text>`,
    `  <text x="${marginX + 20}" y="${summaryY + 68}" fill="${p.muted}" font-family="${FONT_SANS}" font-size="11" dominant-baseline="hanging">${escapeXml(copy.honestyFooter)}</text>`,
    `  <rect x="0" y="${h - watermarkBandHeight}" width="${w}" height="${watermarkBandHeight}" fill="${p.watermarkBg}" />`,
    `  <text x="${w / 2}" y="${h - watermarkBandHeight / 2}" fill="${p.watermarkText}" font-family="${FONT_MONO}" font-size="18" font-weight="700" letter-spacing="0.18em" text-anchor="middle" dominant-baseline="central">${escapeXml(COMMEMORATIVE_WATERMARK)}</text>`,
    `</svg>`,
  ].join('\n');

  return sealRenderedArtifact('poster', {
    svg,
    width: w,
    height: h,
  });
}
