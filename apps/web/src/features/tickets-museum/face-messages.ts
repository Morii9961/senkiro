import type { Locale } from '@senkiro/contracts';
import type {
  EndpointZoneStatus,
  FaceFieldKey,
  FaceFieldStatus,
  MuseumFareProductKind,
} from './ticket-museum-api.ts';

export type CollectBaseChoice = 'legacy' | 'jr-fare' | 'private-fare';
export type CollectAddOnChoice = 'none' | 'jr-ltd-exp-unreserved' | 'jr-ltd-exp-reserved';

export interface FaceMessages {
  readonly kindHeading: string;
  readonly kindLead: string;
  readonly baseLabel: string;
  readonly addOnLabel: string;
  readonly baseChoices: Readonly<Record<CollectBaseChoice, string>>;
  readonly addOnChoices: Readonly<Record<CollectAddOnChoice, string>>;
  readonly addOnPrivateNote: string;
  readonly addOnRelation: string;
  readonly reservedInputsHeading: string;
  readonly departureLabel: string;
  readonly arrivalLabel: string;
  readonly carLabel: string;
  readonly seatLabel: string;
  readonly timePlaceholder: string;
  readonly carPlaceholder: string;
  readonly seatPlaceholder: string;
  readonly kindNames: Readonly<Record<MuseumFareProductKind, string>>;
  readonly partHeading: (part: number, total: number, name: string) => string;
  readonly fieldsCaption: string;
  readonly columnField: string;
  readonly columnValue: string;
  readonly columnStatus: string;
  readonly emptyValue: string;
  readonly fieldNames: Readonly<Record<FaceFieldKey, string>>;
  readonly statusNames: Readonly<Record<FaceFieldStatus, string>>;
  readonly zoneHeading: string;
  readonly zoneOrigin: string;
  readonly zoneDestination: string;
  readonly zoneStatus: Readonly<Record<EndpointZoneStatus, string>>;
  readonly actualStationsHeading: string;
  readonly actualStationsDetached: string;
  readonly actualStationNameUnavailable: string;
  readonly actualStationIdsShow: string;
  readonly actualStationIdsHide: string;
  readonly faceStoreMissing: string;
  readonly legacyFaceNote: string;
  readonly fixedFaceNote: string;
  readonly siblingParts: string;
  readonly kindLabel: string;
  readonly evidenceLabel: string;
}

export const FACE_MESSAGES: Readonly<Record<Locale, FaceMessages>> = {
  'zh-CN': {
    kindHeading: '票种',
    kindLead: '票种由你明确选择，不按站名、线路或纸色推断。旧版样式不记录票种。',
    baseLabel: '基础券',
    addOnLabel: '附加券（同一程另购）',
    baseChoices: {
      legacy: '旧版纪念样式（不记录票种）',
      'jr-fare': 'JR 普通乘车券',
      'private-fare': '私铁普通券',
    },
    addOnChoices: {
      none: '无附加券',
      'jr-ltd-exp-unreserved': 'JR 自由席特急券',
      'jr-ltd-exp-reserved': 'JR 指定席特急券',
    },
    addOnPrivateNote:
      '私铁附加券（阪急 PRiVACE、京阪 Premium Car／Liner、近铁特急及ひのとり特别车辆券）只有条文或未授权图式，本版不生成票面。',
    addOnRelation: '特急券只付特急费用，须与基础乘车券同时持有；两联分开印制、分开保存。',
    reservedInputsHeading: '指定席内容（按实际乘车填写，留空即不印）',
    departureLabel: '发车时刻',
    arrivalLabel: '到达时刻',
    carLabel: '车厢',
    seatLabel: '座位',
    timePlaceholder: '例如 08:51',
    carPlaceholder: '例如 11',
    seatPlaceholder: '例如 3A',
    kindNames: {
      'jr-fare': 'JR 普通乘车券',
      'jr-ltd-exp-unreserved': 'JR 自由席特急券',
      'jr-ltd-exp-reserved': 'JR 指定席特急券',
      'private-fare': '私铁普通券',
    },
    partHeading: (part, total, name) => `第 ${part}/${total} 联 · ${name}`,
    fieldsCaption: '票面字段与依据',
    columnField: '字段',
    columnValue: '票面内容',
    columnStatus: '依据',
    emptyValue: '留空',
    fieldNames: {
      issuer: '发行方',
      productTitle: '券种标题',
      route: '区间',
      travelDate: '乘车日',
      departureTime: '发车时刻',
      arrivalTime: '到达时刻',
      trainName: '列车名号',
      car: '车厢',
      seat: '座位',
      amount: '金额',
      conditions: '使用条件',
    },
    statusNames: {
      'ride-confirmed': '实乘确认',
      'quote-verified': '核实报价',
      'product-rule': '票种规则',
      missing: '缺值',
    },
    zoneHeading: '票面站名',
    zoneOrigin: '起点',
    zoneDestination: '终点',
    zoneStatus: {
      applied: '印区域名（普通乘车券，中心站营业公里 > 200 km，有来源）',
      'not-in-zone': '印实站名（不属于已核实的特定都区市内）',
      'same-zone': '印实站名（两端同在一个区域）',
      'not-fare-ticket': '印实站名（特急券或私铁券不印区域名）',
      'insufficient-evidence': '印实站名（营业公里、出入区或来源不足）',
    },
    actualStationsHeading: '实乘站',
    actualStationsDetached: '原乘车记录已不存在，实乘站 ID 无法回查；票面快照照旧保留。',
    actualStationNameUnavailable: '无可读站名（可展开下方核对原站 ID）',
    actualStationIdsShow: '展开核对原站 ID',
    actualStationIdsHide: '收起原站 ID',
    faceStoreMissing:
      '当前页面未接入票种存储（共享契约尚无票种字段），保存后重开将按旧版样式显示。',
    legacyFaceNote: '未记录票种（旧版 v1 或票种记录缺失），按保存时的版式显示。',
    fixedFaceNote: '票种规定印出的字段；版式（纸色、地纹、排列）见下方，可预览其他公司的版式。',
    siblingParts: '同程分联',
    kindLabel: '票种',
    evidenceLabel: '版式依据',
  },
  ja: {
    kindHeading: '券種',
    kindLead:
      '券種は利用者が明示的に選びます。駅名・路線・紙色からは推定しません。旧様式は券種を記録しません。',
    baseLabel: '基本券',
    addOnLabel: '付加券（同じ乗車で別途購入）',
    baseChoices: {
      legacy: '旧記念様式（券種なし）',
      'jr-fare': 'JR 乗車券',
      'private-fare': '私鉄普通券',
    },
    addOnChoices: {
      none: '付加券なし',
      'jr-ltd-exp-unreserved': 'JR 自由席特急券',
      'jr-ltd-exp-reserved': 'JR 指定席特急券',
    },
    addOnPrivateNote:
      '私鉄の付加券（阪急 PRiVACE、京阪プレミアムカー／ライナー、近鉄特急・ひのとり特別車両券）は規則文または未許諾の図式のみのため、券面は作成しません。',
    addOnRelation: '特急券は特急料金のみで、乗車券と併せて使います。2 枚は別々に印字・保存します。',
    reservedInputsHeading: '指定内容（実際の乗車に合わせて入力。空欄は印字しません）',
    departureLabel: '発時刻',
    arrivalLabel: '着時刻',
    carLabel: '号車',
    seatLabel: '座席',
    timePlaceholder: '例 08:51',
    carPlaceholder: '例 11',
    seatPlaceholder: '例 3A',
    kindNames: {
      'jr-fare': 'JR 乗車券',
      'jr-ltd-exp-unreserved': 'JR 自由席特急券',
      'jr-ltd-exp-reserved': 'JR 指定席特急券',
      'private-fare': '私鉄普通券',
    },
    partHeading: (part, total, name) => `${part}/${total} 枚目 · ${name}`,
    fieldsCaption: '券面項目と根拠',
    columnField: '項目',
    columnValue: '券面',
    columnStatus: '根拠',
    emptyValue: '空欄',
    fieldNames: {
      issuer: '発行者',
      productTitle: '券種名',
      route: '区間',
      travelDate: '乗車日',
      departureTime: '発時刻',
      arrivalTime: '着時刻',
      trainName: '列車名',
      car: '号車',
      seat: '座席',
      amount: '金額',
      conditions: '使用条件',
    },
    statusNames: {
      'ride-confirmed': '実乗確認',
      'quote-verified': '確認済み運賃',
      'product-rule': '券種の規定',
      missing: '未確認',
    },
    zoneHeading: '券面の駅名',
    zoneOrigin: '発',
    zoneDestination: '着',
    zoneStatus: {
      applied: '区域名を印字（乗車券・中心駅から 200 km 超・出典あり）',
      'not-in-zone': '実駅名（確認済み特定都区市内に含まれない）',
      'same-zone': '実駅名（両端が同じ区域内）',
      'not-fare-ticket': '実駅名（特急券・私鉄券は区域名を使わない）',
      'insufficient-evidence': '実駅名（営業キロ・出入り・出典が不足）',
    },
    actualStationsHeading: '実乗駅',
    actualStationsDetached:
      '元の乗車記録がないため実乗駅 ID を照会できません。券面スナップショットは保持します。',
    actualStationNameUnavailable: '駅名を表示できません（下の元の駅 ID を開いて確認できます）',
    actualStationIdsShow: '元の駅 ID を開いて確認',
    actualStationIdsHide: '元の駅 ID を閉じる',
    faceStoreMissing:
      'この画面には券種の保存先が接続されていません（共有契約に券種項目なし）。保存後に開き直すと旧様式で表示されます。',
    legacyFaceNote:
      '券種が記録されていないきっぷです（旧 v1 または券種記録なし）。保存時の様式で表示します。',
    fixedFaceNote:
      '券種で印字項目が決まります。様式（紙色・地紋・配置）は下で他社の様式もプレビューできます。',
    siblingParts: '同じ乗車の券',
    kindLabel: '券種',
    evidenceLabel: '様式の根拠',
  },
  en: {
    kindHeading: 'Ticket type',
    kindLead:
      'You choose the ticket type. It is never guessed from station names, lines or paper colour. The legacy look records no type.',
    baseLabel: 'Base ticket',
    addOnLabel: 'Add-on bought for the same ride',
    baseChoices: {
      legacy: 'Legacy keepsake look (no type)',
      'jr-fare': 'JR fare ticket',
      'private-fare': 'Private railway ticket',
    },
    addOnChoices: {
      none: 'No add-on',
      'jr-ltd-exp-unreserved': 'JR limited express (non-reserved)',
      'jr-ltd-exp-reserved': 'JR limited express (reserved)',
    },
    addOnPrivateNote:
      'Private railway add-ons (Hankyu PRiVACE, Keihan Premium Car / Liner, Kintetsu limited express and Hinotori premium seats) only have rule text or unlicensed diagrams, so no face is drawn.',
    addOnRelation:
      'A limited express ticket covers the express charge only and is used with the fare ticket. The two are printed and saved separately.',
    reservedInputsHeading: 'Reservation details (from your actual ride; blanks are not printed)',
    departureLabel: 'Departure',
    arrivalLabel: 'Arrival',
    carLabel: 'Car',
    seatLabel: 'Seat',
    timePlaceholder: 'e.g. 08:51',
    carPlaceholder: 'e.g. 11',
    seatPlaceholder: 'e.g. 3A',
    kindNames: {
      'jr-fare': 'JR fare ticket',
      'jr-ltd-exp-unreserved': 'JR limited express (non-reserved)',
      'jr-ltd-exp-reserved': 'JR limited express (reserved)',
      'private-fare': 'Private railway ticket',
    },
    partHeading: (part, total, name) => `Part ${part} of ${total} · ${name}`,
    fieldsCaption: 'Printed fields and their basis',
    columnField: 'Field',
    columnValue: 'On the face',
    columnStatus: 'Basis',
    emptyValue: 'Blank',
    fieldNames: {
      issuer: 'Issuer',
      productTitle: 'Ticket title',
      route: 'Route',
      travelDate: 'Travel date',
      departureTime: 'Departure',
      arrivalTime: 'Arrival',
      trainName: 'Train',
      car: 'Car',
      seat: 'Seat',
      amount: 'Amount',
      conditions: 'Conditions',
    },
    statusNames: {
      'ride-confirmed': 'Ride confirmed',
      'quote-verified': 'Verified quote',
      'product-rule': 'Ticket rule',
      missing: 'Missing',
    },
    zoneHeading: 'Printed station names',
    zoneOrigin: 'From',
    zoneDestination: 'To',
    zoneStatus: {
      applied: 'Zone name (fare ticket, > 200 km from the central station, sourced)',
      'not-in-zone': 'Real station (not in a verified city zone)',
      'same-zone': 'Real station (both ends in one zone)',
      'not-fare-ticket': 'Real station (express and private tickets never use zone names)',
      'insufficient-evidence': 'Real station (km, re-entry or source missing)',
    },
    actualStationsHeading: 'Stations actually ridden',
    actualStationsDetached:
      'The original ride is gone, so the ridden station IDs cannot be looked up. The ticket snapshot is kept.',
    actualStationNameUnavailable: 'Station name unavailable (expand original station IDs below)',
    actualStationIdsShow: 'Show original station IDs',
    actualStationIdsHide: 'Hide original station IDs',
    faceStoreMissing:
      'This page has no ticket-type storage yet (the shared contract has no type field). After saving, the ticket reopens in the legacy look.',
    legacyFaceNote:
      'No ticket type is recorded for this ticket (legacy v1, or the type record is missing). It is shown in its saved look.',
    fixedFaceNote:
      'The ticket type sets which fields print; the face style (paper, ground, layout) is below and can be previewed in other operators’ styles.',
    siblingParts: 'Tickets for the same ride',
    kindLabel: 'Ticket type',
    evidenceLabel: 'Layout basis',
  },
};
