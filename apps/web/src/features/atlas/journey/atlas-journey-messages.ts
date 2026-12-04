import type { Locale } from '@senkiro/contracts';

export interface AtlasJourneyStrings {
  readonly heading: string;
  readonly modeLine: string;
  readonly modeOperator: string;
  readonly modeMunicipality: string;
  readonly allScope: string;
  readonly coverageSegments: string;
  readonly coverageKm: string;
  readonly noKnownKm: string;
  readonly loadingBoundaries: string;
  readonly mapHint: string;
  readonly legendLit: string;
  readonly legendUnlit: string;
  readonly legendMuniLit: string;
  readonly legendMuniNull: string;
  readonly evidenceTitle: string;
  readonly selectHint: string;
  readonly segmentLitStatus: string;
  readonly segmentUnlitStatus: string;
  readonly operatingKmLabel: string;
  readonly ridesHeading: string;
  readonly muniVisitedHeading: string;
  readonly muniNullHeading: string;
  readonly firstVisitedLabel: string;
  readonly reasonExpiredKyoto: string;
  readonly reasonAmbiguous: string;
  readonly reasonOutOfVersion: string;
  readonly sourcesHeading: string;
  readonly sourcesToggle: string;
}

export const ATLAS_JOURNEY_MESSAGES: Readonly<Record<Locale, AtlasJourneyStrings>> = {
  'zh-CN': {
    heading: '个人足迹点亮图层（Atlas）',
    modeLine: '按线路点亮',
    modeOperator: '按公司点亮',
    modeMunicipality: '市区町村边界',
    allScope: '全关西目录',
    coverageSegments: '区段点亮',
    coverageKm: '已知公里',
    noKnownKm: '无已知营业里程',
    loadingBoundaries: '正在按需加载 274 个关西市区町村边界...',
    mapHint: '点击高亮区段或行政区查看乘车证据；未乘区段保持暗淡可读。',
    legendLit: '已实乘点亮区段',
    legendUnlit: '未乘轨道区段',
    legendMuniLit: '已实访行政区',
    legendMuniNull: '边界歧义 / 过期保留 null',
    evidenceTitle: '核对证据面板',
    selectHint: '请在地图上点击任意高亮区段或已访行政区查看详细乘车依据。',
    segmentLitStatus: '已点亮（真实 segment ID 匹配）',
    segmentUnlitStatus: '未点亮（无合格乘车记录）',
    operatingKmLabel: '营业公里',
    ridesHeading: '关联乘车记录',
    muniVisitedHeading: '按乘车日核实的行政区归属',
    muniNullHeading: '保留 null 的未归属站点（不猜测）',
    firstVisitedLabel: '首次实访日期',
    reasonExpiredKyoto:
      '京都市南区/伏见区 2020 版边界已于 2022-08-20 边界变更失效，该乘车日归属保留 null。',
    reasonAmbiguous: '站点代表点位于行政区边缘 25m 内或多候选重叠，按规则保留 null。',
    reasonOutOfVersion: '乘车日期或目录版本不在当前行政区版本有效期内，保留 null。',
    sourcesHeading: '行政区划与边界变化数据来源',
    sourcesToggle: '查看来源与统计局 2022-08-20 依据',
  },
  ja: {
    heading: '個人乗車ハイライト（Atlas）',
    modeLine: '路線別',
    modeOperator: '事業者別',
    modeMunicipality: '市区町村別',
    allScope: '関西全路線',
    coverageSegments: '区間完乗',
    coverageKm: '既知営業キロ',
    noKnownKm: '既知営業キロなし',
    loadingBoundaries: '関西 274 市区町村境界をオンデマンド読込中...',
    mapHint: '点灯した区間や市区町村をクリックすると乗車根拠を確認できます。',
    legendLit: '乗車済み区間',
    legendUnlit: '未乗区間',
    legendMuniLit: '訪問済み市区町村',
    legendMuniNull: '境界曖昧・失効（null）',
    evidenceTitle: '根拠インスペクタ',
    selectHint: '地図上の点灯区間または訪問済み市区町村をクリックしてください。',
    segmentLitStatus: '点灯（実区間 ID 一致）',
    segmentUnlitStatus: '未点灯',
    operatingKmLabel: '営業キロ',
    ridesHeading: '該当する乗車記録',
    muniVisitedHeading: '乗車日基準で確定した市区町村',
    muniNullHeading: '帰属保留（null）の乗車駅',
    firstVisitedLabel: '初訪問日',
    reasonExpiredKyoto:
      '京都市南区・伏見区の 2020 年版境界は 2022-08-20 に失効したため、乗車日の帰属は null です。',
    reasonAmbiguous: '境界 25m 以内または複数候補のため規則により null を保持しています。',
    reasonOutOfVersion: '乗車日またはカタログ版が有効期間外のため null を保持しています。',
    sourcesHeading: '行政区域データ出典・境界変更根拠',
    sourcesToggle: '出典・統計局 2022-08-20 原表を確認',
  },
  en: {
    heading: 'Personal Atlas Lighting Layer',
    modeLine: 'By line',
    modeOperator: 'By operator',
    modeMunicipality: 'Municipalities',
    allScope: 'All Kansai tracks',
    coverageSegments: 'Segments',
    coverageKm: 'Known km',
    noKnownKm: 'No known operating km',
    loadingBoundaries: 'Lazy-loading 274 Kansai municipality polygons...',
    mapHint: 'Click any lit track segment or municipality to inspect ride evidence.',
    legendLit: 'Lit ridden segment',
    legendUnlit: 'Unridden track',
    legendMuniLit: 'Visited municipality',
    legendMuniNull: 'Ambiguous / expired (null)',
    evidenceTitle: 'Evidence Inspector',
    selectHint: 'Select a lit segment or municipality on the map to verify its rides.',
    segmentLitStatus: 'Lit (matched by real segment ID)',
    segmentUnlitStatus: 'Unlit (no qualifying ride)',
    operatingKmLabel: 'Operating km',
    ridesHeading: 'Qualifying rides',
    muniVisitedHeading: 'Travel-date verified municipalities',
    muniNullHeading: 'Unresolved stations kept null',
    firstVisitedLabel: 'First visited',
    reasonExpiredKyoto:
      '2020 Kyoto Minami/Fushimi ward boundaries expired on 2022-08-20; kept null for this travel date.',
    reasonAmbiguous:
      'Station falls within 25m edge buffer or overlaps multiple candidates; kept null.',
    reasonOutOfVersion: 'Travel date or catalog version outside validity window; kept null.',
    sourcesHeading: 'Municipality & boundary change sources',
    sourcesToggle: 'View sources & 2022-08-20 Statistics Bureau table',
  },
};
