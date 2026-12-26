import type { AlignmentService, SignText, StationPlatformSignage } from '../rail-alignment.ts';
import { type BoardContent, UNKNOWN } from '../signage.ts';
import { formatPlatformClock } from './facilities.ts';
import type { BoardFields, HeaderFields, TrainFields } from './fields.ts';
import type { GuideSignFields } from './guide-sign-fields.ts';
import { GUIDE_SIGN_LAYOUTS } from './guide-signs.ts';
import {
  jrEastBoard,
  jrEastBoardFields,
  jrEastGuideFields,
  jrEastGuideSign,
  jrEastNameFields,
  jrEastNameSign,
} from './jr-east.ts';
import type { BoardLayout, GuideSignLayout, NameSignLayout } from './layout.ts';
import { type NameSignFields, stationCode } from './name-sign-fields.ts';
import { NAME_SIGN_LAYOUTS } from './name-signs.ts';

/** Look up an operator departure board layout by id, defaulting to the commuter baseline. */
export function resolveBoardLayout(
  layouts: Readonly<Record<string, BoardLayout>>,
  layoutId?: string,
): BoardLayout {
  if (!layoutId) {
    return jrEastBoard;
  }
  return layouts[layoutId] ?? jrEastBoard;
}

/** Look up an operator station name sign layout by id. */
export function resolveNameSignLayout(layoutId?: string): NameSignLayout {
  if (!layoutId) {
    return jrEastNameSign;
  }
  return NAME_SIGN_LAYOUTS[layoutId] ?? jrEastNameSign;
}

/** Look up an operator suspended exit/transfer guide sign layout by id. */
export function resolveGuideSignLayout(layoutId?: string): GuideSignLayout {
  if (!layoutId) {
    return jrEastGuideSign;
  }
  return GUIDE_SIGN_LAYOUTS[layoutId] ?? jrEastGuideSign;
}

/**
 * Converts runtime `BoardContent` + `AlignmentService` into operator-agnostic `BoardFields`
 * usable by every layout in `BOARD_LAYOUTS` without fabricating missing values.
 */
export function buildBoardFields(input: {
  readonly layoutId: string;
  readonly content: BoardContent;
  readonly service: AlignmentService;
  readonly hour: number;
  readonly currentStation?: { readonly name: SignText; readonly code?: string | null } | undefined;
  readonly previousStation?: { readonly name: SignText; readonly code?: string | null } | undefined;
  readonly earlierStation?: { readonly name: SignText; readonly code?: string | null } | undefined;
}): BoardFields {
  if (input.layoutId === 'jr-east') {
    return jrEastBoardFields(input.content);
  }
  const { content, service } = input;
  const typeText = service.trainType ?? { ja: '普通', en: 'Local' };
  const typeColour = service.trainTypeColorHex ?? '#35ff4e';
  const mapRow = (row: BoardContent['rows'][number]): TrainFields => {
    const [hour = '00', minute = '00'] = row.time.split(':');
    return {
      hour,
      minute,
      type: typeText,
      typeColour,
      typeShort: typeText.ja.slice(0, 1),
      destination: row.direction,
      cars: `${service.carCount}`,
    };
  };
  const header: HeaderFields = {
    lineCode: content.lineCode === UNKNOWN ? '' : content.lineCode,
    lineColorHex: content.lineColorHex,
    line: { ja: service.lineNameJa, en: service.lineNameEn },
    direction: content.header,
  };
  const track = content.trackNumber === UNKNOWN ? undefined : content.trackNumber;
  return {
    ...(track ? { track, left: track, right: track } : {}),
    header,
    phase: content.phase,
    clock: formatPlatformClock(input.hour),
    rows: [mapRow(content.rows[0]), mapRow(content.rows[1])],
    ...(input.currentStation ? { here: input.currentStation.name } : {}),
    ...(input.currentStation?.code ? { hereCode: stationCode(input.currentStation.code) } : {}),
    ...(input.previousStation ? { previous: input.previousStation.name } : {}),
    ...(input.previousStation?.code
      ? { previousCode: stationCode(input.previousStation.code) }
      : {}),
    ...(input.earlierStation ? { earlier: input.earlierStation.name } : {}),
    ...(input.earlierStation?.code ? { earlierCode: stationCode(input.earlierStation.code) } : {}),
  };
}

/** Converts station signage data into `NameSignFields` for any layout in `NAME_SIGN_LAYOUTS`. */
export function buildNameSignFields(input: {
  readonly layoutId: string;
  readonly spec: StationPlatformSignage | null;
  readonly service: AlignmentService;
  readonly fallbackName: SignText;
  readonly fallbackCode: string | null;
  readonly fallbackPrev: SignText | null;
  readonly fallbackNext: SignText | null;
  readonly reverseDirection: boolean;
  readonly arrowDirection: 'left' | 'right';
}): NameSignFields {
  if (input.layoutId === 'jr-east') {
    return jrEastNameFields({
      spec: input.spec,
      lineColorHex: input.service.lineColorHex,
      fallbackName: input.fallbackName,
      fallbackCode: input.fallbackCode,
      fallbackPrev: input.fallbackPrev,
      fallbackNext: input.fallbackNext,
      reverseDirection: input.reverseDirection,
      arrowDirection: input.arrowDirection,
    });
  }
  const { spec, service, arrowDirection } = input;
  const codeRaw =
    spec?.lineCode && spec?.stationNumber
      ? `${spec.lineCode}${spec.stationNumber}`
      : input.fallbackCode;
  const basePrev = spec
    ? {
        name: { ja: spec.forwardPrev.ja, en: spec.forwardPrev.en },
        ...(spec.forwardPrev.code ? { code: stationCode(spec.forwardPrev.code) } : {}),
      }
    : input.fallbackPrev
      ? { name: input.fallbackPrev }
      : undefined;
  const baseNext = spec
    ? {
        name: { ja: spec.forwardNext.ja, en: spec.forwardNext.en },
        ...(spec.forwardNext.code ? { code: stationCode(spec.forwardNext.code) } : {}),
      }
    : input.fallbackNext
      ? { name: input.fallbackNext }
      : undefined;
  const prev = input.reverseDirection ? baseNext : basePrev;
  const next = input.reverseDirection ? basePrev : baseNext;
  const left = arrowDirection === 'right' ? prev : next;
  const right = arrowDirection === 'right' ? next : prev;
  const enName = spec?.en ?? input.fallbackName.en;
  return {
    name: { ja: spec?.kanjiDisplay ?? input.fallbackName.ja, en: enName },
    nameCapitals: enName.toUpperCase(),
    ...(spec?.hiragana ? { reading: spec.hiragana } : {}),
    ...(spec?.zhHans ? { nameZh: spec.zhHans } : {}),
    ...(spec?.ko ? { nameKo: spec.ko } : {}),
    ...(codeRaw ? { code: stationCode(codeRaw) } : {}),
    ...(left ? { left } : {}),
    ...(right ? { right } : {}),
    towards: arrowDirection,
    line: { ja: service.lineNameJa, en: service.lineNameEn },
    ...(spec?.lineCode ? { lineCode: spec.lineCode } : {}),
    lineColorHex: spec?.lineColorHex ?? service.lineColorHex,
    ...(spec?.zoneBadges[0]?.label ? { zone: spec.zoneBadges[0].label } : {}),
  };
}

/** Converts station signage data into `GuideSignFields` for any layout in `GUIDE_SIGN_LAYOUTS`. */
export function buildGuideSignFields(input: {
  readonly layoutId: string;
  readonly spec: StationPlatformSignage;
  readonly service: AlignmentService;
}): GuideSignFields {
  if (input.layoutId === 'jr-east') {
    return jrEastGuideFields(input.spec);
  }
  const { spec, service } = input;
  return {
    lineColorHex: spec.lineColorHex || service.lineColorHex,
    accentColorHex: spec.darkBandColorHex || service.lineColorHex,
    lineCode: spec.lineCode || service.signage?.lineCode || '',
    arrow: spec.guideArrow ?? 'down',
    pictogram: spec.guidePictogram ?? 'stairs',
    exits: spec.guideExits ?? spec.exits,
    transfers:
      spec.guideTransfers ??
      spec.railTransfers.map((t) => ({
        code: t.code,
        colorHex: t.colorHex,
        textHex: t.textHex,
        ja: t.ja,
        en: t.en,
      })),
    ...(spec.otherTransfers.ja || spec.otherTransfers.en
      ? { otherTransfers: spec.otherTransfers }
      : {}),
    ...(spec.specialNote ? { specialNote: spec.specialNote } : {}),
  };
}
