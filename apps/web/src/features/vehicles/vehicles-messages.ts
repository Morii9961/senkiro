import type { Locale } from '@senkiro/contracts';

export interface VehiclesStrings {
  readonly heading: string;
  readonly previewNotice: string;
  readonly filterFeatured: string;
  readonly filterAll: string;
  readonly filterRiddenOnly: string;
  readonly riddenBadge: string;
  readonly notRiddenBadge: string;
  readonly confidenceVerified: string;
  readonly confidenceRepresentative: string;
  readonly confidenceUnknown: string;
  readonly modelVerifiedDim: string;
  readonly modelRepresentative: string;
  readonly seriesCodeLabel: string;
  readonly servicePeriodLabel: string;
  readonly formationLabel: string;
  readonly assignedLinesLabel: string;
  readonly dimensionsLabel: string;
  readonly archiveLabel: string;
  readonly sourcesLabel: string;
  readonly confirmSectionTitle: string;
  readonly selectRideLabel: string;
  readonly noRidesAvailable: string;
  readonly confirmRiddenBtn: string;
  readonly clearRiddenBtn: string;
  readonly alreadyAssignedHint: string;
  readonly backToList: string;
  readonly carsUnit: string;
}

export const VEHICLES_MESSAGES: Readonly<Record<Locale, VehiclesStrings>> = {
  'zh-CN': {
    heading: '列车与车辆 3D 图鉴',
    previewNotice: '浏览与预览 3D 车体不会产生乘车记录；仅在下方显式确认后才计入已乘车型。',
    filterFeatured: '主力六系',
    filterAll: '含归档全系列',
    filterRiddenOnly: '仅看已实乘',
    riddenBadge: '已实乘',
    notRiddenBadge: '未确认实乘',
    confidenceVerified: '官方事实已核实',
    confidenceRepresentative: '代表性参考数据',
    confidenceUnknown: '部分参数未知',
    modelVerifiedDim: '已核实尺寸 · 3D 示意模型',
    modelRepresentative: '代表性外观 3D 示意',
    seriesCodeLabel: '系列代码',
    servicePeriodLabel: '运营年代',
    formationLabel: '常见编组',
    assignedLinesLabel: '代表关联线路',
    dimensionsLabel: '主要尺寸（mm）',
    archiveLabel: 'Lab 归档去重来源',
    sourcesLabel: '官方事实来源与许可',
    confirmSectionTitle: '确认实乘车型',
    selectRideLabel: '选择一条已保存的乘车记录',
    noRidesAvailable: '暂无可关联的乘车记录，请先在 Journey 记录乘车。',
    confirmRiddenBtn: '确认为本次实乘车型',
    clearRiddenBtn: '清除该次记录车型',
    alreadyAssignedHint: '所选乘车记录当前已绑定此车型。',
    backToList: '返回图鉴列表',
    carsUnit: '辆',
  },
  ja: {
    heading: '車両 3D 図鑑',
    previewNotice:
      '3D モデルの閲覧だけでは乗車数は増えません。下の確定操作でのみ実乗車種に反映されます。',
    filterFeatured: '主要6系列',
    filterAll: 'アーカイブ含む全系列',
    filterRiddenOnly: '乗車済みのみ',
    riddenBadge: '乗車済み',
    notRiddenBadge: '未乗車',
    confidenceVerified: '公式諸元確認済',
    confidenceRepresentative: '代表参考データ',
    confidenceUnknown: '一部諸元不明',
    modelVerifiedDim: '諸元確認済・3D 示意モデル',
    modelRepresentative: '代表外観 3D 示意モデル',
    seriesCodeLabel: '系列コード',
    servicePeriodLabel: '運用期間',
    formationLabel: '代表編成',
    assignedLinesLabel: '代表運用路線',
    dimensionsLabel: '主要寸法（mm）',
    archiveLabel: 'Lab アーカイブ統合元',
    sourcesLabel: '公式出典・ライセンス',
    confirmSectionTitle: '実乗車種の確定',
    selectRideLabel: '紐づける乗車記録を選択',
    noRidesAvailable: '乗車記録がありません。先に Journey から乗車を保存してください。',
    confirmRiddenBtn: 'この系列を実乗車種として確定',
    clearRiddenBtn: '車種指定を解除',
    alreadyAssignedHint: '選択した乗車記録には既にこの系列が設定されています。',
    backToList: '図鑑一覧へ戻る',
    carsUnit: '両',
  },
  en: {
    heading: '3D Rolling Stock Catalog',
    previewNotice:
      'Previewing 3D models never creates ride records; ridden counts change only when you confirm below.',
    filterFeatured: 'Featured 6',
    filterAll: 'All (with archived)',
    filterRiddenOnly: 'Ridden only',
    riddenBadge: 'Ridden',
    notRiddenBadge: 'Not ridden',
    confidenceVerified: 'Facts verified',
    confidenceRepresentative: 'Representative',
    confidenceUnknown: 'Unknown',
    modelVerifiedDim: 'Verified dimensions · schematic 3D',
    modelRepresentative: 'Representative 3D schematic',
    seriesCodeLabel: 'Series code',
    servicePeriodLabel: 'In service',
    formationLabel: 'Formations',
    assignedLinesLabel: 'Assigned lines',
    dimensionsLabel: 'Dimensions (mm)',
    archiveLabel: 'Lab archive deduplication',
    sourcesLabel: 'Official sources & license',
    confirmSectionTitle: 'Confirm ridden series',
    selectRideLabel: 'Select a saved ride',
    noRidesAvailable: 'No saved rides yet. Log a ride in Journey first.',
    confirmRiddenBtn: 'Confirm as ridden series',
    clearRiddenBtn: 'Clear series from ride',
    alreadyAssignedHint: 'This ride already confirms the selected series.',
    backToList: 'Back to catalog',
    carsUnit: 'cars',
  },
};
