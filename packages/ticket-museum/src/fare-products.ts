import {
  type CommemorativeTemplateId,
  ContractViolationError,
  type FaceFieldStatus,
  type FaceFieldValue,
  isMuseumFareProductKind,
  isTicketFaceStyleId,
  type JourneyTicketCandidate,
  type Locale,
  MUSEUM_FARE_PRODUCT_KINDS,
  type MuseumFareProductKind,
  type MuseumTicketFace,
  type TicketFaceStyleId,
} from '@senkiro/contracts';
import { FACE_STYLE_SPECS } from './face-styles.ts';

export {
  type FaceFieldStatus,
  type FaceFieldValue,
  isMuseumFareProductKind,
  MUSEUM_FARE_PRODUCT_KINDS,
  type MuseumFareProductKind,
  type MuseumTicketFace,
};

/**
 * P3.5-W1-S4 · Fare products the museum can draw, keyed by what the traveller explicitly
 * selected. A product kind is NEVER inferred from station names, line colours or the
 * chosen paper colour: the caller passes it in, or the ticket stays `legacy-unrecorded`.
 *
 * Evidence IDs refer to docs/mvp-revision-data/references/tickets.md (W0-S2).
 */
/** Old v1 tickets (and tickets whose face record is missing) keep their templateId look. */
export type MuseumFaceKind = MuseumFareProductKind | 'legacy-unrecorded';

/** Facts a printed face can carry. Order follows the evidence field order per product. */
export const FACE_FIELD_KEYS = [
  'issuer',
  'productTitle',
  'route',
  'travelDate',
  'departureTime',
  'arrivalTime',
  'trainName',
  'car',
  'seat',
  'amount',
  'conditions',
] as const;
export type FaceFieldKey = (typeof FACE_FIELD_KEYS)[number];

export type EvidenceLevel = 'sample-seen' | 'photo-seen' | 'text-only';

export interface FareProductEvidence {
  readonly assetId: string;
  readonly level: EvidenceLevel;
  /** Where in the W0-S2 ledger the observation lives. */
  readonly ledgerRef: string;
  readonly observedOrder: string;
}

export interface FareProductSpec {
  readonly kind: MuseumFareProductKind;
  readonly role: 'base' | 'add-on';
  /** Printed title pair, as on the evidence faces (Japanese + English). */
  readonly printedTitleJa: string;
  readonly printedTitleEn: string;
  readonly uiName: Readonly<Record<Locale, string>>;
  /** Fields this product records, in evidence order. Anything else is never printed. */
  readonly recordedFacts: readonly FaceFieldKey[];
  /** Only an ordinary JR fare ticket may print a specific city-zone name (Art. 86). */
  readonly zoneNameEligible: boolean;
  /** Contract templateId persisted on save; used again if the face record is lost. */
  readonly fallbackTemplateId: CommemorativeTemplateId;
  readonly evidence: readonly FareProductEvidence[];
  /** Original SENKIRO layout decision; colours are design choices, not issuance facts. */
  readonly layoutNote: string;
}

export const FARE_PRODUCT_SPECS: Readonly<Record<MuseumFareProductKind, FareProductSpec>> = {
  'jr-fare': {
    kind: 'jr-fare',
    role: 'base',
    printedTitleJa: '乗車券',
    printedTitleEn: 'FARE TICKET',
    uiName: { 'zh-CN': 'JR 普通乘车券', ja: 'JR 乗車券', en: 'JR fare ticket' },
    recordedFacts: ['issuer', 'productTitle', 'route', 'travelDate', 'amount'],
    zoneNameEligible: true,
    fallbackTemplateId: 'jnr-seiji',
    evidence: [
      {
        assetId: 'TKT-JRW-BASE',
        level: 'sample-seen',
        ledgerRef: 'tickets.md · JR 西日本／普通 · 第 189 条 PDF 第 7 页',
        observedOrder: '区域/发站 → 到站 → 经由 → 有效期 → 金额 → 发售站',
      },
      {
        assetId: 'TKT-LOCAL-13A',
        level: 'photo-seen',
        ledgerRef: 'tickets.md · 图 12–14 · 13.jpg 上层',
        observedOrder: '发行线索 → 号码 → 时刻 → 日英券种标题（下半部被遮挡）',
      },
    ],
    layoutNote:
      '横票。顶行发行方文字框，第二行日英券种，下方大字发到站与罗马字，右下金额，底部乘车日与 SENKIRO 收藏号。浅橙纸色与菱格底纹为原创。',
  },
  'jr-ltd-exp-unreserved': {
    kind: 'jr-ltd-exp-unreserved',
    role: 'add-on',
    printedTitleJa: '自由席特急券',
    printedTitleEn: 'LTD. EXP. TICKET (NON-RESERVED)',
    uiName: {
      'zh-CN': 'JR 自由席特急券',
      ja: 'JR 自由席特急券',
      en: 'JR limited express (non-reserved)',
    },
    recordedFacts: ['issuer', 'productTitle', 'route', 'travelDate', 'amount', 'conditions'],
    zoneNameEligible: false,
    fallbackTemplateId: 'jnr-seiji',
    evidence: [
      {
        assetId: 'TKT-LOCAL-13B',
        level: 'photo-seen',
        ledgerRef: 'tickets.md · 图 12–14 · 13.jpg 下层',
        observedOrder:
          '号码 → 英日券种及自由席 → 发站▶到站 → 金额 → 当日有效、同一列车自由席限一次',
      },
    ],
    layoutNote:
      '与乘车券同纸色。英文小标题在上、日文券种在下并加下划线，发到站用实心三角，金额右置，底部两条条款。条款取自 13B 票面，金额只用核实报价。',
  },
  'jr-ltd-exp-reserved': {
    kind: 'jr-ltd-exp-reserved',
    role: 'add-on',
    printedTitleJa: '特急券',
    printedTitleEn: 'LTD. EXP. (RESERVED)',
    uiName: {
      'zh-CN': 'JR 指定席特急券',
      ja: 'JR 指定席特急券',
      en: 'JR limited express (reserved)',
    },
    recordedFacts: [
      'issuer',
      'productTitle',
      'route',
      'travelDate',
      'departureTime',
      'arrivalTime',
      'trainName',
      'car',
      'seat',
      'amount',
    ],
    zoneNameEligible: false,
    fallbackTemplateId: 'jnr-seiji',
    evidence: [
      {
        assetId: 'TKT-JRW-RES',
        level: 'sample-seen',
        ledgerRef: 'tickets.md · JR 西日本／指定席特急 · 第 223 条 PDF 第 36 页',
        observedOrder: '第 1 行票种 → 第 2 行区间 → 第 3 行乘车日、列车、发时、车厢及座位',
      },
      {
        assetId: 'TKT-LOCAL-14A',
        level: 'photo-seen',
        ledgerRef: 'tickets.md · 图 12–14 · 14.jpg 前券（八社范围外，仅参考分组）',
        observedOrder: '券种 → 区间 → 日期/发到时刻 → 列车名号 → 车厢座位 → 金额 → 发售日期地点',
      },
    ],
    layoutNote:
      '居中券种标题加下划线；第二行区间；第三行日期、发到时刻、列车名号与车厢座位；金额左下。浅青纸色与横向色带为原创区分，不代表 JR 西发行色。',
  },
  'private-fare': {
    kind: 'private-fare',
    role: 'base',
    printedTitleJa: '乗車券',
    printedTitleEn: 'TICKET',
    uiName: { 'zh-CN': '私铁普通券', ja: '私鉄普通券', en: 'Private railway ticket' },
    recordedFacts: ['issuer', 'route', 'travelDate', 'amount'],
    zoneNameEligible: false,
    fallbackTemplateId: 'kansai-maroon',
    evidence: [
      {
        assetId: 'TKT-HSN-BASE',
        level: 'sample-seen',
        ledgerRef: 'tickets.md · 阪神／普通 · 第 73、74 条 PDF 第 30–31 页（含站对图式）',
        observedOrder: '顶行运营方 → 中段发站→金额区间或站对 → 右侧时刻 → 两侧日期/号码',
      },
      {
        assetId: 'TKT-KHN-BASE',
        level: 'sample-seen',
        ledgerRef: 'tickets.md · 京阪／普通 · 第 87 条 PDF 第 5 页',
        observedOrder: '左列日期 → 顶行运营方与时间 → 中间发站→金额区间 → 右侧号码',
      },
      {
        assetId: 'TKT-OSM-BASE',
        level: 'sample-seen',
        ledgerRef: 'tickets.md · Osaka Metro／普通 · 第 90 条 PDF 第 32–33 页',
        observedOrder: '顶行运营方及时间 → 发站→金额区间 → 左右日期、号码',
      },
    ],
    layoutNote:
      '采用阪神站对图式的顺序：顶行运营方文字，左侧竖排乘车日，中段站对与核实金额，右侧竖排收藏号。阪急、近铁、京都市交通局无可见票样，同用此通用版式。',
  },
};

/** Coverage of the eight Kansai operators for the S5 matrix (W0-S2 index, unchanged). */
export const OPERATOR_COVERAGE: readonly {
  readonly operator: string;
  readonly base: string;
  readonly addOn: string;
  readonly museumFace: string;
}[] = [
  {
    operator: 'JR 西日本',
    base: '官方图式（TKT-JRW-BASE）＋局部实物（13A）',
    addOn: '自由席实物（13B）；指定席官方图式（TKT-JRW-RES）',
    museumFace: 'jr-fare / jr-ltd-exp-unreserved / jr-ltd-exp-reserved',
  },
  {
    operator: 'JR 东海',
    base: '仅产品说明，无独立票面',
    addOn: 'EX 座席凭条示意（TKT-JRC-EX），非乘车券',
    museumFace: '借用 JR 通用版式；一体式 EX 商品未出票面，待补证',
  },
  {
    operator: '阪急',
    base: '条文＋购票流程，无图式',
    addOn: 'PRiVACE 条文，排列未知',
    museumFace: 'private-fare 通用版式；PRiVACE 不出票面',
  },
  {
    operator: '京阪',
    base: '官方图式（TKT-KHN-BASE）',
    addOn: 'Premium Car／Liner 官方图式（细字不足），未授权',
    museumFace: 'private-fare；附加券不出票面',
  },
  {
    operator: '近铁',
    base: '条文，公开版省略图式',
    addOn: '特急券条文与产品说明',
    museumFace: 'private-fare 通用版式；特急券不出票面',
  },
  {
    operator: '阪神',
    base: '官方图式（TKT-HSN-BASE）',
    addOn: '未查（仅入场券条文）',
    museumFace: 'private-fare（站对图式顺序）',
  },
  {
    operator: 'Osaka Metro',
    base: '官方图式（TKT-OSM-BASE）',
    addOn: '一日券条文，区间加算非席别券',
    museumFace: 'private-fare',
  },
  {
    operator: '京都市交通局',
    base: '普通券乘车说明，图样未知',
    addOn: '一日券 FAQ',
    museumFace: 'private-fare 通用版式',
  },
];

export interface FareQuoteEvidence {
  readonly amountYen: number;
  readonly sourceRef: string;
}

/** Context supplied by the host (Route / Journey); every member is optional evidence. */
export interface MuseumFaceContext {
  readonly issuerLabel?: string | null;
  readonly issuerSourceRef?: string | null;
  readonly quotes?: Partial<Record<MuseumFareProductKind, FareQuoteEvidence | null>>;
  /**
   * P3.5-W4-S6 · Operators of the ride in segment order, consecutive repeats merged, as
   * resolved by the host from the published track graph. Drives the automatic face style.
   */
  readonly operators?: readonly { readonly id: string; readonly label: string }[];
}

/** Values typed by the traveller while collecting (passenger-confirmed ride facts). */
export interface MuseumFaceUserInput {
  readonly departureTime?: string;
  readonly arrivalTime?: string;
  readonly car?: string;
  readonly seat?: string;
}

const TIME_PATTERN = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
const CAR_PATTERN = /^\d{1,2}$/;
const SEAT_PATTERN = /^\d{1,2}[A-E]$/;
const MARKUP = /[<>]|javascript:|data:|https?:\/\//i;

const MISSING = { value: null, status: 'missing', sourceRef: null } as const;

function text(
  raw: string | null | undefined,
  status: FaceFieldStatus,
  sourceRef: string | null,
  pattern?: RegExp,
): FaceFieldValue<string> {
  const trimmed = raw?.trim() ?? '';
  if (trimmed.length === 0 || (pattern !== undefined && !pattern.test(trimmed))) {
    return MISSING;
  }
  return { value: trimmed, status, sourceRef };
}

function recorded(kind: MuseumFareProductKind, field: FaceFieldKey): boolean {
  return FARE_PRODUCT_SPECS[kind].recordedFacts.includes(field);
}

/**
 * Builds face facts for one selected product. Fields the product does not record are
 * forced to `missing`; nothing is filled from a model or an estimate.
 *
 * `ride.farePaidYen` is the traveller's total for the ride. It is only attributed to a base
 * ticket when that base ticket is the only product collected for the ride
 * (`soleProductForRide`), otherwise the base amount needs a sourced quote.
 */
export function buildMuseumTicketFace(input: {
  readonly kind: MuseumFareProductKind;
  readonly candidate: JourneyTicketCandidate;
  readonly context?: MuseumFaceContext | null;
  readonly userInput?: MuseumFaceUserInput | null;
  readonly soleProductForRide: boolean;
  /** v1.2 operator style; omitted → a v1.1 face (P3.5-F1 look). */
  readonly styleId?: TicketFaceStyleId | null;
}): MuseumTicketFace {
  const { kind, candidate } = input;
  const context = input.context ?? {};
  const user = input.userInput ?? {};
  const ride = candidate.ride;

  const issuerLabel = recorded(kind, 'issuer')
    ? text(context.issuerLabel, 'ride-confirmed', context.issuerSourceRef ?? null)
    : MISSING;

  const trainName = recorded(kind, 'trainName')
    ? text(ride.trainNumber, 'ride-confirmed', ride.id)
    : MISSING;

  const departureTime = recorded(kind, 'departureTime')
    ? text(user.departureTime, 'ride-confirmed', 'traveller-input', TIME_PATTERN)
    : MISSING;
  const arrivalTime = recorded(kind, 'arrivalTime')
    ? text(user.arrivalTime, 'ride-confirmed', 'traveller-input', TIME_PATTERN)
    : MISSING;
  const car = recorded(kind, 'car')
    ? text(user.car, 'ride-confirmed', 'traveller-input', CAR_PATTERN)
    : MISSING;
  const seat = recorded(kind, 'seat')
    ? text(user.seat?.toUpperCase(), 'ride-confirmed', 'traveller-input', SEAT_PATTERN)
    : MISSING;

  let amountYen: FaceFieldValue<number> = MISSING;
  const quote = context.quotes?.[kind] ?? null;
  if (
    quote !== null &&
    Number.isInteger(quote.amountYen) &&
    quote.amountYen >= 0 &&
    quote.sourceRef.trim().length > 0
  ) {
    amountYen = { value: quote.amountYen, status: 'quote-verified', sourceRef: quote.sourceRef };
  } else if (
    FARE_PRODUCT_SPECS[kind].role === 'base' &&
    input.soleProductForRide &&
    typeof ride.farePaidYen === 'number' &&
    Number.isInteger(ride.farePaidYen) &&
    ride.farePaidYen >= 0
  ) {
    amountYen = { value: ride.farePaidYen, status: 'ride-confirmed', sourceRef: ride.id };
  }

  const base = { kind, issuerLabel, trainName, departureTime, arrivalTime, car, seat, amountYen };
  return input.styleId === undefined || input.styleId === null
    ? base
    : { ...base, styleId: input.styleId };
}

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
const FIELD_KEYS = new Set(['value', 'status', 'sourceRef']);
const STATUSES = new Set<FaceFieldStatus>([
  'ride-confirmed',
  'quote-verified',
  'product-rule',
  'missing',
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Strict runtime guard: unknown keys, markup, bad formats and unrecorded fields are refused. */
export function validateMuseumTicketFace(raw: unknown): MuseumTicketFace {
  const issues: string[] = [];
  if (!isRecord(raw)) {
    throw new ContractViolationError('INVALID_COMMEMORATIVE_TICKET', [
      'ticket face must be an object',
    ]);
  }
  for (const key of Object.keys(raw)) {
    if (!FACE_KEYS.has(key)) {
      issues.push(`unknown ticket face field "${key}"`);
    }
  }
  if (!isMuseumFareProductKind(raw.kind)) {
    issues.push(`unknown fare product kind ${JSON.stringify(raw.kind)}`);
  }
  const kind = isMuseumFareProductKind(raw.kind) ? raw.kind : null;
  if (Object.hasOwn(raw, 'styleId') && !isTicketFaceStyleId(raw.styleId)) {
    issues.push(`unknown face styleId ${JSON.stringify(raw.styleId)}`);
  }

  const checks: readonly [string, FaceFieldKey, 'string' | 'number', RegExp | null, number][] = [
    ['issuerLabel', 'issuer', 'string', null, 16],
    ['trainName', 'trainName', 'string', null, 24],
    ['departureTime', 'departureTime', 'string', TIME_PATTERN, 5],
    ['arrivalTime', 'arrivalTime', 'string', TIME_PATTERN, 5],
    ['car', 'car', 'string', CAR_PATTERN, 2],
    ['seat', 'seat', 'string', SEAT_PATTERN, 3],
    ['amountYen', 'amount', 'number', null, 0],
  ];
  for (const [key, fact, type, pattern, maxLen] of checks) {
    const field = raw[key];
    if (!isRecord(field)) {
      issues.push(`${key} must be a face field object`);
      continue;
    }
    for (const fieldKey of Object.keys(field)) {
      if (!FIELD_KEYS.has(fieldKey)) {
        issues.push(`unknown key "${key}.${fieldKey}"`);
      }
    }
    if (!STATUSES.has(field.status as FaceFieldStatus)) {
      issues.push(`invalid status for ${key}`);
    }
    if (field.sourceRef !== null && typeof field.sourceRef !== 'string') {
      issues.push(`${key}.sourceRef must be string or null`);
    }
    if (typeof field.sourceRef === 'string' && MARKUP.test(field.sourceRef)) {
      issues.push(`markup/protocol injection detected in ${key}.sourceRef`);
    }
    const value = field.value;
    if (value === null) {
      if (field.status !== 'missing') {
        issues.push(`${key} has no value but status ${String(field.status)}`);
      }
      continue;
    }
    if (field.status === 'missing') {
      issues.push(`${key} carries a value while marked missing`);
    }
    if (kind !== null && !FARE_PRODUCT_SPECS[kind].recordedFacts.includes(fact)) {
      issues.push(`${key} is not recorded on ${kind} faces`);
    }
    if (type === 'number') {
      if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value > 999_999) {
        issues.push(`${key} must be a non-negative integer yen amount`);
      }
      continue;
    }
    if (typeof value !== 'string') {
      issues.push(`${key} must be a string`);
      continue;
    }
    if (MARKUP.test(value)) {
      issues.push(`markup/protocol injection detected in ${key}`);
    }
    if (value.length > maxLen || (pattern !== null && !pattern.test(value))) {
      issues.push(`${key} has an invalid format`);
    }
  }
  if (issues.length > 0) {
    throw new ContractViolationError('INVALID_COMMEMORATIVE_TICKET', issues);
  }
  return raw as unknown as MuseumTicketFace;
}

/** One row of the field table handed to W2 and shown beside the preview. */
export interface FaceFieldRow {
  readonly field: FaceFieldKey;
  readonly status: FaceFieldStatus;
  readonly value: string | null;
  readonly sourceRef: string | null;
}

/** Lists every field the product records, in evidence order, with status and value. */
export function describeFaceFields(
  face: MuseumTicketFace,
  route: { readonly value: string; readonly sourceRef: string | null },
  travelDate: string,
): readonly FaceFieldRow[] {
  const spec = FARE_PRODUCT_SPECS[face.kind];
  const styled = face.styleId === undefined ? null : FACE_STYLE_SPECS[face.styleId];
  // Styled A-type faces print the validity lines seen on their reference faces.
  const fields: FaceFieldKey[] = [...spec.recordedFacts];
  if (styled !== null) {
    if (!fields.includes('productTitle')) {
      fields.splice(1, 0, 'productTitle');
    }
    if (face.kind !== 'jr-ltd-exp-reserved' && !fields.includes('conditions')) {
      fields.push('conditions');
    }
  }
  return fields.map((field): FaceFieldRow => {
    switch (field) {
      case 'issuer':
        return { field, ...stringRow(face.issuerLabel) };
      case 'productTitle':
        return {
          field,
          status: 'product-rule',
          value: `${spec.printedTitleJa} ${spec.printedTitleEn}`,
          sourceRef: spec.evidence[0]?.assetId ?? null,
        };
      case 'route':
        return { field, status: 'ride-confirmed', value: route.value, sourceRef: route.sourceRef };
      case 'travelDate':
        return { field, status: 'ride-confirmed', value: travelDate, sourceRef: null };
      case 'departureTime':
        return { field, ...stringRow(face.departureTime) };
      case 'arrivalTime':
        return { field, ...stringRow(face.arrivalTime) };
      case 'trainName':
        return { field, ...stringRow(face.trainName) };
      case 'car':
        return { field, ...stringRow(face.car) };
      case 'seat':
        return { field, ...stringRow(face.seat) };
      case 'amount':
        return {
          field,
          status: face.amountYen.status,
          value: face.amountYen.value === null ? null : `¥${face.amountYen.value}`,
          sourceRef: face.amountYen.sourceRef,
        };
      case 'conditions':
        // Only the unstyled 自由席 face of v1.1 prints its conditions (13B). An operator face
        // records neither validity nor stopover, so its row stays empty.
        return styled === null
          ? {
              field,
              status: 'product-rule',
              value: '発売当日限り有効 · 同一列車の自由席に1回限り有効',
              sourceRef: 'TKT-LOCAL-13B',
            }
          : { field, status: 'missing', value: null, sourceRef: null };
    }
    return { field, status: 'missing', value: null, sourceRef: null };
  });
}

function stringRow(field: FaceFieldValue<string>): Omit<FaceFieldRow, 'field'> {
  return { status: field.status, value: field.value, sourceRef: field.sourceRef };
}
