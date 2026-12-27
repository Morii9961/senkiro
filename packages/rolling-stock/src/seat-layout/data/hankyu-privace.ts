import {
  aisle,
  area,
  capacity,
  doorPairs,
  mainDeck,
  type SeatColumn,
  SQUARE_END,
  seatRows,
  sequence,
  tagSeats,
  text,
  windowPairs,
} from '../build.ts';
import type { CarLayout } from '../types.ts';

/**
 * Shared PRiVACE (2350 form, 40 seats, capacity 41) layout used as car 4 in both Hankyu 2300
 * series and PRiVACE-equipped 9300 series sets (e.g. 9304F car `C#2359`).
 */
export const HANKYU_PRIVACE_WIDTH = 2780;
export const HANKYU_PRIVACE_LENGTH = 18380;

const LEFT_SINGLE: readonly SeatColumn[] = [{ key: 'A', y: 130, width: 560 }];
const LEFT_PAIR: readonly SeatColumn[] = [
  { key: 'B', y: 1650, width: 500 },
  { key: 'C', y: 2150, width: 500 },
];
const RIGHT_PAIR: readonly SeatColumn[] = [
  { key: 'C', y: 130, width: 500 },
  { key: 'B', y: 630, width: 500 },
];
const RIGHT_SINGLE: readonly SeatColumn[] = [{ key: 'A', y: 2090, width: 560 }];

const PITCH = 1000;
const SEAT_LENGTH = 860;

export function createHankyuPrivaceLayout(
  id: string,
  names: CarLayout['names'],
  sourceIds: readonly string[],
): CarLayout {
  const leftFirst = 1400; // rows 1..7 on Osaka-Umeda side (last centre = 7400)
  const rightFirst = 10980; // rows 8..14 on Kyoto-Kawaramachi side (last centre = 16980)

  const restrictedNote = text(
    '官方说明该席位于隔板或车端附近，随行驶方向部分设施（如杯架等）可能有所不同。',
    '公式案内で仕切り・車端付近のため進行方向により一部設備（ドリンクホルダー等）が異なるとされる席。',
    'Official guidance notes some amenities (such as drink holders) differ near partitions/ends depending on travel direction.',
  );

  const wheelchairSeatNote = text(
    '官方座席表指定 9A 为轮椅及婴儿车乘客优先席，紧邻车内轮椅空间。',
    '公式座席表で車いす・ベビーカー利用者の優先席に指定されている9A席（車いすスペース隣接）。',
    'Official seat map designates 9A as the priority seat for wheelchair and stroller users, beside the wheelchair space.',
  );

  const rawSeats = [
    ...seatRows({
      columns: LEFT_SINGLE,
      rows: sequence(1, 6),
      firstCentre: leftFirst,
      pitch: PITCH,
      seatLength: SEAT_LENGTH,
      numbered: true,
      form: 'transverse-rotating',
      facing: 'variable',
      seatClass: 'premium',
      priority: null,
    }),
    ...seatRows({
      columns: LEFT_PAIR,
      rows: sequence(1, 7),
      firstCentre: leftFirst,
      pitch: PITCH,
      seatLength: SEAT_LENGTH,
      numbered: true,
      form: 'transverse-rotating',
      facing: 'variable',
      seatClass: 'premium',
      priority: null,
    }),
    ...seatRows({
      columns: RIGHT_PAIR,
      rows: sequence(8, 14),
      firstCentre: rightFirst,
      pitch: PITCH,
      seatLength: SEAT_LENGTH,
      numbered: true,
      form: 'transverse-rotating',
      facing: 'variable',
      seatClass: 'premium',
      priority: null,
    }),
    ...seatRows({
      columns: RIGHT_SINGLE,
      rows: sequence(9, 14),
      firstCentre: rightFirst + PITCH,
      pitch: PITCH,
      seatLength: SEAT_LENGTH,
      numbered: true,
      form: 'transverse-rotating',
      facing: 'variable',
      seatClass: 'premium',
      priority: null,
    }),
  ];

  const amenitySeatNos = new Set([
    '1A',
    '1B',
    '1C',
    '6A',
    '7B',
    '7C',
    '8B',
    '8C',
    '14A',
    '14B',
    '14C',
  ]);
  const withWheelchair = tagSeats(rawSeats, ['9A'], 'wheelchair-priority', wheelchairSeatNote);
  const seats = withWheelchair.map((item) =>
    item.seatNo && amenitySeatNos.has(item.seatNo) ? { ...item, note: restrictedNote } : item,
  );

  return {
    id,
    names,
    lengthMm: HANKYU_PRIVACE_LENGTH,
    widthMm: HANKYU_PRIVACE_WIDTH,
    leftEnd: SQUARE_END,
    rightEnd: SQUARE_END,
    decks: mainDeck(HANKYU_PRIVACE_LENGTH),
    doors: doorPairs([HANKYU_PRIVACE_LENGTH / 2], 1300),
    windows: [
      ...windowPairs(
        sequence(0, 6).map((i) => leftFirst + i * PITCH),
        620,
      ),
      ...windowPairs(
        sequence(0, 6).map((i) => rightFirst + i * PITCH),
        620,
      ),
    ],
    seats,
    areas: [
      area(
        'luggage-center',
        'luggage',
        { x: leftFirst + 6 * PITCH - 450, y: 130, length: 900, width: 760 },
        {
          note: text(
            '位于大阪梅田侧客室 6A 旁（紧邻中央门厅），供大型行李共用。',
            '大阪梅田方客室6A横（中央デッキ隣接）の共用荷物コーナー。',
            'Shared luggage corner beside 6A on the Osaka-Umeda side next to the central vestibule.',
          ),
        },
      ),
      area(
        'wheelchair-space',
        'wheelchair-space',
        { x: rightFirst - 450, y: 1850, length: 900, width: 800 },
        {
          note: text(
            '位于京都河原町侧客室 9A 旁（紧邻中央门厅），对应 8A 空位。',
            '京都河原町方客室9A横（中央デッキ隣接）、8A位置にあたる車いすスペース。',
            'Wheelchair space beside 9A on the Kyoto-Kawaramachi side (at the omitted 8A position).',
          ),
        },
      ),
    ],
    aisles: [aisle(150, HANKYU_PRIVACE_LENGTH - 150, 1180, 420)],
    capacity: capacity(40, 41, sourceIds),
    evidence: {
      arrangement: 'official-diagram',
      numbering: 'official',
      geometry: 'inferred',
      windows: 'photo',
      note: text(
        '座席排列、40 席编号（大阪侧 1A–6A / 1B–7C，京都侧 8B–14C / 9A–14A，左右交错）、共用行李处与 9A 轮椅优先席取自阪急 PRiVACE 官方案内与座席表。位于隔板或车端附近、无饮品架等差异的席位均在点选后的说明中注明（正常发售）。车窗按实拍逐排配置，毫米位置按车体长 18.38 m 与 1.0 m 排距推定。',
        '座席配置・40席の席番（大阪方1A–6A・1B–7C、京都方8B–14C・9A–14Aで左右入替）・共用荷物コーナー・9A車いす優先席は阪急PRiVACE公式案内の座席表による。仕切り・車端付近で設備差のある席は選択時の注記に記載（通常発売）。窓は実写の列ごと小窓、寸法は車体長18.38 mと1.0 m間隔から推定。',
        'Arrangement, 40 official seat numbers (1A–6A / 1B–7C on the Osaka side, swapping sides to 8B–14C / 9A–14A on the Kyoto side), shared luggage corner and 9A wheelchair-priority seat follow the official Hankyu PRiVACE seat guide. End/partition seats with differing amenities (sold normally) are noted on selection. One window per row follows photos; millimetre positions are inferred from the 18.38 m body and 1.0 m pitch.',
      ),
    },
    sourceIds,
  };
}
