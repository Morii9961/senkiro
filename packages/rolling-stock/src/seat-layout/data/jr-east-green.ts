import {
  aisle,
  area,
  doorPairs,
  type SeatColumn,
  SQUARE_END,
  seatRows,
  sequence,
  text,
} from '../build.ts';
import type { AreaRecord, CarLayout, DeckId, LayoutEvidence, SeatRecord } from '../types.ts';

/**
 * Shared 20 m-class JR East double-deck Green car frame (`サロE234/E235`, `サロE232/E233`).
 * Upper and lower decks carry 9 rows of 2+2 rotating seats (36 each); flat ends carry 18 seats
 * across 5 row numbers (90 seats total on E235-1000). Exact blank positions in the flat ends are
 * unverified, so every book marks `arrangement: 'inferred'` and `numbering: 'not-found'`.
 */
export const JR_EAST_GREEN_LENGTH = 20000;
export const JR_EAST_GREEN_WIDTH = 2900;

const LEFT_SPLIT = 4600;
const RIGHT_SPLIT = 15400;

const GREEN_COLUMNS: readonly SeatColumn[] = [
  { key: 'D', y: 130, width: 490 },
  { key: 'C', y: 620, width: 490 },
  { key: 'B', y: 1790, width: 490 },
  { key: 'A', y: 2280, width: 490 },
];

const DOOR_CENTRES = [3500, 16500] as const;

function deckRows(
  deck: DeckId,
  idPrefix: string,
  count: number,
  firstCentre: number,
  pitch: number,
  skip: readonly string[] = [],
): SeatRecord[] {
  return seatRows({
    columns: GREEN_COLUMNS,
    rows: sequence(1, count),
    idPrefix,
    firstCentre,
    pitch,
    seatLength: 620,
    numbered: false,
    deck,
    form: 'transverse-rotating',
    facing: 'variable',
    seatClass: 'green',
    priority: null,
    skip,
  });
}

function stairPair(deck: DeckId): AreaRecord[] {
  const top = deck === 'upper' ? 960 : 130;
  const bottom = deck === 'upper' ? 960 : 1790;
  return [
    area(
      `stairs-${deck}-left`,
      'stairs',
      { x: LEFT_SPLIT, y: top, length: 1050, width: 980 },
      { deck },
    ),
    area(
      `stairs-${deck}-right`,
      'stairs',
      { x: RIGHT_SPLIT - 1050, y: bottom, length: 1050, width: 980 },
      { deck },
    ),
  ];
}

export interface DoubleDeckGreenOptions {
  id: string;
  names: CarLayout['names'];
  doorWidthMm: number;
  /** `left-toilet`: toilet + washroom on the left end; `right-service`: attendant room on the right end. */
  endLayout: 'left-toilet' | 'right-service' | 'plain';
  publishedSeats: number | null;
  publishedSourceIds: readonly string[];
  sourceIds: readonly string[];
  evidence: LayoutEvidence;
}

export function buildJrEastGreenCar(opts: DoubleDeckGreenOptions): CarLayout {
  const leftSeats =
    opts.endLayout === 'left-toilet'
      ? deckRows('main', 'end-l-', 2, 1520, 820)
      : deckRows('main', 'end-l-', 3, 640, 850, ['1D', '1C']);
  const rightSeats =
    opts.endLayout === 'left-toilet'
      ? deckRows('main', 'end-r-', 3, 17660, 850, ['3D', '3C'])
      : deckRows('main', 'end-r-', 2, 17660, 840);

  const areas: AreaRecord[] = [...stairPair('upper'), ...stairPair('lower')];
  if (opts.endLayout === 'left-toilet') {
    areas.push(
      area('toilet', 'toilet', { x: 130, y: 130, length: 900, width: 980 }),
      area('washroom', 'washroom', { x: 130, y: 1790, length: 760, width: 980 }),
    );
  } else if (opts.endLayout === 'right-service') {
    areas.push(area('service-room', 'crew-room', { x: 18980, y: 130, length: 880, width: 980 }));
  }

  return {
    id: opts.id,
    names: opts.names,
    lengthMm: JR_EAST_GREEN_LENGTH,
    widthMm: JR_EAST_GREEN_WIDTH,
    leftEnd: SQUARE_END,
    rightEnd: SQUARE_END,
    decks: [
      { id: 'main', xStart: 0, xEnd: LEFT_SPLIT },
      { id: 'main', xStart: RIGHT_SPLIT, xEnd: JR_EAST_GREEN_LENGTH },
      { id: 'upper', xStart: LEFT_SPLIT, xEnd: RIGHT_SPLIT },
      { id: 'lower', xStart: LEFT_SPLIT, xEnd: RIGHT_SPLIT },
    ],
    doors: doorPairs(DOOR_CENTRES, opts.doorWidthMm),
    windows: null,
    seats: [
      ...leftSeats,
      ...deckRows('upper', 'u-', 9, 6120, 970),
      ...deckRows('lower', 'l-', 9, 6120, 970),
      ...rightSeats,
    ],
    areas,
    aisles: [
      aisle(150, LEFT_SPLIT, 1140, 620),
      aisle(RIGHT_SPLIT, JR_EAST_GREEN_LENGTH - 150, 1140, 620),
      aisle(LEFT_SPLIT + 1050, RIGHT_SPLIT - 1050, 1140, 620, 'upper'),
      aisle(LEFT_SPLIT + 1050, RIGHT_SPLIT - 1050, 1140, 620, 'lower'),
    ],
    capacity: {
      seats: opts.publishedSeats,
      total: opts.publishedSeats,
      sourceIds: opts.publishedSourceIds,
      difference: null,
      note:
        opts.publishedSeats === null
          ? text(
              '未查到该番台绿色车逐车公开定员，图上按 JR 东日本标准双层绿色车 90 席结构绘制。',
              '当該番台のグリーン車定員は未確認のため、JR東日本の標準的な90席構成で表現。',
              'Per-car published capacity for this subseries Green car was not found; drawn to the standard 90-seat JR East double-deck layout.',
            )
          : null,
    },
    evidence: opts.evidence,
    sourceIds: opts.sourceIds,
  };
}
