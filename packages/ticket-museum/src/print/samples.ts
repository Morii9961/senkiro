import {
  COMMEMORATIVE_WATERMARK,
  type FaceFieldValue,
  type PrintedTicketEndpoint,
  type PrintedTicketFace,
  type PrintedTicketIssue,
} from '@senkiro/contracts';
import { MUSEUM_MARK } from '../guard.ts';

/**
 * P4-S12-B · Specimens for judging the layouts. Dates, trains, seats, offices and
 * numbers are invented; none of them comes from the reference photographs.
 */
export const SAMPLE_SOURCE_REF = 'sample:fictional';

const blank = { value: null, status: 'missing', sourceRef: null } as const;

function sample<T>(value: T): FaceFieldValue<T> {
  return { value, status: 'product-rule', sourceRef: SAMPLE_SOURCE_REF };
}

function place(name: string, more: Partial<PrintedTicketEndpoint> = {}): PrintedTicketEndpoint {
  return { name, roman: null, areaMark: null, lineHint: null, ...more };
}

function issue(
  issuedOn: string | null,
  more: Partial<PrintedTicketIssue> = {},
): PrintedTicketIssue {
  return {
    issuedOn,
    office: MUSEUM_MARK,
    machineCode: null,
    serial: '00000-00',
    controlCode: null,
    sideCode: null,
    ...more,
  };
}

const EMPTY = {
  carrierLabel: blank,
  origin: blank,
  destination: blank,
  via: blank,
  shinkansenSection: blank,
  markRow: blank,
  validFrom: blank,
  validTo: blank,
  validityDays: blank,
  stopover: blank,
  travelDate: blank,
  departureTime: blank,
  arrivalTime: blank,
  trainName: blank,
  vehicleLabel: blank,
  car: blank,
  seat: blank,
  smokingRule: blank,
  amountYen: blank,
  discount: blank,
  connectionYen: blank,
  rebooked: blank,
  product: blank,
  coverage: blank,
  remarks: blank,
  salesChannel: blank,
  cardPurchase: blank,
  issues: blank,
  nonValidWatermark: COMMEMORATIVE_WATERMARK,
  allowsBarcode: false,
} as const;

const TOKYO_WARDS = place('東京都区内', { areaMark: '区' });

export const PRINTED_SAMPLE_IDS = [
  'jr-long-distance',
  'jr-loop',
  'jr-reserved-seat',
  'odakyu-express',
  'jr-sleeper-express',
  'jr-pass',
  'hakone-pass',
  'shinano-fare',
  'tobu-vending',
] as const;
export type PrintedSampleId = (typeof PRINTED_SAMPLE_IDS)[number];

export const PRINTED_SAMPLES: Readonly<Record<PrintedSampleId, PrintedTicketFace>> = {
  'jr-long-distance': {
    ...EMPTY,
    kind: 'jr-fare',
    layoutId: 'jr-mars-85',
    origin: sample(TOKYO_WARDS),
    destination: sample(place('豊橋')),
    via: sample(['中央東', '川岸', '飯田線']),
    shinkansenSection: sample(false),
    validFrom: sample('2027-04-14'),
    validTo: sample('2027-04-17'),
    stopover: sample('void-in-zone'),
    amountYen: sample(5800),
    discount: sample('student'),
    cardPurchase: sample(true),
    issues: sample([issue('2027-04-01', { machineCode: '(0-キ)', controlCode: 'S000K00' })]),
  },
  'jr-loop': {
    ...EMPTY,
    kind: 'jr-fare',
    layoutId: 'jr-mars-85',
    origin: sample(TOKYO_WARDS),
    destination: sample(TOKYO_WARDS),
    via: sample(['中央東', '横浜線', '相模', '東海', '小田原', '新幹線', '新横浜']),
    shinkansenSection: sample(true),
    markRow: sample({ solid: 4, dots: 8 }),
    validFrom: sample('2027-10-02'),
    validTo: sample('2027-10-04'),
    stopover: sample('void-in-zone'),
    amountYen: sample(3080),
    discount: sample('student'),
    issues: sample([issue('2027-10-02', { machineCode: '(0-キ)', controlCode: '    K00' })]),
  },
  'jr-reserved-seat': {
    ...EMPTY,
    kind: 'jr-reserved-seat',
    layoutId: 'jr-mars-85',
    origin: sample(place('大阪')),
    destination: sample(place('加茂', { lineHint: '関' })),
    travelDate: sample('2027-10-20'),
    departureTime: sample('10:00'),
    arrivalTime: sample('11:15'),
    trainName: sample('Q大和路快速000号'),
    car: sample('1'),
    seat: sample('10A'),
    smokingRule: sample('non-smoking'),
    amountYen: sample(530),
    salesChannel: sample('e5489'),
    cardPurchase: sample(true),
    issues: sample([
      issue('2027-10-10', {
        office: '記念予約セ',
        machineCode: 'e000(0- )',
        controlCode: 'S000',
        sideCode: 'K00',
      }),
      issue('2027-10-20'),
    ]),
  },
  'odakyu-express': {
    ...EMPTY,
    kind: 'private-ltd-exp',
    layoutId: 'odakyu-ltd-exp',
    carrierLabel: sample('小田急電鉄'),
    origin: sample(place('箱根湯本', { roman: 'Hakone-Yumoto' })),
    destination: sample(place('新宿', { roman: 'Shinjuku' })),
    travelDate: sample('2027-10-20'),
    departureTime: sample('10:00'),
    arrivalTime: sample('11:25'),
    trainName: sample('はこね００号'),
    vehicleLabel: sample('GSE'),
    car: sample('1'),
    seat: sample('10'),
    amountYen: sample(1000),
    issues: sample([issue('2027-10-20', { serial: '000000000000000A00000', machineCode: '0000' })]),
  },
  'jr-sleeper-express': {
    ...EMPTY,
    kind: 'jr-ltd-exp-reserved',
    layoutId: 'jr-mars-85',
    origin: sample(place('東京')),
    destination: sample(place('倉敷')),
    travelDate: sample('2027-10-11'),
    departureTime: sample('21:00'),
    arrivalTime: sample('6:30'),
    trainName: sample('サンライズ出雲'),
    car: sample('1'),
    seat: sample('10'),
    smokingRule: sample('non-smoking'),
    amountYen: sample(3830),
    rebooked: sample(true),
    salesChannel: sample('e5489'),
    cardPurchase: sample(true),
    issues: sample([
      issue('2027-10-08', {
        office: '記念予約セ',
        machineCode: 'e000(0-キ)',
        controlCode: 'S000',
        sideCode: 'K00',
      }),
      issue('2027-10-10'),
    ]),
  },
  'jr-pass': {
    ...EMPTY,
    kind: 'jr-free-pass',
    layoutId: 'jr-mars-pass',
    product: sample({
      name: '北海道＆東日本パス（普通列車限定）',
      subtitle: '（普通列車乗車券）',
    }),
    coverage: sample(['北海道旅客鉄道会社全線', '東日本旅客鉄道会社全線']),
    validFrom: sample('2027-07-03'),
    validTo: sample('2027-07-09'),
    amountYen: sample(11780),
    remarks: sample([
      'ＪＲ北海道線、ＪＲ東日本線、青い森鉄道線、いわて銀河鉄道線、北越急行線の普通列車の普通車自由席とＢＲＴがご利用になれます。',
      'あわせてご案内券もご覧ください。',
    ]),
    cardPurchase: sample(true),
    issues: sample([
      issue('2027-07-03', { machineCode: '(0-キ)', controlCode: 'S000', sideCode: 'K00' }),
    ]),
  },
  'hakone-pass': {
    ...EMPTY,
    kind: 'private-free-pass',
    layoutId: 'odakyu-free-pass',
    product: sample({ name: '箱根フリーパス', subtitle: 'Hakone Freepass' }),
    coverage: sample([
      '小田急電鉄',
      '箱根登山電車',
      '箱根登山ケーブルカー',
      '箱根ロープウェイ',
      '箱根海賊船',
      '箱根登山バス',
      '小田急ハイウェイバス',
      '東海バス',
    ]),
    origin: sample(place('新宿', { roman: 'Shinjuku' })),
    validFrom: sample('2027-10-20'),
    validTo: sample('2027-10-21'),
    amountYen: sample(7100),
    issues: sample([issue('2027-10-20', { serial: '000000000000000A00000', machineCode: '0000' })]),
  },
  'shinano-fare': {
    ...EMPTY,
    kind: 'private-fare',
    layoutId: 'shinano-fare',
    carrierLabel: sample('しなの鉄道'),
    origin: sample(place('篠ノ井')),
    destination: sample(place('小諸')),
    via: sample(['しなの鉄道線']),
    validFrom: sample('2027-05-12'),
    validityDays: sample(1),
    stopover: sample('void'),
    amountYen: sample(980),
    issues: sample([issue('2027-05-12', { serial: '0000' })]),
  },
  'tobu-vending': {
    ...EMPTY,
    kind: 'private-fare',
    layoutId: 'tobu-vending',
    carrierLabel: sample('東武鉄道'),
    origin: sample(place('相老', { roman: 'Aioi' })),
    destination: sample(place('北千住', { roman: 'Kita-senju' })),
    validFrom: sample('2027-10-10'),
    validTo: sample('2027-10-10'),
    stopover: sample('void'),
    amountYen: sample(990),
    discount: sample('student'),
    issues: sample([issue('2027-10-10', { serial: '0000' })]),
  },
};
