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
  /** What the reference shows, in one line (English: kept out of the CJK font subset). */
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
      {
        ref: 'C02',
        note: 'Fare ticket (child) Tokyo to Kanda: white stock, pale blue-green band, valid on day of issue, no stopover',
      },
      {
        ref: 'C01',
        note: 'Mars limited-express ticket Choshi to Tokyo: white-grey stock, double arrow, dep/arr times, car and seat, amount',
      },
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
      {
        ref: 'C03',
        note: 'Nagoya 170 yen: pale orange stock, fine lattice ground, Tokai company line, valid on day of issue',
      },
      { ref: 'C04', note: 'Bentenjima 140 yen zone: orange full-bleed geometric woven ground' },
      {
        ref: 'C05',
        note: 'Shinkansen limited-express Tokyo to Nagoya: pale yellow-green stock, car and seat, amount',
      },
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
        note: 'Art. 189 diagram: 5.75 x 3 cm, from/to, route, validity, amount, issuing station',
      },
      {
        ref: 'TKT-JRW-RES',
        note: 'Art. 223 diagram: line 1 product, line 2 section, line 3 date, train and seat',
      },
      {
        ref: 'TKT-LOCAL-13A/13B',
        note: 'Orange stock with JR series ground (not copied); non-reserved express conditions',
      },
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
        note: 'Mukonoso 170 yen zone: white stock, fine red full-bleed ground, company name beside romanised station, valid on day of issue',
      },
      { ref: 'C06', note: 'Osaka-umeda platform ticket: white-grey stock, black print' },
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
        note: 'Art. 73-74 diagram: operator top line, origin to fare zone, time right, date and number at the sides (colour not evidenced)',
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
        note: 'Art. 87 diagram: date column left, operator and time on top, origin to fare zone, number right, 3.0 x 5.75 cm (colour not evidenced)',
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
        note: 'Limited-express ticket Kintetsu-Namba to Matsusaka: white stock, black print, company name on top, ruled departure rows',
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
        note: 'Fare and discount express ticket Namba to Kansai Airport: white stock, pale red fine ground, Japanese and English',
      },
      {
        ref: 'C10',
        note: 'Reserved-seat ticket (1977): yellow full-bleed ground (reference only, not copied)',
      },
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
        note: 'Art. 90 diagram: 5.75 x 3.0 cm, operator and time on top, origin to fare zone, date and number at the sides (colour not evidenced)',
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
        note: 'Subway 1-day pass: pale purple stock, Japanese and English (official page link only; route map, QR code and character not reproduced)',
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
        note: '24-hour ticket: white card, black print, no ground, issuer in parentheses, bilingual title, number and issuing station',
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
        note: 'One-day pass: yellow full-bleed dot ground, issuer in parentheses, number top left (symbol and magnetic stripe not drawn)',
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
        note: 'Connection ticket Odakyu Kayama to Odawara to JR 140 yen zone (1989): beige stock, pale pink ground, two companies stacked',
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
    uiName: { 'zh-CN': '通用原创样式', ja: '共通オリジナル様式', en: 'Generic original style' },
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
