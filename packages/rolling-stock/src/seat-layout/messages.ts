import type { Locale } from '@senkiro/contracts';
import type {
  AreaKind,
  DeckId,
  DesignationKind,
  EvidenceLevel,
  LayoutEvidence,
  NumberingStatus,
  SeatClass,
  SeatForm,
} from './types.ts';

/** All interface copy of the viewer. `{name}` marks a value filled in at render time. */
export interface SeatLayoutMessages {
  viewerLabel: string;
  formationLabel: string;
  trainLabel: string;
  /** `{carNo}` */
  carName: string;
  carUnit: string;
  missingShort: string;
  missingTitle: string;
  checkedLabel: string;
  /** Marks a car whose use depends on the train or the day. */
  variesMark: string;
  /** `{end}` */
  towards: string;
  layoutChoiceLabel: string;
  standardLayout: string;
  drawnSeats: string;
  publishedSeats: string;
  publishedTotal: string;
  bodySize: string;
  unknown: string;
  /** `{carNo}` */
  planLabel: string;
  keyboardHint: string;
  /** Shown while part of the plan is out of sight. */
  scrollHint: string;
  metres: string;
  decks: Record<DeckId, string>;
  forms: Record<SeatForm, string>;
  classes: Record<SeatClass, string>;
  areas: Record<AreaKind, string>;
  designations: Record<DesignationKind, string>;
  designationShort: Record<DesignationKind, string>;
  /** `{seatNo}` */
  seatNumbered: string;
  /** `{line}` and `{index}`: where an unnumbered seat is, counted on the drawing. */
  seatUnnumbered: string;
  facingEnd: string;
  facingAisle: string;
  facingVariable: string;
  priorityYes: string;
  priorityNo: string;
  priorityUnknown: string;
  wheelchairPriority: string;
  restrictedSale: string;
  seatDetailLabel: string;
  seatDetailEmpty: string;
  fieldSeat: string;
  fieldForm: string;
  fieldFacing: string;
  fieldClass: string;
  fieldStatus: string;
  legendLabel: string;
  legendDoor: string;
  legendWindow: string;
  legendWindowUnknown: string;
  facilitiesLabel: string;
  useLabel: string;
  useAlways: string;
  evidenceLabel: string;
  evidenceArrangement: string;
  evidenceNumbering: string;
  evidenceGeometry: string;
  evidenceWindows: string;
  evidenceLevels: Record<EvidenceLevel, string>;
  numberingLevels: Record<NumberingStatus, string>;
  geometryLevels: Record<LayoutEvidence['geometry'], string>;
  windowLevels: Record<LayoutEvidence['windows'], string>;
  notesLabel: string;
  sourcesLabel: string;
  /** `{date}` */
  retrieved: string;
  gapsLabel: string;
  /** Between the parts of a spoken description. */
  separator: string;
  /** `{name}` and `{detail}` */
  withNote: string;
  withCondition: string;
}

const zh: SeatLayoutMessages = {
  viewerLabel: '席位布局',
  formationLabel: '编组',
  trainLabel: '选择车厢',
  carName: '{carNo} 号车',
  carUnit: '号车',
  missingShort: '缺',
  missingTitle: '这节车没有画',
  checkedLabel: '查过的地方',
  variesMark: '※',
  towards: '{end}方向',
  layoutChoiceLabel: '同一号车的不同布局',
  standardLayout: '基本布局',
  drawnSeats: '座席',
  publishedSeats: '定员表座席',
  publishedTotal: '定员',
  bodySize: '车长 × 车宽',
  unknown: '未详',
  planLabel: '{carNo} 号车座席图',
  keyboardHint: '点选座席查看说明。键盘用方向键移动，回车选择。',
  scrollHint: '这节车没有显示完，左右滑动或拖动图下的滚动条看其余部分。',
  metres: 'm',
  decks: { main: '平层', upper: '上层', lower: '下层' },
  forms: {
    longitudinal: '纵向长座席',
    'transverse-fixed': '固定横向座席',
    'transverse-flip': '翻背式座席',
    'transverse-rotating': '回转式座席',
  },
  classes: { ordinary: '普通席', green: '绿色席', premium: '高级席' },
  areas: {
    cab: '驾驶室',
    'crew-room': '乘务室',
    toilet: '洗手间',
    'accessible-toilet': '无障碍洗手间',
    'women-toilet': '女洗手间',
    urinal: '小便间',
    washroom: '洗面台',
    'wheelchair-space': '轮椅空间',
    'free-space': '自由空间',
    'multipurpose-room': '多目的室',
    luggage: '行李处',
    service: '服务设备',
    cafe: '咖啡台',
    bench: '休息凳',
    booth: '隔间',
    stairs: '楼梯',
    unidentified: '用途未详',
  },
  designations: {
    green: '绿色车厢',
    premium: '高级车厢',
    reserved: '指定席',
    'non-reserved': '自由席',
    'women-only': '女性专用车',
    business: '商务车厢',
    'mild-cooling': '弱冷房车',
  },
  designationShort: {
    green: '绿',
    premium: '高级',
    reserved: '指定',
    'non-reserved': '自由',
    'women-only': '女性',
    business: '商务',
    'mild-cooling': '弱冷',
  },
  seatNumbered: '{seatNo} 席',
  seatUnnumbered: '无席号（图上第 {line} 列，左起第 {index} 席）',
  facingEnd: '朝{end}',
  facingAisle: '背靠侧墙，面向过道',
  facingVariable: '朝向可变',
  priorityYes: '优先席',
  priorityNo: '非优先席',
  priorityUnknown: '是否优先席未详',
  wheelchairPriority: '轮椅乘客优先发售',
  restrictedSale: '部分列车不发售',
  seatDetailLabel: '所选座席',
  seatDetailEmpty: '还没有选座席',
  fieldSeat: '席号',
  fieldForm: '形式',
  fieldFacing: '朝向',
  fieldClass: '等级',
  fieldStatus: '状态',
  legendLabel: '图例',
  legendDoor: '车门',
  legendWindow: '车窗',
  legendWindowUnknown: '车窗位置未详',
  facilitiesLabel: '车内设备',
  useLabel: '车厢用途',
  useAlways: '固定',
  evidenceLabel: '核实程度',
  evidenceArrangement: '座席排列',
  evidenceNumbering: '席号',
  evidenceGeometry: '毫米位置',
  evidenceWindows: '车窗',
  evidenceLevels: { 'official-diagram': '官方图核实', inferred: '按照片和资料推定' },
  numberingLevels: { official: '官方席号', none: '本车没有席号', 'not-found': '席号未查到' },
  geometryLevels: { 'scaled-from-diagram': '按官方图换算', inferred: '按公开尺寸推定' },
  windowLevels: { 'official-diagram': '官方图', photo: '照片', 'not-found': '未查到' },
  notesLabel: '注记',
  sourcesLabel: '出处',
  retrieved: '{date} 查阅',
  gapsLabel: '没有画的部分',
  separator: '，',
  withNote: '{name}：{detail}',
  withCondition: '{name}（{detail}）',
};

const ja: SeatLayoutMessages = {
  viewerLabel: '座席配置',
  formationLabel: '編成',
  trainLabel: '号車を選ぶ',
  carName: '{carNo}号車',
  carUnit: '号車',
  missingShort: '欠',
  missingTitle: 'この車両は図がありません',
  checkedLabel: '調べた資料',
  variesMark: '※',
  towards: '{end}方面',
  layoutChoiceLabel: '同じ号車の別配置',
  standardLayout: '基本の配置',
  drawnSeats: '座席',
  publishedSeats: '定員表の座席',
  publishedTotal: '定員',
  bodySize: '車長 × 車幅',
  unknown: '未詳',
  planLabel: '{carNo}号車の座席図',
  keyboardHint: '座席を選ぶと説明が出ます。キーボードは矢印キーで移動、Enterで選択。',
  scrollHint: '車両の一部だけを表示しています。左右にスクロールすると残りが見えます。',
  metres: 'm',
  decks: { main: '平屋部', upper: '2階', lower: '1階' },
  forms: {
    longitudinal: 'ロングシート',
    'transverse-fixed': '固定クロスシート',
    'transverse-flip': '転換クロスシート',
    'transverse-rotating': '回転シート',
  },
  classes: { ordinary: '普通席', green: 'グリーン席', premium: 'プレミアム席' },
  areas: {
    cab: '運転室',
    'crew-room': '乗務員室',
    toilet: 'トイレ',
    'accessible-toilet': 'バリアフリートイレ',
    'women-toilet': '女性用トイレ',
    urinal: '男性用小便所',
    washroom: '洗面所',
    'wheelchair-space': '車いすスペース',
    'free-space': 'フリースペース',
    'multipurpose-room': '多目的室',
    luggage: '荷物置場',
    service: 'サービス機器',
    cafe: 'カフェスポット',
    bench: 'ベンチ',
    booth: 'ブース',
    stairs: '階段',
    unidentified: '用途未詳',
  },
  designations: {
    green: 'グリーン車',
    premium: 'プレミアム車両',
    reserved: '指定席',
    'non-reserved': '自由席',
    'women-only': '女性専用車',
    business: 'ビジネス車両',
    'mild-cooling': '弱冷房車',
  },
  designationShort: {
    green: 'グリーン',
    premium: 'プレミアム',
    reserved: '指定',
    'non-reserved': '自由',
    'women-only': '女性',
    business: 'ビジネス',
    'mild-cooling': '弱冷',
  },
  seatNumbered: '{seatNo}席',
  seatUnnumbered: '席番なし（図の{line}列目、左から{index}席目）',
  facingEnd: '{end}向き',
  facingAisle: '側壁を背に通路向き',
  facingVariable: '向きを変えられる',
  priorityYes: '優先席',
  priorityNo: '優先席ではない',
  priorityUnknown: '優先席かどうか未詳',
  wheelchairPriority: '車いす利用者に優先発売',
  restrictedSale: '一部列車で発売なし',
  seatDetailLabel: '選んだ座席',
  seatDetailEmpty: '座席は選ばれていません',
  fieldSeat: '席番',
  fieldForm: '形式',
  fieldFacing: '向き',
  fieldClass: '等級',
  fieldStatus: '状態',
  legendLabel: '凡例',
  legendDoor: 'ドア',
  legendWindow: '窓',
  legendWindowUnknown: '窓の位置は未詳',
  facilitiesLabel: '車内設備',
  useLabel: '号車の用途',
  useAlways: '常時',
  evidenceLabel: '確認の程度',
  evidenceArrangement: '座席の並び',
  evidenceNumbering: '席番',
  evidenceGeometry: '寸法位置',
  evidenceWindows: '窓',
  evidenceLevels: { 'official-diagram': '公式図で確認', inferred: '写真と資料から推定' },
  numberingLevels: { official: '公式の席番', none: '席番のない車両', 'not-found': '席番は未確認' },
  geometryLevels: { 'scaled-from-diagram': '公式図から換算', inferred: '公表寸法から推定' },
  windowLevels: { 'official-diagram': '公式図', photo: '写真', 'not-found': '未確認' },
  notesLabel: '注記',
  sourcesLabel: '出典',
  retrieved: '{date} 閲覧',
  gapsLabel: '図にしていないもの',
  separator: '、',
  withNote: '{name}：{detail}',
  withCondition: '{name}（{detail}）',
};

const en: SeatLayoutMessages = {
  viewerLabel: 'Seat layout',
  formationLabel: 'Formation',
  trainLabel: 'Choose a car',
  carName: 'Car {carNo}',
  carUnit: 'car',
  missingShort: 'None',
  missingTitle: 'This car is not drawn',
  checkedLabel: 'Where we looked',
  variesMark: '※',
  towards: 'To {end}',
  layoutChoiceLabel: 'Versions of this car',
  standardLayout: 'Standard',
  drawnSeats: 'Seats',
  publishedSeats: 'Published seats',
  publishedTotal: 'Capacity',
  bodySize: 'Length × width',
  unknown: 'Unknown',
  planLabel: 'Seat plan of car {carNo}',
  keyboardHint: 'Select a seat for details. With a keyboard, use the arrow keys, then Enter.',
  scrollHint: 'Only part of the car is shown. Scroll sideways to see the rest.',
  metres: 'm',
  decks: { main: 'Single level', upper: 'Upper deck', lower: 'Lower deck' },
  forms: {
    longitudinal: 'Bench along the side',
    'transverse-fixed': 'Fixed row seat',
    'transverse-flip': 'Flip-back row seat',
    'transverse-rotating': 'Rotating row seat',
  },
  classes: { ordinary: 'Ordinary', green: 'Green (first class)', premium: 'Premium' },
  areas: {
    cab: 'Cab',
    'crew-room': 'Crew room',
    toilet: 'Toilet',
    'accessible-toilet': 'Accessible toilet',
    'women-toilet': "Women's toilet",
    urinal: 'Urinal',
    washroom: 'Washbasin',
    'wheelchair-space': 'Wheelchair space',
    'free-space': 'Free space',
    'multipurpose-room': 'Multipurpose room',
    luggage: 'Luggage',
    service: 'Service equipment',
    cafe: 'Café counter',
    bench: 'Bench',
    booth: 'Booth',
    stairs: 'Stairs',
    unidentified: 'Purpose unknown',
  },
  designations: {
    green: 'Green Car',
    premium: 'Premium car',
    reserved: 'Reserved',
    'non-reserved': 'Non-reserved',
    'women-only': 'Women only',
    business: 'Business car',
    'mild-cooling': 'Mild air-conditioning',
  },
  designationShort: {
    green: 'Green',
    premium: 'Prem.',
    reserved: 'Res.',
    'non-reserved': 'Non-res.',
    'women-only': 'Women',
    business: 'Business',
    'mild-cooling': 'Mild',
  },
  seatNumbered: 'Seat {seatNo}',
  seatUnnumbered: 'No seat number (line {line} on the plan, seat {index} from the left)',
  facingEnd: 'Faces {end}',
  facingAisle: 'Back to the side wall, facing the aisle',
  facingVariable: 'Direction can be changed',
  priorityYes: 'Priority seat',
  priorityNo: 'Not a priority seat',
  priorityUnknown: 'Priority status unknown',
  wheelchairPriority: 'Offered first to wheelchair users',
  restrictedSale: 'Not sold on some trains',
  seatDetailLabel: 'Selected seat',
  seatDetailEmpty: 'No seat selected',
  fieldSeat: 'Seat',
  fieldForm: 'Type',
  fieldFacing: 'Facing',
  fieldClass: 'Class',
  fieldStatus: 'Status',
  legendLabel: 'Key',
  legendDoor: 'Door',
  legendWindow: 'Window',
  legendWindowUnknown: 'Window positions unknown',
  facilitiesLabel: 'Facilities',
  useLabel: 'How the car is used',
  useAlways: 'Always',
  evidenceLabel: 'How sure we are',
  evidenceArrangement: 'Seat arrangement',
  evidenceNumbering: 'Seat numbers',
  evidenceGeometry: 'Positions',
  evidenceWindows: 'Windows',
  evidenceLevels: {
    'official-diagram': 'Checked against official map',
    inferred: 'Worked out from photos and data',
  },
  numberingLevels: {
    official: 'Official numbers',
    none: 'No seat numbers in this car',
    'not-found': 'Numbers not found',
  },
  geometryLevels: {
    'scaled-from-diagram': 'Scaled from official map',
    inferred: 'Worked out from published sizes',
  },
  windowLevels: { 'official-diagram': 'Official map', photo: 'Photo', 'not-found': 'Not found' },
  notesLabel: 'Notes',
  sourcesLabel: 'Sources',
  retrieved: 'Read {date}',
  gapsLabel: 'Not drawn',
  separator: ', ',
  withNote: '{name}: {detail}',
  withCondition: '{name} ({detail})',
};

/** Ready-made copy. The viewer never reads it by itself: pass one, or your own, as `messages`. */
export const SEAT_LAYOUT_MESSAGES: Readonly<Record<Locale, SeatLayoutMessages>> = {
  'zh-CN': zh,
  ja,
  en,
};

export function fill(template: string, values: Readonly<Record<string, string | number>>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => String(values[key] ?? match));
}
