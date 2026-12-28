import type { Locale } from '@senkiro/contracts';
import type { PrintedFaceField, PrintedSampleId } from './ticket-museum-api.ts';

export interface SampleMessages {
  readonly nav: string;
  readonly heading: string;
  /** What the four tickets are and are not. */
  readonly notice: string;
  readonly choose: string;
  readonly names: Readonly<Record<PrintedSampleId, string>>;
  readonly loading: string;
  readonly failed: string;
  readonly exportPng: string;
  readonly exportSvg: string;
  readonly print: string;
  readonly fieldsCaption: string;
  readonly columnField: string;
  readonly columnValue: string;
  readonly notRecorded: string;
  readonly fields: Readonly<Record<PrintedFaceField, string>>;
  /** Readable form of values that are codes rather than ticket text. */
  readonly values: Readonly<Record<string, string>>;
}

export const SAMPLE_MESSAGES: Readonly<Record<Locale, SampleMessages>> = {
  'zh-CN': {
    nav: '版式样票',
    heading: '按实物重画的版式',
    notice:
      '字的大小、位置和行距按实物车票量过。日期、列车、席位、票号都是虚构的，地纹是 SENKIRO 自己画的，不能乘车。',
    choose: '选择票种',
    names: {
      'jr-long-distance': 'JR 长距离乘车券',
      'jr-loop': 'JR 环形乘车券（幹）',
      'jr-reserved-seat': 'JR 指定席券',
      'odakyu-express': '小田急特急券',
    },
    loading: '正在画票面…',
    failed: '票面没有画出来：',
    exportPng: '导出 PNG',
    exportSvg: '导出 SVG',
    print: '打印',
    fieldsCaption: '票面上的内容（虚构示例）',
    columnField: '栏目',
    columnValue: '印出的内容',
    notRecorded: '未记录',
    fields: {
      carrierLabel: '公司名',
      origin: '发站',
      destination: '到站',
      via: '经由',
      shinkansenSection: '含新干线区间（幹）',
      markRow: '标题下的方块和点',
      validFrom: '有效期起',
      validTo: '有效期止',
      stopover: '中途下车',
      travelDate: '乘车日',
      departureTime: '发车',
      arrivalTime: '到达',
      trainName: '列车',
      vehicleLabel: '车型',
      car: '车厢',
      seat: '席位',
      smokingRule: '吸烟',
      amountYen: '票价',
      discount: '折扣',
      salesChannel: '预约渠道',
      cardPurchase: '信用卡购票（C制）',
      issues: '发行信息',
    },
    values: {
      true: '是',
      false: '否',
      allowed: '可以中途下车',
      'void-in-zone': '在票面所示都区市内的车站下车，余程作废',
      void: '下车后余程作废',
      none: '无',
      student: '学生折扣',
      'non-smoking': '禁烟',
    },
  },
  ja: {
    nav: '様式見本',
    heading: '実物から描き起こした様式',
    notice:
      '文字の大きさ、位置、行間は実物の乗車券から測りました。日付、列車、座席、券番はすべて架空で、地紋は SENKIRO が描いたものです。乗車には使えません。',
    choose: '券種を選ぶ',
    names: {
      'jr-long-distance': 'JR 長距離乗車券',
      'jr-loop': 'JR 一周の乗車券（幹）',
      'jr-reserved-seat': 'JR 指定席券',
      'odakyu-express': '小田急 特急券',
    },
    loading: '券面を描いています…',
    failed: '券面を描けませんでした：',
    exportPng: 'PNG で保存',
    exportSvg: 'SVG で保存',
    print: '印刷',
    fieldsCaption: '券面の内容（架空の例）',
    columnField: '項目',
    columnValue: '印字',
    notRecorded: '未記録',
    fields: {
      carrierLabel: '会社名',
      origin: '発駅',
      destination: '着駅',
      via: '経由',
      shinkansenSection: '新幹線区間を含む（幹）',
      markRow: '券名の下の四角と点',
      validFrom: '有効期間の開始日',
      validTo: '有効期間の終了日',
      stopover: '途中下車',
      travelDate: '乗車日',
      departureTime: '発車',
      arrivalTime: '到着',
      trainName: '列車',
      vehicleLabel: '車両',
      car: '号車',
      seat: '座席',
      smokingRule: '喫煙',
      amountYen: '金額',
      discount: '割引',
      salesChannel: '予約サービス',
      cardPurchase: 'クレジットカード購入（C制）',
      issues: '発行',
    },
    values: {
      true: 'はい',
      false: 'いいえ',
      allowed: '途中下車できる',
      'void-in-zone': '券面表示の都区市内の駅で下車すると前途無効',
      void: '下車前途無効',
      none: 'なし',
      student: '学割',
      'non-smoking': '禁煙',
    },
  },
  en: {
    nav: 'Layout samples',
    heading: 'Layouts redrawn from real tickets',
    notice:
      'Type size, positions and line spacing were measured on real tickets. Dates, trains, seats and numbers are invented, and the background pattern is SENKIRO’s own. Not valid for travel.',
    choose: 'Choose a ticket',
    names: {
      'jr-long-distance': 'JR long-distance fare ticket',
      'jr-loop': 'JR loop fare ticket (幹)',
      'jr-reserved-seat': 'JR reserved seat ticket',
      'odakyu-express': 'Odakyu limited express ticket',
    },
    loading: 'Drawing the ticket…',
    failed: 'The ticket could not be drawn: ',
    exportPng: 'Export PNG',
    exportSvg: 'Export SVG',
    print: 'Print',
    fieldsCaption: 'What the ticket prints (invented example)',
    columnField: 'Field',
    columnValue: 'Printed',
    notRecorded: 'Not recorded',
    fields: {
      carrierLabel: 'Company',
      origin: 'From',
      destination: 'To',
      via: 'Route',
      shinkansenSection: 'Includes a Shinkansen section (幹)',
      markRow: 'Blocks and dots under the title',
      validFrom: 'Valid from',
      validTo: 'Valid to',
      stopover: 'Stopover',
      travelDate: 'Travel date',
      departureTime: 'Departure',
      arrivalTime: 'Arrival',
      trainName: 'Train',
      vehicleLabel: 'Train type',
      car: 'Car',
      seat: 'Seat',
      smokingRule: 'Smoking',
      amountYen: 'Fare',
      discount: 'Discount',
      salesChannel: 'Booking service',
      cardPurchase: 'Paid by credit card (C制)',
      issues: 'Issued',
    },
    values: {
      true: 'Yes',
      false: 'No',
      allowed: 'Allowed',
      'void-in-zone': 'Leaving at a station in the city zone shown ends the ticket',
      void: 'Leaving on the way ends the ticket',
      none: 'None',
      student: 'Student discount',
      'non-smoking': 'Non-smoking',
    },
  },
};
