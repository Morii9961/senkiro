import type { LocalizedNames } from '@senkiro/contracts';
import {
  aisle,
  area,
  cabEnd,
  capacity,
  doorPairs,
  mainDeck,
  mirrorCar,
  type SeatColumn,
  SQUARE_END,
  seatRows,
  sequence,
  text,
  windowPairs,
} from '../build.ts';
import type {
  AreaRecord,
  CapacityRecord,
  CarLayout,
  LayoutEvidence,
  SeatRecord,
} from '../types.ts';

/**
 * Shared floor plan of the three-door JR West suburban cars (223 and 225 series). The two series
 * publish the same rules: flip-over seats at 910 mm between the doors with the rows beside the
 * doors fixed, and fixed facing seats at the car ends.
 */

export const SUBURBAN_WIDTH = 2950;
const MIDDLE = 19500;
const DOOR = 1300;
const PITCH = 910;
const SEAT_LENGTH = 600;
/** Distance between door centres. Not published: chosen so that the published rows fit. */
const DOOR_SPACING = 6800;
/** First door centre, measured from a passenger end. */
const FIRST_DOOR = MIDDLE / 2 - DOOR_SPACING;

const FOUR_ABREAST: readonly SeatColumn[] = [
  { key: 'a', y: 130, width: 450 },
  { key: 'b', y: 580, width: 450 },
  { key: 'c', y: 1920, width: 450 },
  { key: 'd', y: 2370, width: 450 },
];
const THREE_ABREAST: readonly SeatColumn[] = [
  { key: 'a', y: 130, width: 450 },
  { key: 'c', y: 1920, width: 450 },
  { key: 'd', y: 2370, width: 450 },
];

export type EndUse = 'box' | 'wheelchair-space' | 'free-space' | 'accessible-toilet';

export interface SuburbanCarInput {
  id: string;
  names: LocalizedNames;
  abreast: 3 | 4;
  /** Rows between two doors. */
  rows: 5 | 6;
  /** Each car end: what is on the top and on the bottom side. `cab` for a driving end. */
  left: 'cab' | { top: EndUse; bottom: EndUse };
  right: 'cab' | { top: EndUse; bottom: EndUse };
  leadLengthMm: number;
  capacity: CapacityRecord;
  windows: LayoutEvidence['windows'];
  note: LocalizedNames;
  sourceIds: readonly string[];
}

const PLACE = {
  numbered: false,
  seatLength: SEAT_LENGTH,
  priority: null,
} as const;

/** Seats between two doors: fixed rows with their backs to the doors, flip-over rows between. */
function bay(id: string, centre: number, input: SuburbanCarInput): SeatRecord[] {
  const columns = input.abreast === 4 ? FOUR_ABREAST : THREE_ABREAST;
  const first = centre - ((input.rows - 1) * PITCH) / 2;
  const block = (rows: readonly number[], form: 'fixed' | 'flip', facing: 'left' | 'right') =>
    seatRows({
      ...PLACE,
      columns,
      rows,
      idPrefix: `${id}-`,
      firstCentre: first + ((rows[0] ?? 1) - 1) * PITCH,
      pitch: PITCH,
      form: form === 'fixed' ? 'transverse-fixed' : 'transverse-flip',
      facing: form === 'fixed' ? facing : 'variable',
    });
  return [
    ...block([1], 'fixed', 'right'),
    ...block(sequence(2, input.rows - 1), 'flip', 'right'),
    ...block([input.rows], 'fixed', 'left'),
  ];
}

/** Two pairs facing each other on one side of a car end. */
function boxSeats(id: string, side: 'top' | 'bottom', left: number): SeatRecord[] {
  const columns = side === 'top' ? FOUR_ABREAST.slice(0, 2) : FOUR_ABREAST.slice(2);
  const pair = (row: number, centre: number, facing: 'left' | 'right') =>
    seatRows({
      ...PLACE,
      columns,
      rows: [row],
      idPrefix: `${id}-`,
      firstCentre: left + centre,
      pitch: PITCH,
      form: 'transverse-fixed',
      facing,
    });
  return [...pair(1, 480, 'right'), ...pair(2, 1820, 'left')];
}

function endAreas(id: string, use: EndUse, side: 'top' | 'bottom', left: number): AreaRecord[] {
  if (use === 'box') {
    return [];
  }
  const width = use === 'accessible-toilet' ? 1500 : 1000;
  return [
    area(`${id}-${side}`, use, {
      x: left + 150,
      y: side === 'top' ? 130 : SUBURBAN_WIDTH - 130 - width,
      length: use === 'accessible-toilet' ? 2000 : 1500,
      width,
    }),
  ];
}

export function suburbanCar(input: SuburbanCarInput): CarLayout {
  const hasCab = input.left === 'cab' || input.right === 'cab';
  const length = hasCab ? input.leadLengthMm : MIDDLE;
  // Cab cars are drawn with the cab on the right, then turned round when it belongs on the left.
  const turned = input.left === 'cab';
  const leftUse = turned ? input.right : input.left;
  const rightUse = turned ? input.left : input.right;
  const doors = [FIRST_DOOR, FIRST_DOOR + DOOR_SPACING, FIRST_DOOR + DOOR_SPACING * 2];
  const bays = [FIRST_DOOR + DOOR_SPACING / 2, FIRST_DOOR + DOOR_SPACING * 1.5];
  const rightEndStart = length - (FIRST_DOOR - DOOR / 2);
  const ends = [
    { id: 'end-left', use: leftUse, left: 0 },
    { id: 'end-right', use: rightUse, left: rightEndStart },
  ];
  const layout: CarLayout = {
    id: input.id,
    names: input.names,
    lengthMm: length,
    widthMm: SUBURBAN_WIDTH,
    leftEnd: SQUARE_END,
    rightEnd: hasCab ? cabEnd(300, 2500) : SQUARE_END,
    decks: mainDeck(length),
    doors: doorPairs(doors, DOOR),
    windows:
      input.windows === 'photo'
        ? [...windowPairs(bays, 4500), ...windowPairs([1150, MIDDLE - 1150], 1300)]
        : null,
    seats: [
      ...ends.slice(0, 1).flatMap((end) => endSeats(end)),
      ...bays.flatMap((centre, index) => bay(`bay-${index + 1}`, centre, input)),
      ...ends.slice(1).flatMap((end) => endSeats(end)),
    ],
    areas: [
      ...ends.flatMap((end) =>
        end.use === 'cab'
          ? []
          : [
              ...endAreas(end.id, end.use.top, 'top', end.left),
              ...endAreas(end.id, end.use.bottom, 'bottom', end.left),
            ],
      ),
      ...(hasCab
        ? [area('cab', 'cab', { x: length - 1900, y: 100, length: 1840, width: 2750 })]
        : []),
    ],
    aisles: [aisle(150, length - (hasCab ? 2000 : 150), 1100, 750)],
    capacity: input.capacity,
    evidence: {
      arrangement: 'inferred',
      numbering: 'none',
      geometry: 'inferred',
      windows: input.windows,
      note: input.note,
    },
    sourceIds: input.sourceIds,
  };
  return turned ? mirrorCar(layout, input.id, input.names) : layout;
}

function endSeats(end: { id: string; use: 'cab' | { top: EndUse; bottom: EndUse }; left: number }) {
  const { use } = end;
  if (use === 'cab') {
    return [];
  }
  return (['top', 'bottom'] as const).flatMap((side) =>
    use[side] === 'box' ? boxSeats(`${end.id}-${side}`, side, end.left) : [],
  );
}

const BOTH_BOX = { top: 'box', bottom: 'box' } as const;
export const PLAIN_ENDS = { left: BOTH_BOX, right: BOTH_BOX } as const;
/** Toilet on side 2 of the end away from the cab, wheelchair space opposite. */
export const TOILET_END = {
  left: { top: 'wheelchair-space', bottom: 'accessible-toilet' },
  right: 'cab',
} as const;

export const POSITION_NOTE = text(
  '座席排法和席数按公开资料；门中心位置没有查到，按排距 910 mm 和车体长度推定。优先席在哪几席没有查到。',
  '座席の並びと席数は公開資料による。ドアの中心位置は確認できず、座席間隔910 mmと車体長から推定した。優先席の位置は未確認。',
  'Seat pattern and counts are published. Door centres were not found and are worked out from the 910 mm pitch and the body length. Which seats are priority seats was not found.',
);

export function withFoldingSeats(seats: number, total: number, sourceId: string): CapacityRecord {
  return capacity(seats, total, [sourceId], {
    note: text(
      '车门旁另有收起式补助席，公开的座席数没有计入，图上也没有画。',
      'ドア横に収納式の補助席があるが、公表の座席数に含まれず、図にも描いていない。',
      'Folding seats beside the doors are left out of the published count and of this plan.',
    ),
  });
}

export interface RecliningCarInput {
  id: string;
  names: LocalizedNames;
  lengthMm: number;
  pitch: number;
  /** Rows of four; row 1 is next to the cab. */
  fullRows: number;
  /** A last row with one pair only, beside a luggage rack. */
  hasHalfRow: boolean;
  /** One bench seat across from the toilet. */
  hasSideSeat: boolean;
  doorWidth: number;
  capacity: CapacityRecord;
  note: LocalizedNames;
  sourceIds: readonly string[];
}

/** 「Aシート」 car: rotating recliners, two doors a side, cab on the right. */
export function recliningCar(input: RecliningCarInput): CarLayout {
  const { lengthMm: length, pitch } = input;
  const doors = [FIRST_DOOR, FIRST_DOOR + DOOR_SPACING * 2];
  const rowCount = input.fullRows + (input.hasHalfRow ? 1 : 0);
  const middle = FIRST_DOOR + DOOR_SPACING;
  const first = middle - ((rowCount - 1) * pitch) / 2;
  const rows = sequence(rowCount, 1);
  return {
    id: input.id,
    names: input.names,
    lengthMm: length,
    widthMm: SUBURBAN_WIDTH,
    leftEnd: SQUARE_END,
    rightEnd: cabEnd(300, 2500),
    decks: mainDeck(length),
    doors: doorPairs(doors, input.doorWidth),
    windows: null,
    seats: [
      ...(input.hasSideSeat
        ? [
            {
              id: 'side-seat',
              x: 1750,
              y: 130,
              length: 480,
              width: 550,
              deck: 'main',
              form: 'longitudinal',
              facing: 'down',
              reversible: false,
              seatNo: null,
              seatClass: 'ordinary',
              priority: true,
              tags: [],
              note: null,
            } as const,
          ]
        : []),
      ...seatRows({
        columns: FOUR_ABREAST,
        rows,
        firstCentre: first,
        pitch,
        seatLength: 800,
        numbered: false,
        form: 'transverse-rotating',
        facing: 'variable',
        priority: false,
        skip: input.hasHalfRow ? [`${rowCount}a`, `${rowCount}b`] : [],
      }),
    ],
    areas: [
      area('wheelchair', 'wheelchair-space', {
        x: 150,
        y: 130,
        length: input.hasSideSeat ? 1500 : 1900,
        width: 1000,
      }),
      area('toilet', 'accessible-toilet', { x: 150, y: 1320, length: 1950, width: 1500 }),
      ...(input.hasHalfRow
        ? [area('luggage', 'luggage', { x: first - 400, y: 130, length: 800, width: 900 })]
        : []),
      area('cab', 'cab', { x: length - 1900, y: 100, length: 1840, width: 2750 }),
    ],
    aisles: [aisle(first - 500, first + (rowCount - 1) * pitch + 500, 1100, 750)],
    capacity: input.capacity,
    evidence: {
      arrangement: 'inferred',
      numbering: 'not-found',
      geometry: 'inferred',
      windows: 'not-found',
      note: input.note,
    },
    sourceIds: input.sourceIds,
  };
}
