import type {
  Locale,
  PassCoverageStatus,
  PassRequirementKind,
  PassSalesChannel,
  PassSupplementKind,
} from '@senkiro/contracts';
import type { PassClauseRole, PassMapClass, PassRouteVerdict } from './pass-engine.ts';

export interface PassCopy {
  sections: string;
  list: string;
  payback: string;
  loading: string;
  failed: string;
  retry: string;
  yen: string;
  details: string;
  /** Before the engine's English sentence, where no translation exists. */
  original: string;
  product: {
    intro: string;
    issuer: string;
    days: string;
    hours: string;
    durationUnknown: string;
    ordinary: string;
    green: string;
    open: string;
    back: string;
    unknownPass: string;
    onSale: string;
    notOnSale: string;
    noLongerSold: string;
    notToday: string;
    price: string;
    prices: string;
    adult: string;
    child: string;
    anyChannel: string;
    weekday: string;
    holiday: string;
    from: string;
    until: string;
    unbounded: string;
    validity: string;
    salesPeriod: string;
    usagePeriod: string;
    seats: string;
    seatsNone: string;
    seatsUnlimited: string;
    seatsCount: string;
    who: string;
    whoAll: string;
    everyone: string;
    terms: string;
    roles: Record<PassClauseRole, string>;
    extraTrains: string;
    source: string;
    sources: string;
    termsPage: string;
    readOn: string;
    showMap: string;
    showRoute: string;
    compare: string;
  };
  channels: Record<PassSalesChannel, string>;
  supplements: Record<PassSupplementKind, string>;
  trip: {
    heading: string;
    intro: string;
    empty: string;
    addRoute: string;
    addRecords: string;
    close: string;
    from: string;
    to: string;
    fromPlaceholder: string;
    toPlaceholder: string;
    date: string;
    time: string;
    find: string;
    finding: string;
    noRoute: string;
    add: string;
    added: string;
    minutes: string;
    remove: string;
    clear: string;
    train: string;
    chooseTrain: string;
    trainHint: string;
    timeHint: string;
    kansaiOnly: string;
    recordsLoading: string;
    recordsFailed: string;
    recordsEmpty: string;
    recordsPick: string;
    addPicked: string;
    noTrain: string;
  };
  conditions: {
    heading: string;
    purchaseDate: string;
    channel: string;
    noChannel: string;
    category: string;
    statements: string;
    kinds: Record<PassRequirementKind, string>;
    unstated: string;
    yes: string;
    no: string;
  };
  result: {
    heading: string;
    waiting: string;
    needTrain: string;
    calculating: string;
    failed: string;
    singles: string;
    singlesUnknown: string;
    passPrice: string;
    onTop: string;
    total: string;
    difference: string;
    saves: string;
    costs: string;
    same: string;
    ifEligible: string;
    cannotCompare: string;
    unknownItems: string;
    notEligible: string;
    eligible: string;
    unverified: string;
    firstDay: string;
    items: string;
    coverage: string;
    noUse: string;
    noUseHint: string;
    variants: string;
    status: Record<PassCoverageStatus, string>;
    separate: string;
    open: string;
    trainCharge: string;
    partOfRide: string;
    disclaimer: string;
    timeMissing: string;
    journey: string;
  };
  map: {
    heading: string;
    pick: string;
    choose: string;
    close: string;
    loading: string;
    failed: string;
    legend: string;
    classes: Record<PassMapClass, string>;
    hints: Record<PassMapClass, string>;
    count: string;
    none: string;
    terms: string;
    preview: string;
  };
  route: {
    label: string;
    luggage: string;
    pass: string;
    luggageNote: string;
    passNote: string;
    choosePass: string;
    needPass: string;
    verdict: Record<PassRouteVerdict['status'], string>;
    extraYen: string;
    extraUnknown: string;
    luggageDirect: string;
    luggageSteps: string;
    luggageStepsUnknown: string;
    luggageLevels: string;
    luggageLevelsUnknown: string;
    luggageWalking: string;
    addToTrip: string;
    addedToTrip: string;
    openTrip: string;
  };
}

const ZH: PassCopy = {
  sections: '通票分区',
  list: '通票一览',
  payback: '回本对比',
  loading: '正在读取通票资料…',
  failed: '没能读取通票资料：{error}',
  retry: '重试',
  yen: '{yen} 日元',
  details: '查看明细',
  original: '英文原文：{text}',
  product: {
    intro: '价格和条款来自各公司公布的页面，购买前请再核对一次。',
    issuer: '发行：{name}',
    days: '连续 {n} 天',
    hours: '{n} 小时',
    durationUnknown: '有效期未核实',
    ordinary: '普通车厢',
    green: '绿色车厢',
    open: '条款与价格',
    back: '返回通票一览',
    unknownPass: '没有收录这张通票，请从一览里重新选择。',
    onSale: '发售中',
    notOnSale: '今天不发售',
    noLongerSold: '已停售',
    notToday: '今天没有适用的价格',
    price: '大人票价',
    prices: '价格',
    adult: '大人',
    child: '儿童',
    anyChannel: '所有渠道',
    weekday: '平日使用',
    holiday: '周末与节假日使用',
    from: '{date} 起',
    until: '至 {date}',
    unbounded: '没有公布期限',
    validity: '有效期',
    salesPeriod: '发售期',
    usagePeriod: '使用期',
    seats: '包含的指定席',
    seatsNone: '不包含',
    seatsUnlimited: '不限次数',
    seatsCount: '{n} 次',
    who: '购买资格',
    whoAll: '以下每一条都要符合。',
    everyone: '任何人都可以购买。',
    terms: '使用条款',
    roles: {
      area: '范围',
      trains: '可以乘坐的列车',
      charges: '附加费用',
      validity: '天数怎么算',
      purchase: '购买与开始使用',
      through: '其他铁路的通过区间',
      open: '范围未核实的区间',
    },
    extraTrains: '要另购车票的列车',
    source: '官方依据',
    sources: '资料来源',
    termsPage: '官方条款页',
    readOn: '{date} 查阅',
    showMap: '在地图上看覆盖范围',
    showRoute: '用这张通票规划路线',
    compare: '去做回本对比',
  },
  channels: {
    official_online: '官方网站',
    overseas_agent: '海外代理店',
    domestic_counter: '日本国内窗口',
    ticket_machine: '售票机',
    mobile_app: '手机应用',
  },
  supplements: {
    special_train_ticket: '专用券',
    other_operator_fare: '其他铁路的车费',
    option_ticket: '选项券',
    surcharge: '列车或座席费用',
  },
  trip: {
    heading: '行程',
    intro: '把几天的乘车都放进来，再和通票比较。行程只保存在这个浏览器里。',
    empty: '还没有乘车。可以在这里查路线加入，也可以从实乘记录带入。',
    addRoute: '查路线加入',
    addRecords: '从实乘记录带入',
    close: '收起',
    from: '出发',
    to: '到达',
    fromPlaceholder: '出发车站',
    toPlaceholder: '到达车站',
    date: '乘车日',
    time: '出发时间',
    find: '查找路线',
    finding: '正在查找路线…',
    noRoute: '没有找到路线，请换一组车站或时间。',
    add: '加入行程',
    added: '已加入行程。',
    minutes: '约 {min} 分',
    remove: '移除这程：{from} → {to}，{date}',
    clear: '清空行程',
    train: '乘坐的列车',
    chooseTrain: '请选择',
    trainHint: '记录里没有列车种别。特急和普通列车的结果不同，请选当时乘坐的列车。',
    timeHint: '按小时计算的通票需要出发时间。',
    kansaiOnly: '目前只有关西的路线和票价资料，其他地区只能查看通票条款和覆盖地图。',
    recordsLoading: '正在读取实乘记录…',
    recordsFailed: '没能读取实乘记录。',
    recordsEmpty: '还没有可以带入的实乘记录。',
    recordsPick: '选择要带入的乘车',
    addPicked: '带入选中的 {n} 程',
    noTrain: '班次资料里找不到这几程的列车，没有带入：{list}',
  },
  conditions: {
    heading: '购票条件',
    purchaseDate: '购买日',
    channel: '购买渠道',
    noChannel: '还没决定',
    category: '旅客',
    statements: '购买资格',
    kinds: {
      short_term_visitor: '以「短期滞在」资格入境日本',
      foreign_passport: '持有外国护照',
      japanese_resident_abroad: '在海外连续居住十年以上的日本国民',
      other: '住在日本，但不在东京及周边七县',
    },
    unstated: '未说明',
    yes: '是',
    no: '否',
  },
  result: {
    heading: '对比结果',
    waiting: '加入乘车后，这里会列出单买总价和各通票方案。',
    needTrain: '有 {n} 程还没有选列车，选好后才能比较。',
    calculating: '正在计算…',
    failed: '没能完成计算：{error}',
    singles: '全部单买',
    singlesUnknown: '有一程以上不知道票价，合计无法确定。',
    passPrice: '通票',
    onTop: '另付',
    total: '合计',
    difference: '与单买相比',
    saves: '少付 {yen} 日元',
    costs: '多付 {yen} 日元',
    same: '金额相同',
    ifEligible: '以符合购买资格为前提',
    cannotCompare: '无法比较',
    unknownItems: '有 {n} 项金额未知',
    notEligible: '不能购买',
    eligible: '可以购买',
    unverified: '资格未确认',
    firstDay: '从 {date} 开始使用时',
    items: '费用',
    coverage: '每一段的覆盖情况',
    noUse: '这次行程用不上的通票（{n} 种）',
    variants: '同一种通票的其他 {n} 个版本',
    noUseHint:
      '按最合适的开始日期算，也没有一程用到这些通票，所以不列金额。要另买票、而那张票没有公布价格的乘车，不算用到。',
    status: {
      covered: '包含',
      supplement_required: '包含，需补票',
      not_covered: '需另购票',
      unverified: '未核实',
    },
    separate: '另购的车票',
    open: '可能要另购的车票',
    trainCharge: '这趟列车的附加费用',
    partOfRide: '部分区间',
    disclaimer: '价格和条款以各公司公布的为准，购买前请核对。',
    timeMissing: '没有填出发时间的乘车，按当天出发计算。',
    journey: '{date} {from} → {to}',
  },
  map: {
    heading: '通票覆盖范围',
    pick: '通票',
    choose: '选择一张通票',
    close: '关闭覆盖地图',
    loading: '正在核对各区间…',
    failed: '没能核对覆盖范围：{error}',
    legend: '图例',
    classes: {
      covered: '包含',
      supplement: '需补特例券',
      conditional: '仅限通过乘车',
      separate: '需另购票',
      unverified: '未核实',
    },
    hints: {
      covered: '出示通票即可乘坐',
      supplement: '通票有效，部分列车要另购券',
      conditional: '只有在规定的两站之间全程乘坐才有效',
      separate: '通票不能使用',
      unverified: '公布的资料没有写清楚',
    },
    count: '{n} 个区间',
    none: '这个地区没有',
    terms: '查看条款',
    preview: '关东的班次资料还不全，需要专用券的列车只按公布的停站判断。',
  },
  route: {
    label: '出行偏好',
    luggage: '行李优先',
    pass: '通票优先',
    luggageNote:
      '先比换乘次数，再比已知有台阶的换乘，最后比换层次数。换乘的步行时间没有资料，不参与排序。电梯情况未核实的换乘会写明。',
    passNote: '按持有通票时还要另付的金额排序，通票本身的价格不算在内。',
    choosePass: '使用的通票',
    needPass: '先选一张通票，再按它排列路线。',
    verdict: {
      covered: '通票全部包含',
      extra: '通票之外还要付费',
      unverified: '有区间未核实，无法确定是否要另付',
      outside: '这一天不在通票的使用期内',
    },
    extraYen: '另付 {yen} 日元',
    extraUnknown: '另付金额未知',
    luggageDirect: '不用换乘',
    luggageSteps: '{n} 次换乘有台阶',
    luggageStepsUnknown: '{n} 次换乘不清楚有没有电梯',
    luggageLevels: '换层 {n} 次',
    luggageLevelsUnknown: '{n} 次换乘不清楚要换几层',
    luggageWalking: '换乘步行时间未知',
    addToTrip: '加入回本对比',
    addedToTrip: '已加入回本对比的行程。',
    openTrip: '查看对比',
  },
};

const JA: PassCopy = {
  sections: 'パスのセクション',
  list: 'パス一覧',
  payback: '元が取れるか比べる',
  loading: 'パスの資料を読み込み中…',
  failed: 'パスの資料を読み込めませんでした：{error}',
  retry: '再試行',
  yen: '{yen}円',
  details: '内訳を見る',
  original: '英語の原文：{text}',
  product: {
    intro: '価格と規約は各社の公表ページによります。購入前にもう一度ご確認ください。',
    issuer: '発行：{name}',
    days: '連続{n}日間',
    hours: '{n}時間',
    durationUnknown: '有効期間は未確認',
    ordinary: '普通車',
    green: 'グリーン車',
    open: '規約と価格',
    back: 'パス一覧に戻る',
    unknownPass: 'このパスは収録されていません。一覧から選び直してください。',
    onSale: '発売中',
    notOnSale: '本日は発売していません',
    noLongerSold: '発売終了',
    notToday: '本日の価格はありません',
    price: 'おとなの価格',
    prices: '価格',
    adult: 'おとな',
    child: 'こども',
    anyChannel: 'すべての購入方法',
    weekday: '平日に利用',
    holiday: '土休日に利用',
    from: '{date}から',
    until: '{date}まで',
    unbounded: '期限の公表なし',
    validity: '有効期間',
    salesPeriod: '発売期間',
    usagePeriod: '利用期間',
    seats: '含まれる指定席',
    seatsNone: 'なし',
    seatsUnlimited: '回数制限なし',
    seatsCount: '{n}回',
    who: '購入できる人',
    whoAll: '次の条件をすべて満たす必要があります。',
    everyone: 'どなたでも購入できます。',
    terms: '利用規約',
    roles: {
      area: '範囲',
      trains: '乗れる列車',
      charges: '追加料金',
      validity: '日数の数え方',
      purchase: '購入と利用開始',
      through: 'ほかの鉄道の通過区間',
      open: '範囲が未確認の区間',
    },
    extraTrains: '別のきっぷが必要な列車',
    source: '公式の根拠',
    sources: '出典',
    termsPage: '公式の規約ページ',
    readOn: '{date}に確認',
    showMap: '範囲を地図で見る',
    showRoute: 'このパスで経路を探す',
    compare: '元が取れるか比べる',
  },
  channels: {
    official_online: '公式サイト',
    overseas_agent: '海外の代理店',
    domestic_counter: '日本国内の窓口',
    ticket_machine: '券売機',
    mobile_app: 'スマホアプリ',
  },
  supplements: {
    special_train_ticket: '専用のきっぷ',
    other_operator_fare: 'ほかの鉄道の運賃',
    option_ticket: 'オプション券',
    surcharge: '列車・座席の料金',
  },
  trip: {
    heading: '旅程',
    intro: '数日分の乗車を入れて、パスと比べます。旅程はこのブラウザにだけ保存されます。',
    empty: 'まだ乗車がありません。ここで経路を探すか、乗車記録から取り込めます。',
    addRoute: '経路を探して追加',
    addRecords: '乗車記録から取り込む',
    close: '閉じる',
    from: '出発',
    to: '到着',
    fromPlaceholder: '出発駅',
    toPlaceholder: '到着駅',
    date: '乗車日',
    time: '出発時刻',
    find: '経路を探す',
    finding: '経路を探しています…',
    noRoute: '経路が見つかりません。駅か時刻を変えてください。',
    add: '旅程に追加',
    added: '旅程に追加しました。',
    minutes: '約{min}分',
    remove: 'この乗車を外す：{from} → {to}、{date}',
    clear: '旅程を空にする',
    train: '乗った列車',
    chooseTrain: '選んでください',
    trainHint:
      '記録には列車種別がありません。特急と普通では結果が変わるため、乗った列車を選んでください。',
    timeHint: '時間で数えるパスには出発時刻が必要です。',
    kansaiOnly:
      '経路と運賃の資料は関西だけです。ほかの地域では、パスの規約と範囲の地図だけを見られます。',
    recordsLoading: '乗車記録を読み込み中…',
    recordsFailed: '乗車記録を読み込めませんでした。',
    recordsEmpty: '取り込める乗車記録がまだありません。',
    recordsPick: '取り込む乗車を選ぶ',
    addPicked: '選んだ{n}件を取り込む',
    noTrain: '列車の資料が見つからず、取り込めなかった乗車：{list}',
  },
  conditions: {
    heading: '購入の条件',
    purchaseDate: '購入日',
    channel: '購入方法',
    noChannel: '未定',
    category: '旅客',
    statements: '購入できる条件',
    kinds: {
      short_term_visitor: '「短期滞在」の資格で日本に入国',
      foreign_passport: '外国の旅券を持っている',
      japanese_resident_abroad: '海外に連続10年以上住む日本国籍',
      other: '日本在住で、東京と周辺7県以外に住んでいる',
    },
    unstated: '未回答',
    yes: 'はい',
    no: 'いいえ',
  },
  result: {
    heading: '比較の結果',
    waiting: '乗車を追加すると、個別に買った場合の合計と各パスの金額が並びます。',
    needTrain: '列車を選んでいない乗車が{n}件あります。選ぶと比較できます。',
    calculating: '計算中…',
    failed: '計算できませんでした：{error}',
    singles: 'すべて個別に購入',
    singlesUnknown: '運賃の分からない乗車があるため、合計は出せません。',
    passPrice: 'パス',
    onTop: '追加の支払い',
    total: '合計',
    difference: '個別購入との差',
    saves: '{yen}円少ない',
    costs: '{yen}円多い',
    same: '同じ金額',
    ifEligible: '購入の条件を満たす場合',
    cannotCompare: '比較できません',
    unknownItems: '金額の分からない項目が{n}件あります',
    notEligible: '購入できません',
    eligible: '購入できます',
    unverified: '条件は未確認',
    firstDay: '{date}に使い始めた場合',
    items: '費用',
    coverage: '区間ごとの範囲',
    noUse: 'この旅程で使えないパス（{n}種類）',
    variants: '同じパスのほかの{n}種類',
    noUseHint:
      '最も合う利用開始日で計算しても、どの乗車にも使われないため、金額を出していません。別のきっぷが必要で、その価格が公表されていない乗車は、使われないものとして扱います。',
    status: {
      covered: '範囲内',
      supplement_required: '範囲内・別券が必要',
      not_covered: '別に購入',
      unverified: '未確認',
    },
    separate: '別に買うきっぷ',
    open: '別に必要かもしれないきっぷ',
    trainCharge: 'この列車の追加料金',
    partOfRide: '一部の区間',
    disclaimer: '価格と規約は各社の公表内容によります。購入前にご確認ください。',
    timeMissing: '出発時刻のない乗車は、その日の出発として計算します。',
    journey: '{date} {from} → {to}',
  },
  map: {
    heading: 'パスの範囲',
    pick: 'パス',
    choose: 'パスを選ぶ',
    close: '範囲の地図を閉じる',
    loading: '区間を確認しています…',
    failed: '範囲を確認できませんでした：{error}',
    legend: '凡例',
    classes: {
      covered: '範囲内',
      supplement: '別券が必要な列車あり',
      conditional: '通過乗車のみ',
      separate: '別に購入',
      unverified: '未確認',
    },
    hints: {
      covered: 'パスだけで乗れます',
      supplement: 'パスは有効ですが、一部の列車は別のきっぷが必要です',
      conditional: '決められた駅の間を通して乗る場合のみ有効です',
      separate: 'パスは使えません',
      unverified: '公表資料でははっきりしません',
    },
    count: '{n}区間',
    none: 'この地域にはありません',
    terms: '規約を見る',
    preview:
      '関東の列車の資料は揃っていません。専用のきっぷが必要な列車は、公表された停車駅だけで判断しています。',
  },
  route: {
    label: '優先すること',
    luggage: '荷物優先',
    pass: 'パス優先',
    luggageNote:
      '乗換の回数、段差があると分かっている乗換、階の移動の順に比べます。乗換の徒歩時間は資料がなく、並び順に入れていません。エレベーターが未確認の乗換はそのように示します。',
    passNote: 'パスを持っている場合に追加で払う金額の順です。パス自体の価格は含みません。',
    choosePass: '使うパス',
    needPass: 'パスを選ぶと、そのパスに合わせて経路を並べます。',
    verdict: {
      covered: 'すべてパスの範囲内',
      extra: 'パスのほかに支払いあり',
      unverified: '未確認の区間があり、追加の支払いは不明',
      outside: 'この日はパスの利用期間外',
    },
    extraYen: '追加 {yen}円',
    extraUnknown: '追加の金額は不明',
    luggageDirect: '乗換なし',
    luggageSteps: '段差のある乗換{n}回',
    luggageStepsUnknown: 'エレベーターが不明な乗換{n}回',
    luggageLevels: '階の移動{n}回',
    luggageLevelsUnknown: '階の移動が不明な乗換{n}回',
    luggageWalking: '乗換の徒歩時間は不明',
    addToTrip: 'パスとの比較に追加',
    addedToTrip: '比較の旅程に追加しました。',
    openTrip: '比較を見る',
  },
};

const EN: PassCopy = {
  sections: 'Pass sections',
  list: 'All passes',
  payback: 'Is a pass worth it?',
  loading: 'Loading the passes…',
  failed: 'The passes could not be loaded: {error}',
  retry: 'Try again',
  yen: '¥{yen}',
  details: 'Show details',
  original: '{text}',
  product: {
    intro: 'Prices and terms are the ones each company publishes. Check them again before buying.',
    issuer: 'Issued by {name}',
    days: '{n} days in a row',
    hours: '{n} hours',
    durationUnknown: 'Validity not verified',
    ordinary: 'Ordinary Car',
    green: 'Green Car',
    open: 'Terms and prices',
    back: 'Back to all passes',
    unknownPass: 'This pass is not in the catalogue. Choose one from the list.',
    onSale: 'On sale',
    notOnSale: 'Not on sale today',
    noLongerSold: 'No longer sold',
    notToday: 'No price applies today',
    price: 'Adult price',
    prices: 'Prices',
    adult: 'Adult',
    child: 'Child',
    anyChannel: 'Everywhere',
    weekday: 'Used on a weekday',
    holiday: 'Used on a weekend or holiday',
    from: 'from {date}',
    until: 'until {date}',
    unbounded: 'No limits published',
    validity: 'Valid for',
    salesPeriod: 'On sale',
    usagePeriod: 'Usable',
    seats: 'Reserved seats included',
    seatsNone: 'None',
    seatsUnlimited: 'Unlimited',
    seatsCount: '{n}',
    who: 'Who can buy it',
    whoAll: 'All of these have to apply.',
    everyone: 'Anyone can buy it.',
    terms: 'Terms of use',
    roles: {
      area: 'Area',
      trains: 'Trains',
      charges: 'Extra charges',
      validity: 'How days are counted',
      purchase: 'Buying and starting',
      through: 'Sections of other railways',
      open: 'Sections not verified',
    },
    extraTrains: 'Trains that need another ticket',
    source: 'Official source',
    sources: 'Sources',
    termsPage: 'Official terms',
    readOn: 'read on {date}',
    showMap: 'Show coverage on the map',
    showRoute: 'Plan routes with this pass',
    compare: 'Compare with single tickets',
  },
  channels: {
    official_online: 'Official website',
    overseas_agent: 'Agency overseas',
    domestic_counter: 'Counter in Japan',
    ticket_machine: 'Ticket machine',
    mobile_app: 'Mobile app',
  },
  supplements: {
    special_train_ticket: 'Special ticket',
    other_operator_fare: 'Fare of another railway',
    option_ticket: 'Option ticket',
    surcharge: 'Train or seat charge',
  },
  trip: {
    heading: 'Trip',
    intro:
      'Put in the rides of several days, then compare them with the passes. The trip stays in this browser.',
    empty: 'No rides yet. Look up a route here, or bring in rides from your log.',
    addRoute: 'Look up a route',
    addRecords: 'Bring in logged rides',
    close: 'Close',
    from: 'From',
    to: 'To',
    fromPlaceholder: 'Departure station',
    toPlaceholder: 'Arrival station',
    date: 'Travel date',
    time: 'Departure',
    find: 'Find routes',
    finding: 'Looking for routes…',
    noRoute: 'No route found. Try other stations or another time.',
    add: 'Add to trip',
    added: 'Added to the trip.',
    minutes: 'about {min} min',
    remove: 'Remove this ride: {from} → {to}, {date}',
    clear: 'Clear the trip',
    train: 'Train',
    chooseTrain: 'Choose',
    trainHint:
      'The log does not say which kind of train it was. A limited express and a local give different results, so choose the one you took.',
    timeHint: 'Passes counted in hours need the departure time.',
    kansaiOnly:
      'Routes and fares exist for Kansai only. For other regions there are the pass terms and the coverage map.',
    recordsLoading: 'Loading your rides…',
    recordsFailed: 'Your rides could not be loaded.',
    recordsEmpty: 'There are no logged rides to bring in yet.',
    recordsPick: 'Choose the rides to bring in',
    addPicked: 'Bring in {n} rides',
    noTrain: 'No matching train is on record, so these were left out: {list}',
  },
  conditions: {
    heading: 'Buying the pass',
    purchaseDate: 'Purchase date',
    channel: 'Where',
    noChannel: 'Not decided',
    category: 'Traveller',
    statements: 'Eligibility',
    kinds: {
      short_term_visitor: 'Entering Japan as a “Temporary Visitor”',
      foreign_passport: 'Holding a foreign passport',
      japanese_resident_abroad: 'Japanese national living abroad for 10 years or more',
      other: 'Living in Japan, outside Tokyo and the seven prefectures around it',
    },
    unstated: 'Not stated',
    yes: 'Yes',
    no: 'No',
  },
  result: {
    heading: 'Comparison',
    waiting: 'Add rides to see the total of single tickets next to each pass.',
    needTrain: 'Choose the train of {n} more rides to compare.',
    calculating: 'Calculating…',
    failed: 'The comparison failed: {error}',
    singles: 'Single tickets only',
    singlesUnknown: 'At least one fare is not known, so there is no total.',
    passPrice: 'Pass',
    onTop: 'On top',
    total: 'Total',
    difference: 'Against single tickets',
    saves: '¥{yen} less',
    costs: '¥{yen} more',
    same: 'The same amount',
    ifEligible: 'if you may buy it',
    cannotCompare: 'Cannot be compared',
    unknownItems: '{n} amounts are not known',
    notEligible: 'Cannot be bought',
    eligible: 'Can be bought',
    unverified: 'Eligibility not confirmed',
    firstDay: 'Started on {date}',
    items: 'Costs',
    coverage: 'Coverage of each section',
    noUse: 'Passes of no use on this trip ({n})',
    variants: '{n} other versions of this pass',
    noUseHint:
      'Even from the best first day, no ride uses these passes, so no amounts are shown. A ride that needs an extra ticket without a published price does not count as used.',
    status: {
      covered: 'Covered',
      supplement_required: 'Covered, extra ticket needed',
      not_covered: 'Separate ticket',
      unverified: 'Not verified',
    },
    separate: 'Separate ticket',
    open: 'Possibly a separate ticket',
    trainCharge: 'Charge for this train',
    partOfRide: 'Part of the ride',
    disclaimer: 'The published prices and terms apply. Check them before buying.',
    timeMissing: 'Rides without a departure time are taken to start on their date.',
    journey: '{date} {from} → {to}',
  },
  map: {
    heading: 'Pass coverage',
    pick: 'Pass',
    choose: 'Choose a pass',
    close: 'Close the coverage map',
    loading: 'Checking the sections…',
    failed: 'The coverage could not be checked: {error}',
    legend: 'Legend',
    classes: {
      covered: 'Covered',
      supplement: 'Extra ticket for some trains',
      conditional: 'Through rides only',
      separate: 'Separate ticket',
      unverified: 'Not verified',
    },
    hints: {
      covered: 'The pass is all you need',
      supplement: 'The pass is valid, but some trains need another ticket',
      conditional: 'Valid only for the full ride between the listed stations',
      separate: 'The pass is not valid here',
      unverified: 'The published sources do not settle it',
    },
    count: '{n} sections',
    none: 'None in this region',
    terms: 'Show the terms',
    preview:
      'Train data for Kanto are incomplete. Trains that need a special ticket are judged by their published stops only.',
  },
  route: {
    label: 'Preferences',
    luggage: 'With luggage',
    pass: 'With a pass',
    luggageNote:
      'Ordered by number of transfers, then transfers known to have steps, then level changes. There are no data on walking times, so they do not count. Transfers where lifts were not checked say so.',
    passNote: 'Ordered by what you pay on top of the pass. The price of the pass is left out.',
    choosePass: 'Your pass',
    needPass: 'Choose a pass to order the routes by it.',
    verdict: {
      covered: 'Fully covered by the pass',
      extra: 'Costs extra with the pass',
      unverified: 'Some sections are not verified, so extra costs are not known',
      outside: 'The pass cannot be used on this day',
    },
    extraYen: '¥{yen} on top',
    extraUnknown: 'Amount on top not known',
    luggageDirect: 'No transfer',
    luggageSteps: 'Transfers with steps: {n}',
    luggageStepsUnknown: 'Transfers where lifts are not checked: {n}',
    luggageLevels: 'Level changes: {n}',
    luggageLevelsUnknown: 'Transfers with unknown level changes: {n}',
    luggageWalking: 'Walking time at transfers not known',
    addToTrip: 'Add to the pass comparison',
    addedToTrip: 'Added to the trip of the comparison.',
    openTrip: 'Open the comparison',
  },
};

export const PASS_COPY: Readonly<Record<Locale, PassCopy>> = { 'zh-CN': ZH, ja: JA, en: EN };

export function yen(amount: number): string {
  return amount.toLocaleString('en-US');
}
