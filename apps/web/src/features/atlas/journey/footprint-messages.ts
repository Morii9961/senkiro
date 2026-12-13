import type { Locale } from '@senkiro/contracts';

export interface FootprintStrings {
  readonly title: string;
  readonly mapLabel: string;
  readonly jumpLabel: string;
  readonly allLines: string;
  readonly focusLine: string;
  readonly focusArea: string;
  readonly segments: string;
  readonly km: string;
  readonly notCollected: string;
  readonly layersHeading: string;
  readonly countryNote: string;
  readonly kantoNote: string;
  readonly crossNote: string;
  readonly unassignedNote: string;
  readonly extentNote: string;
  readonly litHeading: string;
  readonly noRides: string;
  readonly closeEvidence: string;
  readonly showPanel: string;
  readonly hidePanel: string;
  readonly loadingMap: string;
  readonly loadingKanto: string;
  readonly mapError: string;
  readonly regionNotCollected: string;
  readonly regionSchemeNote: string;
  readonly sourcesHeading: string;
  readonly sourcesNote: string;
  readonly evidenceSourcesNote: string;
  readonly areaNotCollected: string;
  readonly areaNoPrefectureData: string;
  readonly jumpHere: string;
}

export const FOOTPRINT_MESSAGES: Readonly<Record<Locale, FootprintStrings>> = {
  'zh-CN': {
    title: '实乘足迹大地图',
    mapLabel: '实乘足迹地图',
    jumpLabel: '跳转地区',
    allLines: '全部线路',
    focusLine: '本线',
    focusArea: '当前地区',
    segments: '区段完乘',
    km: '营业里程',
    notCollected: '未收录',
    layersHeading: '分层完成度',
    countryNote: '全国只计入已收录车站数据的近畿（关西）与关东；其他地方灰色显示，为未收录。',
    kantoNote: '关东为预览目录，暂不能记录乘车。',
    crossNote: '跨府县区段计入两端所在的府县。',
    unassignedNote: '另有 {n} 个区段两端车站未归属府县，只计入地方合计。',
    extentNote: '跳转范围是近似视野，不是行政边界。',
    litHeading: '已点亮区段',
    noRides: '还没有已确认的实乘记录。',
    closeEvidence: '关闭证据浮层',
    showPanel: '展开面板',
    hidePanel: '收起面板',
    loadingMap: '正在载入地图…',
    loadingKanto: '正在载入关东目录…',
    mapError: '地图无法显示；分层完成度与已点亮区段仍可查看。',
    regionNotCollected: '未收录：本期没有这里的车站数据，地图上的灰色线路只作显示。',
    regionSchemeNote:
      '八地方按常用划分（北陆归中部、三重归近畿）；国交省的“地方”分九区，北陆单列、新潟归东北、三重归中部。',
    sourcesHeading: '出典',
    sourcesNote:
      '灰色全国线路与都道府县边界经简化，只作显示，不计入完成度；关西、关东的区段与车站仍用 N02-24 目录。',
    evidenceSourcesNote:
      '府县归属：关西车站按 e-Stat 2020 年国势调查的市区町村；关东车站按国土数値情報 N03-2026 都县边界（离县界 50 m 内或在关东七都县以外的不归属）；全国都道府县边界同取 N03-2026。',
    areaNotCollected:
      '本期只收录近畿（关西）与关东的车站数据。这里的灰色线路来自国土数値情報 N02-25，只作显示，不能点亮，也不计入完成度。',
    areaNoPrefectureData: '已收录的车站目录在这里没有车站，所以这一层不显示数字。',
    jumpHere: '跳到这里',
  },
  ja: {
    title: '乗車の足あとマップ',
    mapLabel: '乗車の足あと地図',
    jumpLabel: '地域へ移動',
    allLines: 'すべての路線',
    focusLine: 'この路線',
    focusArea: '表示中の地域',
    segments: '区間完乗',
    km: '営業キロ',
    notCollected: '未収録',
    layersHeading: '地域別の完乗率',
    countryNote:
      '全国は駅データを収録した近畿（関西）・関東のみを数えます。ほかの地方は灰色の未収録です。',
    kantoNote: '関東はプレビュー版のため、まだ乗車を記録できません。',
    crossNote: '府県境をまたぐ区間は両側の府県に数えます。',
    unassignedNote: 'ほかに両端の駅の府県が未確定の区間が {n} あり、地方合計にのみ数えます。',
    extentNote: '移動先の範囲はおおよその表示範囲で、行政界ではありません。',
    litHeading: '点灯した区間',
    noRides: '確定した乗車記録はまだありません。',
    closeEvidence: '根拠を閉じる',
    showPanel: 'パネルを開く',
    hidePanel: 'パネルを閉じる',
    loadingMap: '地図を読み込み中…',
    loadingKanto: '関東のデータを読み込み中…',
    mapError: '地図を表示できません。完乗率と点灯区間は引き続き確認できます。',
    regionNotCollected: '未収録：この地方の駅データはまだありません。灰色の路線は表示用です。',
    regionSchemeNote:
      '八地方は慣用区分（北陸は中部、三重は近畿）。国交省の「地方」は九区分で、北陸を別立てにし、新潟を東北、三重を中部に含みます。',
    sourcesHeading: '出典',
    sourcesNote:
      '灰色の全国路線と都道府県界は簡略化した表示専用で、完乗率には数えません。関西・関東の区間と駅は N02-24 のままです。',
    evidenceSourcesNote:
      '府県の帰属：関西の駅は e-Stat 2020 年国勢調査の市区町村、関東の駅は国土数値情報 N03-2026 の都県界（県境から 50 m 以内と関東 1 都 6 県の外の駅は未確定）、全国の都道府県界も N03-2026。',
    areaNotCollected:
      '今回は近畿（関西）と関東の駅データだけを収録しています。ここの灰色の路線は国土数値情報 N02-25 による表示専用で、点灯も集計もしません。',
    areaNoPrefectureData: '収録済みの駅目録にはここの駅がないため、この階層は数字を出しません。',
    jumpHere: 'ここへ移動',
  },
  en: {
    title: 'Rail footprint map',
    mapLabel: 'Rail footprint map',
    jumpLabel: 'Go to area',
    allLines: 'All lines',
    focusLine: 'This line',
    focusArea: 'This area',
    segments: 'Segments ridden',
    km: 'Operating km',
    notCollected: 'Not collected',
    layersHeading: 'Completion by area',
    countryNote:
      'All Japan counts only Kinki (Kansai) and Kanto, the regions with station data; the rest is grey, not collected.',
    kantoNote: 'Kanto is a preview catalogue; rides cannot be recorded there yet.',
    crossNote: 'A segment crossing a prefecture line counts in both prefectures.',
    unassignedNote:
      '{n} more segments have no prefecture for either station and count in the region total only.',
    extentNote: 'Jump frames are approximate views, not administrative boundaries.',
    litHeading: 'Lit segments',
    noRides: 'No confirmed rides yet.',
    closeEvidence: 'Close evidence',
    showPanel: 'Show panel',
    hidePanel: 'Hide panel',
    loadingMap: 'Loading the map…',
    loadingKanto: 'Loading the Kanto catalogue…',
    mapError: 'The map cannot be shown; completion and lit segments are still listed.',
    regionNotCollected:
      'Not collected: no station data here yet. The grey lines are for display only.',
    regionSchemeNote:
      'The eight customary regions (Hokuriku in Chubu, Mie in Kinki). MLIT’s nine “regions” list Hokuriku separately and put Niigata in Tohoku and Mie in Chubu.',
    sourcesHeading: 'Sources',
    sourcesNote:
      'The grey all-Japan lines and prefecture borders are simplified, for display only, and never counted. Kansai and Kanto segments and stations stay on the N02-24 catalogue.',
    evidenceSourcesNote:
      'Prefecture attribution: Kansai stations by e-Stat 2020 census municipalities; Kanto stations by KSJ N03-2026 prefecture borders (stations within 50 m of a border or outside the seven Kanto prefectures stay unassigned); all-Japan prefecture borders from KSJ N03-2026 too.',
    areaNotCollected:
      'Only Kinki (Kansai) and Kanto station data are collected so far. The grey lines here come from KSJ N02-25 for display only: they cannot be lit and are not counted.',
    areaNoPrefectureData:
      'The collected station catalogues have no stations here, so this level shows no figures.',
    jumpHere: 'Go here',
  },
};
