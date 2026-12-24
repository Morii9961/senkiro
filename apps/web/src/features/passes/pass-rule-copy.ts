/**
 * The published pass terms in Chinese and Japanese, by `ruleId`. The engine states every term in
 * one English sentence, which stays the text of the English pages.
 */
import type { Locale } from '@senkiro/contracts';

type RuleCopy = Readonly<Record<string, readonly [zh: string, ja: string]>>;

const AREA_OPEN = [
  '官方路线图没有画清这个区间是否在范围内。',
  '公式路線図では、この区間が範囲に入るかどうかをはっきり読み取れません。',
] as const;
const THREE_COMPANIES = {
  'ir-ishikawa': [
    'IR 石川铁道仅限全程乘坐金泽—津幡，普通和特急列车都可以。',
    'IRいしかわ鉄道は金沢〜津幡を通して乗る場合のみ。普通列車と特急列車が対象です。',
  ],
  ainokaze: [
    '爱之风富山铁道仅限全程乘坐富山—高冈，且只限普通列车。',
    'あいの風とやま鉄道は富山〜高岡を通して乗る場合のみ。普通列車に限ります。',
  ],
  'hapi-line': [
    'HAPI-LINE 福井仅限越前花堂—福井，且只限普通列车。',
    'ハピラインふくいは越前花堂〜福井のみ。普通列車に限ります。',
  ],
} as const;
const FOREIGN_PASSPORT = [
  '持有外国政府签发的护照。日本国籍者不能使用。',
  '外国政府が発行した旅券を持つ方。日本国籍の方は利用できません。',
] as const;
const TEMPORARY_VISITOR = [
  '以「短期滞在」在留资格入境日本。',
  '「短期滞在」の在留資格で日本に入国した方。',
] as const;
const WEST_CHARGES = [
  '普通车厢已包含，指定席也包含。乘坐绿色车厢、GranClass 和 A-Seat 时，通票只抵基本车费。',
  '普通車は指定席も含まれます。グリーン車、グランクラス、Aシートでは運賃分のみ有効です。',
] as const;
const WEST_TRAINS = [
  '范围内的新干线、特急、快速和普通列车都可以乘坐。',
  '範囲内の新幹線、特急、快速、普通列車に乗れます。',
] as const;
const WEST_PURCHASE = [
  '使用开始日前一个月起发售。在海外买的兑换券要在三个月内换成通票。',
  '利用開始日の1か月前から発売。海外で購入した引換証は3か月以内に引き換えます。',
] as const;
const untilMidnight = (days: number) =>
  [
    `连续 ${days} 天有效，最后一天到 24:00 为止。`,
    `連続${days}日間有効。最終日は24:00までです。`,
  ] as const;

export const PASS_RULE_COPY: RuleCopy = {
  'pass.japan-rail-pass.temporary-visitor': [
    '以「短期滞在」在留资格入境日本的外国游客。',
    '「短期滞在」の在留資格で入国する外国人旅行者。',
  ],
  'pass.japan-rail-pass.japanese-abroad': [
    '在海外连续居住十年以上、能出示证明的日本国民。只能在海外代理店购买。',
    '海外に連続して10年以上住み、証明できる日本国籍の方。海外の代理店でのみ購入できます。',
  ],
  'pass.japan-rail-pass.foreign-passport': [
    '通票面向外国籍旅客，护照信息会登记在票上。',
    '外国籍の方が対象で、旅券の情報がパスに登録されます。',
  ],
  'pass.japan-rail-pass.aoimori': [
    '青森铁道仅限青森、野边地、八户三站之间的普通和快速列车，途中其他站不能下车。',
    '青い森鉄道は青森・野辺地・八戸の相互間の普通・快速列車のみ。ほかの駅では降りられません。',
  ],
  'pass.japan-rail-pass.ir-ishikawa': THREE_COMPANIES['ir-ishikawa'],
  'pass.japan-rail-pass.ainokaze': THREE_COMPANIES.ainokaze,
  'pass.japan-rail-pass.hapi-line': THREE_COMPANIES['hapi-line'],
  'pass.japan-rail-pass.trains': [
    '可以乘坐 JR 的所有列车。のぞみ和みずほ除外，要另购专用券。',
    'JRの全列車に乗れます。ただし「のぞみ」「みずほ」には専用のきっぷが別に必要です。',
  ],
  'pass.japan-rail-pass.scope': [
    'JR 各公司全线和东京单轨电车。其他铁路公司的区间要另外付费。',
    'JR各社の全線と東京モノレール。ほかの鉄道会社の区間は別料金です。',
  ],
  'pass.japan-rail-pass.charges': [
    '与通票同等级的指定席免费。乘坐更高等级时，要付该等级的费用和特急费。',
    'パスと同じ等級の指定席は無料。上の等級に乗るときは、その料金と特急料金がかかります。',
  ],
  'pass.japan-rail-pass.validity': [
    '只在使用期内有效，这里按从第一天起的连续日历日计算。',
    '利用期間内のみ有効。ここでは初日からの連続した暦日として数えます。',
  ],
  'pass.japan-rail-pass.exchange': [
    '兑换券要在签发后三个月内换成通票，最早可在使用开始日前一个月兑换。',
    '引換証は発行から3か月以内に、利用開始日の1か月前から引き換えられます。',
  ],
  'pass.kansai-wide.foreign-passport': FOREIGN_PASSPORT,
  'pass.kansai-wide.temporary-visitor': TEMPORARY_VISITOR,
  'pass.kansai-wide.area-open': AREA_OPEN,
  'pass.kansai-wide.area': [
    '冈山、仓敷、由良、敦贺、米原、新宫之间的 JR 线，以及高松；还包括京都丹后铁道、智头急行和和歌山电铁。',
    '岡山・倉敷・由良・敦賀・米原・新宮の間のJR線と高松。京都丹後鉄道、智頭急行、和歌山電鐵も含みます。',
  ],
  'pass.kansai-wide.trains': WEST_TRAINS,
  'pass.kansai-wide.charges': WEST_CHARGES,
  'pass.kansai-wide.validity': untilMidnight(5),
  'pass.kansai-wide.purchase': WEST_PURCHASE,
  'pass.hokuriku-arch.foreign-passport': FOREIGN_PASSPORT,
  'pass.hokuriku-arch.temporary-visitor': TEMPORARY_VISITOR,
  'pass.hokuriku-arch.area-open': AREA_OPEN,
  'pass.hokuriku-arch.ir-ishikawa': THREE_COMPANIES['ir-ishikawa'],
  'pass.hokuriku-arch.ainokaze': THREE_COMPANIES.ainokaze,
  'pass.hokuriku-arch.hapi-line': THREE_COMPANIES['hapi-line'],
  'pass.hokuriku-arch.area': [
    '北陆新干线敦贺—东京，以及路线图上关西、北陆、信州和东京周边的 JR 线；还包括东京单轨电车。',
    '北陸新幹線の敦賀〜東京と、路線図にある関西・北陸・信州・東京周辺のJR線。東京モノレールも含みます。',
  ],
  'pass.hokuriku-arch.trains': WEST_TRAINS,
  'pass.hokuriku-arch.charges': WEST_CHARGES,
  'pass.hokuriku-arch.validity': untilMidnight(7),
  'pass.hokuriku-arch.purchase': WEST_PURCHASE,
  'pass.sanyo-sanin.foreign-passport': FOREIGN_PASSPORT,
  'pass.sanyo-sanin.temporary-visitor': TEMPORARY_VISITOR,
  'pass.sanyo-sanin.area-open': AREA_OPEN,
  'pass.sanyo-sanin.area': [
    '新大阪、博多、下关、敦贺、和歌山之间的 JR 西日本线，以及高松；还包括京都丹后铁道和智头急行。',
    '新大阪・博多・下関・敦賀・和歌山の間のJR西日本線と高松。京都丹後鉄道と智頭急行も含みます。',
  ],
  'pass.sanyo-sanin.trains': WEST_TRAINS,
  'pass.sanyo-sanin.charges': WEST_CHARGES,
  'pass.sanyo-sanin.validity': untilMidnight(7),
  'pass.sanyo-sanin.purchase': WEST_PURCHASE,
  'pass.krp-lite.area-open': [
    '范围图没有写明这个区间的终点站。',
    'エリアマップには、この区間の端の駅名が書かれていません。',
  ],
  'pass.krp-lite.reserved-express': [
    '近铁、南海、京阪、阪急需要对号入座的特急列车要另付费用。',
    '近鉄・南海・京阪・阪急の座席指定の特急などは、追加料金がかかります。',
  ],
  'pass.krp-lite.area': [
    '范围图上的地铁和私铁。JR、京都市营地铁、岚电、京阪大津线和巴士都不包含。',
    'エリアマップにある地下鉄と私鉄。JR、京都市営地下鉄、嵐電、京阪大津線、バスは含みません。',
  ],
  'pass.krp-lite.trains': [
    '范围内各公司的列车都可以乘坐，需要对号入座的特急要另付费用。',
    '範囲内の各社の列車に乗れます。座席指定の特急などは追加料金がかかります。',
  ],
  'pass.krp-lite.day': [
    '连续使用，每天从 3:00 算到次日 2:59。',
    '連続した日数で使います。1日は3:00から翌日の2:59までです。',
  ],
  'pass.krp-lite.activation': [
    '购买后三个月内有效，最晚 2027-03-31 开始使用。',
    '購入から3か月間有効。遅くとも2027-03-31までに使い始めます。',
  ],
  'pass.tokyo-subway.overseas-visitor': [
    '从海外来访的旅客，购票时会查看护照上的短期滞在资格。',
    '海外からの旅行者。旅券で短期滞在であることを確認します。',
  ],
  'pass.tokyo-subway.domestic-visitor': [
    '居住在东京、神奈川、埼玉、千叶、茨城、栃木、群马、山梨以外的日本国内旅客。',
    '東京・神奈川・埼玉・千葉・茨城・栃木・群馬・山梨以外にお住まいの国内旅行者。',
  ],
  'pass.tokyo-subway.reserved-trains': [
    '只抵基本车费，需要座席费的列车要另付。',
    '運賃分のみ有効です。座席料金が必要な列車は別に支払います。',
  ],
  'pass.tokyo-subway.area': [
    '东京地下铁和都营地铁全线。其他铁路即使直通运行，也要另购车票。',
    '東京メトロと都営地下鉄の全線。ほかの鉄道は、直通列車でも別のきっぷが必要です。',
  ],
  'pass.tokyo-subway.hours': [
    '从第一次进闸起按小时计算，不按日历日计算。',
    '最初に改札を通った時から時間で数えます。暦日では数えません。',
  ],
  'pass.tokyo-subway.start': [
    '二维码票要在购买后 90 天内开始使用。',
    'QRコードのきっぷは、購入から90日以内に使い始めます。',
  ],
  'pass.enjoy-eco.area': [
    '大阪地铁全线，梦洲站除外。直通运行的其他铁路不包含。',
    'Osaka Metro全線（夢洲駅を除く）。直通運転するほかの鉄道は含みません。',
  ],
  'pass.enjoy-eco.day': [
    '只在第一次过闸机时印在票上的日期有效。',
    '最初に改札を通った時に印字された日付のみ有効です。',
  ],
  'pass.enjoy-eco.purchase': [
    '可以提前购买，未使用的票没有期限。',
    '前もって購入できます。未使用のものに期限はありません。',
  ],
  'pass.seishun-18.charges': [
    '普通和快速列车上的绿色车厢自由席、指定席和 Liner 券要另外付费。',
    '普通・快速列車のグリーン車自由席、指定席、ライナー券は別料金です。',
  ],
  'pass.seishun-18.hokkaido-option': [
    '另购选项券后，同一天内可以乘坐新青森—木古内和木古内—五稜郭各一次。',
    'オプション券を足すと、同じ日に新青森〜木古内と木古内〜五稜郭に1回ずつ乗れます。',
  ],
  'pass.seishun-18.aoimori': [
    '青森铁道仅限同一天内在奥羽、津轻、大凑、八户各线之间通过乘车。',
    '青い森鉄道は、同じ日に奥羽線・津軽線・大湊線・八戸線の間を通過して乗る場合のみです。',
  ],
  'pass.seishun-18.ainokaze-ishikawa': [
    '爱之风富山铁道和 IR 石川铁道仅限同一天内在高山线与冰见、城端、七尾各线之间通过乘车。',
    'あいの風とやま鉄道とIRいしかわ鉄道は、同じ日に高山線と氷見線・城端線・七尾線の間を通過して乗る場合のみです。',
  ],
  'pass.seishun-18.hapi-line': [
    'HAPI-LINE 福井仅限同一天内在小滨线或北陆线与越美北线之间通过乘车。',
    'ハピラインふくいは、同じ日に小浜線・北陸線と越美北線の間を通過して乗る場合のみです。',
  ],
  'pass.seishun-18.express-sections': [
    '只有在以下区间内上下车时才能乘坐特急：新得—新夕张、东室兰—室兰、青森—新青森、宫崎—宫崎机场、早岐—佐世保。',
    '特急に乗れるのは次の区間内の乗車だけです：新得〜新夕張、東室蘭〜室蘭、青森〜新青森、宮崎〜宮崎空港、早岐〜佐世保。',
  ],
  'pass.seishun-18.trains': [
    '只能乘坐普通和快速列车的普通车厢自由席。新干线、特急和急行都不包含。',
    '普通・快速列車の普通車自由席のみ。新幹線、特急、急行には乗れません。',
  ],
  'pass.seishun-18.area': [
    'JR 全部在来线。其他铁路不包含，只有四个区间可以通过乘车。',
    'JRの在来線全線。ほかの鉄道は、通過して乗れる4区間を除いて含みません。',
  ],
  'pass.seishun-18.validity': [
    '从购票时选定的日期起连续使用，最后一天到末班车为止。',
    '購入時に選んだ日から連続して使います。最終日は終電までです。',
  ],
  'pass.seishun-18.purchase': ['使用开始日前一个月起发售。', '利用開始日の1か月前から発売します。'],
};

export function ruleText(ruleId: string, english: string, lang: Locale): string {
  const copy = PASS_RULE_COPY[ruleId];
  return copy === undefined || lang === 'en' ? english : copy[lang === 'ja' ? 1 : 0];
}

export interface PassFamilyCopy {
  name: string;
  summary: string;
}

const FAMILIES: Readonly<
  Record<string, Readonly<Record<Locale, readonly [name: string, summary: string]>>>
> = {
  'japan-rail-pass': {
    'zh-CN': ['日本铁路通票', 'JR 全线和东京单轨电车。のぞみ和みずほ要另购专用券。'],
    ja: [
      'ジャパン・レール・パス',
      'JR全線と東京モノレール。「のぞみ」「みずほ」は専用のきっぷが別に必要です。',
    ],
    en: [
      'Japan Rail Pass',
      'All JR lines and the Tokyo Monorail. Nozomi and Mizuho need a separate ticket.',
    ],
  },
  'kansai-wide-area-pass': {
    'zh-CN': [
      '关西广域铁路周游券',
      '山阳新干线新大阪—冈山，含のぞみ和みずほ。东海道新干线不包含。',
    ],
    ja: [
      '関西ワイドエリアパス',
      '山陽新幹線は新大阪〜岡山で、「のぞみ」「みずほ」にも乗れます。東海道新幹線は範囲外です。',
    ],
    en: [
      'Kansai WIDE Area Pass',
      'Sanyo Shinkansen between Shin-Osaka and Okayama, Nozomi and Mizuho included. No Tokaido Shinkansen.',
    ],
  },
  'hokuriku-arch-pass': {
    'zh-CN': ['北陆拱型铁路周游券', '经北陆往返关西和东京。东海道和山阳新干线不包含。'],
    ja: ['北陸アーチパス', '北陸経由で関西と東京を結びます。東海道・山陽新幹線は範囲外です。'],
    en: [
      'Hokuriku Arch Pass',
      'Kansai and Tokyo by way of Hokuriku. No Tokaido or Sanyo Shinkansen.',
    ],
  },
  'sanyo-sanin-area-pass': {
    'zh-CN': [
      '山阳＆山阴地区铁路周游券',
      '山阳新干线全线，含のぞみ和みずほ。东海道和九州新干线不包含。',
    ],
    ja: [
      '山陽・山陰エリアパス',
      '山陽新幹線の全線で「のぞみ」「みずほ」にも乗れます。東海道・九州新幹線は範囲外です。',
    ],
    en: [
      "Sanyo-San'in Area Pass",
      'The whole Sanyo Shinkansen, Nozomi and Mizuho included. No Tokaido or Kyushu Shinkansen.',
    ],
  },
  'kansai-railway-pass-lite': {
    'zh-CN': [
      'KANSAI RAILWAY PASS LITE',
      '大阪、神户、奈良、和歌山和高野山一带的私铁与地铁。JR 不包含。',
    ],
    ja: [
      'KANSAI RAILWAY PASS LITE',
      '大阪・神戸・奈良・和歌山・高野山の私鉄と地下鉄。JRは含みません。',
    ],
    en: [
      'KANSAI RAILWAY PASS LITE',
      'Private railways and metros around Osaka, Kobe, Nara, Wakayama and Koyasan. No JR.',
    ],
  },
  'tokyo-subway-ticket': {
    'zh-CN': ['东京地铁通票', '东京地下铁和都营地铁全线，从第一次进闸起按小时计算。'],
    ja: ['Tokyo Subway Ticket', '東京メトロと都営地下鉄の全線。最初の改札から時間で数えます。'],
    en: [
      'Tokyo Subway Ticket',
      'All Tokyo Metro and Toei Subway lines, counted in hours from the first gate.',
    ],
  },
  'osaka-metro-enjoy-eco-card': {
    'zh-CN': ['大阪地铁一日券', '大阪地铁全线一天，梦洲站除外。'],
    ja: ['エンジョイエコカード', 'Osaka Metro全線の1日乗車券。夢洲駅を除きます。'],
    en: ['Enjoy Eco Card', 'All Osaka Metro lines for one day, except Yumeshima Station.'],
  },
  'seishun-18-ticket': {
    'zh-CN': ['青春18车票', 'JR 各公司的普通和快速列车，每年三季发售。新干线和特急不包含。'],
    ja: [
      '青春18きっぷ',
      'JR各社の普通・快速列車。年に3回の季節限定です。新幹線と特急には乗れません。',
    ],
    en: [
      'Seishun 18 Ticket',
      'Local and rapid trains of all JR companies in three seasons. No Shinkansen or limited express.',
    ],
  },
};

/** `null` for a family that has no copy yet; the page then shows the product's own name. */
export function familyCopy(familyId: string, lang: Locale): PassFamilyCopy | null {
  const copy = FAMILIES[familyId]?.[lang];
  return copy === undefined ? null : { name: copy[0], summary: copy[1] };
}

/** Issuers of passes. The two groups are not railways, so no catalogue of operators has them. */
const ISSUERS: Readonly<Record<string, Readonly<Record<Locale, string>>>> = {
  'sk:operator:jp:jr-group': { 'zh-CN': 'JR 集团', ja: 'JRグループ', en: 'JR Group' },
  'sk:operator:jp:surutto-kansai': {
    'zh-CN': 'Surutto KANSAI 协议会',
    ja: 'スルッとKANSAI協議会',
    en: 'Surutto KANSAI Association',
  },
  'sk:operator:jp:jr-west': { 'zh-CN': 'JR 西日本', ja: 'JR西日本', en: 'JR-West' },
  'sk:operator:jp:tokyo-metro': { 'zh-CN': '东京地下铁', ja: '東京メトロ', en: 'Tokyo Metro' },
  'sk:operator:jp:osaka-metro': { 'zh-CN': '大阪地铁', ja: 'Osaka Metro', en: 'Osaka Metro' },
};

/** An issuer that is not listed keeps its ID, which is at least not wrong. */
export function issuerName(operatorId: string, lang: Locale): string {
  return ISSUERS[operatorId]?.[lang] ?? operatorId;
}
