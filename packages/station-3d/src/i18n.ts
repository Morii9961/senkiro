/**
 * UI strings of the station engine in the three first-class locales (decision D-05).
 * Only interface wording lives here; entity names always come from the data through
 * `resolveLocalizedName`, never from translation.
 */
import {
  type Locale,
  type LocalizedNames,
  type PassageWay,
  resolveLocalizedName,
  type StationLinkKind,
  type StationPaidAreaReason,
  type StationPlaceKind,
} from '@senkiro/contracts';

const STRINGS = {
  viewMode: { 'zh-CN': '视图', ja: '表示', en: 'View' },
  focus: { 'zh-CN': '定位至此', ja: 'ここに移動', en: 'Focus here' },
  resetView: { 'zh-CN': '重置视角', ja: '視点をリセット', en: 'Reset view' },
  unknown: { 'zh-CN': '未知', ja: '不明', en: 'Unknown' },
  unverified: { 'zh-CN': '未核实', ja: '未確認', en: 'Unverified' },
  floor: { 'zh-CN': '楼层', ja: 'フロア', en: 'Floor' },
  floors: { 'zh-CN': '楼层', ja: 'フロア', en: 'Floors' },
  allFloors: { 'zh-CN': '全部楼层', ja: '全フロア', en: 'All floors' },
  enterFullscreen: {
    'zh-CN': '全屏探索车站',
    ja: '駅を全画面で探索',
    en: 'Explore station in full screen',
  },
  exitFullscreen: { 'zh-CN': '退出全屏', ja: '全画面を終了', en: 'Exit full screen' },
  enterPlatform3d: {
    'zh-CN': '进入该站台 3D 实景',
    ja: 'このホームの 3D 実景へ',
    en: 'See this platform in 3D',
  },
  exploded: { 'zh-CN': '分层展开', ja: '階層を展開', en: 'Explode levels' },
  view2d: { 'zh-CN': '平面图', ja: '平面図', en: 'Plan' },
  view3d: { 'zh-CN': '3D', ja: '3D', en: '3D' },
  north: { 'zh-CN': '北', ja: '北', en: 'N' },
  planPlaces: { 'zh-CN': '本层地点', ja: 'このフロアの施設', en: 'Places on this floor' },
  planHelp: {
    'zh-CN': '滚轮缩放 · 拖动平移 · 双击复位',
    ja: 'ホイールで拡大縮小 · ドラッグで移動 · ダブルクリックで全体表示',
    en: 'Scroll to zoom · Drag to pan · Double-click to reset',
  },
  planSchematic: {
    'zh-CN': '示意图，坐标非实测。',
    ja: '模式図です。座標は実測ではありません。',
    en: 'Schematic plan. Coordinates are not surveyed.',
  },
  mapLegend: { 'zh-CN': '图例', ja: '凡例', en: 'Legend' },
  transfers: { 'zh-CN': '换乘', ja: '乗換', en: 'Transfers' },
  derivedSchematic: { 'zh-CN': '推导 · 示意', ja: '派生・示意', en: 'Derived · schematic' },
  schematicPassage: {
    'zh-CN': '通道（走向示意）',
    ja: '通路（経路は模式図）',
    en: 'Passage (schematic alignment)',
  },
  section: { 'zh-CN': '区段', ja: '区画', en: 'Section' },
  northUnknown: {
    'zh-CN': '方位未核实',
    ja: '方位は未確認',
    en: 'Orientation not established',
  },
  schematicNote: {
    'zh-CN': '示意图：坐标与尺寸为示意，非实测；各分栏间距离不按比例。',
    ja: '模式図：座標と寸法は模式的で実測ではありません。パネル間の距離は縮尺どおりではありません。',
    en: 'Schematic: coordinates and sizes are not surveyed; distances between panels are not to scale.',
  },
  route: { 'zh-CN': '站内路线', ja: '構内ルート', en: 'Indoor route' },
  from: { 'zh-CN': '起点', ja: '出発', en: 'From' },
  departure: { 'zh-CN': '出发', ja: '出発', en: 'Start' },
  arrival: { 'zh-CN': '到达', ja: '到着', en: 'Arrival' },
  to: { 'zh-CN': '终点', ja: '到着', en: 'To' },
  choosePlace: { 'zh-CN': '选择地点…', ja: '場所を選択…', en: 'Choose a place…' },
  routePrefillIgnored: {
    'zh-CN': '链接中的换乘起终点不属于本站模型，已忽略。',
    ja: 'リンクの乗換の出発地・目的地はこの駅のモデルにないため、無視しました。',
    en: 'The transfer endpoints in the link are not part of this station model, so they were ignored.',
  },
  standardMode: { 'zh-CN': '标准', ja: '標準', en: 'Standard' },
  elevatorMode: { 'zh-CN': '只走电梯', ja: 'エレベーターのみ', en: 'Elevators only' },
  publicAccess: {
    'zh-CN': '公共通道及出入口',
    ja: '共用通路・出入口',
    en: 'Public passages and entrances',
  },
  verticalMoves: { 'zh-CN': '升降设施', ja: '昇降設備', en: 'Vertical facilities' },
  unmeasuredWalk: {
    'zh-CN': '距离 · 步行时间：未知（无实测数据）',
    ja: '距離・徒歩時間：不明（実測データなし）',
    en: 'Distance and walking time: unknown (unmeasured)',
  },
  showGuide: { 'zh-CN': '展开导视', ja: '案内を表示', en: 'Show guide' },
  hideGuide: { 'zh-CN': '收起导视', ja: '案内を閉じる', en: 'Hide guide' },
  axon: { 'zh-CN': '轴测', ja: '軸測図', en: 'Axonometric' },
  explodedState: { 'zh-CN': '展开', ja: '展開', en: 'Exploded' },
  routeLine: { 'zh-CN': '路线', ja: 'ルート', en: 'Route' },
  zoomIn: { 'zh-CN': '放大', ja: '拡大', en: 'Zoom in' },
  zoomOut: { 'zh-CN': '缩小', ja: '縮小', en: 'Zoom out' },
  setStart: { 'zh-CN': '设为起点', ja: '出発に設定', en: 'Set as start' },
  setEnd: { 'zh-CN': '设为终点', ja: '到着に設定', en: 'Set as destination' },
  showFloor: { 'zh-CN': '显示此层', ja: 'このフロアを表示', en: 'Show this floor' },
  operator: { 'zh-CN': '运营方', ja: '事業者', en: 'Operator' },
  browseSteps: { 'zh-CN': '逐步查看', ja: 'ステップを表示', en: 'Walk through' },
  stepFreeMode: { 'zh-CN': '无台阶', ja: '段差なし', en: 'Step-free' },
  search: { 'zh-CN': '查找路线', ja: 'ルート検索', en: 'Find route' },
  clear: { 'zh-CN': '清除', ja: 'クリア', en: 'Clear' },
  swap: { 'zh-CN': '交换', ja: '入れ替え', en: 'Swap' },
  gatePasses: { 'zh-CN': '通过闸机', ja: '改札通過', en: 'Gates passed' },
  levelChanges: { 'zh-CN': '换层', ja: '階移動', en: 'Floor changes' },
  steps: { 'zh-CN': '步骤', ja: 'ステップ', en: 'Steps' },
  previousStep: { 'zh-CN': '上一步', ja: '前のステップ', en: 'Previous step' },
  nextStep: { 'zh-CN': '下一步', ja: '次のステップ', en: 'Next step' },
  distance: { 'zh-CN': '距离', ja: '距離', en: 'Distance' },
  duration: { 'zh-CN': '用时', ja: '所要時間', en: 'Walking time' },
  inferredLinks: { 'zh-CN': '推断连接', ja: '推定接続', en: 'Inferred links' },
  unconfirmedStepFree: {
    'zh-CN': '无台阶未核实',
    ja: '段差なし未確認',
    en: 'Step-free not confirmed',
  },
  noRoute: { 'zh-CN': '未找到路线', ja: 'ルートが見つかりません', en: 'No route found' },
  'reason.unknown-place': {
    'zh-CN': '地点不在此枢纽模型中。',
    ja: 'この拠点モデルにない場所です。',
    en: 'The place is not part of this hub model.',
  },
  'reason.unreachable': {
    'zh-CN': '已核实模型中不存在可行路线（不穿越车道，不经未核实的跨社闸内连络）。',
    ja: '確認済みモデル内に経路がありません（車路や未確認の他社連絡は通りません）。',
    en: 'No route in the verified model (roadways and unverified cross-operator links are never used).',
  },
  'reason.step-free-unavailable': {
    'zh-CN': '仅能经由楼梯、扶梯或有台阶的通道到达。',
    ja: '階段・エスカレーター・段差のある通路でのみ到達できます。',
    en: 'Reachable only by stairs, escalators or links with steps.',
  },
  details: { 'zh-CN': '设施详情', ja: '施設の詳細', en: 'Details' },
  sources: { 'zh-CN': '来源', ja: '出典', en: 'Sources' },
  showSources: { 'zh-CN': '查看来源', ja: '出典を見る', en: 'View sources' },
  close: { 'zh-CN': '关闭', ja: '閉じる', en: 'Close' },
  fareZone: { 'zh-CN': '区域', ja: '区域', en: 'Fare zone' },
  paid: { 'zh-CN': '闸内', ja: '改札内', en: 'Paid area' },
  unpaid: { 'zh-CN': '闸外', ja: '改札外', en: 'Unpaid area' },
  roadway: { 'zh-CN': '车道（不可步行）', ja: '車路（歩行不可）', en: 'Roadway (not walkable)' },
  sameTrack: { 'zh-CN': '同一股道', ja: '同じ線路', en: 'Same track as' },
  trackEnd: { 'zh-CN': '尽头线', ja: '行き止まり', en: 'Track ends here' },
  stepFree: { 'zh-CN': '无台阶', ja: '段差なし', en: 'Step-free' },
  yes: { 'zh-CN': '是', ja: 'はい', en: 'Yes' },
  no: { 'zh-CN': '否', ja: 'いいえ', en: 'No' },
  geometry: { 'zh-CN': '几何', ja: '形状', en: 'Geometry' },
  'geometry.verified': { 'zh-CN': '实测', ja: '実測', en: 'Surveyed' },
  'geometry.schematic': { 'zh-CN': '示意', ja: '模式', en: 'Schematic' },
  'geometry.unknown': { 'zh-CN': '未知', ja: '不明', en: 'Unknown' },
  connection: { 'zh-CN': '连接', ja: '接続', en: 'Connection' },
  'connection.verified': { 'zh-CN': '已核实', ja: '確認済み', en: 'Verified' },
  'connection.inferred': { 'zh-CN': '推断', ja: '推定', en: 'Inferred' },
  tracks: { 'zh-CN': '番线', ja: '番線', en: 'Tracks' },
  towards: { 'zh-CN': '方向', ja: '方面', en: 'Towards' },
  platformDoors: { 'zh-CN': '站台门', ja: 'ホームドア', en: 'Platform doors' },
  'doors.installed': { 'zh-CN': '已设置', ja: '設置済み', en: 'Installed' },
  'doors.planned': { 'zh-CN': '计划设置', ja: '設置予定', en: 'Planned' },
  'doors.none': { 'zh-CN': '无', ja: 'なし', en: 'None' },
  leadsTo: { 'zh-CN': '通往', ja: '行き先', en: 'Leads to' },
  hours: { 'zh-CN': '开放时间', ja: '営業時間', en: 'Hours' },
  station: { 'zh-CN': '车站', ja: '駅', en: 'Station' },
  externalLines: { 'zh-CN': '相关线路', ja: '関連路線', en: 'Lines here' },
  officialLinks: { 'zh-CN': '官方页面', ja: '公式ページ', en: 'Official pages' },
  licence: { 'zh-CN': '许可', ja: 'ライセンス', en: 'Licence' },
  retrieved: { 'zh-CN': '获取日期', ja: '取得日', en: 'Retrieved' },
  sourceDate: { 'zh-CN': '资料日期', ja: '資料日付', en: 'Source date' },
  dataNature: { 'zh-CN': '数据性质', ja: 'データ種別', en: 'Data nature' },
  webglUnavailable: {
    'zh-CN': '此环境无法使用 WebGL，已显示平面图。',
    ja: 'この環境では WebGL を使えないため、平面図を表示しています。',
    en: 'WebGL is unavailable here; showing the plan instead.',
  },
  selectHint: {
    'zh-CN': '点击平面图或 3D 中的地点查看详情。',
    ja: '平面図または 3D の場所をクリックすると詳細を表示します。',
    en: 'Click a place in the plan or the 3D view for details.',
  },
} as const satisfies Record<string, Record<Locale, string>>;

export type UiStringKey = keyof typeof STRINGS;

export function t(locale: Locale, key: UiStringKey): string {
  return STRINGS[key][locale];
}

/** Gate passes and level changes of a derived transfer (Lab B wording). */
export function transferCost(locale: Locale, gates: number, levels: number): string {
  if (locale === 'ja') {
    return `改札 ${gates} · 階層移動 ${levels}`;
  }
  if (locale === 'en') {
    return `${gates} gate${gates === 1 ? '' : 's'} · ${levels} level change${levels === 1 ? '' : 's'}`;
  }
  return `${gates} 次过闸 · ${levels} 次换层`;
}

const PLACE_KIND: Record<StationPlaceKind, Record<Locale, string>> = {
  platform: { 'zh-CN': '站台', ja: 'ホーム', en: 'Platform' },
  concourse: { 'zh-CN': '大厅', ja: 'コンコース', en: 'Concourse' },
  passage: { 'zh-CN': '通道', ja: '通路', en: 'Passage' },
  entrance: { 'zh-CN': '出入口', ja: '出入口', en: 'Entrance' },
  landing: { 'zh-CN': '升降口', ja: '乗降口', en: 'Landing' },
};

const LINK_KIND: Record<StationLinkKind, Record<Locale, string>> = {
  passage: { 'zh-CN': '步行', ja: '徒歩', en: 'Walk' },
  gate: { 'zh-CN': '闸机', ja: '改札', en: 'Gate' },
  stairs: { 'zh-CN': '楼梯', ja: '階段', en: 'Stairs' },
  escalator: { 'zh-CN': '自动扶梯', ja: 'エスカレーター', en: 'Escalator' },
  elevator: { 'zh-CN': '电梯', ja: 'エレベーター', en: 'Lift' },
};

const PASSAGE_WAY: Record<PassageWay, Record<Locale, string>> = {
  ramp: { 'zh-CN': '坡道', ja: 'スロープ', en: 'Ramp' },
  moving_walkway: { 'zh-CN': '自动步道', ja: '動く歩道', en: 'Moving walkway' },
  steps: { 'zh-CN': '台阶', ja: '段差', en: 'Steps' },
  escalator: LINK_KIND.escalator,
  elevator: LINK_KIND.elevator,
};

export function passageWayLabel(locale: Locale, way: PassageWay): string {
  return PASSAGE_WAY[way][locale];
}

/** What a link is, with the ways a passage climbs: «Walk · Ramp / Steps». */
export function linkWayLabel(
  locale: Locale,
  kind: StationLinkKind,
  ways: readonly PassageWay[] = [],
  stepFree = false,
): string {
  const usable = stepFree ? ways.filter((way) => way !== 'steps' && way !== 'escalator') : ways;
  const names = usable.map((way) => PASSAGE_WAY[way][locale]);
  const walk = LINK_KIND[kind][locale];
  return names.length ? `${walk} · ${names.join(' / ')}` : walk;
}

/** Why a route passes a third company's paid area, and what that does not say. */
const VIA_REASON: Record<StationPaidAreaReason, Record<Locale, (company: string) => string>> = {
  drawn_on_operator_plan: {
    'zh-CN': (company) => `${company}的站内图画出了这条路线，`,
    ja: (company) => `${company}の構内図に描かれている経路です。`,
    en: () => 'The company’s own station map draws this way. ',
  },
  only_way_in_model: {
    'zh-CN': () => '这是因为模型没有收录站外道路，不代表现实中必须进站。',
    ja: () => 'モデルに駅の外の道が入っていないためで、実際に改札を通る必要があるとは限りません。',
    en: () =>
      'The model does not include the ways outside the station, so this does not mean you must enter. ',
  },
  only_confirmed_way: {
    'zh-CN': () => '不借道的路线含有无台阶未核实的路段。',
    ja: () => '通らない経路には、段差の有無が未確認の区間があります。',
    en: () => 'The way that avoids it has parts not confirmed step-free. ',
  },
};

/**
 * Notice for a route through the paid area of a company at neither end. With `reason` it also
 * says why; without, it only names the company.
 */
export function viaPaidAreaNotice(
  locale: Locale,
  companies: readonly string[],
  reason?: StationPaidAreaReason,
): string {
  const known = companies.length > 0;
  if (locale === 'ja') {
    const company = known ? companies.join('・') : '他社';
    return `${company}の改札内を通ります。${reason ? VIA_REASON[reason].ja(company) : ''}必要なきっぷは未確認です。`;
  }
  if (locale === 'en') {
    const company = known ? companies.join(' and ') : 'another company';
    return `Passes through the paid area of ${company}. ${reason ? VIA_REASON[reason].en(company) : ''}The ticket needed is not verified.`;
  }
  const company = known ? companies.join('、') : '其他公司';
  return reason
    ? `途经${company}的检票口内。${VIA_REASON[reason]['zh-CN'](company)}所需车票未核实。`
    : `途经${company}的检票口内，所需车票未核实。`;
}

/** Offer of the fully confirmed way beside a route with unconfirmed links, or the way back. */
export function confirmedWayNotice(
  locale: Locale,
  showing: boolean,
  {
    gates,
    usualGates,
    companies,
  }: {
    gates: number;
    usualGates: number;
    /** Companies whose paid areas only the confirmed way passes; `null` = none. */
    companies: readonly string[] | null;
  },
): { text: string; action: string } {
  if (locale === 'ja') {
    return showing
      ? {
          text: '全区間で段差なしを確認済みのルートを表示しています。',
          action: '通常のルートに戻る',
        }
      : {
          text: `全区間で段差なしを確認済みの別ルートがあります。改札は${gates}回（このルートは${usualGates}回）${companies ? `、${companies.join('・') || '他社'}の改札内を通ります` : ''}。`,
          action: '確認済みのルートを見る',
        };
  }
  if (locale === 'en') {
    return showing
      ? {
          text: 'Showing the way that is confirmed step-free throughout.',
          action: 'Back to the usual way',
        }
      : {
          text: `Another way is confirmed step-free throughout: ${gates} ticket gates instead of ${usualGates}${companies ? `, through the paid area of ${companies.join(' and ') || 'another company'}` : ''}.`,
          action: 'Show the confirmed way',
        };
  }
  return showing
    ? { text: '正在显示每一段都已核实无台阶的走法。', action: '回到推荐走法' }
    : {
        text: `另有一条每一段都已核实无台阶的走法：过 ${gates} 次闸机（这条 ${usualGates} 次）${companies ? `，途经${companies.join('、') || '其他公司'}的检票口内` : ''}。`,
        action: '查看已核实走法',
      };
}

export function placeKindLabel(locale: Locale, kind: StationPlaceKind): string {
  return PLACE_KIND[kind][locale];
}

export function linkKindLabel(locale: Locale, kind: StationLinkKind): string {
  return LINK_KIND[kind][locale];
}

/** Display text of a name; `null` text means "no name known" (render `<UnknownValue />`). */
export function nameText(names: LocalizedNames, locale: Locale): string | null {
  const resolved = resolveLocalizedName(names, locale);
  return resolved.resolvedLocale === 'unknown' ? null : resolved.text;
}

/** BCP 47 tag for the `lang` attribute of a resolved name. */
export function langTag(locale: Locale): string {
  return locale === 'zh-CN' ? 'zh-Hans' : locale;
}
