import {
  isTicketFaceStyleId,
  type Locale,
  type MuseumFareProductKind,
  TICKET_FACE_STYLE_IDS,
  type TicketFaceStyleId,
} from '@senkiro/contracts';

export { isTicketFaceStyleId, TICKET_FACE_STYLE_IDS, type TicketFaceStyleId };

/**
 * P3.5-W4-S6 · Operator-modelled ticket faces.
 *
 * Every style is modelled on a real ticket face recorded in
 * docs/mvp-revision-data/round-2/real-tickets.md (W3-S2, codes C01–C14) or the round-1 ledger
 * docs/mvp-revision-data/references/tickets.md (TKT-*). A style decides paper colour, ground
 * pattern, type feel and field order only. Ground patterns are SENKIRO's own drawings in the
 * observed colour family; no logo, latent "JR" mark, company symbol, route map, barcode, QR or
 * magnetic stripe is ever drawn (D2).
 */

/** How the face is arranged. Card size follows the Japanese generic stock (approximate). */
export type FaceLayoutFamily =
  | 'jr-edmondson'
  | 'private-edmondson'
  | 'pass-edmondson'
  | 'renraku-edmondson'
  | 'generic-edmondson';

export type GroundPattern =
  | 'band-hatch'
  | 'weave'
  | 'diamond'
  | 'pill-scatter'
  | 'fine-stripe'
  | 'dot'
  | 'none'
  | 'rule-lines'
  | 'micro-grid'
  | 'rose-weave'
  | 'senkiro-grid';

export interface FaceStylePalette {
  /** Paper colour. */
  readonly paper: string;
  /** Ground pattern ink (drawn at low opacity). */
  readonly pattern: string;
  /** Optional printed band colour (JR East fare stock). */
  readonly band: string | null;
  readonly ink: string;
  readonly muted: string;
  readonly accent: string;
  readonly rule: string;
  readonly ghost: string;
  readonly bandBg: string;
  readonly bandText: string;
}

export interface FaceStyleEvidence {
  /** Reference code in real-tickets.md (C01…) or tickets.md (TKT-…). */
  readonly ref: string;
  /** What the reference shows, in one line. */
  readonly note: string;
}

export interface FaceStyleSpec {
  readonly id: TicketFaceStyleId;
  /** Operators this style is auto-matched for. Empty for the connection and generic styles. */
  readonly operatorIds: readonly string[];
  readonly isJr: boolean;
  readonly family: FaceLayoutFamily;
  /** Palette for fare / unreserved faces. */
  readonly paletteFare: FaceStylePalette;
  /** Palette for reserved (Mars-style) faces; JR styles only. */
  readonly paletteReserved: FaceStylePalette | null;
  readonly patternFare: GroundPattern;
  readonly patternReserved: GroundPattern;
  /** Whether paper colour was seen on a reference face, or is a neutral SENKIRO choice. */
  readonly colourEvidence: 'seen' | 'none';
  /** Parenthesised issuer line, as on the Tokyo Metro / Toei pass faces (C11, C12). */
  readonly issuerInParens: boolean;
  /** Date print style seen on the reference. */
  readonly dateStyle: 'dot' | 'dash' | 'kanji';
  /** Japanese + English line printed in small type under the issuer when bilingual (C09, C11, C14). */
  readonly bilingual: boolean;
  /** Date column left and number column right, as on the KHN/HSN/OSM diagrams. */
  readonly sideColumns: boolean;
  /** Route arrow seen on the reference (▶ on JR, ⇒ on C01/C08/C09). */
  readonly routeArrow: 'triangle' | 'double' | 'line';
  readonly evidence: readonly FaceStyleEvidence[];
  readonly uiName: Readonly<Record<Locale, string>>;
}

/** Card proportions. Sizes are the Japanese generic stock from C15 (secondary source), approximate. */
export const FACE_SIZE_BASIS = {
  edmondson: { widthCm: 5.75, heightCm: 3.0, label: 'A 型 3.0 × 5.75 cm' },
  mars: { widthCm: 8.5, heightCm: 5.75, label: 'マルス券 5.75 × 8.5 cm' },
} as const;

const FACE_WIDTH = 860;
const BAND_HEIGHT = 54;

export interface StyledFaceCanvas {
  readonly width: number;
  readonly height: number;
  /** Height of the paper area above the watermark band. */
  readonly bodyHeight: number;
  readonly watermarkBandY: number;
  readonly watermarkBandHeight: number;
  readonly sizeBasis: keyof typeof FACE_SIZE_BASIS;
}

/** Reserved limited-express faces use Mars stock; everything else uses Edmondson A-type. */
export function styledFaceCanvas(kind: MuseumFareProductKind): StyledFaceCanvas {
  const basis = kind === 'jr-ltd-exp-reserved' ? 'mars' : 'edmondson';
  const size = FACE_SIZE_BASIS[basis];
  const bodyHeight = Math.round((FACE_WIDTH * size.heightCm) / size.widthCm);
  return {
    width: FACE_WIDTH,
    height: bodyHeight + BAND_HEIGHT,
    bodyHeight,
    watermarkBandY: bodyHeight,
    watermarkBandHeight: BAND_HEIGHT,
    sizeBasis: basis,
  };
}

function palette(
  paper: string,
  pattern: string,
  ink: string,
  accent: string,
  band: string | null = null,
): FaceStylePalette {
  return {
    paper,
    pattern,
    band,
    ink,
    muted: MUTED_INK,
    accent,
    rule: ink,
    ghost: 'rgba(30, 26, 22, 0.1)',
    bandBg: '#211d19',
    bandText: '#fbf8f2',
  };
}

const INK = '#1d1b19';
/** Secondary print, readable on every paper colour above. */
const MUTED_INK = '#4f4840';
const NEUTRAL_PAPER = '#f1efe9';
const NEUTRAL_PATTERN = '#c9c4b8';

export const FACE_STYLE_SPECS: Readonly<Record<TicketFaceStyleId, FaceStyleSpec>> = {
  'jr-east': {
    id: 'jr-east',
    operatorIds: ['sk:operator:jp:jr-east'],
    isJr: true,
    family: 'jr-edmondson',
    paletteFare: palette('#fbfbf8', '#b9d3cf', INK, '#2f6f68', '#cfe6e1'),
    paletteReserved: palette('#eeefee', '#c9cdcc', INK, '#3d4a4a'),
    patternFare: 'band-hatch',
    patternReserved: 'band-hatch',
    colourEvidence: 'seen',
    issuerInParens: false,
    dateStyle: 'dot',
    bilingual: false,
    sideColumns: false,
    routeArrow: 'triangle',
    evidence: [
      { ref: 'C02', note: '乗車券（小児）東京→神田：白地、淡色带、当日限り有効・下車前途無効' },
      { ref: 'C01', note: 'マルス特急券 銚子→東京：白灰色纸地、⇒、発着時刻、号車・席、金額' },
    ],
    uiName: { 'zh-CN': 'JR 东日本样式', ja: 'JR東日本様式', en: 'JR East style' },
  },
  'jr-central': {
    id: 'jr-central',
    operatorIds: ['sk:operator:jp:jr-central'],
    isJr: true,
    family: 'jr-edmondson',
    paletteFare: palette('#f6d9b4', '#e1a96b', INK, '#9a4f17'),
    paletteReserved: palette('#eef2d6', '#cdd59f', INK, '#5d6a22'),
    patternFare: 'weave',
    patternReserved: 'weave',
    colourEvidence: 'seen',
    issuerInParens: false,
    dateStyle: 'dot',
    bilingual: false,
    sideColumns: false,
    routeArrow: 'triangle',
    evidence: [
      { ref: 'C03', note: '名古屋 170 円：淡橙纸、细格子地纹、東海会社線、発売当日限り有効' },
      { ref: 'C04', note: '弁天島 140 円区間：橙色满版几何（织纹状）地纹' },
      { ref: 'C05', note: '新幹線特急券 東京▶名古屋：淡黄绿纸地、号車・席、金額' },
    ],
    uiName: { 'zh-CN': 'JR 东海样式', ja: 'JR東海様式', en: 'JR Central style' },
  },
  'jr-west': {
    id: 'jr-west',
    operatorIds: ['sk:operator:jp:jr-west'],
    isJr: true,
    family: 'jr-edmondson',
    paletteFare: palette('#f3d6ad', '#d9a873', INK, '#8a4b1c'),
    paletteReserved: palette('#f3d6ad', '#d9a873', INK, '#8a4b1c'),
    patternFare: 'diamond',
    patternReserved: 'diamond',
    colourEvidence: 'seen',
    issuerInParens: false,
    dateStyle: 'dot',
    bilingual: false,
    sideColumns: false,
    routeArrow: 'triangle',
    evidence: [
      {
        ref: 'TKT-JRW-BASE',
        note: '第 189 条图式：横 5.75 × 纵 3 cm，発→着、経由、有効期間、金額、発売駅',
      },
      {
        ref: 'TKT-JRW-RES',
        note: '第 223 条图式：第 1 行票种、第 2 行区间、第 3 行乘车日・列车・座席',
      },
      { ref: 'TKT-LOCAL-13A/13B', note: '橙色纸、JR 系列底纹（不复制），自由席特急券条款' },
    ],
    uiName: { 'zh-CN': 'JR 西日本样式', ja: 'JR西日本様式', en: 'JR West style' },
  },
  hankyu: {
    id: 'hankyu',
    operatorIds: ['sk:operator:jp:hankyu'],
    isJr: false,
    family: 'private-edmondson',
    paletteFare: palette('#fbfaf7', '#d9827a', INK, '#a3241c'),
    paletteReserved: null,
    patternFare: 'pill-scatter',
    patternReserved: 'pill-scatter',
    colourEvidence: 'seen',
    issuerInParens: false,
    dateStyle: 'dash',
    bilingual: true,
    sideColumns: false,
    routeArrow: 'line',
    evidence: [
      {
        ref: 'C07',
        note: '武庫之荘 170 円区間：白纸、红色细小满版地纹、阪急電鉄与英字站名并列、発売当日限有効',
      },
      { ref: 'C06', note: '大阪梅田 入場券：白灰纸、黑字' },
    ],
    uiName: { 'zh-CN': '阪急样式', ja: '阪急様式', en: 'Hankyu style' },
  },
  hanshin: {
    id: 'hanshin',
    operatorIds: ['sk:operator:jp:hanshin'],
    isJr: false,
    family: 'private-edmondson',
    paletteFare: palette(NEUTRAL_PAPER, NEUTRAL_PATTERN, INK, '#3f3a33'),
    paletteReserved: null,
    patternFare: 'micro-grid',
    patternReserved: 'micro-grid',
    colourEvidence: 'none',
    issuerInParens: false,
    dateStyle: 'dot',
    bilingual: false,
    sideColumns: true,
    routeArrow: 'line',
    evidence: [
      {
        ref: 'TKT-HSN-BASE',
        note: '第 73、74 条图式：顶行运营方、中段发站→金额区间、右侧时刻、两侧日期/号码（颜色无证据）',
      },
    ],
    uiName: { 'zh-CN': '阪神样式', ja: '阪神様式', en: 'Hanshin style' },
  },
  keihan: {
    id: 'keihan',
    operatorIds: ['sk:operator:jp:keihan'],
    isJr: false,
    family: 'private-edmondson',
    paletteFare: palette(NEUTRAL_PAPER, NEUTRAL_PATTERN, INK, '#3f3a33'),
    paletteReserved: null,
    patternFare: 'micro-grid',
    patternReserved: 'micro-grid',
    colourEvidence: 'none',
    issuerInParens: false,
    dateStyle: 'dot',
    bilingual: false,
    sideColumns: true,
    routeArrow: 'line',
    evidence: [
      {
        ref: 'TKT-KHN-BASE',
        note: '第 87 条图式：左列日期、顶行运营方与时间、中间发站→金额区间、右侧号码，3.0 × 5.75 cm（颜色无证据）',
      },
    ],
    uiName: { 'zh-CN': '京阪样式', ja: '京阪様式', en: 'Keihan style' },
  },
  kintetsu: {
    id: 'kintetsu',
    operatorIds: ['sk:operator:jp:kintetsu'],
    isJr: false,
    family: 'private-edmondson',
    paletteFare: palette('#fcfcfa', '#cfcfca', INK, '#2c2c2c'),
    paletteReserved: null,
    patternFare: 'rule-lines',
    patternReserved: 'rule-lines',
    colourEvidence: 'seen',
    issuerInParens: false,
    dateStyle: 'dash',
    bilingual: false,
    sideColumns: false,
    routeArrow: 'double',
    evidence: [
      {
        ref: 'C08',
        note: '特別急行券 近鉄難波⇒松阪：白地黑字、上部近畿日本鉄道、发车栏横向分隔',
      },
    ],
    uiName: { 'zh-CN': '近铁样式', ja: '近鉄様式', en: 'Kintetsu style' },
  },
  nankai: {
    id: 'nankai',
    operatorIds: ['sk:operator:jp:nankai'],
    isJr: false,
    family: 'private-edmondson',
    paletteFare: palette('#fdfbf9', '#e7a7a4', INK, '#b3302b'),
    paletteReserved: null,
    patternFare: 'fine-stripe',
    patternReserved: 'fine-stripe',
    colourEvidence: 'seen',
    issuerInParens: false,
    dateStyle: 'dash',
    bilingual: true,
    sideColumns: false,
    routeArrow: 'double',
    evidence: [
      {
        ref: 'C09',
        note: '乗車券・割引特別急行券 難波⇒関西空港：白地、淡红细纹底纹、日英并记、当日限り有効・下車前途無効',
      },
      { ref: 'C10', note: '座席指定券（1977）：黄色满版地纹（仅参考，不复制）' },
    ],
    uiName: { 'zh-CN': '南海样式', ja: '南海様式', en: 'Nankai style' },
  },
  'osaka-metro': {
    id: 'osaka-metro',
    operatorIds: ['sk:operator:jp:osaka-metro'],
    isJr: false,
    family: 'private-edmondson',
    paletteFare: palette(NEUTRAL_PAPER, NEUTRAL_PATTERN, INK, '#3f3a33'),
    paletteReserved: null,
    patternFare: 'micro-grid',
    patternReserved: 'micro-grid',
    colourEvidence: 'none',
    issuerInParens: false,
    dateStyle: 'dot',
    bilingual: false,
    sideColumns: true,
    routeArrow: 'line',
    evidence: [
      {
        ref: 'TKT-OSM-BASE',
        note: '第 90 条图式：横 5.75 × 纵 3.0 cm，顶行运营方及时间、发站→金额区间、左右日期・号码（颜色无证据）',
      },
    ],
    uiName: { 'zh-CN': 'Osaka Metro 样式', ja: 'Osaka Metro様式', en: 'Osaka Metro style' },
  },
  'kyoto-subway': {
    id: 'kyoto-subway',
    operatorIds: ['sk:operator:jp:kyoto-subway'],
    isJr: false,
    family: 'pass-edmondson',
    paletteFare: palette('#e9e2f1', '#bfb0d6', INK, '#5b437f'),
    paletteReserved: null,
    patternFare: 'rule-lines',
    patternReserved: 'rule-lines',
    colourEvidence: 'seen',
    issuerInParens: false,
    dateStyle: 'dot',
    bilingual: true,
    sideColumns: false,
    routeArrow: 'line',
    evidence: [
      {
        ref: 'C14',
        note: '地下鉄 1 日券：淡紫底、日英并记、京都市交通局（官方页仅链接；线路图、二维码、角色不照搬）',
      },
    ],
    uiName: { 'zh-CN': '京都市营样式', ja: '京都市営様式', en: 'Kyoto City Subway style' },
  },
  'tokyo-metro': {
    id: 'tokyo-metro',
    operatorIds: ['sk:operator:jp:tokyo-metro'],
    isJr: false,
    family: 'pass-edmondson',
    paletteFare: palette('#fdfdfb', '#dcdcd6', INK, '#2a2a2a'),
    paletteReserved: null,
    patternFare: 'none',
    patternReserved: 'none',
    colourEvidence: 'seen',
    issuerInParens: true,
    dateStyle: 'dot',
    bilingual: true,
    sideColumns: false,
    routeArrow: 'line',
    evidence: [
      {
        ref: 'C11',
        note: '24 時間券：白色硬纸、黑字无地纹、(東京地下鉄) 括号行、日英标题、券番与発行駅',
      },
    ],
    uiName: { 'zh-CN': '东京 Metro 样式', ja: '東京メトロ様式', en: 'Tokyo Metro style' },
  },
  toei: {
    id: 'toei',
    operatorIds: ['sk:operator:jp:toei'],
    isJr: false,
    family: 'pass-edmondson',
    paletteFare: palette('#f7e7a1', '#d9b93f', INK, '#6d5a0b'),
    paletteReserved: null,
    patternFare: 'dot',
    patternReserved: 'dot',
    colourEvidence: 'seen',
    issuerInParens: true,
    dateStyle: 'dot',
    bilingual: false,
    sideColumns: false,
    routeArrow: 'line',
    evidence: [
      {
        ref: 'C12',
        note: 'ワンデーパス磁気券：黄色满版点状地纹、(東京都交通局)、券番左上（银杏形符号不复制，磁条不画）',
      },
    ],
    uiName: { 'zh-CN': '都营样式', ja: '都営様式', en: 'Toei style' },
  },
  'renraku-jr-private': {
    id: 'renraku-jr-private',
    operatorIds: [],
    isJr: false,
    family: 'renraku-edmondson',
    paletteFare: palette('#f4ead9', '#e2a9b4', INK, '#7a3445'),
    paletteReserved: null,
    patternFare: 'rose-weave',
    patternReserved: 'rose-weave',
    colourEvidence: 'seen',
    issuerInParens: false,
    dateStyle: 'kanji',
    bilingual: false,
    sideColumns: false,
    routeArrow: 'triangle',
    evidence: [
      {
        ref: 'C13',
        note: '連絡乗車券 小田急 栢山→小田原→JR 140 円区間（1989）：米色纸、淡粉红地纹、两家区间上下并列',
      },
    ],
    uiName: {
      'zh-CN': 'JR 与私铁连络券样式',
      ja: '連絡乗車券様式',
      en: 'JR–private connection style',
    },
  },
  'generic-original': {
    id: 'generic-original',
    operatorIds: [],
    isJr: false,
    family: 'generic-edmondson',
    paletteFare: palette('#eeece4', '#cfc9b9', INK, '#4a443a'),
    paletteReserved: palette('#eeece4', '#cfc9b9', INK, '#4a443a'),
    patternFare: 'senkiro-grid',
    patternReserved: 'senkiro-grid',
    colourEvidence: 'none',
    issuerInParens: false,
    dateStyle: 'dot',
    bilingual: false,
    sideColumns: false,
    routeArrow: 'line',
    evidence: [],
    uiName: { 'zh-CN': '通用原创样式', ja: '汎用オリジナル様式', en: 'Generic original style' },
  },
};

/** Styles a traveller may pick by hand (every style; the matcher only proposes). */
export const SELECTABLE_FACE_STYLE_IDS: readonly TicketFaceStyleId[] = TICKET_FACE_STYLE_IDS;

const JR_OPERATOR_IDS = new Set([
  'sk:operator:jp:jr-east',
  'sk:operator:jp:jr-central',
  'sk:operator:jp:jr-west',
  'sk:operator:jp:jr-hokkaido',
  'sk:operator:jp:jr-shikoku',
  'sk:operator:jp:jr-kyushu',
  'sk:operator:jp:jr-freight',
]);

export function isJrOperatorId(id: string): boolean {
  return JR_OPERATOR_IDS.has(id);
}

const STYLE_BY_OPERATOR: ReadonlyMap<string, TicketFaceStyleId> = new Map(
  Object.values(FACE_STYLE_SPECS).flatMap((spec) =>
    spec.operatorIds.map((operatorId) => [operatorId, spec.id] as const),
  ),
);

/** The style modelled on this operator's reference face, or `null` when none was found. */
export function referenceStyleFor(operatorId: string): TicketFaceStyleId | null {
  return STYLE_BY_OPERATOR.get(operatorId) ?? null;
}

export type FaceStyleMatchReason =
  | 'single-operator'
  | 'jr-multi-company-first'
  | 'jr-private-connection'
  | 'no-operator'
  | 'no-reference-face'
  | 'multi-private-no-reference'
  | 'kind-operator-mismatch';

export interface FaceStyleMatch {
  readonly styleId: TicketFaceStyleId;
  readonly reason: FaceStyleMatchReason;
  /** Operators in ride order, consecutive repeats merged. */
  readonly operatorIds: readonly string[];
}

/** Ride-order operator list with consecutive repeats merged. */
export function collapseOperatorSequence(operatorIds: readonly string[]): readonly string[] {
  const out: string[] = [];
  for (const id of operatorIds) {
    if (typeof id === 'string' && id.length > 0 && out.at(-1) !== id) {
      out.push(id);
    }
  }
  return out;
}

/**
 * Auto-selects a face style from the ride's operators (W3-S2 §7, coordinator ruling 3):
 * 1. One operator → that operator's style when it has a reference face, else generic.
 * 2. JR only, several JR companies → the first (issuing) company's style.
 * 3. Exactly one JR company and one private operator → JR–private connection (C13), for
 *    fare tickets. A JR limited-express ticket is a JR product: the JR company's style.
 * 4. Several private operators, or any other mix → generic original (no reference face).
 * A JR product on a private-only ride (or the reverse) is not guessed: generic.
 */
export function matchFaceStyle(input: {
  readonly operatorIds: readonly string[];
  readonly kind: MuseumFareProductKind;
}): FaceStyleMatch {
  const sequence = collapseOperatorSequence(input.operatorIds);
  const unique = [...new Set(sequence)];
  const jr = unique.filter(isJrOperatorId);
  const privateOps = unique.filter((id) => !isJrOperatorId(id));
  const jrProduct = input.kind !== 'private-fare';
  const result = (styleId: TicketFaceStyleId, reason: FaceStyleMatchReason): FaceStyleMatch => ({
    styleId,
    reason,
    operatorIds: sequence,
  });

  if (unique.length === 0) {
    return result('generic-original', 'no-operator');
  }
  if (input.kind === 'jr-ltd-exp-reserved' || input.kind === 'jr-ltd-exp-unreserved') {
    const firstJr = sequence.find(isJrOperatorId);
    if (firstJr === undefined) {
      return result('generic-original', 'kind-operator-mismatch');
    }
    const style = referenceStyleFor(firstJr);
    if (style === null) {
      return result('generic-original', 'no-reference-face');
    }
    return result(
      style,
      jr.length > 1 || privateOps.length > 0 ? 'jr-multi-company-first' : 'single-operator',
    );
  }
  if (privateOps.length === 0) {
    if (!jrProduct) {
      return result('generic-original', 'kind-operator-mismatch');
    }
    const first = sequence[0] as string;
    const style = referenceStyleFor(first);
    if (style === null) {
      return result('generic-original', 'no-reference-face');
    }
    return result(style, jr.length > 1 ? 'jr-multi-company-first' : 'single-operator');
  }
  if (jr.length === 0) {
    if (jrProduct) {
      return result('generic-original', 'kind-operator-mismatch');
    }
    if (privateOps.length > 1) {
      return result('generic-original', 'multi-private-no-reference');
    }
    const style = referenceStyleFor(privateOps[0] as string);
    return style === null
      ? result('generic-original', 'no-reference-face')
      : result(style, 'single-operator');
  }
  if (jr.length === 1 && privateOps.length === 1) {
    return result('renraku-jr-private', 'jr-private-connection');
  }
  return result('generic-original', 'multi-private-no-reference');
}
