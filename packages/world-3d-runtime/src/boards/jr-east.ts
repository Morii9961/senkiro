import { SIGN_FONT } from '../led-surface.ts';
import type {
  SignText,
  StationNeighborSignSpec,
  StationPlatformSignage,
} from '../rail-alignment.ts';
import { type BoardContent, type BoardPhase, type BoardRow, UNKNOWN } from '../signage.ts';
import type { BoardFields } from './fields.ts';
import type { GuideSignFields } from './guide-sign-fields.ts';
import type { BoardLayout, GuideSignLayout, NameSignLayout, SignItem } from './layout.ts';
import type { NameSignFields } from './name-sign-fields.ts';
import { stationCode } from './name-sign-fields.ts';

// 1:1 migration of the commuter-rail departure board, 4-language backlit name sign, and composite
// exit/transfer guide sign into the shared data-driven engine. Zero place names live here.

const BOARD_WIDTH_M = 2.66;
const HEADER_M = 0.25;
const LED_M = 0.42;
const TOP_Y = -0.474;
const FACE_Z = 0.071;
const DOTS = [352, 56] as const;
const ROW_DOTS = 24;
const HEADER_PX = [2128, 200] as const;
const LANGUAGE_S = 5;
const FIELD_S = 2.5;
const BLINK_S = 0.7;

const ORANGE = '#ff8a14';
const GREEN = '#35ff4e';
const RED = '#ff2a14';
const WHITE = '#ffffff';

const SIGN_SANS = `${SIGN_FONT}, "Noto Sans SC", "Noto Sans KR", "Malgun Gothic", sans-serif`;
const SIGN_INK = '#0b0d10';
const SIGN_INK_SUB = '#1a1e24';

/** Real platform approaching banner; dwelling keeps normal rows (no fabricated stopping text). */
export const JR_EAST_APPROACHING_MESSAGE = {
  text: { ja: '電車がまいります', en: 'Train Approaching' },
  colour: RED,
} as const;

export function jrEastBoardMessage(phase: BoardPhase): typeof JR_EAST_APPROACHING_MESSAGE | null {
  return phase === 'approaching' ? JR_EAST_APPROACHING_MESSAGE : null;
}

function splitTwoLines(text: string): readonly [string, string] {
  const at = text.lastIndexOf(' ', text.includes('&') ? text.indexOf('&') + 1 : text.length);
  if (at <= 0) {
    return [text, ''];
  }
  return [text.slice(0, at), text.slice(at + 1)];
}

function jrEastRowItems(row: number): SignItem {
  const y = row * 27 + 3;
  const mid = y + ROW_DOTS / 2 + 1;
  const when = row === 1 ? { notPhase: ['approaching'] } : undefined;
  const carsOn = {
    ...(when ?? {}),
    turn: { everyS: FIELD_S, of: 2, is: [0] },
  };
  const doorsOn = {
    ...(when ?? {}),
    turn: { everyS: FIELD_S, of: 2, is: [1] },
  };
  const twoLine = (
    line1: string,
    line2: string,
    x: number,
    w: number,
    fill: string,
    extra: Partial<import('./layout.ts').SignWhen> = {},
  ): SignItem[] => [
    {
      kind: 'text',
      text: line1,
      x,
      y: y + 6.5,
      w,
      size: 12,
      weight: 500,
      fill,
      align: 'left',
      baseline: 'middle',
      when: { language: 'en', ...extra },
    },
    {
      kind: 'text',
      text: line2,
      x,
      y: y + 18.5,
      w,
      size: 12,
      weight: 500,
      fill,
      align: 'left',
      baseline: 'middle',
      when: { language: 'en', ...extra },
    },
  ];
  return {
    kind: 'row',
    row,
    y: 0,
    ...(when ? { when } : {}),
    items: [
      {
        kind: 'text',
        text: '{row.line.ja}',
        x: 4,
        y: mid,
        w: 72,
        size: ROW_DOTS,
        weight: 500,
        fill: ORANGE,
        align: 'left',
        baseline: 'middle',
        when: { language: 'ja' },
      },
      ...twoLine('{row.lineEn1}', '{row.lineEn2}', 4, 72, ORANGE),
      {
        kind: 'text',
        text: '{row.time}',
        x: 82,
        y: mid,
        w: 68,
        size: ROW_DOTS,
        weight: 500,
        fill: GREEN,
        align: 'left',
        baseline: 'middle',
      },
      {
        kind: 'text',
        text: '{row.destination.ja}',
        x: 162,
        y: mid,
        w: 120,
        size: ROW_DOTS,
        weight: 500,
        fill: ORANGE,
        align: 'left',
        baseline: 'middle',
        when: { language: 'ja', equals: ['row.destination.ja', UNKNOWN] },
      },
      {
        kind: 'text',
        text: '{row.destination.ja}',
        x: 162,
        y: mid,
        w: 110,
        size: ROW_DOTS,
        weight: 500,
        fill: ORANGE,
        align: 'left',
        baseline: 'middle',
        trail: [
          {
            kind: 'text',
            text: '方',
            x: 2,
            y: -6.5,
            w: 12,
            size: 12,
            weight: 500,
            fill: ORANGE,
            align: 'left',
            baseline: 'middle',
          },
          {
            kind: 'text',
            text: '面',
            x: 2,
            y: 5.5,
            w: 12,
            size: 12,
            weight: 500,
            fill: ORANGE,
            align: 'left',
            baseline: 'middle',
          },
        ],
        when: { language: 'ja', notEquals: ['row.destination.ja', UNKNOWN] },
      },
      ...twoLine('{row.dirEn1}', '{row.dirEn2}', 162, 126, ORANGE),
      {
        kind: 'text',
        text: '{row.carsJa}',
        x: 349,
        y: mid,
        w: 48,
        size: ROW_DOTS,
        weight: 500,
        fill: GREEN,
        align: 'right',
        baseline: 'middle',
        when: { language: 'ja', turn: carsOn.turn },
      },
      ...twoLine('{row.carsEn1}', '{row.carsEn2}', 312, 38, GREEN, { turn: carsOn.turn }),
      {
        kind: 'text',
        text: '{row.doorsJa}',
        x: 349,
        y: mid,
        w: 48,
        size: ROW_DOTS,
        weight: 500,
        fill: GREEN,
        align: 'right',
        baseline: 'middle',
        when: { language: 'ja', turn: doorsOn.turn },
      },
      ...twoLine('{row.doorsEn1}', '{row.doorsEn2}', 312, 38, GREEN, { turn: doorsOn.turn }),
    ],
  };
}

/** Printed metallic header over 2-row 24-dot LED matrix inside the station board housing GLB. */
export const jrEastBoard: BoardLayout = {
  id: 'jr-east',
  languages: [
    ['ja', LANGUAGE_S],
    ['en', LANGUAGE_S],
  ],
  panels: [
    {
      id: 'header',
      kind: 'print',
      px: HEADER_PX,
      background: {
        gradient: [
          [0, '#4b4f53'],
          [0.12, '#3b3f43'],
          [1, '#2c2f32'],
        ],
      },
      items: [
        {
          kind: 'text',
          text: '{track}',
          x: 140,
          y: 166,
          w: 230,
          size: 186,
          weight: 700,
          fill: WHITE,
          align: 'center',
        },
        { kind: 'rect', x: 897, y: 100, w: 26, h: 100, fill: '$header.lineColorHex' },
        { kind: 'rect', x: 858, y: 12, w: 104, h: 96, fill: '$header.lineColorHex' },
        { kind: 'rect', x: 867, y: 20, w: 86, h: 80, fill: WHITE },
        {
          kind: 'text',
          text: '{header.lineCode}',
          x: 910,
          y: 82,
          w: 76,
          size: 60,
          weight: 700,
          fill: '#16191b',
          align: 'center',
        },
        {
          kind: 'text',
          text: '{header.line.ja}',
          x: 832,
          y: 98,
          w: 560,
          size: 78,
          weight: 700,
          fill: WHITE,
          align: 'right',
        },
        {
          kind: 'text',
          text: '{header.line.en}',
          x: 832,
          y: 166,
          w: 560,
          size: 50,
          weight: 500,
          fill: WHITE,
          align: 'right',
        },
        {
          kind: 'text',
          text: '{headerDirectionJa}',
          x: 988,
          y: 98,
          w: HEADER_PX[0] - 910 - 110,
          size: 84,
          weight: 700,
          fill: WHITE,
          align: 'left',
        },
        {
          kind: 'text',
          text: '{headerDirectionEn}',
          x: 988,
          y: 166,
          w: HEADER_PX[0] - 910 - 110,
          size: 50,
          weight: 500,
          fill: WHITE,
          align: 'left',
        },
      ],
      sizeM: [BOARD_WIDTH_M, HEADER_M],
      at: [0, TOP_Y - HEADER_M / 2, FACE_Z + 0.012],
      tiltRad: 0.09,
    },
    {
      id: 'matrix',
      kind: 'led',
      px: DOTS,
      background: '#000000',
      items: [
        jrEastRowItems(0),
        jrEastRowItems(1),
        {
          kind: 'text',
          text: JR_EAST_APPROACHING_MESSAGE.text.ja,
          x: DOTS[0] / 2,
          y: 43,
          w: DOTS[0] - 8,
          size: ROW_DOTS,
          weight: 500,
          fill: RED,
          align: 'center',
          baseline: 'middle',
          when: {
            phase: ['approaching'],
            language: 'ja',
            turn: { everyS: BLINK_S, of: 3, is: [0, 1] },
          },
        },
        {
          kind: 'text',
          text: JR_EAST_APPROACHING_MESSAGE.text.en,
          x: DOTS[0] / 2,
          y: 43,
          w: DOTS[0] - 8,
          size: 22,
          weight: 500,
          fill: RED,
          align: 'center',
          baseline: 'middle',
          when: {
            phase: ['approaching'],
            language: 'en',
            turn: { everyS: BLINK_S, of: 3, is: [0, 1] },
          },
        },
      ],
      sizeM: [BOARD_WIDTH_M, LED_M],
      at: [0, TOP_Y - HEADER_M - 0.006 - LED_M / 2, FACE_Z],
    },
  ],
  housing: null,
};

function mapJrEastRow(row: BoardRow) {
  const [hour = '00', minute = '00'] = row.time.split(':');
  const [lineEn1, lineEn2] = splitTwoLines(row.line.en);
  const [dirEn1, dirEn2] = splitTwoLines(`for ${row.direction.en}`);
  const [carsEn1, carsEn2] = splitTwoLines(row.cars.en);
  const [doorsEn1, doorsEn2] = splitTwoLines(row.doors.en);
  return {
    hour,
    minute,
    time: row.time,
    line: row.line,
    lineEn1,
    lineEn2,
    type: { ja: '', en: '' },
    typeColour: GREEN,
    destination: row.direction,
    dirEn1,
    dirEn2,
    carsJa: row.cars.ja,
    carsEn1,
    carsEn2,
    doorsJa: row.doors.ja,
    doorsEn1,
    doorsEn2,
  };
}

/** Converts legacy `BoardContent` into the engine fields expected by `jrEastBoard`. */
export function jrEastBoardFields(content: BoardContent): BoardFields {
  const fields = {
    track: content.trackNumber,
    header: {
      lineCode: content.lineCode,
      lineColorHex: content.lineColorHex,
      line: content.line,
      direction: content.header,
    },
    headerDirectionJa: content.header.ja === UNKNOWN ? UNKNOWN : `${content.header.ja}方面`,
    headerDirectionEn: content.header.en === UNKNOWN ? '' : `for ${content.header.en}`,
    phase: content.phase,
    rows: [mapJrEastRow(content.rows[0]), mapJrEastRow(content.rows[1])],
  };
  return fields as unknown as BoardFields;
}

/** Helper to draw one side of the backlit 4-language name sign mini neighbour badge. */
function miniCodeItems(side: 'left' | 'right', x: number, y: number): SignItem[] {
  const field = `${side}.code`;
  const when = { equals: ['towards', side] as const, known: [`${field}.whole`, `${side}.name.en`] };
  return [
    { kind: 'rect', x, y, w: 52, h: 56, radius: 5, fill: '$lineColorHex', when },
    { kind: 'rect', x: x + 6, y: y + 6, w: 40, h: 44, fill: '#ffffff', when },
    {
      kind: 'text',
      text: `{${field}.letters}`,
      x: x + 26,
      y: y + 23,
      size: 17,
      weight: 700,
      fill: SIGN_INK,
      align: 'center',
      when,
    },
    {
      kind: 'text',
      text: `{${field}.digits}`,
      x: x + 26,
      y: y + 46,
      size: 24,
      weight: 700,
      fill: SIGN_INK,
      align: 'center',
      when,
    },
  ];
}

function zoneBadgeItems(index: number, rightX: number): SignItem[] {
  const bx = rightX;
  const by = 34;
  const size = 54;
  const base = `zoneBadges.${index}`;
  return [
    {
      kind: 'rect',
      x: bx,
      y: by,
      w: size,
      h: size,
      fill: SIGN_INK,
      when: { known: [`${base}.label`], equals: [`${base}.filled`, 'true'] },
    },
    {
      kind: 'text',
      text: `{${base}.label}`,
      x: bx + size / 2,
      y: by + size / 2 + 2,
      size: 36,
      weight: 700,
      fill: '#ffffff',
      align: 'center',
      baseline: 'middle',
      when: { known: [`${base}.label`], equals: [`${base}.filled`, 'true'] },
    },
    {
      kind: 'rect',
      x: bx,
      y: by,
      w: size,
      h: size,
      fill: '#ffffff',
      stroke: SIGN_INK,
      lineWidth: 4,
      when: { known: [`${base}.label`], equals: [`${base}.filled`, 'false'] },
    },
    {
      kind: 'text',
      text: `{${base}.label}`,
      x: bx + size / 2,
      y: by + size / 2 + 2,
      size: 36,
      weight: 700,
      fill: SIGN_INK,
      align: 'center',
      baseline: 'middle',
      when: { known: [`${base}.label`], equals: [`${base}.filled`, 'false'] },
    },
  ];
}

/**
 * 1:1 4-language backlit acrylic station nameplate with 3-letter hub code, square line-number box,
 * fare-zone badges, and black neighbour kanji inside the directional coloured arrow band.
 */
export const jrEastNameSign: NameSignLayout = {
  id: 'jr-east',
  panel: {
    id: 'jr-east-name',
    kind: 'lightbox',
    px: [1536, 420],
    background: SIGN_INK,
    font: SIGN_SANS,
    items: [
      { kind: 'rect', x: 10, y: 10, w: 1516, h: 400, fill: '#f8f9f7' },
      {
        kind: 'rect',
        x: 44,
        y: 26,
        w: 132,
        h: 48,
        radius: 6,
        fill: SIGN_INK,
        when: { known: ['threeLetterCode'] },
      },
      {
        kind: 'text',
        text: '{threeLetterCode}',
        x: 110,
        y: 51,
        size: 34,
        weight: 700,
        fill: '#ffffff',
        align: 'center',
        baseline: 'middle',
        when: { known: ['threeLetterCode'] },
      },
      // Main station code box drops lower when a 3-letter hub code sits above it.
      ...(
        [
          [82, { known: ['code.whole', 'threeLetterCode'] }],
          [48, { known: ['code.whole'], unknown: ['threeLetterCode'] }],
        ] as const
      ).flatMap(([top, when]): SignItem[] => [
        { kind: 'rect', x: 44, y: top, w: 132, h: 122, radius: 8, fill: '$lineColorHex', when },
        { kind: 'rect', x: 57, y: top + 13, w: 106, h: 96, radius: 3, fill: '#ffffff', when },
        {
          kind: 'text',
          text: '{code.letters}',
          x: 110,
          y: top + 47,
          size: 34,
          weight: 700,
          fill: SIGN_INK,
          align: 'center',
          when,
        },
        {
          kind: 'text',
          text: '{code.digits}',
          x: 110,
          y: top + 101,
          size: 58,
          weight: 700,
          fill: SIGN_INK,
          align: 'center',
          when,
        },
      ]),
      // Zone badges (up to 2), aligned flush-right like the real backlit layout.
      ...zoneBadgeItems(0, 1438),
      ...zoneBadgeItems(1, 1370),
      // Main kanji + trailing ZH/KO stacked cleanly at max(center + w/2 + 38, 1020).
      {
        kind: 'text',
        text: '{name.ja}',
        x: 768,
        y: 126,
        w: 620,
        size: 112,
        weight: 700,
        fill: SIGN_INK,
        align: 'center',
        trailGap: 38,
        trailMinX: 1020,
        trail: [
          {
            kind: 'text',
            text: '{nameZh}',
            x: 0,
            y: -44,
            w: 220,
            size: 34,
            weight: 600,
            fill: SIGN_INK_SUB,
            align: 'left',
            when: { known: ['nameZh'] },
          },
          {
            kind: 'text',
            text: '{nameKo}',
            x: 0,
            y: 8,
            w: 220,
            size: 31,
            weight: 600,
            fill: SIGN_INK_SUB,
            align: 'left',
            when: { known: ['nameKo'] },
          },
        ],
      },
      {
        kind: 'text',
        text: '{reading}',
        x: 768,
        y: 186,
        w: 520,
        size: 40,
        weight: 700,
        fill: SIGN_INK,
        align: 'center',
        when: { known: ['reading'] },
      },
      // Directional coloured band.
      {
        kind: 'polygon',
        points: [
          [24, 222],
          [1448, 222],
          [1512, 266],
          [1448, 310],
          [24, 310],
        ],
        fill: '$lineColorHex',
        when: { equals: ['towards', 'right'] },
      },
      {
        kind: 'polygon',
        points: [
          [88, 222],
          [1512, 222],
          [1512, 310],
          [88, 310],
          [24, 266],
        ],
        fill: '$lineColorHex',
        when: { equals: ['towards', 'left'] },
      },
      { kind: 'rect', x: 584, y: 222, w: 368, h: 88, fill: '$darkBandColorHex' },
      // Black neighbour kanji inside the band.
      {
        kind: 'text',
        text: '{left.name.ja}',
        x: 50,
        y: 268,
        w: 360,
        size: 44,
        weight: 700,
        fill: SIGN_INK,
        align: 'left',
        baseline: 'middle',
        when: { equals: ['towards', 'right'], known: ['left.name.ja'] },
      },
      {
        kind: 'text',
        text: '{left.name.ja}',
        x: 108,
        y: 268,
        w: 360,
        size: 44,
        weight: 700,
        fill: SIGN_INK,
        align: 'left',
        baseline: 'middle',
        when: { equals: ['towards', 'left'], known: ['left.name.ja'] },
      },
      {
        kind: 'text',
        text: '{right.name.ja}',
        x: 1428,
        y: 268,
        w: 360,
        size: 44,
        weight: 700,
        fill: SIGN_INK,
        align: 'right',
        baseline: 'middle',
        when: { equals: ['towards', 'right'], known: ['right.name.ja'] },
      },
      {
        kind: 'text',
        text: '{right.name.ja}',
        x: 1486,
        y: 268,
        w: 360,
        size: 44,
        weight: 700,
        fill: SIGN_INK,
        align: 'right',
        baseline: 'middle',
        when: { equals: ['towards', 'left'], known: ['right.name.ja'] },
      },
      // Bottom white English strip & advancing-side mini neighbour code box.
      {
        kind: 'text',
        text: '{name.en}',
        x: 768,
        y: 372,
        w: 420,
        size: 48,
        weight: 700,
        fill: SIGN_INK,
        align: 'center',
      },
      ...miniCodeItems('left', 34, 326),
      ...miniCodeItems('right', 1450, 326),
      {
        kind: 'text',
        text: '{left.name.en}',
        x: 98,
        y: 370,
        w: 340,
        size: 32,
        weight: 600,
        fill: SIGN_INK_SUB,
        align: 'left',
        when: { equals: ['towards', 'left'], known: ['left.code.whole', 'left.name.en'] },
      },
      {
        kind: 'text',
        text: '{left.name.en}',
        x: 50,
        y: 370,
        w: 360,
        size: 32,
        weight: 600,
        fill: SIGN_INK_SUB,
        align: 'left',
        when: { equals: ['towards', 'right'], known: ['left.name.en'] },
      },
      {
        kind: 'text',
        text: '{left.name.en}',
        x: 50,
        y: 370,
        w: 360,
        size: 32,
        weight: 600,
        fill: SIGN_INK_SUB,
        align: 'left',
        when: {
          equals: ['towards', 'left'],
          known: ['left.name.en'],
          unknown: ['left.code.whole'],
        },
      },
      {
        kind: 'text',
        text: '{right.name.en}',
        x: 1438,
        y: 370,
        w: 340,
        size: 32,
        weight: 600,
        fill: SIGN_INK_SUB,
        align: 'right',
        when: { equals: ['towards', 'right'], known: ['right.code.whole', 'right.name.en'] },
      },
      {
        kind: 'text',
        text: '{right.name.en}',
        x: 1486,
        y: 370,
        w: 360,
        size: 32,
        weight: 600,
        fill: SIGN_INK_SUB,
        align: 'right',
        when: { equals: ['towards', 'left'], known: ['right.name.en'] },
      },
      {
        kind: 'text',
        text: '{right.name.en}',
        x: 1486,
        y: 370,
        w: 360,
        size: 32,
        weight: 600,
        fill: SIGN_INK_SUB,
        align: 'right',
        when: {
          equals: ['towards', 'right'],
          known: ['right.name.en'],
          unknown: ['right.code.whole'],
        },
      },
    ],
  },
  sizeM: [2.58, 0.7],
  faceZ: 0.05,
  dropM: 0.75,
  housing: [
    {
      size: [2.66, 0.76, 0.095],
      at: [0, 0, 0],
      colour: 0x1e2226,
      metalness: 0.45,
      roughness: 0.48,
    },
  ],
  hangers: [
    { x: -0.95, y: 0.56, radius: 0.016, height: 0.42, colour: 0x8b9297 },
    { x: 0.95, y: 0.56, radius: 0.016, height: 0.42, colour: 0x8b9297 },
  ],
  glow: 0.95,
  materialMode: 'backlit-acrylic',
};

export interface JrEastNameSignInput {
  readonly spec: StationPlatformSignage | null;
  readonly lineColorHex: string;
  readonly fallbackName: SignText;
  readonly fallbackCode: string | null;
  readonly fallbackPrev: SignText | null;
  readonly fallbackNext: SignText | null;
  readonly reverseDirection: boolean;
  readonly arrowDirection: 'left' | 'right';
}

/** Converts `RailAlignment.stationSignage` entry into `jrEastNameSign` fields. */
export function jrEastNameFields(params: JrEastNameSignInput): NameSignFields {
  const { spec } = params;
  const prevSpec: StationNeighborSignSpec = spec
    ? params.reverseDirection
      ? spec.forwardNext
      : spec.forwardPrev
    : { ja: params.fallbackPrev?.ja ?? '', en: params.fallbackPrev?.en ?? '', code: '' };
  const nextSpec: StationNeighborSignSpec = spec
    ? params.reverseDirection
      ? spec.forwardPrev
      : spec.forwardNext
    : { ja: params.fallbackNext?.ja ?? '', en: params.fallbackNext?.en ?? '', code: '' };
  const leftSpec = params.arrowDirection === 'right' ? prevSpec : nextSpec;
  const rightSpec = params.arrowDirection === 'right' ? nextSpec : prevSpec;
  const wholeCode = spec
    ? `${spec.lineCode}${spec.stationNumber}`
    : (params.fallbackCode?.replace(/\s+/g, '') ?? '');
  const badges = [...(spec?.zoneBadges ?? [])]
    .reverse()
    .map((b) => ({ label: b.label, filled: b.filled ? 'true' : 'false' }));
  const neighbor = (n: StationNeighborSignSpec) => {
    const clean = n.code.replace(/\s+/g, '');
    return {
      name: { ja: n.ja, en: n.en },
      ...(clean ? { code: stationCode(clean) } : {}),
    };
  };
  const fields = {
    name: {
      ja: spec?.kanjiDisplay ?? params.fallbackName.ja,
      en: spec?.en ?? params.fallbackName.en,
    },
    ...(spec?.hiragana ? { reading: spec.hiragana } : {}),
    ...(spec?.zhHans ? { nameZh: spec.zhHans } : {}),
    ...(spec?.ko ? { nameKo: spec.ko } : {}),
    ...(wholeCode ? { code: stationCode(wholeCode) } : {}),
    ...(spec?.threeLetterCode ? { threeLetterCode: spec.threeLetterCode } : {}),
    zoneBadges: badges,
    left: neighbor(leftSpec),
    right: neighbor(rightSpec),
    towards: params.arrowDirection,
    line: { ja: '', en: '' },
    lineColorHex: spec?.lineColorHex ?? params.lineColorHex,
    darkBandColorHex: spec?.darkBandColorHex ?? '#1b4d3e',
  };
  return fields as unknown as NameSignFields;
}

function stairPictogramItems(x: number, y: number, size: number): SignItem[] {
  return [
    { kind: 'rect', x, y, w: size, h: size, radius: 10, fill: SIGN_INK },
    {
      kind: 'polygon',
      points: [
        [x + size * 0.16, y + size * 0.84],
        [x + size * 0.84, y + size * 0.84],
        [x + size * 0.84, y + size * 0.24],
        [x + size * 0.68, y + size * 0.24],
        [x + size * 0.68, y + size * 0.4],
        [x + size * 0.52, y + size * 0.4],
        [x + size * 0.52, y + size * 0.56],
        [x + size * 0.36, y + size * 0.56],
        [x + size * 0.36, y + size * 0.72],
        [x + size * 0.16, y + size * 0.72],
      ],
      fill: '#ffd400',
    },
    {
      kind: 'ellipse',
      x: x + size * 0.42,
      y: y + size * 0.24,
      rx: size * 0.08,
      ry: size * 0.08,
      fill: '#ffd400',
    },
    {
      kind: 'polygon',
      open: true,
      points: [
        [x + size * 0.42, y + size * 0.34],
        [x + size * 0.32, y + size * 0.54],
      ],
      stroke: '#ffd400',
      lineWidth: size * 0.08,
      lineCap: 'round',
    },
  ];
}

function boldDownArrowItems(cx: number, topY: number, h: number): SignItem[] {
  const shaftW = h * 0.26;
  const headW = h * 0.68;
  const headH = h * 0.44;
  return [
    { kind: 'rect', x: cx - shaftW / 2, y: topY, w: shaftW, h: h - headH + 4, fill: SIGN_INK },
    {
      kind: 'polygon',
      points: [
        [cx - headW / 2, topY + h - headH],
        [cx + headW / 2, topY + h - headH],
        [cx, topY + h],
      ],
      fill: SIGN_INK,
    },
  ];
}

/** 1:1 composite suspended Exit (yellow + concrete exit names) & Transfer (white + line badges) board. */
export const jrEastGuideSign: GuideSignLayout = {
  id: 'jr-east',
  panel: {
    id: 'jr-east-guide',
    kind: 'lightbox',
    px: [1536, 420],
    background: SIGN_INK,
    font: SIGN_SANS,
    items: [
      { kind: 'rect', x: 12, y: 12, w: 794, h: 396, fill: '#ffd400' },
      ...boldDownArrowItems(74, 62, 138),
      ...stairPictogramItems(34, 232, 82),
      {
        kind: 'text',
        text: '出口  Exit',
        x: 142,
        y: 66,
        size: 32,
        weight: 700,
        fill: SIGN_INK,
        align: 'left',
      },
      { kind: 'rect', x: 142, y: 80, w: 640, h: 4, fill: SIGN_INK },
      ...[0, 1].flatMap((i): SignItem[] => {
        const y = 154 + i * 126;
        const when = { known: [`exits.${i}.ja`] };
        return [
          {
            kind: 'text',
            text: `{exits.${i}.ja}`,
            x: 142,
            y,
            w: 642,
            size: 54,
            weight: 700,
            fill: SIGN_INK,
            align: 'left',
            when,
          },
          {
            kind: 'text',
            text: `{exits.${i}.en}`,
            x: 142,
            y: y + 40,
            w: 642,
            size: 28,
            weight: 600,
            fill: SIGN_INK,
            align: 'left',
            when,
          },
        ];
      }),
      { kind: 'rect', x: 818, y: 12, w: 706, h: 396, fill: '#f7f8f5' },
      { kind: 'rect', x: 818, y: 12, w: 706, h: 64, fill: SIGN_INK },
      {
        kind: 'text',
        text: 'のりかえ   Transfer',
        x: 842,
        y: 45,
        size: 32,
        weight: 700,
        fill: '#ffffff',
        align: 'left',
        baseline: 'middle',
      },
      ...[0, 1, 2, 3].flatMap((idx): SignItem[] => {
        const col = idx % 2;
        const row = Math.floor(idx / 2);
        const colW = (706 - 44) / 2;
        const bx = 838 + col * colW;
        const by = 94 + row * 98;
        const sq = 54;
        const base = `transfers.${idx}`;
        const when = { known: [`${base}.code`] };
        return [
          { kind: 'rect', x: bx, y: by, w: sq, h: sq, radius: 7, fill: `$${base}.colorHex`, when },
          {
            kind: 'rect',
            x: bx,
            y: by,
            w: sq,
            h: sq,
            radius: 7,
            stroke: SIGN_INK,
            lineWidth: 2.5,
            when: { ...when, notEquals: [`${base}.textHex`, '#ffffff'] },
          },
          {
            kind: 'text',
            text: `{${base}.code}`,
            x: bx + sq / 2,
            y: by + sq / 2 + 1,
            size: 28,
            weight: 700,
            fill: '#ffffff',
            align: 'center',
            baseline: 'middle',
            when: { ...when, equals: [`${base}.textHex`, '#ffffff'] },
          },
          {
            kind: 'text',
            text: `{${base}.code}`,
            x: bx + sq / 2,
            y: by + sq / 2 + 1,
            size: 28,
            weight: 700,
            fill: SIGN_INK,
            align: 'center',
            baseline: 'middle',
            when: { ...when, notEquals: [`${base}.textHex`, '#ffffff'] },
          },
          {
            kind: 'text',
            text: `{${base}.ja}`,
            x: bx + sq + 12,
            y: by + 28,
            w: colW - sq - 20,
            size: 30,
            weight: 700,
            fill: SIGN_INK,
            align: 'left',
            when,
          },
          {
            kind: 'text',
            text: `{${base}.en}`,
            x: bx + sq + 12,
            y: by + 54,
            w: colW - sq - 20,
            size: 20,
            weight: 600,
            fill: SIGN_INK_SUB,
            align: 'left',
            when,
          },
        ];
      }),
      { kind: 'rect', x: 818, y: 316, w: 706, h: 92, fill: '#ffd400' },
      { kind: 'rect', x: 818, y: 316, w: 706, h: 3, fill: SIGN_INK },
      {
        kind: 'text',
        text: '{otherTransfers.ja}',
        x: 840,
        y: 356,
        w: 662,
        size: 28,
        weight: 700,
        fill: SIGN_INK,
        align: 'left',
        when: { known: ['otherTransfers.ja'] },
      },
      {
        kind: 'text',
        text: '{otherTransfers.en}',
        x: 840,
        y: 388,
        w: 662,
        size: 22,
        weight: 600,
        fill: SIGN_INK,
        align: 'left',
        when: { known: ['otherTransfers.en'] },
      },
    ],
  },
  sizeM: [2.38, 0.62],
  faceZ: 0.073,
  dropM: 0.84,
  housing: [
    { size: [2.46, 0.68, 0.14], at: [0, 0, 0], colour: 0x1e2226, metalness: 0.42, roughness: 0.48 },
  ],
  hangers: [
    { x: -0.76, y: 0.84, radius: 0.02, height: 1.05, colour: 0x8b9297 },
    { x: 0.76, y: 0.84, radius: 0.02, height: 1.05, colour: 0x8b9297 },
  ],
  glow: 0.95,
  materialMode: 'backlit-acrylic',
};

/** Converts `RailAlignment.stationSignage` entry into `jrEastGuideSign` fields. */
export function jrEastGuideFields(spec: StationPlatformSignage): GuideSignFields {
  return {
    lineColorHex: spec.lineColorHex,
    lineCode: spec.lineCode,
    arrow: 'down',
    pictogram: 'stairs',
    exits: spec.exits,
    transfers: spec.railTransfers.map((t) => ({ ...t, shape: 'square' as const })),
    otherTransfers: spec.otherTransfers,
  };
}
