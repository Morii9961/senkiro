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
    countryNote: '全国只计入已收录车站数据的关西与关东。',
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
    countryNote: '全国は駅データを収録した関西・関東のみを数えます。',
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
    countryNote: 'All Japan counts only Kansai and Kanto, the regions with station data.',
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
  },
};
