/**
 * Trilingual copy for SENKIRO Route and ordinary fares (D-05, spec §6.6).
 * Every locale satisfies {@link RouteCopy}, so a missing string is a type error. Wording
 * follows spec §6: frequency durations never show a clock time, transfer allowances are
 * always «estimates, not measured walking times», and an unknown total never shows money.
 */
import type {
  FareQuoteStatus,
  Locale,
  RouteSortStrategy,
  RouteTransferLeg,
  SurchargeType,
  UnpricedFareQuoteStatus,
} from '@senkiro/contracts';

export interface RouteCopy {
  picker: {
    hint: string;
    kind: { area: string; complex: string; station: string };
    noMatch: string;
    loading: string;
    clear: string;
    areaMembers: string;
    complexMembers: string;
    legacyText: string;
    unresolved: string;
    regionCleared: string;
    stationOnly: string;
  };
  form: {
    date: string;
    time: string;
    timeMode: string;
    modes: { depart: string; arrive: string; any: string };
    ticket: string;
    tickets: { ic: string; paper: string };
    replan: string;
    lookup: string;
    plan: string;
    /** Direct trains from an operator's published timetable. */
    timetable: string;
  };
  state: {
    engineMissing: string;
    demoBanner: string;
    needPlaces: string;
    samePlace: string;
    planning: string;
    regionUnsupported: string;
    status: {
      NO_ROUTE: string;
      INVALID_QUERY: string;
      UNSUPPORTED_REGION: string;
      MISSING_DATA: string;
    };
    reason: string;
    error: string;
    planChanged: string;
    dismiss: string;
    openTimetable: string;
  };
  sort: { label: string; options: Record<RouteSortStrategy, string>; stepFreeNote: string };
  card: {
    results: string;
    areaComparison: string;
    duration: string;
    headwayAll: string;
    headwayFirst: string;
    headwayUnknown: string;
    range: string;
    direct: string;
    transfers: string;
    gates: string;
    fareUnknown: string;
    farePending: string;
    stepFree: { yes: string; unknown: string; no: string };
    endpointFrom: string;
    endpointTo: string;
    nature: { frequency: string; timetable: string; demo_synthetic: string };
    /** Short mark that tells real train times from estimates at a glance. */
    precision: { frequency: string; timetable: string; demo_synthetic: string };
    /** Times of an itinerary whose every ride is a real train. */
    times: string;
    shinkansen: string;
    surcharge: string;
    expand: string;
    collapse: string;
    operators: string;
    /** Accessible name of the itinerary card's line-symbol strip. */
    lines: string;
    rank: string;
  };
  leg: {
    timeline: string;
    through: string;
    rideMinutes: string;
    rideMinutesNoHeadway: string;
    board: string;
    alight: string;
    stops: string;
    showStops: string;
    transferAt: string;
    transferBetween: string;
    gateType: Record<RouteTransferLeg['gateType'], string>;
    gatePasses: string;
    gatePassesUnknown: string;
    levelChanges: string;
    levelChangesUnknown: string;
    allowance: string;
    basis: Record<RouteTransferLeg['allowanceBasis'], string>;
    openTour: string;
    tourHint: string;
    warnings: string;
  };
  seats: {
    heading: string;
    required: string;
    optional: string;
    none: string;
    unverified: string;
    unsupported: string;
    repricing: string;
    error: string;
    /**
     * Labels of the add-on products this UI knows. Deliberately NOT exhaustive: when the
     * contract adds a `SurchargeType` (e.g. CR-01's hinotori tiers) before its copy lands
     * here, `surchargeLabel` shows the raw product ID instead of breaking the build or
     * rendering nothing.
     */
    products: Readonly<Partial<Record<SurchargeType, string>>>;
  };
  fare: {
    heading: string;
    total: string;
    yen: string;
    status: Record<FareQuoteStatus, string>;
    unpriced: Record<UnpricedFareQuoteStatus, string>;
    article: string;
    official: string;
    version: string;
    versionUnknown: string;
    validFrom: string;
    validFromUnknown: string;
    disclaimers: string;
    openOrdinaryFare: string;
    expandAll: string;
    noTree: string;
    component: string;
  };
  tickets: {
    heading: string;
    submit: string;
    quoting: string;
    needStations: string;
    paths: string;
  };
}

const ZH: RouteCopy = {
  picker: {
    hint: '输入站名、复合体或商圈（中文 / 日文 / 假名 / 英文 / 站号），用 ↑↓ 选择、Enter 确定',
    kind: { area: '商圈', complex: '车站复合体', station: '车站' },
    noMatch: '没有匹配的地点',
    loading: '正在载入站点目录…',
    clear: '清除{label}',
    areaMembers: '{n} 个车站 · 只表示可选起终点，不表示站间可步行',
    complexMembers: '{n} 个车站',
    legacyText: '链接里的「{text}」不是站点标识，请从列表中重新选择。',
    unresolved: '找不到此地点，请重新选择。',
    regionCleared: '已清除其他地区的地点，请在当前地区重新选择。',
    stationOnly: '普通运价仅支持具体车站。',
  },
  form: {
    date: '日期',
    time: '时间',
    timeMode: '时间条件',
    modes: { depart: '出发', arrive: '到达', any: '不指定时间' },
    ticket: '票种',
    tickets: { ic: 'IC 卡', paper: '纸质车票' },
    replan: '重新规划',
    lookup: '查询内容',
    plan: '路线与票价',
    timetable: '真实时刻表',
  },
  state: {
    engineMissing: '路线引擎尚未接入。接线完成前，这里不显示任何路线、时刻或票价，也不会编造。',
    demoBanner: '演示数据：以下路线与票价来自测试夹具，不是真实运营信息，不能用于出行。',
    needPlaces: '选择起点和终点后开始规划。',
    samePlace: '起点和终点相同。',
    planning: '正在规划…',
    regionUnsupported: '{region}暂不支持路线规划（Phase 2 只覆盖关西）。',
    status: {
      NO_ROUTE: '没有找到方案',
      INVALID_QUERY: '查询无效',
      UNSUPPORTED_REGION: '该地区暂不支持',
      MISSING_DATA: '数据不足，无法规划',
    },
    reason: '原因：{reason}',
    error: '路线引擎出错：{error}',
    planChanged: '链接中的方案已不在新的结果里（数据或条件已变化），已取消展开。',
    dismiss: '知道了',
    openTimetable: '按真实时刻表查直达车',
  },
  sort: {
    label: '方案排序',
    options: {
      fastest: '最快',
      cheapest: '最便宜',
      fewest_transfers: '换乘最少',
      step_free: '换乘无台阶',
    },
    stepFreeNote:
      '「换乘无台阶」只统计换乘：起终站进出站是否无台阶并未核实。换乘有台阶的方案不列出，未核实的排在后面。',
  },
  card: {
    results: '{n} 个方案',
    areaComparison: '四类方案与实际乘车站',
    duration: '约 {min} 分',
    headwayAll: '每 {h} 分一班',
    headwayFirst: '首段每 {h} 分一班',
    headwayUnknown: '发车间隔未知',
    range: '按发车间隔估算 {min}–{max} 分',
    direct: '直达',
    transfers: '换乘 {n} 次',
    gates: '过闸 {n} 次',
    fareUnknown: '票价无法确定',
    farePending: '票价尚未计算',
    stepFree: { yes: '换乘无台阶', unknown: '换乘无台阶信息未核实', no: '换乘有台阶' },
    endpointFrom: '从 {station} 出发',
    endpointTo: '到达 {station}',
    nature: {
      frequency: '官方标准所要时分 + 发车间隔估算，非逐班时刻',
      timetable: '逐班时刻',
      demo_synthetic: '演示时刻（合成）',
    },
    precision: { frequency: '按间隔估算', timetable: '真实班次', demo_synthetic: '演示' },
    times: '{dep} 发车 → {arr} 到达',
    shinkansen: '新干线',
    surcharge: '需特急 / 座席券',
    expand: '展开方案详情',
    collapse: '收起方案详情',
    operators: '运营商',
    lines: '乘坐线路',
    rank: '方案 {n}',
  },
  leg: {
    timeline: '行程',
    through: '直通运行',
    rideMinutes: '约 {min} 分（每 {h} 分一班）',
    rideMinutesNoHeadway: '约 {min} 分（发车间隔未知）',
    board: '{station} 上车',
    alight: '{station} 下车',
    stops: '途经 {n} 站',
    showStops: '显示停站',
    transferAt: '在 {station} 换乘',
    transferBetween: '{from} → {to} 换乘',
    gateType: {
      same_station: '同站换乘',
      in_gate: '闸内换乘',
      out_of_gate: '出闸换乘',
      unknown: '换乘方式未核实',
    },
    gatePasses: '过闸 {n} 次',
    gatePassesUnknown: '过闸次数未核实',
    levelChanges: '换层 {n} 次',
    levelChangesUnknown: '换层次数未核实',
    allowance: '换乘预留约 {min} 分（估算，非实测步行时间）',
    basis: {
      'hub-profile': '依据站内换乘画像推算',
      interchange: '依据换乘登记推算',
      'same-station': '同站换乘的默认预留',
      default: '无站内资料时的默认预留',
    },
    openTour: '查看站内 3D/2D 换乘导览',
    tourHint: '在右侧打开站内模型，预填这次换乘的起终点',
    warnings: '注意事项',
  },
  seats: {
    heading: '座席与附加产品',
    required: '必选（多选一）',
    optional: '可选',
    none: '这段乘车不需要附加产品',
    unverified: '这段列车的附加产品未核实',
    unsupported: '需另购系统无法表示的票（{products}），这段的票价无法确定',
    repricing: '正在按新的座席重新计算票价…',
    error: '重新计算失败：{error}',
    products: {
      none: '不购买',
      limited_express_non_reserved: '特急 · 自由席',
      limited_express_reserved: '特急 · 指定席',
      green_car: '绿色车厢',
      gran_class: 'Gran Class',
      privace: '阪急 PRiVACE',
      premium_car: '京阪 Premium Car',
      kintetsu_limited_express: '近铁特急券',
      // CR-01: the legacy value names no seat tier; the fare packs refuse it.
      hinotori: 'ひのとり（未指定车厢档位）',
      hinotori_regular: 'ひのとり 标准车厢（Regular）',
      hinotori_premium: 'ひのとり 高级车厢（Premium）',
      a_seat: '新快速 A 座席',
    },
  },
  fare: {
    heading: '费用拆解',
    total: '合计',
    yen: '{yen} 日元',
    status: {
      OK: '已计价',
      NOT_APPLICABLE: '不适用',
      MISSING_DATA: '数据缺失',
      UNSUPPORTED: '不支持',
      STALE_RULE: '规则已过期',
      ERROR: '计算出错',
    },
    unpriced: {
      NOT_APPLICABLE: '所选车票不适用于这段行程。请选择其他票种或方案。',
      MISSING_DATA: '缺少这段行程所需的运价资料。请查看其他方案，或向运营方确认。',
      UNSUPPORTED: '当前规则未覆盖这段行程或所选车票。请换用其他票种或方案，或向运营方确认。',
      STALE_RULE: '已收录的规则不适用于所选日期。请核对出行日期，或向运营方确认当日票价。',
      ERROR: '这次未能完成运价计算。请重试，或查看其他方案。',
    },
    article: '条文 {ref}',
    official: '官方规则页面',
    version: '规则版本 {version}',
    versionUnknown: '规则版本未登记',
    validFrom: '生效日 {date}',
    validFromUnknown: '生效日未登记',
    disclaimers: '说明',
    openOrdinaryFare: '查看普通运价',
    expandAll: '全部展开',
    noTree: '没有可展开的计价明细。',
    component: '运价组件',
  },
  tickets: {
    heading: '普通运价',
    submit: '计算票价',
    quoting: '正在计算…',
    needStations: '请选择起点车站和终点车站。',
    paths: '实际经路与计费经路不同：{summary}',
  },
};

const JA: RouteCopy = {
  picker: {
    hint: '駅名・駅複合体・エリアを入力（日本語 / かな / 中国語 / 英語 / 駅番号）。↑↓ で選び Enter で決定',
    kind: { area: 'エリア', complex: '駅複合体', station: '駅' },
    noMatch: '該当する場所がありません',
    loading: '駅一覧を読み込み中…',
    clear: '{label}をクリア',
    areaMembers: '{n} 駅 · 出発地・目的地の候補であり、駅間の徒歩連絡を意味しません',
    complexMembers: '{n} 駅',
    legacyText: 'リンクの「{text}」は駅 ID ではありません。一覧から選び直してください。',
    unresolved: '場所が見つかりません。選び直してください。',
    regionCleared: '別の地域の地点を解除しました。現在の地域で選び直してください。',
    stationOnly: '普通運賃は個別の駅のみ指定できます。',
  },
  form: {
    date: '日付',
    time: '時刻',
    timeMode: '時刻の条件',
    modes: { depart: '出発', arrive: '到着', any: '指定しない' },
    ticket: '券種',
    tickets: { ic: 'IC カード', paper: '紙のきっぷ' },
    replan: '再検索',
    lookup: '検索内容',
    plan: '経路と運賃',
    timetable: '実際の時刻表',
  },
  state: {
    engineMissing:
      '経路エンジンはまだ接続されていません。接続されるまで経路・時刻・運賃は表示せず、作りもしません。',
    demoBanner:
      'デモデータ：以下の経路と運賃はテスト用の仮データで、実際の運行情報ではありません。',
    needPlaces: '出発地と目的地を選ぶと検索します。',
    samePlace: '出発地と目的地が同じです。',
    planning: '検索中…',
    regionUnsupported: '{region}の経路検索には未対応です（Phase 2 は関西のみ）。',
    status: {
      NO_ROUTE: '経路が見つかりません',
      INVALID_QUERY: '検索条件が無効です',
      UNSUPPORTED_REGION: 'この地域は未対応です',
      MISSING_DATA: 'データ不足のため検索できません',
    },
    reason: '理由：{reason}',
    error: '経路エンジンのエラー：{error}',
    planChanged:
      'リンクの経路は新しい結果にありません（データや条件が変わりました）。展開を解除しました。',
    dismiss: '閉じる',
    openTimetable: '実際の時刻表で直通列車を調べる',
  },
  sort: {
    label: '並び替え',
    options: {
      fastest: '早い順',
      cheapest: '安い順',
      fewest_transfers: '乗換回数順',
      step_free: '乗換の段差なし',
    },
    stepFreeNote:
      '「乗換の段差なし」は乗換だけを見ています。出発駅・到着駅の出入りに段差がないかは未確認です。段差のある乗換を含む経路は除き、未確認の経路は後ろに並べます。',
  },
  card: {
    results: '{n} 件の経路',
    areaComparison: '4つの経路と実際の乗降駅',
    duration: '約 {min} 分',
    headwayAll: '{h} 分間隔',
    headwayFirst: '最初の列車は {h} 分間隔',
    headwayUnknown: '運転間隔不明',
    range: '運転間隔から推定 {min}–{max} 分',
    direct: '乗換なし',
    transfers: '乗換 {n} 回',
    gates: '改札 {n} 回',
    fareUnknown: '運賃を確定できません',
    farePending: '運賃は未計算です',
    stepFree: { yes: '乗換は段差なし', unknown: '乗換の段差情報は未確認', no: '乗換に段差あり' },
    endpointFrom: '{station}から出発',
    endpointTo: '{station}に到着',
    nature: {
      frequency: '公式の標準所要時間＋運転間隔による推定（個別の列車時刻ではありません）',
      timetable: '個別の列車時刻',
      demo_synthetic: 'デモ用の合成時刻',
    },
    precision: { frequency: '間隔による概算', timetable: '実際の時刻表', demo_synthetic: 'デモ' },
    times: '{dep} 発 → {arr} 着',
    shinkansen: '新幹線',
    surcharge: '特急券・座席券が必要',
    expand: '経路の詳細を開く',
    collapse: '経路の詳細を閉じる',
    operators: '事業者',
    lines: '利用路線',
    rank: '経路 {n}',
  },
  leg: {
    timeline: '行程',
    through: '直通運転',
    rideMinutes: '約 {min} 分（{h} 分間隔）',
    rideMinutesNoHeadway: '約 {min} 分（運転間隔不明）',
    board: '{station}で乗車',
    alight: '{station}で下車',
    stops: '{n} 駅に停車',
    showStops: '停車駅を表示',
    transferAt: '{station}で乗換',
    transferBetween: '{from} → {to} 乗換',
    gateType: {
      same_station: '同一駅での乗換',
      in_gate: '改札内乗換',
      out_of_gate: '改札外乗換',
      unknown: '乗換方法は未確認',
    },
    gatePasses: '改札 {n} 回',
    gatePassesUnknown: '改札の回数は未確認',
    levelChanges: '階の移動 {n} 回',
    levelChangesUnknown: '階の移動回数は未確認',
    allowance: '乗換の余裕 約 {min} 分（推定・実測の徒歩時間ではありません）',
    basis: {
      'hub-profile': '駅構内の乗換プロファイルから推定',
      interchange: '乗換登録から推定',
      'same-station': '同一駅乗換の既定値',
      default: '構内資料がない場合の既定値',
    },
    openTour: '駅構内の 3D/2D 乗換案内を見る',
    tourHint: '右側に駅構内モデルを開き、この乗換の出発地と目的地を入れておきます',
    warnings: '注意',
  },
  seats: {
    heading: '座席と追加料金',
    required: '必須（いずれか一つ）',
    optional: '任意',
    none: 'この乗車に追加料金は不要です',
    unverified: 'この列車の追加料金は未確認です',
    unsupported: '表現できない券（{products}）が必要なため、この区間の運賃は確定できません',
    repricing: '選んだ座席で運賃を再計算中…',
    error: '再計算に失敗しました：{error}',
    products: {
      none: '購入しない',
      limited_express_non_reserved: '特急・自由席',
      limited_express_reserved: '特急・指定席',
      green_car: 'グリーン車',
      gran_class: 'グランクラス',
      privace: '阪急 PRiVACE',
      premium_car: '京阪プレミアムカー',
      kintetsu_limited_express: '近鉄特急券',
      hinotori: 'ひのとり（座席区分未指定）',
      hinotori_regular: 'ひのとり レギュラー車両',
      hinotori_premium: 'ひのとり プレミアム車両',
      a_seat: '新快速 Aシート',
    },
  },
  fare: {
    heading: '運賃の内訳',
    total: '合計',
    yen: '{yen} 円',
    status: {
      OK: '計算済み',
      NOT_APPLICABLE: '対象外',
      MISSING_DATA: 'データ不足',
      UNSUPPORTED: '未対応',
      STALE_RULE: '規則の期限切れ',
      ERROR: '計算エラー',
    },
    unpriced: {
      NOT_APPLICABLE: '選んだきっぷはこの区間に適用されません。別の券種や経路を選んでください。',
      MISSING_DATA:
        'この経路の計算に必要な運賃資料が不足しています。別の経路を探すか、鉄道会社にご確認ください。',
      UNSUPPORTED:
        '現在の運賃規則ではこの経路や券種に対応していません。別の券種や経路を試すか、鉄道会社にご確認ください。',
      STALE_RULE:
        '収録済みの運賃規則は指定日に適用されません。乗車日を確認するか、当日の運賃を鉄道会社にご確認ください。',
      ERROR: '運賃を計算できませんでした。もう一度試すか、別の経路を選んでください。',
    },
    article: '条文 {ref}',
    official: '公式の規則ページ',
    version: '規則版 {version}',
    versionUnknown: '規則版は未登録',
    validFrom: '施行日 {date}',
    validFromUnknown: '施行日は未登録',
    disclaimers: '注記',
    openOrdinaryFare: '普通運賃を見る',
    expandAll: 'すべて開く',
    noTree: '展開できる内訳はありません。',
    component: '運賃の構成要素',
  },
  tickets: {
    heading: '普通運賃',
    submit: '運賃を計算',
    quoting: '計算中…',
    needStations: '出発駅と到着駅を選んでください。',
    paths: '実際の経路と運賃計算経路が異なります：{summary}',
  },
};

const EN: RouteCopy = {
  picker: {
    hint: 'Type a station, station complex or area (English / Japanese / kana / Chinese / station number). Use ↑↓ and Enter to choose.',
    kind: { area: 'Area', complex: 'Station complex', station: 'Station' },
    noMatch: 'No matching place',
    loading: 'Loading the station list…',
    clear: 'Clear {label}',
    areaMembers: '{n} stations · candidate start or end points only, not a walking link',
    complexMembers: '{n} stations',
    legacyText: '"{text}" in the link is not a station ID. Choose a place from the list.',
    unresolved: 'Place unavailable. Choose it again.',
    regionCleared:
      'Places outside this region were cleared. Choose new places in the current region.',
    stationOnly: 'Ordinary fares require individual stations.',
  },
  form: {
    date: 'Date',
    time: 'Time',
    timeMode: 'Time condition',
    modes: { depart: 'Depart', arrive: 'Arrive', any: 'Any time' },
    ticket: 'Ticket',
    tickets: { ic: 'IC card', paper: 'Paper ticket' },
    replan: 'Search again',
    lookup: 'Search for',
    plan: 'Routes and fares',
    timetable: 'Real timetable',
  },
  state: {
    engineMissing:
      'The route engine is not connected yet. Until it is, no routes, times or fares are shown — and none are made up.',
    demoBanner:
      'Demo data: the routes and fares below come from a test fixture, not from real operations. Do not travel by them.',
    needPlaces: 'Choose an origin and a destination to plan.',
    samePlace: 'Origin and destination are the same.',
    planning: 'Planning…',
    regionUnsupported:
      'Route planning is not available for {region} yet (Phase 2 covers Kansai only).',
    status: {
      NO_ROUTE: 'No route found',
      INVALID_QUERY: 'Invalid query',
      UNSUPPORTED_REGION: 'Region not supported',
      MISSING_DATA: 'Not enough data to plan',
    },
    reason: 'Reason: {reason}',
    error: 'Route engine error: {error}',
    planChanged:
      'The itinerary in the link is no longer in the results (data or conditions changed), so it was closed.',
    dismiss: 'Dismiss',
    openTimetable: 'Look up direct trains in a real timetable',
  },
  sort: {
    label: 'Sort itineraries',
    options: {
      fastest: 'Fastest',
      cheapest: 'Cheapest',
      fewest_transfers: 'Fewest transfers',
      step_free: 'Step-free transfers',
    },
    stepFreeNote:
      '"Step-free transfers" only looks at transfers: whether entering the first station and leaving the last one is step-free has not been verified. Itineraries with a stepped transfer are left out; unverified ones come last.',
  },
  card: {
    results: '{n} itineraries',
    areaComparison: 'Four services and their actual stations',
    duration: 'About {min} min',
    headwayAll: 'every {h} min',
    headwayFirst: 'first train every {h} min',
    headwayUnknown: 'headway unknown',
    range: 'estimated from headways: {min}–{max} min',
    direct: 'No transfer',
    transfers: '{n} transfers',
    gates: '{n} ticket gates',
    fareUnknown: 'Fare cannot be determined',
    farePending: 'Fare not calculated yet',
    stepFree: {
      yes: 'Step-free transfers',
      unknown: 'Transfer step-free access unverified',
      no: 'Transfer has steps',
    },
    endpointFrom: 'Departs from {station}',
    endpointTo: 'Arrives at {station}',
    nature: {
      frequency: 'Official standard running times + headway estimate, not individual departures',
      timetable: 'Individual departures',
      demo_synthetic: 'Synthetic demo times',
    },
    precision: { frequency: 'Estimated', timetable: 'Real train times', demo_synthetic: 'Demo' },
    times: '{dep} → {arr}',
    shinkansen: 'Shinkansen',
    surcharge: 'Limited-express / seat ticket needed',
    expand: 'Show itinerary details',
    collapse: 'Hide itinerary details',
    operators: 'Operators',
    lines: 'Lines ridden',
    rank: 'Itinerary {n}',
  },
  leg: {
    timeline: 'Journey',
    through: 'Through service',
    rideMinutes: 'About {min} min (every {h} min)',
    rideMinutesNoHeadway: 'About {min} min (headway unknown)',
    board: 'Board at {station}',
    alight: 'Get off at {station}',
    stops: 'Calls at {n} stations',
    showStops: 'Show stops',
    transferAt: 'Transfer at {station}',
    transferBetween: 'Transfer {from} → {to}',
    gateType: {
      same_station: 'Same-station transfer',
      in_gate: 'Transfer inside the gates',
      out_of_gate: 'Transfer outside the gates',
      unknown: 'Transfer type unverified',
    },
    gatePasses: '{n} ticket gates',
    gatePassesUnknown: 'Number of ticket gates unverified',
    levelChanges: '{n} level changes',
    levelChangesUnknown: 'Number of level changes unverified',
    allowance: 'Transfer allowance about {min} min (estimate, not a measured walking time)',
    basis: {
      'hub-profile': 'estimated from the in-station transfer profile',
      interchange: 'estimated from the interchange record',
      'same-station': 'default for a same-station transfer',
      default: 'default when no in-station data exists',
    },
    openTour: 'Open the in-station 3D/2D transfer guide',
    tourHint: 'Opens the station model on the right with this transfer filled in',
    warnings: 'Notes',
  },
  seats: {
    heading: 'Seats and add-ons',
    required: 'Required (choose one)',
    optional: 'Optional',
    none: 'No add-on is needed for this ride',
    unverified: 'Add-ons for this train have not been verified',
    unsupported:
      'Needs a ticket SENKIRO cannot represent ({products}), so this ride cannot be priced',
    repricing: 'Re-pricing with the chosen seats…',
    error: 'Re-pricing failed: {error}',
    products: {
      none: 'None',
      limited_express_non_reserved: 'Limited express · non-reserved',
      limited_express_reserved: 'Limited express · reserved',
      green_car: 'Green Car',
      gran_class: 'Gran Class',
      privace: 'Hankyu PRiVACE',
      premium_car: 'Keihan Premium Car',
      kintetsu_limited_express: 'Kintetsu limited express',
      hinotori: 'Hinotori (seat tier not specified)',
      hinotori_regular: 'Hinotori Regular car',
      hinotori_premium: 'Hinotori Premium car',
      a_seat: 'Special Rapid A-Seat',
    },
  },
  fare: {
    heading: 'Fare breakdown',
    total: 'Total',
    yen: '¥{yen}',
    status: {
      OK: 'Priced',
      NOT_APPLICABLE: 'Not applicable',
      MISSING_DATA: 'Missing data',
      UNSUPPORTED: 'Not supported',
      STALE_RULE: 'Rule expired',
      ERROR: 'Calculation error',
    },
    unpriced: {
      NOT_APPLICABLE:
        'This fare does not apply to the selected journey. Try another ticket type or itinerary.',
      MISSING_DATA:
        'Some fare data for this journey is missing. Check another itinerary or confirm the fare with the operator.',
      UNSUPPORTED:
        'The available rules do not cover this journey or ticket type. Try another ticket or itinerary, or check with the operator.',
      STALE_RULE:
        'The available fare rules do not cover the travel date. Check the date or confirm the fare with the operator.',
      ERROR: 'The fare calculation failed. Try again or check another itinerary.',
    },
    article: 'Article {ref}',
    official: 'Official rule page',
    version: 'Rule version {version}',
    versionUnknown: 'Rule version not recorded',
    validFrom: 'In force from {date}',
    validFromUnknown: 'Start date not recorded',
    disclaimers: 'Notes',
    openOrdinaryFare: 'View ordinary fare',
    expandAll: 'Expand all',
    noTree: 'No priced details to expand.',
    component: 'Fare component',
  },
  tickets: {
    heading: 'Ordinary fare',
    submit: 'Calculate fare',
    quoting: 'Calculating…',
    needStations: 'Choose an origin station and a destination station.',
    paths: 'The billed route differs from the route travelled: {summary}',
  },
};

export const ROUTE_COPY: Readonly<Record<Locale, RouteCopy>> = { 'zh-CN': ZH, ja: JA, en: EN };

/**
 * Localised label of an add-on product, or the raw product ID when this locale has no copy
 * for it (a newer contract value, or anything unexpected from the engine).
 */
export function surchargeLabel(copy: RouteCopy, product: string): string {
  const known: Readonly<Record<string, string | undefined>> = copy.seats.products;
  return Object.hasOwn(known, product) ? (known[product] ?? product) : product;
}
